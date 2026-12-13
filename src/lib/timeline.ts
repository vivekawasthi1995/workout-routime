import {
  ExerciseConfig,
  SessionId,
  TimelineStep,
  TimerOverrides,
  WORKOUT_DATA,
  getExerciseKey,
} from '../data/workouts';

export interface ResolvedExercise extends ExerciseConfig {
  key: string;
  resolvedSets: number;
  resolvedWorkSec: number;
  resolvedRestSec: number;
  resolvedSwitchSec: number;
  resolvedTransitionSec: number;
}

export function getResolvedExercises(
  sessionId: SessionId,
  includeDragonFlags: boolean,
  overrides: TimerOverrides,
): ResolvedExercise[] {
  const session = WORKOUT_DATA.sessions[sessionId];
  const filtered = session.exercises.filter((ex) => {
    if (sessionId === 'B' && !includeDragonFlags && ex.id === 'dragon_flag') {
      return false;
    }
    return true;
  });

  return filtered.map((ex, idx) => {
    const key = getExerciseKey(sessionId, ex);
    const custom = overrides.exercises[key];
    const resolvedSets =
      sessionId === 'B' && !includeDragonFlags && ex.setsIfDragonFlagOff
        ? ex.setsIfDragonFlagOff
        : ex.sets;
    const isLast = idx === filtered.length - 1;

    return {
      ...ex,
      key,
      resolvedSets,
      resolvedWorkSec: clampSeconds(custom?.workSec ?? ex.workSec, 5, 180),
      resolvedRestSec: clampSeconds(custom?.restSec ?? ex.restSec, 5, 180),
      resolvedSwitchSec: clampSeconds(custom?.switchSec ?? ex.switchSec ?? 10, 3, 60),
      resolvedTransitionSec: isLast
        ? 0
        : clampSeconds(custom?.transitionSec ?? ex.transitionSec, 0, 180),
    };
  });
}

