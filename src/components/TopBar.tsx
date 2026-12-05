import React from 'react';
import { ArrowLeft, Bell, Search } from 'lucide-react';

interface TopBarProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  onSearchClick?: () => void;
  onNotificationsClick?: () => void;
  unreadNotifications?: number;
  rightAction?: React.ReactNode;
  isBrandHeader?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  showBack = false,
  onBack,
  onSearchClick,
  onNotificationsClick,
  unreadNotifications = 0,
  rightAction,
  isBrandHeader = false,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-5xl mx-auto h-full px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {showBack && onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Geri dön"
              className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#0F1E3A] hover:bg-slate-100 active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h1
            className={
              isBrandHeader
                ? 'font-display text-lg font-extrabold tracking-tight text-[#0F1E3A] whitespace-nowrap truncate'
                : 'font-display text-base font-bold text-[#0F1E3A] whitespace-nowrap truncate'
            }
          >
            {isBrandHeader ? (
              <>
                Fethiyede <span className="text-[#0D9488]">Ara</span>
              </>
            ) : (
              title
            )}
          </h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onSearchClick && (
            <button
              type="button"
              onClick={onSearchClick}
              aria-label="İlanlarda ara"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#0F1E3A] hover:bg-slate-100 active:scale-95 transition-all"
            >
              <Search className="w-5 h-5" />
            </button>
          )}
          {onNotificationsClick && (
            <button
              type="button"
              onClick={onNotificationsClick}
              aria-label="Bildirimler"
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#0F1E3A] hover:bg-slate-100 active:scale-95 transition-all"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
          )}
          {rightAction}
        </div>
      </div>
    </header>
  );
};
