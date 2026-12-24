import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Flame,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Trophy,
  XCircle,
} from 'lucide-react';
import { getRankTier, type SubjectId, type TkaQuestion } from '../shared/questions';
import {
  formatIndonesianDate,
  getDaysRemaining,
  type AttemptRecord,
  type TopicStat,
} from '../lib/studyUtils';
import { ScoreRing } from './ScoreRing';
import { PWAInstallButton } from './PWAInstallButton';
import { AnimatedFlame } from './AnimatedFlame';

interface ProgressViewProps {
  examDate: string;
  currentStreak: number;
  longestStreak: number;
  totalAnswered: number;
  totalCorrect: number;
  totalPoints: number;
  questions: TkaQuestion[];
  attempts: AttemptRecord[];
  topicStats: TopicStat[];
  isSignedIn: boolean;
  userEmail: string;
  userDisplayName: string;
  userCity: string;
  cityLocked: boolean;
  studentId?: string;
  onRequestGpsCity: () => void;
  onStartTopic: (subject: SubjectId, topic: string) => void;
  onUpdateExamDate: (newDate: string) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  examDate,
  currentStreak,
  longestStreak,
  totalAnswered,
  totalCorrect,
  totalPoints,
  questions,
  attempts,
  topicStats,
  isSignedIn,
  userEmail,
  userDisplayName,
  userCity,
  cityLocked,
  studentId,
  onRequestGpsCity,
  onStartTopic,
  onUpdateExamDate,
  onSignIn,
  onSignOut,
}) => {
  const [dateDraft, setDateDraft] = useState(examDate);
  const [savingDate, setSavingDate] = useState(false);
  const [dateSavedNotice, setDateSavedNotice] = useState(false);

  const daysLeft = getDaysRemaining(examDate);
  const rankTier = getRankTier(totalPoints);
  const questionLookup = new Map(questions.map((q) => [q.id, q]));

  const handleSaveDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateDraft)) return;
    setSavingDate(true);
    setDateSavedNotice(false);
    try {
      await onUpdateExamDate(dateDraft);
      setDateSavedNotice(true);
      setTimeout(() => setDateSavedNotice(false), 2500);
    } finally {
      setSavingDate(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Progres & Pengaturan</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Pantau akurasi per topik pada kedua mata pelajaran TKA dan kelola target ujianmu.
        </p>
      </div>

      {/* Overview Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFDF5]/65 border border-sky-200/80 rounded-2xl p-6">
          <p className="text-xs font-medium text-[#475569] mb-4">Ringkasan Jawaban Tersimpan</p>
          <ScoreRing correct={totalCorrect} answered={totalAnswered} size={140} strokeWidth={13} />
        </div>

        <div className="bg-gradient-to-br from-[#FFFBEB] via-white to-[#FFF3E0]/75 border border-amber-200/80 rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#475569]">
                <Flame className="w-3.5 h-3.5 text-[#D97706]" />
                Streak Saat Ini
              </span>
              <p className="font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
                {currentStreak} hari
              </p>
              <p className="text-xs text-[#475569]">
                Rekor terbaik: <span className="font-mono font-medium tabular-nums">{longestStreak}</span> hari
              </p>
            </div>
            <AnimatedFlame streak={currentStreak} size="md" />
          </div>
          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 text-xs text-[#475569]">
                <Trophy className="w-3.5 h-3.5 text-[#0284C7]" />
                Poin
              </span>
              <p className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {totalPoints}
              </p>
              <p className="text-[11px] text-[#0284C7] font-medium truncate">{rankTier.name}</p>
            </div>
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 text-xs text-[#475569]">
                <Calendar className="w-3.5 h-3.5 text-[#0284C7]" />
                TKA
              </span>
              <p className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {daysLeft} hr
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-xs text-[#475569]">Target</span>
              <p className="text-xs font-semibold text-[#0F172A] pt-1 leading-snug">
                {formatIndonesianDate(examDate)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Topic Breakdown */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Akurasi per Topik</h2>
          <span className="text-xs text-[#475569]">Diurutkan dari yang paling lemah</span>
        </div>

        {topicStats.length === 0 ? (
          <p className="text-sm text-[#475569] py-2">
            Belum ada topik yang dinilai. Selesaikan soal latihan untuk melihat grafik akurasi per topik.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {topicStats.map((stat) => {
              const barColor =
                stat.accuracy >= 75
                  ? 'bg-[#059669]'
                  : stat.accuracy >= 50
                  ? 'bg-[#D97706]'
                  : 'bg-[#DC2626]';
              return (
                <div
                  key={`${stat.subject}-${stat.topic}`}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-[#0F172A] truncate">{stat.topic}</span>
                      <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums shrink-0">
                        {stat.accuracy}% ({stat.correct}/{stat.answered})
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {stat.subject === 'bahasa_indonesia' ? 'Bahasa Indonesia' : 'Matematika'}
                    </p>
                    <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${Math.max(4, stat.accuracy)}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartTopic(stat.subject, stat.topic)}
                    className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] hover:bg-sky-50 hover:border-sky-200 text-xs font-semibold text-[#0284C7] inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Latih
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Account, Date & PWA Install */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Akun & Sinkronisasi</h2>
          {isSignedIn ? (
            <div className="space-y-4">
              <div className="text-sm">
                <p className="font-semibold text-[#0F172A]">{userDisplayName}</p>
                {studentId && (
                  <p className="font-mono text-xs font-medium text-[#0284C7] mt-0.5 tabular-nums">
                    ID: {studentId}
                  </p>
                )}
                <p className="text-xs text-[#475569] mt-0.5">{userEmail}</p>
                <p className="mt-1.5 text-xs text-[#059669]">
                  Tersinkronisasi ke cloud — progres aman lintas perangkat.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="h-10 px-4 rounded-xl border border-[#E2E8F0] text-sm font-medium text-[#0F172A] hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar Akun
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-[#475569] leading-relaxed">
                Saat ini progres disimpan sementara di perangkat ini. Masuk dengan Google agar streak, riwayat jawaban, dan analisis AI tersinkronisasi lintas perangkat.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="h-11 px-5 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] inline-flex items-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Masuk dengan Google
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100">
            <PWAInstallButton />
          </div>
        </section>

        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Target Tanggal Ujian TKA</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Default disetel ke 4 April 2027 sesuai jadwalmu. Ubah kapan saja bila jadwal resmi berubah.
          </p>
          <form onSubmit={(e) => void handleSaveDate(e)} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="date"
              value={dateDraft}
              onChange={(e) => setDateDraft(e.target.value)}
              className="flex-1 h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#0F172A] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0284C7]"
            />
            <button
              type="submit"
              disabled={savingDate || dateDraft === examDate}
              className="h-11 px-5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {savingDate ? 'Menyimpan…' : 'Simpan Tanggal'}
            </button>
          </form>
          {dateSavedNotice && (
            <p className="text-xs font-medium text-[#059669]">Target tanggal TKA diperbarui.</p>
          )}

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#0F172A]">Kota Tempat Tinggal (Ranking Lokal)</h3>
            {cityLocked || userCity.trim() ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{userCity.trim()}</p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Terkunci permanen dari GPS — tidak dapat diubah lagi.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#475569] leading-relaxed">
                  Ambil nama kota/kabupaten langsung dari GPS perangkat. Hanya bisa ditetapkan 1 kali dan terkunci permanen.
                </p>
                <button
                  type="button"
                  onClick={onRequestGpsCity}
                  className="h-10 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <MapPin className="w-4 h-4" />
                  Izinkan Akses GPS
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Recent Attempts */}
      {attempts.length > 0 && (
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Riwayat Jawaban Terbaru</h2>
          <div className="divide-y divide-slate-100">
            {attempts.slice(0, 12).map((att) => {
              const q = questionLookup.get(att.questionId);
              return (
                <div key={att.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {q ? q.prompt : att.questionId}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {att.subject === 'bahasa_indonesia' ? 'Bahasa Indonesia' : 'Matematika'}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {att.topic}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {att.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                        <CheckCircle2 className="w-4 h-4" />
                        Benar
                        {typeof att.pointsEarned === 'number' && att.pointsEarned > 0 && (
                          <span className="font-mono tabular-nums ml-1 text-[#0284C7]">
                            +{att.pointsEarned}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                        <XCircle className="w-4 h-4" />
                        Salah
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
