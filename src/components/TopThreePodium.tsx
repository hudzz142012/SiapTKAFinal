import React, { useRef } from 'react';
import { ArrowRight, Crown, Lock, MapPin, Medal, Trophy } from 'lucide-react';
import { getRankTier } from '../shared/questions';
import type { LeaderboardEntryData } from '../lib/studyUtils';

export type RankingScope = 'nasional' | 'kota';

interface TopThreePodiumProps {
  entries: LeaderboardEntryData[];
  cityEntries?: LeaderboardEntryData[];
  scope?: RankingScope;
  onChangeScope?: (scope: RankingScope) => void;
  userCity?: string;
  cityLocked?: boolean;
  onRequestGpsCity?: () => void;
  currentUid: string | null;
  title?: string;
  subtitle?: string;
  onViewAll?: () => void;
  onClaimSpot?: () => void;
  compact?: boolean;
}

const AVATAR_PALETTES = [
  'bg-sky-500 text-white',
  'bg-emerald-500 text-white',
  'bg-teal-600 text-white',
  'bg-orange-500 text-white',
  'bg-amber-500 text-white',
  'bg-blue-600 text-white',
];

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

interface PodiumSlotConfig {
  rank: 1 | 2 | 3;
  index: number;
  orderClass: string;
  blockHeight: string;
  ringClass: string;
  blockGradient: string;
  badgeColor: string;
  tierTextClass: string;
  avatarSize: string;
  numberSize: string;
}

const PODIUM_SLOTS: PodiumSlotConfig[] = [
  {
    rank: 2,
    index: 1,
    orderClass: 'order-1',
    blockHeight: 'h-[110px] sm:h-[126px]',
    ringClass: 'ring-4 ring-slate-300 shadow-sm',
    blockGradient: 'bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400',
    badgeColor: 'bg-slate-600 text-white',
    tierTextClass: 'text-slate-700',
    avatarSize: 'w-14 h-14 sm:w-[68px] sm:h-[68px] text-base sm:text-lg',
    numberSize: 'text-4xl sm:text-5xl',
  },
  {
    rank: 1,
    index: 0,
    orderClass: 'order-2',
    blockHeight: 'h-[144px] sm:h-[164px]',
    ringClass: 'ring-4 ring-amber-400 shadow-md shadow-amber-200/70',
    blockGradient: 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500',
    badgeColor: 'bg-amber-600 text-white',
    tierTextClass: 'text-amber-800',
    avatarSize: 'w-16 h-16 sm:w-20 sm:h-20 text-lg sm:text-xl',
    numberSize: 'text-5xl sm:text-6xl',
  },
  {
    rank: 3,
    index: 2,
    orderClass: 'order-3',
    blockHeight: 'h-[94px] sm:h-[108px]',
    ringClass: 'ring-4 ring-orange-300 shadow-sm',
    blockGradient: 'bg-gradient-to-b from-orange-200 via-orange-300 to-orange-500',
    badgeColor: 'bg-orange-700 text-white',
    tierTextClass: 'text-orange-900',
    avatarSize: 'w-14 h-14 sm:w-[68px] sm:h-[68px] text-base sm:text-lg',
    numberSize: 'text-4xl sm:text-5xl',
  },
];

interface StageProps {
  list: LeaderboardEntryData[];
  currentUid: string | null;
  compact: boolean;
  emptyMessage: string;
  onClaimSpot?: () => void;
}

