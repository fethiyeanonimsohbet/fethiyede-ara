import React from 'react';
import { ChevronRight, User, UserPlus } from 'lucide-react';

interface SplashScreenProps {
  onGoToLogin: () => void;
  onGoToRegister: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onGoToLogin,
  onGoToRegister,
}) => {
  return (
    <div className="min-h-[100dvh] w-full bg-[#011D41] text-white relative overflow-hidden flex flex-col items-center justify-center px-6 py-10">
      {/* Top-Left Turquoise & Orange Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-[62%] max-w-[440px] h-[155px] sm:h-[195px]"
      >
        <defs>
          <linearGradient id="topOrangeGrad" x1="0%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="topTealBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022C4D" />
          </linearGradient>
          <linearGradient id="topCyanFront" x1="0%" y1="20%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#033F63" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        {/* Orange accent underlayer */}
        <path
          d="M0,130 C95,120 190,85 280,45 L0,255 Z"
          fill="url(#topOrangeGrad)"
        />
        {/* Secondary teal wave */}
        <path
          d="M0,0 L560,0 C410,90 220,165 0,152 Z"
          fill="url(#topTealBack)"
        />
        {/* Primary cyan wave */}
        <path
          d="M0,0 L390,0 C285,78 145,132 0,122 Z"
          fill="url(#topCyanFront)"
        />
      </svg>

      {/* Bottom-Right Orange & Turquoise Wave Detail */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1024 300"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-[145px] sm:h-[185px]"
      >
        <defs>
          <linearGradient id="botTealBack" x1="0%" y1="100%" x2="80%" y2="20%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="55%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#022B4B" />
          </linearGradient>
          <linearGradient id="botOrangeGrad" x1="20%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EA580C" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
          <linearGradient id="botCyanFront" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="40%" stopColor="#0891B2" />
            <stop offset="100%" stopColor="#011D41" />
          </linearGradient>
        </defs>
        {/* Left-sweeping back cyan/teal arc */}
        <path
          d="M45,300 C290,155 560,95 820,118 L820,300 Z"
          fill="url(#botTealBack)"
        />
        {/* Rising orange ribbon */}
        <path
          d="M320,300 C590,235 810,55 1024,18 L1024,300 Z"
          fill="url(#botOrangeGrad)"
        />
        {/* Foreground glowing turquoise wave */}
        <path
          d="M270,300 C550,285 785,82 1024,96 L1024,300 Z"
          fill="url(#botCyanFront)"
        />
      </svg>

      {/* Main Centered Content */}
      <div className="relative z-10 w-full max-w-[340px] flex flex-col items-center text-center">
        {/* Approved Logo Emblem */}
        <img
          src="/assets/splash/logo.webp"
          alt="Fethiyede Ara logosu"
          width={384}
          height={304}
          decoding="async"
          fetchPriority="high"
          className="w-[190px] sm:w-[216px] h-auto select-none pointer-events-none"
        />

        {/* Brand Wordmark */}
        <div className="mt-2 flex items-center justify-center gap-2">
          <span className="font-display text-[30px] sm:text-[34px] font-extrabold italic tracking-tight text-white leading-none">
            Fethiyede
          </span>
          <span className="inline-flex items-center justify-center px-3 py-0.5 rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#0891B2] -skew-x-6 shadow-sm">
            <span className="font-display text-[30px] sm:text-[34px] font-extrabold italic tracking-tight text-white leading-none skew-x-6">
              Ara
            </span>
          </span>
        </div>

        {/* Slogan */}
        <div className="mt-2.5 flex items-center justify-center gap-2.5 w-full">
          <span className="w-6 h-[2px] rounded-full bg-[#F97316] shrink-0" />
          <p className="text-[13px] sm:text-[14px] font-semibold italic text-white/95 tracking-wide whitespace-nowrap">
            İkinci El Eşya İlan Platformu
          </p>
          <span className="w-6 h-[2px] rounded-full bg-[#F97316] shrink-0" />
        </div>

        {/* Login & Register Action Buttons */}
        <div className="w-full space-y-3.5 mt-10">
          <button
            type="button"
            onClick={onGoToLogin}
            className="relative w-full min-h-[54px] rounded-full bg-gradient-to-r from-[#FF9A00] via-[#F97316] to-[#EA580C] text-white flex items-center justify-center shadow-[0_6px_18px_rgba(249,115,22,0.32)] active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span className="w-[148px] flex items-center gap-3.5">
              <User className="w-5 h-5 stroke-[2.2] shrink-0" />
              <span className="text-[17px] font-bold tracking-tight whitespace-nowrap">
                Giriş Yap
              </span>
            </span>
            <ChevronRight className="w-5 h-5 stroke-[2.5] absolute right-5" />
          </button>

          <button
            type="button"
            onClick={onGoToRegister}
            className="relative w-full min-h-[54px] rounded-full bg-[#042347]/85 hover:bg-[#072E5B]/90 border-2 border-[#22D3EE] text-white flex items-center justify-center shadow-[0_0_14px_rgba(34,211,238,0.18)] active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <span className="w-[148px] flex items-center gap-3.5">
              <UserPlus className="w-5 h-5 stroke-[2.2] shrink-0" />
              <span className="text-[17px] font-bold tracking-tight whitespace-nowrap">
                Kayıt Ol
              </span>
            </span>
            <ChevronRight className="w-5 h-5 stroke-[2.5] absolute right-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
