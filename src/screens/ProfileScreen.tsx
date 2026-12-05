import React, { useEffect, useMemo, useState } from 'react';
import { updateProfile } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  BadgeCheck,
  Bell,
  Calendar,
  Camera,
  Clock,
  Edit3,
  Eye,
  Heart,
  LayoutGrid,
  Lock,
  MapPin,
  Megaphone,
  MoreVertical,
  Package,
  Pause,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Trash2,
  User as UserIcon,
  UserPen,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AUTHORIZED_ADMIN_UID,
  FETHIYE_LOCATIONS,
  formatFirestoreDate,
  formatPriceTRY,
  Listing,
  PrivateUserInfo,
} from '../types';
import {
  deleteOwnListingPhotos,
  deleteOwnStorageFileByUrl,
  mapStorageErrorTR,
  uploadUserImage,
  validateImageFile,
} from '../utils/storageMedia';

interface ProfileScreenProps {
  currentUid: string | null;
  username: string | null;
  privateInfo: PrivateUserInfo | null;
  isAdmin: boolean;
  myListings: Listing[];
  approvedListings?: Listing[];
  unreadNotifications?: number;
  currentUserPhotoUrl?: string | null;
  emailVerified?: boolean;
  accountCreatedAt?: string | null;
  initialTab?: ProfileTabId;
  onOpenNotifications?: () => void;
  onOpenSettings: () => void;
  onOpenAdminPanel: () => void;
  onSelectListing: (listing: Listing) => void;
  onEditListing: (listing: Listing) => void;
  onCreateListing: () => void;
  onRequireAuth: () => void;
}

export type ProfileTabId = 'my_listings' | 'favorites' | 'history';

