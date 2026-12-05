import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { auth, EXPECTED_STORAGE_BUCKET, storage } from '../firebase';

export type StorageMediaFolder = 'listings' | 'avatars';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 25000;

function getErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code: unknown }).code);
  }
  return '';
}

export function mapStorageErrorTR(err: unknown): string {
  const code = getErrorCode(err);
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = `${code} ${msg}`.toLowerCase();

  if (lower.includes('storage/invalid-file-type')) {
    return 'Yalnızca görsel dosyaları yüklenebilir.';
  }
  if (lower.includes('storage/file-too-large')) {
    return 'Her fotoğraf en fazla 5 MB boyutunda olabilir.';
  }
  if (lower.includes('storage/url-too-long')) {
    return 'Yüklenen fotoğraf bağlantısı izin verilen sınırı aşıyor.';
  }
  if (
    lower.includes('storage/bucket-not-configured') ||
    lower.includes('storage/bucket-not-found') ||
    lower.includes('storage/project-not-found')
  ) {
    return 'Fotoğraf yüklenemedi: Firebase Storage bu proje için henüz etkinleştirilmemiş görünüyor. Firebase Console > Storage bölümünden Storage servisini başlatmanız gerekiyor.';
  }
  if (lower.includes('storage/unauthorized-app')) {
    return 'Uygulama doğrulaması (App Check) nedeniyle Storage yüklemesi reddedildi.';
  }
  if (lower.includes('storage/unauthorized')) {
    return 'Fotoğraf işlemi için Storage yetkiniz reddedildi. Yalnızca kendi klasörünüzde işlem yapabilirsiniz.';
  }
  if (lower.includes('storage/unauthenticated')) {
    return 'Fotoğraf yüklemek için aktif oturumunuz doğrulanamadı. Lütfen yeniden giriş yapın.';
  }
  if (lower.includes('storage/quota-exceeded')) {
    return 'Depolama kotası doldu. Lütfen daha sonra tekrar deneyin.';
  }
  if (
    lower.includes('storage/upload-timeout') ||
    lower.includes('storage/url-timeout') ||
    lower.includes('storage/retry-limit-exceeded') ||
    lower.includes('storage/canceled')
  ) {
    return 'Fotoğraf yükleme zaman aşımına uğradı veya Firebase Storage yanıt vermedi. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }
  return `Fotoğraf yüklenemedi (${code || msg || 'Bilinmeyen hata'}). Lütfen tekrar deneyin.`;
}

export function validateImageFile(file: File): void {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('storage/invalid-file-type');
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('storage/file-too-large');
  }
}

export async function compressListingImage(file: File): Promise<Blob | File> {
  if (file.size <= 300 * 1024) return file;
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image-load-failed'));
        el.src = objectUrl;
      });
      const maxDim = 1440;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.82)
      );
      if (blob && blob.size < file.size) {
        return blob;
      }
      return file;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

export async function ensureStorageBucketReady(): Promise<void> {
  const bucket = storage.app.options.storageBucket || EXPECTED_STORAGE_BUCKET;
  if (!bucket) {
    throw new Error('storage/bucket-not-configured');
  }
}

