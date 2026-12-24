import React, { useState } from 'react';

interface AnimatedFlameProps {
  streak: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onPoke?: () => void;
}

export const AnimatedFlame: React.FC<AnimatedFlameProps> = ({
  streak,
  size = 'lg',
  interactive = true,
  onPoke,
}) => {
  const [burstId, setBurstId] = useState(0);
  const [flaring, setFlaring] = useState(false);

  const level: 'dormant' | 'warm' | 'bright' | 'blazing' =
    streak <= 0 ? 'dormant' : streak < 3 ? 'warm' : streak < 7 ? 'bright' : 'blazing';

  const dimensions =
    size === 'sm' ? 'w-10 h-10' : size === 'md' ? 'w-14 h-14' : 'w-20 h-20';

  const palettes = {
    dormant: {
      halo: 'rgba(148, 163, 184, 0.16)',
      outerStart: '#94A3B8',
      outerEnd: '#64748B',
      midStart: '#CBD5E1',
      midEnd: '#94A3B8',
      core: '#F1F5F9',
      ember: '#94A3B8',
      bg: 'bg-slate-100',
    },
    warm: {
      halo: 'rgba(245, 158, 11, 0.22)',
      outerStart: '#F97316',
      outerEnd: '#EA580C',
      midStart: '#FBBF24',
      midEnd: '#F59E0B',
      core: '#FEF3C7',
      ember: '#F59E0B',
      bg: 'bg-amber-50/90',
    },
    bright: {
      halo: 'rgba(249, 115, 22, 0.28)',
      outerStart: '#EF4444',
      outerEnd: '#F97316',
      midStart: '#F59E0B',
      midEnd: '#FDE047',
      core: '#FFFBEB',
      ember: '#F97316',
      bg: 'bg-orange-50/90',
    },
    blazing: {
      halo: 'rgba(2, 132, 199, 0.26)',
      outerStart: '#0284C7',
      outerEnd: '#F97316',
      midStart: '#F59E0B',
      midEnd: '#FDE047',
      core: '#FFFFFF',
      ember: '#38BDF8',
      bg: 'bg-sky-50/90',
    },
  }[level];

  const handleClick = () => {
    if (!interactive) return;
    setBurstId((n) => n + 1);
    setFlaring(true);
    window.setTimeout(() => setFlaring(false), 550);
    onPoke?.();
  };

  const uid = `flame-${size}-${level}`;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!interactive}
      title={
        streak <= 0
          ? 'Ketuk untuk percikkan semangat! Simpan 1 soal untuk menyalakan api.'
          : `Api streak ${streak} hari menyala! Ketuk untuk meniup bara.`
      }
      aria-label={`Api streak belajar ${streak} hari`}
      className={`relative ${dimensions} rounded-2xl ${palettes.bg} flex items-center justify-center shrink-0 select-none transition-transform duration-150 ${
        interactive ? 'cursor-pointer active:scale-95 hover:scale-105' : 'cursor-default'
      }`}
    >
      {/* Warm ambient glow */}
      <span
        aria-hidden="true"
        className="absolute inset-1 rounded-full blur-md transition-opacity duration-300"
        style={{
          background: palettes.halo,
          opacity: flaring ? 1 : level === 'dormant' ? 0.5 : 0.85,
        }}
      />

      {/* Interactive click spark burst */}
      {burstId > 0 && (
        <span key={burstId} aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {[
            { sx: '-24px', sy: '-36px', c: '#F59E0B' },
            { sx: '28px', sy: '-42px', c: '#F97316' },
            { sx: '8px', sy: '-48px', c: '#FDE047' },
            { sx: '-14px', sy: '-44px', c: '#FB923C' },
            { sx: '22px', sy: '-24px', c: palettes.ember },
          ].map((sp, i) => (
            <span
              key={i}
              className="absolute w-1.5 h-1.5 rounded-full animate-spark"
              style={
                {
                  backgroundColor: sp.c,
                  '--sx': sp.sx,
                  '--sy': sp.sy,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}

      {/* Living wind-blown multi-layer SVG flame */}
      <svg
        viewBox="0 0 80 88"
        className={`relative w-[82%] h-[82%] overflow-visible ${flaring ? 'animate-flame-flare' : ''}`}
      >
        <defs>
          <linearGradient id={`${uid}-outer`} x1="50%" y1="100%" x2="55%" y2="0%">
            <stop offset="0%" stopColor={palettes.outerEnd} />
            <stop offset="100%" stopColor={palettes.outerStart} />
          </linearGradient>
          <linearGradient id={`${uid}-mid`} x1="50%" y1="100%" x2="50%" y2="0%">
            <stop offset="0%" stopColor={palettes.midEnd} />
            <stop offset="100%" stopColor={palettes.midStart} />
          </linearGradient>
        </defs>

        {/* Subtle breeze embers drifting to the right */}
        {level !== 'dormant' && (
          <g aria-hidden="true">
            <circle
              cx="46"
              cy="34"
              r="2.4"
              fill={palettes.ember}
              className="animate-ember"
              style={
                {
                  '--ember-dx': '18px',
                  '--ember-dy': '-28px',
                  '--ember-dur': '2.1s',
                  '--ember-delay': '0s',
                } as React.CSSProperties
              }
            />
            <circle
              cx="38"
              cy="40"
              r="1.9"
              fill="#FDE047"
              className="animate-ember"
              style={
                {
                  '--ember-dx': '22px',
                  '--ember-dy': '-34px',
                  '--ember-dur': '2.6s',
                  '--ember-delay': '0.7s',
                } as React.CSSProperties
              }
            />
            <circle
              cx="50"
              cy="46"
              r="1.6"
              fill={palettes.outerStart}
              className="animate-ember"
              style={
                {
                  '--ember-dx': '15px',
                  '--ember-dy': '-24px',
                  '--ember-dur': '1.9s',
                  '--ember-delay': '1.3s',
                } as React.CSSProperties
              }
            />
          </g>
        )}

        {/* Base ember bed */}
        <ellipse cx="40" cy="75" rx="19" ry="4.5" fill={palettes.halo} />

        {/* Outer wind-swaying flame body */}
        <g className={level === 'dormant' ? '' : 'animate-flame-outer'}>
          <path
            d={
              level === 'dormant'
                ? 'M40 30C47 41 58 49 58 61C58 71 50 77 40 77C30 77 22 71 22 61C22 49 33 41 40 30Z'
                : 'M44 10C45 22 61 32 62 50C63 65 53 77 40 77C25 77 16 66 17 51C18 39 27 32 28 24C32 30 33 34 33 34C34 23 39 15 44 10Z'
            }
            fill={`url(#${uid}-outer)`}
          />
        </g>

        {/* Middle flickering flame */}
        <g className={level === 'dormant' ? '' : 'animate-flame-inner'}>
          <path
            d={
              level === 'dormant'
                ? 'M40 44C44 50 50 55 50 62C50 69 46 73 40 73C34 73 30 69 30 62C30 55 36 50 40 44Z'
                : 'M43 29C45 38 54 44 54 57C54 67 48 74 40 74C31 74 26 67 27 57C28 48 34 44 35 37C38 41 39 44 39 44C40 37 41 33 43 29Z'
            }
            fill={`url(#${uid}-mid)`}
          />
        </g>

        {/* Inner white-hot dancing core */}
        <ellipse
          cx="40"
          cy={level === 'dormant' ? 65 : 64}
          rx={level === 'dormant' ? 5 : 6.5}
          ry={level === 'dormant' ? 6 : 8.5}
          fill={palettes.core}
          opacity={level === 'dormant' ? 0.75 : 0.95}
        />
      </svg>
    </button>
  );
};
