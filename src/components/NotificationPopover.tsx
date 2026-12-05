import React, { useEffect, useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Bell,
  Check,
  ChevronRight,
  Clock,
  Heart,
  Megaphone,
  MessageCircle,
  Star,
  User as UserIcon,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AppNotification, Listing } from '../types';

export function formatNotificationTime(value: unknown): string {
  if (!value) return '';
  let date: Date | null = null;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'number') {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Az önce';
  if (mins < 60) return `${mins} dk önce`;

  const hours = Math.floor(mins / 60);
  if (hours < 24 && date.getDate() === now.getDate()) {
    return `${hours} saat önce`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const timeStr = new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return `Dün ${timeStr}`;
  }

  const dayMonth = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(date);
  return `${dayMonth} ${timeStr}`;
}

export const NotificationTypeIcon: React.FC<{
  type: AppNotification['type'];
  variant?: 'popover' | 'page';
}> = ({ type, variant = 'page' }) => {
  switch (type) {
    case 'listing_approved':
      return (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#22C55E] to-[#15803D] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(34,197,94,0.45)] flex items-center justify-center shrink-0">
          <Check className="w-5 h-5 text-white stroke-[3]" aria-hidden="true" />
        </span>
      );
    case 'listing_rejected':
    case 'listing_revision':
      return (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FB923C] to-[#EA580C] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(249,115,22,0.45)] flex items-center justify-center shrink-0">
          <AlertCircle className="w-5 h-5 text-white stroke-[2.3]" aria-hidden="true" />
        </span>
      );
    case 'favorite_added':
      return (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#F43F5E] to-[#E11D48] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(244,63,94,0.45)] flex items-center justify-center shrink-0">
          <Heart className="w-4.5 h-4.5 text-white fill-white" aria-hidden="true" />
        </span>
      );
    case 'listing_pending':
      return variant === 'popover' ? (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#D97706] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(245,158,11,0.4)] flex items-center justify-center shrink-0">
          <Megaphone className="w-4.5 h-4.5 text-white stroke-[2.2]" aria-hidden="true" />
        </span>
      ) : (
        <span className="w-9 h-9 rounded-full bg-[#063459] border-[1.5px] border-[#22D3EE]/85 shadow-[0_0_10px_rgba(34,211,238,0.28)] flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5 text-white stroke-[2.1]" aria-hidden="true" />
        </span>
      );
    case 'listing_comment':
      return (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#22D3EE] to-[#0891B2] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(34,211,238,0.45)] flex items-center justify-center shrink-0">
          <MessageCircle className="w-4.5 h-4.5 text-white stroke-[2.2]" aria-hidden="true" />
        </span>
      );
    case 'announcement':
      return (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#F97316] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(249,115,22,0.45)] flex items-center justify-center shrink-0">
          <Megaphone className="w-4.5 h-4.5 text-white stroke-[2.2]" aria-hidden="true" />
        </span>
      );
    case 'profile_verified':
      return (
        <span className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-[1.5px] border-white/90 shadow-[0_0_10px_rgba(250,204,21,0.45)] flex items-center justify-center shrink-0">
          <Star className="w-4.5 h-4.5 text-white fill-white" aria-hidden="true" />
        </span>
      );
    case 'new_message':
    default:
      return (
        <span className="w-9 h-9 rounded-full bg-[#063459] border-[1.5px] border-[#22D3EE]/85 shadow-[0_0_10px_rgba(34,211,238,0.3)] flex items-center justify-center shrink-0">
          <MessageCircle className="w-4.5 h-4.5 text-white stroke-[2.1]" aria-hidden="true" />
        </span>
      );
  }
};

export const NotificationSenderAvatar: React.FC<{ label?: string }> = ({ label }) => {
  const initial = (label ?? '').replace(/^@/, '').trim().charAt(0).toUpperCase();
  return (
    <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0F4C81] to-[#062547] border-[1.5px] border-white/85 text-white flex items-center justify-center shrink-0 shadow-sm">
      {initial ? (
        <span className="font-display text-sm font-bold text-[#A5F3FC]">{initial}</span>
      ) : (
        <UserIcon className="w-4.5 h-4.5 text-[#67E8F9]" aria-hidden="true" />
      )}
    </span>
  );
};

export const NotificationThumb: React.FC<{ imageUrl?: string; title: string; size?: 'sm' | 'md' }> = ({
  imageUrl,
  title,
  size = 'sm',
}) => {
  const [failed, setFailed] = useState(false);
  if (!imageUrl || failed) return null;

  return (
    <img
      src={imageUrl}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={
        size === 'sm'
          ? 'w-11 h-9 rounded-[8px] object-cover border border-white/80 shrink-0 bg-[#042347]'
          : 'w-[58px] h-[44px] rounded-[10px] object-cover border border-white/80 shrink-0 bg-[#042347]'
      }
    />
  );
};

interface NotificationPopoverProps {
  open: boolean;
  currentUid: string | null;
  notifications: AppNotification[];
  listings: Listing[];
  onClose: () => void;
  onSeeAll: () => void;
  onOpenListingById: (listingId: string) => void;
  onOpenConversationById: (conversationId: string) => void;
  onOpenProfile?: () => void;
  onRequireAuth: () => void;
}