function toDateObj(value: unknown): Date | null {
  if (!value) return null;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function formatMembershipDuration(createdAt: unknown, fallbackIso?: string | null): string {
  const joined = toDateObj(createdAt) ?? toDateObj(fallbackIso);
  if (!joined) return 'Yeni';
  const diffMs = Math.max(0, Date.now() - joined.getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return 'Yeni';
  if (days < 30) return `${days} Gün`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} Ay`;
  const years = Math.floor(months / 12);
  return `${years} Yıl`;
}

function formatRelativeDate(value: unknown): string {
  const date = toDateObj(value);
  if (!date) return '';
  const diffMs = Math.max(0, Date.now() - date.getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Bugün';
  if (days === 1) return 'Dün';
  if (days < 7) return `${days} gün önce`;
  const weeks = Math.floor(days / 7);
  if (days < 30) return `${weeks} hafta önce`;
  return formatFirestoreDate(date);
}

function loadStringArray(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadViewsCount(listings: Listing[]): number {
  try {
    const raw = window.localStorage.getItem('fethiyede_ara_listing_views');
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== 'object') return 0;
    return listings.reduce((sum, item) => {
      const count = parsed[item.id];
      return sum + (typeof count === 'number' && count > 0 ? count : 0);
    }, 0);
  } catch {
    return 0;
  }
}

const ProfileListingThumb: React.FC<{ listing: Listing }> = ({ listing }) => {
  const [failed, setFailed] = useState(false);
  const coverUrl = !failed && listing.images.length > 0 ? listing.images[0] : null;

  return (
    <div className="relative w-[116px] sm:w-[132px] h-[82px] sm:h-[88px] rounded-xl overflow-hidden border border-[#22D3EE]/35 bg-[#052345] shrink-0">
      {coverUrl ? (
        <img
          src={coverUrl}
          alt={listing.title}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#22D3EE]/70">
          <Package className="w-7 h-7" />
        </div>
      )}
      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 border border-white/20 text-[10.5px] font-bold text-white flex items-center gap-1 tabular-nums">
        <Camera className="w-3 h-3 text-white" />
        {listing.images.length}
      </span>
    </div>
  );
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  currentUid,
  username,
  privateInfo,
  isAdmin,
  myListings,
  approvedListings = [],
  unreadNotifications = 0,
  currentUserPhotoUrl = null,
  emailVerified = false,
  accountCreatedAt = null,
  initialTab = 'my_listings',
  onOpenNotifications,
  onOpenSettings,
  onOpenAdminPanel,
  onSelectListing,
  onEditListing,
  onCreateListing,
  onRequireAuth,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(currentUserPhotoUrl);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [userLocation, setUserLocation] = useState('Fethiye');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [historyIds, setHistoryIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [draftLocation, setDraftLocation] = useState('Fethiye');
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!currentUid) {
      setAvatarUrl(null);
      setFavoriteIds([]);
      setHistoryIds([]);
      return;
    }

    try {
      const savedAvatar = window.localStorage.getItem(`fethiyede_ara_avatar_${currentUid}`);
      setAvatarUrl(currentUserPhotoUrl || savedAvatar || null);
      setAvatarFailed(false);

      const savedLoc = window.localStorage.getItem(`fethiyede_ara_profile_location_${currentUid}`);
      const loc = savedLoc || 'Fethiye';
      setUserLocation(loc);
      setDraftLocation(loc);
    } catch {
      setAvatarUrl(currentUserPhotoUrl || null);
    }

    setFavoriteIds(loadStringArray(`fethiyede_ara_favorites_${currentUid}`));
    setHistoryIds(loadStringArray(`fethiyede_ara_history_${currentUid}`));
  }, [currentUid, currentUserPhotoUrl]);

  const allKnownListingsMap = useMemo(() => {
    const map = new Map<string, Listing>();
    for (const item of approvedListings) map.set(item.id, item);
    for (const item of myListings) map.set(item.id, item);
    return map;
  }, [approvedListings, myListings]);

  const favoriteListings = useMemo(
    () =>
      favoriteIds
        .map((id) => allKnownListingsMap.get(id))
        .filter((item): item is Listing => Boolean(item && item.status === 'approved')),
    [favoriteIds, allKnownListingsMap]
  );

  const historyListings = useMemo(
    () =>
      historyIds
        .map((id) => allKnownListingsMap.get(id))
        .filter((item): item is Listing => Boolean(item)),
    [historyIds, allKnownListingsMap]
  );

  const totalViewsCount = useMemo(() => loadViewsCount(myListings), [myListings]);
  const membershipDuration = useMemo(
    () => formatMembershipDuration(privateInfo?.createdAt, accountCreatedAt),
    [privateInfo?.createdAt, accountCreatedAt]
  );

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentUid) return;

    setErrorMsg('');
    setFeedback('');
    try {
      validateImageFile(file);
    } catch (err) {
      setErrorMsg(mapStorageErrorTR(err));
      return;
    }

    const previousAvatarUrl = avatarUrl;
    setUploadingAvatar(true);
    try {
      const url = await uploadUserImage('avatars', currentUid, file, {
        compress: false,
      });
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { photoURL: url });
      }
      try {
        window.localStorage.setItem(`fethiyede_ara_avatar_${currentUid}`, url);
      } catch {
        // Ignore storage quota error
      }
      setAvatarUrl(url);
      setAvatarFailed(false);
      setFeedback('Profil fotoğrafınız güncellendi.');

      if (previousAvatarUrl && previousAvatarUrl !== url) {
        await deleteOwnStorageFileByUrl(previousAvatarUrl, currentUid, [
          `avatars/${currentUid}/`,
          `listings/${currentUid}/avatar_`,
        ]);
      }
    } catch (err) {
      setErrorMsg(mapStorageErrorTR(err));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) return;
    setUserLocation(draftLocation);
    try {
      window.localStorage.setItem(`fethiyede_ara_profile_location_${currentUid}`, draftLocation);
    } catch {
      // Ignore storage error
    }
    setEditModalOpen(false);
    setFeedback('Profil bilgileriniz güncellendi.');
  };

  const handleArchiveToggle = async (listing: Listing) => {
    setOpenMenuId(null);
    setErrorMsg('');
    setFeedback('');
    setBusyId(listing.id);

    const nextStatus = listing.status === 'archived' || listing.status === 'rejected' ? 'pending' : 'archived';
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        nextStatus === 'archived'
          ? `"${listing.title}" pasif duruma alındı.`
          : `"${listing.title}" yeniden yayınlanmak üzere incelemeye gönderildi.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setErrorMsg('');
    setFeedback('');
    setBusyId(target.id);
    try {
      await deleteDoc(doc(db, 'listings', target.id));
      if (currentUid && target.ownerId === currentUid) {
        await deleteOwnListingPhotos(currentUid, target.images);
      }
      setFeedback(`"${target.title}" ilanı silindi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${target.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveFavorite = (listingId: string) => {
    if (!currentUid) return;
    setOpenMenuId(null);
    const next = favoriteIds.filter((id) => id !== listingId);
    setFavoriteIds(next);
    try {
      window.localStorage.setItem(`fethiyede_ara_favorites_${currentUid}`, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleRemoveHistory = (listingId: string) => {
    if (!currentUid) return;
    setOpenMenuId(null);
    const next = historyIds.filter((id) => id !== listingId);
    setHistoryIds(next);
    try {
      window.localStorage.setItem(`fethiyede_ara_history_${currentUid}`, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const renderShell = (content: React.ReactNode) => (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-28">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="profTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="profTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="profTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#profTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#profTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#profTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <img
              src="/assets/splash/logo.webp"
              alt="Fethiyede Ara logosu"
              width={384}
              height={304}
              decoding="async"
              fetchPriority="high"
              className="w-[52px] sm:w-[58px] h-auto shrink-0 select-none pointer-events-none"
            />
            <div className="flex flex-col items-start min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-[20px] sm:text-[22px] font-extrabold italic tracking-tight text-white leading-none whitespace-nowrap">
                  Fethiyede
                </span>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm shrink-0">
                  <span className="font-display text-[20px] sm:text-[22px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                    Ara
                  </span>
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 max-w-full">
                <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
                <p className="text-[9.5px] sm:text-[10.5px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap truncate">
                  İkinci El Eşya İlan Platformu
                </p>
                <span className="w-3 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Bildirimler"
              className="relative min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Bell className="w-6 h-6 stroke-[1.9]" />
              {unreadNotifications > 0 ? (
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Ayarlar"
              className="min-w-[42px] min-h-[42px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] shadow-[0_0_10px_rgba(34,211,238,0.18)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        {content}
      </div>
    </div>
  );

  if (!currentUid) {
    return renderShell(
      <main className="px-3.5 py-8 max-w-md mx-auto">
        <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/95 to-[#021936]/98 border border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14)] p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#22D3EE]/35 to-[#0891B2]/55 border-2 border-white/80 shadow-[0_0_16px_rgba(34,211,238,0.45)] flex items-center justify-center mx-auto text-white">
            <UserIcon className="w-7 h-7" />
          </div>
          <h1 className="font-display text-lg font-bold text-white">
            Hesabınıza Giriş Yapın
          </h1>
          <p className="text-sm text-white/80 leading-relaxed">
            İlanlarınızı yönetmek, favorilerinizi görmek ve ayarlarınıza erişmek için giriş
            yapın.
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
    );
  }

  const canAccessAdminPanel = Boolean(
    isAdmin && currentUid && currentUid === AUTHORIZED_ADMIN_UID
  );

  const displayedListings =
    activeTab === 'my_listings'
      ? myListings
      : activeTab === 'favorites'
      ? favoriteListings
      : historyListings;

  return renderShell(
    <main className="px-3.5 pt-1 pb-4 space-y-3.5">
      {feedback && (
        <div className="p-3 rounded-2xl bg-[#06365A]/90 border border-[#22D3EE]/55 text-xs text-[#A5F3FC] flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button
            type="button"
            aria-label="Bildirimi kapat"
            onClick={() => setFeedback('')}
            className="text-white/75 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-2xl bg-red-950/85 border border-red-400/60 text-xs text-red-100 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button
            type="button"
            aria-label="Hatayı kapat"
            onClick={() => setErrorMsg('')}
            className="text-red-200 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. Profile Identity Row */}
      <section className="pt-1 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Avatar + Camera Change Trigger */}
          <div className="relative shrink-0">
            <div className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full border-[3px] border-white/95 shadow-[0_0_20px_rgba(34,211,238,0.45)] overflow-hidden bg-gradient-to-b from-[#17A7BE] to-[#084963] flex items-center justify-center">
              {avatarUrl && !avatarFailed ? (
                <img
                  src={avatarUrl}
                  alt={username ?? 'Profil fotoğrafı'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserIcon className="w-11 h-11 text-white/95" />
              )}
            </div>

            <label
              aria-label="Profil fotoğrafını değiştir"
              className={`absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#06294B] border border-[#22D3EE]/85 shadow-[0_0_10px_rgba(34,211,238,0.4)] flex items-center justify-center text-white transition-transform ${
                uploadingAvatar
                  ? 'opacity-60 pointer-events-none'
                  : 'cursor-pointer hover:bg-[#0B3C6A] active:scale-95'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                type="file"
                accept="image/*"
                disabled={uploadingAvatar}
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Username + Verified Badge + Membership + Location */}
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="font-display text-[20px] sm:text-[22px] font-bold text-white leading-tight truncate">
                {username ?? 'kullanici'}
              </h1>
              {(emailVerified || canAccessAdminPanel) && (
                <BadgeCheck
                  aria-label="Doğrulanmış hesap"
                  className="w-5 h-5 text-[#22D3EE] fill-[#0891B2]/35 shrink-0"
                />
              )}
            </div>

            <p className="text-[12.5px] sm:text-[13px] text-white/85 leading-snug truncate">
              {canAccessAdminPanel ? 'Yönetici · İlan Sahibi' : 'Üye · İlan Sahibi'}
            </p>

            <div className="flex items-center gap-1 text-[12.5px] text-white/90 pt-0.5">
              <MapPin className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
              <span className="truncate">{userLocation}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setDraftLocation(userLocation);
            setEditModalOpen(true);
          }}
          className="min-h-[38px] px-3 rounded-full bg-[#06365A]/90 border border-[#22D3EE]/75 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#0A4A78] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <UserPen className="w-3.5 h-3.5 text-[#67E8F9]" />
          <span>Profili Düzenle</span>
        </button>
      </section>

      {/* 2. 4-Column Statistics Strip */}
      <section
        aria-label="Profil istatistikleri"
        className="rounded-2xl bg-gradient-to-b from-[#06294D]/95 to-[#031C3A]/95 border border-[#22D3EE]/50 shadow-[0_0_16px_rgba(34,211,238,0.12)] grid grid-cols-[0.82fr_0.86fr_1.3fr_1.02fr] divide-x divide-[#22D3EE]/25 py-2.5 px-0.5"
      >
        <div className="px-1 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-1 text-white">
            <Megaphone className="w-4 h-4 text-white/90 shrink-0" />
            <span className="font-display text-[17px] sm:text-[18px] font-bold tabular-nums leading-none">
              {myListings.length}
            </span>
          </div>
          <span className="mt-1 text-[10.5px] sm:text-[11px] text-white/85 leading-tight whitespace-nowrap">
            İlanım
          </span>
        </div>

        <div className="px-1 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-1 text-white">
            <Heart className="w-4 h-4 text-white/90 shrink-0" />
            <span className="font-display text-[17px] sm:text-[18px] font-bold tabular-nums leading-none">
              {favoriteListings.length}
            </span>
          </div>
          <span className="mt-1 text-[10.5px] sm:text-[11px] text-white/85 leading-tight whitespace-nowrap">
            Favorim
          </span>
        </div>

        <div className="px-1 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-1 text-white">
            <Eye className="w-4 h-4 text-white/90 shrink-0" />
            <span className="font-display text-[17px] sm:text-[18px] font-bold tabular-nums leading-none">
              {totalViewsCount}
            </span>
          </div>
          <span className="mt-1 text-[10.5px] sm:text-[11px] text-white/85 leading-tight whitespace-nowrap">
            İlan Görüntülenme
          </span>
        </div>

        <div className="px-1 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-1 text-white">
            <Calendar className="w-4 h-4 text-white/90 shrink-0" />
            <span className="font-display text-[16px] sm:text-[17px] font-bold tabular-nums leading-none whitespace-nowrap">
              {membershipDuration}
            </span>
          </div>
          <span className="mt-1 text-[10.5px] sm:text-[11px] text-white/85 leading-tight whitespace-nowrap">
            Üyelik Süresi
          </span>
        </div>
      </section>

      {/* 3. Profile Tabs + 4. Listing Cards Container */}
      <section>
        {/* Attached Tabs Header */}
        <div
          role="tablist"
          aria-label="Profil sekmeleri"
          className="flex items-end"
        >
          {(
            [
              {
                id: 'my_listings' as const,
                label: `İlanlarım (${myListings.length})`,
                icon: LayoutGrid,
                inactiveCorner: 'rounded-tl-[18px] border-l',
              },
              {
                id: 'favorites' as const,
                label: `Favorilerim (${favoriteListings.length})`,
                icon: Heart,
                inactiveCorner: '',
              },
              {
                id: 'history' as const,
                label:
                  historyListings.length > 0
                    ? `Geçmişim (${historyListings.length})`
                    : 'Geçmişim',
                icon: Clock,
                inactiveCorner: 'rounded-tr-[18px] border-r',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setOpenMenuId(null);
                  setActiveTab(item.id);
                }}
                className={`relative flex-auto min-h-[46px] px-1.5 sm:px-3 flex items-center justify-center gap-1 sm:gap-1.5 text-[11.5px] sm:text-[13px] font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
                  isSelected
                    ? 'rounded-t-[18px] bg-gradient-to-b from-[#22D3EE]/60 via-[#0891B2]/55 to-[#042347] border-t border-l border-r border-[#22D3EE]/85 text-white z-10 shadow-[0_-4px_18px_rgba(34,211,238,0.28)]'
                    : `${item.inactiveCorner} bg-[#031B3A]/95 border-t border-b border-[#22D3EE]/35 border-b-[#22D3EE]/55 text-white/85 hover:text-white`
                }`}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{item.label}</span>
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-[1.5px] left-2 right-2 h-[3px] rounded-full bg-gradient-to-r from-[#22D3EE] via-white to-[#22D3EE] shadow-[0_0_12px_2px_rgba(34,211,238,0.9)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Panel Body */}
        <div className="rounded-b-[22px] bg-gradient-to-b from-[#042347]/95 to-[#021936]/98 border-x border-b border-[#22D3EE]/55 shadow-[0_0_24px_rgba(34,211,238,0.14),0_12px_32px_rgba(0,0,0,0.4)] p-2.5 sm:p-3 space-y-2.5">
          {displayedListings.length === 0 ? (
            <div className="rounded-2xl bg-[#052345]/75 border border-[#22D3EE]/30 py-8 px-4 text-center space-y-2">
              <Package className="w-8 h-8 text-[#22D3EE]/80 mx-auto" />
              <p className="font-display text-sm sm:text-base font-bold text-white">
                {activeTab === 'my_listings'
                  ? 'Henüz ilanınız bulunmuyor'
                  : activeTab === 'favorites'
                  ? 'Henüz favori ilanınız yok'
                  : 'Henüz görüntülediğiniz bir ilan yok'}
              </p>
              <p className="text-xs text-white/70">
                {activeTab === 'my_listings'
                  ? 'Aşağıdaki Yeni İlan Ver butonuna dokunarak ilk ilanınızı oluşturabilirsiniz.'
                  : activeTab === 'favorites'
                  ? 'Beğendiğiniz ilanların kalp simgesine dokunarak burada saklayabilirsiniz.'
                  : 'İncelediğiniz ilanlar burada kronolojik olarak listelenir.'}
              </p>
            </div>
          ) : (
            displayedListings.map((listing) => {
              const isMenuOpen = openMenuId === listing.id;
              const isBusy = busyId === listing.id;
              const isOwner = listing.ownerId === currentUid;

              let statusLabel = 'Yayında';
              let statusClass =
                'bg-[#0B5550]/75 border-[#2DD4BF]/70 text-[#A7F3D0]';
              if (listing.status === 'archived') {
                statusLabel = 'Pasif';
                statusClass = 'bg-[#1B3352]/90 border-white/35 text-white/90';
              } else if (listing.status === 'pending') {
                statusLabel = 'İncelemede';
                statusClass = 'bg-[#0A3D62]/85 border-[#22D3EE]/60 text-[#67E8F9]';
              } else if (listing.status === 'rejected') {
                statusLabel = 'Reddedildi';
                statusClass = 'bg-red-950/80 border-red-400/60 text-red-200';
              }

              return (
                <div
                  key={listing.id}
                  className="relative rounded-2xl bg-gradient-to-r from-[#072B50]/90 to-[#042140]/95 border border-[#22D3EE]/45 p-2.5 flex items-center gap-2.5 sm:gap-3"
                >
                  {/* Thumbnail */}
                  <button
                    type="button"
                    onClick={() => onSelectListing(listing)}
                    className="shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-xl"
                  >
                    <ProfileListingThumb listing={listing} />
                  </button>

                  {/* Listing Details */}
                  <button
                    type="button"
                    onClick={() => onSelectListing(listing)}
                    className="min-w-0 flex-1 text-left space-y-1 focus-visible:outline-none"
                  >
                    <h2 className="text-[13.5px] sm:text-[14.5px] font-bold text-white line-clamp-1 leading-snug">
                      {listing.title}
                    </h2>
                    <div className="font-display text-[15.5px] sm:text-[17px] font-extrabold text-[#FBBF24] tabular-nums leading-tight">
                      {formatPriceTRY(listing.price)}
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px] sm:text-[11.5px] text-white/80 pt-0.5 min-w-0">
                      <span className="inline-flex items-center gap-1 truncate min-w-0">
                        <MapPin className="w-3 h-3 text-[#22D3EE] shrink-0" />
                        <span className="truncate">{listing.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                        <Calendar className="w-3 h-3 text-white/75 shrink-0" />
                        <span>{formatRelativeDate(listing.createdAt)}</span>
                      </span>
                    </div>
                  </button>

                  {/* Right Side: 3-Dot Menu + Status Badge */}
                  <div className="flex flex-col items-end justify-between self-stretch shrink-0 gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label="İlan seçenekleri"
                        aria-expanded={isMenuOpen}
                        onClick={() =>
                          setOpenMenuId((prev) => (prev === listing.id ? null : listing.id))
                        }
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 active:scale-95 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <>
                          <button
                            type="button"
                            aria-label="Menüyü kapat"
                            onClick={() => setOpenMenuId(null)}
                            className="fixed inset-0 z-30 cursor-default"
                          />
                          <div
                            role="menu"
                            className="absolute right-0 top-9 z-40 w-44 rounded-2xl bg-[#052347]/95 backdrop-blur-md border border-[#22D3EE]/70 shadow-[0_12px_30px_rgba(0,0,0,0.65)] divide-y divide-[#22D3EE]/25 overflow-hidden"
                          >
                            {activeTab === 'my_listings' && isOwner ? (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onEditListing(listing);
                                  }}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-white hover:bg-[#0B3866]/80"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[#22D3EE]" />
                                  <span>Düzenle</span>
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleArchiveToggle(listing)}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-white hover:bg-[#0B3866]/80"
                                >
                                  {listing.status === 'archived' ||
                                  listing.status === 'rejected' ? (
                                    <>
                                      <RefreshCw className="w-3.5 h-3.5 text-[#34D399]" />
                                      <span>Yeniden Yayınla</span>
                                    </>
                                  ) : (
                                    <>
                                      <Pause className="w-3.5 h-3.5 text-[#FBBF24]" />
                                      <span>Pasife Al</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(listing);
                                  }}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-red-300 hover:bg-[#0B3866]/80"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                                  <span>Sil</span>
                                </button>
                              </>
                            ) : activeTab === 'favorites' ? (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onSelectListing(listing);
                                  }}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-white hover:bg-[#0B3866]/80"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#22D3EE]" />
                                  <span>İlanı Gör</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleRemoveFavorite(listing.id)}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-red-300 hover:bg-[#0B3866]/80"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                                  <span>Favoriden Kaldır</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onSelectListing(listing);
                                  }}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-white hover:bg-[#0B3866]/80"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#22D3EE]" />
                                  <span>İlanı Gör</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => handleRemoveHistory(listing.id)}
                                  className="w-full min-h-[42px] px-3 flex items-center gap-2.5 text-left text-xs font-semibold text-red-300 hover:bg-[#0B3866]/80"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                                  <span>Geçmişten Kaldır</span>
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${statusClass}`}
                    >
                      {listing.status === 'archived' && <Pause className="w-3 h-3" />}
                      <span>{statusLabel}</span>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 5. Yeni İlan Ver CTA Button */}
      <button
        type="button"
        onClick={onCreateListing}
        className="w-full min-h-[52px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 active:scale-[0.99] text-white font-display font-bold text-base sm:text-lg flex items-center justify-center gap-2 shadow-[0_6px_22px_rgba(249,115,22,0.5)] transition-all"
      >
        <Plus className="w-6 h-6 stroke-[2.8]" />
        <span>Yeni İlan Ver</span>
      </button>

      {/* Modal: Profili Düzenle */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLocation}
            className="w-full max-w-md rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-white">
                Profili Düzenle
              </h2>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setEditModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#062B52] border border-[#22D3EE]/45 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[#072B50]/80 border border-[#22D3EE]/35 space-y-1.5 text-xs text-white/85">
              <div className="flex items-center gap-1.5 text-[#67E8F9] font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>Sabit Hesap Bilgileri</span>
              </div>
              <p>Kullanıcı Adı: @{username ?? 'kullanici'}</p>
              {privateInfo && (
                <>
                  <p>Ad Soyad: {privateInfo.fullName}</p>
                  <p>E-posta: {privateInfo.email}</p>
                </>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-location-select"
                className="block text-xs font-bold text-white"
              >
                Fethiye Konumu
              </label>
              <select
                id="profile-location-select"
                value={draftLocation}
                onChange={(e) => setDraftLocation(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D3258]/85 border border-[#22D3EE]/55 text-sm text-white focus:outline-none focus:border-[#22D3EE]"
              >
                <option value="Fethiye" className="bg-[#041E3E]">
                  Fethiye
                </option>
                {FETHIYE_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} className="bg-[#041E3E]">
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {canAccessAdminPanel && (
              <button
                type="button"
                onClick={() => {
                  setEditModalOpen(false);
                  onOpenAdminPanel();
                }}
                className="w-full min-h-[42px] rounded-xl bg-[#083861] border border-[#22D3EE]/50 text-xs font-semibold text-[#67E8F9] flex items-center justify-center gap-2"
              >
                <Shield className="w-4 h-4" />
                <span>Yönetici Panelini Aç</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="min-h-[44px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: İlan Silme Onayı */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[22px] bg-[#042143] border border-[#22D3EE]/60 shadow-[0_16px_42px_rgba(0,0,0,0.65)] p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Trash2 className="w-5 h-5 text-red-400 shrink-0" />
              <h2 className="font-display text-base font-bold text-white">
                İlanı Sil
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              &ldquo;{deleteTarget.title}&rdquo; ilanını kalıcı olarak silmek istediğinize
              emin misiniz?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] rounded-full border border-[#22D3EE]/45 text-white text-xs font-semibold"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[42px] rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold"
              >
                Evet, Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
