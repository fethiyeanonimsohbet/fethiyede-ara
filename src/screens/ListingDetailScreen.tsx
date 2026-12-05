import React, { useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Info,
  Layers,
  MapPin,
  MessageCircle,
  Package,
  Settings,
  Tag,
  User as UserIcon,
} from 'lucide-react';
import {
  formatFirestoreDate,
  formatPriceTRY,
  getCategoryLabel,
  getConditionLabel,
  Listing,
} from '../types';

interface ListingDetailScreenProps {
  listing: Listing;
  currentUid: string | null;
  onBack: () => void;
  onStartChat: (listing: Listing) => void;
  onEditListing: (listing: Listing) => void;
  onArchiveListing: (listing: Listing) => Promise<void>;
  onRequireAuth: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
}

export const ListingDetailScreen: React.FC<ListingDetailScreenProps> = ({
  listing,
  currentUid,
  onBack,
  onStartChat,
  onEditListing,
  onArchiveListing,
  onRequireAuth,
  onOpenNotifications,
  onOpenSettings,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});
  const [archiving, setArchiving] = useState(false);

  const isOwner = Boolean(currentUid && currentUid === listing.ownerId);
  const images = listing.images.slice(0, 5);
  const activeUrl =
    images.length > 0 && !failedIndices[activeIndex] ? images[activeIndex] : null;
  const formattedDate = formatFirestoreDate(listing.createdAt);

  const handleArchive = async () => {
    setArchiving(true);
    try {
      await onArchiveListing(listing);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-10">
      {/* Subtle Radial Ambience */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(14,116,144,0.22),transparent_60%)] z-0"
      />

      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[94px] sm:h-[114px] z-0"
      >
        <defs>
          <linearGradient id="detailTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="detailTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="detailTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#detailTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#detailTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#detailTopCyanFront)" />
      </svg>

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* Top Brand Header */}
        <header className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
          <div className="w-8 sm:w-12 shrink-0" aria-hidden="true" />

          <div className="flex items-center justify-center gap-1.5 min-w-0">
            <img
              src="/assets/splash/logo.webp"
              alt="Fethiyede Ara logosu"
              width={384}
              height={304}
              decoding="async"
              fetchPriority="high"
              className="w-[46px] sm:w-[54px] h-auto shrink-0 select-none pointer-events-none"
            />
            <div className="flex flex-col items-center min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-[19px] sm:text-[22px] font-extrabold italic tracking-tight text-white leading-none whitespace-nowrap">
                  Fethiyede
                </span>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm shrink-0">
                  <span className="font-display text-[19px] sm:text-[22px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
                    Ara
                  </span>
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 max-w-full">
                <span className="w-3.5 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
                <p className="text-[9.5px] sm:text-[10.5px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap truncate">
                  İkinci El Eşya İlan Platformu
                </p>
                <span className="w-3.5 h-[1.5px] rounded-full bg-[#F97316] shrink-0" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenNotifications ? (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Bildirimler"
                className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-full bg-[#042447]/90 border border-[#22D3EE]/55 flex items-center justify-center text-white hover:border-[#22D3EE] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
              >
                <Bell className="w-5 h-5 stroke-[1.9]" />
              </button>
            ) : (
              <span
                aria-hidden="true"
                className="w-10 h-10 rounded-full bg-[#042447]/85 border border-[#22D3EE]/45 flex items-center justify-center text-white/90"
              >
                <Bell className="w-5 h-5 stroke-[1.8]" />
              </span>
            )}

            {onOpenSettings ? (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Ayarlar"
                className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-full bg-[#042447]/90 border border-[#22D3EE]/55 flex items-center justify-center text-white hover:border-[#22D3EE] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
              >
                <Settings className="w-5 h-5 stroke-[1.9]" />
              </button>
            ) : (
              <span
                aria-hidden="true"
                className="w-10 h-10 rounded-full bg-[#042447]/85 border border-[#22D3EE]/45 flex items-center justify-center text-white/90"
              >
                <Settings className="w-5 h-5 stroke-[1.8]" />
              </span>
            )}
          </div>
        </header>

        {/* Sub-header with Circular Neon Back Button & Title */}
        <div className="px-4 pt-1.5 pb-2.5 flex items-center gap-3.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Geri dön"
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#042347]/90 border-[1.5px] border-[#22D3EE]/85 flex items-center justify-center text-white shadow-[0_0_12px_rgba(34,211,238,0.28)] hover:bg-[#07325F] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
          </button>
          <h1 className="font-display text-[21px] sm:text-[23px] font-bold text-white tracking-tight leading-none">
            İlan Detayı
          </h1>
        </div>

        <main className="px-3.5 sm:px-4 pb-6 space-y-3.5">
          {/* Owner Status Banner */}
          {isOwner && listing.status !== 'approved' && (
            <div
              className={`rounded-[20px] p-4 border-[1.5px] text-sm space-y-2 shadow-[0_0_16px_rgba(0,0,0,0.25)] ${
                listing.status === 'rejected'
                  ? 'bg-red-950/60 border-red-400/75 text-red-100'
                  : listing.status === 'pending'
                  ? 'bg-amber-950/50 border-amber-400/75 text-amber-100'
                  : 'bg-[#05274B]/90 border-[#22D3EE]/60 text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {listing.status === 'pending'
                    ? 'İlanınız yönetici incelemesinde bekliyor.'
                    : listing.status === 'rejected'
                    ? 'İlanınız reddedildi (silinmedi).'
                    : 'Bu ilan şu anda arşivde.'}
                </span>
              </div>
              {listing.status === 'rejected' && listing.rejectionReason && (
                <p className="text-xs leading-relaxed text-red-100/90">
                  <strong>Ret Nedeni:</strong> {listing.rejectionReason}
                </p>
              )}
              {listing.status === 'rejected' && (
                <button
                  type="button"
                  onClick={() => onEditListing(listing)}
                  className="mt-1 inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#FFAE19] to-[#F97316] text-white text-xs font-bold shadow-sm hover:brightness-105 transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Düzenle ve Tekrar İncelemeye Gönder
                </button>
              )}
            </div>
          )}

          {/* Photo Showcase Card */}
          <div className="rounded-[20px] border-[1.5px] border-[#22D3EE]/80 bg-gradient-to-b from-[#042144]/95 to-[#021630]/95 shadow-[0_0_18px_rgba(34,211,238,0.18)] overflow-hidden">
            <div className="relative w-full h-[194px] sm:h-[260px] flex items-center justify-center overflow-hidden">
              {activeUrl ? (
                <img
                  src={activeUrl}
                  alt={`${listing.title} - Fotoğraf ${activeIndex + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedIndices((prev) => ({ ...prev, [activeIndex]: true }))
                  }
                  className="w-full h-full object-contain bg-[#021733]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Package className="w-16 h-16 text-[#06B6D4] stroke-[1.7] drop-shadow-[0_0_12px_rgba(34,211,238,0.35)]" />
                </div>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Önceki fotoğraf"
                    onClick={() =>
                      setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full bg-[#021936]/80 border border-[#22D3EE]/60 text-white flex items-center justify-center hover:bg-[#052B56] transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sonraki fotoğraf"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full bg-[#021936]/80 border border-[#22D3EE]/60 text-white flex items-center justify-center hover:bg-[#052B56] transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#021936]/85 border border-[#22D3EE]/50 text-white text-xs font-semibold tabular-nums">
                    {activeIndex + 1} / {images.length}
                  </div>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 px-3 py-2.5 bg-[#021733]/90 border-t border-[#22D3EE]/25 overflow-x-auto no-scrollbar">
                {images.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      idx === activeIndex
                        ? 'border-[#22D3EE] shadow-[0_0_8px_rgba(34,211,238,0.45)]'
                        : 'border-transparent opacity-65 hover:opacity-90'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Küçük görsel ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Primary Price, Title & Metadata Card */}
          <div className="rounded-[20px] border-[1.5px] border-[#22D3EE]/80 bg-gradient-to-b from-[#05274B]/95 to-[#021936]/95 px-4 py-3.5 shadow-[0_0_18px_rgba(34,211,238,0.16)]">
            <div className="font-display text-[30px] sm:text-[34px] font-extrabold text-[#FACC15] tabular-nums leading-none tracking-tight">
              {formatPriceTRY(listing.price)}
            </div>

            <h2 className="font-display text-[19px] sm:text-[21px] font-bold text-white leading-snug mt-1.5">
              {listing.title}
            </h2>

            <div className="mt-2.5 space-y-2 text-[13.5px] sm:text-[14px] text-white/95">
              <div className="flex items-center flex-wrap gap-x-3 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <MapPin className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>{listing.location}</span>
                </span>
                <span aria-hidden="true" className="h-4 w-px bg-[#22D3EE]/35" />
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Layers className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>{getCategoryLabel(listing.category)}</span>
                </span>
                <span aria-hidden="true" className="h-4 w-px bg-[#22D3EE]/35" />
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Tag className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>{getConditionLabel(listing.condition)}</span>
                </span>
              </div>

              {formattedDate && (
                <div className="flex items-center gap-1.5 font-medium">
                  <Calendar className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>{formattedDate}</span>
                </div>
              )}
            </div>
          </div>

          {/* Description Card */}
          <div className="rounded-[20px] border-[1.5px] border-[#22D3EE]/80 bg-gradient-to-b from-[#05274B]/95 to-[#021936]/95 px-4 py-3.5 shadow-[0_0_16px_rgba(34,211,238,0.15)]">
            <h3 className="font-display text-[16px] sm:text-[17px] font-bold text-white">
              Açıklama
            </h3>
            <p className="mt-1 text-[14px] sm:text-[15px] text-slate-200 leading-relaxed whitespace-pre-line">
              {listing.description}
            </p>
          </div>

          {/* Seller Card — STRICTLY username only (no fullName, no email) */}
          <div className="rounded-[20px] border-[1.5px] border-[#22D3EE]/80 bg-gradient-to-b from-[#05274B]/95 to-[#021936]/95 px-4 py-3 shadow-[0_0_16px_rgba(34,211,238,0.15)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#07365D] border border-[#22D3EE]/60 text-[#22D3EE] flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(34,211,238,0.15)]">
                <UserIcon className="w-6 h-6 stroke-[1.9]" />
              </div>
              <div className="min-w-0">
                <p className="text-[12px] text-slate-300 leading-tight">İlan Sahibi</p>
                <p className="font-display text-[16px] font-bold text-white truncate mt-0.5">
                  @{listing.ownerUsername}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span aria-hidden="true" className="h-8 w-px bg-[#22D3EE]/30" />
              <div className="inline-flex items-center gap-2 text-[13px] sm:text-[14px] font-medium text-white/95 whitespace-nowrap">
                <MessageCircle className="w-5 h-5 text-[#22D3EE] shrink-0" />
                <span>Yerel İletişim</span>
              </div>
            </div>
          </div>

          {/* Local Communication Info Card */}
          <div className="rounded-[20px] border-[1.5px] border-[#22D3EE]/80 bg-gradient-to-b from-[#05274B]/95 to-[#021936]/95 px-4 py-3.5 shadow-[0_0_16px_rgba(34,211,238,0.15)] flex items-center gap-3.5">
            <Info className="w-7 h-7 text-[#22D3EE] shrink-0 stroke-[1.9]" aria-hidden="true" />
            <p className="text-[13px] sm:text-[13.5px] text-slate-100 leading-snug">
              Fethiyede Ara yalnızca yerel ilan ve doğrudan iletişim platformudur.
              Uygulama içi ödeme, sepet veya kargo hizmeti bulunmaz.
            </p>
          </div>

          {/* Primary Action CTA */}
          <div className="pt-1.5">
            {isOwner ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onEditListing(listing)}
                  className="flex-1 min-h-[52px] px-5 rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white font-display text-[15px] font-bold flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(249,115,22,0.42)] active:scale-[0.99] transition-all"
                >
                  <Edit3 className="w-4 h-4" />
                  Düzenle
                </button>
                {listing.status !== 'archived' && (
                  <button
                    type="button"
                    disabled={archiving}
                    onClick={handleArchive}
                    className="min-h-[52px] px-5 rounded-full border-[1.5px] border-[#22D3EE]/75 bg-[#05274B]/90 hover:bg-[#083563] text-white font-display text-[15px] font-bold flex items-center justify-center gap-2 shadow-[0_0_14px_rgba(34,211,238,0.18)] active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    <Archive className="w-4 h-4 text-[#22D3EE]" />
                    {archiving ? 'Arşivleniyor...' : 'Arşivle'}
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => (currentUid ? onStartChat(listing) : onRequireAuth())}
                className="w-full min-h-[54px] px-6 rounded-full bg-gradient-to-r from-[#FFAE19] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white font-display text-[17px] font-bold flex items-center justify-center gap-2.5 shadow-[0_6px_22px_rgba(249,115,22,0.48)] active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
              >
                <MessageCircle className="w-6 h-6 stroke-[2.1]" />
                {currentUid ? 'Satıcıya Mesaj Gönder' : 'Mesaj Göndermek İçin Giriş Yap'}
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
