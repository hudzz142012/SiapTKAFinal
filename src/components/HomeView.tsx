import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Layers,
  AlertCircle,
  RefreshCw,
  Compass,
  Check,
  Target,
  Trophy,
  Plus,
  Moon,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import {
  DAILY_QUESTION_TARGET,
  SUBJECT_META,
  getRankTier,
  type SubjectId,
  type TkaQuestion,
} from '../shared/questions';
import {
  formatIndonesianDate,
  formatStudentId,
  getIndonesianGreeting,
  getLastSevenDays,
  normalizeCityKey,
  type AttemptRecord,
  type LeaderboardEntryData,
  type TopicStat,
  type WeaknessReportData,
} from '../lib/studyUtils';
import { ScoreRing } from './ScoreRing';
import { AnimatedFlame } from './AnimatedFlame';
import { ConceptWarmupDeck } from './ConceptWarmupDeck';
import { TopThreePodium, type RankingScope } from './TopThreePodium';

const HERO_IMAGE = '/src/assets/images/tka_study_hero_1798035694262.jpg';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function getLiveCountdown(examDate: string): CountdownParts {
  const parts = examDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const [year, month, day] = parts;
  const targetMs = new Date(year, month - 1, day, 7, 0, 0).getTime();
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

interface HomeViewProps {
  questions: TkaQuestion[];
  examDate: string;
  currentStreak: number;
  longestStreak: number;
  recentActiveDates: string[];
  totalAnswered: number;
  totalCorrect: number;
  totalPoints: number;
  todayAnswered: number;
  dailyGoal: number;
  dailyGeneratedCount: number;
  generatingBatch: boolean;
  generateError: string | null;
  leaderboardTop: LeaderboardEntryData[];
  currentUid: string | null;
  userCity: string;
  cityLocked: boolean;
  onRequestGpsCity: () => void;
  attempts: AttemptRecord[];
  topicStats: TopicStat[];
  weaknessReport: WeaknessReportData | null;
  analyzingWeakness: boolean;
  weaknessError: string | null;
  isSignedIn: boolean;
  userDisplayName: string;
  userPhotoUrl?: string | null;
  studentId?: string;
  onChangeDailyGoal: (goal: number) => void;
  onStartPractice: (subject: SubjectId | 'semua', topic?: string) => void;
  onGenerateMore: (subject: SubjectId | 'semua') => void;
  onOpenLeaderboard: () => void;
  onRunWeaknessAnalysis: () => void;
  onOpenSignIn: () => void;
}

const FLAME_QUOTES_IDLE = [
  'Bara sudah siap! Simpan 1 soal hari ini biar api menyala.',
  'Satu langkah kecil hari ini bikin langkahmu ringan di April 2027.',
  'Mulai santai dari kartu konsep di bawah atau 1 soal mudah dulu.',
];

const FLAME_QUOTES_ACTIVE = [
  'Wussh! Api belajarmu berkobar kencang. Pertahankan!',
  'Mantap! Konsistensi kecil tiap hari mengalahkan belajar kebut semalam.',
  'Api makin besar — lanjutkan satu soal lagi biar makin panas!',
];

export const HomeView: React.FC<HomeViewProps> = ({
  questions,
  examDate,
  currentStreak,
  longestStreak,
  recentActiveDates,
  totalAnswered,
  totalCorrect,
  totalPoints,
  todayAnswered,
  dailyGoal,
  dailyGeneratedCount,
  generatingBatch,
  generateError,
  leaderboardTop,
  currentUid,
  userCity,
  cityLocked,
  onRequestGpsCity,
  attempts,
  topicStats,
  weaknessReport,
  analyzingWeakness,
  weaknessError,
  isSignedIn,
  userDisplayName,
  userPhotoUrl = null,
  studentId,
  onChangeDailyGoal,
  onStartPractice,
  onGenerateMore,
  onOpenLeaderboard,
  onRunWeaknessAnalysis,
  onOpenSignIn,
}) => {
  const [countdown, setCountdown] = useState<CountdownParts>(() => getLiveCountdown(examDate));
  const [flameNote, setFlameNote] = useState<string | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [rankingScope, setRankingScope] = useState<RankingScope>('nasional');

  useEffect(() => {
    setCountdown(getLiveCountdown(examDate));
    const timer = window.setInterval(() => {
      setCountdown(getLiveCountdown(examDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examDate]);

  const handleFlamePoke = () => {
    const pool = currentStreak > 0 ? FLAME_QUOTES_ACTIVE : FLAME_QUOTES_IDLE;
    setFlameNote(pool[quoteIdx % pool.length]);
    setQuoteIdx((n) => n + 1);
  };

  const formattedTargetDate = formatIndonesianDate(examDate);
  const sevenDays = getLastSevenDays(recentActiveDates);
  const goalPercent = Math.min(100, Math.round((todayAnswered / Math.max(1, dailyGoal)) * 100));
  const goalComplete = todayAnswered >= dailyGoal;
  const rankTier = getRankTier(totalPoints);
  const dailyBankPercent = Math.min(
    100,
    Math.round((dailyGeneratedCount / DAILY_QUESTION_TARGET) * 100)
  );

  const subjectCounts = {
    bahasa_indonesia: questions.filter((q) => q.subject === 'bahasa_indonesia').length,
    matematika: questions.filter((q) => q.subject === 'matematika').length,
  };

  const getSubjectAccuracy = (subject: SubjectId) => {
    const subAttempts = attempts.filter((a) => a.subject === subject);
    if (subAttempts.length === 0) return null;
    const correctCount = subAttempts.filter((a) => a.isCorrect).length;
    return {
      answered: subAttempts.length,
      correct: correctCount,
      percent: Math.round((correctCount / subAttempts.length) * 100),
    };
  };

  const biAcc = getSubjectAccuracy('bahasa_indonesia');
  const mtkAcc = getSubjectAccuracy('matematika');
  const weakestStat = topicStats.length > 0 ? topicStats[0] : null;

  const pad = (n: number) => String(n).padStart(2, '0');
  const greeting = getIndonesianGreeting();
  const displayStudentId = studentId || formatStudentId(currentUid || 'local');
  const initials = userDisplayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'TK';
  const GreetingIcon =
    greeting.period === 'pagi'
      ? Sunrise
      : greeting.period === 'siang'
      ? Sun
      : greeting.period === 'sore'
      ? Sunset
      : Moon;

  return (
    <div className="space-y-6 pb-8 animate-soft-enter">
      {/* Hero Personal Profile Banner — calm solid slate-sky surface */}
      <section className="relative overflow-hidden rounded-2xl border border-[#0C4A6E]/15 bg-[#0C4A6E] text-white shadow-xs">
        <img
          src={HERO_IMAGE}
          alt="Meja belajar rapi dengan buku catatan dan jangka"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-12"
        />
        <div className="absolute inset-0 bg-[#0B4F7A]/65" />

        <div className="relative z-10 px-4 py-3.5 sm:px-6 sm:py-4">
          {/* Row 1: Avatar left, right-aligned personal greeting/name/ID */}
          <div className="flex items-center justify-between gap-3.5 sm:gap-5">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-[66px] sm:h-[66px] rounded-full p-[2px] bg-white/35 shadow-xs">
                {userPhotoUrl ? (
                  <img
                    src={userPhotoUrl}
                    alt={userDisplayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover bg-sky-950"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#083B5A] flex items-center justify-center text-base sm:text-lg font-bold tracking-tight text-white select-none">
                    {initials}
                  </div>
                )}
              </div>
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#0B4F7A]"
              />
            </div>

            <div className="flex-1 min-w-0 text-right flex flex-col items-end">
              <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-sky-100">
                <GreetingIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{greeting.label}</span>
              </p>
              <h1 className="mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight leading-snug uppercase truncate max-w-full">
                {isSignedIn ? userDisplayName : 'PELAJAR TKA'}
              </h1>
              <p className="mt-0.5 font-mono text-[11px] sm:text-xs font-medium text-sky-100/95 tabular-nums truncate max-w-full">
                {displayStudentId}
                {userCity.trim() && (
                  <>
                    <span className="mx-1.5 text-sky-200/70" aria-hidden="true">·</span>
                    <span className="font-sans">{userCity.trim()}</span>
                  </>
                )}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-sky-100/85 truncate max-w-full">
                TKA 9 SMP · Target {formattedTargetDate}
              </p>
            </div>
          </div>

          {/* Row 2: Slim horizontal countdown strip & CTA */}
          <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-baseline gap-1.5 font-mono text-xs sm:text-sm font-semibold tabular-nums text-white">
              <span>{countdown.days}h</span>
              <span className="text-sky-200/70">:</span>
              <span>{pad(countdown.hours)}j</span>
              <span className="text-sky-200/70">:</span>
              <span>{pad(countdown.minutes)}m</span>
              <span className="text-sky-200/70">:</span>
              <span>{pad(countdown.seconds)}d</span>
              <span className="hidden sm:inline font-sans text-[11px] font-normal text-sky-100/80 ml-1">
                menuju TKA
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="h-8.5 px-3 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-medium border border-white/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Masuk
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartPractice('semua')}
                className="h-8.5 px-3.5 sm:px-4 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
              >
                Mulai Latihan
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Streak (Warm Amber Living Flame) & Score Ring (Sky-Mint) Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Streak Belajar dengan Api Menyala Tertiup Angin */}
        <div className="bg-gradient-to-br from-[#FFFBEB] via-white to-[#FFF3E0]/75 border border-amber-200/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#475569]">Streak Belajar Harian</p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-semibold text-[#0F172A] tabular-nums leading-none">
                  {currentStreak}
                </span>
                <span className="text-sm font-medium text-[#475569]">hari beruntun</span>
              </div>
              <p className="mt-2 text-xs text-[#475569]">
                Rekor terbaik:{' '}
                <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                  {longestStreak}
                </span>{' '}
                hari
                <span className="mx-1.5" aria-hidden="true">·</span>
                {currentStreak === 0 ? 'Ketuk api untuk semangat!' : 'Ketuk api untuk meniup bara'}
              </p>
              {flameNote && (
                <p className="mt-2 text-xs font-medium text-[#D97706] animate-soft-enter">
                  {flameNote}
                </p>
              )}
            </div>

            <AnimatedFlame streak={currentStreak} size="lg" onPoke={handleFlamePoke} />
          </div>

          <div className="grid grid-cols-7 gap-2 pt-3 border-t border-slate-100">
            {sevenDays.map((day) => (
              <div
                key={day.key}
                className="flex flex-col items-center gap-1.5"
                title={day.active ? `Aktif pada ${day.key}` : `Belum ada latihan ${day.key}`}
              >
                <span className="text-[11px] font-medium text-[#475569]">{day.dayLabel}</span>
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono text-xs font-semibold tabular-nums transition-all duration-200 ${
                    day.active
                      ? 'bg-[#D97706] text-white shadow-xs'
                      : day.isToday
                      ? 'border border-[#0284C7] text-[#0284C7] bg-sky-50'
                      : 'bg-slate-100 text-[#475569]'
                  }`}
                >
                  {day.active ? <Check className="w-4 h-4" /> : day.dayNumber}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Skor Persen & Lingkaran Benar/Salah + Target Harian */}
        <div className="bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFDF5]/70 border border-sky-200/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-medium text-[#475569]">
                Skor & Diagram Lingkaran Benar/Salah
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] tabular-nums whitespace-nowrap">
                <Trophy className="w-3.5 h-3.5" />
                {totalPoints} poin · {rankTier.name}
              </span>
            </div>
            <ScoreRing correct={totalCorrect} answered={totalAnswered} size={136} strokeWidth={13} />
          </div>

          {/* Interactive Daily Mini-Mission Bar */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A]">
                <Target className="w-3.5 h-3.5 text-[#0284C7]" />
                Target hari ini:{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {todayAnswered}/{dailyGoal}
                </span>{' '}
                soal
                {goalComplete && <span className="text-[#059669] font-semibold">· Tercapai!</span>}
              </span>

              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                {[3, 5, 10].map((goalOpt) => (
                  <button
                    key={goalOpt}
                    type="button"
                    onClick={() => onChangeDailyGoal(goalOpt)}
                    className={`px-2 py-1 rounded-md font-mono text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                      dailyGoal === goalOpt
                        ? 'bg-white text-[#0284C7] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {goalOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  goalComplete ? 'bg-[#059669]' : 'bg-[#0284C7]'
                }`}
                style={{ width: `${goalPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Top 3 Podium (2-1-3 layout) with Nasional <-> Kota slider */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.22fr_0.78fr] gap-5 items-stretch">
        <TopThreePodium
          entries={leaderboardTop}
          cityEntries={
            userCity.trim()
              ? leaderboardTop.filter(
                  (e) => e.city && normalizeCityKey(e.city) === normalizeCityKey(userCity)
                )
              : []
          }
          scope={rankingScope}
          onChangeScope={setRankingScope}
          userCity={userCity}
          cityLocked={cityLocked}
          onRequestGpsCity={onRequestGpsCity}
          currentUid={currentUid}
          title="Top 3 Ambis TKA"
          subtitle="Hall of Fame · Poin Tertinggi Nasional"
          onViewAll={onOpenLeaderboard}
          onClaimSpot={isSignedIn ? () => onStartPractice('semua') : onOpenSignIn}
          compact
        />

        <div className="bg-gradient-to-br from-[#ECFDF5] via-white to-[#F0FDF4]/80 border border-emerald-200/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-emerald-700 tracking-wide">
                Bank Soal Bersama
              </p>
              <h2 className="mt-0.5 text-base sm:text-lg font-bold text-[#0F172A] leading-tight">
                Target 100 Soal Baru Hari Ini
              </h2>
              <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                Setiap batch AI menambah 10 soal TKA baru berating bintang 1–5 yang langsung tersimpan untuk dipakai bersama.
              </p>
            </div>
            <span className="font-mono text-base font-bold text-[#059669] tabular-nums shrink-0">
              {dailyGeneratedCount}/{DAILY_QUESTION_TARGET}
            </span>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="h-3 w-full rounded-full bg-emerald-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                  style={{ width: `${dailyBankPercent}%` }}
                />
              </div>
              <p className="text-xs text-[#475569] tabular-nums">
                Total bank soal aktif:{' '}
                <strong className="text-[#0F172A]">{questions.length} soal</strong>
              </p>
            </div>

            {generateError && (
              <p className="text-xs text-[#DC2626]">{generateError}</p>
            )}

            <button
              type="button"
              disabled={generatingBatch}
              onClick={() => onGenerateMore('semua')}
              className="w-full h-11 px-4 rounded-xl bg-[#059669] hover:bg-emerald-700 disabled:opacity-55 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors shadow-xs"
            >
              {generatingBatch ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Membuat 10 Soal…
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Tambah +10 Soal AI
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Interactive 3D Flip Concept Warmup Deck */}
      <ConceptWarmupDeck onPracticeTopic={(subj, topic) => onStartPractice(subj, topic)} />

      {/* AI Analisis Kelemahan di Homepage */}
      <section className="bg-gradient-to-br from-[#F0FDFA]/70 via-white to-[#F0F9FF]/60 border border-teal-200/75 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-teal-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0D9488] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Analisis Bagian Lemah dari AI
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                AI membaca hasil jawabanmu per topik untuk menemukan materi yang paling perlu diperkuat.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRunWeaknessAnalysis}
            disabled={analyzingWeakness || totalAnswered === 0}
            className="h-10 px-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-sky-50 hover:border-sky-200 text-sm font-medium text-[#0F172A] inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${analyzingWeakness ? 'animate-spin' : ''}`} />
            {analyzingWeakness
              ? 'Menganalisis…'
              : weaknessReport
              ? 'Perbarui Analisis'
              : 'Analisis Kelemahanku'}
          </button>
        </div>

        {weaknessError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{weaknessError}</span>
          </div>
        )}

        {totalAnswered === 0 ? (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
            <p className="text-sm text-[#475569] leading-relaxed">
              Belum ada data jawaban tersimpan. Kerjakan dan simpan minimal 1 soal Bahasa Indonesia atau Matematika agar AI dapat memetakan topik terlemahmu.
            </p>
            <button
              type="button"
              onClick={() => onStartPractice('semua')}
              className="h-10 px-4 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mulai 1 Soal Pertama
            </button>
          </div>
        ) : weaknessReport ? (
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6">
            <div className="space-y-3">
              <p className="text-sm text-[#0F172A] leading-relaxed">{weaknessReport.summary}</p>
              <div className="text-xs text-[#475569]">
                <span className="font-semibold text-[#0F172A]">Topik prioritas: </span>
                {weaknessReport.weakestTopics.length > 0
                  ? weaknessReport.weakestTopics.join(' · ')
                  : 'Seluruh topik sudah merata'}
              </div>
              <p className="text-sm text-[#475569] leading-relaxed">
                <strong className="text-[#0F172A]">Saran tips:</strong> {weaknessReport.studyTip}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#475569]">Langkah Berikutnya</p>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {weaknessReport.recommendedTopic || 'Latihan Penguatan Campuran'}
                </p>
                <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                  {weaknessReport.recommendedAction}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartPractice(
                    weaknessReport.recommendedSubject,
                    weaknessReport.recommendedTopic || undefined
                  )
                }
                className="h-10 px-4 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                Latih Bagian Ini
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-[#475569] leading-relaxed">
              {weakestStat ? (
                <>
                  Sementara ini akurasi terendahmu ada di topik{' '}
                  <strong className="text-[#0F172A]">{weakestStat.topic}</strong> (
                  <span className="font-mono tabular-nums">{weakestStat.accuracy}%</span>). Klik{' '}
                  <strong>Analisis Kelemahanku</strong> untuk saran belajar lengkap dari AI.
                </>
              ) : (
                'Data latihanmu siap dianalisis oleh AI. Klik tombol di kanan atas untuk melihat evaluasi lengkap.'
              )}
            </div>
          </div>
        )}
      </section>

      {/* Latihan Soal 2 Mapel TKA */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">Pilih Paket Latihan</h2>
          <span className="text-xs text-[#475569] tabular-nums">
            2 mata pelajaran inti · {questions.length} soal siap pakai
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onStartPractice('bahasa_indonesia')}
            className="text-left bg-gradient-to-br from-sky-50 via-white to-white border border-sky-200/85 hover:border-sky-400 hover:-translate-y-0.5 rounded-2xl p-5 flex flex-col justify-between gap-5 transition-all duration-150 cursor-pointer group"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0F172A]">
                {SUBJECT_META.bahasa_indonesia.label}
              </h3>
              <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                {SUBJECT_META.bahasa_indonesia.description}
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-sky-100 text-xs">
              <span className="text-[#475569] tabular-nums">
                {subjectCounts.bahasa_indonesia} soal
                {biAcc ? ` · ${biAcc.percent}% benar` : ''}
              </span>
              <span className="font-semibold text-[#0284C7] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                Buka
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartPractice('matematika')}
            className="text-left bg-gradient-to-br from-emerald-50 via-white to-white border border-emerald-200/85 hover:border-emerald-400 hover:-translate-y-0.5 rounded-2xl p-5 flex flex-col justify-between gap-5 transition-all duration-150 cursor-pointer group"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <Calculator className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0F172A]">
                {SUBJECT_META.matematika.label}
              </h3>
              <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                {SUBJECT_META.matematika.description}
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-emerald-100 text-xs">
              <span className="text-[#475569] tabular-nums">
                {subjectCounts.matematika} soal
                {mtkAcc ? ` · ${mtkAcc.percent}% benar` : ''}
              </span>
              <span className="font-semibold text-[#059669] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                Buka
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartPractice('semua')}
            className="text-left bg-gradient-to-br from-amber-50 via-white to-white border border-amber-200/85 hover:border-amber-400 hover:-translate-y-0.5 rounded-2xl p-5 flex flex-col justify-between gap-5 transition-all duration-150 cursor-pointer group"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0F172A]">
                Simulasi Campuran
              </h3>
              <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                Gabungan soal Bahasa Indonesia dan Matematika, termasuk Pilihan Ganda Kompleks sesuai format Pusmendik.
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-amber-100 text-xs">
              <span className="text-[#475569] tabular-nums">
                {questions.length} soal total
              </span>
              <span className="font-semibold text-[#D97706] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                Mulai
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
