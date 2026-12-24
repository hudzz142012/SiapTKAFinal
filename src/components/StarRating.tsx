import React from 'react';
import { Star } from 'lucide-react';
import { DIFFICULTY_LABELS, type DifficultyLevel } from '../shared/questions';

interface StarRatingProps {
  difficulty: DifficultyLevel;
  points: number;
  showPoints?: boolean;
  compact?: boolean;
}

export const StarRating: React.FC<StarRatingProps> = ({
  difficulty,
  points,
  showPoints = true,
  compact = false,
}) => {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs text-[#475569] whitespace-nowrap shrink-0"
      title={`Tingkat kesulitan ${difficulty}/5 (${DIFFICULTY_LABELS[difficulty]}) · +${points} poin jika benar`}
    >
      <span className="inline-flex items-center gap-0.5" aria-label={`${difficulty} dari 5 bintang`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${
              star <= difficulty
                ? 'fill-amber-400 text-amber-500'
                : 'fill-slate-100 text-slate-300'
            }`}
          />
        ))}
      </span>
      <span className="font-mono font-medium text-[#0F172A] tabular-nums">{difficulty}/5</span>
      {!compact && <span>· {DIFFICULTY_LABELS[difficulty]}</span>}
      {showPoints && (
        <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
          · +{points} poin
        </span>
      )}
    </span>
  );
};