export function compileWorkoutTimeline(
  sessionId: SessionId,
  includeDragonFlags: boolean,
  overrides: TimerOverrides,
): TimelineStep[] {
  const exercises = getResolvedExercises(sessionId, includeDragonFlags, overrides);
  if (exercises.length === 0) return [];

  const prepSec = clampSeconds(overrides.prepSec ?? WORKOUT_DATA.prepSec, 3, 60);
  const rawSteps: Omit<TimelineStep, 'index' | 'id'>[] = [];

  const first = exercises[0];
  rawSteps.push({
    phase: 'PREP',
    durationSec: prepSec,
    exerciseKey: first.key,
    exerciseName: first.name,
    exerciseIndex: 0,
    totalExercises: exercises.length,
    setNumber: 1,
    totalSets: first.resolvedSets,
    targetReps: first.targetReps,
    cue: first.cue,
    nextPreview: {
      exerciseName: first.name,
      setNumber: 1,
      totalSets: first.resolvedSets,
      targetReps: first.targetReps,
      cue: first.cue,
      side: first.unilateral ? 'LEFT' : undefined,
    },
  });

  exercises.forEach((ex, exIdx) => {
    const nextEx = exercises[exIdx + 1];

    for (let setNum = 1; setNum <= ex.resolvedSets; setNum++) {
      const isLastSetOfExercise = setNum === ex.resolvedSets;

      if (ex.unilateral) {
        // LEFT SIDE WORK
        rawSteps.push({
          phase: 'WORK',
          side: 'LEFT',
          durationSec: ex.resolvedWorkSec,
          exerciseKey: ex.key,
          exerciseName: ex.name,
          exerciseIndex: exIdx,
          totalExercises: exercises.length,
          setNumber: setNum,
          totalSets: ex.resolvedSets,
          targetReps: ex.targetReps,
          cue: ex.cue,
          nextPreview: {
            exerciseName: ex.name,
            setNumber: setNum,
            totalSets: ex.resolvedSets,
            targetReps: ex.targetReps,
            cue: ex.cue,
            side: 'RIGHT',
          },
        });

        // SWITCH SIDES
        rawSteps.push({
          phase: 'SWITCH',
          side: 'RIGHT',
          durationSec: ex.resolvedSwitchSec,
          exerciseKey: ex.key,
          exerciseName: ex.name,
          exerciseIndex: exIdx,
          totalExercises: exercises.length,
          setNumber: setNum,
          totalSets: ex.resolvedSets,
          targetReps: ex.targetReps,
          cue: 'Switch sides and lock into position for the right side.',
          nextPreview: {
            exerciseName: ex.name,
            setNumber: setNum,
            totalSets: ex.resolvedSets,
            targetReps: ex.targetReps,
            cue: ex.cue,
            side: 'RIGHT',
          },
        });

        // RIGHT SIDE WORK
        rawSteps.push({
          phase: 'WORK',
          side: 'RIGHT',
          durationSec: ex.resolvedWorkSec,
          exerciseKey: ex.key,
          exerciseName: ex.name,
          exerciseIndex: exIdx,
          totalExercises: exercises.length,
          setNumber: setNum,
          totalSets: ex.resolvedSets,
          targetReps: ex.targetReps,
          cue: ex.cue,
        });
      } else {
        // BILATERAL WORK
        rawSteps.push({
          phase: 'WORK',
          durationSec: ex.resolvedWorkSec,
          exerciseKey: ex.key,
          exerciseName: ex.name,
          exerciseIndex: exIdx,
          totalExercises: exercises.length,
          setNumber: setNum,
          totalSets: ex.resolvedSets,
          targetReps: ex.targetReps,
          cue: ex.cue,
        });
      }

      if (!isLastSetOfExercise) {
        // REST between sets of the same exercise
        rawSteps.push({
          phase: 'REST',
          durationSec: ex.resolvedRestSec,
          exerciseKey: ex.key,
          exerciseName: ex.name,
          exerciseIndex: exIdx,
          totalExercises: exercises.length,
          setNumber: setNum,
          totalSets: ex.resolvedSets,
          targetReps: ex.targetReps,
          cue: ex.cue,
          nextPreview: {
            exerciseName: ex.name,
            setNumber: setNum + 1,
            totalSets: ex.resolvedSets,
            targetReps: ex.targetReps,
            cue: ex.cue,
            side: ex.unilateral ? 'LEFT' : undefined,
          },
        });
      } else if (nextEx && ex.resolvedTransitionSec > 0) {
        // TRANSITION to the next station/exercise
        rawSteps.push({
          phase: 'TRANSITION',
          durationSec: ex.resolvedTransitionSec,
          exerciseKey: nextEx.key,
          exerciseName: nextEx.name,
          exerciseIndex: exIdx + 1,
          totalExercises: exercises.length,
          setNumber: 1,
          totalSets: nextEx.resolvedSets,
          targetReps: nextEx.targetReps,
          cue: nextEx.cue,
          nextPreview: {
            exerciseName: nextEx.name,
            setNumber: 1,
            totalSets: nextEx.resolvedSets,
            targetReps: nextEx.targetReps,
            cue: nextEx.cue,
            side: nextEx.unilateral ? 'LEFT' : undefined,
          },
        });
      }
    }
  });

  return rawSteps.map((step, index) => ({
    ...step,
    index,
    id: `${sessionId}-step-${index}-${step.phase}${step.side ? `-${step.side}` : ''}`,
  }));
}

export function getTotalDurationSeconds(steps: TimelineStep[]): number {
  return steps.reduce((sum, s) => sum + s.durationSec, 0);
}

export function getTotalSetsCount(exercises: ResolvedExercise[]): number {
  return exercises.reduce((sum, ex) => sum + ex.resolvedSets, 0);
}

export function formatMinutesSeconds(totalSec: number): string {
  const clamped = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDurationLabel(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (secs === 0) return `${mins} min`;
  return `${mins}m ${secs}s`;
}

export function clampSeconds(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}
