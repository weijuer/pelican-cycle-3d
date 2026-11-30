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

export const TitleEmblemSvg: React.FC<{ className?: string }> = ({ className = 'w-full max-w-[480px] h-auto' }) => (
  <svg
    viewBox="0 0 540 142"
    className={className}
    role="img"
    aria-label="鹈鹕单车 PeliCycle"
  >
    <defs>
      <linearGradient id="titleCreamPeach" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fffdf6" />
        <stop offset="58%" stopColor="#ffe4bf" />
        <stop offset="100%" stopColor="#ff9f70" />
      </linearGradient>
      <linearGradient id="waveAccent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#0f95b5" />
        <stop offset="50%" stopColor="#35cdd6" />
        <stop offset="100%" stopColor="#0f95b5" />
      </linearGradient>
    </defs>

    {/* Subtle coastal wave underline */}
    <path
      d="M74 120 Q170 107 270 118 T466 116"
      fill="none"
      stroke="url(#waveAccent)"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path
      d="M116 130 Q196 121 275 128 T424 126"
      fill="none"
      stroke="#fff9ed"
      strokeWidth="3.5"
      strokeLinecap="round"
      opacity="0.9"
    />

    {/* Pelican-on-wheel crest emblem on left */}
    <g transform="translate(52, 18)">
      <circle cx="34" cy="56" r="22" fill="#fff9ef" stroke="#25384a" strokeWidth="4" />
      <circle cx="34" cy="56" r="14" fill="none" stroke="#7c9be3" strokeWidth="3.5" />
      <line x1="34" y1="38" x2="34" y2="74" stroke="#7c9be3" strokeWidth="2.2" />
      <line x1="16" y1="56" x2="52" y2="56" stroke="#7c9be3" strokeWidth="2.2" />
      <path
        d="M16 46 C18 22, 30 12, 42 14 C48 15, 51 22, 46 29 C40 36, 36 42, 34 50 Z"
        fill="#ffffff"
        stroke="#25384a"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M44 17 L68 23 C63 32, 50 34, 41 28 Z"
        fill="#f7962e"
        stroke="#25384a"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="38" cy="21" r="2.6" fill="#25384a" />
    </g>

    {/* Main Chinese Title */}
    <text
      x="144"
      y="70"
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
      x="146"
      y="103"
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
