import React, { useEffect, useState } from 'react';
import {
  Armchair,
  Bell,
  Bike,
  ChevronDown,
  ChevronRight,
  Clock,
  Heart,
  Laptop,
  LayoutGrid,
  MapPin,
  Package,
  Plus,
  Search,
  Settings,
  Shirt,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import {
  FETHIYE_LOCATIONS,
  formatPriceTRY,
  getCategoryLabel,
  Listing,
} from '../types';

interface HomeScreenProps {
  listings: Listing[];
  loading: boolean;
  currentUid: string | null;
  selectedCategory: string;
  selectedLocation: string;
  unreadNotifications: number;
  onSelectCategory: (catId: string) => void;
  onSelectLocation: (loc: string) => void;
  onOpenSearch: (initialQuery?: string) => void;
  onOpenCategoryPage: (catId: string) => void;
  onOpenCategories: () => void;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onSelectListing: (listing: Listing) => void;
  onCreateListing: () => void;
  createListingDisabled?: boolean;
}

interface HomeListingCardProps {
  listing: Listing;
  isFeatured?: boolean;
  isFavorite: boolean;
  onToggleFavorite: (listingId: string) => void;
  onSelect: (listing: Listing) => void;
}

const HomeListingCard: React.FC<HomeListingCardProps> = ({
  listing,
  isFeatured = false,
  isFavorite,
  onToggleFavorite,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const coverUrl = !imgFailed && listing.images.length > 0 ? listing.images[0] : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(listing)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(listing);
        }
      }}
      className="group relative w-full text-left rounded-[16px] overflow-hidden bg-gradient-to-b from-[#0A3455]/95 to-[#041D39]/95 border border-[#22D3EE]/50 shadow-[0_6px_18px_rgba(0,0,0,0.32),0_0_12px_rgba(34,211,238,0.1)] hover:border-[#22D3EE] active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
    >
      {/* Photo Area */}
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

        {/* Favorite Heart Toggle */}
        <button
          type="button"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(listing.id);
          }}
          className="absolute top-1.5 right-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-sm border transition-colors ${
              isFavorite
                ? 'bg-[#F97316]/90 border-[#FDBA74] text-white'
                : 'bg-black/35 border-white/65 text-white hover:bg-black/55'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${isFavorite ? 'fill-white text-white' : 'stroke-[2.1]'}`}
            />
          </span>
        </button>
      </div>

      {/* Info Area */}
      <div className="px-2.5 pt-2 pb-2.5 space-y-0.5 bg-gradient-to-b from-[#072B49]/95 to-[#041B36]">
        <div className="flex items-center justify-between gap-1.5">
          <h3 className="text-[13px] sm:text-[13.5px] font-bold text-white truncate leading-snug">
            {listing.title}
          </h3>
          {isFeatured && (
            <span
              aria-label="Öne çıkan ilan"
              className="w-5 h-5 rounded-full bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] text-[#011D41] flex items-center justify-center shrink-0 shadow-sm"
            >
              <Star className="w-3 h-3 fill-[#011D41] text-[#011D41]" />
            </span>
          )}
        </div>

        <div className="font-display text-[14.5px] sm:text-[15px] font-extrabold text-[#FBBF24] tabular-nums leading-tight">
          {formatPriceTRY(listing.price)}
        </div>

        <div className="flex items-center gap-1 pt-0.5 text-[11px] sm:text-[11.5px] text-white/85">
          <MapPin className="w-3 h-3 text-white/85 shrink-0" />
          <span className="truncate">{listing.location}</span>
        </div>
      </div>
    </div>
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  listings,
  loading,
  currentUid,
  selectedLocation,
  unreadNotifications,
  onSelectLocation,
  onOpenSearch,
  onOpenCategoryPage,
  onOpenCategories,
  onOpenNotifications,
  onOpenSettings,
  onSelectListing,
  onCreateListing,
  createListingDisabled = false,
}) => {
  const [searchText, setSearchText] = useState('');
  const favoritesKey = `fethiyede_ara_favorites_${currentUid ?? 'guest'}`;

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(favoritesKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(favoritesKey);
      if (!raw) {
        setFavoriteIds([]);
        return;
      }
      const parsed = JSON.parse(raw);
      setFavoriteIds(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
    } catch {
      setFavoriteIds([]);
    }
  }, [favoritesKey]);

  const toggleFavorite = (listingId: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(listingId);
      const next = exists ? prev.filter((id) => id !== listingId) : [...prev, listingId];
      try {
        localStorage.setItem(favoritesKey, JSON.stringify(next));
      } catch {
        // Ignore storage write error
      }
      return next;
    });
  };

  const normalizedQuery = searchText.trim().toLowerCase();
  const visibleListings = normalizedQuery
    ? listings.filter((item) =>
        `${item.title} ${item.description} ${item.location}`
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : listings;

  const featuredListings = visibleListings.slice(0, 2);
  const recentListings =
    visibleListings.length > 2 ? visibleListings.slice(2) : visibleListings;

  const categoryShortcuts: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isAll?: boolean;
  }[] = [
    { id: 'ev_mobilya', label: 'Mobilya', icon: Armchair },
    { id: 'elektronik', label: 'Elektronik', icon: Laptop },
    { id: 'giyim_aksesuar', label: 'Giyim', icon: Shirt },
    { id: 'spor_hobi', label: 'Spor', icon: Bike },
    { id: 'all_categories', label: 'Tüm Kategoriler', icon: LayoutGrid, isAll: true },
  ];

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
          <linearGradient id="homeTopOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="homeTopTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="homeTopCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <path d="M0,130 C95,120 190,85 280,45 L0,255 Z" fill="url(#homeTopOrangeGrad)" />
        <path d="M0,0 L560,0 C410,90 220,165 0,152 Z" fill="url(#homeTopTealBack)" />
        <path d="M0,0 L390,0 C285,78 145,132 0,122 Z" fill="url(#homeTopCyanFront)" />
      </svg>

      {/* Main Content Wrapper */}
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

          {/* Notification Bell & Settings Icons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Bildirimler"
              className="relative min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              <Bell className="w-6 h-6 stroke-[1.9]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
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

        {/* Fethiye Location Selector */}
        <div className="px-4 pt-0.5 pb-2 flex items-center">
          <div className="relative inline-flex items-center gap-1.5 min-h-[36px] pr-1 rounded-lg hover:bg-white/5 transition-colors">
            <MapPin className="w-4 h-4 text-white shrink-0" />
            <span className="text-[15px] font-bold text-white">
              {selectedLocation === 'all' ? 'Fethiye' : selectedLocation}
            </span>
            <ChevronDown className="w-4 h-4 text-white/90 shrink-0" />
            <select
              aria-label="Fethiye konumu seç"
              value={selectedLocation}
              onChange={(e) => onSelectLocation(e.target.value)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-[#0F1E3A]"
            >
              <option value="all">Fethiye (Tümü)</option>
              {FETHIYE_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input + Separate Filter Button */}
        <div className="px-4 pb-4 flex items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onOpenSearch(searchText);
            }}
            className="flex-1 min-w-0"
          >
            <div className="h-[46px] rounded-full bg-[#09284C]/85 border border-[#22D3EE]/45 focus-within:border-[#22D3EE] focus-within:ring-1 focus-within:ring-[#22D3EE] px-4 flex items-center gap-2.5 shadow-[inset_0_1px_6px_rgba(0,0,0,0.3)] transition-colors">
              <Search className="w-[18px] h-[18px] text-white/85 shrink-0" />
              <input
                type="search"
                aria-label="İlanlarda ara"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="İlanlarda ara..."
                className="w-full bg-transparent text-[14.5px] text-white placeholder:text-slate-200/80 focus:outline-none"
              />
            </div>
          </form>

          <button
            type="button"
            onClick={() => onOpenSearch(searchText)}
            aria-label="Filtrele"
            className="min-w-[48px] h-[46px] rounded-[14px] bg-gradient-to-b from-[#0D3C61] to-[#062442] border border-[#22D3EE]/60 flex items-center justify-center text-white shadow-[0_0_14px_rgba(34,211,238,0.22)] hover:brightness-110 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* 5 Category Shortcuts */}
        <div className="px-3.5 pb-5 grid grid-cols-5 gap-1.5 sm:gap-3 text-center">
          {categoryShortcuts.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  cat.isAll ? onOpenCategories() : onOpenCategoryPage(cat.id)
                }
                className="flex flex-col items-center gap-1.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-2xl py-0.5"
              >
                <span className="w-[54px] h-[54px] sm:w-[62px] sm:h-[62px] rounded-[16px] bg-gradient-to-b from-[#118DA3]/85 via-[#085470]/90 to-[#042A47]/95 border-[1.5px] border-[#22D3EE]/70 shadow-[0_4px_12px_rgba(0,0,0,0.25),0_0_12px_rgba(34,211,238,0.22)] flex items-center justify-center text-white group-hover:border-[#22D3EE] group-active:scale-95 transition-all">
                  <Icon className="w-6 h-6 sm:w-7 sm:h-7 stroke-[1.8]" />
                </span>
                <span className="text-[11px] sm:text-[12px] font-medium text-white/95 leading-tight">
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Listings Content */}
        <main className="px-4 space-y-5">
          {loading ? (
            <section className="space-y-3">
              <div className="h-5 w-40 bg-white/10 rounded animate-pulse" />
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="rounded-[16px] overflow-hidden bg-[#062442]/90 border border-[#22D3EE]/30 animate-pulse"
                  >
                    <div className="aspect-[16/11] bg-white/10" />
                    <div className="p-2.5 space-y-2">
                      <div className="h-3.5 w-3/4 bg-white/15 rounded" />
                      <div className="h-4 w-1/2 bg-amber-400/20 rounded" />
                      <div className="h-3 w-2/3 bg-white/10 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : visibleListings.length === 0 ? (
            <div className="rounded-[20px] bg-[#042041]/85 border border-[#22D3EE]/40 p-7 text-center space-y-3 shadow-[0_8px_24px_rgba(0,0,0,0.3)]">
              <p className="font-display text-base font-bold text-white">
                Seçili kriterlere uygun yayında ilan bulunmuyor
              </p>
              <p className="text-sm text-white/75 max-w-sm mx-auto leading-relaxed">
                İkinci el veya yeni ürününüzü Fethiye’deki komşularınızla paylaşmak için ilk ilanı
                siz oluşturabilirsiniz.
              </p>
              <button
                type="button"
                disabled={createListingDisabled}
                onClick={onCreateListing}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#F97316] to-[#EA580C] text-white text-sm font-bold shadow-[0_4px_14px_rgba(249,115,22,0.35)] active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                İlan Oluştur
              </button>
            </div>
          ) : (
            <>
              {/* Öne Çıkan İlanlar */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="w-5 h-5 rounded-full bg-gradient-to-br from-[#FBBF24] to-[#F97316] flex items-center justify-center shrink-0 shadow-[0_0_8px_rgba(249,115,22,0.45)]"
                    >
                      <Star className="w-3 h-3 fill-[#011D41] text-[#011D41]" />
                    </span>
                    <h2 className="font-display text-[17px] font-bold text-white leading-tight">
                      Öne Çıkan İlanlar
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSearch(searchText)}
                    className="min-h-[36px] inline-flex items-center gap-0.5 text-[13px] font-medium text-white/85 hover:text-[#22D3EE] transition-colors whitespace-nowrap"
                  >
                    <span>Tümünü Gör</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {featuredListings.map((item) => (
                    <HomeListingCard
                      key={item.id}
                      listing={item}
                      isFeatured
                      isFavorite={favoriteIds.includes(item.id)}
                      onToggleFavorite={toggleFavorite}
                      onSelect={onSelectListing}
                    />
                  ))}
                </div>
              </section>

              {/* Son Eklenen İlanlar */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-[18px] h-[18px] text-[#FBBF24] shrink-0" />
                    <h2 className="font-display text-[17px] font-bold text-white leading-tight">
                      Son Eklenen İlanlar
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSearch(searchText)}
                    className="min-h-[36px] inline-flex items-center gap-0.5 text-[13px] font-medium text-white/85 hover:text-[#22D3EE] transition-colors whitespace-nowrap"
                  >
                    <span>Tümünü Gör</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {recentListings.map((item) => (
                    <HomeListingCard
                      key={item.id}
                      listing={item}
                      isFavorite={favoriteIds.includes(item.id)}
                      onToggleFavorite={toggleFavorite}
                      onSelect={onSelectListing}
                    />
                  ))}
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
