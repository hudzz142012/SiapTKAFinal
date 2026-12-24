import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

interface ScoreRingProps {
  correct: number;
  answered: number;
  size?: number;
  strokeWidth?: number;
  showLegend?: boolean;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({
  correct,
  answered,
  size = 152,
  strokeWidth = 14,
  showLegend = true,
}) => {
  const [hoveredSegment, setHoveredSegment] = useState<'correct' | 'wrong' | null>(null);

  const wrong = Math.max(0, answered - correct);
  const percent = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const correctRatio = answered > 0 ? correct / answered : 0;
  const wrongRatio = answered > 0 ? wrong / answered : 0;

  const correctLength = circumference * correctRatio;
  const wrongLength = circumference * wrongRatio;
  const center = size / 2;

  const centerNumber =
    hoveredSegment === 'correct'
      ? String(correct)
      : hoveredSegment === 'wrong'
      ? String(wrong)
      : `${percent}%`;

  const centerCaption =
    hoveredSegment === 'correct'
      ? 'benar'
      : hoveredSegment === 'wrong'
      ? 'salah'
      : answered > 0
      ? `${answered} soal`
      : 'Belum ada';

  const tierText =
    answered === 0
      ? 'Mulai 1 soal untuk melihat skor'
      : percent >= 85
      ? 'Mantap! Siap hadapi TKA'
      : percent >= 65
      ? 'Bagus! Pertahankan momentum'
      : 'Terus latih bagian terlemah';

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5 w-full">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
          role="img"
          aria-label={`Skor akurasi ${percent} persen, ${correct} benar dan ${wrong} salah`}
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
          />
          {wrong > 0 && (
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#DC2626"
              strokeWidth={hoveredSegment === 'wrong' ? strokeWidth + 3 : strokeWidth}
              strokeDasharray={`${wrongLength} ${circumference}`}
              strokeDashoffset={-correctLength}
              strokeLinecap="butt"
              opacity={hoveredSegment === 'correct' ? 0.35 : 1}
              className="transition-all duration-300 ease-out cursor-pointer"
              onMouseEnter={() => setHoveredSegment('wrong')}
              onMouseLeave={() => setHoveredSegment(null)}
            />
          )}
          {correct > 0 && (
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#059669"
              strokeWidth={hoveredSegment === 'correct' ? strokeWidth + 3 : strokeWidth}
              strokeDasharray={`${correctLength} ${circumference}`}
              strokeDashoffset={0}
              strokeLinecap="butt"
              opacity={hoveredSegment === 'wrong' ? 0.35 : 1}
              className="transition-all duration-300 ease-out cursor-pointer"
              onMouseEnter={() => setHoveredSegment('correct')}
              onMouseLeave={() => setHoveredSegment(null)}
            />
          )}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`font-mono text-3xl font-semibold tabular-nums leading-none transition-colors ${
              hoveredSegment === 'correct'
                ? 'text-[#059669]'
                : hoveredSegment === 'wrong'
                ? 'text-[#DC2626]'
                : 'text-[#0F172A]'
            }`}
          >
            {centerNumber}
          </span>
          <span className="mt-1 text-xs text-[#475569]">{centerCaption}</span>
        </div>
      </div>

      {showLegend && (
        <div className="flex flex-col gap-2.5 w-full sm:flex-1 min-w-[150px]">
          <button
            type="button"
            onMouseEnter={() => setHoveredSegment('correct')}
            onMouseLeave={() => setHoveredSegment(null)}
            onClick={() => setHoveredSegment((s) => (s === 'correct' ? null : 'correct'))}
            className={`flex items-center justify-between gap-4 px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
              hoveredSegment === 'correct'
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-2 text-sm text-[#0F172A]">
              <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
              Benar
            </span>
            <span className="font-mono text-sm font-semibold text-[#059669] tabular-nums">
              {correct}
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => setHoveredSegment('wrong')}
            onMouseLeave={() => setHoveredSegment(null)}
            onClick={() => setHoveredSegment((s) => (s === 'wrong' ? null : 'wrong'))}
            className={`flex items-center justify-between gap-4 px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
              hoveredSegment === 'wrong'
                ? 'border-red-300 bg-red-50/70'
                : 'border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-2 text-sm text-[#0F172A]">
              <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
              Salah
            </span>
            <span className="font-mono text-sm font-semibold text-[#DC2626] tabular-nums">
              {wrong}
            </span>
          </button>

          <p className="text-xs text-[#475569] px-1 pt-0.5">{tierText}</p>
        </div>
      )}
    </div>
  );
};