export const NotificationPopover: React.FC<NotificationPopoverProps> = ({
  open,
  currentUid,
  notifications,
  listings,
  onClose,
  onSeeAll,
  onOpenListingById,
  onOpenConversationById,
  onOpenProfile,
  onRequireAuth,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const listingImageMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of listings) {
      if (item.images && item.images.length > 0 && item.images[0]) {
        map.set(item.id, item.images[0]);
      }
    }
    return map;
  }, [listings]);

  if (!open) return null;

  const recentNotifications = notifications.slice(0, 8);

  const handleItemClick = async (notif: AppNotification) => {
    if (!notif.read) {
      try {
        await updateDoc(doc(db, 'notifications', notif.id), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notif.id}`);
      }
    }
    onClose();
    if (notif.conversationId) {
      onOpenConversationById(notif.conversationId);
    } else if (notif.listingId) {
      onOpenListingById(notif.listingId);
    } else if (notif.type === 'profile_verified' && onOpenProfile) {
      onOpenProfile();
    } else {
      onSeeAll();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Bildirim penceresi"
    >
      {/* Click-away backdrop keeping underlying page visible */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#011126]/35"
      />

      {/* Positioned below the top-right bell inside max-w-3xl container */}
      <div className="relative max-w-3xl mx-auto h-full pointer-events-none">
        <div className="pointer-events-auto absolute top-[62px] right-3 w-[min(calc(100%-68px),368px)] sm:w-[376px]">
          {/* Upward Cyan Caret aligned below Bell Icon */}
          <div
            aria-hidden="true"
            className="absolute -top-[7px] right-[62px] sm:right-[66px] w-3.5 h-3.5 rotate-45 bg-[#04284D] border-l-[1.5px] border-t-[1.5px] border-[#22D3EE] z-10"
          />

          <div className="relative rounded-[22px] bg-gradient-to-b from-[#052B52]/98 via-[#03203F]/98 to-[#011630]/99 border-[1.5px] border-[#22D3EE] shadow-[0_16px_42px_rgba(0,0,0,0.68),0_0_24px_rgba(34,211,238,0.34),inset_0_1px_0_rgba(165,243,252,0.45)] overflow-hidden">
            {/* Popover Header */}
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#22D3EE]/40">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-white stroke-[2]" aria-hidden="true" />
                <h2 className="font-display text-[17px] font-bold text-white leading-none">
                  Bildirimler
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSeeAll();
                }}
                className="min-h-[32px] px-1.5 text-[12px] font-semibold text-white/95 hover:text-[#67E8F9] flex items-center gap-0.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
              >
                <span>Tümünü Gör</span>
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              </button>
            </div>

            {/* Popover Body */}
            {!currentUid ? (
              <div className="px-4 py-6 text-center space-y-3">
                <p className="text-xs text-white/85 leading-relaxed">
                  Bildirimlerinizi görmek için hesabınıza giriş yapın.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="min-h-[40px] px-5 rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] text-white text-xs font-bold shadow-md"
                >
                  Giriş Yap
                </button>
              </div>
            ) : recentNotifications.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-1.5">
                <Bell className="w-7 h-7 text-[#22D3EE]/80 mx-auto" aria-hidden="true" />
                <p className="font-display text-sm font-bold text-white">
                  Henüz bildiriminiz yok
                </p>
                <p className="text-[11.5px] text-white/75 leading-relaxed">
                  İlan güncellemeleri ve yeni mesajlar burada görünür.
                </p>
              </div>
            ) : (
              <div className="max-h-[min(320px,calc(100dvh-255px))] overflow-y-auto divide-y divide-[#22D3EE]/25">
                {recentNotifications.map((notif) => {
                  const thumbUrl = notif.listingId
                    ? listingImageMap.get(notif.listingId)
                    : undefined;
                  const timeLabel = formatNotificationTime(notif.createdAt);

                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => handleItemClick(notif)}
                      className={`w-full px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#22D3EE] ${
                        notif.read
                          ? 'bg-transparent hover:bg-[#0B3C66]/35'
                          : 'bg-[#09436D]/45 hover:bg-[#0D5382]/55'
                      }`}
                    >
                      {notif.type === 'new_message' ? (
                        <NotificationSenderAvatar label={notif.title} />
                      ) : (
                        <NotificationTypeIcon type={notif.type} variant="popover" />
                      )}

                      <div className="flex-1 min-w-0">
                        <p className="font-display text-[13px] font-bold text-white leading-snug line-clamp-1">
                          {notif.title}
                        </p>
                        <p className="text-[11.5px] text-white/85 leading-snug line-clamp-2 mt-0.5">
                          {notif.body}
                        </p>
                        {timeLabel && (
                          <p className="text-[10.5px] text-[#A5F3FC]/80 mt-0.5">
                            {timeLabel}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <NotificationThumb
                          imageUrl={thumbUrl}
                          title={notif.title}
                          size="sm"
                        />
                        <ChevronRight
                          className="w-4 h-4 text-white/90 stroke-[2.5]"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bottom Turquoise Neon CTA */}
            <div className="px-3.5 pt-2 pb-3 border-t border-[#22D3EE]/30 bg-[#021936]/60">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSeeAll();
                }}
                className="w-full min-h-[42px] px-4 rounded-full bg-gradient-to-r from-[#0891B2] via-[#22D3EE] to-[#06B6D4] border border-[#A5F3FC]/80 shadow-[0_0_16px_rgba(34,211,238,0.55),inset_0_1px_0_rgba(255,255,255,0.5)] hover:brightness-110 active:scale-[0.99] transition-all text-white font-display text-[14px] font-bold flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67E8F9]"
              >
                Tüm Bildirimleri Gör
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
