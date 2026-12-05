import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bell,
  ChevronDown,
  ChevronUp,
  Coins,
  Filter,
  Layers,
  List,
  MapPin,
  Package,
  RotateCcw,
  Search,
  Settings,
  Tag,
} from 'lucide-react';
import {
  CATEGORIES,
  DEFAULT_FILTERS,
  FETHIYE_LOCATIONS,
  formatPriceTRY,
  getCategoryLabel,
  getConditionLabel,
  Listing,
  SearchFilters,
} from '../types';

interface SearchScreenProps {
  listings: Listing[];
  filters: SearchFilters;
  unreadNotifications?: number;
  onChangeFilters: (next: SearchFilters) => void;
  onBack: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings?: () => void;
  onSelectListing: (listing: Listing) => void;
}

function getCreatedAtMs(value: unknown): number {
  if (!value) return 0;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  return 0;
}

const EmptyBoxIcon: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 64 64"
    fill="none"
    className="w-12 h-12 shrink-0"
  >
    {/* Cyan open box */}
    <path
      d="M14 27L32 36L50 27V46L32 55L14 46V27Z"
      stroke="#22D3EE"
      strokeWidth="2.4"
      strokeLinejoin="round"
      fill="rgba(34,211,238,0.08)"
    />
    <path d="M32 36V55" stroke="#22D3EE" strokeWidth="2.4" strokeLinecap="round" />
    <path
      d="M14 27L22 19L39 27.5L32 36L14 27Z"
      stroke="#22D3EE"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path
      d="M50 27L42 19L25 27.5"
      stroke="#22D3EE"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M14 27L8 31L25 40L32 36" stroke="#22D3EE" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M50 27L56 31L39 40L32 36" stroke="#22D3EE" strokeWidth="2.2" strokeLinejoin="round" />
    {/* Orange accent rays */}
    <path d="M40 13L42 7" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
    <path d="M47 16L52 12" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
    <path d="M50 22L56 21" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const SearchResultCard: React.FC<{
  listing: Listing;
  onSelect: (listing: Listing) => void;
}> = ({ listing, onSelect }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const coverUrl = !imgFailed && listing.images.length > 0 ? listing.images[0] : null;

  return (
    <button
      type="button"
      onClick={() => onSelect(listing)}
      className="w-full text-left rounded-[16px] overflow-hidden bg-gradient-to-b from-[#0A3455]/95 to-[#041D39]/95 border border-[#22D3EE]/50 shadow-[0_6px_18px_rgba(0,0,0,0.32),0_0_12px_rgba(34,211,238,0.1)] hover:border-[#22D3EE] active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
    >
      <div className="aspect-[16/11] w-full bg-[#062442] relative overflow-hidden">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0B3558] to-[#041C36] text-cyan-200/60 px-3 text-center">
            <Package className="w-7 h-7 mb-1" />
            <span className="text-[11px] font-medium text-cyan-100/75 line-clamp-1">
              {getCategoryLabel(listing.category)}
            </span>
          </div>
        )}
      </div>

      <div className="px-2.5 pt-2 pb-2.5 space-y-1 bg-gradient-to-b from-[#072B49]/95 to-[#041B36]">
        <h3 className="text-[13px] sm:text-[13.5px] font-bold text-white line-clamp-1 leading-snug">
          {listing.title}
        </h3>

        <div className="font-display text-[14.5px] sm:text-[15px] font-extrabold text-[#FBBF24] tabular-nums leading-tight">
          {formatPriceTRY(listing.price)}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-white/80 pt-0.5">
          <MapPin className="w-3 h-3 text-[#22D3EE] shrink-0" />
          <span className="truncate">{listing.location}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{getConditionLabel(listing.condition)}</span>
        </div>
      </div>
    </button>
  );
};

