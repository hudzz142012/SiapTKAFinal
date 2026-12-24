import React from 'react';
import { CheckCircle2, Flame } from 'lucide-react';

interface CelebrationToastProps {
  visible: boolean;
  isCorrect: boolean;
  streakUpdated: boolean;
  currentStreak: number;
  pointsEarned?: number;
  burstKey: number;
}

const SPARKS = [
  { sx: '-72px', sy: '-46px', c: '#059669' },
  { sx: '-44px', sy: '-68px', c: '#F59E0B' },
  { sx: '-12px', sy: '-78px', c: '#0284C7' },
  { sx: '24px', sy: '-72px', c: '#10B981' },
  { sx: '58px', sy: '-54px', c: '#FBBF24' },
  { sx: '76px', sy: '-28px', c: '#38BDF8' },
  { sx: '-68px', sy: '-14px', c: '#34D399' },
  { sx: '42px', sy: '-36px', c: '#F97316' },
];

export const CelebrationBurst: React.FC<CelebrationToastProps> = ({
  visible,
  isCorrect,
  streakUpdated,
  currentStreak,
  pointsEarned = 0,
  burstKey,
}) => {
  if (!visible) return null;

  const pointTag = isCorrect && pointsEarned > 0 ? ` +${pointsEarned} poin` : '';

  return (
    <div
      key={burstKey}
      className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex flex-col items-center"
    >
      {isCorrect && (
        <div aria-hidden="true" className="relative h-0 w-0">
          {SPARKS.map((s, idx) => (
            <span
              key={idx}
              className="absolute w-2 h-2 rounded-full animate-spark"
              style={
                {
                  backgroundColor: s.c,
                  '--sx': s.sx,
                  '--sy': s.sy,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div
        className={`animate-toast-pop rounded-2xl border px-4 py-2.5 shadow-lg flex items-center gap-2.5 text-sm font-medium whitespace-nowrap ${
          isCorrect
            ? 'bg-emerald-950/95 border-emerald-700 text-white'
            : 'bg-slate-900/95 border-slate-700 text-white'
        }`}
      >
        {isCorrect ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        ) : (
          <Flame className="w-4 h-4 text-amber-400 shrink-0" />
        )}
        <span>
          {isCorrect
            ? streakUpdated
              ? `Benar!${pointTag} · Api streak ${currentStreak} hari!`
              : `Mantap!${pointTag} & skor bertambah.`
            : streakUpdated
            ? `Tetap semangat! Streak ${currentStreak} hari terjaga.`
            : 'Jawaban disimpan — cek pembahasan untuk belajar.'}
        </span>
      </div>
    </div>
  );
};
