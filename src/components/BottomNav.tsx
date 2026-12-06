import React from 'react';
import { Home, LayoutGrid, MessageCircle, PlusCircle, Shield, User } from 'lucide-react';
import { ScreenId } from '../types';

interface BottomNavProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  unreadMessages?: number;
  variant?: 'light' | 'dark';
  showAdminTab?: boolean;
  disableCreateListing?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeScreen,
  onNavigate,
  unreadMessages = 0,
  variant = 'light',
  showAdminTab = false,
  disableCreateListing = false,
}) => {
  const isDark = variant === 'dark';

  const items: {
    id: ScreenId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isPrimaryCta?: boolean;
  }[] = [
    { id: 'home', label: 'Ana Sayfa', icon: Home },
    { id: 'categories', label: 'Kategoriler', icon: LayoutGrid },
    { id: 'create_listing', label: 'İlan Ver', icon: PlusCircle, isPrimaryCta: true },
    { id: 'messages', label: 'Mesajlar', icon: MessageCircle },
    { id: 'profile', label: 'Profil', icon: User },
    ...(showAdminTab
      ? [{ id: 'admin_panel' as ScreenId, label: 'Yönetici', icon: Shield }]
      : []),
  ];

  return (
    <nav
      aria-label="Ana gezinme"
      data-bottom-nav="true"
      className={
        isDark
          ? 'fixed bottom-0 left-0 right-0 z-40 bg-gradient-to-t from-[#011836] via-[#04264C]/95 to-[#06325A]/95 backdrop-blur-md border-t border-[#22D3EE]/35 rounded-t-[22px] shadow-[0_-8px_28px_rgba(0,0,0,0.45)] pb-safe'
          : 'fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe'
      }
    >
      <div
        className={`max-w-5xl mx-auto grid items-center h-16 px-1 ${
          showAdminTab ? 'grid-cols-6' : 'grid-cols-5'
        }`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeScreen === item.id;
          const labelSizeClass = showAdminTab
            ? 'text-[9.5px] sm:text-[10.5px]'
            : 'text-[10.5px]';

          if (item.isPrimaryCta) {
            return (
              <button
                key={item.id}
                type="button"
                disabled={disableCreateListing}
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center min-w-0 min-h-[48px] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-xl disabled:opacity-60 disabled:cursor-not-allowed ${
                  showAdminTab ? 'px-0.5' : 'px-1'
                }`}
              >
                {isDark ? (
                  <span
                    className={`-mt-5 rounded-full bg-gradient-to-br from-[#FFAE19] via-[#F97316] to-[#EA580C] border-2 border-[#FED7AA]/75 shadow-[0_0_18px_rgba(249,115,22,0.75)] flex items-center justify-center text-white transition-transform active:scale-95 ${
                      showAdminTab ? 'w-11 h-11 sm:w-12 sm:h-12' : 'w-12 h-12'
                    }`}
                  >
                    <span className="text-[26px] sm:text-[28px] font-light leading-none -mt-0.5">+</span>
                  </span>
                ) : (
                  <span
                    className={`w-10 h-8 rounded-xl flex items-center justify-center transition-transform active:scale-95 ${
                      isActive
                        ? 'bg-[#EA580C] text-white'
                        : 'bg-[#F97316] text-white group-hover:bg-[#EA580C]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                )}
                <span
                  className={`${labelSizeClass} tracking-tight whitespace-nowrap truncate max-w-full ${
                    isDark
                      ? isActive
                        ? 'mt-1 font-bold text-[#22D3EE]'
                        : 'mt-1 font-semibold text-white/95'
                      : `mt-0.5 font-semibold ${isActive ? 'text-[#EA580C]' : 'text-[#0F1E3A]'}`
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center min-w-0 min-h-[44px] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] transition-colors ${
                showAdminTab ? 'px-0.5' : 'px-1'
              }`}
            >
              <div className="relative">
                {isDark && isActive ? (
                  <span className="w-9 h-8 rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#0891B2] border border-[#67E8F9]/80 shadow-[0_0_12px_rgba(34,211,238,0.65)] flex items-center justify-center">
                    <Icon className="w-5 h-5 text-white stroke-[2.25]" />
                  </span>
                ) : (
                  <Icon
                    className={`w-5 h-5 transition-colors ${
                      isDark
                        ? 'text-white/85'
                        : isActive
                        ? 'text-[#0D9488] stroke-[2.25]'
                        : 'text-slate-500'
                    }`}
                  />
                )}
                {item.id === 'messages' && unreadMessages > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#F97316] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {unreadMessages > 9 ? '9+' : unreadMessages}
                  </span>
                )}
              </div>
              <span
                className={`${labelSizeClass} tracking-tight mt-1 whitespace-nowrap truncate max-w-full ${
                  isDark
                    ? isActive
                      ? 'font-bold text-[#22D3EE]'
                      : 'font-medium text-white/85'
                    : isActive
                    ? 'font-bold text-[#0D9488]'
                    : 'font-medium text-slate-500'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
