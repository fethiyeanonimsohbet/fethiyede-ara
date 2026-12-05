import React, { useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';

type AuthMode = 'login' | 'register' | 'forgot' | 'complete_google';
type LegalDocType = 'terms' | 'privacy' | null;

interface AuthScreenProps {
  onBack: () => void;
  onAuthSuccess: () => Promise<void> | void;
  onRegistrationStateChange?: (inProgress: boolean) => void;
  pendingGoogleUser?: User | null;
  initialMode?: AuthMode;
}

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const REMEMBER_EMAIL_STORAGE_KEY = 'fethiyede_ara_remembered_email';
const REMEMBER_ENABLED_STORAGE_KEY = 'fethiyede_ara_remember_me';

function readRememberMePreference(): boolean {
  try {
    return window.localStorage.getItem(REMEMBER_ENABLED_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

function readRememberedEmail(): string {
  try {
    if (!readRememberMePreference()) return '';
    const stored = window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY);
    if (typeof stored !== 'string') return '';
    const clean = stored.trim();
    return clean.length > 0 && clean.length <= 160 ? clean : '';
  } catch {
    return '';
  }
}

function persistRememberedLoginEmail(cleanEmail: string, remember: boolean): void {
  try {
    if (remember) {
      window.localStorage.setItem(REMEMBER_ENABLED_STORAGE_KEY, 'true');
      window.localStorage.setItem(REMEMBER_EMAIL_STORAGE_KEY, cleanEmail);
    } else {
      window.localStorage.setItem(REMEMBER_ENABLED_STORAGE_KEY, 'false');
      window.localStorage.removeItem(REMEMBER_EMAIL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

function clearRememberedEmail(): void {
  try {
    window.localStorage.setItem(REMEMBER_ENABLED_STORAGE_KEY, 'false');
    window.localStorage.removeItem(REMEMBER_EMAIL_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

function extractFirestoreErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) return '';
  try {
    const parsed = JSON.parse(err.message) as { error?: unknown };
    if (parsed && typeof parsed.error === 'string') {
      return parsed.error;
    }
  } catch {
    // Not a JSON-wrapped Firestore error
  }
  return err.message;
}

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta adresi veya şifre hatalı.';
    case 'auth/email-already-in-use':
      return 'Bu e-posta adresi ile zaten bir hesap bulunuyor.';
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter olmalıdır.';
    case 'auth/invalid-email':
      return 'Lütfen geçerli bir e-posta adresi girin.';
    case 'auth/operation-not-allowed':
      return 'Bu giriş yöntemi Firebase Authentication ayarlarında henüz etkinleştirilmemiş.';
    case 'auth/popup-closed-by-user':
      return 'Google giriş penceresi kapatıldı.';
    case 'auth/popup-blocked':
      return 'Tarayıcınız giriş penceresini engelledi. Lütfen açılır pencerelere izin verin.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı sağlanamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
    default: {
      const rawMessage = extractFirestoreErrorMessage(err).toLowerCase();
      if (
        rawMessage.includes('missing or insufficient permissions') ||
        rawMessage.includes('permission-denied')
      ) {
        return 'Veritabanı yazma/okuma izni reddedildi. Lütfen Firestore güvenlik kurallarını kontrol edin.';
      }
      if (rawMessage.includes('client is offline') || rawMessage.includes('unavailable')) {
        return 'Veritabanı sunucusuna şu anda ulaşılamıyor. Lütfen tekrar deneyin.';
      }
      return 'İşlem sırasında beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';
    }
  }
}

const GoogleLogoIcon: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthSuccess,
  onRegistrationStateChange,
  pendingGoogleUser = null,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<AuthMode>(pendingGoogleUser ? 'complete_google' : initialMode);
  const [rememberMe, setRememberMe] = useState<boolean>(() => readRememberMePreference());
  const [email, setEmail] = useState<string>(() => {
    if (pendingGoogleUser?.email) return pendingGoogleUser.email;
    if (initialMode === 'login') return readRememberedEmail();
    return '';
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState(pendingGoogleUser?.displayName ?? '');

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalDocType>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const normalizeUsername = (val: string) =>
    val.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);

  const reserveAndSaveProfile = async (
    user: User,
    cleanUsername: string,
    cleanFullName: string,
    cleanEmail: string,
    provider: 'password' | 'google'
  ) => {
    const usernameRef = doc(db, 'usernames', cleanUsername);
    const userRef = doc(db, 'users', user.uid);
    const privateInfoRef = doc(db, 'users', user.uid, 'private', 'info');
    const settingsRef = doc(db, 'users', user.uid, 'private', 'settings');

    try {
      await runTransaction(db, async (tx) => {
        const usernameSnap = await tx.get(usernameRef);
        if (usernameSnap.exists()) {
          throw new Error('USERNAME_TAKEN');
        }
        const now = serverTimestamp();
        tx.set(usernameRef, {
          uid: user.uid,
          createdAt: now,
        });
        tx.set(userRef, {
          uid: user.uid,
          username: cleanUsername,
          createdAt: now,
        });
        tx.set(privateInfoRef, {
          uid: user.uid,
          username: cleanUsername,
          fullName: cleanFullName,
          email: cleanEmail,
          authProvider: provider,
          createdAt: now,
        });
        tx.set(settingsRef, {
          allowMessages: true,
          showReadReceipts: true,
          notifyListingStatus: true,
          notifyNewMessages: true,
          updatedAt: now,
        });
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const cleanupIncompleteAuthUser = async (user: User) => {
    try {
      await deleteUser(user);
    } catch {
      await signOut(auth).catch(() => undefined);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!email.trim() || !password) {
      setError('Lütfen e-posta ve şifrenizi girin.');
      return;
    }
    setLoading(true);
    const cleanEmail = email.trim();
    try {
      try {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
      } catch {
        // Fallback to Firebase default persistence if browser storage is restricted
      }
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      persistRememberedLoginEmail(cleanEmail, rememberMe);
      await onAuthSuccess();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanUsername = normalizeUsername(username);
    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim();

    if (!USERNAME_REGEX.test(cleanUsername)) {
      setError('Kullanıcı adı 3-24 karakter olmalı; yalnızca küçük harf, rakam ve _ içermelidir.');
      return;
    }
    if (cleanFullName.length < 2 || cleanFullName.length > 80) {
      setError('Ad soyad 2 ile 80 karakter arasında olmalıdır.');
      return;
    }
    if (!cleanEmail || cleanEmail.length > 160) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Şifre ve şifre tekrarı eşleşmiyor.');
      return;
    }
    if (!acceptedTerms) {
      setError('Devam etmek için Kullanım Şartları ve Gizlilik Politikası’nı onaylamalısınız.');
      return;
    }

    setLoading(true);
    onRegistrationStateChange?.(true);

    let createdUser: User | null = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      createdUser = cred.user;

      await reserveAndSaveProfile(
        cred.user,
        cleanUsername,
        cleanFullName,
        cleanEmail,
        'password'
      );

      onRegistrationStateChange?.(false);
      await onAuthSuccess();
    } catch (err) {
      onRegistrationStateChange?.(false);

      if (createdUser) {
        await cleanupIncompleteAuthUser(createdUser);
      }

      if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
        setError('Bu kullanıcı adı zaten alınmış. Lütfen başka bir kullanıcı adı seçin.');
      } else {
        setError(mapAuthError(err));
      }
    } finally {
      onRegistrationStateChange?.(false);
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSuccessMsg('');
    setLoading(true);
    onRegistrationStateChange?.(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const profileSnap = await getDoc(doc(db, 'users', result.user.uid));
      if (profileSnap.exists()) {
        onRegistrationStateChange?.(false);
        await onAuthSuccess();
      } else {
        onRegistrationStateChange?.(false);
        setFullName(result.user.displayName ?? '');
        setEmail(result.user.email ?? '');
        setMode('complete_google');
      }
    } catch (err) {
      onRegistrationStateChange?.(false);
      setError(mapAuthError(err));
    } finally {
      onRegistrationStateChange?.(false);
      setLoading(false);
    }
  };

  const handleCompleteGoogleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const currentUser = pendingGoogleUser ?? auth.currentUser;
    if (!currentUser) {
      setError('Oturum bulunamadı. Lütfen yeniden giriş yapın.');
      setMode('login');
      return;
    }
    const cleanUsername = normalizeUsername(username);
    const cleanFullName = fullName.trim();
    const cleanEmail = (currentUser.email ?? email).trim();

    if (!USERNAME_REGEX.test(cleanUsername)) {
      setError('Kullanıcı adı 3-24 karakter olmalı; yalnızca küçük harf, rakam ve _ içermelidir.');
      return;
    }
    if (cleanFullName.length < 2 || cleanFullName.length > 80) {
      setError('Ad soyad 2 ile 80 karakter arasında olmalıdır.');
      return;
    }

    setLoading(true);
    onRegistrationStateChange?.(true);
    try {
      await reserveAndSaveProfile(currentUser, cleanUsername, cleanFullName, cleanEmail, 'google');
      onRegistrationStateChange?.(false);
      await onAuthSuccess();
    } catch (err) {
      onRegistrationStateChange?.(false);
      if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
        setError('Bu kullanıcı adı zaten kullanılıyor. Lütfen başka bir kullanıcı adı seçin.');
      } else {
        setError(mapAuthError(err));
      }
    } finally {
      onRegistrationStateChange?.(false);
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!email.trim()) {
      setError('Şifre sıfırlama bağlantısı için e-posta adresinizi girin.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSuccessMsg('Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    if (nextMode === 'login' && !email && rememberMe) {
      const remembered = readRememberedEmail();
      if (remembered) {
        setEmail(remembered);
      }
    }
    setError('');
    setSuccessMsg('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleRememberMeToggle = (checked: boolean) => {
    setRememberMe(checked);
    if (!checked) {
      clearRememberedEmail();
    } else {
      try {
        window.localStorage.setItem(REMEMBER_ENABLED_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
    }
  };

  const inputBaseClass =
    'w-full min-h-[48px] rounded-[14px] bg-[#162C4E]/80 border border-[#3B5984]/75 text-[15px] text-white placeholder:text-slate-200/80 focus:outline-none focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE] transition-colors';

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-hidden flex flex-col justify-between">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[62%] max-w-[440px] h-[130px] sm:h-[165px] z-0"
      >
        <defs>
          <linearGradient id="authTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="authTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="authTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#authTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#authTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#authTopCyanFront)" />
      </svg>

      {/* Bottom-Right Orange & Turquoise Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1024 300"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-[110px] sm:h-[145px] z-0"
      >
        <defs>
          <linearGradient id="authBotTealBack" x1="0%" y1="100%" x2="80%" y2="20%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="55%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022B4B" />
          </linearGradient>
          <linearGradient id="authBotOrangeGrad" x1="20%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EA580C" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
          <linearGradient id="authBotCyanFront" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="40%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#011D41" />
          </linearGradient>
        </defs>
        <path d="M45,300 C290,155 560,95 820,118 L820,300 Z" fill="url(#authBotTealBack)" />
        <path d="M320,300 C590,235 810,55 1024,18 L1024,300 Z" fill="url(#authBotOrangeGrad)" />
        <path d="M270,300 C550,285 785,82 1024,96 L1024,300 Z" fill="url(#authBotCyanFront)" />
      </svg>

      {/* Scrollable Main Content */}
      <main className="relative z-10 w-full max-w-[390px] mx-auto px-4 pt-5 pb-10 flex-1 flex flex-col items-center justify-center">
        {/* Top Logo, Wordmark & Slogan */}
        <div className="flex flex-col items-center text-center mb-4">
          <img
            src="/assets/splash/logo.webp"
            alt="Fethiyede Ara logosu"
            width={384}
            height={304}
            decoding="async"
            fetchPriority="high"
            className="w-[144px] sm:w-[162px] h-auto select-none pointer-events-none"
          />

          <div className="mt-1 flex items-center justify-center gap-2">
            <span className="font-display text-[28px] sm:text-[32px] font-extrabold italic tracking-tight text-white leading-none">
              Fethiyede
            </span>
            <span className="inline-flex items-center justify-center px-3 py-0.5 rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm">
              <span className="font-display text-[28px] sm:text-[32px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                Ara
              </span>
            </span>
          </div>

          <div className="mt-2 flex items-center justify-center gap-2.5 w-full">
            <span className="w-6 h-[2px] rounded-full bg-[#F97316] shrink-0" />
            <p className="text-[12.5px] sm:text-[13.5px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap">
              İkinci El Eşya İlan Platformu
            </p>
            <span className="w-6 h-[2px] rounded-full bg-[#F97316] shrink-0" />
          </div>
        </div>

        {/* Auth Card Container */}
        <div className="w-full">
          {/* Attached Tabs for Login / Register */}
          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 items-end">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`relative min-h-[48px] px-3 flex items-center justify-center gap-2 text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
                  mode === 'login'
                    ? 'rounded-t-[20px] bg-gradient-to-b from-[#22D3EE]/55 via-[#0891B2]/45 to-[#042449]/95 border-t border-l border-r border-[#22D3EE]/75 text-white z-10 shadow-[0_-4px_18px_rgba(34,211,238,0.25)]'
                    : 'rounded-tl-[20px] bg-[#041D3D]/70 border-t border-l border-b border-[#22D3EE]/25 border-b-[#22D3EE]/40 text-white/75 hover:text-white'
                }`}
              >
                <UserIcon className="w-[18px] h-[18px] shrink-0" />
                <span className="whitespace-nowrap">Giriş Yap</span>
                {mode === 'login' && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-[1.5px] left-3 right-3 h-[3px] rounded-full bg-gradient-to-r from-[#22D3EE] via-white to-[#22D3EE] shadow-[0_0_12px_2px_rgba(34,211,238,0.9)]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`relative min-h-[48px] px-3 flex items-center justify-center gap-2 text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
                  mode === 'register'
                    ? 'rounded-t-[20px] bg-gradient-to-b from-[#22D3EE]/55 via-[#0891B2]/45 to-[#042449]/95 border-t border-l border-r border-[#22D3EE]/75 text-white z-10 shadow-[0_-4px_18px_rgba(34,211,238,0.25)]'
                    : 'rounded-tr-[20px] bg-[#041D3D]/70 border-t border-r border-b border-[#22D3EE]/25 border-b-[#22D3EE]/40 text-white/75 hover:text-white'
                }`}
              >
                <UserPlus className="w-[18px] h-[18px] shrink-0" />
                <span className="whitespace-nowrap">Kayıt Ol</span>
                {mode === 'register' && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-[1.5px] left-3 right-3 h-[3px] rounded-full bg-gradient-to-r from-[#22D3EE] via-white to-[#22D3EE] shadow-[0_0_12px_2px_rgba(34,211,238,0.9)]"
                  />
                )}
              </button>
            </div>
          )}

          {/* Main Card Body */}
          <div
            className={`w-full bg-[#041D3D]/85 backdrop-blur-md border-x border-b border-[#22D3EE]/40 shadow-[0_14px_38px_rgba(0,0,0,0.45),0_0_24px_rgba(34,211,238,0.1)] px-4 sm:px-5 pt-5 pb-5 ${
              mode === 'login' || mode === 'register'
                ? 'rounded-b-[24px]'
                : 'rounded-[24px] border-t'
            }`}
          >
            {error && (
              <div className="mb-3.5 p-3 rounded-xl bg-red-500/15 border border-red-400/50 flex items-start gap-2.5 text-[13px] text-red-100 leading-snug">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-3.5 p-3 rounded-xl bg-[#22D3EE]/15 border border-[#22D3EE]/50 flex items-start gap-2.5 text-[13px] text-cyan-50 leading-snug">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#22D3EE]" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form
                id="login-form"
                name="login"
                method="post"
                autoComplete="on"
                onSubmit={handleLogin}
                className="space-y-3.5"
              >
                <div className="relative">
                  <Mail className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    required
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    aria-label="E-posta"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-posta"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <div className="relative">
                  <Lock className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    aria-label="Şifre"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Şifre"
                    className={`${inputBaseClass} pl-11 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-full"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>

                {/* Remember me + Forgot password */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => handleRememberMeToggle(e.target.checked)}
                      className="sr-only peer"
                    />
                    <span className="w-5 h-5 rounded-[5px] border-2 border-white/85 flex items-center justify-center transition-colors peer-checked:bg-[#22D3EE] peer-checked:border-[#22D3EE] peer-focus-visible:ring-2 peer-focus-visible:ring-[#22D3EE]">
                      {rememberMe && <Check className="w-3.5 h-3.5 text-[#011D41] stroke-[3]" />}
                    </span>
                    <span className="text-[13px] font-medium text-white/90">Beni hatırla</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="min-h-[40px] px-1 text-[13px] font-medium text-[#22D3EE] hover:text-[#67E8F9] transition-colors whitespace-nowrap"
                  >
                    Şifremi unuttum?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#F97316] to-[#EA580C] hover:brightness-105 disabled:opacity-60 text-white font-bold text-[16.5px] flex items-center justify-center gap-2.5 shadow-[0_6px_20px_rgba(249,115,22,0.38)] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                  <span>{loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}</span>
                </button>

                <div className="flex items-center gap-3 py-0.5">
                  <span className="h-px flex-1 bg-white/25" />
                  <span className="text-[13px] font-medium text-white/85">veya</span>
                  <span className="h-px flex-1 bg-white/25" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[48px] rounded-full bg-white hover:bg-slate-100 disabled:opacity-60 text-[#0F1E3A] font-bold text-[15px] flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <GoogleLogoIcon />
                  <span>Google ile Giriş Yap</span>
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-2.5">
                <div className="relative">
                  <UserIcon className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    aria-label="Kullanıcı Adı"
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    placeholder="Kullanıcı Adı"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <div className="relative">
                  <UserIcon className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    maxLength={80}
                    autoComplete="name"
                    aria-label="Ad Soyad"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ad Soyad"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <div className="relative">
                  <Mail className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    aria-label="E-posta"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-posta"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <div className="relative">
                  <Lock className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    aria-label="Şifre"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Şifre"
                    className={`${inputBaseClass} pl-11 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-full"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    aria-label="Şifre (Tekrar)"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Şifre (Tekrar)"
                    className={`${inputBaseClass} pl-11 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Şifre tekrarını gizle' : 'Şifre tekrarını göster'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-full"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>

                {/* Terms & Privacy Checkbox */}
                <div className="pt-1 pb-0.5 flex items-start gap-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={acceptedTerms}
                    aria-label="Kullanım Şartları ve Gizlilik Politikasını kabul ediyorum"
                    onClick={() => setAcceptedTerms((prev) => !prev)}
                    className="mt-0.5 min-w-[24px] min-h-[24px] flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-[6px]"
                  >
                    <span
                      className={`w-5 h-5 rounded-[5px] border-2 flex items-center justify-center transition-colors ${
                        acceptedTerms
                          ? 'bg-[#22D3EE] border-[#22D3EE]'
                          : 'border-white/85 bg-transparent'
                      }`}
                    >
                      {acceptedTerms && (
                        <Check className="w-3.5 h-3.5 text-[#011D41] stroke-[3]" />
                      )}
                    </span>
                  </button>
                  <p className="text-[12.5px] leading-snug text-white/95">
                    <button
                      type="button"
                      onClick={() => setLegalModal('terms')}
                      className="text-[#22D3EE] hover:text-[#67E8F9] underline font-semibold"
                    >
                      Kullanım Şartları
                    </button>{' '}
                    ve{' '}
                    <button
                      type="button"
                      onClick={() => setLegalModal('privacy')}
                      className="text-[#22D3EE] hover:text-[#67E8F9] underline font-semibold"
                    >
                      Gizlilik Politikası
                    </button>
                    ’nı okudum, kabul ediyorum.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#F97316] to-[#EA580C] hover:brightness-105 disabled:opacity-60 text-white font-bold text-[16.5px] flex items-center justify-center gap-2.5 shadow-[0_6px_20px_rgba(249,115,22,0.38)] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <UserPlus className="w-5 h-5 stroke-[2.2]" />
                  <span>{loading ? 'Hesap oluşturuluyor...' : 'Kayıt Ol'}</span>
                </button>

                <div className="flex items-center gap-3 py-0.5">
                  <span className="h-px flex-1 bg-white/25" />
                  <span className="text-[13px] font-medium text-white/85">veya</span>
                  <span className="h-px flex-1 bg-white/25" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[48px] rounded-full bg-white hover:bg-slate-100 disabled:opacity-60 text-[#0F1E3A] font-bold text-[15px] flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <GoogleLogoIcon />
                  <span>Google ile Kayıt Ol</span>
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white mb-1">
                    Şifremi Unuttum
                  </h2>
                  <p className="text-[13px] text-white/80 leading-relaxed">
                    Kayıtlı e-posta adresinizi girin. Şifrenizi yenilemeniz için size güvenli bir
                    sıfırlama bağlantısı gönderelim.
                  </p>
                </div>

                <div className="relative">
                  <Mail className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    aria-label="E-posta"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-posta"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#F97316] to-[#EA580C] hover:brightness-105 disabled:opacity-60 text-white font-bold text-[15.5px] shadow-[0_6px_20px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all"
                >
                  {loading ? 'Gönderiliyor...' : 'Sıfırlama Bağlantısı Gönder'}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full min-h-[44px] text-[13.5px] font-semibold text-[#22D3EE] hover:text-[#67E8F9] transition-colors"
                >
                  Giriş ekranına dön
                </button>
              </form>
            )}

            {/* COMPLETE GOOGLE PROFILE FORM */}
            {mode === 'complete_google' && (
              <form onSubmit={handleCompleteGoogleProfile} className="space-y-3.5">
                <div>
                  <h2 className="font-display text-lg font-bold text-white mb-1">
                    Hesabı Tamamla
                  </h2>
                  <p className="text-[13px] text-white/80 leading-relaxed">
                    Devam etmek için benzersiz bir kullanıcı adı ve ad soyad belirleyin. Bu
                    bilgiler kayıt sonrasında değiştirilemez; diğer kullanıcılar yalnızca kullanıcı
                    adınızı görür.
                  </p>
                </div>

                <div className="relative">
                  <UserIcon className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    aria-label="Kullanıcı Adı"
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    placeholder="Kullanıcı Adı"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <div className="relative">
                  <UserIcon className="w-[18px] h-[18px] text-white/90 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    maxLength={80}
                    aria-label="Ad Soyad"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ad Soyad"
                    className={`${inputBaseClass} pl-11 pr-4`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#F97316] to-[#EA580C] hover:brightness-105 disabled:opacity-60 text-white font-bold text-[15.5px] shadow-[0_6px_20px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all"
                >
                  {loading ? 'Kaydediliyor...' : 'Profili Tamamla ve Başla'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Terms / Privacy Info Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalModal === 'terms' ? 'Kullanım Şartları' : 'Gizlilik Politikası'}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-[380px] rounded-2xl bg-[#041D3D] border border-[#22D3EE]/50 shadow-2xl p-5 text-white space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-white">
                {legalModal === 'terms' ? 'Kullanım Şartları' : 'Gizlilik Politikası'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Kapat"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {legalModal === 'terms' ? (
              <div className="text-[13px] text-white/85 space-y-2.5 leading-relaxed max-h-[55dvh] overflow-y-auto pr-1">
                <p>
                  Fethiyede Ara, Fethiye ve çevresindeki kullanıcıların ikinci el ve yeni ürün
                  ilanlarını paylaşabildiği yerel bir ilan platformudur.
                </p>
                <p>
                  Bu platform bir e-ticaret sitesi değildir; uygulama içi ödeme, sepet, sipariş,
                  kargo veya komisyon sistemi bulunmaz.
                </p>
                <p>
                  Paylaşılan ilanlar yönetici onayının ardından yayınlanır. Yanıltıcı, yasaklı
                  veya kurallara aykırı ilanlar reddedilebilir.
                </p>
              </div>
            ) : (
              <div className="text-[13px] text-white/85 space-y-2.5 leading-relaxed max-h-[55dvh] overflow-y-auto pr-1">
                <p>
                  Kayıt sırasında belirlediğiniz kullanıcı adı, ad soyad ve e-posta adresi sonradan
                  değiştirilemez.
                </p>
                <p>
                  Ad soyad ve e-posta bilgileriniz gizli tutulur; diğer kullanıcılara ilanlarda ve
                  sohbetlerde yalnızca benzersiz kullanıcı adınız gösterilir.
                </p>
                <p>
                  Hesap verileriniz yalnızca kimlik doğrulama, ilan yönetimi ve platform içi
                  mesajlaşma amacıyla işlenir.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full min-h-[44px] rounded-full bg-[#22D3EE] text-[#011D41] font-bold text-sm hover:brightness-105 transition-all"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
