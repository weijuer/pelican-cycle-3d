import React from 'react';

export const FishSvgIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 24" className={className} aria-hidden="true">
    <path
      d="M7 12C9 6.5 16.5 4 23 6.5C25.5 7.5 27.5 9.5 29 12C27.5 14.5 25.5 16.5 23 17.5C16.5 20 9 17.5 7 12Z"
      fill="#eaf7ff"
      stroke="#25384a"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 12L2.5 6.5L4 12L2.5 17.5L8.5 12Z"
      fill="#8fd8ee"
      stroke="#25384a"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M16 5.8C17.5 3 20.5 2.5 22 4.8" fill="#8fd8ee" stroke="#25384a" strokeWidth="2" strokeLinecap="round" />
    <circle cx="23.2" cy="10.8" r="1.7" fill="#25384a" />
    <path d="M14 9.5C16 11 16 13 14 14.5" fill="none" stroke="#62b6d6" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const PelicanSvgIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M6 24C6 16.5 8 10 12.5 7.5C15.5 5.8 18.5 7.2 19 10.2C19.3 12 18 14 16.2 15.2L14.5 24Z"
      fill="#ffffff"
      stroke="#25384a"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M17.5 9.2L26 11.2C24.5 14.4 20.5 15.6 16.8 14.2Z"
      fill="#f89631"
      stroke="#25384a"
      strokeWidth="2.1"
      strokeLinejoin="round"
    />
    <circle cx="14.2" cy="10.2" r="1.45" fill="#25384a" />
  </svg>
);

