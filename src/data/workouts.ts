export type SessionId = 'A' | 'B';

export type PhaseType = 'PREP' | 'WORK' | 'SWITCH' | 'REST' | 'TRANSITION';

export type UnilateralSide = 'LEFT' | 'RIGHT';

export interface ExerciseConfig {
  id?: string;
  name: string;
  sets: number;
  setsIfDragonFlagOff?: number;
  targetReps: string;
  workSec: number;
  switchSec?: number;
  restSec: number;
  transitionSec: number;
  unilateral: boolean;
  cue: string;
}

export interface SessionConfig {
  id: SessionId;
  title: string;
  estimatedMinutes: number;
  exercises: ExerciseConfig[];
}

export interface WorkoutDataset {
  prepSec: number;
  sessions: Record<SessionId, SessionConfig>;
}

export interface ExerciseTimerOverride {
  workSec?: number;
  restSec?: number;
  switchSec?: number;
  transitionSec?: number;
}

export interface TimerOverrides {
  prepSec?: number;
  exercises: Record<string, ExerciseTimerOverride>;
}

export interface WorkoutLogEntry {
  id: string;
  sessionId: SessionId;
  completedAt: string; // ISO string
  elapsedSec: number;
  totalSets: number;
  exerciseCount: number;
  includedDragonFlags?: boolean;
}

export interface NextPreview {
  exerciseName: string;
  setNumber: number;
  totalSets: number;
  targetReps: string;
  cue: string;
  side?: UnilateralSide;
}

export interface TimelineStep {
  id: string;
  index: number;
  phase: PhaseType;
  side?: UnilateralSide;
  durationSec: number;
  exerciseKey: string;
  exerciseName: string;
  exerciseIndex: number;
  totalExercises: number;
  setNumber: number;
  totalSets: number;
  targetReps: string;
  cue: string;
  nextPreview?: NextPreview;
}

export const PHASE_META: Record<
  PhaseType,
  {
    label: string;
    color: string;
    bgTint: string;
    borderTint: string;
    textClass: string;
  }
> = {
  PREP: {
    label: 'PREP',
    color: '#F59E0B',
    bgTint: 'rgba(245, 158, 11, 0.12)',
    borderTint: 'rgba(245, 158, 11, 0.35)',
    textClass: 'text-amber-400',
  },
  WORK: {
    label: 'WORK',
    color: '#22C55E',
    bgTint: 'rgba(34, 197, 94, 0.12)',
    borderTint: 'rgba(34, 197, 94, 0.35)',
    textClass: 'text-emerald-400',
  },
  SWITCH: {
    label: 'SWITCH SIDES',
    color: '#06B6D4',
    bgTint: 'rgba(6, 182, 212, 0.12)',
    borderTint: 'rgba(6, 182, 212, 0.35)',
    textClass: 'text-cyan-400',
  },
  REST: {
    label: 'REST',
    color: '#38BDF8',
    bgTint: 'rgba(56, 189, 248, 0.12)',
    borderTint: 'rgba(56, 189, 248, 0.35)',
    textClass: 'text-sky-400',
  },
  TRANSITION: {
    label: 'TRANSITION',
    color: '#A855F7',
    bgTint: 'rgba(168, 85, 247, 0.12)',
    borderTint: 'rgba(168, 85, 247, 0.35)',
    textClass: 'text-purple-400',
  },
};

export const WORKOUT_DATA: WorkoutDataset = {
  prepSec: 10,
  sessions: {
    A: {
      id: 'A',
      title: 'Session A: Loaded Flexion & Lateral Power',
      estimatedMinutes: 15,
      exercises: [
        {
          name: 'Kneeling Cable Crunch',
          sets: 3,
          targetReps: '10–12 reps',
          workSec: 45,
          restSec: 45,
          transitionSec: 60,
          unilateral: false,
          cue: 'Lock hips in place. Exhale hard and curl ribs down toward pelvis—no arm pulling.',
        },
        {
          name: 'Straight-Leg Raise',
          sets: 3,
          targetReps: '8–12 reps (3s lower)',
          workSec: 45,
          restSec: 50,
          transitionSec: 60,
          unilateral: false,
          cue: "Captain's Chair or bar. Legs straight, curl tailbone up at top, lower for 3 full seconds.",
        },
        {
          name: 'Copenhagen Plank',
          sets: 3,
          targetReps: '30 sec / side',
          workSec: 30,
          switchSec: 10,
          restSec: 45,
          transitionSec: 0,
          unilateral: true,
          cue: 'Top foot (or knee for scaling) on bench. Drive hips high into a rigid line; zero sag.',
        },
      ],
    },
    B: {
      id: 'B',
      title: 'Session B: Anti-Extension & Oblique Lock',
      estimatedMinutes: 16,
      exercises: [
        {
          id: 'dragon_flag',
          name: 'Dragon Flag (Negatives / Full)',
          sets: 2,
          targetReps: '5–6 slow reps',
          workSec: 35,
          restSec: 60,
          transitionSec: 45,
          unilateral: false,
          cue: 'Upper back anchored on bench. Brace body stiff as a board and lower over 3–4 seconds.',
        },
        {
          id: 'decline_reverse_crunch',
          name: 'Decline Reverse Crunch',
          sets: 2,
          setsIfDragonFlagOff: 3,
          targetReps: '10–12 reps',
          workSec: 45,
          restSec: 45,
          transitionSec: 60,
          unilateral: false,
          cue: 'Exhale and peel tailbone and lower back off the bench; lower one vertebra at a time.',
        },
        {
          name: 'Ab Wheel Rollout',
          sets: 3,
          targetReps: '8–10 reps',
          workSec: 40,
          restSec: 50,
          transitionSec: 60,
          unilateral: false,
          cue: 'Squeeze glutes, tuck ribs down. Pause 1 second at full controlled stretch—never arch lower back.',
        },
        {
          name: 'Half-Kneeling Cable Pallof Press',
          sets: 3,
          targetReps: '8–10 reps / side',
          workSec: 30,
          switchSec: 10,
          restSec: 45,
          transitionSec: 0,
          unilateral: true,
          cue: 'Kneel sideways to cable. Press straight out and hold 2–3 seconds resisting rotation.',
        },
      ],
    },
  },
};

export function getExerciseKey(sessionId: SessionId, exercise: ExerciseConfig): string {
  const slug =
    exercise.id ||
    exercise.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  return `${sessionId}:${slug}`;
}
