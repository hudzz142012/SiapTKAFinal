import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Home,
  MessageSquare,
  BarChart3,
  Trophy,
  LogIn,
  LogOut,
  AlertCircle,
  Shield,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  TKA_QUESTIONS,
  TKA_TARGET_DATE,
  evaluateAnswer,
  getPointsForDifficulty,
  type DifficultyLevel,
  type StimulusBlock,
  type SubjectId,
  type TkaQuestion,
} from './shared/questions';
import {
  computeNextStreak,
  computeTopicStats,
  formatStudentId,
  getDaysRemaining,
  getLocalDateKey,
  sanitizeId,
  type AttemptRecord,
  type LeaderboardEntryData,
  type UserProfileData,
  type WeaknessReportData,
} from './lib/studyUtils';
import { HomeView } from './components/HomeView';
import { PracticeView, type SavedQuestionState } from './components/PracticeView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProgressView } from './components/ProgressView';
import { TutorChatPanel, type TutorMessage } from './components/TutorChatPanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { CelebrationBurst } from './components/CelebrationBurst';
import { GpsPermissionSheet } from './components/GpsPermissionSheet';
import { AdminPanelView } from './components/AdminPanelView';

type AppTab = 'home' | 'practice' | 'ranking' | 'tutor' | 'progress' | 'admin';

const ADMIN_EMAIL = 'hudzzgj@gmail.com'; // UX visibility only; enforced by firestore.rules
const LOCAL_STORAGE_KEY = 'siaptka_local_state_v1';
const AI_QUESTIONS_KEY = 'siaptka_ai_questions_v1';
const DAILY_GOAL_KEY = 'siaptka_daily_goal_v1';
const GPS_PROMPT_DISMISSED_KEY = 'siaptka_gps_prompt_dismissed_v1';

interface LocalSnapshot {
  examDate: string;
  city: string;
  cityLocked: boolean;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
  recentActiveDates: string[];
  totalPoints: number;
  attempts: AttemptRecord[];
  weaknessReport: WeaknessReportData | null;
}

function loadLocalAiQuestions(): TkaQuestion[] {
  try {
    const raw = window.localStorage.getItem(AI_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 120) : [];
  } catch {
    return [];
  }
}

function computePointsFromAttempts(list: AttemptRecord[]): number {
  const curatedMap = new Map(TKA_QUESTIONS.map((q) => [q.id, q.points]));
  return list.reduce((sum, att) => {
    if (!att.isCorrect) return sum;
    if (typeof att.pointsEarned === 'number' && att.pointsEarned > 0) {
      return sum + Math.round(att.pointsEarned);
    }
    return sum + (curatedMap.get(att.questionId) ?? 20);
  }, 0);
}