export const PelicanCrestBadgeSvg: React.FC<{
  className?: string;
  idPrefix?: string;
  width?: number | string;
  height?: number | string;
}> = ({ className, idPrefix = 'crest', width, height }) => (
  <svg
    viewBox="0 0 104 104"
    width={width}
    height={height}
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`${idPrefix}-emblemSky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#6be1f5" />
        <stop offset="55%" stopColor="#fff2c2" />
        <stop offset="100%" stopColor="#ffb76b" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-emblemSea`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#26c4db" />
        <stop offset="100%" stopColor="#0e7d9b" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-pelicanBeakGrad`} x1="0" y1="0" x2="1" y2="0.8">
        <stop offset="0%" stopColor="#ffcf54" />
        <stop offset="55%" stopColor="#ff9a2e" />
        <stop offset="100%" stopColor="#f06824" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-pelicanBodyGrad`} x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="72%" stopColor="#f4f9fd" />
        <stop offset="100%" stopColor="#d7ebf7" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-scarfGrad`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#ff8a6b" />
        <stop offset="100%" stopColor="#eb4d3d" />
      </linearGradient>
      <clipPath id={`${idPrefix}-emblemBadgeClip`}>
        <circle cx="48" cy="52" r="41" />
      </clipPath>
    </defs>

    {/* Outer cream medallion ring with crisp navy outline */}
    <circle cx="48" cy="52" r="45.5" fill="#fffaf0" stroke="#25384a" strokeWidth="4.2" />

    {/* Clipped coastal sky, golden sun, turquoise waves & wheel inside medallion */}
    <g clipPath={`url(#${idPrefix}-emblemBadgeClip)`}>
      <circle cx="48" cy="52" r="41" fill={`url(#${idPrefix}-emblemSky)`} />
      <circle cx="67" cy="30" r="14" fill="#fff5b8" opacity="0.92" />
      <circle cx="67" cy="30" r="9.5" fill="#ffcf52" />
      <path d="M4 66 Q24 58 46 65 T94 61 L94 96 L4 96 Z" fill={`url(#${idPrefix}-emblemSea)`} />
      <path
        d="M6 68 Q26 60 48 67 T92 63"
        fill="none"
        stroke="#e8fcff"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <g transform="translate(48, 74)">
        <circle cx="0" cy="0" r="23" fill="#fffaf0" stroke="#25384a" strokeWidth="3.6" />
        <circle cx="0" cy="0" r="17.5" fill="none" stroke="#3aa7d6" strokeWidth="2.8" />
        <g stroke="#69b8de" strokeWidth="1.6" strokeLinecap="round">
          <line x1="0" y1="-16" x2="0" y2="16" />
          <line x1="-16" y1="0" x2="16" y2="0" />
          <line x1="-11.3" y1="-11.3" x2="11.3" y2="11.3" />
          <line x1="-11.3" y1="11.3" x2="11.3" y2="-11.3" />
        </g>
        <circle cx="0" cy="0" r="5" fill="#ffb63d" stroke="#25384a" strokeWidth="2.2" />
        <circle cx="-1.2" cy="-1.2" r="1.4" fill="#fff8d6" />
      </g>
      <path d="M10 38 H24" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
      <path d="M13 46 H22" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </g>

    <circle cx="48" cy="52" r="41" fill="none" stroke="#25384a" strokeWidth="3" />

    {/* Fluttering coral coastal scarf */}
    <path
      d="M36 48 C25 46, 15 48, 7 42 C11 52, 20 56, 33 55 Z"
      fill={`url(#${idPrefix}-scarfGrad)`}
      stroke="#25384a"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <path
      d="M27 52 C19 54, 13 58, 9 62 C17 62, 24 59, 32 56 Z"
      fill="#f46b55"
      stroke="#25384a"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />

    {/* Hero Pelican silhouette */}
    <path
      d="M27 65 C24 54, 27 42, 34 32 C37 28, 34 22, 31 20 C36 19, 41 21, 43 24 C45 19, 49 17, 54 18 C61 19, 65 25, 64 32 C63 40, 56 46, 56 54 C56 60, 58 64, 55 68 C47 72, 34 71, 27 65 Z"
      fill={`url(#${idPrefix}-pelicanBodyGrad)`}
      stroke="#25384a"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    <path
      d="M31 58 C35 51, 44 50, 49 55 C45 61, 36 63, 31 58 Z"
      fill="#e1f1fb"
      stroke="#25384a"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <path
      d="M34 49 Q45 53 56 48 Q56 54 45 56 Q34 55 34 49 Z"
      fill="#f46b55"
      stroke="#25384a"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />

    {/* Signature golden pelican beak */}
    <path
      d="M61 25 L94 31 C96 31.5, 96 34.5, 93 36 C86 43, 71 45, 59 38 Z"
      fill={`url(#${idPrefix}-pelicanBeakGrad)`}
      stroke="#25384a"
      strokeWidth="3.1"
      strokeLinejoin="round"
    />
    <path d="M62 29 Q78 32 92 33" fill="none" stroke="#25384a" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M66 27.2 L84 30.2" fill="none" stroke="#fff3bf" strokeWidth="1.9" strokeLinecap="round" opacity="0.9" />

    {/* Expressive aviator eye + rosy cheek */}
    <circle cx="54.5" cy="27.5" r="3.6" fill="#25384a" />
    <circle cx="55.6" cy="26.4" r="1.35" fill="#ffffff" />
    <ellipse cx="49" cy="33.5" rx="3.4" ry="2" fill="#ff9885" opacity="0.65" />

    {/* Nautical sparkle */}
    <path
      d="M15 16 L17 10 L19 16 L25 18 L19 20 L17 26 L15 20 L9 18 Z"
      fill="#fff7d1"
      stroke="#25384a"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const TitleEmblemSvg: React.FC<{ className?: string }> = ({ className = 'w-full max-w-[480px] h-auto' }) => (
  <svg
    viewBox="0 0 540 144"
    className={className}
    role="img"
    aria-label="鹈鹕单车 PeliCycle"
  >
    <defs>
      <linearGradient id="titleCreamPeach" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fffdf6" />
        <stop offset="56%" stopColor="#ffe5c2" />
        <stop offset="100%" stopColor="#ff9b6a" />
      </linearGradient>
      <linearGradient id="waveAccent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#0f95b5" />
        <stop offset="50%" stopColor="#35cdd6" />
        <stop offset="100%" stopColor="#0f95b5" />
      </linearGradient>
    </defs>

    {/* Subtle coastal wave underline */}
    <path
      d="M84 124 Q182 111 282 121 T476 119"
      fill="none"
      stroke="url(#waveAccent)"
      strokeWidth="6.5"
      strokeLinecap="round"
    />
    <path
      d="M126 133 Q208 124 286 131 T434 129"
      fill="none"
      stroke="#fff9ed"
      strokeWidth="3.2"
      strokeLinecap="round"
      opacity="0.9"
    />

    {/* Refined Sunlit Coastal Pelican-Rider Crest Emblem */}
    <g transform="translate(36, 12)">
      <PelicanCrestBadgeSvg width={104} height={104} idPrefix="title" />
    </g>

    {/* Main Chinese Title */}
    <text
      x="148"
      y="72"
      fill="url(#titleCreamPeach)"
      stroke="#25384a"
      strokeWidth="9"
      strokeLinejoin="round"
      paintOrder="stroke fill"
      fontSize="54"
      fontWeight="900"
      letterSpacing="4"
      style={{ fontFamily: '"Noto Sans SC", "Fredoka", sans-serif' }}
    >
      鹈鹕单车
    </text>

    {/* Crisp English coastal lockup subtitle — fits cleanly inside 540px viewBox */}
    <text
      x="150"
      y="105"
      fill="#ffffff"
      stroke="#25384a"
      strokeWidth="5"
      strokeLinejoin="round"
      paintOrder="stroke fill"
      fontSize="19"
      fontWeight="700"
      letterSpacing="2.4"
      style={{ fontFamily: '"Fredoka", sans-serif' }}
    >
      PELICYCLE · COASTAL RACE
    </text>
  </svg>
);
