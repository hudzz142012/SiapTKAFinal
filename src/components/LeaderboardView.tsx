import React, { useMemo, useState } from 'react';
import { Lock, LogIn, MapPin, RefreshCw, Trophy, ArrowRight } from 'lucide-react';
import { getRankTier } from '../shared/questions';
import { normalizeCityKey, type LeaderboardEntryData } from '../lib/studyUtils';
import { TopThreePodium, type RankingScope } from './TopThreePodium';

interface LeaderboardViewProps {
  entries: LeaderboardEntryData[];
  loading: boolean;
  error: string | null;
  currentUid: string | null;
  currentPoints: number;
  currentStreak: number;
  currentAnswered: number;
  currentCorrect: number;
  currentDisplayName: string;
  userCity: string;
  cityLocked: boolean;
  onRequestGpsCity: () => void;
  onRefresh: () => void;
  onSignIn: () => void;
  onStartPractice: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  entries,
  loading,
  error,
  currentUid,
  currentPoints,
  currentStreak,
  currentAnswered,
  currentCorrect,
  currentDisplayName,
  userCity,
  cityLocked,
  onRequestGpsCity,
  onRefresh,
  onSignIn,
  onStartPractice,
}) => {
  const [sortBy, setSortBy] = useState<'points' | 'streak'>('points');
  const [scope, setScope] = useState<RankingScope>('nasional');

  const sortList = (raw: LeaderboardEntryData[]) => {
    const list = [...raw];
    if (sortBy === 'streak') {
      list.sort(
        (a, b) =>
          b.currentStreak - a.currentStreak ||
          b.totalPoints - a.totalPoints ||
          b.totalCorrect - a.totalCorrect
      );
    } else {
      list.sort(
        (a, b) =>
          b.totalPoints - a.totalPoints ||
          b.currentStreak - a.currentStreak ||
          b.totalCorrect - a.totalCorrect
      );
    }
    return list;
  };

  const sortedNational = useMemo(() => sortList(entries), [entries, sortBy]);
  const targetCityKey = normalizeCityKey(userCity);
  const sortedCity = useMemo(() => {
    if (!targetCityKey) return [];
    return sortedNational.filter((e) => e.city && normalizeCityKey(e.city) === targetCityKey);
  }, [sortedNational, targetCityKey]);

  const activeEntries = scope === 'kota' ? sortedCity : sortedNational;

  const myRank = currentUid
    ? activeEntries.findIndex((e) => e.uid === currentUid) + 1
    : 0;
  const myTier = getRankTier(currentPoints);
  const myAccuracy =
    currentAnswered > 0 ? Math.round((currentCorrect / currentAnswered) * 100) : 0;

  const progressToNextTier = myTier.nextAt
    ? Math.min(100, Math.round((currentPoints / myTier.nextAt) * 100))
    : 100;

  return (
    <div className="space-y-6 pb-8 animate-soft-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Ranking Ambis TKA
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Kumpulkan poin dari setiap jawaban benar: ★1 (+10) hingga ★5 (+60 poin).
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-10 px-4 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Segarkan Ranking
        </button>
      </div>

      {/* Personal Rank & Tier Progress */}
      <section className="bg-gradient-to-br from-sky-50/90 via-white to-amber-50/60 border border-sky-200/80 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-100 to-sky-200/70 text-[#0284C7] border border-sky-200/80 flex items-center justify-center shrink-0">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#475569]">
              {currentUid ? currentDisplayName : 'Mode Lokal (Belum Masuk Ranking Global)'}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-semibold text-[#0284C7]">{myTier.name}</span>
              {userCity.trim() && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{userCity.trim()}</span>
                </>
              )}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#0F172A] tabular-nums">
                {currentPoints} poin
              </span>
              {currentUid && myRank > 0 && (
                <span className="font-mono text-sm font-semibold text-[#D97706] tabular-nums">
                  Peringkat #{myRank} {scope === 'kota' && userCity.trim() ? `di ${userCity.trim()}` : 'Nasional'}
                </span>
              )}
              <span className="text-xs text-[#475569] tabular-nums">
                Akurasi {myAccuracy}% · Streak {currentStreak} hari
              </span>
            </div>

            <div className="mt-3 max-w-sm space-y-1">
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0284C7] transition-all duration-500"
                  style={{ width: `${progressToNextTier}%` }}
                />
              </div>
              <p className="text-[11px] text-[#475569]">
                {myTier.nextAt
                  ? `${Math.max(0, myTier.nextAt - currentPoints)} poin lagi menuju tingkat berikutnya`
                  : 'Tingkat tertinggi tercapai! Pertahankan posisi puncakmu.'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!currentUid && (
            <button
              type="button"
              onClick={onSignIn}
              className="h-11 px-4 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Masuk Ranking
            </button>
          )}
          <button
            type="button"
            onClick={onStartPractice}
            className="h-11 px-4 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            Kejar Poin
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Sort & City Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSortBy('points')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              sortBy === 'points'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Poin Tertinggi
          </button>
          <button
            type="button"
            onClick={() => setSortBy('streak')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              sortBy === 'streak'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Streak Terpanjang
          </button>
        </div>

        {cityLocked || userCity.trim() ? (
          <div
            className="h-9 px-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            title="Kota terkunci permanen dari GPS dan tidak dapat diubah"
          >
            <Lock className="w-3.5 h-3.5 text-[#059669]" />
            <span>{userCity.trim()} · Terkunci</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRequestGpsCity}
            className="h-9 px-3.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
            Aktifkan GPS Kota (1×)
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Top 3 Sliding Podium (Nasional <-> Kota) */}
      <TopThreePodium
        entries={sortedNational}
        cityEntries={sortedCity}
        scope={scope}
        onChangeScope={setScope}
        userCity={userCity}
        cityLocked={cityLocked}
        onRequestGpsCity={onRequestGpsCity}
        currentUid={currentUid}
        title={sortBy === 'streak' ? 'Top 3 Streak Terpanjang' : 'Top 3 Ambis TKA'}
        subtitle={
          sortBy === 'streak'
            ? 'Hall of Fame · Konsistensi Nasional'
            : 'Hall of Fame · Poin Tertinggi Nasional'
        }
        onClaimSpot={currentUid ? onStartPractice : onSignIn}
      />

      {/* Full Leaderboard Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {scope === 'kota'
              ? userCity.trim()
                ? `Daftar Peringkat Kota ${userCity.trim()}`
                : 'Daftar Peringkat per Kota'
              : 'Daftar Peringkat Nasional'}
          </h2>
          <span className="text-xs text-[#475569] tabular-nums whitespace-nowrap">
            {activeEntries.length} peserta aktif
          </span>
        </div>

        {loading && activeEntries.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#475569]">
            Memuat papan peringkat…
          </div>
        ) : scope === 'kota' && !userCity.trim() ? (
          <div className="py-10 px-6 text-center space-y-2">
            <p className="text-sm text-[#475569]">
              Izinkan akses GPS di podium atas untuk menetapkan kota/kabupatenmu secara permanen dan melihat peringkat lokal.
            </p>
          </div>
        ) : activeEntries.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <p className="text-sm text-[#475569]">
              {scope === 'kota'
                ? `Belum ada peserta dari ${userCity.trim()} di papan peringkat. Jadilah yang pertama!`
                : 'Belum ada peserta di papan peringkat online. Jadilah yang pertama meraih poin!'}
            </p>
            <button
              type="button"
              onClick={currentUid ? onStartPractice : onSignIn}
              className="h-10 px-4 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] cursor-pointer"
            >
              {currentUid ? 'Mulai Latihan Sekarang' : 'Masuk dengan Google'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeEntries.map((entry, idx) => {
              const isMe = entry.uid === currentUid;
              const tier = getRankTier(entry.totalPoints);
              const acc =
                entry.totalAnswered > 0
                  ? Math.round((entry.totalCorrect / entry.totalAnswered) * 100)
                  : 0;

              return (
                <div
                  key={entry.uid}
                  className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                    isMe ? 'bg-sky-50/70' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-7 font-mono text-sm font-semibold tabular-nums shrink-0 ${
                        idx < 3 ? 'text-[#D97706]' : 'text-[#475569]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {entry.displayName}{' '}
                        {isMe && <span className="text-xs font-medium text-[#0284C7]">(Kamu)</span>}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {tier.name}
                        {entry.city && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{entry.city}</span>
                          </>
                        )}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{entry.totalAnswered} soal</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{acc}% benar</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                      {entry.totalPoints} poin
                    </p>
                    <p className="font-mono text-[11px] text-[#D97706] tabular-nums">
                      {entry.currentStreak} hari streak
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
