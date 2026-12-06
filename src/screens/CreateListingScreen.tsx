import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileText,
  List,
  Loader2,
  MapPin,
  Plus,
  Send,
  Settings,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { auth, db } from '../firebase';
import {
  FETHIYE_LOCATIONS,
  formatPriceTRY,
  Listing,
  ListingCondition,
} from '../types';
import {
  isNativeAndroidRewardedSupported,
  preloadNativeAndroidRewardedAd,
  showNativeAndroidRewardedAd,
} from '../utils/admobRewarded';
import {
  deleteOwnListingPhotos,
  mapStorageErrorTR,
  uploadUserImage,
  validateImageFile,
} from '../utils/storageMedia';

interface CreateListingScreenProps {
  currentUid: string | null;
  currentUsername: string | null;
  editingListing: Listing | null;
  unreadNotifications?: number;
  onBack: () => void;
  onSubmitted: () => void;
  onRequireAuth: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
}

interface PendingImage {
  id: string;
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
}

interface ApprovedCategoryNode {
  key: string;
  label: string;
  targetCategoryId: string;
  subcategories: string[];
}

const APPROVED_CATEGORIES: ApprovedCategoryNode[] = [
  {
    key: 'elektronik',
    label: 'Elektronik',
    targetCategoryId: 'elektronik',
    subcategories: [
      'Cep Telefonu & Tablet',
      'Bilgisayar & Laptop',
      'TV & Ses Sistemleri',
      'Fotoğraf & Kamera',
      'Oyun Konsolu & Aksesuar',
      'Diğer Elektronik',
    ],
  },
  {
    key: 'ev_yasam',
    label: 'Ev & Yaşam',
    targetCategoryId: 'ev_mobilya',
    subcategories: [
      'Ev Tekstili & Halı',
      'Aydınlatma',
      'Mutfak Gereçleri',
      'Ev Dekorasyon',
      'Diğer Ev & Yaşam',
    ],
  },
  {
    key: 'mobilya',
    label: 'Mobilya',
    targetCategoryId: 'ev_mobilya',
    subcategories: [
      'Koltuk & Oturma Grubu',
      'Yatak & Baza',
      'Masa & Sandalye',
      'Dolap & Şifonyer',
      'Çalışma & Ofis Mobilyası',
      'Diğer Mobilya',
    ],
  },
  {
    key: 'beyaz_esya',
    label: 'Beyaz Eşya',
    targetCategoryId: 'ev_mobilya',
    subcategories: [
      'Buzdolabı & Derin Dondurucu',
      'Çamaşır & Kurutma Makinesi',
      'Bulaşık Makinesi',
      'Fırın & Ocak',
      'Klima & Isıtıcı',
      'Küçük Ev Aletleri',
    ],
  },
  {
    key: 'giyim',
    label: 'Giyim',
    targetCategoryId: 'giyim_aksesuar',
    subcategories: [
      'Kadın Giyim',
      'Erkek Giyim',
      'Ayakkabı',
      'Çanta & Aksesuar',
      'Saat & Takı',
    ],
  },
  {
    key: 'anne_bebek',
    label: 'Anne & Bebek',
    targetCategoryId: 'bebek_cocuk',
    subcategories: [
      'Bebek Arabası & Puset',
      'Oto Koltuğu',
      'Bebek Odası & Mobilya',
      'Oyuncak',
      'Çocuk Giyim',
    ],
  },
  {
    key: 'spor',
    label: 'Spor',
    targetCategoryId: 'spor_hobi',
    subcategories: [
      'Bisiklet & Scooter',
      'Fitness & Kondisyon',
      'Kamp & Doğa Sporları',
      'Su Sporları & Deniz',
      'Takım & Raket Sporları',
    ],
  },
  {
    key: 'hobi_oyun',
    label: 'Hobi & Oyun',
    targetCategoryId: 'spor_hobi',
    subcategories: [
      'Müzik Aletleri',
      'Koleksiyon & Antika',
      'Kutu Oyunları & Puzzle',
      'El Sanatları & Model',
      'Diğer Hobi & Oyun',
    ],
  },
  {
    key: 'kitap_medya',
    label: 'Kitap & Medya',
    targetCategoryId: 'kitap_kirtasiye',
    subcategories: [
      'Roman & Edebiyat',
      'Ders & Sınav Kitapları',
      'Çizgi Roman & Dergi',
      'Kırtasiye & Ofis',
      'Plak, CD & Film',
    ],
  },
  {
    key: 'bahce_yapi',
    label: 'Bahçe & Yapı',
    targetCategoryId: 'bahce_yapi',
    subcategories: [
      'Bahçe Mobilyası',
      'Bahçe Aletleri & Sulama',
      'El Aletleri & Hırdavat',
      'Yapı & Tadilat Malzemeleri',
      'Bitki & Saksı',
    ],
  },
  {
    key: 'vasita',
    label: 'Vasıta',
    targetCategoryId: 'arac_yedek_parca',
    subcategories: [
      'Otomobil & Araç',
      'Motosiklet & Scooter',
      'Tekne & Deniz Aracı',
      'Oto Yedek Parça & Lastik',
      'Oto Aksesuar',
    ],
  },
  {
    key: 'diger',
    label: 'Diğer',
    targetCategoryId: 'diger',
    subcategories: [
      'Evcil Hayvan Ürünleri',
      'Genel & Diğer Eşyalar',
    ],
  },
];