export const SearchScreen: React.FC<SearchScreenProps> = ({
  listings,
  filters,
  unreadNotifications = 0,
  onChangeFilters,
  onBack,
  onOpenNotifications,
  onOpenSettings,
  onSelectListing,
}) => {
  const [showFiltersPanel, setShowFiltersPanel] = useState(true);
  const resultsRef = useRef<HTMLElement | null>(null);

  const filtered = listings
    .filter((item) => {
      if (item.status !== 'approved') return false;
      if (filters.query.trim()) {
        const q = filters.query.trim().toLocaleLowerCase('tr-TR');
        const hay = `${item.title} ${item.description} ${item.location}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }
      if (filters.category !== 'all' && item.category !== filters.category) return false;
      if (filters.location !== 'all' && item.location !== filters.location) return false;
      if (filters.condition !== 'all' && item.condition !== filters.condition) return false;
      const min = filters.minPrice !== '' ? Number(filters.minPrice) : null;
      const max = filters.maxPrice !== '' ? Number(filters.maxPrice) : null;
      if (min !== null && !Number.isNaN(min) && item.price < min) return false;
      if (max !== null && !Number.isNaN(max) && item.price > max) return false;
      return true;
    })
    .sort((a, b) => {
      if (filters.sortBy === 'price_asc') return a.price - b.price;
      if (filters.sortBy === 'price_desc') return b.price - a.price;
      if (filters.sortBy === 'oldest') {
        return getCreatedAtMs(a.createdAt) - getCreatedAtMs(b.createdAt);
      }
      return getCreatedAtMs(b.createdAt) - getCreatedAtMs(a.createdAt);
    });

  const handleApplyAndScroll = (e?: React.FormEvent) => {
    e?.preventDefault();
    onChangeFilters({ ...filters });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-x-hidden pb-16">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[56%] max-w-[360px] h-[96px] sm:h-[118px] z-0"
      >
        <defs>
          <linearGradient id="searchTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="searchTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="searchTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#searchTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#searchTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#searchTopCyanFront)" />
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

        {/* Sub-Header: Back + Arama ve Filtreler + Sıfırla */}
        <div className="px-3.5 pt-1 pb-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Geri dön"
              className="min-w-[40px] min-h-[40px] rounded-full bg-[#06294B]/85 border border-[#22D3EE]/70 shadow-[0_0_12px_rgba(34,211,238,0.28)] flex items-center justify-center text-white hover:bg-[#0B3C6A] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="font-display text-[20px] sm:text-[22px] font-bold text-white tracking-tight truncate">
              Arama ve Filtreler
            </h1>
          </div>

          <button
            type="button"
            onClick={() => onChangeFilters(DEFAULT_FILTERS)}
            className="min-h-[38px] px-3.5 rounded-full bg-[#06294B]/85 border border-[#22D3EE]/75 shadow-[0_0_12px_rgba(34,211,238,0.28)] inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#22D3EE] hover:text-white hover:border-[#67E8F9] active:scale-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Sıfırla</span>
          </button>
        </div>

        <main className="px-3.5 space-y-4">
          {/* Search Input */}
          <form onSubmit={handleApplyAndScroll}>
            <div className="h-[46px] rounded-full bg-[#072446]/85 border border-[#22D3EE]/55 focus-within:border-[#22D3EE] focus-within:ring-1 focus-within:ring-[#22D3EE] px-4 flex items-center gap-2.5 shadow-[inset_0_1px_6px_rgba(0,0,0,0.3)] transition-colors">
              <Search className="w-[18px] h-[18px] text-white/75 shrink-0" />
              <input
                type="search"
                aria-label="Başlık veya açıklamada ara"
                value={filters.query}
                onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
                placeholder="Başlık veya açıklamada ara..."
                className="w-full bg-transparent text-[14px] text-white placeholder:text-slate-300/75 focus:outline-none"
              />
            </div>
          </form>

          {/* Filtre Seçenekleri Card */}
          <section className="rounded-[22px] bg-[#041E3E]/90 border-[1.5px] border-[#22D3EE]/60 shadow-[0_8px_28px_rgba(0,0,0,0.35),0_0_18px_rgba(34,211,238,0.14)] p-4">
            {/* Card Header */}
            <div
              className={`flex items-center justify-between gap-2 ${
                showFiltersPanel ? 'pb-3 border-b border-[#22D3EE]/25' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#22D3EE] to-[#0891B2] border border-[#67E8F9]/85 shadow-[0_0_12px_rgba(34,211,238,0.6)] flex items-center justify-center shrink-0">
                  <Filter className="w-[18px] h-[18px] text-white" />
                </span>
                <h2 className="font-display text-[17px] font-bold text-white">
                  Filtre Seçenekleri
                </h2>
              </div>

              <button
                type="button"
                aria-expanded={showFiltersPanel}
                onClick={() => setShowFiltersPanel((prev) => !prev)}
                className="min-h-[36px] px-1 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#F97316] hover:text-[#FB923C] transition-colors"
              >
                <span>{showFiltersPanel ? 'Gizle' : 'Göster'}</span>
                {showFiltersPanel ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {showFiltersPanel && (
              <div className="pt-3.5 space-y-3">
                {/* Kategori */}
                <div className="grid grid-cols-[112px_1fr] sm:grid-cols-[130px_1fr] items-center gap-2">
                  <label
                    htmlFor="filter-category"
                    className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-white"
                  >
                    <Tag className="w-[17px] h-[17px] text-[#22D3EE] shrink-0" />
                    <span>Kategori</span>
                  </label>
                  <div className="relative">
                    <select
                      id="filter-category"
                      value={filters.category}
                      onChange={(e) =>
                        onChangeFilters({ ...filters, category: e.target.value })
                      }
                      className="w-full min-h-[42px] pl-3.5 pr-9 rounded-[12px] bg-[#07264A]/95 border border-[#22D3EE]/50 text-[13.5px] font-medium text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]"
                    >
                      <option value="all" className="bg-[#041E3E] text-white">
                        Tüm Kategoriler
                      </option>
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#041E3E] text-white">
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-white/85 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Konum */}
                <div className="grid grid-cols-[112px_1fr] sm:grid-cols-[130px_1fr] items-center gap-2">
                  <label
                    htmlFor="filter-location"
                    className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-white"
                  >
                    <MapPin className="w-[17px] h-[17px] text-[#22D3EE] shrink-0" />
                    <span>Konum</span>
                  </label>
                  <div className="relative">
                    <select
                      id="filter-location"
                      value={filters.location}
                      onChange={(e) =>
                        onChangeFilters({ ...filters, location: e.target.value })
                      }
                      className="w-full min-h-[42px] pl-3.5 pr-9 rounded-[12px] bg-[#07264A]/95 border border-[#22D3EE]/50 text-[13.5px] font-medium text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]"
                    >
                      <option value="all" className="bg-[#041E3E] text-white">
                        Tüm Fethiye ve Çevresi
                      </option>
                      {FETHIYE_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} className="bg-[#041E3E] text-white">
                          {loc}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-white/85 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Ürün Durumu */}
                <div className="grid grid-cols-[112px_1fr] sm:grid-cols-[130px_1fr] items-center gap-2">
                  <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-white">
                    <Layers className="w-[17px] h-[17px] text-[#22D3EE] shrink-0" />
                    <span>Ürün Durumu</span>
                  </span>
                  <div className="grid grid-cols-3 p-0.5 rounded-[12px] bg-[#07264A]/95 border border-[#22D3EE]/50">
                    {(
                      [
                        { id: 'all', label: 'Tümü' },
                        { id: 'second_hand', label: 'İkinci El' },
                        { id: 'new', label: 'Yeni' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onChangeFilters({ ...filters, condition: opt.id })
                        }
                        className={`min-h-[38px] px-1.5 rounded-[9px] text-[12.5px] sm:text-[13px] transition-all whitespace-nowrap ${
                          filters.condition === opt.id
                            ? 'bg-gradient-to-r from-[#22D3EE] to-[#06B6D4] text-white font-bold shadow-[0_0_12px_rgba(34,211,238,0.55)]'
                            : 'text-white/85 font-medium hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sıralama */}
                <div className="grid grid-cols-[112px_1fr] sm:grid-cols-[130px_1fr] items-center gap-2">
                  <label
                    htmlFor="filter-sort"
                    className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-white"
                  >
                    <ArrowUpDown className="w-[17px] h-[17px] text-[#22D3EE] shrink-0" />
                    <span>Sıralama</span>
                  </label>
                  <div className="relative">
                    <select
                      id="filter-sort"
                      value={filters.sortBy}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          sortBy: e.target.value as SearchFilters['sortBy'],
                        })
                      }
                      className="w-full min-h-[42px] pl-3.5 pr-9 rounded-[12px] bg-[#07264A]/95 border border-[#22D3EE]/50 text-[13.5px] font-medium text-white appearance-none focus:outline-none focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]"
                    >
                      <option value="newest" className="bg-[#041E3E] text-white">
                        En Yeni
                      </option>
                      <option value="oldest" className="bg-[#041E3E] text-white">
                        En Eski
                      </option>
                      <option value="price_asc" className="bg-[#041E3E] text-white">
                        En Düşük Fiyat
                      </option>
                      <option value="price_desc" className="bg-[#041E3E] text-white">
                        En Yüksek Fiyat
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-white/85 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Fiyat Aralığı */}
                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <div>
                    <label
                      htmlFor="filter-min-price"
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white mb-1.5"
                    >
                      <Coins className="w-4 h-4 text-[#22D3EE] shrink-0" />
                      <span>En Az Fiyat (₺)</span>
                    </label>
                    <input
                      id="filter-min-price"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={filters.minPrice}
                      onChange={(e) =>
                        onChangeFilters({ ...filters, minPrice: e.target.value })
                      }
                      placeholder="0"
                      className="w-full min-h-[42px] px-3.5 rounded-[12px] bg-[#07264A]/95 border border-[#22D3EE]/50 text-[14px] text-white placeholder:text-slate-300/75 tabular-nums focus:outline-none focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="filter-max-price"
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white mb-1.5"
                    >
                      <Coins className="w-4 h-4 text-[#22D3EE] shrink-0" />
                      <span>En Çok Fiyat (₺)</span>
                    </label>
                    <input
                      id="filter-max-price"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={filters.maxPrice}
                      onChange={(e) =>
                        onChangeFilters({ ...filters, maxPrice: e.target.value })
                      }
                      placeholder="Sınırsız"
                      className="w-full min-h-[42px] px-3.5 rounded-[12px] bg-[#07264A]/95 border border-[#22D3EE]/50 text-[14px] text-white placeholder:text-slate-300/75 tabular-nums focus:outline-none focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]"
                    />
                  </div>
                </div>

                {/* İlanları Listele CTA */}
                <button
                  type="button"
                  onClick={() => handleApplyAndScroll()}
                  className="w-full min-h-[48px] mt-1 rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white font-bold text-[15.5px] flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(249,115,22,0.38)] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Search className="w-5 h-5 stroke-[2.4]" />
                  <span>İlanları Listele</span>
                </button>
              </div>
            )}
          </section>

          {/* Sonuçlar Section */}
          <section ref={resultsRef} className="space-y-3 pt-0.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <List className="w-5 h-5 text-[#22D3EE] shrink-0" />
                <h2 className="font-display text-[17px] font-bold text-white">Sonuçlar</h2>
              </div>
              <span className="text-[13.5px] font-medium text-white/85 tabular-nums">
                {filtered.length} ilan
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-[18px] bg-[#042041]/85 border border-[#22D3EE]/50 shadow-[0_6px_20px_rgba(0,0,0,0.3)] px-4 py-5 flex items-center justify-center gap-3.5">
                <EmptyBoxIcon />
                <p className="text-[14px] font-medium text-white/95 leading-snug">
                  Aramanızla eşleşen onaylı ilan bulunamadı.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {filtered.map((item) => (
                  <SearchResultCard
                    key={item.id}
                    listing={item}
                    onSelect={onSelectListing}
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
};