const PodiumStage: React.FC<StageProps> = ({
  list,
  currentUid,
  compact,
  emptyMessage,
  onClaimSpot,
}) => (
  <div className="space-y-4">
    <div className="grid grid-cols-3 gap-2.5 sm:gap-4 items-end pt-3">
      {PODIUM_SLOTS.map((slot) => {
        const entry = list[slot.index];
        const isMe = entry && entry.uid === currentUid;
        const tier = entry ? getRankTier(entry.totalPoints) : null;
        const blockHeight = compact
          ? slot.rank === 1
            ? 'h-[126px] sm:h-[142px]'
            : slot.rank === 2
            ? 'h-[98px] sm:h-[112px]'
            : 'h-[82px] sm:h-[94px]'
          : slot.blockHeight;

        return (
          <div
            key={slot.rank}
            className={`${slot.orderClass} flex flex-col items-center min-w-0`}
          >
            <div className="relative flex flex-col items-center mb-2">
              {slot.rank === 1 && (
                <Crown
                  className="w-6 h-6 sm:w-7 sm:h-7 text-amber-500 fill-amber-300 mb-0.5 drop-shadow-xs animate-crown-float"
                  aria-hidden="true"
                />
              )}

              {entry ? (
                <div className="relative">
                  <div
                    className={`${slot.avatarSize} ${getAvatarColor(
                      entry.uid || entry.displayName
                    )} ${slot.ringClass} rounded-full flex items-center justify-center font-bold tracking-tight select-none`}
                  >
                    {getInitials(entry.displayName)}
                  </div>
                  <span
                    className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-xs ${slot.badgeColor}`}
                    aria-label={`Peringkat ${slot.rank}`}
                  >
                    <Medal className="w-3.5 h-3.5" />
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onClaimSpot}
                  className={`${slot.avatarSize} rounded-full border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-slate-400 hover:text-[#0284C7] flex items-center justify-center font-semibold transition-colors cursor-pointer`}
                  aria-label={`Ambil posisi peringkat ${slot.rank}`}
                >
                  #{slot.rank}
                </button>
              )}
            </div>

            <div className="w-full text-center px-0.5 mb-2 min-w-0">
              {entry ? (
                <>
                  <p className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                    {entry.displayName}
                  </p>
                  <p
                    className={`font-mono text-xs sm:text-[13px] font-semibold tabular-nums mt-0.5 ${
                      slot.rank === 1
                        ? 'text-amber-700'
                        : slot.rank === 2
                        ? 'text-slate-600'
                        : 'text-orange-700'
                    }`}
                  >
                    {entry.totalPoints.toLocaleString('id-ID')} poin
                    {isMe ? ' · Kamu' : ''}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-medium text-[#64748B] truncate">Kosong</p>
                  <p className="text-[11px] text-[#94A3B8] truncate">Belum terisi</p>
                </>
              )}
            </div>

            <div
              className={`w-full ${blockHeight} ${slot.blockGradient} rounded-t-2xl px-2 pt-3 pb-2 flex flex-col items-center justify-between shadow-inner`}
            >
              <span
                className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/85 truncate max-w-full ${slot.tierTextClass}`}
              >
                {tier ? tier.name.split(' ')[0] : `Posisi ${slot.rank}`}
              </span>
              <span
                className={`font-mono font-bold text-white leading-none drop-shadow-xs tabular-nums ${slot.numberSize}`}
              >
                {slot.rank}
              </span>
            </div>
          </div>
        );
      })}
    </div>

    {list.length === 0 && (
      <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] border-t border-slate-100">
        <span>{emptyMessage}</span>
        {onClaimSpot && (
          <button
            type="button"
            onClick={onClaimSpot}
            className="font-semibold text-[#0284C7] hover:text-[#0369A1] cursor-pointer whitespace-nowrap"
          >
            Ambil Posisi #1
          </button>
        )}
      </div>
    )}
  </div>
);

export const TopThreePodium: React.FC<TopThreePodiumProps> = ({
  entries,
  cityEntries = [],
  scope = 'nasional',
  onChangeScope,
  userCity = '',
  cityLocked = false,
  onRequestGpsCity,
  currentUid,
  title = 'Top 3 Ambis TKA',
  subtitle = 'Hall of Fame · Poin Tertinggi',
  onViewAll,
  onClaimSpot,
  compact = false,
}) => {
  const touchStartX = useRef<number | null>(null);
  const hasScopeSlider = Boolean(onChangeScope);
  const isCityView = hasScopeSlider && scope === 'kota';

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasScopeSlider) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasScopeSlider || touchStartX.current === null || !onChangeScope) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -45 && scope === 'nasional') {
      onChangeScope('kota');
    } else if (dx > 45 && scope === 'kota') {
      onChangeScope('nasional');
    }
  };

  const cityLabel = userCity.trim() ? `Kota ${userCity.trim()}` : 'Kotamu';

  return (
    <section
      className="bg-white border border-amber-200/75 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_2px_16px_rgba(217,119,6,0.06)]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-100 to-amber-200/80 border border-amber-300/60 text-amber-700 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-700 tracking-wide truncate">
              {isCityView ? `Hall of Fame · ${cityLabel}` : subtitle}
            </p>
            <h2 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight truncate">
              {isCityView && userCity.trim() ? `Top 3 ${cityLabel}` : title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 ml-auto">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Lihat Semua
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Sliding Segmented Toggle: Nasional <-> Kota */}
      {hasScopeSlider && onChangeScope && (
        <div className="flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Cakupan peringkat"
            className="relative grid grid-cols-2 p-1 rounded-xl bg-amber-100/70 w-full max-w-[260px]"
          >
            <span
              aria-hidden="true"
              className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isCityView ? 'translate-x-[calc(100%+4px)]' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              role="tab"
              aria-selected={!isCityView}
              onClick={() => onChangeScope('nasional')}
              className={`relative z-10 h-8 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                !isCityView ? 'text-[#0F172A]' : 'text-amber-900/70 hover:text-[#0F172A]'
              }`}
            >
              Nasional
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isCityView}
              onClick={() => onChangeScope('kota')}
              className={`relative z-10 h-8 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap truncate px-2 ${
                isCityView ? 'text-[#0284C7]' : 'text-amber-900/70 hover:text-[#0F172A]'
              }`}
            >
              {userCity.trim() ? userCity.trim() : 'Kota'}
            </button>
          </div>
          <span className="hidden sm:inline text-[11px] text-[#64748B] whitespace-nowrap">
            Geser atau klik untuk pindah
          </span>
        </div>
      )}

      {/* Horizontal Slide Track */}
      {hasScopeSlider ? (
        <div className="overflow-hidden -mx-1 px-1">
          <div
            className={`flex w-[200%] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isCityView ? '-translate-x-1/2' : 'translate-x-0'
            }`}
          >
            {/* Slide 1: Nasional */}
            <div className="w-1/2 shrink-0 pr-1">
              <PodiumStage
                list={entries}
                currentUid={currentUid}
                compact={compact}
                emptyMessage="Belum ada skor masuk. Selesaikan soal pertama untuk naik ke podium #1!"
                onClaimSpot={onClaimSpot}
              />
            </div>

            {/* Slide 2: Kota */}
            <div className="w-1/2 shrink-0 pl-1">
              {userCity.trim() ? (
                <PodiumStage
                  list={cityEntries}
                  currentUid={currentUid}
                  compact={compact}
                  emptyMessage={`Belum ada peserta dari ${userCity.trim()}. Jadilah juara #1 di kotamu!`}
                  onClaimSpot={onClaimSpot}
                />
              ) : (
                <div className="h-full min-h-[190px] rounded-2xl border border-dashed border-sky-200 bg-sky-50/55 p-5 flex flex-col justify-center items-center text-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-sky-100 text-[#0284C7] flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Aktifkan GPS untuk Peringkat Kota
                    </h3>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      Kota diambil langsung dari GPS perangkat. Hanya bisa ditetapkan 1 kali dan terkunci permanen.
                    </p>
                  </div>
                  {onRequestGpsCity && !cityLocked && (
                    <button
                      type="button"
                      onClick={onRequestGpsCity}
                      className="h-10 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
                    >
                      <MapPin className="w-4 h-4" />
                      Izinkan Akses GPS
                    </button>
                  )}
                  <p className="text-[11px] text-[#64748B] inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Hanya kota/kabupaten yang disimpan, bukan koordinat.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <PodiumStage
          list={entries}
          currentUid={currentUid}
          compact={compact}
          emptyMessage="Belum ada skor masuk. Selesaikan soal pertama untuk naik ke podium #1!"
          onClaimSpot={onClaimSpot}
        />
      )}
    </section>
  );
};