interface DistrictNeighborhoodGroup {
  district: string;
  neighborhoods: string[];
}

const DISTRICT_NEIGHBORHOODS: DistrictNeighborhoodGroup[] = [
  {
    district: 'Fethiye',
    neighborhoods: [
      'Fethiye Merkez',
      'Tuzla',
      'Taşyaka',
      'Patlangıç',
      'Akarca',
      'Foça / Çalış',
      'Karaçulha',
      'Çamköy',
      'Esenköy',
      'Günlükbaşı',
      'Kargı',
      'Yanıklar',
      'Göcek',
      'Hisarönü',
      'Ovacık',
      'Ölüdeniz',
      'Kayaköy',
      'Babataşı',
      'Cami',
      'Cumhuriyet',
      'Kesikkapı',
      'Karagedik',
      'Çiftlik',
      'Eldirek',
      'Diğer Fethiye / Çevre',
    ],
  },
  {
    district: 'Seydikemer',
    neighborhoods: [
      'Seydikemer',
      'Kemer',
      'Kınık',
      'Eşen',
      'Saklıkent',
      'Karadere',
      'Kumluca',
      'Kadıköy',
      'Seki',
      'Gölbent',
      'Ören',
      'Diğer Seydikemer',
    ],
  },
];

function resolveInitialCategory(categoryId?: string): { mainKey: string; sub: string } {
  if (!categoryId) return { mainKey: '', sub: '' };
  const exactKeyMatch = APPROVED_CATEGORIES.find((c) => c.key === categoryId);
  if (exactKeyMatch) {
    return { mainKey: exactKeyMatch.key, sub: exactKeyMatch.subcategories[0] ?? '' };
  }
  const targetMatch = APPROVED_CATEGORIES.find((c) => c.targetCategoryId === categoryId);
  if (targetMatch) {
    return { mainKey: targetMatch.key, sub: targetMatch.subcategories[0] ?? '' };
  }
  return { mainKey: 'diger', sub: APPROVED_CATEGORIES[11].subcategories[0] ?? '' };
}

function resolveInitialLocation(loc?: string): { district: string; neighborhood: string } {
  if (!loc) return { district: '', neighborhood: '' };
  for (const group of DISTRICT_NEIGHBORHOODS) {
    if (group.neighborhoods.includes(loc)) {
      return { district: group.district, neighborhood: loc };
    }
  }
  if (loc.includes(' / ')) {
    const [d, n] = loc.split(' / ').map((s) => s.trim());
    const foundGroup = DISTRICT_NEIGHBORHOODS.find((g) => g.district === d);
    if (foundGroup) {
      return {
        district: foundGroup.district,
        neighborhood: foundGroup.neighborhoods.includes(n)
          ? n
          : foundGroup.neighborhoods[0] ?? '',
      };
    }
  }
  if (FETHIYE_LOCATIONS.includes(loc)) {
    return {
      district: loc === 'Seydikemer' ? 'Seydikemer' : 'Fethiye',
      neighborhood: loc,
    };
  }
  return { district: 'Fethiye', neighborhood: 'Fethiye Merkez' };
}

const CameraPlusIcon: React.FC = () => (
  <div className="relative w-12 h-10 flex items-center justify-center">
    <Camera className="w-10 h-10 text-white stroke-[1.7]" />
    <span className="absolute -bottom-0.5 right-0 w-5 h-5 rounded-full bg-gradient-to-br from-[#22D3EE] to-[#0891B2] border border-[#A5F3FC] shadow-[0_0_10px_rgba(34,211,238,0.8)] flex items-center justify-center">
      <Plus className="w-3.5 h-3.5 text-white stroke-[3]" />
    </span>
  </div>
);

const FIRESTORE_WRITE_TIMEOUT_MS = 20000;

function withWriteTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) =>
      window.setTimeout(() => reject(new Error(`firestore/timeout:${label}`)), FIRESTORE_WRITE_TIMEOUT_MS)
    ),
  ]);
}

function mapListingSubmitError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: string }).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = `${code} ${msg}`.toLowerCase();

  if (lower.includes('storage/')) {
    return mapStorageErrorTR(err);
  }
  if (
    code === 'permission-denied' ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied')
  ) {
    return 'İlan kaydetme izni reddedildi. Oturumunuzu ve Firestore güvenlik kurallarını kontrol edin.';
  }
  if (code === 'unauthenticated') {
    return 'Oturumunuz sona erdi. Lütfen tekrar giriş yapın.';
  }
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    lower.includes('firestore/timeout') ||
    lower.includes('client is offline')
  ) {
    return 'Veritabanı sunucusuna şu anda ulaşılamıyor (zaman aşımı). Lütfen internet bağlantınızı kontrol edip tekrar deneyin.';
  }
  return `İlan gönderilemedi: ${msg || 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.'}`;
}

