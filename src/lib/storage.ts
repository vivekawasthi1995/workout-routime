import {SessionId, TimerOverrides, WorkoutLogEntry} from '../data/workouts';

const STORAGE_KEYS = {
  HISTORY: 'core15_workout_history_v1',
  OVERRIDES: 'core15_timer_overrides_v1',
  DRAGON_FLAGS: 'core15_include_dragon_flags_v1',
  MUTED: 'core15_audio_muted_v1',
  HAPTICS: 'core15_haptics_enabled_v1',
} as const;

export function loadHistory(): WorkoutLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WorkoutLogEntry =>
        item &&
        typeof item.id === 'string' &&
        (item.sessionId === 'A' || item.sessionId === 'B') &&
        typeof item.completedAt === 'string' &&
        typeof item.elapsedSec === 'number',
    );
  } catch {
    return [];
  }
}

export function saveHistory(entries: WorkoutLogEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(entries.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendWorkoutLog(entry: Omit<WorkoutLogEntry, 'id'>): WorkoutLogEntry[] {
  const current = loadHistory();
  const nextEntry: WorkoutLogEntry = {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };
  const updated = [nextEntry, ...current].slice(0, 60);
  saveHistory(updated);
  return updated;
}

export function clearWorkoutHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
  } catch {
    // Ignore
  }
}

export function getRecommendedSession(history: WorkoutLogEntry[]): SessionId {
  if (history.length === 0) return 'A';
  return history[0].sessionId === 'A' ? 'B' : 'A';
}

export function loadTimerOverrides(): TimerOverrides {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OVERRIDES);
    if (!raw) return {exercises: {}};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {exercises: {}};
    return {
      prepSec: typeof parsed.prepSec === 'number' ? parsed.prepSec : undefined,
      exercises: parsed.exercises && typeof parsed.exercises === 'object' ? parsed.exercises : {},
    };
  } catch {
    return {exercises: {}};
  }
}

export function saveTimerOverrides(overrides: TimerOverrides): void {
  try {
    localStorage.setItem(STORAGE_KEYS.OVERRIDES, JSON.stringify(overrides));
  } catch {
    // Ignore
  }
}

export function loadIncludeDragonFlags(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAGON_FLAGS);
    if (raw === null) return true; // ON by default per spec
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveIncludeDragonFlags(value: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DRAGON_FLAGS, String(value));
  } catch {
    // Ignore
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.MUTED) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(value: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MUTED, String(value));
  } catch {
    // Ignore
  }
}

export function loadHapticsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HAPTICS);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveHapticsEnabled(value: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.HAPTICS, String(value));
  } catch {
    // Ignore
  }
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayDiff(dateKeyA: string, dateKeyB: string): number {
  const a = new Date(`${dateKeyA}T00:00:00`);
  const b = new Date(`${dateKeyB}T00:00:00`);
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

export interface StreakStats {
  currentStreakDays: number;
  sessionsLast7Days: number;
  totalSessions: number;
}

/**
 * Calculates consecutive training streak (allowing today or yesterday as active anchor
 * so a user training daily doesn't see 0 before today's session).
 */
export function computeStreakStats(history: WorkoutLogEntry[]): StreakStats {
  const totalSessions = history.length;
  if (totalSessions === 0) {
    return {currentStreakDays: 0, sessionsLast7Days: 0, totalSessions: 0};
  }

  const now = new Date();
  const todayKey = toLocalDateKey(now.toISOString());
  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const sessionsLast7Days = history.filter(
    (entry) => new Date(entry.completedAt).getTime() >= sevenDaysAgoMs,
  ).length;

  const uniqueDays = Array.from(new Set(history.map((e) => toLocalDateKey(e.completedAt)))).sort(
    (a, b) => (a < b ? 1 : -1),
  );

  const gapFromToday = dayDiff(todayKey, uniqueDays[0]);
  if (gapFromToday > 1) {
    return {currentStreakDays: 0, sessionsLast7Days, totalSessions};
  }

  let streak = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const diff = dayDiff(uniqueDays[i - 1], uniqueDays[i]);
    if (diff === 1) {
      streak += 1;
    } else {
      break;
    }
  }

  return {
    currentStreakDays: streak,
    sessionsLast7Days,
    totalSessions,
  };
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const todayKey = toLocalDateKey(now.toISOString());
  const targetKey = toLocalDateKey(iso);
  const diff = dayDiff(todayKey, targetKey);

  if (diff === 0) {
    return `Today, ${date.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}`;
  }
  if (diff === 1) {
    return 'Yesterday';
  }
  return date.toLocaleDateString([], {month: 'short', day: 'numeric'});
}
