import React, { useEffect, useState } from 'react';
import {
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  Info,
  Layers,
  LogOut,
  Mail,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { PrivateUserInfo, ScreenId, UserSettings } from '../types';
import {
  AndroidNotificationPermissionState,
  getAndroidNotificationPermissionStatus,
  isNativeAndroidPermissionsSupported,
  openAndroidAppNotificationSettings,
  requestAndroidNotificationPermission,
} from '../utils/androidPermissions';
import { deleteOwnListingPhotos, deleteOwnStorageFileByUrl } from '../utils/storageMedia';

interface SettingsMenuProps {
  unreadNotifications?: number;
  onBack: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenNotifications?: () => void;
  onOpenMyListings?: () => void;
  onOpenFavorites?: () => void;
  onLoggedOut: () => void;
}

const SettingsTagIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="settingsTagGrad" x1="6" y1="6" x2="30" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="55%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path
      d="M19.8 5.2L29.6 5.2C30.8 5.2 31.8 6.2 31.8 7.4L31.8 17.2C31.8 18.2 31.4 19.2 30.7 19.9L18.4 32.2C17.2 33.4 15.2 33.4 14 32.2L4.8 23C3.6 21.8 3.6 19.8 4.8 18.6L17.1 6.3C17.8 5.6 18.8 5.2 19.8 5.2Z"
      fill="url(#settingsTagGrad)"
      stroke="#FEF08A"
      strokeWidth="1.2"
    />
    <circle cx="25.2" cy="11.2" r="2.6" fill="#032C4B" />
  </svg>
);

const SettingsStarIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="settingsStarGrad" x1="18" y1="3" x2="18" y2="33" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path
      d="M18 3.8L22.3 12.5L31.9 13.9L25 20.6L26.6 30.2L18 25.7L9.4 30.2L11 20.6L4.1 13.9L13.7 12.5L18 3.8Z"
      fill="url(#settingsStarGrad)"
      stroke="#FEF08A"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const SettingsMessageIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <path
      d="M18 5.5C10.5 5.5 4.5 10.6 4.5 17C4.5 20.1 5.9 22.9 8.2 25L6.8 30.2L12.5 27.6C14.2 28.2 16.1 28.5 18 28.5C25.5 28.5 31.5 23.4 31.5 17C31.5 10.6 25.5 5.5 18 5.5Z"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="12.5" cy="17" r="1.5" fill="#FFFFFF" />
    <circle cx="18" cy="17" r="1.5" fill="#FFFFFF" />
    <circle cx="23.5" cy="17" r="1.5" fill="#FFFFFF" />
  </svg>
);

const SettingsBellIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="settingsBellGrad" x1="18" y1="4" x2="18" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="55%" stopColor="#FB923C" />
        <stop offset="100%" stopColor="#F97316" />
      </linearGradient>
    </defs>
    <path
      d="M18 4.2C16.8 4.2 15.8 5.1 15.8 6.3V6.9C11.5 7.9 8.6 11.7 8.6 16.2V21.5L5.8 25.2C5.2 26 5.8 27.2 6.8 27.2H29.2C30.2 27.2 30.8 26 30.2 25.2L27.4 21.5V16.2C27.4 11.7 24.5 7.9 20.2 6.9V6.3C20.2 5.1 19.2 4.2 18 4.2Z"
      fill="url(#settingsBellGrad)"
      stroke="#FEF08A"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 28.4C15.1 30.1 16.4 31.2 18 31.2C19.6 31.2 20.9 30.1 21.5 28.4H14.5Z"
      fill="#F59E0B"
    />
  </svg>
);

export const SettingsMenuScreen: React.FC<SettingsMenuProps> = ({
  unreadNotifications = 0,
  onBack,
  onNavigate,
  onOpenNotifications,
  onOpenMyListings,
  onOpenFavorites,
  onLoggedOut,
}) => {
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut(auth);
      onLoggedOut();
    } finally {
      setSigningOut(false);
    }
  };

  interface MenuItem {
    id: string;
    label: string;
    desc: string;
    icon: React.ReactNode;
    onClick: () => void;
    dividerAfter?: boolean;
  }

  const menuItems: MenuItem[] = [
    {
      id: 'my_listings',
      label: 'İlanlarım',
      desc: 'Yayınladığım ilanları yönet',
      icon: <SettingsTagIcon />,
      onClick: () => (onOpenMyListings ? onOpenMyListings() : onNavigate('profile')),
    },
    {
      id: 'favorites',
      label: 'Favorilerim',
      desc: 'Kaydettiğim ilanlar',
      icon: <SettingsStarIcon />,
      onClick: () => (onOpenFavorites ? onOpenFavorites() : onNavigate('profile')),
    },
    {
      id: 'message_settings',
      label: 'Mesaj Ayarları',
      desc: 'Mesajlaşma tercihleri',
      icon: <SettingsMessageIcon />,
      onClick: () => onNavigate('message_settings'),
    },
    {
      id: 'notification_settings',
      label: 'Bildirim Ayarları',
      desc: 'İlan, mesaj ve uygulama bildirimleri',
      icon: <SettingsBellIcon />,
      onClick: () => onNavigate('notification_settings'),
      dividerAfter: true,
    },
    {
      id: 'privacy_security',
      label: 'Gizlilik ve Güvenlik',
      desc: 'Hesap güvenliği ve gizlilik tercihleri',
      icon: <ShieldCheck className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
      onClick: () => onNavigate('privacy_security'),
    },
    {
      id: 'about',
      label: 'Uygulama Hakkında',
      desc: 'Sürüm, kullanım şartları ve politikalar',
      icon: <Info className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
      onClick: () => onNavigate('about'),
    },
  ];

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-36">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="setTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="setTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="setTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#setTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#setTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#setTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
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
                  İkinci El Eşya ve İlan Platformu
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
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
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
              aria-label="Ayarlar"
              aria-current="page"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#06294B]/90 border border-[#22D3EE]/75 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        {/* Settings Sub-header with Back Button */}
        <div className="px-3.5 pt-0.5 pb-1.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Geri dön"
            className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.4]" />
          </button>
          <h1 className="font-display text-[21px] sm:text-[23px] font-bold text-white tracking-tight leading-none">
            Ayarlar
          </h1>
        </div>

        <div aria-hidden="true" className="px-5 pb-2">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/75 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.6)]" />
        </div>

        {/* Settings Menu Stack */}
        <main className="px-3.5 space-y-2">
          {menuItems.map((item) => (
            <React.Fragment key={item.id}>
              <button
                type="button"
                onClick={item.onClick}
                className="relative overflow-hidden w-full min-h-[58px] sm:min-h-[62px] px-4 py-2 rounded-[26px] bg-gradient-to-b from-[#1691AD]/75 via-[#064366]/92 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.48),inset_2px_0_8px_rgba(34,211,238,0.3),inset_-2px_0_8px_rgba(34,211,238,0.3),0_0_16px_rgba(34,211,238,0.38),0_0_4px_rgba(103,232,249,0.55)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div className="relative z-10 flex-1 min-w-0">
                  <p className="font-display text-[16.5px] sm:text-[17.5px] font-bold text-white leading-tight">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[12px] sm:text-[12.5px] text-white/90 leading-snug truncate">
                    {item.desc}
                  </p>
                </div>
                <ChevronRight
                  className="relative z-10 w-5 h-5 text-white stroke-[2.7] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {item.dividerAfter && (
                <div aria-hidden="true" className="py-1 px-2">
                  <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/80 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
                </div>
              )}
            </React.Fragment>
          ))}

          {/* Sign Out Button */}
          <div className="pt-1.5 pb-4">
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="relative overflow-hidden w-full min-h-[52px] px-5 py-2.5 rounded-full bg-gradient-to-b from-[#591529]/95 via-[#3F0D1E]/95 to-[#280713]/98 border-[1.5px] border-[#F87171]/90 shadow-[inset_0_1.5px_6px_rgba(254,202,202,0.32),0_0_18px_rgba(239,68,68,0.3)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 text-white font-display text-[16.5px] font-bold disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F87171]"
            >
              <LogOut className="w-5 h-5 text-[#F87171] stroke-[2.3] shrink-0" aria-hidden="true" />
              <span>{signingOut ? 'Çıkış Yapılıyor...' : 'Çıkış Yap'}</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
};

type PrivacySection =
  | 'menu'
  | 'password'
  | 'security_info'
  | 'blocked_users'
  | 'privacy_prefs'
  | 'account_data'
  | 'delete_account';

interface PrivacySecurityProps {
  currentUid?: string | null;
  privateInfo: PrivateUserInfo | null;
  settings?: UserSettings;
  unreadNotifications?: number;
  onBack: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
  onOpenNotificationSettings?: () => void;
  onUpdateSettings?: (next: UserSettings) => void;
  onRequireAuth?: () => void;
  onLoggedOut?: () => void;
}

const PrivKeyIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="privKeyGrad" x1="6" y1="30" x2="30" y2="6" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F59E0B" />
        <stop offset="55%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#FEF08A" />
      </linearGradient>
    </defs>
    <path
      d="M23.5 5.2C19.2 5.2 15.8 8.6 15.8 12.9C15.8 14 16 15.1 16.5 16L6.4 26.1C5.9 26.6 5.6 27.3 5.6 28V30.4C5.6 31.1 6.2 31.7 6.9 31.7H10.5C11.2 31.7 11.8 31.1 11.8 30.4V28.4H13.8C14.5 28.4 15.1 27.8 15.1 27.1V25.1H17.1C17.8 25.1 18.4 24.5 18.4 23.8V21.7L20.5 19.6C21.4 20.1 22.4 20.3 23.5 20.3C27.8 20.3 31.2 16.9 31.2 12.6C31.2 8.4 27.8 5.2 23.5 5.2ZM25.4 12.2C24.3 12.2 23.4 11.3 23.4 10.2C23.4 9.1 24.3 8.2 25.4 8.2C26.5 8.2 27.4 9.1 27.4 10.2C27.4 11.3 26.5 12.2 25.4 12.2Z"
      fill="url(#privKeyGrad)"
      stroke="#FEF08A"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
  </svg>
);

const PrivBlockedUserIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <circle cx="14.5" cy="11.2" r="4.8" stroke="#FFFFFF" strokeWidth="2.3" />
    <path
      d="M5.8 28.2C5.8 23.4 9.6 19.8 14.5 19.8C16.1 19.8 17.6 20.2 18.9 20.9"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <circle cx="25.2" cy="24.8" r="5.6" stroke="#FFFFFF" strokeWidth="2.3" />
    <line
      x1="21.4"
      y1="28.6"
      x2="29"
      y2="21"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
  </svg>
);

const PrivDocIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <rect
      x="6.5"
      y="5.5"
      width="23"
      height="25"
      rx="4.2"
      stroke="#FFFFFF"
      strokeWidth="2.3"
    />
    <line x1="11.5" y1="12.5" x2="18.5" y2="12.5" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
    <line x1="11.5" y1="18" x2="24.5" y2="18" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
    <line x1="11.5" y1="23.5" x2="24.5" y2="23.5" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
  </svg>
);

