import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Lock,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  serverTimestamp,
  updateDoc,
  where,
  query,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatStudentId, type LeaderboardEntryData } from '../lib/studyUtils';
import type { TkaQuestion } from '../shared/questions';

interface AdminUserRow {
  uid: string;
  studentId: string;
  displayName: string;
  email: string;
  city: string;
  cityLocked: boolean;
  totalPoints: number;
  totalAnswered: number;
  totalCorrect: number;
  currentStreak: number;
}

interface AdminPanelViewProps {
  isAdmin: boolean;
  aiQuestions: TkaQuestion[];
  leaderboardEntries: LeaderboardEntryData[];
  onRefreshPublicData: () => Promise<void> | void;
  onRemoveAiQuestionLocal: (questionId: string) => void;
  onGoHome: () => void;
}

type AdminSection = 'users' | 'questions';

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  isAdmin,
  aiQuestions,
  leaderboardEntries,
  onRefreshPublicData,
  onRemoveAiQuestionLocal,
  onGoHome,
}) => {
  const [section, setSection] = useState<AdminSection>('users');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [questionSearch, setQuestionSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'semua' | 'bahasa_indonesia' | 'matematika'>('semua');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingPointsUid, setEditingPointsUid] = useState<string | null>(null);
  const [pointsDraft, setPointsDraft] = useState('');
  const [confirmDeleteQuestionId, setConfirmDeleteQuestionId] = useState<string | null>(null);
  const [confirmRemoveLbUid, setConfirmRemoveLbUid] = useState<string | null>(null);

  const leaderboardSet = useMemo(
    () => new Set(leaderboardEntries.map((e) => e.uid)),
    [leaderboardEntries]
  );

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    setError(null);
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(150)));
      const rows: AdminUserRow[] = snap.docs.map((docItem) => {
        const d = docItem.data();
        const uid = String(d.uid || docItem.id);
        const cityStr = String(d.city || '').trim().slice(0, 60);
        return {
          uid,
          studentId: formatStudentId(uid),
          displayName: String(d.displayName || 'Pelajar TKA'),
          email: String(d.email || ''),
          city: cityStr,
          cityLocked: Boolean(d.cityLocked) || cityStr.length >= 2,
          totalPoints: Number(d.totalPoints || 0),
          totalAnswered: Number(d.totalAnswered || 0),
          totalCorrect: Number(d.totalCorrect || 0),
          currentStreak: Number(d.currentStreak || 0),
        };
      });
      rows.sort((a, b) => b.totalPoints - a.totalPoints || b.totalAnswered - a.totalAnswered);
      setUsers(rows);
    } catch (err) {
      console.warn('Admin gagal memuat daftar pengguna:', err);
      setError('Gagal memuat daftar pengguna dari database. Pastikan aturan Firestore sudah terdeploy.');
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void fetchUsers();
    }
  }, [isAdmin, fetchUsers]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 border border-red-200 text-[#DC2626] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-[#0F172A]">Akses Terbatas</h1>
        <p className="text-sm text-[#475569] leading-relaxed">
          Halaman panel developer ini hanya dapat diakses oleh akun admin yang terdaftar dan terverifikasi.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="h-10 px-5 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] cursor-pointer"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  const handleUnlockCity = async (row: AdminUserRow) => {
    if (busyId) return;
    setBusyId(`city_${row.uid}`);
    setError(null);
    try {
      await updateDoc(doc(db, 'users', row.uid), {
        city: '',
        cityLocked: false,
        updatedAt: serverTimestamp(),
      });

      const lbRef = doc(db, 'leaderboard', row.uid);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        await updateDoc(lbRef, {
          city: '',
          cityLocked: false,
          updatedAt: serverTimestamp(),
        });
      }

      setUsers((prev) =>
        prev.map((u) => (u.uid === row.uid ? { ...u, city: '', cityLocked: false } : u))
      );
      await onRefreshPublicData();
      flashNotice(`Kunci kota ${row.displayName} berhasil dibuka. Siswa bisa ambil GPS ulang.`);
    } catch (err) {
      console.warn('Gagal membuka kunci kota:', err);
      setError('Gagal membuka kunci kota pengguna.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePoints = async (row: AdminUserRow) => {
    const parsed = Math.max(0, Math.min(10000000, Math.round(Number(pointsDraft) || 0)));
    if (busyId) return;
    setBusyId(`pts_${row.uid}`);
    setError(null);
    try {
      await updateDoc(doc(db, 'users', row.uid), {
        totalPoints: parsed,
        updatedAt: serverTimestamp(),
      });

      const lbRef = doc(db, 'leaderboard', row.uid);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        await updateDoc(lbRef, {
          totalPoints: parsed,
          updatedAt: serverTimestamp(),
        });
      }

      setUsers((prev) =>
        prev
          .map((u) => (u.uid === row.uid ? { ...u, totalPoints: parsed } : u))
          .sort((a, b) => b.totalPoints - a.totalPoints || b.totalAnswered - a.totalAnswered)
      );
      setEditingPointsUid(null);
      await onRefreshPublicData();
      flashNotice(`Poin ${row.displayName} diperbarui menjadi ${parsed.toLocaleString('id-ID')}.`);
    } catch (err) {
      console.warn('Gagal mengubah poin:', err);
      setError('Gagal menyimpan perubahan poin pengguna.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveFromLeaderboard = async (row: AdminUserRow) => {
    if (busyId) return;
    setBusyId(`lb_${row.uid}`);
    setError(null);
    try {
      await deleteDoc(doc(db, 'leaderboard', row.uid));
      setConfirmRemoveLbUid(null);
      await onRefreshPublicData();
      flashNotice(`${row.displayName} dihapus dari papan peringkat publik.`);
    } catch (err) {
      console.warn('Gagal menghapus entri ranking:', err);
      setError('Gagal menghapus pengguna dari papan peringkat.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAiQuestion = async (question: TkaQuestion) => {
    if (busyId) return;
    setBusyId(`q_${question.id}`);
    setError(null);
    try {
      const qCheck = query(
        collection(db, 'questions'),
        where('id', '==', question.id),
        limit(1)
      );
      const snap = await getDocs(qCheck);
      if (!snap.empty) {
        await deleteDoc(doc(db, 'questions', snap.docs[0].id));
      } else {
        await deleteDoc(doc(db, 'questions', question.id));
      }
      onRemoveAiQuestionLocal(question.id);
      setConfirmDeleteQuestionId(null);
      flashNotice('Soal AI berhasil dihapus dari bank soal bersama.');
    } catch (err) {
      console.warn('Gagal menghapus soal AI:', err);
      // Even if doc only existed in local cache, allow removing locally
      setError('Gagal menghapus soal dari Firestore (mungkin hanya ada di cache lokal).');
    } finally {
      setBusyId(null);
    }
  };

  const lockedCityCount = users.filter((u) => u.cityLocked || u.city.trim().length > 0).length;

  const filteredUsers = useMemo(() => {
    const kw = userSearch.trim().toLowerCase();
    if (!kw) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(kw) ||
        u.email.toLowerCase().includes(kw) ||
        u.studentId.toLowerCase().includes(kw) ||
        u.city.toLowerCase().includes(kw)
    );
  }, [users, userSearch]);

  const filteredQuestions = useMemo(() => {
    const kw = questionSearch.trim().toLowerCase();
    return aiQuestions.filter((q) => {
      if (subjectFilter !== 'semua' && q.subject !== subjectFilter) return false;
      if (!kw) return true;
      return (
        q.prompt.toLowerCase().includes(kw) ||
        q.topic.toLowerCase().includes(kw) ||
        q.id.toLowerCase().includes(kw)
      );
    });
  }, [aiQuestions, questionSearch, subjectFilter]);

  return (
    <div className="space-y-6 pb-8 animate-soft-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0C4A6E] text-white flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Ruang Admin Developer
            </h1>
            <p className="mt-0.5 text-sm text-[#475569]">
              Kelola pengguna, buka kunci kota GPS, moderasi poin ranking, dan atur bank soal AI.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loadingUsers}
          onClick={() => {
            void fetchUsers();
            void onRefreshPublicData();
          }}
          className="h-10 px-4 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
          Muat Ulang Data
        </button>
      </div>

      {/* KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Pengguna', value: users.length, icon: Users, color: 'text-[#0284C7] bg-sky-50' },
          { label: 'Kota GPS Terkunci', value: lockedCityCount, icon: MapPin, color: 'text-[#059669] bg-emerald-50' },
          { label: 'Peserta Ranking', value: leaderboardEntries.length, icon: Trophy, color: 'text-[#D97706] bg-amber-50' },
          { label: 'Soal AI Bersama', value: aiQuestions.length, icon: BookOpen, color: 'text-[#0C4A6E] bg-slate-100' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex items-center gap-3.5"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#64748B] truncate">{stat.label}</p>
                <p className="font-mono text-xl font-bold text-[#0F172A] tabular-nums leading-tight mt-0.5">
                  {stat.value}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <Check className="w-4 h-4 shrink-0 text-[#059669]" />
          <span>{notice}</span>
        </div>
      )}

      {/* Section Switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSection('users')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            section === 'users'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Pengguna ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('questions')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            section === 'questions'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Bank Soal AI ({aiQuestions.length})
        </button>
      </div>

      {/* USERS MANAGEMENT */}
      {section === 'users' && (
        <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Daftar Pengguna Terdaftar</h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari nama, email, TKA-ID, kota…"
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0284C7]"
              />
            </div>
          </div>

          {loadingUsers && users.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#475569]">Memuat daftar pengguna…</div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#475569]">
              Tidak ada pengguna yang cocok dengan pencarian.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredUsers.map((row) => {
                const onLeaderboard = leaderboardSet.has(row.uid);
                const acc =
                  row.totalAnswered > 0
                    ? Math.round((row.totalCorrect / row.totalAnswered) * 100)
                    : 0;
                const isEditingPts = editingPointsUid === row.uid;
                const isConfirmingRemoveLb = confirmRemoveLbUid === row.uid;

                return (
                  <div
                    key={row.uid}
                    className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {row.displayName}
                        </p>
                        <span className="font-mono text-[11px] font-medium text-[#0284C7] tabular-nums">
                          {row.studentId}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] truncate">{row.email || 'Tanpa email'}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569]">
                        <span className="tabular-nums">
                          Poin: <strong className="font-mono text-[#0F172A]">{row.totalPoints}</strong>
                        </span>
                        <span className="tabular-nums">
                          {row.totalAnswered} soal ({acc}% benar)
                        </span>
                        <span className="tabular-nums">Streak {row.currentStreak} hr</span>
                        <span className="inline-flex items-center gap-1">
                          {row.cityLocked && row.city ? (
                            <>
                              <Lock className="w-3 h-3 text-[#059669]" />
                              <span className="text-emerald-800 font-medium">{row.city}</span>
                            </>
                          ) : (
                            <span className="text-[#94A3B8]">Kota belum diatur</span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isEditingPts ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={10000000}
                            value={pointsDraft}
                            onChange={(e) => setPointsDraft(e.target.value)}
                            className="w-24 h-8 px-2.5 rounded-lg border border-[#0284C7] font-mono text-xs text-[#0F172A] tabular-nums focus:outline-none"
                            aria-label="Poin baru"
                          />
                          <button
                            type="button"
                            disabled={busyId === `pts_${row.uid}`}
                            onClick={() => void handleSavePoints(row)}
                            className="h-8 px-2.5 rounded-lg bg-[#059669] text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPointsUid(null)}
                            className="h-8 w-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                            aria-label="Batal ubah poin"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPointsUid(row.uid);
                            setPointsDraft(String(row.totalPoints));
                          }}
                          className="h-8 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-medium text-[#0F172A] cursor-pointer whitespace-nowrap"
                        >
                          Atur Poin
                        </button>
                      )}

                      {(row.cityLocked || row.city) && (
                        <button
                          type="button"
                          disabled={busyId === `city_${row.uid}`}
                          onClick={() => void handleUnlockCity(row)}
                          className="h-8 px-3 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-[#0284C7] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          {busyId === `city_${row.uid}` ? 'Membuka…' : 'Buka Kunci Kota'}
                        </button>
                      )}

                      {onLeaderboard && !isConfirmingRemoveLb && (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveLbUid(row.uid)}
                          className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-[#DC2626] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus dari Ranking
                        </button>
                      )}

                      {isConfirmingRemoveLb && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === `lb_${row.uid}`}
                            onClick={() => void handleRemoveFromLeaderboard(row)}
                            className="h-8 px-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveLbUid(null)}
                            className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#475569] hover:bg-slate-50 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* AI QUESTIONS MANAGEMENT */}
      {section === 'questions' && (
        <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['semua', 'bahasa_indonesia', 'matematika'] as const).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSubjectFilter(subj)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    subjectFilter === subj
                      ? 'bg-[#0C4A6E] text-white'
                      : 'bg-slate-100 text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {subj === 'semua'
                    ? 'Semua'
                    : subj === 'bahasa_indonesia'
                    ? 'B. Indonesia'
                    : 'Matematika'}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                placeholder="Cari topik atau isi soal…"
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0284C7]"
              />
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#475569]">
              Belum ada soal AI yang cocok.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
              {filteredQuestions.map((q) => {
                const confirming = confirmDeleteQuestionId === q.id;
                return (
                  <div
                    key={q.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-[#0284C7]">
                        {q.subjectLabel} · {q.topic} · ★{q.difficulty} (+{q.points} poin)
                        {q.dateKey ? ` · ${q.dateKey}` : ''}
                      </p>
                      <p className="text-sm text-[#0F172A] line-clamp-2">{q.prompt}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === `q_${q.id}`}
                            onClick={() => void handleDeleteAiQuestion(q)}
                            className="h-8 px-3 rounded-lg bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                          >
                            {busyId === `q_${q.id}` ? 'Menghapus…' : 'Ya, Hapus'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteQuestionId(null)}
                            className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#475569] hover:bg-slate-50 cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteQuestionId(q.id)}
                          className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-[#DC2626] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus Soal
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