export async function uploadUserImage(
  folder: StorageMediaFolder,
  uid: string,
  file: File,
  options?: { compress?: boolean; timeoutMs?: number }
): Promise<string> {
  await auth.authStateReady();
  const activeUser = auth.currentUser;
  if (!activeUser || !uid || activeUser.uid !== uid) {
    throw new Error('storage/unauthenticated');
  }

  const idToken = await activeUser.getIdToken();
  if (!idToken) {
    throw new Error('storage/unauthenticated');
  }

  const verifiedUid = activeUser.uid;
  validateImageFile(file);
  await ensureStorageBucketReady();

  const shouldCompress = options?.compress ?? folder === 'listings';
  const uploadBody = shouldCompress ? await compressListingImage(file) : file;

  if (uploadBody.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('storage/file-too-large');
  }

  const rawType =
    uploadBody instanceof Blob && uploadBody.type
      ? uploadBody.type
      : file.type || 'image/jpeg';
  const normalizedType = rawType.split(';')[0].trim().toLowerCase();
  const contentType = normalizedType.startsWith('image/') ? normalizedType : 'image/jpeg';

  const safeName = (file.name || 'image.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${folder}/${verifiedUid}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeName}`;
  const storageRef = ref(storage, objectPath);
  const timeoutMs = options?.timeoutMs ?? UPLOAD_TIMEOUT_MS;
  const uploadTask = uploadBytesResumable(storageRef, uploadBody, { contentType });

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      uploadTask.cancel();
      reject(new Error('storage/upload-timeout'));
    }, timeoutMs);

    uploadTask.on(
      'state_changed',
      undefined,
      (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const errObj = typeof err === 'object' && err !== null ? (err as { status?: unknown; serverResponse?: unknown }) : {};
        console.error('Storage upload error:', {
          code: getErrorCode(err),
          status: errObj.status ?? null,
          serverResponse: errObj.serverResponse ?? null,
          bucket: storage.app.options.storageBucket || EXPECTED_STORAGE_BUCKET,
          objectPath,
          authUid: verifiedUid,
          contentType,
          size: uploadBody.size,
        });
        reject(err);
      },
      () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      }
    );
  });

  const downloadUrl = await Promise.race<string>([
    getDownloadURL(uploadTask.snapshot.ref),
    new Promise<string>((_, reject) =>
      window.setTimeout(() => reject(new Error('storage/url-timeout')), timeoutMs)
    ),
  ]);

  if (downloadUrl.length > 1024) {
    throw new Error('storage/url-too-long');
  }

  return downloadUrl;
}

export function extractStoragePathFromUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const expectedBucket = storage.app.options.storageBucket || EXPECTED_STORAGE_BUCKET;

  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'gs:') {
      const gsBucket = parsed.hostname;
      if (expectedBucket && gsBucket && gsBucket !== expectedBucket) return null;
      const decoded = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
      return decoded || null;
    }

    if (parsed.hostname === 'firebasestorage.googleapis.com') {
      const match = parsed.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if (!match) return null;
      const bucketName = decodeURIComponent(match[1]);
      if (expectedBucket && bucketName !== expectedBucket) return null;
      return decodeURIComponent(match[2]);
    }

    return null;
  } catch {
    return null;
  }
}

export function extractOwnStoragePath(
  url: string,
  uid: string,
  allowedPrefixes: string[]
): string | null {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return null;
  const path = extractStoragePathFromUrl(url);
  if (!path) return null;
  const matchesOwnerPrefix = allowedPrefixes.some((prefix) => path.startsWith(prefix));
  return matchesOwnerPrefix ? path : null;
}

export async function deleteOwnStorageFileByUrl(
  url: string | null | undefined,
  uid: string,
  allowedPrefixes: string[]
): Promise<boolean> {
  if (!url || !uid) return true;
  await auth.authStateReady();
  const activeUser = auth.currentUser;
  if (!activeUser || activeUser.uid !== uid) return false;

  const path = extractOwnStoragePath(url, activeUser.uid, allowedPrefixes);
  if (!path) return true;

  try {
    await activeUser.getIdToken();
    await deleteObject(ref(storage, path));
    return true;
  } catch (err) {
    const code = getErrorCode(err);
    if (code === 'storage/object-not-found') {
      return true;
    }
    console.error(`Storage file deletion failed for path "${path}":`, err);
    return false;
  }
}

export async function deleteOwnListingPhotos(
  uid: string,
  imageUrls: string[]
): Promise<void> {
  if (!uid || !Array.isArray(imageUrls) || imageUrls.length === 0) return;
  const uniqueUrls = Array.from(new Set(imageUrls.filter((u) => typeof u === 'string' && u.length > 0)));
  if (uniqueUrls.length === 0) return;

  await Promise.allSettled(
    uniqueUrls.map((url) =>
      deleteOwnStorageFileByUrl(url, uid, [`listings/${uid}/`])
    )
  );
}