function loadLocalSnapshot(): LocalSnapshot {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return {
        examDate: TKA_TARGET_DATE,
        city: '',
        cityLocked: false,
        currentStreak: 0,
        longestStreak: 0,
        lastStudyDate: '',
        recentActiveDates: [],
        totalPoints: 0,
        attempts: [],
        weaknessReport: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    const parsedAttempts = Array.isArray(parsed.attempts) ? parsed.attempts.slice(0, 100) : [];
    const rawPoints = typeof parsed.totalPoints === 'number' ? parsed.totalPoints : 0;
    const effectivePoints =
      rawPoints > 0 ? rawPoints : computePointsFromAttempts(parsedAttempts);
    const parsedCity = typeof parsed.city === 'string' ? parsed.city.trim().slice(0, 60) : '';
    const parsedCityLocked = Boolean(parsed.cityLocked) || parsedCity.length >= 2;
    return {
      examDate:
        typeof parsed.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate)
          ? parsed.examDate
          : TKA_TARGET_DATE,
      city: parsedCity,
      cityLocked: parsedCityLocked,
      currentStreak: typeof parsed.currentStreak === 'number' ? parsed.currentStreak : 0,
      longestStreak: typeof parsed.longestStreak === 'number' ? parsed.longestStreak : 0,
      lastStudyDate: typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : '',
      recentActiveDates: Array.isArray(parsed.recentActiveDates)
        ? parsed.recentActiveDates.slice(-7)
        : [],
      totalPoints: effectivePoints,
      attempts: parsedAttempts,
      weaknessReport: parsed.weaknessReport ?? null,
    };
  } catch {
    return {
      examDate: TKA_TARGET_DATE,
      city: '',
      cityLocked: false,
      currentStreak: 0,
      longestStreak: 0,
      lastStudyDate: '',
      recentActiveDates: [],
      totalPoints: 0,
      attempts: [],
      weaknessReport: null,
    };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncLoading, setSyncLoading] = useState(false);
  const [cloudDataLoaded, setCloudDataLoaded] = useState(false);
  const [gpsModalOpen, setGpsModalOpen] = useState(false);

  // Local fallback snapshot (used immediately before login)
  const initialLocal = useMemo(() => loadLocalSnapshot(), []);

  const [profile, setProfile] = useState<UserProfileData>({
    uid: 'local',
    displayName: 'Pelajar TKA',
    email: '',
    examDate: initialLocal.examDate,
    city: initialLocal.city,
    cityLocked: initialLocal.cityLocked,
    currentStreak: initialLocal.currentStreak,
    longestStreak: initialLocal.longestStreak,
    lastStudyDate: initialLocal.lastStudyDate,
    recentActiveDates: initialLocal.recentActiveDates,
    totalAnswered: initialLocal.attempts.length,
    totalCorrect: initialLocal.attempts.filter((a) => a.isCorrect).length,
    totalPoints: initialLocal.totalPoints,
  });

  const [attempts, setAttempts] = useState<AttemptRecord[]>(initialLocal.attempts);
  const [weaknessReport, setWeaknessReport] = useState<WeaknessReportData | null>(
    initialLocal.weaknessReport
  );
  const [analyzingWeakness, setAnalyzingWeakness] = useState(false);
  const [weaknessError, setWeaknessError] = useState<string | null>(null);

  // Shared AI question bank & online leaderboard state
  const [aiQuestions, setAiQuestions] = useState<TkaQuestion[]>(() => loadLocalAiQuestions());
  const [generatingBatch, setGeneratingBatch] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntryData[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  // Practice & Tutor state
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'semua'>('semua');
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [activeQuestionId, setActiveQuestionId] = useState<string>(TKA_QUESTIONS[0].id);
  const [draftSelections, setDraftSelections] = useState<Record<string, string[]>>({});
  const [savedAnswers, setSavedAnswers] = useState<Record<string, SavedQuestionState>>(() => {
    const map: Record<string, SavedQuestionState> = {};
    for (const att of initialLocal.attempts) {
      if (!map[att.questionId]) {
        map[att.questionId] = {
          selectedOptionIds: att.selectedOptionIds,
          isCorrect: att.isCorrect,
        };
      }
    }
    return map;
  });
  const [chatHistory, setChatHistory] = useState<Record<string, TutorMessage[]>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dailyGoal, setDailyGoal] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(DAILY_GOAL_KEY));
      return saved === 3 || saved === 5 || saved === 10 ? saved : 5;
    } catch {
      return 5;
    }
  });
  const [celebration, setCelebration] = useState<{
    visible: boolean;
    isCorrect: boolean;
    streakUpdated: boolean;
    currentStreak: number;
    pointsEarned: number;
    burstKey: number;
  }>({
    visible: false,
    isCorrect: false,
    streakUpdated: false,
    currentStreak: 0,
    pointsEarned: 0,
    burstKey: 0,
  });

  const handleChangeDailyGoal = (goal: number) => {
    setDailyGoal(goal);
    try {
      window.localStorage.setItem(DAILY_GOAL_KEY, String(goal));
    } catch {
      // ignore storage error
    }
  };

  // Persist local snapshot when guest
  useEffect(() => {
    if (user) return;
    try {
      const payload: LocalSnapshot = {
        examDate: profile.examDate,
        city: profile.city,
        cityLocked: profile.cityLocked,
        currentStreak: profile.currentStreak,
        longestStreak: profile.longestStreak,
        lastStudyDate: profile.lastStudyDate,
        recentActiveDates: profile.recentActiveDates,
        totalPoints: profile.totalPoints,
        attempts: attempts.slice(0, 100),
        weaknessReport,
      };
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [user, profile, attempts, weaknessReport]);

  // Persist AI questions cache locally
  useEffect(() => {
    try {
      window.localStorage.setItem(AI_QUESTIONS_KEY, JSON.stringify(aiQuestions.slice(0, 120)));
    } catch {
      // ignore storage errors
    }
  }, [aiQuestions]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setCloudDataLoaded(true);
      } else {
        setCloudDataLoaded(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load Firestore data once authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    const uid = user.uid;

    async function loadCloudData() {
      setSyncLoading(true);
      setAuthError(null);
      try {
        const userRef = doc(db, 'users', uid);
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }

        let loadedProfile: UserProfileData;
        if (!userSnap.exists()) {
          const cleanName = (user!.displayName || user!.email?.split('@')[0] || 'Pelajar TKA').slice(
            0,
            100
          );
          const cleanEmail = (user!.email || '').slice(0, 150);
          try {
            await setDoc(userRef, {
              uid,
              displayName: cleanName,
              email: cleanEmail,
              examDate: TKA_TARGET_DATE,
              city: '',
              cityLocked: false,
              currentStreak: 0,
              longestStreak: 0,
              lastStudyDate: '',
              recentActiveDates: [],
              totalAnswered: 0,
              totalCorrect: 0,
              totalPoints: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
          }
          loadedProfile = {
            uid,
            displayName: cleanName,
            email: cleanEmail,
            examDate: TKA_TARGET_DATE,
            city: '',
            cityLocked: false,
            currentStreak: 0,
            longestStreak: 0,
            lastStudyDate: '',
            recentActiveDates: [],
            totalAnswered: 0,
            totalCorrect: 0,
            totalPoints: 0,
          };
        } else {
          const d = userSnap.data();
          const savedCity = String(d.city || '').trim().slice(0, 60);
          loadedProfile = {
            uid,
            displayName: String(d.displayName || 'Pelajar TKA'),
            email: String(d.email || ''),
            examDate: String(d.examDate || TKA_TARGET_DATE),
            city: savedCity,
            cityLocked: Boolean(d.cityLocked) || savedCity.length >= 2,
            currentStreak: Number(d.currentStreak || 0),
            longestStreak: Number(d.longestStreak || 0),
            lastStudyDate: String(d.lastStudyDate || ''),
            recentActiveDates: Array.isArray(d.recentActiveDates) ? d.recentActiveDates : [],
            totalAnswered: Number(d.totalAnswered || 0),
            totalCorrect: Number(d.totalCorrect || 0),
            totalPoints: Number(d.totalPoints || 0),
          };
        }

        // Load saved attempts (bounded, scoped with uid filter to match security rule)
        let loadedAttempts: AttemptRecord[] = [];
        try {
          const q = query(
            collection(db, 'users', uid, 'attempts'),
            where('uid', '==', uid),
            limit(100)
          );
          const snap = await getDocs(q);
          loadedAttempts = snap.docs
            .map((docItem) => {
              const ad = docItem.data();
              const ts = ad.savedAt?.toMillis ? ad.savedAt.toMillis() : Date.now();
              return {
                id: docItem.id,
                uid: String(ad.uid),
                questionId: String(ad.questionId),
                subject: ad.subject === 'matematika' ? 'matematika' : 'bahasa_indonesia',
                topic: String(ad.topic),
                selectedOptionIds: Array.isArray(ad.selectedOptionIds)
                  ? ad.selectedOptionIds.map(String)
                  : [],
                isCorrect: Boolean(ad.isCorrect),
                difficulty: typeof ad.difficulty === 'number' ? ad.difficulty : undefined,
                pointsEarned: typeof ad.pointsEarned === 'number' ? ad.pointsEarned : undefined,
                savedAtMs: ts,
              } as AttemptRecord;
            })
            .sort((a, b) => b.savedAtMs - a.savedAtMs);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/attempts`);
        }

        // Load latest weakness report
        let loadedReport: WeaknessReportData | null = null;
        try {
          const reportSnap = await getDoc(doc(db, 'users', uid, 'reports', 'latest'));
          if (reportSnap.exists()) {
            const rd = reportSnap.data();
            loadedReport = {
              summary: String(rd.summary || ''),
              weakestTopics: Array.isArray(rd.weakestTopics) ? rd.weakestTopics.map(String) : [],
              recommendedTopic: String(rd.recommendedTopic || ''),
              recommendedSubject:
                rd.recommendedSubject === 'bahasa_indonesia' ||
                rd.recommendedSubject === 'matematika' ||
                rd.recommendedSubject === 'semua'
                  ? rd.recommendedSubject
                  : 'semua',
              recommendedAction: String(rd.recommendedAction || ''),
              studyTip: String(rd.studyTip || ''),
              generatedAtMs: rd.generatedAt?.toMillis ? rd.generatedAt.toMillis() : Date.now(),
            };
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/reports/latest`);
        }

        // Backfill totalPoints for accounts that answered questions before the points update
        const backfilledPoints = computePointsFromAttempts(loadedAttempts);
        const shouldBackfillPoints =
          loadedProfile.totalPoints === 0 && backfilledPoints > 0;
        if (shouldBackfillPoints) {
          loadedProfile = { ...loadedProfile, totalPoints: backfilledPoints };
          try {
            await updateDoc(userRef, {
              totalPoints: backfilledPoints,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            console.warn('Gagal menyinkronkan poin lama:', err);
          }
        }

        // Keep leaderboard in sync on login/reload whenever user already has answered questions
        if (
          user!.emailVerified &&
          (loadedProfile.totalAnswered > 0 || loadedProfile.totalPoints > 0)
        ) {
          const cleanName =
            (loadedProfile.displayName || 'Pelajar TKA').trim().slice(0, 60) || 'Pelajar TKA';
          const safeAnswered = Math.max(0, Math.round(loadedProfile.totalAnswered));
          const safeCorrect = Math.max(
            0,
            Math.min(safeAnswered, Math.round(loadedProfile.totalCorrect))
          );
          const safePoints = Math.max(0, Math.round(loadedProfile.totalPoints));
          const safeStreak = Math.max(0, Math.round(loadedProfile.currentStreak));
          const cleanCity = (loadedProfile.city || '').trim().slice(0, 60);
          const lbRef = doc(db, 'leaderboard', uid);

          try {
            const lbSnap = await getDoc(lbRef);
            if (!lbSnap.exists()) {
              await setDoc(lbRef, {
                uid,
                displayName: cleanName,
                city: cleanCity,
                cityLocked: cleanCity.length >= 2,
                isPublic: true,
                totalPoints: safePoints,
                totalAnswered: safeAnswered,
                totalCorrect: safeCorrect,
                currentStreak: safeStreak,
                updatedAt: serverTimestamp(),
              });
            } else {
              const existingLb = lbSnap.data();
              const lbAlreadyLocked =
                Boolean(existingLb.cityLocked) ||
                (typeof existingLb.city === 'string' && existingLb.city.trim().length > 0);
              const lbUpdate: Record<string, unknown> = {
                displayName: cleanName,
                totalPoints: safePoints,
                totalAnswered: safeAnswered,
                totalCorrect: safeCorrect,
                currentStreak: safeStreak,
                updatedAt: serverTimestamp(),
              };
              if (!lbAlreadyLocked && cleanCity.length >= 2) {
                lbUpdate.city = cleanCity;
                lbUpdate.cityLocked = true;
              }
              await updateDoc(lbRef, lbUpdate);
            }

            if (!cancelled) {
              setLeaderboardEntries((prev) => {
                const others = prev.filter((item) => item.uid !== uid);
                return [
                  ...others,
                  {
                    uid,
                    displayName: cleanName,
                    city: cleanCity,
                    cityLocked: cleanCity.length >= 2,
                    totalPoints: safePoints,
                    totalAnswered: safeAnswered,
                    totalCorrect: safeCorrect,
                    currentStreak: safeStreak,
                    updatedAtMs: Date.now(),
                  },
                ].sort(
                  (a, b) =>
                    b.totalPoints - a.totalPoints ||
                    b.currentStreak - a.currentStreak ||
                    b.totalCorrect - a.totalCorrect
                );
              });
            }
          } catch (err) {
            console.warn('Gagal menyinkronkan entri leaderboard saat memuat:', err);
          }
        }

        if (!cancelled) {
          setProfile(loadedProfile);
          setAttempts(loadedAttempts);
          setWeaknessReport(loadedReport);
          const savedMap: Record<string, SavedQuestionState> = {};
          for (const att of loadedAttempts) {
            if (!savedMap[att.questionId]) {
              savedMap[att.questionId] = {
                selectedOptionIds: att.selectedOptionIds,
                isCorrect: att.isCorrect,
              };
            }
          }
          setSavedAnswers(savedMap);
        }
      } catch (err) {
        if (!cancelled) {
          setAuthError(
            err instanceof Error ? 'Gagal menyinkronkan data cloud. Coba muat ulang.' : 'Error.'
          );
        }
      } finally {
        if (!cancelled) {
          setSyncLoading(false);
          setCloudDataLoaded(true);
        }
      }
    }

    void loadCloudData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Auto-prompt Android-style GPS permission once per session if city is not yet locked
  useEffect(() => {
    if (!authReady || syncLoading || !cloudDataLoaded) return;
    if (profile.cityLocked || profile.city.trim().length > 0) return;
    try {
      if (window.sessionStorage.getItem(GPS_PROMPT_DISMISSED_KEY) === '1') return;
    } catch {
      // ignore storage errors
    }
    const timer = window.setTimeout(() => {
      setGpsModalOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [authReady, syncLoading, cloudDataLoaded, profile.cityLocked, profile.city]);

  const fetchSharedQuestions = useCallback(async () => {
    try {
      const q = query(collection(db, 'questions'), where('isPublic', '==', true), limit(120));
      const snap = await getDocs(q);
      const cloudQuestions: TkaQuestion[] = [];
      for (const docItem of snap.docs) {
        const d = docItem.data();
        const rawDiff = Number(d.difficulty || 3);
        const diff = Math.max(1, Math.min(5, Math.round(rawDiff))) as DifficultyLevel;
        const stimulus: StimulusBlock | undefined =
          Array.isArray(d.stimulusParagraphs) && d.stimulusParagraphs.length > 0
            ? {
                title: String(d.stimulusTitle || 'Bacaan Pendukung'),
                kind: 'teks',
                paragraphs: d.stimulusParagraphs.map(String),
              }
            : undefined;
        const rawOptions = Array.isArray(d.options) ? d.options : [];
        const options = rawOptions
          .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
          .map((o, idx) => ({
            id: String(o.id || String.fromCharCode(97 + idx)),
            label: String(o.label || String.fromCharCode(65 + idx)),
            text: String(o.text || ''),
          }));
        if (options.length < 2) continue;

        cloudQuestions.push({
          id: String(d.id || docItem.id),
          subject: d.subject === 'matematika' ? 'matematika' : 'bahasa_indonesia',
          subjectLabel: String(
            d.subjectLabel || (d.subject === 'matematika' ? 'Matematika' : 'Bahasa Indonesia')
          ),
          topic: String(d.topic || 'Penalaran'),
          cognitiveLevel: String(d.cognitiveLevel || 'Analisis'),
          type: d.type === 'multiple' ? 'multiple' : 'single',
          difficulty: diff,
          points: Number(d.points || getPointsForDifficulty(diff)),
          dateKey: typeof d.dateKey === 'string' ? d.dateKey : undefined,
          isAiGenerated: true,
          stimulus,
          prompt: String(d.prompt || ''),
          options,
          correctOptionIds: Array.isArray(d.correctOptionIds)
            ? d.correctOptionIds.map(String)
            : [options[0].id],
          explanation: String(d.explanation || ''),
          conceptSummary: String(d.conceptSummary || ''),
        });
      }

      if (cloudQuestions.length > 0) {
        setAiQuestions((prev) => {
          const map = new Map<string, TkaQuestion>();
          for (const qItem of [...cloudQuestions, ...prev]) {
            map.set(qItem.id, qItem);
          }
          return Array.from(map.values()).slice(0, 150);
        });
      }
    } catch (err) {
      // Keep local cache available if offline or unconfigured
      console.warn('Gagal memuat bank soal bersama:', err);
    }
  }, []);

  const fetchLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const q = query(collection(db, 'leaderboard'), where('isPublic', '==', true), limit(50));
      const snap = await getDocs(q);
      const list: LeaderboardEntryData[] = snap.docs.map((docItem) => {
        const d = docItem.data();
        const cityStr = String(d.city || '').trim().slice(0, 60);
        return {
          uid: String(d.uid || docItem.id),
          displayName: String(d.displayName || 'Pelajar TKA'),
          city: cityStr,
          cityLocked: Boolean(d.cityLocked) || cityStr.length >= 2,
          totalPoints: Number(d.totalPoints || 0),
          totalAnswered: Number(d.totalAnswered || 0),
          totalCorrect: Number(d.totalCorrect || 0),
          currentStreak: Number(d.currentStreak || 0),
          updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : 0,
        };
      });
      list.sort(
        (a, b) =>
          b.totalPoints - a.totalPoints ||
          b.currentStreak - a.currentStreak ||
          b.totalCorrect - a.totalCorrect
      );
      setLeaderboardEntries(list);
    } catch (err) {
      console.warn('Gagal memuat ranking online:', err);
      setLeaderboardError('Gagal memuat papan peringkat online. Coba segarkan kembali.');
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSharedQuestions();
    void fetchLeaderboard();
  }, [fetchSharedQuestions, fetchLeaderboard]);

  const syncLeaderboardEntry = useCallback(
    async (
      currentUser: User,
      displayName: string,
      totalPoints: number,
      totalAnswered: number,
      totalCorrect: number,
      currentStreak: number,
      city: string
    ) => {
      if (!currentUser.emailVerified) return;
      const cleanName = (displayName || 'Pelajar TKA').trim().slice(0, 60) || 'Pelajar TKA';
      const cleanCity = (city || '').trim().slice(0, 60);
      const entryRef = doc(db, 'leaderboard', currentUser.uid);
      const safePoints = Math.max(0, Math.round(totalPoints));
      const safeAnswered = Math.max(0, Math.round(totalAnswered));
      const safeCorrect = Math.max(0, Math.min(safeAnswered, Math.round(totalCorrect)));
      const safeStreak = Math.max(0, Math.round(currentStreak));

      try {
        const existingSnap = await getDoc(entryRef);
        if (!existingSnap.exists()) {
          await setDoc(entryRef, {
            uid: currentUser.uid,
            displayName: cleanName,
            city: cleanCity,
            cityLocked: cleanCity.length >= 2,
            isPublic: true,
            totalPoints: safePoints,
            totalAnswered: safeAnswered,
            totalCorrect: safeCorrect,
            currentStreak: safeStreak,
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingData = existingSnap.data();
          const alreadyLocked =
            Boolean(existingData.cityLocked) ||
            (typeof existingData.city === 'string' && existingData.city.trim().length > 0);
          const updatePayload: Record<string, unknown> = {
            displayName: cleanName,
            totalPoints: safePoints,
            totalAnswered: safeAnswered,
            totalCorrect: safeCorrect,
            currentStreak: safeStreak,
            updatedAt: serverTimestamp(),
          };
          if (!alreadyLocked && cleanCity.length >= 2) {
            updatePayload.city = cleanCity;
            updatePayload.cityLocked = true;
          }
          await updateDoc(entryRef, updatePayload);
        }

        setLeaderboardEntries((prev) => {
          const filtered = prev.filter((item) => item.uid !== currentUser.uid);
          const nextEntry: LeaderboardEntryData = {
            uid: currentUser.uid,
            displayName: cleanName,
            city: cleanCity,
            cityLocked: cleanCity.length >= 2,
            totalPoints: safePoints,
            totalAnswered: safeAnswered,
            totalCorrect: safeCorrect,
            currentStreak: safeStreak,
            updatedAtMs: Date.now(),
          };
          return [...filtered, nextEntry].sort(
            (a, b) =>
              b.totalPoints - a.totalPoints ||
              b.currentStreak - a.currentStreak ||
              b.totalCorrect - a.totalCorrect
          );
        });
      } catch (err) {
        console.warn('Gagal menyinkronkan ranking:', err);
        setLeaderboardError('Gagal menyimpan skor ke papan peringkat online. Coba lagi.');
      }
    },
    []
  );

  const allQuestions = useMemo(() => {
    const map = new Map<string, TkaQuestion>();
    for (const q of TKA_QUESTIONS) map.set(q.id, q);
    for (const q of aiQuestions) {
      if (!map.has(q.id)) map.set(q.id, q);
    }
    return Array.from(map.values());
  }, [aiQuestions]);

  const dailyGeneratedCount = useMemo(() => {
    const todayKey = getLocalDateKey();
    return aiQuestions.filter((q) => q.dateKey === todayKey).length;
  }, [aiQuestions]);

  const topicStats = useMemo(() => computeTopicStats(attempts), [attempts]);

  const todayAnswered = useMemo(() => {
    const todayKey = getLocalDateKey();
    return attempts.filter((att) => getLocalDateKey(new Date(att.savedAtMs)) === todayKey).length;
  }, [attempts]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Gagal masuk dengan Google. Pastikan popup diizinkan browser.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    const snap = loadLocalSnapshot();
    setProfile({
      uid: 'local',
      displayName: 'Pelajar TKA',
      email: '',
      examDate: snap.examDate,
      city: snap.city,
      cityLocked: snap.cityLocked,
      currentStreak: snap.currentStreak,
      longestStreak: snap.longestStreak,
      lastStudyDate: snap.lastStudyDate,
      recentActiveDates: snap.recentActiveDates,
      totalAnswered: snap.attempts.length,
      totalCorrect: snap.attempts.filter((a) => a.isCorrect).length,
      totalPoints: snap.totalPoints,
    });
    setAttempts(snap.attempts);
    setWeaknessReport(snap.weaknessReport);
  };

  const handleGenerateMore = async (subject: SubjectId | 'semua') => {
    if (generatingBatch) return;
    setGeneratingBatch(true);
    setGenerateError(null);
    const todayKey = getLocalDateKey();

    try {
      const response = await fetch('/api/ai/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: 10,
          subject,
          dateKey: todayKey,
          existingCount: dailyGeneratedCount,
        }),
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data?.questions)) {
        throw new Error(data?.error || 'Gagal membuat soal AI baru.');
      }

      const incoming = data.questions as TkaQuestion[];
      const validIncoming: TkaQuestion[] = [];
      for (const rawQ of incoming) {
        const cleanId = sanitizeId(String(rawQ.id || `ai_${Date.now()}`)).slice(0, 64);
        const prompt = String(rawQ.prompt || '').trim().slice(0, 1200);
        const options = Array.isArray(rawQ.options) ? rawQ.options.slice(0, 5) : [];
        if (prompt.length < 10 || options.length < 2) continue;

        const diff = Math.max(1, Math.min(5, Math.round(Number(rawQ.difficulty || 3)))) as DifficultyLevel;
        const points = Math.max(10, Math.min(100, Math.round(Number(rawQ.points || getPointsForDifficulty(diff)))));
        const subjectVal: SubjectId =
          rawQ.subject === 'matematika' ? 'matematika' : 'bahasa_indonesia';
        const qItem: TkaQuestion = {
          ...rawQ,
          id: cleanId,
          subject: subjectVal,
          subjectLabel: subjectVal === 'matematika' ? 'Matematika' : 'Bahasa Indonesia',
          topic: String(rawQ.topic || 'Penalaran').slice(0, 80),
          cognitiveLevel: String(rawQ.cognitiveLevel || 'Analisis').slice(0, 100),
          type: rawQ.type === 'multiple' ? 'multiple' : 'single',
          difficulty: diff,
          points,
          dateKey: todayKey,
          isAiGenerated: true,
          prompt,
          options,
          correctOptionIds:
            Array.isArray(rawQ.correctOptionIds) && rawQ.correctOptionIds.length > 0
              ? rawQ.correctOptionIds.slice(0, 5).map((cid) => String(cid).slice(0, 16))
              : [String(options[0].id).slice(0, 16)],
          conceptSummary: String(rawQ.conceptSummary || '').slice(0, 600),
          explanation: String(rawQ.explanation || '').slice(0, 1200),
        };
        validIncoming.push(qItem);
      }

      if (validIncoming.length === 0) {
        throw new Error('Tidak ada soal valid yang berhasil dibuat. Coba lagi.');
      }

      setAiQuestions((prev) => {
        const map = new Map<string, TkaQuestion>();
        for (const item of [...validIncoming, ...prev]) {
          map.set(item.id, item);
        }
        return Array.from(map.values()).slice(0, 150);
      });

      // Persist to shared Firestore bank when signed in with verified email
      if (user && user.emailVerified) {
        await Promise.allSettled(
          validIncoming.map(async (qItem) => {
            const payload: Record<string, unknown> = {
              id: qItem.id,
              subject: qItem.subject,
              subjectLabel: qItem.subjectLabel.slice(0, 40),
              topic: qItem.topic.slice(0, 80),
              cognitiveLevel: qItem.cognitiveLevel.slice(0, 100),
              type: qItem.type,
              difficulty: qItem.difficulty,
              points: qItem.points,
              dateKey: todayKey,
              isPublic: true,
              prompt: qItem.prompt,
              options: qItem.options,
              correctOptionIds: qItem.correctOptionIds,
              conceptSummary: qItem.conceptSummary,
              explanation: qItem.explanation,
              createdBy: user.uid,
              createdAt: serverTimestamp(),
            };
            if (qItem.stimulus?.paragraphs && qItem.stimulus.paragraphs.length > 0) {
              payload.stimulusTitle = String(qItem.stimulus.title || 'Bacaan Pendukung').slice(0, 160);
              payload.stimulusParagraphs = qItem.stimulus.paragraphs
                .slice(0, 5)
                .map((p) => String(p).slice(0, 1200));
            }
            await setDoc(doc(db, 'questions', qItem.id), payload);
          })
        );
      }
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'Gagal menghubungi generator soal AI.');
    } finally {
      setGeneratingBatch(false);
    }
  };

  const handleStartPractice = (subject: SubjectId | 'semua', topic?: string) => {
    const cleanTopic = topic && topic.trim().length > 0 ? topic : null;
    setSubjectFilter(subject);
    setTopicFilter(cleanTopic);

    const matching = allQuestions.filter((q) => {
      if (subject !== 'semua' && q.subject !== subject) return false;
      if (cleanTopic && q.topic.toLowerCase() !== cleanTopic.toLowerCase()) return false;
      return true;
    });
    const pool = matching.length > 0 ? matching : allQuestions;
    const firstUnsaved = pool.find((q) => !savedAnswers[q.id]) ?? pool[0];
    setActiveQuestionId(firstUnsaved.id);
    setActiveTab('practice');
  };

  const handleToggleOption = (question: TkaQuestion, optionId: string) => {
    if (savedAnswers[question.id]) return;
    setDraftSelections((prev) => {
      const current = prev[question.id] ?? [];
      if (question.type === 'single') {
        return { ...prev, [question.id]: [optionId] };
      }
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [question.id]: next };
    });
  };

  const handleSaveAnswer = async (question: TkaQuestion) => {
    const selected = draftSelections[question.id] ?? [];
    if (selected.length === 0 || savedAnswers[question.id] || savingId) return;

    const isCorrect = evaluateAnswer(question, selected);
    const pointsEarned = isCorrect ? Math.max(0, Math.round(question.points)) : 0;
    const difficultyInt = Math.max(1, Math.min(5, Math.round(question.difficulty)));
    const todayKey = getLocalDateKey();
    const nextStreakInfo = computeNextStreak(
      profile.currentStreak,
      profile.longestStreak,
      profile.lastStudyDate,
      profile.recentActiveDates,
      todayKey
    );
    const nextTotalAnswered = profile.totalAnswered + 1;
    const nextTotalCorrect = profile.totalCorrect + (isCorrect ? 1 : 0);
    const nextTotalPoints = profile.totalPoints + pointsEarned;
    const attemptId = sanitizeId(`${question.id}_${Date.now()}`);

    setSavingId(question.id);
    try {
      if (user) {
        const attemptPath = `users/${user.uid}/attempts/${attemptId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'attempts', attemptId), {
            uid: user.uid,
            questionId: sanitizeId(question.id).slice(0, 64),
            subject: question.subject,
            topic: question.topic.slice(0, 80),
            selectedOptionIds: selected.slice(0, 6),
            isCorrect,
            difficulty: difficultyInt,
            pointsEarned: Math.min(100, pointsEarned),
            savedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, attemptPath);
        }

        try {
          await updateDoc(doc(db, 'users', user.uid), {
            currentStreak: nextStreakInfo.currentStreak,
            longestStreak: nextStreakInfo.longestStreak,
            lastStudyDate: nextStreakInfo.lastStudyDate,
            recentActiveDates: nextStreakInfo.recentActiveDates,
            totalAnswered: nextTotalAnswered,
            totalCorrect: nextTotalCorrect,
            totalPoints: nextTotalPoints,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }

        void syncLeaderboardEntry(
          user,
          profile.displayName,
          nextTotalPoints,
          nextTotalAnswered,
          nextTotalCorrect,
          nextStreakInfo.currentStreak,
          profile.city
        );
      }

      const newAttempt: AttemptRecord = {
        id: attemptId,
        uid: user?.uid || 'local',
        questionId: question.id,
        subject: question.subject,
        topic: question.topic,
        selectedOptionIds: selected,
        isCorrect,
        difficulty: difficultyInt,
        pointsEarned,
        savedAtMs: Date.now(),
      };

      setSavedAnswers((prev) => ({
        ...prev,
        [question.id]: { selectedOptionIds: selected, isCorrect },
      }));
      setAttempts((prev) => [newAttempt, ...prev].slice(0, 100));
      setProfile((prev) => ({
        ...prev,
        currentStreak: nextStreakInfo.currentStreak,
        longestStreak: nextStreakInfo.longestStreak,
        lastStudyDate: nextStreakInfo.lastStudyDate,
        recentActiveDates: nextStreakInfo.recentActiveDates,
        totalAnswered: nextTotalAnswered,
        totalCorrect: nextTotalCorrect,
        totalPoints: nextTotalPoints,
      }));

      const streakUpdated = nextStreakInfo.lastStudyDate !== profile.lastStudyDate;
      const nextBurstKey = Date.now();
      setCelebration({
        visible: true,
        isCorrect,
        streakUpdated,
        currentStreak: nextStreakInfo.currentStreak,
        pointsEarned,
        burstKey: nextBurstKey,
      });
      window.setTimeout(() => {
        setCelebration((curr) =>
          curr.burstKey === nextBurstKey ? { ...curr, visible: false } : curr
        );
      }, 2400);
    } finally {
      setSavingId(null);
    }
  };

  const handleResetSessionQuestion = (questionId: string) => {
    setSavedAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setDraftSelections((prev) => ({ ...prev, [questionId]: [] }));
  };

  const handleAddChatMessage = useCallback((questionId: string, msg: TutorMessage) => {
    setChatHistory((prev) => ({
      ...prev,
      [questionId]: [...(prev[questionId] ?? []), msg].slice(-40),
    }));
  }, []);

  const handleRunWeaknessAnalysis = async () => {
    if (analyzingWeakness || attempts.length === 0) return;
    setAnalyzingWeakness(true);
    setWeaknessError(null);

    try {
      const response = await fetch('/api/ai/weakness-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicStats,
          totalAnswered: profile.totalAnswered,
          totalCorrect: profile.totalCorrect,
          daysRemaining: getDaysRemaining(profile.examDate),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Gagal menjalankan analisis kelemahan AI.');
      }

      const reportData: WeaknessReportData = {
        summary: data.summary,
        weakestTopics: data.weakestTopics,
        recommendedTopic: data.recommendedTopic,
        recommendedSubject: data.recommendedSubject,
        recommendedAction: data.recommendedAction,
        studyTip: data.studyTip,
        generatedAtMs: Date.now(),
      };

      if (user) {
        const reportRef = doc(db, 'users', user.uid, 'reports', 'latest');
        try {
          if (weaknessReport) {
            await updateDoc(reportRef, {
              summary: reportData.summary.slice(0, 1200),
              weakestTopics: reportData.weakestTopics.slice(0, 5),
              recommendedTopic: reportData.recommendedTopic.slice(0, 100),
              recommendedSubject: reportData.recommendedSubject,
              recommendedAction: reportData.recommendedAction.slice(0, 600),
              studyTip: reportData.studyTip.slice(0, 500),
              generatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(reportRef, {
              uid: user.uid,
              summary: reportData.summary.slice(0, 1200),
              weakestTopics: reportData.weakestTopics.slice(0, 5),
              recommendedTopic: reportData.recommendedTopic.slice(0, 100),
              recommendedSubject: reportData.recommendedSubject,
              recommendedAction: reportData.recommendedAction.slice(0, 600),
              studyTip: reportData.studyTip.slice(0, 500),
              generatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/reports/latest`);
        }
      }

      setWeaknessReport(reportData);
    } catch (err) {
      setWeaknessError(err instanceof Error ? err.message : 'Gagal menghubungi server AI.');
    } finally {
      setAnalyzingWeakness(false);
    }
  };

  const handleUpdateExamDate = async (newDate: string) => {
    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          examDate: newDate,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
    setProfile((prev) => ({ ...prev, examDate: newDate }));
  };

  const handleOpenGpsModal = () => {
    if (profile.cityLocked || profile.city.trim().length > 0) return;
    setGpsModalOpen(true);
  };

  const handleConfirmLockCity = async (rawCity: string) => {
    if (profile.cityLocked || profile.city.trim().length > 0) return;
    const cleanCity = rawCity.trim().slice(0, 60);
    if (cleanCity.length < 2) return;

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          city: cleanCity,
          cityLocked: true,
          cityLockedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        throw err;
      }

      if (user.emailVerified && (profile.totalAnswered > 0 || profile.totalPoints > 0)) {
        await syncLeaderboardEntry(
          user,
          profile.displayName,
          profile.totalPoints,
          profile.totalAnswered,
          profile.totalCorrect,
          profile.currentStreak,
          cleanCity
        );
      } else {
        setLeaderboardEntries((prev) =>
          prev.map((item) =>
            item.uid === user.uid ? { ...item, city: cleanCity, cityLocked: true } : item
          )
        );
      }
    }

    setProfile((prev) => ({ ...prev, city: cleanCity, cityLocked: true }));
  };

  const activeQuestion =
    allQuestions.find((q) => q.id === activeQuestionId) ?? allQuestions[0];
  const activeSaved = savedAnswers[activeQuestion.id];

  const isAdminUser = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === '#admin') {
        setActiveTab('admin');
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Beranda', icon: Home },
    { id: 'practice', label: 'Latihan', icon: BookOpenCheck },
    { id: 'ranking', label: 'Ranking', icon: Trophy },
    { id: 'tutor', label: 'Tanya AI', icon: MessageSquare },
    { id: 'progress', label: 'Progres', icon: BarChart3 },
    ...(isAdminUser ? [{ id: 'admin' as AppTab, label: 'Admin', icon: Shield }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#0F172A] flex flex-col">
      {/* Desktop Top Bar Contract (3 zones) */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto h-16 px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            SiapTKA
          </button>

          <nav className="flex items-center gap-7">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#0284C7] border-[#0284C7]'
                    : 'text-[#475569] border-transparent hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="h-9 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="h-9 px-4 rounded-xl bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (48px) */}
      <header className="md:hidden sticky top-0 z-30 h-12 px-4 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0] flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          SiapTKA
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          {!user ? (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="h-8 px-3 rounded-lg bg-[#0284C7] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Masuk
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              className="text-xs font-medium text-[#475569] truncate max-w-[120px]"
            >
              {profile.displayName}
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-10">
        {authError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {syncLoading ? (
          <div className="py-16 text-center text-sm text-[#475569]">
            Menyinkronkan progres belajarmu…
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                questions={allQuestions}
                examDate={profile.examDate}
                currentStreak={profile.currentStreak}
                longestStreak={profile.longestStreak}
                recentActiveDates={profile.recentActiveDates}
                totalAnswered={profile.totalAnswered}
                totalCorrect={profile.totalCorrect}
                totalPoints={profile.totalPoints}
                todayAnswered={todayAnswered}
                dailyGoal={dailyGoal}
                dailyGeneratedCount={dailyGeneratedCount}
                generatingBatch={generatingBatch}
                generateError={generateError}
                leaderboardTop={leaderboardEntries}
                currentUid={user?.uid ?? null}
                attempts={attempts}
                topicStats={topicStats}
                weaknessReport={weaknessReport}
                analyzingWeakness={analyzingWeakness}
                weaknessError={weaknessError}
                isSignedIn={Boolean(user)}
                userDisplayName={profile.displayName}
                userPhotoUrl={user?.photoURL ?? null}
                studentId={formatStudentId(user?.uid || 'local')}
                userCity={profile.city}
                cityLocked={profile.cityLocked || profile.city.trim().length > 0}
                onRequestGpsCity={handleOpenGpsModal}
                onChangeDailyGoal={handleChangeDailyGoal}
                onStartPractice={handleStartPractice}
                onGenerateMore={(subj) => void handleGenerateMore(subj)}
                onOpenLeaderboard={() => setActiveTab('ranking')}
                onRunWeaknessAnalysis={() => void handleRunWeaknessAnalysis()}
                onOpenSignIn={() => void handleSignIn()}
              />
            )}

            {activeTab === 'practice' && (
              <PracticeView
                questions={allQuestions}
                dailyGeneratedCount={dailyGeneratedCount}
                generatingBatch={generatingBatch}
                generateError={generateError}
                subjectFilter={subjectFilter}
                topicFilter={topicFilter}
                activeQuestionId={activeQuestionId}
                draftSelections={draftSelections}
                savedAnswers={savedAnswers}
                chatHistory={chatHistory}
                savingId={savingId}
                onGenerateMore={(subj) => void handleGenerateMore(subj)}
                onChangeFilter={(subj, top) => {
                  setSubjectFilter(subj);
                  setTopicFilter(top ?? null);
                  const matching = allQuestions.filter((q) => {
                    if (subj !== 'semua' && q.subject !== subj) return false;
                    if (top && q.topic.toLowerCase() !== top.toLowerCase()) return false;
                    return true;
                  });
                  if (matching.length > 0) setActiveQuestionId(matching[0].id);
                }}
                onSelectQuestion={setActiveQuestionId}
                onToggleOption={handleToggleOption}
                onSaveAnswer={(q) => void handleSaveAnswer(q)}
                onResetSessionQuestion={handleResetSessionQuestion}
                onAddChatMessage={handleAddChatMessage}
              />
            )}

            {activeTab === 'ranking' && (
              <LeaderboardView
                entries={leaderboardEntries}
                loading={leaderboardLoading}
                error={leaderboardError}
                currentUid={user?.uid ?? null}
                currentPoints={profile.totalPoints}
                currentStreak={profile.currentStreak}
                currentAnswered={profile.totalAnswered}
                currentCorrect={profile.totalCorrect}
                currentDisplayName={profile.displayName}
                userCity={profile.city}
                cityLocked={profile.cityLocked || profile.city.trim().length > 0}
                onRequestGpsCity={handleOpenGpsModal}
                onRefresh={() => void fetchLeaderboard()}
                onSignIn={() => void handleSignIn()}
                onStartPractice={() => handleStartPractice('semua')}
              />
            )}

            {activeTab === 'tutor' && (
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,0.7fr)_minmax(0,1.3fr)] gap-5 items-start">
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
                  <div>
                    <h1 className="text-base font-semibold text-[#0F172A]">Pilih Soal untuk Diskusi</h1>
                    <p className="text-xs text-[#475569] mt-0.5">
                      AI terhubung dengan soal pilihanmu dan mengunci kunci jawaban hingga jawaban disimpan.
                    </p>
                  </div>
                  <div className="max-h-[260px] lg:max-h-[calc(100vh-14rem)] overflow-y-auto divide-y divide-slate-100 pr-1">
                    {allQuestions.map((q, idx) => {
                      const isCurrent = q.id === activeQuestion.id;
                      const isDone = Boolean(savedAnswers[q.id]);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setActiveQuestionId(q.id)}
                          className={`w-full text-left py-3 px-2.5 rounded-xl transition-colors cursor-pointer ${
                            isCurrent ? 'bg-sky-50 text-[#0284C7]' : 'hover:bg-slate-50 text-[#0F172A]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold">
                              {idx + 1}. {q.subjectLabel}
                            </span>
                            <span
                              className={`font-medium ${
                                isDone ? 'text-[#059669]' : 'text-[#D97706]'
                              }`}
                            >
                              {isDone ? 'Terbuka' : 'Terkunci'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#475569] line-clamp-2">{q.prompt}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="h-[68vh] lg:h-[calc(100vh-8rem)]">
                  <TutorChatPanel
                    question={activeQuestion}
                    isAnswerSaved={Boolean(activeSaved)}
                    selectedOptionIds={
                      activeSaved?.selectedOptionIds ?? draftSelections[activeQuestion.id] ?? []
                    }
                    messages={chatHistory[activeQuestion.id] ?? []}
                    onAddMessage={handleAddChatMessage}
                  />
                </div>
              </div>
            )}

            {activeTab === 'progress' && (
              <ProgressView
                examDate={profile.examDate}
                currentStreak={profile.currentStreak}
                longestStreak={profile.longestStreak}
                totalAnswered={profile.totalAnswered}
                totalCorrect={profile.totalCorrect}
                totalPoints={profile.totalPoints}
                questions={allQuestions}
                attempts={attempts}
                topicStats={topicStats}
                isSignedIn={Boolean(user)}
                userEmail={profile.email}
                userDisplayName={profile.displayName}
                studentId={formatStudentId(user?.uid || 'local')}
                userCity={profile.city}
                cityLocked={profile.cityLocked || profile.city.trim().length > 0}
                onRequestGpsCity={handleOpenGpsModal}
                onStartTopic={(subj, top) => handleStartPractice(subj, top)}
                onUpdateExamDate={handleUpdateExamDate}
                onSignIn={() => void handleSignIn()}
                onSignOut={() => void handleSignOut()}
              />
            )}

            {activeTab === 'admin' && (
              <AdminPanelView
                isAdmin={isAdminUser}
                aiQuestions={aiQuestions}
                leaderboardEntries={leaderboardEntries}
                onRefreshPublicData={async () => {
                  await Promise.all([fetchSharedQuestions(), fetchLeaderboard()]);
                }}
                onRemoveAiQuestionLocal={(qid) =>
                  setAiQuestions((prev) => prev.filter((item) => item.id !== qid))
                }
                onGoHome={() => {
                  if (window.location.hash === '#admin') {
                    window.history.replaceState(null, '', window.location.pathname);
                  }
                  setActiveTab('home');
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (60px) */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-safe"
      >
        <div className={`grid h-15 items-center ${isAdminUser ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#0284C7]' : 'text-[#475569]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <CelebrationBurst
        visible={celebration.visible}
        isCorrect={celebration.isCorrect}
        streakUpdated={celebration.streakUpdated}
        currentStreak={celebration.currentStreak}
        pointsEarned={celebration.pointsEarned}
        burstKey={celebration.burstKey}
      />

      <GpsPermissionSheet
        open={gpsModalOpen}
        onClose={() => {
          try {
            window.sessionStorage.setItem(GPS_PROMPT_DISMISSED_KEY, '1');
          } catch {
            // ignore storage errors
          }
          setGpsModalOpen(false);
        }}
        onConfirmLockCity={handleConfirmLockCity}
      />

      <OfflineIndicator />
    </div>
  );
}
