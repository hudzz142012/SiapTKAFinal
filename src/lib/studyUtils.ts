import type { SubjectId } from '../shared/questions';

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  examDate: string;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
  recentActiveDates: string[];
  totalAnswered: number;
  totalCorrect: number;
  totalPoints: number;
  city: string;
  cityLocked: boolean;
}

export interface AttemptRecord {
  id: string;
  uid: string;
  questionId: string;
  subject: SubjectId;
  topic: string;
  selectedOptionIds: string[];
  isCorrect: boolean;
  difficulty: number;
  pointsEarned: number;
  savedAtMs: number;
}

export interface LeaderboardEntryData {
  uid: string;
  displayName: string;
  city: string;
  cityLocked?: boolean;
  totalPoints: number;
  totalAnswered: number;
  totalCorrect: number;
  currentStreak: number;
  updatedAtMs: number;
}

export interface WeaknessReportData {
  summary: string;
  weakestTopics: string[];
  recommendedTopic: string;
  recommendedSubject: SubjectId | 'semua';
  recommendedAction: string;
  studyTip: string;
  generatedAtMs: number;
}

export interface TopicStat {
  subject: SubjectId;
  topic: string;
  answered: number;
  correct: number;
  accuracy: number;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDaysRemaining(examDate: string): number {
  const parts = examDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return 0;
  }
  const [year, month, day] = parts;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(year, month - 1, day).getTime();
  const diffDays = Math.ceil((targetMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function formatIndonesianDate(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function computeNextStreak(
  currentStreak: number,
  longestStreak: number,
  lastStudyDate: string,
  recentActiveDates: string[],
  todayKey: string = getLocalDateKey()
) {
  if (lastStudyDate === todayKey) {
    const merged = Array.from(new Set([...recentActiveDates, todayKey])).sort().slice(-7);
    return {
      currentStreak: Math.max(1, currentStreak),
      longestStreak: Math.max(1, longestStreak, currentStreak),
      lastStudyDate: todayKey,
      recentActiveDates: merged,
    };
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  const nextStreak = lastStudyDate === yesterdayKey ? currentStreak + 1 : 1;
  const nextLongest = Math.max(longestStreak, nextStreak);
  const merged = Array.from(new Set([...recentActiveDates, todayKey])).sort().slice(-7);

  return {
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastStudyDate: todayKey,
    recentActiveDates: merged,
  };
}

export function getLastSevenDays(activeDates: string[]): Array<{
  key: string;
  dayLabel: string;
  dayNumber: number;
  active: boolean;
  isToday: boolean;
}> {
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const activeSet = new Set(activeDates);
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  const result = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = getLocalDateKey(d);
    result.push({
      key,
      dayLabel: dayNames[d.getDay()],
      dayNumber: d.getDate(),
      active: activeSet.has(key),
      isToday: key === todayKey,
    });
  }
  return result;
}

export function computeTopicStats(attempts: AttemptRecord[]): TopicStat[] {
  const grouped = new Map<string, { subject: SubjectId; topic: string; answered: number; correct: number }>();

  for (const att of attempts) {
    const key = `${att.subject}::${att.topic}`;
    const existing = grouped.get(key) ?? {
      subject: att.subject,
      topic: att.topic,
      answered: 0,
      correct: 0,
    };
    existing.answered += 1;
    if (att.isCorrect) existing.correct += 1;
    grouped.set(key, existing);
  }

  return Array.from(grouped.values())
    .map((item) => ({
      ...item,
      accuracy: item.answered > 0 ? Math.round((item.correct / item.answered) * 100) : 0,
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered);
}

export function sanitizeId(raw: string, fallback = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function formatStudentId(seed: string): string {
  const clean = seed && seed.trim().length > 0 ? seed.trim() : 'local';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sixDigits = 100000 + ((hash >>> 0) % 900000);
  return `TKA-${sixDigits}`;
}

export function getIndonesianGreeting(date: Date = new Date()): {
  label: string;
  period: 'pagi' | 'siang' | 'sore' | 'malam';
} {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return { label: 'Selamat Pagi', period: 'pagi' };
  if (hour >= 11 && hour < 15) return { label: 'Selamat Siang', period: 'siang' };
  if (hour >= 15 && hour < 18) return { label: 'Selamat Sore', period: 'sore' };
  return { label: 'Selamat Malam', period: 'malam' };
}

export function normalizeCityKey(city: string): string {
  return city
    .trim()
    .toLowerCase()
    .replace(/^(kota|kab\.?|kabupaten)\s+/i, '')
    .replace(/\s+/g, ' ');
}

export const INDONESIAN_CITIES: string[] = [
  'Jakarta Pusat',
  'Jakarta Selatan',
  'Jakarta Timur',
  'Jakarta Barat',
  'Jakarta Utara',
  'Bogor',
  'Depok',
  'Tangerang',
  'Tangerang Selatan',
  'Bekasi',
  'Bandung',
  'Cimahi',
  'Cirebon',
  'Tasikmalaya',
  'Sukabumi',
  'Karawang',
  'Semarang',
  'Surakarta (Solo)',
  'Magelang',
  'Purwokerto',
  'Pekalongan',
  'Tegal',
  'Kudus',
  'Yogyakarta',
  'Sleman',
  'Bantul',
  'Surabaya',
  'Malang',
  'Sidoarjo',
  'Gresik',
  'Kediri',
  'Madiun',
  'Jember',
  'Banyuwangi',
  'Serang',
  'Cilegon',
  'Denpasar',
  'Badung',
  'Mataram',
  'Kupang',
  'Medan',
  'Padang',
  'Pekanbaru',
  'Batam',
  'Palembang',
  'Bandar Lampung',
  'Banda Aceh',
  'Jambi',
  'Bengkulu',
  'Pangkalpinang',
  'Pontianak',
  'Banjarmasin',
  'Samarinda',
  'Balikpapan',
  'Palangkaraya',
  'Makassar',
  'Manado',
  'Palu',
  'Kendari',
  'Gorontalo',
  'Ambon',
  'Ternate',
  'Jayapura',
  'Sorong',
];
