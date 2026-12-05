import React, { useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Bell, Check, ChevronLeft, ChevronRight, Settings } from 'lucide-react';
import {
  formatNotificationTime,
  NotificationSenderAvatar,
  NotificationThumb,
  NotificationTypeIcon,
} from '../components/NotificationPopover';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AppNotification, Listing } from '../types';

interface NotificationsScreenProps {
  currentUid: string | null;
  notifications: AppNotification[];
  listings?: Listing[];
  unreadNotifications?: number;
  onBack: () => void;
  onOpenSettings?: () => void;
  onOpenListingById: (listingId: string) => void;
  onOpenConversationById: (conversationId: string) => void;
  onOpenProfile?: () => void;
  onRequireAuth: () => void;
}

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  currentUid,
  notifications,
  listings = [],
  unreadNotifications,
  onBack,
  onOpenSettings,
  onOpenListingById,
  onOpenConversationById,
  onOpenProfile,
  onRequireAuth,
}) => {
  const [markingAll, setMarkingAll] = useState(false);

  const listingImageMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of listings) {
      if (item.images && item.images.length > 0 && item.images[0]) {
        map.set(item.id, item.images[0]);
      }
    }
    return map;
  }, [listings]);

  const unreadCount =
    typeof unreadNotifications === 'number'
      ? unreadNotifications
      : notifications.filter((n) => !n.read).length;

  const markAsRead = async (notif: AppNotification) => {
    if (!notif.read) {
      try {
        await updateDoc(doc(db, 'notifications', notif.id), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notif.id}`);
      }
    }
    if (notif.conversationId) {
      onOpenConversationById(notif.conversationId);
    } else if (notif.listingId) {
      onOpenListingById(notif.listingId);
    } else if (notif.type === 'profile_verified' && onOpenProfile) {
      onOpenProfile();
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await Promise.all(
        unread.map((item) =>
          updateDoc(doc(db, 'notifications', item.id), { read: true })
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications/markAllRead');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-12">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="notifPageTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="notifPageTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="notifPageTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#notifPageTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#notifPageTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#notifPageTopCyanFront)" />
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
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Bildirimler"
              aria-current="page"
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Bell className="w-6 h-6 stroke-[1.9]" />
              {unreadCount > 0 ? (
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Ayarlar"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] shadow-[0_0_10px_rgba(34,211,238,0.18)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        <div aria-hidden="true" className="px-3.5 pb-1">
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#22D3EE]/70 to-transparent shadow-[0_0_8px_rgba(34,211,238,0.45)]" />
        </div>

        {/* Sub-header: Back Button + Bildirimler + Mark All Read */}
        <div className="px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Geri dön"
              className="w-10 h-10 rounded-full bg-[#06294B]/90 border-[1.5px] border-[#22D3EE]/85 shadow-[0_0_12px_rgba(34,211,238,0.28)] flex items-center justify-center text-white hover:bg-[#0B3966] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
            </button>
            <h1 className="font-display text-[21px] sm:text-[23px] font-bold text-white tracking-tight leading-none truncate">
              Bildirimler
            </h1>
          </div>

          {currentUid && notifications.length > 0 && (
            <button
              type="button"
              disabled={unreadCount === 0 || markingAll}
              onClick={markAllRead}
              className="min-h-[38px] px-3 py-1.5 rounded-full bg-[#06294B]/90 border-[1.5px] border-[#22D3EE]/80 shadow-[0_0_12px_rgba(34,211,238,0.24)] hover:bg-[#0B3966] active:scale-95 transition-all text-white text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Check className="w-3.5 h-3.5 text-white stroke-[2.6]" aria-hidden="true" />
              <span>{markingAll ? 'İşaretleniyor...' : 'Tümünü Okundu İşaretle'}</span>
            </button>
          )}
        </div>

        {/* Main Notification Cards List */}
        <main className="px-3.5 pt-1 space-y-2.5">
          {!currentUid ? (
            <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/95 to-[#021936]/98 border-[1.5px] border-[#22D3EE]/70 shadow-[0_0_24px_rgba(34,211,238,0.2)] p-6 text-center space-y-4 mt-4">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#22D3EE]/35 to-[#0891B2]/55 border-2 border-white/80 shadow-[0_0_16px_rgba(34,211,238,0.45)] flex items-center justify-center mx-auto text-white">
                <Bell className="w-7 h-7" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                Bildirimlerinizi Görmek İçin Giriş Yapın
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                İlan onay durumları ve yeni mesaj bildirimleri hesabınızla giriş yaptığınızda burada
                listelenir.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white text-sm font-bold shadow-[0_6px_18px_rgba(249,115,22,0.45)] transition-all active:scale-[0.99]"
              >
                Giriş Yap veya Kayıt Ol
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-[22px] bg-gradient-to-b from-[#062B52]/95 to-[#021936]/98 border-[1.5px] border-[#22D3EE]/65 shadow-[0_0_24px_rgba(34,211,238,0.18)] py-10 px-5 text-center space-y-2.5 mt-3">
              <Bell className="w-9 h-9 text-[#22D3EE]/85 mx-auto" aria-hidden="true" />
              <p className="font-display text-base font-bold text-white">
                Bildiriminiz bulunmuyor
              </p>
              <p className="text-xs text-white/75 leading-relaxed max-w-xs mx-auto">
                İlan onay/ret kararları, yeni mesajlar ve güncel bildirimler burada görüntülenir.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const thumbUrl = item.listingId ? listingImageMap.get(item.listingId) : undefined;
              const timeLabel = formatNotificationTime(item.createdAt);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => markAsRead(item)}
                  className={`relative overflow-hidden w-full min-h-[76px] px-3 py-2.5 rounded-[18px] flex items-center gap-2.5 sm:gap-3 text-left transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9] ${
                    !item.read
                      ? 'bg-gradient-to-b from-[#1691AD]/75 via-[#07486B]/92 to-[#032346]/96 border-[1.5px] border-[#22D3EE] shadow-[inset_0_2px_8px_rgba(165,243,252,0.5),0_0_18px_rgba(34,211,238,0.48)] hover:brightness-110'
                      : 'bg-gradient-to-b from-[#083B5E]/78 via-[#042847]/92 to-[#021C38]/96 border border-[#22D3EE]/65 shadow-[inset_0_1px_0_rgba(165,243,252,0.28),0_0_12px_rgba(34,211,238,0.18)] hover:border-[#22D3EE]'
                  }`}
                >
                  {!item.read && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-5 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#E0F2FE]/90 to-transparent"
                    />
                  )}

                  <div className="relative z-10 flex items-center gap-2 shrink-0">
                    <NotificationTypeIcon type={item.type} variant="page" />
                    {item.type === 'new_message' && (
                      <NotificationSenderAvatar label={item.title} />
                    )}
                  </div>

                  <div className="relative z-10 flex-1 min-w-0">
                    <p className="font-display text-[15px] sm:text-[16px] font-bold text-white leading-snug line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-[12.5px] text-white/85 leading-snug line-clamp-2 mt-0.5">
                      {item.body}
                    </p>
                    {timeLabel && (
                      <p className="text-[11px] text-[#A5F3FC]/80 mt-0.5">{timeLabel}</p>
                    )}
                  </div>

                  <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                    <NotificationThumb
                      imageUrl={thumbUrl}
                      title={item.title}
                      size="md"
                    />
                    <ChevronRight
                      className="w-5 h-5 text-white/90 stroke-[2.4]"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })
          )}
        </main>
      </div>
    </div>
  );
};
