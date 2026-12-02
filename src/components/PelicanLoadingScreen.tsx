import React from 'react';
import { PelicanCrestBadgeSvg, PelicanSvgIcon } from './HudIcons';

interface PelicanLoadingScreenProps {
  visible: boolean;
  fading: boolean;
  progress: number;
  stageLabel: string;
}

export const PelicanLoadingScreen: React.FC<PelicanLoadingScreenProps> = ({
  visible,
  fading,
  progress,
  stageLabel,
}) => {
  if (!visible) return null;

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      data-testid="pelican-loading-screen"
      role="status"
      aria-live="polite"
      aria-busy={!fading}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#5fd0ea] via-[#9beaf4] to-[#e9f8ee] transition-opacity duration-350 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle drifting coastal clouds */}
      <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-around opacity-75">
        <div className="h-7 w-28 rounded-full bg-white/70" />
        <div className="mt-6 h-5 w-20 rounded-full bg-white/60" />
        <div className="h-8 w-32 rounded-full bg-white/75" />
      </div>

      {/* Center Emblem Stage */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="relative flex items-center justify-center">
          {/* Soft rotating sunburst ring behind the pelican medallion */}
          <svg
            viewBox="0 0 180 180"
            className="animate-pelican-halo h-44 w-44 sm:h-48 sm:w-48 opacity-85"
            aria-hidden="true"
          >
            <circle
              cx="90"
              cy="90"
              r="76"
              fill="none"
              stroke="#fff8db"
              strokeWidth="4"
              strokeDasharray="10 10"
              strokeLinecap="round"
            />
            <circle cx="90" cy="90" r="64" fill="#fff7d6" opacity="0.45" />
          </svg>

          {/* Animated breeze streaks beside the pelican */}
          <div className="pointer-events-none absolute -left-8 top-1/2 -translate-y-1/2 flex flex-col gap-2">
            <span className="animate-pelican-breeze block h-1 w-9 rounded-full bg-white/90" />
            <span
              className="animate-pelican-breeze block h-1 w-6 rounded-full bg-[#fff5cf]"
              style={{ animationDelay: '0.45s' }}
            />
          </div>

          {/* Core Pelican Coastal Crest Icon */}
          <div className="animate-pelican-bob absolute inset-0 flex items-center justify-center drop-shadow-[0_10px_14px_rgba(24,56,74,0.22)]">
            <PelicanCrestBadgeSvg
              idPrefix="loading"
              className="h-32 w-32 sm:h-36 sm:w-36"
            />
          </div>
        </div>

        {/* Game Lockup */}
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-black tracking-wider text-[#fffdf6] pelicycle-outline">
          鹈鹕单车
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm font-bold tracking-[0.22em] text-[#17556b]">
          PELICYCLE · COASTAL RACE
        </p>

        {/* Coastal Progress Bar with Riding Mini-Pelican Marker */}
        <div className="mt-7 w-[270px] sm:w-[320px]">
          <div className="relative h-5 w-full rounded-full border-[3px] border-[#25384a] bg-[#fffaf0] p-0.5 shadow-[0_3px_0_#25384a]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#23bdd4] via-[#4fd7c9] to-[#f46b55] transition-[width] duration-200 ease-out"
              style={{ width: `${Math.max(8, clamped)}%` }}
            />
            <div
              className="pointer-events-none absolute -top-4 transition-[left] duration-200 ease-out"
              style={{ left: `calc(${Math.max(6, Math.min(94, clamped))}% - 14px)` }}
            >
              <PelicanSvgIcon className="h-7 w-7 drop-shadow-[0_2px_2px_rgba(24,42,58,0.28)]" />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs sm:text-sm font-bold text-[#19455a]">
            <span className="truncate pr-2">{stageLabel}</span>
            <span className="font-hud-num shrink-0 text-[#0d6b86]">{clamped}%</span>
          </div>
        </div>
      </div>

      {/* Layered Turquoise Coastal Waves at Bottom */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-32 overflow-hidden">
        <svg
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
          className="animate-pelican-wave absolute bottom-0 left-0 h-24 w-[112%]"
          aria-hidden="true"
        >
          <path
            d="M0,48 C180,10 360,86 540,48 C720,10 900,86 1080,48 C1140,36 1180,40 1200,48 L1200,120 L0,120 Z"
            fill="#2cc2d6"
            opacity="0.55"
          />
          <path
            d="M0,70 C200,38 400,102 600,70 C800,38 1000,102 1200,70 L1200,120 L0,120 Z"
            fill="#1496b2"
            opacity="0.82"
          />
        </svg>
      </div>
    </div>
  );
};