export const CreateListingScreen: React.FC<CreateListingScreenProps> = ({
  currentUid,
  currentUsername,
  editingListing,
  unreadNotifications = 0,
  onBack,
  onSubmitted,
  onRequireAuth,
  onOpenNotifications,
  onOpenSettings,
}) => {
  const initialCategory = useMemo(
    () => resolveInitialCategory(editingListing?.category),
    [editingListing?.category]
  );
  const initialLocation = useMemo(
    () => resolveInitialLocation(editingListing?.location),
    [editingListing?.location]
  );

  const [step, setStep] = useState<'form' | 'preview' | 'done'>('form');
  const [title, setTitle] = useState(editingListing?.title ?? '');
  const [mainCategoryKey, setMainCategoryKey] = useState(initialCategory.mainKey);
  const [subCategory, setSubCategory] = useState(initialCategory.sub);
  const [priceStr, setPriceStr] = useState(
    editingListing ? String(editingListing.price) : ''
  );
  const [district, setDistrict] = useState(initialLocation.district);
  const [neighborhood, setNeighborhood] = useState(initialLocation.neighborhood);
  const [description, setDescription] = useState(editingListing?.description ?? '');
  const [condition, setCondition] = useState<ListingCondition>(
    editingListing?.condition ?? 'second_hand'
  );
  const [images, setImages] = useState<PendingImage[]>(
    (editingListing?.images ?? []).slice(0, 5).map((url, idx) => ({
      id: `existing-${idx}`,
      previewUrl: url,
      remoteUrl: url,
    }))
  );
  const [confirmedRules, setConfirmedRules] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rewardedAdBusy, setRewardedAdBusy] = useState(false);
  const [rewardedAdNotice, setRewardedAdNotice] = useState<{
    title: string;
    message: string;
    isError: boolean;
  } | null>(null);

  const createdBlobUrlsRef = useRef<string[]>([]);
  const submitLockRef = useRef(false);
  const submittedRef = useRef(false);
  const draftListingIdRef = useRef<string | null>(null);
  const rewardEarnedForDraftRef = useRef(false);

  useEffect(() => {
    draftListingIdRef.current = null;
    submittedRef.current = false;
    submitLockRef.current = false;
    rewardEarnedForDraftRef.current = false;
  }, [editingListing?.id]);

  useEffect(() => {
    if (step !== 'preview' || !isNativeAndroidRewardedSupported()) return;
    void preloadNativeAndroidRewardedAd();
  }, [step]);

  useEffect(() => {
    return () => {
      for (const url of createdBlobUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const selectedCategoryNode = useMemo(
    () => APPROVED_CATEGORIES.find((c) => c.key === mainCategoryKey) ?? null,
    [mainCategoryKey]
  );

  const availableNeighborhoods = useMemo(
    () =>
      DISTRICT_NEIGHBORHOODS.find((g) => g.district === district)?.neighborhoods ?? [],
    [district]
  );

  const resolvedFirestoreLocation = useMemo(() => {
    if (!neighborhood) return '';
    if (FETHIYE_LOCATIONS.includes(neighborhood)) return neighborhood;
    if (district && district !== 'Fethiye') {
      return `${district} / ${neighborhood}`.slice(0, 60);
    }
    return neighborhood.slice(0, 60);
  }, [district, neighborhood]);

  const handleMainCategoryChange = (nextKey: string) => {
    setMainCategoryKey(nextKey);
    const node = APPROVED_CATEGORIES.find((c) => c.key === nextKey);
    if (!node) {
      setSubCategory('');
      return;
    }
    setSubCategory(node.subcategories[0] ?? '');
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    const group = DISTRICT_NEIGHBORHOODS.find((g) => g.district === nextDistrict);
    if (!group) {
      setNeighborhood('');
      return;
    }
    if (!group.neighborhoods.includes(neighborhood)) {
      setNeighborhood('');
    }
  };

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remaining = 5 - images.length;
    if (remaining <= 0) {
      setError('En fazla 5 fotoğraf ekleyebilirsiniz.');
      e.target.value = '';
      return;
    }

    const accepted: PendingImage[] = [];
    for (const file of files.slice(0, remaining)) {
      try {
        validateImageFile(file);
      } catch (err) {
        setError(mapStorageErrorTR(err));
        continue;
      }
      const objectUrl = URL.createObjectURL(file);
      createdBlobUrlsRef.current.push(objectUrl);
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        previewUrl: objectUrl,
        file,
      });
    }

    setImages((prev) => [...prev, ...accepted].slice(0, 5));
    e.target.value = '';
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target && target.file && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((img) => img.id !== id);
    });
  };

  const validateForm = (): boolean => {
    setError('');
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 100) {
      setError('İlan başlığı 3 ile 100 karakter arasında olmalıdır.');
      return false;
    }
    if (!selectedCategoryNode) {
      setError('Lütfen bir kategori seçin.');
      return false;
    }
    if (!subCategory) {
      setError('Lütfen bir alt kategori seçin.');
      return false;
    }
    const price = Number(priceStr);
    if (priceStr.trim() === '' || Number.isNaN(price) || price < 0 || price > 100000000) {
      setError('Lütfen geçerli bir fiyat girin.');
      return false;
    }
    if (!district) {
      setError('Lütfen ilçe seçin.');
      return false;
    }
    if (!neighborhood || !resolvedFirestoreLocation) {
      setError('Lütfen mahalle seçin.');
      return false;
    }
    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 10 || trimmedDescription.length > 1000) {
      setError('Açıklama en az 10, en fazla 1000 karakter olmalıdır.');
      return false;
    }
    if (images.length > 5) {
      setError('En fazla 5 fotoğraf ekleyebilirsiniz.');
      return false;
    }
    return true;
  };

  const handleGoToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      setStep('preview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showSubmitError = (message: string) => {
    setError(message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitForReview = async () => {
    if (submitLockRef.current || submittedRef.current) return;

    if (!currentUid || !currentUsername || auth.currentUser?.uid !== currentUid) {
      showSubmitError('İlan göndermek için aktif oturumunuz doğrulanamadı. Lütfen yeniden giriş yapın.');
      return;
    }

    setError('');
    if (!confirmedRules) {
      showSubmitError('Lütfen önizlemeyi onaylayıp inceleme kutucuğunu işaretleyin.');
      return;
    }
    if (!validateForm() || !selectedCategoryNode) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(currentUsername)) {
      showSubmitError('Kullanıcı adı formatı doğrulanamadı. Lütfen profil bilgilerinizi kontrol edin.');
      return;
    }

    submitLockRef.current = true;
    setRewardedAdNotice(null);

    if (isNativeAndroidRewardedSupported() && !rewardEarnedForDraftRef.current) {
      setRewardedAdBusy(true);
      let adResult: Awaited<ReturnType<typeof showNativeAndroidRewardedAd>>;
      try {
        adResult = await showNativeAndroidRewardedAd();
      } finally {
        setRewardedAdBusy(false);
      }

      if (adResult.outcome === 'busy') {
        submitLockRef.current = false;
        return;
      }

      if (adResult.outcome === 'cancelled') {
        submitLockRef.current = false;
        setRewardedAdNotice({
          title: 'Reklam Tamamlanmadı',
          message:
            'İlanınızı yayınlayabilmek için ödüllü reklamı sonuna kadar izlemeniz gerekir. Girdiğiniz bilgiler ve fotoğraflar korundu; tekrar deneyebilirsiniz.',
          isError: false,
        });
        return;
      }

      if (adResult.outcome === 'error') {
        submitLockRef.current = false;
        setRewardedAdNotice({
          title: 'Reklam Yüklenemedi',
          message: adResult.message,
          isError: true,
        });
        return;
      }

      rewardEarnedForDraftRef.current = true;
    }

    setSubmitting(true);

    try {
      const uploadedUrls: string[] = [];
      if (images.length > 0) {
        for (const img of images.slice(0, 5)) {
          if (img.remoteUrl) {
            uploadedUrls.push(img.remoteUrl);
          } else if (img.file) {
            const url = await uploadUserImage('listings', currentUid, img.file, {
              compress: true,
            });
            uploadedUrls.push(url);
            setImages((prev) =>
              prev.map((item) => (item.id === img.id ? { ...item, remoteUrl: url } : item))
            );
          }
        }
      }

      const payload = {
        title: title.trim(),
        description: description.trim(),
        price: Number(priceStr),
        condition,
        category: selectedCategoryNode.targetCategoryId,
        location: resolvedFirestoreLocation,
        images: uploadedUrls,
        status: 'pending' as const,
        updatedAt: serverTimestamp(),
      };

      if (editingListing) {
        await withWriteTimeout(
          updateDoc(doc(db, 'listings', editingListing.id), payload),
          `listings/${editingListing.id}`
        );
        const removedUrls = editingListing.images.filter(
          (oldUrl) => !uploadedUrls.includes(oldUrl)
        );
        if (removedUrls.length > 0) {
          void deleteOwnListingPhotos(currentUid, removedUrls);
        }
      } else {
        const isRetryAttempt = Boolean(draftListingIdRef.current);
        if (!draftListingIdRef.current) {
          draftListingIdRef.current = doc(collection(db, 'listings')).id;
        }
        const listingRef = doc(db, 'listings', draftListingIdRef.current);

        // On retry after an uncertain failure/timeout, check if the initial write actually landed
        let alreadySaved = false;
        if (isRetryAttempt) {
          try {
            const existingSnap = await withWriteTimeout(
              getDocFromServer(listingRef),
              `check-${listingRef.id}`
            );
            if (existingSnap.exists() && existingSnap.data()?.ownerId === currentUid) {
              alreadySaved = true;
            }
          } catch {
            // Proceed to create if document does not exist yet
          }
        }

        if (!alreadySaved) {
          await withWriteTimeout(
            setDoc(listingRef, {
              ...payload,
              ownerId: currentUid,
              ownerUsername: currentUsername,
              createdAt: serverTimestamp(),
            }),
            `listings/${listingRef.id}`
          );
        }
      }

      submittedRef.current = true;
      setStep('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.warn('Listing submission notice:', err);
      showSubmitError(mapListingSubmitError(err));
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const renderHeader = (handleBackAction: () => void) => (
    <header className="px-3 pt-2.5 pb-2.5 flex items-center justify-between gap-1.5">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={handleBackAction}
          aria-label="Geri dön"
          className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[#06294B]/85 border border-[#22D3EE]/70 shadow-[0_0_12px_rgba(34,211,238,0.28)] flex items-center justify-center text-white hover:bg-[#0B3C6A] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <img
          src="/assets/splash/logo.webp"
          alt="Fethiyede Ara logosu"
          width={384}
          height={304}
          decoding="async"
          fetchPriority="high"
          className="w-[44px] sm:w-[52px] h-auto shrink-0 select-none pointer-events-none"
        />

        <div className="flex flex-col items-start min-w-0">
          <div className="flex items-center gap-1">
            <span className="font-display text-[17px] sm:text-[20px] font-extrabold italic tracking-tight text-white leading-none whitespace-nowrap">
              Fethiyede
            </span>
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-lg bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm shrink-0">
              <span className="font-display text-[17px] sm:text-[20px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                Ara
              </span>
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1 max-w-full">
            <span className="w-2.5 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
            <p className="text-[8.5px] sm:text-[10px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap truncate">
              İkinci El Eşya İlan Platformu
            </p>
            <span className="w-2.5 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label="Bildirimler"
          className="relative min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <Bell className="w-5 h-5 sm:w-6 sm:h-6 stroke-[1.9]" />
          {unreadNotifications > 0 ? (
            <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
              {unreadNotifications > 99 ? '99+' : unreadNotifications}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Ayarlar"
          className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[#06294B]/80 border border-[#22D3EE]/55 flex items-center justify-center text-white hover:bg-[#0B3966] shadow-[0_0_10px_rgba(34,211,238,0.2)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <Settings className="w-5 h-5 stroke-[1.9]" />
        </button>
      </div>
    </header>
  );

  const renderBackgroundShell = (children: React.ReactNode) => (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-28">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="createTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="createTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="createTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#createTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#createTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#createTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">{children}</div>
    </div>
  );

  if (!currentUid || !currentUsername) {
    return renderBackgroundShell(
      <>
        {renderHeader(onBack)}
        <main className="px-3.5 py-6 max-w-md mx-auto">
          <div className="rounded-[22px] bg-gradient-to-b from-[#042449]/95 to-[#011835]/98 border border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14)] p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#FFAE19] via-[#F97316] to-[#EA580C] border border-[#FED7AA]/75 shadow-[0_0_16px_rgba(249,115,22,0.65)] flex items-center justify-center mx-auto text-white">
              <Plus className="w-6 h-6 stroke-[2.6]" />
            </div>
            <h1 className="font-display text-lg font-bold text-white">
              İlan yayınlamak için giriş yapın
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              Güvenli ilan inceleme ve mesajlaşma süreci için hesabınıza giriş yapmanız
              gerekiyor.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_18px_rgba(249,115,22,0.45)] transition-all active:scale-[0.99]"
            >
              Giriş Yap veya Kayıt Ol
            </button>
          </div>
        </main>
      </>
    );
  }

  if (step === 'done') {
    return renderBackgroundShell(
      <>
        {renderHeader(onSubmitted)}
        <main className="px-3.5 py-8 max-w-md mx-auto">
          <div className="rounded-[22px] bg-gradient-to-b from-[#042449]/95 to-[#011835]/98 border border-[#22D3EE]/60 shadow-[0_0_24px_rgba(34,211,238,0.16)] p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#064E6B]/80 border border-[#22D3EE]/70 text-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.4)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h1 className="font-display text-lg font-bold text-white">
              İlanınız Yönetici İncelemesine Alındı
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              Yönetici onayından sonra ilanınız Fethiyede Ara genel listesinde herkese açık
              hale gelecektir. Durumunu Profil &gt; İlanlarım bölümünden takip edebilirsiniz.
            </p>
            <button
              type="button"
              onClick={onSubmitted}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_18px_rgba(249,115,22,0.45)] transition-all active:scale-[0.99]"
            >
              İlanlarıma Dön
            </button>
          </div>
        </main>
      </>
    );
  }

  return renderBackgroundShell(
    <>
      {renderHeader(() => {
        if (rewardedAdBusy || submitting) return;
        if (step === 'preview') {
          setStep('form');
        } else {
          onBack();
        }
      })}

      <main className="px-3 sm:px-4 pt-1 pb-4">
        {editingListing?.status === 'rejected' && editingListing.rejectionReason && (
          <div className="mb-3 p-3.5 rounded-2xl bg-red-950/70 border border-red-400/50 text-xs sm:text-sm text-red-100">
            <strong className="text-red-300">Önceki Ret Nedeni:</strong>{' '}
            {editingListing.rejectionReason}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-3 p-3.5 rounded-2xl bg-red-950/80 border border-red-400/60 flex items-start gap-2.5 text-xs sm:text-sm text-red-100 shadow-[0_0_14px_rgba(239,68,68,0.25)]"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {step === 'form' && (
          <form
            onSubmit={handleGoToPreview}
            noValidate
            className="rounded-[22px] bg-gradient-to-b from-[#062B52]/95 via-[#032043]/98 to-[#021936]/98 border border-[#22D3EE]/60 shadow-[0_0_24px_rgba(34,211,238,0.16),0_12px_32px_rgba(0,0,0,0.45)] overflow-hidden"
          >
            {/* Card Title Banner */}
            <div className="px-4 pt-4 pb-3.5 border-b border-[#22D3EE]/35 bg-gradient-to-r from-[#09345E]/70 via-[#06294D]/65 to-[#042142]/70">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-[#FFAE19] via-[#F97316] to-[#EA580C] border-2 border-[#FED7AA]/75 shadow-[0_0_16px_rgba(249,115,22,0.65)] flex items-center justify-center text-white shrink-0"
                >
                  <Plus className="w-6 h-6 stroke-[2.6]" />
                </span>
                <div className="min-w-0">
                  <h1 className="font-display text-[21px] sm:text-[23px] font-bold text-white leading-tight tracking-tight">
                    {editingListing ? 'İlanı Düzenle' : 'Yeni İlan Ver'}
                  </h1>
                  <p className="mt-1 text-[12px] sm:text-[13px] text-white/85 leading-snug">
                    Eşyanızı kolayca ilan verin, Fethiye ve çevresindeki alıcılarla buluşturun.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-3.5 sm:px-4 divide-y divide-[#22D3EE]/20">
              {/* 1. İlan Başlığı */}
              <div className="py-3 grid grid-cols-1 sm:grid-cols-[136px_1fr] md:grid-cols-[152px_1fr] items-center gap-2 sm:gap-3">
                <label
                  htmlFor="listing-title"
                  className="flex items-center gap-2 text-[13.5px] font-bold text-white"
                >
                  <CreditCard className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>
                    İlan Başlığı <span className="text-[#F97316]">*</span>
                  </span>
                </label>
                <input
                  id="listing-title"
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="İlan başlığını girin (örn. Dağ Bisikleti, Koltuk Takımı vb.)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D3258]/80 border border-[#22D3EE]/55 text-[13px] sm:text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 transition-all"
                />
              </div>

              {/* 2. Kategori & Alt Kategori */}
              <div className="py-3 grid grid-cols-1 sm:grid-cols-[136px_1fr] md:grid-cols-[152px_1fr] items-start gap-2 sm:gap-3">
                <label
                  htmlFor="listing-category"
                  className="flex items-center gap-2 text-[13.5px] font-bold text-white sm:pt-2.5"
                >
                  <List className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>
                    Kategori <span className="text-[#F97316]">*</span>
                  </span>
                </label>
                <div className="space-y-2">
                  <div className="relative">
                    <select
                      id="listing-category"
                      value={mainCategoryKey}
                      onChange={(e) => handleMainCategoryChange(e.target.value)}
                      className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl bg-[#0D3258]/80 border border-[#22D3EE]/55 text-[13px] sm:text-sm text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 transition-all"
                    >
                      <option value="" className="bg-[#041E3E] text-white/70">
                        Kategori Seçin
                      </option>
                      {APPROVED_CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key} className="bg-[#041E3E] text-white">
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-white/80 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>

                  {selectedCategoryNode && (
                    <div className="relative">
                      <select
                        id="listing-subcategory"
                        aria-label="Alt Kategori"
                        value={subCategory}
                        onChange={(e) => setSubCategory(e.target.value)}
                        className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl bg-[#092748]/85 border border-[#22D3EE]/45 text-[13px] sm:text-sm text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 transition-all"
                      >
                        <option value="" className="bg-[#041E3E] text-white/70">
                          Alt Kategori Seçin
                        </option>
                        {selectedCategoryNode.subcategories.map((sub) => (
                          <option key={sub} value={sub} className="bg-[#041E3E] text-white">
                            {sub}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-white/80 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Fiyat */}
              <div className="py-3 grid grid-cols-1 sm:grid-cols-[136px_1fr] md:grid-cols-[152px_1fr] items-center gap-2 sm:gap-3">
                <label
                  htmlFor="listing-price"
                  className="flex items-center gap-2 text-[13.5px] font-bold text-white"
                >
                  <Tag className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>
                    Fiyat <span className="text-[#F97316]">*</span>
                  </span>
                </label>
                <input
                  id="listing-price"
                  type="number"
                  inputMode="numeric"
                  required
                  min="0"
                  step="1"
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  placeholder="Fiyat girin (₺)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D3258]/80 border border-[#22D3EE]/55 text-[13px] sm:text-sm text-white tabular-nums placeholder:text-white/55 focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 transition-all"
                />
              </div>

              {/* 4. Konum (İlçe ve Mahalle) */}
              <div className="py-3 grid grid-cols-1 sm:grid-cols-[136px_1fr] md:grid-cols-[152px_1fr] items-center gap-2 sm:gap-3">
                <label
                  htmlFor="listing-district"
                  className="flex items-center gap-2 text-[13.5px] font-bold text-white"
                >
                  <MapPin className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>
                    Konum <span className="text-[#F97316]">*</span>
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <select
                      id="listing-district"
                      aria-label="İlçe Seçin"
                      value={district}
                      onChange={(e) => handleDistrictChange(e.target.value)}
                      className="w-full min-h-[44px] pl-3 pr-8 rounded-xl bg-[#0D3258]/80 border border-[#22D3EE]/55 text-[13px] sm:text-sm text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 transition-all"
                    >
                      <option value="" className="bg-[#041E3E] text-white/70">
                        İlçe Seçin
                      </option>
                      {DISTRICT_NEIGHBORHOODS.map((group) => (
                        <option
                          key={group.district}
                          value={group.district}
                          className="bg-[#041E3E] text-white"
                        >
                          {group.district}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-white/80 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>

                  <div className="relative">
                    <select
                      id="listing-neighborhood"
                      aria-label="Mahalle Seçin"
                      disabled={!district}
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      className="w-full min-h-[44px] pl-3 pr-8 rounded-xl bg-[#0D3258]/80 border border-[#22D3EE]/55 disabled:opacity-60 text-[13px] sm:text-sm text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/30 transition-all"
                    >
                      <option value="" className="bg-[#041E3E] text-white/70">
                        Mahalle Seçin
                      </option>
                      {availableNeighborhoods.map((item) => (
                        <option key={item} value={item} className="bg-[#041E3E] text-white">
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-white/80 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {/* 5. Açıklama (1000 karakter sınırı + sayaç) */}
              <div className="py-3 grid grid-cols-1 sm:grid-cols-[136px_1fr] md:grid-cols-[152px_1fr] items-start gap-2 sm:gap-3">
                <label
                  htmlFor="listing-description"
                  className="flex items-center gap-2 text-[13.5px] font-bold text-white sm:pt-2"
                >
                  <FileText className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>
                    Açıklama <span className="text-[#F97316]">*</span>
                  </span>
                </label>
                <div className="rounded-xl bg-[#0D3258]/80 border border-[#22D3EE]/55 focus-within:border-[#22D3EE] focus-within:ring-2 focus-within:ring-[#22D3EE]/30 transition-all overflow-hidden">
                  <textarea
                    id="listing-description"
                    required
                    rows={4}
                    maxLength={1000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value.slice(0, 1000))}
                    placeholder="Ürünle ilgili detayları yazın... (özellikler, durumu, kullanım süresi vb.)"
                    className="w-full px-3.5 pt-2.5 pb-1 bg-transparent text-[13px] sm:text-sm text-white placeholder:text-white/55 leading-relaxed resize-none focus:outline-none"
                  />
                  <div className="px-3 pb-2 text-right text-[11.5px] text-white/75 tabular-nums">
                    {description.length} / 1000
                  </div>
                </div>
              </div>

              {/* 6. İlan Fotoğrafları */}
              <div className="py-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-[13.5px] font-bold text-white">
                    <Camera className="w-4 h-4 text-[#22D3EE] shrink-0" />
                    <span>İlan Fotoğrafları</span>
                  </div>
                  <span className="text-[11.5px] sm:text-xs text-white/85">
                    En fazla 5 fotoğraf ekleyebilirsiniz.
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {images.length < 5 && (
                    <label className="w-[126px] h-[112px] rounded-2xl border-2 border-dashed border-[#22D3EE]/70 hover:border-[#22D3EE] bg-[#062445]/75 hover:bg-[#0A3059]/85 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors shadow-[0_0_12px_rgba(34,211,238,0.12)]">
                      <CameraPlusIcon />
                      <span className="text-[13px] font-semibold text-white">
                        Fotoğraf Ekle
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleSelectFiles}
                        className="hidden"
                      />
                    </label>
                  )}

                  {images.map((img, idx) => (
                    <div
                      key={img.id}
                      className="relative w-[108px] h-[112px] rounded-2xl overflow-hidden border border-[#22D3EE]/55 bg-[#062445]"
                    >
                      <img
                        src={img.previewUrl}
                        alt={`Seçilen ilan fotoğrafı ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label="Fotoğrafı kaldır"
                        onClick={() => removeImage(img.id)}
                        className="absolute top-1.5 right-1.5 w-8 h-8 rounded-lg bg-[#011835]/85 border border-white/25 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 7. İlan Durumu */}
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-[136px_1fr] md:grid-cols-[152px_1fr] items-center gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2 text-[13.5px] font-bold text-white">
                  <Box className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>
                    İlan Durumu <span className="text-[#F97316]">*</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={condition === 'second_hand'}
                    onClick={() => setCondition('second_hand')}
                    className={`min-h-[44px] px-3 rounded-full border flex items-center gap-2.5 text-[13px] font-semibold transition-all ${
                      condition === 'second_hand'
                        ? 'bg-gradient-to-r from-[#0B5A7A] to-[#084461] border-[#22D3EE] text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                        : 'bg-[#062445]/85 border-[#22D3EE]/45 text-white/85 hover:border-[#22D3EE]/75'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        condition === 'second_hand'
                          ? 'bg-[#22D3EE] text-white shadow-[0_0_8px_rgba(34,211,238,0.7)]'
                          : 'border-2 border-white/80 bg-transparent'
                      }`}
                    >
                      {condition === 'second_hand' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span>İkinci El</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={condition === 'new'}
                    onClick={() => setCondition('new')}
                    className={`min-h-[44px] px-3 rounded-full border flex items-center gap-2.5 text-[13px] font-semibold transition-all ${
                      condition === 'new'
                        ? 'bg-gradient-to-r from-[#0B5A7A] to-[#084461] border-[#22D3EE] text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                        : 'bg-[#062445]/85 border-[#22D3EE]/45 text-white/85 hover:border-[#22D3EE]/75'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        condition === 'new'
                          ? 'bg-[#22D3EE] text-white shadow-[0_0_8px_rgba(34,211,238,0.7)]'
                          : 'border-2 border-white/80 bg-transparent'
                      }`}
                    >
                      {condition === 'new' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span>Sıfır</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 8. İlanı Yayınla CTA */}
            <div className="px-4 pt-2 pb-5">
              <button
                type="submit"
                className="w-full min-h-[52px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 active:scale-[0.99] text-white font-display font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-[0_6px_22px_rgba(249,115,22,0.5)] transition-all"
              >
                <Plus className="w-6 h-6 stroke-[2.8]" />
                <span>İlanı Yayınla</span>
              </button>
            </div>
          </form>
        )}

        {step === 'preview' && (
          <div className="space-y-4">
            <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/95 to-[#021936]/98 border border-[#22D3EE]/60 shadow-[0_0_24px_rgba(34,211,238,0.16)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#22D3EE]/30 flex items-center justify-between">
                <h1 className="font-display text-lg font-bold text-white">
                  İlan Önizleme
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#22D3EE]/15 border border-[#22D3EE]/45 text-[11px] font-semibold text-[#67E8F9]">
                  Yönetici Onayı Bekleyecek
                </span>
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 p-3 bg-[#021733]">
                  {images.map((img, idx) => (
                    <div
                      key={img.id}
                      className="aspect-square rounded-xl overflow-hidden border border-[#22D3EE]/40"
                    >
                      <img
                        src={img.previewUrl}
                        alt={`Önizleme ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="p-4 space-y-2.5">
                <div className="font-display text-2xl font-extrabold text-[#FBBF24] tabular-nums">
                  {formatPriceTRY(Number(priceStr || 0))}
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  {title}
                </h2>
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-white/80">
                  <span>
                    {district && neighborhood
                      ? `${district} / ${neighborhood}`
                      : resolvedFirestoreLocation}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedCategoryNode
                      ? subCategory
                        ? `${selectedCategoryNode.label} / ${subCategory}`
                        : selectedCategoryNode.label
                      : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{condition === 'new' ? 'Sıfır' : 'İkinci El'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#22D3EE]">@{currentUsername}</span>
                </div>
                <p className="text-sm text-white/90 pt-2 border-t border-[#22D3EE]/20 whitespace-pre-line leading-relaxed">
                  {description}
                </p>
              </div>
            </div>

            <label className="rounded-2xl bg-[#052345]/90 border border-[#22D3EE]/45 p-4 flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedRules}
                onChange={(e) => setConfirmedRules(e.target.checked)}
                className="w-5 h-5 mt-0.5 rounded accent-[#22D3EE] shrink-0"
              />
              <span className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
                İlan bilgilerimi önizledim ve doğruluğunu onaylıyorum. Yönetici onayından sonra
                ilanımın herkes tarafından görüntülenebileceğini kabul ediyorum.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting || rewardedAdBusy}
                onClick={() => setStep('form')}
                className="min-h-[48px] rounded-full border border-[#22D3EE]/55 bg-[#06294B]/85 hover:bg-[#0B3966] disabled:opacity-60 text-white text-sm font-semibold transition-all"
              >
                Düzenlemeye Dön
              </button>
              <button
                type="button"
                disabled={submitting || rewardedAdBusy}
                onClick={() => void handleSubmitForReview()}
                className="min-h-[48px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(249,115,22,0.45)] transition-all"
              >
                <Send className="w-4 h-4" />
                {rewardedAdBusy
                  ? 'Reklam Hazırlanıyor...'
                  : submitting
                  ? 'Gönderiliyor...'
                  : 'İncelemeye Gönder'}
              </button>
            </div>
          </div>
        )}
      </main>

      {rewardedAdBusy && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="rounded-2xl bg-[#042143] border border-[#22D3EE]/60 shadow-[0_14px_36px_rgba(0,0,0,0.6)] px-5 py-4 flex items-center gap-3 text-white">
            <Loader2 className="w-5 h-5 text-[#22D3EE] animate-spin shrink-0" />
            <span className="text-sm font-semibold">Ödüllü reklam hazırlanıyor...</span>
          </div>
        </div>
      )}

      {rewardedAdNotice && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="create-rewarded-ad-notice-title"
            className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertCircle
                  className={`w-5 h-5 shrink-0 ${
                    rewardedAdNotice.isError ? 'text-red-400' : 'text-[#FBBF24]'
                  }`}
                />
                <h2
                  id="create-rewarded-ad-notice-title"
                  className="font-display text-base font-bold text-white"
                >
                  {rewardedAdNotice.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setRewardedAdNotice(null)}
                className="w-8 h-8 rounded-full bg-[#062B52] border border-[#22D3EE]/40 flex items-center justify-center text-white/80 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              {rewardedAdNotice.message}
            </p>

            <button
              type="button"
              onClick={() => setRewardedAdNotice(null)}
              className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-[0_4px_14px_rgba(249,115,22,0.4)] hover:brightness-105 active:scale-[0.99] transition-all"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </>
  );
};
