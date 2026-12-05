import React, { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, LayoutGrid, Search, Settings, X } from 'lucide-react';
import { Listing } from '../types';

interface CategoriesScreenProps {
  listings: Listing[];
  unreadNotifications?: number;
  onSelectCategory: (categoryId: string) => void;
  onSearchClick: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
}

interface VisualCategoryItem {
  key: string;
  label: string;
  targetCategoryId: string;
  iconSrc: string;
}

const ORDERED_CATEGORIES: VisualCategoryItem[] = [
  {
    key: 'elektronik',
    label: 'Elektronik',
    targetCategoryId: 'elektronik',
    iconSrc: '/assets/categories/elektronik.webp',
  },
  {
    key: 'ev_yasam',
    label: 'Ev & Yaşam',
    targetCategoryId: 'ev_mobilya',
    iconSrc: '/assets/categories/ev_yasam.webp',
  },
  {
    key: 'mobilya',
    label: 'Mobilya',
    targetCategoryId: 'ev_mobilya',
    iconSrc: '/assets/categories/mobilya.webp',
  },
  {
    key: 'beyaz_esya',
    label: 'Beyaz Eşya',
    targetCategoryId: 'ev_mobilya',
    iconSrc: '/assets/categories/beyaz_esya.webp',
  },
  {
    key: 'giyim',
    label: 'Giyim',
    targetCategoryId: 'giyim_aksesuar',
    iconSrc: '/assets/categories/giyim.webp',
  },
  {
    key: 'anne_bebek',
    label: 'Anne & Bebek',
    targetCategoryId: 'bebek_cocuk',
    iconSrc: '/assets/categories/anne_bebek.webp',
  },
  {
    key: 'spor',
    label: 'Spor',
    targetCategoryId: 'spor_hobi',
    iconSrc: '/assets/categories/spor.webp',
  },
  {
    key: 'hobi_oyun',
    label: 'Hobi & Oyun',
    targetCategoryId: 'spor_hobi',
    iconSrc: '/assets/categories/hobi_oyun.webp',
  },
  {
    key: 'kitap_medya',
    label: 'Kitap & Medya',
    targetCategoryId: 'kitap_kirtasiye',
    iconSrc: '/assets/categories/kitap_medya.webp',
  },
  {
    key: 'bahce_yapi',
    label: 'Bahçe & Yapı',
    targetCategoryId: 'bahce_yapi',
    iconSrc: '/assets/categories/bahce_yapi.webp',
  },
  {
    key: 'vasita',
    label: 'Vasıta',
    targetCategoryId: 'arac_yedek_parca',
    iconSrc: '/assets/categories/vasita.webp',
  },
  {
    key: 'diger',
    label: 'Diğer',
    targetCategoryId: 'diger',
    iconSrc: '/assets/categories/diger.webp',
  },
];