function loadBlockedIdsForUser(uid: string | null | undefined): string[] {
  if (!uid) return [];
  try {
    const raw = window.localStorage.getItem(`fethiyede_ara_blocked_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export const PrivacySecurityScreen: React.FC<PrivacySecurityProps> = ({
  currentUid,
  privateInfo,
  settings,
  unreadNotifications = 0,
  onBack,
  onOpenNotifications,
  onOpenSettings,
  onOpenNotificationSettings,
  onUpdateSettings,
  onRequireAuth,
  onLoggedOut,
}) => {
  const [activeSection, setActiveSection] = useState<PrivacySection>('menu');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Blocked users state
  const [blockedUsers, setBlockedUsers] = useState<{ uid: string; username: string }[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(false);

  // Privacy preferences state
  const effectiveUid = currentUid ?? auth.currentUser?.uid ?? null;
  const hideOnlineKey = effectiveUid ? `fethiyede_ara_privacy_hide_online_${effectiveUid}` : '';
  const districtOnlyKey = effectiveUid ? `fethiyede_ara_privacy_district_only_${effectiveUid}` : '';
  const [hideOnlineStatus, setHideOnlineStatus] = useState<boolean>(() =>
    hideOnlineKey ? readBoolPref(hideOnlineKey, false) : false
  );
  const [showDistrictOnly, setShowDistrictOnly] = useState<boolean>(() =>
    districtOnlyKey ? readBoolPref(districtOnlyKey, false) : false
  );
  const [savingPref, setSavingPref] = useState(false);

  // Delete account state
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const hasPasswordProvider = Boolean(
    auth.currentUser?.providerData.some((p) => p.providerId === 'password')
  );

  useEffect(() => {
    if (!effectiveUid) return;
    setHideOnlineStatus(readBoolPref(`fethiyede_ara_privacy_hide_online_${effectiveUid}`, false));
    setShowDistrictOnly(readBoolPref(`fethiyede_ara_privacy_district_only_${effectiveUid}`, false));
  }, [effectiveUid]);

  useEffect(() => {
    if (activeSection !== 'blocked_users') return;
    let cancelled = false;

    const loadBlocked = async () => {
      const ids = loadBlockedIdsForUser(effectiveUid);
      if (ids.length === 0) {
        if (!cancelled) setBlockedUsers([]);
        return;
      }
      setBlockedLoading(true);
      try {
        const resolved = await Promise.all(
          ids.map(async (blockedUid) => {
            try {
              const snap = await getDoc(doc(db, 'users', blockedUid));
              if (snap.exists()) {
                const data = snap.data() as { username?: string };
                return {
                  uid: blockedUid,
                  username: data.username ? `@${data.username}` : `Kullanıcı (${blockedUid.slice(0, 6)})`,
                };
              }
            } catch {
              // Fallback to masked UID
            }
            return { uid: blockedUid, username: `Kullanıcı (${blockedUid.slice(0, 6)})` };
          })
        );
        if (!cancelled) setBlockedUsers(resolved);
      } finally {
        if (!cancelled) setBlockedLoading(false);
      }
    };

    void loadBlocked();
    return () => {
      cancelled = true;
    };
  }, [activeSection, effectiveUid]);

  const handleUnblockUser = (targetUid: string) => {
    if (!effectiveUid) return;
    const nextIds = loadBlockedIdsForUser(effectiveUid).filter((id) => id !== targetUid);
    try {
      window.localStorage.setItem(`fethiyede_ara_blocked_${effectiveUid}`, JSON.stringify(nextIds));
    } catch {
      // Ignore storage errors
    }
    setBlockedUsers((prev) => prev.filter((item) => item.uid !== targetUid));
  };

  const handleTogglePrivacyFirestore = async (
    key: 'allowMessages' | 'showReadReceipts',
    nextVal: boolean
  ) => {
    if (!effectiveUid || !settings || !onUpdateSettings) return;
    const next: UserSettings = {
      ...settings,
      [key]: nextVal,
    };
    onUpdateSettings(next);
    setSavingPref(true);
    try {
      await setDoc(doc(db, 'users', effectiveUid, 'private', 'settings'), {
        allowMessages: next.allowMessages,
        showReadReceipts: next.showReadReceipts,
        notifyListingStatus: next.notifyListingStatus,
        notifyNewMessages: next.notifyNewMessages,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${effectiveUid}/private/settings`);
    } finally {
      setSavingPref(false);
    }
  };

  const handleToggleLocalPrivacy = (key: 'hideOnline' | 'districtOnly', nextVal: boolean) => {
    if (!effectiveUid) return;
    if (key === 'hideOnline') {
      setHideOnlineStatus(nextVal);
      try {
        window.localStorage.setItem(`fethiyede_ara_privacy_hide_online_${effectiveUid}`, String(nextVal));
      } catch {
        // Ignore storage errors
      }
    } else {
      setShowDistrictOnly(nextVal);
      try {
        window.localStorage.setItem(`fethiyede_ara_privacy_district_only_${effectiveUid}`, String(nextVal));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const user = auth.currentUser;
    if (!user || !user.email) {
      setError('Aktif oturum bulunamadı.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Yeni şifre ve tekrarı eşleşmiyor.');
      return;
    }

    setLoading(true);
    try {
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccess('Şifreniz başarıyla güncellendi.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Mevcut şifreniz doğrulanamadı veya şifre güncellenemedi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError('');

    const user = auth.currentUser;
    if (!user) {
      setDeleteError('Aktif oturum bulunamadı. Lütfen yeniden giriş yapın.');
      return;
    }

    const normalizedConfirm = deleteConfirmText.trim().toLocaleUpperCase('tr-TR');
    if (normalizedConfirm !== 'HESABIMI SİL' && normalizedConfirm !== 'HESABIMI SIL') {
      setDeleteError('Onaylamak için kutucuğa tam olarak "HESABIMI SIL" yazın.');
      return;
    }

    if (hasPasswordProvider && !deletePassword) {
      setDeleteError('Güvenlik doğrulaması için mevcut şifrenizi girmelisiniz.');
      return;
    }

    setDeletingAccount(true);
    try {
      // 1. Reauthenticate first before modifying or deleting any user data
      if (hasPasswordProvider && user.email) {
        const cred = EmailAuthProvider.credential(user.email, deletePassword);
        await reauthenticateWithCredential(user, cred);
      } else {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      }

      // 2. Delete user-owned listings, storage media & notifications
      const myListingsSnap = await getDocs(
        query(collection(db, 'listings'), where('ownerId', '==', user.uid))
      );
      await Promise.all(myListingsSnap.docs.map((item) => deleteDoc(item.ref)));

      await Promise.allSettled([
        ...myListingsSnap.docs.map((item) => {
          const images = item.data()?.images;
          return Array.isArray(images)
            ? deleteOwnListingPhotos(user.uid, images)
            : Promise.resolve();
        }),
        deleteOwnStorageFileByUrl(user.photoURL, user.uid, [
          `avatars/${user.uid}/`,
          `listings/${user.uid}/avatar_`,
        ]),
      ]);

      const myNotifsSnap = await getDocs(
        query(collection(db, 'notifications'), where('userId', '==', user.uid))
      );
      await Promise.all(myNotifsSnap.docs.map((item) => deleteDoc(item.ref)));

      // 3. Clean user's local preferences
      try {
        const suffix = `_${user.uid}`;
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith('fethiyede_ara_') && k.endsWith(suffix)) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // Ignore storage cleanup errors
      }

      // 4. Permanently delete Firebase Auth user account
      await deleteUser(user);
      if (onLoggedOut) {
        onLoggedOut();
      } else {
        onBack();
      }
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Hesap silinemedi. Lütfen bilgilerinizi kontrol edip tekrar deneyin.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleHeaderBack = () => {
    if (activeSection !== 'menu') {
      setError('');
      setSuccess('');
      setDeleteError('');
      setActiveSection('menu');
      return;
    }
    onBack();
  };

  const openSection = (section: PrivacySection) => {
    if (!effectiveUid && section !== 'security_info') {
      if (onRequireAuth) {
        onRequireAuth();
        return;
      }
    }
    setError('');
    setSuccess('');
    setDeleteError('');
    setActiveSection(section);
  };

  const sectionMeta: Record<PrivacySection, { title: string; icon: React.ReactNode }> = {
    menu: {
      title: 'Gizlilik ve Güvenlik',
      icon: <ShieldCheck className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
    },
    password: {
      title: 'Şifre Değiştir',
      icon: <PrivKeyIcon />,
    },
    security_info: {
      title: 'Güvenlik Bilgilendirmesi',
      icon: <Info className="w-8 h-8 text-white stroke-[2.2] shrink-0" aria-hidden="true" />,
    },
    blocked_users: {
      title: 'Engellenen Kullanıcılar',
      icon: <PrivBlockedUserIcon />,
    },
    privacy_prefs: {
      title: 'Gizlilik Tercihleri',
      icon: <EyeOff className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
    },
    account_data: {
      title: 'Veri ve Hesap Bilgileri',
      icon: <PrivDocIcon />,
    },
    delete_account: {
      title: 'Hesabımı Sil',
      icon: <Trash2 className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
    },
  };

  const menuCards: {
    id: string;
    title: string;
    desc: string;
    icon: React.ReactNode;
    onClick: () => void;
  }[] = [
    {
      id: 'password',
      title: 'Şifre Değiştir',
      desc: 'Mevcut şifrenizi doğrulayarak yeni şifre belirleyin.',
      icon: <PrivKeyIcon />,
      onClick: () => openSection('password'),
    },
    {
      id: 'security_info',
      title: 'Güvenlik Bilgilendirmesi',
      desc: 'Hesap güvenliği için öneriler ve dikkat edilmesi gerekenler.',
      icon: <Info className="w-8 h-8 text-white stroke-[2.2] shrink-0" aria-hidden="true" />,
      onClick: () => openSection('security_info'),
    },
    {
      id: 'blocked_users',
      title: 'Engellenen Kullanıcılar',
      desc: 'Engellediğiniz kullanıcıları görüntüleyin ve yönetin.',
      icon: <PrivBlockedUserIcon />,
      onClick: () => openSection('blocked_users'),
    },
    {
      id: 'privacy_prefs',
      title: 'Gizlilik Tercihleri',
      desc: 'Profil ve ilan görünürlüğüyle ilgili tercihlerinizi belirleyin.',
      icon: <EyeOff className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
      onClick: () => openSection('privacy_prefs'),
    },
    {
      id: 'notification_prefs',
      title: 'Bildirim Tercihleri',
      desc: 'Hangi bildirimleri almak istediğinizi seçin.',
      icon: <SettingsBellIcon />,
      onClick: () => {
        if (!effectiveUid && onRequireAuth) {
          onRequireAuth();
          return;
        }
        if (onOpenNotificationSettings) {
          onOpenNotificationSettings();
        }
      },
    },
    {
      id: 'account_data',
      title: 'Veri ve Hesap Bilgileri',
      desc: 'Hesabınıza ait temel bilgileri görüntüleyin.',
      icon: <PrivDocIcon />,
      onClick: () => openSection('account_data'),
    },
    {
      id: 'delete_account',
      title: 'Hesabımı Sil',
      desc: 'Hesabınızı ve ilgili tüm verilerinizi kalıcı olarak silin.',
      icon: <Trash2 className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
      onClick: () => openSection('delete_account'),
    },
  ];

  const currentHeader = sectionMeta[activeSection];
  const createdAtFormatted = auth.currentUser?.metadata?.creationTime
    ? new Date(auth.currentUser.metadata.creationTime).toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-';

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-10">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="privSetTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="privSetTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="privSetTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#privSetTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#privSetTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#privSetTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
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
                  İkinci El Eşya ve İlan Platformu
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
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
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
              onClick={onOpenSettings ?? onBack}
              aria-label="Ayarlar"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#06294B]/90 border border-[#22D3EE]/75 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#0B3966] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        {/* Sub-header with Back Arrow, Shield/Section Icon & Title */}
        <div className="px-3.5 pt-1 pb-1.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleHeaderBack}
            aria-label="Geri dön"
            className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.5]" />
          </button>
          <div className="w-8 h-8 flex items-center justify-center shrink-0">
            {currentHeader.icon}
          </div>
          <h1 className="font-display text-[21px] sm:text-[23px] font-bold text-white tracking-tight leading-none">
            {currentHeader.title}
          </h1>
        </div>

        <div aria-hidden="true" className="px-3.5 pb-2.5">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/85 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.68)]" />
        </div>

        {/* Main 7-Card Menu View (Exact Match to Reference Design) */}
        {activeSection === 'menu' && (
          <main className="px-3.5 space-y-2.5">
            {menuCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className="relative overflow-hidden w-full min-h-[68px] px-3.5 sm:px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                  {card.icon}
                </div>
                <div className="relative z-10 flex-1 min-w-0 pr-1">
                  <p className="font-display text-[16.5px] sm:text-[17.5px] font-bold text-white leading-tight">
                    {card.title}
                  </p>
                  <p className="mt-0.5 text-[12px] sm:text-[12.5px] text-white/90 leading-snug">
                    {card.desc}
                  </p>
                </div>
                <ChevronRight
                  className="relative z-10 w-5 h-5 text-white stroke-[2.7] shrink-0"
                  aria-hidden="true"
                />
              </button>
            ))}
          </main>
        )}

        {/* Sub-view 1: Şifre Değiştir */}
        {activeSection === 'password' && (
          <main className="px-3.5 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),0_0_16px_rgba(34,211,238,0.32)] space-y-4">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
              />
              <p className="text-[13px] text-white/90 leading-relaxed">
                Hesap güvenliğiniz için mevcut şifrenizi doğrulayarak en az 6 karakterli yeni bir
                şifre belirleyebilirsiniz.
              </p>

              {error && (
                <div className="p-3 rounded-xl bg-red-950/75 border border-[#F87171]/70 text-xs text-red-100 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {success && (
                <div className="p-3 rounded-xl bg-[#04364A]/90 border border-[#22D3EE]/70 text-xs text-[#A5F3FC] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
              )}

              {hasPasswordProvider ? (
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-white/90 mb-1.5">
                      Mevcut Şifre
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Mevcut şifrenizi girin"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#021C38]/90 border border-[#22D3EE]/55 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#67E8F9]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/90 mb-1.5">
                      Yeni Şifre
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="En az 6 karakter"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#021C38]/90 border border-[#22D3EE]/55 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#67E8F9]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-white/90 mb-1.5">
                      Yeni Şifre Tekrarı
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Yeni şifrenizi tekrar girin"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#021C38]/90 border border-[#22D3EE]/55 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#67E8F9]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#0891B2] to-[#22D3EE] text-[#011D41] font-display text-sm font-bold shadow-[0_0_16px_rgba(34,211,238,0.45)] hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    {loading ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
                  </button>
                </form>
              ) : (
                <div className="p-3.5 rounded-2xl bg-[#021C38]/85 border border-[#22D3EE]/40 text-xs text-white/90 leading-relaxed">
                  Bu hesap Google ile giriş yöntemi kullanmaktadır. Şifre işlemlerinizi Google
                  hesabınız üzerinden yönetebilirsiniz.
                </div>
              )}
            </div>
          </main>
        )}

        {/* Sub-view 2: Güvenlik Bilgilendirmesi */}
        {activeSection === 'security_info' && (
          <main className="px-3.5 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),0_0_16px_rgba(34,211,238,0.32)] space-y-3">
              <div className="flex items-center gap-2 font-display text-base font-bold text-white">
                <ShieldCheck className="w-5 h-5 text-[#22D3EE] shrink-0" />
                <span>Kimlik ve Gizlilik Kuralları</span>
              </div>
              <p className="text-[13px] text-white/90 leading-relaxed">
                Kayıt sırasında belirlediğiniz kullanıcı adı, ad soyad ve e-posta adresiniz
                güvenlik amacıyla korunur. İlanlarda ve sohbetlerde diğer kullanıcılara yalnızca
                kullanıcı adınız (<strong className="text-[#67E8F9]">@{privateInfo?.username ?? '-'}</strong>) gösterilir.
              </p>
            </div>

            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/55 via-[#064366]/88 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.35),0_0_14px_rgba(34,211,238,0.28)] space-y-2.5 text-[13px] text-white/90 leading-relaxed">
              <p className="font-display text-base font-bold text-white">Güvenlik Önerileri</p>
              <p>• Şifrenizi başka platformlarda kullandığınız şifrelerle aynı tutmayın ve kimseyle paylaşmayın.</p>
              <p>• Alıcı veya satıcılarla iletişimi uygulama içi sohbet üzerinden sürdürün; şüpheli bağlantılara tıklamayın.</p>
              <p>• Yüz yüze teslimatlarda Fethiye merkezde halka açık, güvenli buluşma noktalarını tercih edin.</p>
              <p>• Rahatsızlık veren kullanıcıları sohbet içindeki menüden engelleyebilir veya şikâyet edebilirsiniz.</p>
            </div>
          </main>
        )}

        {/* Sub-view 3: Engellenen Kullanıcılar */}
        {activeSection === 'blocked_users' && (
          <main className="px-3.5 space-y-3">
            {blockedLoading ? (
              <div className="rounded-[24px] p-6 bg-[#02203E]/90 border-[1.5px] border-[#22D3EE]/70 text-center text-sm text-white/80">
                Engellenen kullanıcılar yükleniyor...
              </div>
            ) : blockedUsers.length === 0 ? (
              <div className="relative overflow-hidden rounded-[24px] p-6 bg-gradient-to-b from-[#1691AD]/55 via-[#064366]/88 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.3)] text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#032344] border border-[#22D3EE]/50 flex items-center justify-center">
                  <PrivBlockedUserIcon />
                </div>
                <p className="font-display text-base font-bold text-white">
                  Engellenmiş kullanıcı bulunmuyor
                </p>
                <p className="text-xs text-white/80 leading-relaxed">
                  Sohbet ekranından engellediğiniz kullanıcılar burada listelenir ve istediğiniz
                  zaman engellerini kaldırabilirsiniz.
                </p>
              </div>
            ) : (
              blockedUsers.map((blocked) => (
                <div
                  key={blocked.uid}
                  className="relative overflow-hidden w-full px-4 py-3 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.32)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-white truncate">
                      {blocked.username}
                    </p>
                    <p className="text-xs text-white/75">Mesaj göndermesi engellendi</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblockUser(blocked.uid)}
                    className="min-h-[38px] px-3.5 rounded-full bg-[#032344] border border-[#22D3EE]/80 text-xs font-semibold text-[#67E8F9] hover:bg-[#083862] active:scale-95 transition-all shrink-0"
                  >
                    Engeli Kaldır
                  </button>
                </div>
              ))
            )}
          </main>
        )}

        {/* Sub-view 4: Gizlilik Tercihleri */}
        {activeSection === 'privacy_prefs' && (
          <main className="px-3.5 space-y-3">
            {settings && onUpdateSettings && (
              <>
                <div
                  onClick={() => {
                    if (!savingPref) handleTogglePrivacyFirestore('allowMessages', !settings.allowMessages);
                  }}
                  className="relative overflow-hidden w-full min-h-[70px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.34)] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 pr-1">
                    <p className="font-display text-[16px] font-bold text-white leading-tight">
                      İlanlardan Mesaj Al
                    </p>
                    <p className="mt-0.5 text-[12px] text-white/85 leading-snug">
                      Diğer kullanıcılar ilanlarınız üzerinden sohbet başlatabilir.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.allowMessages}
                    disabled={savingPref}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!savingPref) handleTogglePrivacyFirestore('allowMessages', !settings.allowMessages);
                    }}
                    className={`inline-flex items-center w-[54px] h-[30px] p-[3px] rounded-full transition-colors shrink-0 ${
                      settings.allowMessages
                        ? 'bg-gradient-to-r from-[#06B6D4] to-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                        : 'bg-[#032344] border border-[#22D3EE]/45'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                        settings.allowMessages ? 'translate-x-[24px]' : 'translate-x-0 opacity-80'
                      }`}
                    />
                  </button>
                </div>

                <div
                  onClick={() => {
                    if (!savingPref) handleTogglePrivacyFirestore('showReadReceipts', !settings.showReadReceipts);
                  }}
                  className="relative overflow-hidden w-full min-h-[70px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.34)] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 pr-1">
                    <p className="font-display text-[16px] font-bold text-white leading-tight">
                      Okundu Bilgisi
                    </p>
                    <p className="mt-0.5 text-[12px] text-white/85 leading-snug">
                      Sohbetlerde mesajların okunduğu bilgisini göster.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showReadReceipts}
                    disabled={savingPref}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!savingPref) handleTogglePrivacyFirestore('showReadReceipts', !settings.showReadReceipts);
                    }}
                    className={`inline-flex items-center w-[54px] h-[30px] p-[3px] rounded-full transition-colors shrink-0 ${
                      settings.showReadReceipts
                        ? 'bg-gradient-to-r from-[#06B6D4] to-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                        : 'bg-[#032344] border border-[#22D3EE]/45'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                        settings.showReadReceipts ? 'translate-x-[24px]' : 'translate-x-0 opacity-80'
                      }`}
                    />
                  </button>
                </div>
              </>
            )}

            <div
              onClick={() => handleToggleLocalPrivacy('hideOnline', !hideOnlineStatus)}
              className="relative overflow-hidden w-full min-h-[70px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.34)] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0 pr-1">
                <p className="font-display text-[16px] font-bold text-white leading-tight">
                  Çevrimiçi Durumunu Gizle
                </p>
                <p className="mt-0.5 text-[12px] text-white/85 leading-snug">
                  Sohbet başlığında çevrimiçi durumunun görünmesini sınırla.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hideOnlineStatus}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleLocalPrivacy('hideOnline', !hideOnlineStatus);
                }}
                className={`inline-flex items-center w-[54px] h-[30px] p-[3px] rounded-full transition-colors shrink-0 ${
                  hideOnlineStatus
                    ? 'bg-gradient-to-r from-[#06B6D4] to-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                    : 'bg-[#032344] border border-[#22D3EE]/45'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                    hideOnlineStatus ? 'translate-x-[24px]' : 'translate-x-0 opacity-80'
                  }`}
                />
              </button>
            </div>

            <div
              onClick={() => handleToggleLocalPrivacy('districtOnly', !showDistrictOnly)}
              className="relative overflow-hidden w-full min-h-[70px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.34)] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0 pr-1">
                <p className="font-display text-[16px] font-bold text-white leading-tight">
                  Profil Konumunu Gizle
                </p>
                <p className="mt-0.5 text-[12px] text-white/85 leading-snug">
                  Profil kartında yalnızca Fethiye genel konum bilgisini göster.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showDistrictOnly}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleLocalPrivacy('districtOnly', !showDistrictOnly);
                }}
                className={`inline-flex items-center w-[54px] h-[30px] p-[3px] rounded-full transition-colors shrink-0 ${
                  showDistrictOnly
                    ? 'bg-gradient-to-r from-[#06B6D4] to-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                    : 'bg-[#032344] border border-[#22D3EE]/45'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                    showDistrictOnly ? 'translate-x-[24px]' : 'translate-x-0 opacity-80'
                  }`}
                />
              </button>
            </div>
          </main>
        )}

        {/* Sub-view 5: Veri ve Hesap Bilgileri */}
        {activeSection === 'account_data' && (
          <main className="px-3.5 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),0_0_16px_rgba(34,211,238,0.32)] space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                <span className="text-xs text-white/75">Kullanıcı Adı</span>
                <span className="text-sm font-bold text-[#67E8F9]">
                  @{privateInfo?.username ?? '-'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                <span className="text-xs text-white/75">Ad Soyad</span>
                <span className="text-sm font-semibold text-white">
                  {privateInfo?.fullName ?? '-'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                <span className="text-xs text-white/75">E-posta Adresi</span>
                <span className="text-sm font-semibold text-white truncate max-w-[65%]">
                  {privateInfo?.email ?? auth.currentUser?.email ?? '-'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#22D3EE]/25">
                <span className="text-xs text-white/75">Giriş Yöntemi</span>
                <span className="text-sm font-semibold text-white">
                  {privateInfo?.authProvider === 'google' || !hasPasswordProvider
                    ? 'Google Hesabı'
                    : 'E-posta ve Şifre'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-white/75">Katılım Tarihi</span>
                <span className="text-sm font-semibold text-white">{createdAtFormatted}</span>
              </div>
            </div>
          </main>
        )}

        {/* Sub-view 6: Hesabımı Sil */}
        {activeSection === 'delete_account' && (
          <main className="px-3.5 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#591529]/90 via-[#3B0D1D]/94 to-[#220610]/98 border-[1.5px] border-[#F87171]/85 shadow-[0_0_18px_rgba(239,68,68,0.28)] space-y-4">
              <div className="flex items-start gap-2.5">
                <Trash2 className="w-5 h-5 text-[#F87171] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-white">
                    Kalıcı Hesap Silme İşlemi
                  </h2>
                  <p className="text-xs text-red-100/90 leading-relaxed">
                    Bu işlem geri alınamaz. Hesabınız kalıcı olarak kapatılır, aktif ilanlarınız ve
                    bildirimleriniz silinir.
                  </p>
                </div>
              </div>

              {deleteError && (
                <div className="p-3 rounded-xl bg-red-950/90 border border-[#F87171]/80 text-xs text-red-100 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                  <span>{deleteError}</span>
                </div>
              )}

              <form onSubmit={handleDeleteAccount} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-red-100 mb-1.5">
                    Onaylamak için aşağıya <strong>HESABIMI SIL</strong> yazın
                  </label>
                  <input
                    type="text"
                    required
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="HESABIMI SIL"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A050D]/90 border border-[#F87171]/60 text-sm text-white placeholder:text-red-200/40 focus:outline-none focus:border-[#FCA5A5]"
                  />
                </div>

                {hasPasswordProvider && (
                  <div>
                    <label className="block text-xs font-semibold text-red-100 mb-1.5">
                      Güvenlik Doğrulaması (Mevcut Şifreniz)
                    </label>
                    <input
                      type="password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Mevcut şifrenizi girin"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A050D]/90 border border-[#F87171]/60 text-sm text-white placeholder:text-red-200/40 focus:outline-none focus:border-[#FCA5A5]"
                    />
                  </div>
                )}

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => setActiveSection('menu')}
                    className="flex-1 min-h-[46px] rounded-full bg-white/10 border border-white/25 text-sm font-semibold text-white hover:bg-white/15 transition-all"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={deletingAccount}
                    className="flex-1 min-h-[46px] rounded-full bg-[#DC2626] border border-[#FCA5A5]/70 text-sm font-bold text-white shadow-[0_0_16px_rgba(239,68,68,0.45)] hover:bg-[#EF4444] transition-all disabled:opacity-60"
                  >
                    {deletingAccount ? 'Siliniyor...' : 'Hesabımı Kalıcı Sil'}
                  </button>
                </div>
              </form>
            </div>
          </main>
        )}
      </div>
    </div>
  );
};

interface ToggleSettingsProps {
  uid: string;
  settings: UserSettings;
  onUpdateLocal: (next: UserSettings) => void;
  onBack: () => void;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
}

const MsgNewBubbleIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" fill="none" className="w-9 h-9 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="msgSetBubbleGrad" x1="20" y1="6" x2="20" y2="33" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="45%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path
      d="M20 7.5C11.7 7.5 5 12.9 5 19.6C5 22.8 6.5 25.8 9.1 28L7.4 33.4L13.6 30.6C15.6 31.3 17.8 31.7 20 31.7C28.3 31.7 35 26.3 35 19.6C35 12.9 28.3 7.5 20 7.5Z"
      fill="url(#msgSetBubbleGrad)"
      stroke="#FFFFFF"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="19.6" r="1.8" fill="#1E293B" />
    <circle cx="20" cy="19.6" r="1.8" fill="#1E293B" />
    <circle cx="26" cy="19.6" r="1.8" fill="#1E293B" />
  </svg>
);

const MsgSoundIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" fill="none" className="w-9 h-9 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="msgSetSoundGrad" x1="8" y1="8" x2="28" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="55%" stopColor="#FB923C" />
        <stop offset="100%" stopColor="#EA580C" />
      </linearGradient>
    </defs>
    <path
      d="M7.5 15.2H13.5L22.5 8.5V31.5L13.5 24.8H7.5C6.4 24.8 5.5 23.9 5.5 22.8V17.2C5.5 16.1 6.4 15.2 7.5 15.2Z"
      fill="url(#msgSetSoundGrad)"
      stroke="#FFFFFF"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M26.5 14.2C28.4 16 29.5 18 29.5 20C29.5 22 28.4 24 26.5 25.8"
      stroke="#FACC15"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M30.5 10.6C33.4 13.3 35 16.5 35 20C35 23.5 33.4 26.7 30.5 29.4"
      stroke="#F97316"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </svg>
);

const MsgVibrateIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" fill="none" className="w-9 h-9 shrink-0" aria-hidden="true">
    <rect
      x="13"
      y="7.5"
      width="14"
      height="25"
      rx="3"
      fill="#032C4B"
      stroke="#FACC15"
      strokeWidth="2.3"
    />
    <line x1="17.5" y1="28.5" x2="22.5" y2="28.5" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" />
    <path
      d="M8.5 11.5L5.5 14.8L8.5 18.2L5.5 21.6L8.5 25L5.5 28.3"
      stroke="#FACC15"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M31.5 11.5L34.5 14.8L31.5 18.2L34.5 21.6L31.5 25L34.5 28.3"
      stroke="#FACC15"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const MsgListingAllowIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" fill="none" className="w-9 h-9 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="msgSetCardGrad" x1="8" y1="8" x2="34" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <rect
      x="6"
      y="8"
      width="27"
      height="19"
      rx="4"
      fill="url(#msgSetCardGrad)"
      stroke="#FFFFFF"
      strokeWidth="1.5"
    />
    <circle cx="11.5" cy="14" r="1.4" fill="#FFFFFF" />
    <line x1="15.5" y1="14" x2="27.5" y2="14" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    <line x1="10.5" y1="19.5" x2="27.5" y2="19.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M17.5 23.2H22.2L26.5 27.5C27.2 28.2 27.2 29.4 26.5 30.1L23.5 33.1C22.8 33.8 21.6 33.8 20.9 33.1L16.6 28.8V24.1C16.6 23.6 17 23.2 17.5 23.2Z"
      fill="#F97316"
      stroke="#FFFFFF"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="19.6" cy="26.2" r="1" fill="#FFFFFF" />
  </svg>
);

const MsgReadChecksIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" fill="none" className="w-9 h-9 shrink-0" aria-hidden="true">
    <path
      d="M6.5 21.5L13 28L25.5 13.5"
      stroke="#FFFFFF"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16.5 23L21.5 28L34 13.5"
      stroke="#FACC15"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function readBoolPref(key: string, fallback = true): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

export const MessageSettingsScreen: React.FC<ToggleSettingsProps> = ({
  uid,
  settings,
  onUpdateLocal,
  onBack,
  unreadNotifications = 0,
  onOpenNotifications,
}) => {
  const soundStorageKey = `fethiyede_ara_msg_sound_${uid}`;
  const vibrateStorageKey = `fethiyede_ara_msg_vibrate_${uid}`;

  const [saving, setSaving] = useState(false);
  const [messageSound, setMessageSound] = useState<boolean>(() =>
    readBoolPref(soundStorageKey, true)
  );
  const [messageVibration, setMessageVibration] = useState<boolean>(() =>
    readBoolPref(vibrateStorageKey, true)
  );

  useEffect(() => {
    setMessageSound(readBoolPref(`fethiyede_ara_msg_sound_${uid}`, true));
    setMessageVibration(readBoolPref(`fethiyede_ara_msg_vibrate_${uid}`, true));
  }, [uid]);

  const saveFirestoreToggle = async (
    key: 'notifyNewMessages' | 'allowMessages' | 'showReadReceipts',
    value: boolean
  ) => {
    const next: UserSettings = {
      allowMessages: settings.allowMessages,
      showReadReceipts: settings.showReadReceipts,
      notifyListingStatus: settings.notifyListingStatus,
      notifyNewMessages: settings.notifyNewMessages,
      [key]: value,
    };
    onUpdateLocal(next);
    setSaving(true);
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'settings'), {
        allowMessages: next.allowMessages,
        showReadReceipts: next.showReadReceipts,
        notifyListingStatus: next.notifyListingStatus,
        notifyNewMessages: next.notifyNewMessages,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/settings`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSound = (nextVal: boolean) => {
    setMessageSound(nextVal);
    try {
      window.localStorage.setItem(soundStorageKey, String(nextVal));
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleVibration = (nextVal: boolean) => {
    setMessageVibration(nextVal);
    try {
      window.localStorage.setItem(vibrateStorageKey, String(nextVal));
      if (nextVal && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
    } catch {
      // Ignore storage/vibration errors
    }
  };

  const toggleItems: {
    id: string;
    label: string;
    desc: string;
    icon: React.ReactNode;
    checked: boolean;
    disabled?: boolean;
    onToggle: (next: boolean) => void;
  }[] = [
    {
      id: 'notifyNewMessages',
      label: 'Yeni Mesaj Bildirimi',
      desc: 'Yeni mesaj geldiğinde bildirim al.',
      icon: <MsgNewBubbleIcon />,
      checked: settings.notifyNewMessages,
      disabled: saving,
      onToggle: (next) => saveFirestoreToggle('notifyNewMessages', next),
    },
    {
      id: 'messageSound',
      label: 'Mesaj Sesi',
      desc: 'Yeni mesaj geldiğinde sesli uyarı ver.',
      icon: <MsgSoundIcon />,
      checked: messageSound,
      onToggle: handleToggleSound,
    },
    {
      id: 'messageVibration',
      label: 'Titreşim',
      desc: 'Yeni mesajlarda titreşimli uyarı ver.',
      icon: <MsgVibrateIcon />,
      checked: messageVibration,
      onToggle: handleToggleVibration,
    },
    {
      id: 'allowMessages',
      label: 'İlan Mesajlarına İzin Ver',
      desc: 'Diğer kullanıcılar ilanlarınız üzerinden size mesaj gönderebilir.',
      icon: <MsgListingAllowIcon />,
      checked: settings.allowMessages,
      disabled: saving,
      onToggle: (next) => saveFirestoreToggle('allowMessages', next),
    },
    {
      id: 'showReadReceipts',
      label: 'Okundu Tercihi',
      desc: 'Sohbetlerde okundu bilgisinin işlenmesini açık tut.',
      icon: <MsgReadChecksIcon />,
      checked: settings.showReadReceipts,
      disabled: saving,
      onToggle: (next) => saveFirestoreToggle('showReadReceipts', next),
    },
  ];

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-10">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="msgSetTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="msgSetTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="msgSetTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#msgSetTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#msgSetTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#msgSetTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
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
                  İkinci El Eşya ve İlan Platformu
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
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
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
              onClick={onBack}
              aria-label="Ayarlar"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#06294B]/90 border border-[#22D3EE]/75 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#0B3966] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        <div aria-hidden="true" className="px-3.5 pb-1">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/80 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
        </div>

        {/* Sub-header with Back Arrow, Speech Icon & Title */}
        <div className="px-3.5 py-1.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Geri dön"
            className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.5]" />
          </button>
          <SettingsMessageIcon />
          <h1 className="font-display text-[22px] sm:text-[24px] font-bold text-white tracking-tight leading-none">
            Mesaj Ayarları
          </h1>
        </div>

        <div aria-hidden="true" className="px-3.5 pb-3">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/80 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
        </div>

        {/* 5 Toggle Cards + Bottom Info Box */}
        <main className="px-3.5 space-y-3">
          {toggleItems.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (!item.disabled) item.onToggle(!item.checked);
              }}
              className="relative overflow-hidden w-full min-h-[70px] px-3.5 sm:px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] flex items-center gap-3 cursor-pointer select-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
              />

              <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                {item.icon}
              </div>

              <div
                aria-hidden="true"
                className="relative z-10 w-[1px] self-stretch my-1 bg-gradient-to-b from-transparent via-[#22D3EE]/60 to-transparent shrink-0"
              />

              <div className="relative z-10 flex-1 min-w-0 pr-1">
                <p className="font-display text-[16.5px] sm:text-[17.5px] font-bold text-white leading-tight">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[12px] sm:text-[12.5px] text-white/90 leading-snug">
                  {item.desc}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                aria-label={item.label}
                disabled={item.disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!item.disabled) item.onToggle(!item.checked);
                }}
                className={`relative z-10 inline-flex items-center w-[54px] h-[30px] p-[3px] rounded-full transition-colors shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] ${
                  item.checked
                    ? 'bg-gradient-to-r from-[#06B6D4] to-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                    : 'bg-[#032344] border border-[#22D3EE]/45'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                    item.checked ? 'translate-x-[24px]' : 'translate-x-0 opacity-80'
                  }`}
                />
              </button>
            </div>
          ))}

          {/* Bottom Info Box */}
          <div className="pt-1">
            <div className="relative overflow-hidden w-full px-4 py-3.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/88 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),inset_2px_0_8px_rgba(34,211,238,0.25),inset_-2px_0_8px_rgba(34,211,238,0.25),0_0_16px_rgba(34,211,238,0.34)] flex items-center gap-3">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/85 to-transparent"
              />
              <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                <Info className="w-8 h-8 text-white stroke-[2.2]" aria-hidden="true" />
              </div>
              <div
                aria-hidden="true"
                className="relative z-10 w-[1px] self-stretch my-0.5 bg-gradient-to-b from-transparent via-[#22D3EE]/60 to-transparent shrink-0"
              />
              <p className="relative z-10 flex-1 text-[13px] sm:text-[13.5px] text-white/95 leading-snug font-medium">
                Mesaj ayarlarını dilediğin gibi düzenleyerek daha iyi bir iletişim deneyimi
                yaşayabilirsin.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

const NotifMegaphoneIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" fill="none" className="w-9 h-9 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="notifMegaphoneGrad" x1="8" y1="8" x2="34" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path
      d="M11 22.8V30.2C11 31.3 11.9 32.2 13 32.2H15.2C16.3 32.2 17.2 31.3 17.2 30.2V24.6"
      fill="#F59E0B"
      stroke="#FFFFFF"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M32.5 8.5L15.8 14.5H9.2C7.4 14.5 6 15.9 6 17.7V21.3C6 23.1 7.4 24.5 9.2 24.5H15.8L32.5 30.5C33.6 30.9 34.8 30.1 34.8 28.9V10.1C34.8 8.9 33.6 8.1 32.5 8.5Z"
      fill="url(#notifMegaphoneGrad)"
      stroke="#FFFFFF"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <line x1="16" y1="15" x2="16" y2="24" stroke="#FFFFFF" strokeWidth="1.4" />
  </svg>
);

export const NotificationSettingsScreen: React.FC<ToggleSettingsProps> = ({
  uid,
  settings,
  onUpdateLocal,
  onBack,
  unreadNotifications = 0,
  onOpenNotifications,
}) => {
  const masterStorageKey = `fethiyede_ara_notif_master_${uid}`;
  const favoritesStorageKey = `fethiyede_ara_notif_favorites_${uid}`;
  const announcementsStorageKey = `fethiyede_ara_notif_announcements_${uid}`;

  const [saving, setSaving] = useState(false);
  const [masterEnabled, setMasterEnabled] = useState<boolean>(() =>
    readBoolPref(masterStorageKey, true)
  );
  const [notifyFavorites, setNotifyFavorites] = useState<boolean>(() =>
    readBoolPref(favoritesStorageKey, true)
  );
  const [notifyAnnouncements, setNotifyAnnouncements] = useState<boolean>(() =>
    readBoolPref(announcementsStorageKey, true)
  );

  const [androidPermStatus, setAndroidPermStatus] =
    useState<AndroidNotificationPermissionState>('unavailable');
  const [androidPermBusy, setAndroidPermBusy] = useState(false);
  const [androidPermMessage, setAndroidPermMessage] = useState('');

  useEffect(() => {
    setMasterEnabled(readBoolPref(`fethiyede_ara_notif_master_${uid}`, true));
    setNotifyFavorites(readBoolPref(`fethiyede_ara_notif_favorites_${uid}`, true));
    setNotifyAnnouncements(readBoolPref(`fethiyede_ara_notif_announcements_${uid}`, true));
  }, [uid]);

  useEffect(() => {
    if (!isNativeAndroidPermissionsSupported()) return;
    let active = true;

    const refreshAndroidPerm = async () => {
      const res = await getAndroidNotificationPermissionStatus();
      if (!active) return;
      setAndroidPermStatus(res.status);
      if (res.status === 'granted') {
        setAndroidPermMessage('');
      }
    };

    void refreshAndroidPerm();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshAndroidPerm();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleRequestAndroidNotificationPermission = async () => {
    if (!isNativeAndroidPermissionsSupported() || androidPermBusy) return;
    setAndroidPermBusy(true);
    setAndroidPermMessage('');
    try {
      const res = await requestAndroidNotificationPermission();
      setAndroidPermStatus(res.status);
      if (res.status === 'granted') {
        setAndroidPermMessage('Cihaz bildirim izni verildi.');
      } else if (res.status === 'denied') {
        setAndroidPermMessage(
          'Bildirim izni reddedildi. Bildirimleri açmak için aşağıdaki "Cihaz Ayarlarını Aç" butonunu kullanabilirsiniz.'
        );
      } else {
        setAndroidPermMessage(
          'Bildirim izni verilmedi. Uygulamayı sorunsuz kullanmaya devam edebilirsiniz.'
        );
      }
    } finally {
      setAndroidPermBusy(false);
    }
  };

  const notifyPrefsChanged = () => {
    try {
      window.dispatchEvent(new Event('fethiyede-ara-notif-prefs-changed'));
    } catch {
      // Ignore event dispatch errors
    }
  };

  const handleToggleMaster = (nextVal: boolean) => {
    setMasterEnabled(nextVal);
    try {
      window.localStorage.setItem(masterStorageKey, String(nextVal));
    } catch {
      // Ignore storage errors
    }
    notifyPrefsChanged();
    if (
      nextVal &&
      isNativeAndroidPermissionsSupported() &&
      (androidPermStatus === 'prompt' || androidPermStatus === 'prompt-with-rationale')
    ) {
      void handleRequestAndroidNotificationPermission();
    }
  };

  const saveFirestoreToggle = async (
    key: 'notifyListingStatus' | 'notifyNewMessages',
    value: boolean
  ) => {
    const next: UserSettings = {
      allowMessages: settings.allowMessages,
      showReadReceipts: settings.showReadReceipts,
      notifyListingStatus: settings.notifyListingStatus,
      notifyNewMessages: settings.notifyNewMessages,
      [key]: value,
    };
    onUpdateLocal(next);
    setSaving(true);
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'settings'), {
        allowMessages: next.allowMessages,
        showReadReceipts: next.showReadReceipts,
        notifyListingStatus: next.notifyListingStatus,
        notifyNewMessages: next.notifyNewMessages,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/settings`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorites = (nextVal: boolean) => {
    setNotifyFavorites(nextVal);
    try {
      window.localStorage.setItem(favoritesStorageKey, String(nextVal));
    } catch {
      // Ignore storage errors
    }
    notifyPrefsChanged();
  };

  const handleToggleAnnouncements = (nextVal: boolean) => {
    setNotifyAnnouncements(nextVal);
    try {
      window.localStorage.setItem(announcementsStorageKey, String(nextVal));
    } catch {
      // Ignore storage errors
    }
    notifyPrefsChanged();
  };

  const toggleItems: {
    id: string;
    label: string;
    desc: string;
    icon: React.ReactNode;
    checked: boolean;
    disabled?: boolean;
    muted?: boolean;
    onToggle: (next: boolean) => void;
  }[] = [
    {
      id: 'masterNotifications',
      label: 'Tüm Bildirimleri Aç',
      desc: 'Uygulama bildirimlerini genel olarak yönet.',
      icon: <SettingsBellIcon />,
      checked: masterEnabled,
      onToggle: handleToggleMaster,
    },
    {
      id: 'notifyNewMessages',
      label: 'Yeni Mesajlar',
      desc: 'Yeni mesaj geldiğinde bildirim al.',
      icon: <SettingsMessageIcon />,
      checked: settings.notifyNewMessages,
      disabled: saving || !masterEnabled,
      muted: !masterEnabled,
      onToggle: (next) => saveFirestoreToggle('notifyNewMessages', next),
    },
    {
      id: 'notifyListingStatus',
      label: 'İlan Durumu',
      desc: 'İlanın onaylanması, reddedilmesi veya düzenleme istenmesi durumunda bildir.',
      icon: <SettingsTagIcon />,
      checked: settings.notifyListingStatus,
      disabled: saving || !masterEnabled,
      muted: !masterEnabled,
      onToggle: (next) => saveFirestoreToggle('notifyListingStatus', next),
    },
    {
      id: 'notifyFavorites',
      label: 'Favori Bildirimleri',
      desc: 'İlanın favorilere eklendiğinde bildirim al.',
      icon: <SettingsStarIcon />,
      checked: notifyFavorites,
      disabled: !masterEnabled,
      muted: !masterEnabled,
      onToggle: handleToggleFavorites,
    },
    {
      id: 'notifyAnnouncements',
      label: 'Uygulama Duyuruları',
      desc: 'Önemli güncellemeler ve duyurular hakkında bildirim al.',
      icon: <NotifMegaphoneIcon />,
      checked: notifyAnnouncements,
      disabled: !masterEnabled,
      muted: !masterEnabled,
      onToggle: handleToggleAnnouncements,
    },
  ];

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-10">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="notifSetTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="notifSetTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="notifSetTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#notifSetTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#notifSetTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#notifSetTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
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
                  İkinci El Eşya ve İlan Platformu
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
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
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
              onClick={onBack}
              aria-label="Ayarlar"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#06294B]/90 border border-[#22D3EE]/75 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#0B3966] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        <div aria-hidden="true" className="px-3.5 pb-1">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/80 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
        </div>

        {/* Sub-header with Back Arrow, Bell Icon & Title */}
        <div className="px-3.5 py-1.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Geri dön"
            className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.5]" />
          </button>
          <Bell className="w-8 h-8 text-white stroke-[2] shrink-0" aria-hidden="true" />
          <h1 className="font-display text-[22px] sm:text-[24px] font-bold text-white tracking-tight leading-none">
            Bildirim Ayarları
          </h1>
        </div>

        <div aria-hidden="true" className="px-3.5 pb-3">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/80 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
        </div>

        {/* 5 Notification Toggle Cards + Bottom Info Box */}
        <main className="px-3.5 space-y-3">
          {toggleItems.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (!item.disabled) item.onToggle(!item.checked);
              }}
              className={`relative overflow-hidden w-full min-h-[70px] px-3.5 sm:px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] flex items-center gap-3.5 select-none transition-opacity ${
                item.muted ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
              />

              <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                {item.icon}
              </div>

              <div className="relative z-10 flex-1 min-w-0 pr-1">
                <p className="font-display text-[16.5px] sm:text-[17.5px] font-bold text-white leading-tight">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[12px] sm:text-[12.5px] text-white/90 leading-snug">
                  {item.desc}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                aria-label={item.label}
                disabled={item.disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!item.disabled) item.onToggle(!item.checked);
                }}
                className={`relative z-10 inline-flex items-center w-[54px] h-[30px] p-[3px] rounded-full transition-colors shrink-0 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] ${
                  item.checked
                    ? 'bg-gradient-to-r from-[#06B6D4] to-[#22D3EE] shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                    : 'bg-[#032344] border border-[#22D3EE]/45'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                    item.checked ? 'translate-x-[24px]' : 'translate-x-0 opacity-80'
                  }`}
                />
              </button>
            </div>
          ))}

          {isNativeAndroidPermissionsSupported() &&
            androidPermStatus !== 'unavailable' &&
            androidPermStatus !== 'granted' && (
              <div className="pt-1">
                <div className="relative overflow-hidden w-full px-4 py-3.5 rounded-[24px] bg-gradient-to-b from-[#0C4A6E]/80 via-[#063656]/92 to-[#02203E]/96 border-[1.5px] border-[#FBBF24]/75 shadow-[0_0_16px_rgba(251,191,36,0.2)] space-y-2.5">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="font-display text-[14.5px] font-bold text-white leading-tight">
                        Cihaz Bildirim İzni Kapalı
                      </p>
                      <p className="text-[12px] sm:text-[12.5px] text-white/90 leading-snug">
                        {androidPermMessage ||
                          (androidPermStatus === 'denied'
                            ? 'Android sistem ayarlarından bildirim izni kapalı olduğu için cihaz bildirimleri gösterilemez.'
                            : 'Mesaj ve ilan güncellemelerini cihazınızda görebilmek için bildirim izni vermeniz gerekir.')}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    {androidPermStatus === 'denied' ? (
                      <button
                        type="button"
                        onClick={() => void openAndroidAppNotificationSettings()}
                        className="min-h-[38px] px-4 rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-[0_4px_12px_rgba(249,115,22,0.35)] hover:brightness-105 active:scale-95 transition-all"
                      >
                        Cihaz Ayarlarını Aç
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={androidPermBusy}
                        onClick={() => void handleRequestAndroidNotificationPermission()}
                        className="min-h-[38px] px-4 rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-[0_4px_12px_rgba(249,115,22,0.35)] hover:brightness-105 active:scale-95 transition-all disabled:opacity-50"
                      >
                        {androidPermBusy ? 'İsteniyor...' : 'Bildirim İzni Ver'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

          {isNativeAndroidPermissionsSupported() &&
            androidPermStatus === 'granted' &&
            androidPermMessage && (
              <div className="px-4 py-2.5 rounded-2xl bg-[#22D3EE]/15 border border-[#22D3EE]/60 text-xs text-cyan-50 font-medium">
                {androidPermMessage}
              </div>
            )}

          {/* Bottom Info Box */}
          <div className="pt-1">
            <div className="relative overflow-hidden w-full px-4 py-3.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/88 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),inset_2px_0_8px_rgba(34,211,238,0.25),inset_-2px_0_8px_rgba(34,211,238,0.25),0_0_16px_rgba(34,211,238,0.34)] flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/85 to-transparent"
              />
              <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                <Info className="w-8 h-8 text-white stroke-[2.2]" aria-hidden="true" />
              </div>
              <p className="relative z-10 flex-1 text-[13px] sm:text-[13.5px] text-white/95 leading-snug font-medium">
                İstediğin bildirim türlerini açıp kapatarak sana özel bir bildirim deneyimi
                oluşturabilirsin.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

type AboutSection = 'menu' | 'terms' | 'privacy' | 'contact';

interface AboutScreenProps {
  unreadNotifications?: number;
  onBack: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
}

const APP_VERSION = 'v1.0.0';
const SUPPORT_EMAIL = 'destek@fethiyedeara.com';

export const AboutScreen: React.FC<AboutScreenProps> = ({
  unreadNotifications = 0,
  onBack,
  onOpenNotifications,
  onOpenSettings,
}) => {
  const [activeSection, setActiveSection] = useState<AboutSection>('menu');
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const [contactCopied, setContactCopied] = useState(false);

  const handleHeaderBack = () => {
    if (activeSection !== 'menu') {
      setActiveSection('menu');
      return;
    }
    onBack();
  };

  const showTempShareFeedback = (msg: string) => {
    setShareFeedback(msg);
    window.setTimeout(() => {
      setShareFeedback((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const handleShareApp = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareData = {
      title: 'Fethiyede Ara',
      text: "Fethiye'de aradığın her şey! Fethiyede Ara ikinci el eşya ve ilan platformunu keşfet.",
      url: shareUrl,
    };

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
        showTempShareFeedback('Uygulama bağlantısı panoya kopyalandı.');
        return;
      }
      showTempShareFeedback('Bağlantı paylaşıma hazır.');
    } catch (err) {
      // Ignore user-cancelled share dialog, fallback to clipboard on unsupported errors
      if (err instanceof Error && err.name === 'AbortError') return;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
          await navigator.clipboard.writeText(shareUrl);
          showTempShareFeedback('Uygulama bağlantısı panoya kopyalandı.');
        }
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  const handleCopyEmail = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(SUPPORT_EMAIL);
        setContactCopied(true);
        window.setTimeout(() => setContactCopied(false), 2400);
      }
    } catch {
      // Ignore clipboard errors
    }
  };

  const subHeaderMap: Record<AboutSection, { title: string; icon: React.ReactNode }> = {
    menu: {
      title: 'Uygulama Hakkında',
      icon: <Info className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
    },
    terms: {
      title: 'Kullanım Şartları',
      icon: <PrivDocIcon />,
    },
    privacy: {
      title: 'Gizlilik Politikası',
      icon: <ShieldCheck className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
    },
    contact: {
      title: 'Bize Ulaşın',
      icon: <Mail className="w-8 h-8 text-white stroke-[2.1] shrink-0" aria-hidden="true" />,
    },
  };

  const currentSubHeader = subHeaderMap[activeSection];

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-10">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="aboutSetTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="aboutSetTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="aboutSetTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#aboutSetTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#aboutSetTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#aboutSetTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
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
                  İkinci El Eşya ve İlan Platformu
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
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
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
              onClick={onOpenSettings ?? onBack}
              aria-label="Ayarlar"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#06294B]/90 border border-[#22D3EE]/75 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#0B3966] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        {/* Sub-header with Back Arrow, Info Icon & Title */}
        <div className="px-3.5 pt-1 pb-1.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleHeaderBack}
            aria-label="Geri dön"
            className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.5]" />
          </button>
          <div className="w-8 h-8 flex items-center justify-center shrink-0">
            {currentSubHeader.icon}
          </div>
          <h1 className="font-display text-[21px] sm:text-[23px] font-bold text-white tracking-tight leading-none">
            {currentSubHeader.title}
          </h1>
        </div>

        <div aria-hidden="true" className="px-3.5 pb-1">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/85 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.68)]" />
        </div>

        {activeSection === 'menu' && (
          <main className="px-3.5">
            {/* Hero Logo & Slogan Showcase */}
            <div className="pt-3 pb-5 flex flex-col items-center text-center">
              <img
                src="/assets/splash/logo.webp"
                alt="Fethiyede Ara"
                width={384}
                height={304}
                decoding="async"
                className="w-[122px] sm:w-[136px] h-auto select-none pointer-events-none drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
              />
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="font-display text-[30px] sm:text-[34px] font-extrabold italic tracking-tight text-white leading-none">
                  Fethiyede
                </span>
                <span className="inline-flex items-center justify-center px-3 py-0.5 rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-[0_0_14px_rgba(34,211,238,0.4)]">
                  <span className="font-display text-[30px] sm:text-[34px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                    Ara
                  </span>
                </span>
              </div>
              <div className="mt-2 flex items-center justify-center gap-2.5">
                <span className="w-6 h-[2px] rounded-full bg-[#F59E0B] shrink-0" />
                <p className="text-[14.5px] sm:text-[15.5px] font-semibold italic text-white/95 tracking-wide">
                  Fethiye&apos;de aradığın her şey!
                </p>
                <span className="w-6 h-[2px] rounded-full bg-[#F59E0B] shrink-0" />
              </div>
            </div>

            {/* 5 Menu Cards Matching Reference Design */}
            <div className="space-y-3">
              {/* 1. Uygulama Sürümü */}
              <div className="relative overflow-hidden w-full min-h-[60px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] flex items-center gap-3.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                  <Layers className="w-8 h-8 text-white stroke-[2.1]" aria-hidden="true" />
                </div>
                <p className="relative z-10 flex-1 font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight">
                  Uygulama Sürümü
                </p>
                <span className="relative z-10 px-3.5 py-1 rounded-full bg-[#086A82]/90 border border-[#22D3EE]/65 shadow-[inset_0_1px_4px_rgba(165,243,252,0.35)] text-white font-display text-[14.5px] font-bold tracking-tight shrink-0">
                  {APP_VERSION}
                </span>
              </div>

              {/* 2. Kullanım Şartları */}
              <button
                type="button"
                onClick={() => setActiveSection('terms')}
                className="relative overflow-hidden w-full min-h-[68px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                  <PrivDocIcon />
                </div>
                <div className="relative z-10 flex-1 min-w-0 pr-1">
                  <p className="font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight">
                    Kullanım Şartları
                  </p>
                  <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-white/90 leading-snug">
                    Uygulama kullanım kuralları
                  </p>
                </div>
                <ChevronRight
                  className="relative z-10 w-5 h-5 text-white stroke-[2.7] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* 3. Gizlilik Politikası */}
              <button
                type="button"
                onClick={() => setActiveSection('privacy')}
                className="relative overflow-hidden w-full min-h-[68px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-8 h-8 text-white stroke-[2.1]" aria-hidden="true" />
                </div>
                <div className="relative z-10 flex-1 min-w-0 pr-1">
                  <p className="font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight">
                    Gizlilik Politikası
                  </p>
                  <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-white/90 leading-snug">
                    Kişisel verilerin korunması ve gizlilik
                  </p>
                </div>
                <ChevronRight
                  className="relative z-10 w-5 h-5 text-white stroke-[2.7] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* 4. Bize Ulaşın */}
              <button
                type="button"
                onClick={() => setActiveSection('contact')}
                className="relative overflow-hidden w-full min-h-[68px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                  <Mail className="w-8 h-8 text-white stroke-[2.1]" aria-hidden="true" />
                </div>
                <div className="relative z-10 flex-1 min-w-0 pr-1">
                  <p className="font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight">
                    Bize Ulaşın
                  </p>
                  <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-white/90 leading-snug">
                    Görüş, öneri ve destek talepleriniz
                  </p>
                </div>
                <ChevronRight
                  className="relative z-10 w-5 h-5 text-white stroke-[2.7] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* 5. Uygulamayı Paylaş */}
              <button
                type="button"
                onClick={handleShareApp}
                className="relative overflow-hidden w-full min-h-[68px] px-4 py-2.5 rounded-[24px] bg-gradient-to-b from-[#1691AD]/70 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_2px_0_8px_rgba(34,211,238,0.28),inset_-2px_0_8px_rgba(34,211,238,0.28),0_0_16px_rgba(34,211,238,0.36)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                />
                <div className="relative z-10 w-10 h-10 flex items-center justify-center shrink-0">
                  <Share2 className="w-8 h-8 text-white stroke-[2.1]" aria-hidden="true" />
                </div>
                <div className="relative z-10 flex-1 min-w-0 pr-1">
                  <p className="font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight">
                    Uygulamayı Paylaş
                  </p>
                  <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-white/90 leading-snug">
                    Fethiyede Ara&apos;yı arkadaşlarınızla paylaşın
                  </p>
                </div>
                <ChevronRight
                  className="relative z-10 w-5 h-5 text-white stroke-[2.7] shrink-0"
                  aria-hidden="true"
                />
              </button>
            </div>

            {shareFeedback ? (
              <div className="mt-3 px-4 py-2.5 rounded-2xl bg-[#04364A]/95 border border-[#22D3EE]/70 text-xs text-[#A5F3FC] flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#22D3EE] shrink-0" />
                <span>{shareFeedback}</span>
              </div>
            ) : null}
          </main>
        )}

        {/* Sub-view: Kullanım Şartları */}
        {activeSection === 'terms' && (
          <main className="px-3.5 pt-3 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),0_0_16px_rgba(34,211,238,0.32)] space-y-3">
              <h2 className="font-display text-base font-bold text-white">
                Fethiyede Ara Kullanım Kuralları
              </h2>
              <p className="text-[13px] text-white/90 leading-relaxed">
                Fethiyede Ara; Fethiye ve çevresindeki kullanıcıların ikinci el ve yeni ürün
                ilanlarını paylaşabildiği, ilanları inceleyip birbirleriyle doğrudan iletişim
                kurabildiği yerel bir ilan platformudur.
              </p>
              <div className="pt-2 border-t border-[#22D3EE]/25 space-y-2.5 text-[13px] text-white/85 leading-relaxed">
                <p>
                  • Bu uygulama bir e-ticaret sitesi değildir; uygulama içi ödeme, sepet, sipariş,
                  kargo veya komisyon sistemi bulunmaz.
                </p>
                <p>
                  • Yayınlanan tüm ilanlar kullanıcı önizlemesi ve yönetici incelemesinin ardından
                  herkese açık hale gelir.
                </p>
                <p>
                  • Yanıltıcı, yasa dışı veya platform kurallarına aykırı ilanlar yayınlanmaz ve
                  kaldırılabilir.
                </p>
              </div>
            </div>
          </main>
        )}

        {/* Sub-view: Gizlilik Politikası */}
        {activeSection === 'privacy' && (
          <main className="px-3.5 pt-3 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),0_0_16px_rgba(34,211,238,0.32)] space-y-3">
              <h2 className="font-display text-base font-bold text-white">
                Kişisel Verilerin Korunması ve Gizlilik
              </h2>
              <div className="space-y-2.5 text-[13px] text-white/90 leading-relaxed">
                <p>
                  • Kullanıcıların ad soyad ve e-posta bilgileri diğer kullanıcılara gösterilmez;
                  ilanlarda ve sohbetlerde yalnızca benzersiz kullanıcı adı görünür.
                </p>
                <p>
                  • Hesap bilgileriniz ve mesajlaşma tercihleriniz yalnızca platform hizmetlerinin
                  sağlanması ve güvenliğin korunması amacıyla işlenir.
                </p>
                <p>
                  • Gizlilik ve Güvenlik ayarları üzerinden şifre, bildirim, mesajlaşma tercihleri
                  ve hesap silme işlemlerinizi her zaman yönetebilirsiniz.
                </p>
              </div>
            </div>
          </main>
        )}

        {/* Sub-view: Bize Ulaşın */}
        {activeSection === 'contact' && (
          <main className="px-3.5 pt-3 space-y-3">
            <div className="relative overflow-hidden rounded-[24px] p-4 sm:p-5 bg-gradient-to-b from-[#1691AD]/65 via-[#064366]/90 to-[#02203E]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.4),0_0_16px_rgba(34,211,238,0.32)] space-y-4">
              <div className="space-y-1.5">
                <h2 className="font-display text-base font-bold text-white">
                  Destek ve İletişim
                </h2>
                <p className="text-[13px] text-white/90 leading-relaxed">
                  Görüş, öneri, hata bildirimi veya ilan inceleme talepleriniz için bize doğrudan
                  e-posta gönderebilirsiniz.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#021C38]/90 border border-[#22D3EE]/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-white/70">Destek E-posta Adresi</p>
                  <p className="text-sm font-bold text-[#67E8F9] truncate">{SUPPORT_EMAIL}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="min-h-[38px] px-3.5 rounded-full bg-[#06365E] border border-[#22D3EE]/70 text-xs font-semibold text-white hover:bg-[#0B4A7C] active:scale-95 transition-all inline-flex items-center gap-1.5 shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{contactCopied ? 'Kopyalandı' : 'Kopyala'}</span>
                </button>
              </div>

              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=Fethiyede%20Ara%20Destek`}
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#0891B2] to-[#22D3EE] text-[#011D41] font-display text-sm font-bold shadow-[0_0_16px_rgba(34,211,238,0.45)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" />
                <span>E-posta Uygulamasıyla Gönder</span>
              </a>
            </div>
          </main>
        )}
      </div>
    </div>
  );
};