export const CategoriesScreen: React.FC<CategoriesScreenProps> = ({
  unreadNotifications = 0,
  onSelectCategory,
  onSearchClick,
  onOpenNotifications,
  onOpenSettings,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const normalizedQuery = categoryQuery.trim().toLocaleLowerCase('tr-TR');
  const filteredCategories = normalizedQuery
    ? ORDERED_CATEGORIES.filter((cat) =>
        cat.label.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
      )
    : ORDERED_CATEGORIES;

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-28">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="catTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="catTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="catTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#catTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#catTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#catTopCyanFront)" />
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

          {/* Right Action Icons: Notification Bell & Settings */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications ?? onSearchClick}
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
              onClick={onOpenSettings ?? onSearchClick}
              aria-label="Ayarlar"
              className="min-w-[42px] min-h-[42px] rounded-full bg-[#06294B]/80 border border-[#22D3EE]/50 flex items-center justify-center text-white hover:bg-[#0B3966] shadow-[0_0_10px_rgba(34,211,238,0.18)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Settings className="w-5 h-5 stroke-[1.9]" />
            </button>
          </div>
        </header>

        {/* Kategoriler Title Row + Category Search Trigger */}
        <div className="px-3.5 pt-1 pb-3">
          <div className="relative flex items-center justify-between gap-3 pb-2.5 border-b border-[#22D3EE]/25">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-[42px] h-[42px] rounded-full bg-gradient-to-br from-[#22D3EE] to-[#0891B2] border border-[#67E8F9]/85 shadow-[0_0_14px_rgba(34,211,238,0.65)] flex items-center justify-center shrink-0">
                <LayoutGrid className="w-5 h-5 text-white stroke-[2.2]" />
              </span>
              <h1 className="font-display text-[22px] sm:text-[24px] font-bold text-white tracking-tight truncate">
                Kategoriler
              </h1>
            </div>

            <button
              type="button"
              aria-expanded={searchOpen}
              aria-label={searchOpen ? 'Kategori aramasını kapat' : 'Kategorilerde ara'}
              onClick={() => {
                if (searchOpen) {
                  setCategoryQuery('');
                  setSearchOpen(false);
                } else {
                  setSearchOpen(true);
                }
              }}
              className="min-w-[42px] min-h-[42px] rounded-full bg-[#062B4E]/85 border border-[#22D3EE]/65 shadow-[0_0_12px_rgba(34,211,238,0.28)] flex items-center justify-center text-white hover:bg-[#0B3C6A] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>

            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[1px] left-8 right-8 h-[2px] bg-gradient-to-r from-transparent via-[#22D3EE]/85 to-transparent"
            />
          </div>

          {/* Inline Category Search Field */}
          {searchOpen && (
            <div className="mt-3">
              <div className="h-[44px] rounded-full bg-[#09284C]/90 border border-[#22D3EE]/60 focus-within:border-[#22D3EE] focus-within:ring-1 focus-within:ring-[#22D3EE] px-4 flex items-center gap-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.28)]">
                <Search className="w-4 h-4 text-[#22D3EE] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="search"
                  aria-label="Kategoriler arasında ara"
                  value={categoryQuery}
                  onChange={(e) => setCategoryQuery(e.target.value)}
                  placeholder="Kategorilerde ara..."
                  className="w-full bg-transparent text-[14px] text-white placeholder:text-slate-300/75 focus:outline-none"
                />
                {categoryQuery && (
                  <button
                    type="button"
                    aria-label="Aramayı temizle"
                    onClick={() => setCategoryQuery('')}
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center text-white/75 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2-Column Category Grid */}
        <main className="px-3.5">
          {filteredCategories.length === 0 ? (
            <div className="rounded-[20px] bg-[#042041]/85 border border-[#22D3EE]/40 p-6 text-center space-y-3">
              <p className="text-sm text-white/85">
                “{categoryQuery}” ile eşleşen bir kategori bulunamadı.
              </p>
              <button
                type="button"
                onClick={() => setCategoryQuery('')}
                className="min-h-[40px] px-5 rounded-full bg-[#22D3EE] text-[#011D41] text-xs font-bold"
              >
                Tüm Kategorileri Göster
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {filteredCategories.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => onSelectCategory(cat.targetCategoryId)}
                  className="group min-h-[76px] sm:min-h-[84px] px-2.5 sm:px-3.5 py-2 rounded-[20px] bg-[radial-gradient(circle_at_18%_22%,rgba(34,211,238,0.48)_0%,rgba(8,110,138,0.58)_42%,rgba(3,34,62,0.92)_100%)] border-[1.5px] border-[#22D3EE]/75 shadow-[0_4px_14px_rgba(0,0,0,0.3),0_0_12px_rgba(34,211,238,0.18)] hover:border-[#67E8F9] hover:shadow-[0_0_18px_rgba(34,211,238,0.34)] active:scale-[0.98] transition-all flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                >
                  <div className="w-[50px] h-[48px] sm:w-[58px] sm:h-[54px] shrink-0 flex items-center justify-center">
                    <img
                      src={cat.iconSrc}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      decoding="async"
                      className="max-w-full max-h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)] group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <span className="flex-1 min-w-0 text-[14px] sm:text-[15.5px] font-bold text-white leading-tight">
                    {cat.label}
                  </span>
                  <ChevronRight className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-white/90 stroke-[2.6] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
