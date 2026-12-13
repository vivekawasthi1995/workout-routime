import {useCallback, useEffect, useMemo, useState} from 'react';
import {ActiveTimerView} from './components/ActiveTimerView';
import {CompleteView} from './components/CompleteView';
import {HomeView} from './components/HomeView';
import {OfflineIndicator} from './components/OfflineIndicator';
import {
  ExerciseTimerOverride,
  SessionId,
  TimelineStep,
  TimerOverrides,
  WorkoutLogEntry,
} from './data/workouts';
import {audioHaptics} from './lib/audioHaptics';
import {
  appendWorkoutLog,
  clearWorkoutHistory,
  computeStreakStats,
  getRecommendedSession,
  loadHapticsEnabled,
  loadHistory,
  loadIncludeDragonFlags,
  loadMuted,
  loadTimerOverrides,
  saveHapticsEnabled,
  saveIncludeDragonFlags,
  saveMuted,
  saveTimerOverrides,
} from './lib/storage';
import {
  compileWorkoutTimeline,
  getResolvedExercises,
  getTotalSetsCount,
} from './lib/timeline';

type AppScreen = 'HOME' | 'TIMER' | 'COMPLETE';

interface CompletedSessionState {
  sessionId: SessionId;
  elapsedSec: number;
  totalSets: number;
  exerciseCount: number;
  includedDragonFlags: boolean;
}

export default function App() {
  const [history, setHistory] = useState<WorkoutLogEntry[]>(() => loadHistory());
  const [selectedSession, setSelectedSession] = useState<SessionId>(() =>
    getRecommendedSession(loadHistory()),
  );
  const [includeDragonFlags, setIncludeDragonFlags] = useState<boolean>(() =>
    loadIncludeDragonFlags(),
  );
  const [overrides, setOverrides] = useState<TimerOverrides>(() => loadTimerOverrides());
  const [muted, setMuted] = useState<boolean>(() => loadMuted());
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => loadHapticsEnabled());

  const [screen, setScreen] = useState<AppScreen>('HOME');
  const [activeTimeline, setActiveTimeline] = useState<TimelineStep[]>([]);
  const [activeMeta, setActiveMeta] = useState<{
    sessionId: SessionId;
    totalSets: number;
    exerciseCount: number;
    includedDragonFlags: boolean;
  } | null>(null);
  const [completedState, setCompletedState] = useState<CompletedSessionState | null>(null);

  useEffect(() => {
    audioHaptics.setMuted(muted);
    saveMuted(muted);
  }, [muted]);

  useEffect(() => {
    audioHaptics.setHapticsEnabled(hapticsEnabled);
    saveHapticsEnabled(hapticsEnabled);
  }, [hapticsEnabled]);

  const streakStats = useMemo(() => computeStreakStats(history), [history]);

  const handleToggleDragonFlags = useCallback((next: boolean) => {
    setIncludeDragonFlags(next);
    saveIncludeDragonFlags(next);
  }, []);

  const handleUpdatePrepSec = useCallback((sec: number) => {
    setOverrides((prev) => {
      const next: TimerOverrides = {...prev, prepSec: sec};
      saveTimerOverrides(next);
      return next;
    });
  }, []);

  const handleUpdateExerciseTimer = useCallback(
    (exerciseKey: string, field: keyof ExerciseTimerOverride, sec: number) => {
      setOverrides((prev) => {
        const next: TimerOverrides = {
          ...prev,
          exercises: {
            ...prev.exercises,
            [exerciseKey]: {
              ...prev.exercises[exerciseKey],
              [field]: sec,
            },
          },
        };
        saveTimerOverrides(next);
        return next;
      });
    },
    [],
  );

  const handleResetSessionTimers = useCallback((sessionId: SessionId) => {
    setOverrides((prev) => {
      const nextExercises: Record<string, ExerciseTimerOverride> = {};
      for (const [key, value] of Object.entries(prev.exercises)) {
        if (!key.startsWith(`${sessionId}:`)) {
          nextExercises[key] = value;
        }
      }
      const next: TimerOverrides = {
        prepSec: undefined,
        exercises: nextExercises,
      };
      saveTimerOverrides(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    clearWorkoutHistory();
    setHistory([]);
    setSelectedSession('A');
  }, []);

  const handleStartWorkout = useCallback(() => {
    // Synchronously unlock Web Audio on first user gesture
    audioHaptics.unlock();

    const exercises = getResolvedExercises(selectedSession, includeDragonFlags, overrides);
    const compiled = compileWorkoutTimeline(selectedSession, includeDragonFlags, overrides);
    if (compiled.length === 0) return;

    setActiveTimeline(compiled);
    setActiveMeta({
      sessionId: selectedSession,
      totalSets: getTotalSetsCount(exercises),
      exerciseCount: exercises.length,
      includedDragonFlags: selectedSession === 'B' ? includeDragonFlags : false,
    });
    setScreen('TIMER');
  }, [includeDragonFlags, overrides, selectedSession]);

  const handleWorkoutComplete = useCallback(
    (elapsedSec: number) => {
      if (!activeMeta) return;
      const updatedHistory = appendWorkoutLog({
        sessionId: activeMeta.sessionId,
        completedAt: new Date().toISOString(),
        elapsedSec,
        totalSets: activeMeta.totalSets,
        exerciseCount: activeMeta.exerciseCount,
        includedDragonFlags:
          activeMeta.sessionId === 'B' ? activeMeta.includedDragonFlags : undefined,
      });

      setHistory(updatedHistory);
      setCompletedState({
        sessionId: activeMeta.sessionId,
        elapsedSec,
        totalSets: activeMeta.totalSets,
        exerciseCount: activeMeta.exerciseCount,
        includedDragonFlags: activeMeta.includedDragonFlags,
      });
      setScreen('COMPLETE');
    },
    [activeMeta],
  );

  const handleReturnHome = useCallback((nextSession?: SessionId) => {
    if (nextSession) {
      setSelectedSession(nextSession);
    }
    setScreen('HOME');
  }, []);

  return (
    <>
      <OfflineIndicator />

      {screen === 'HOME' && (
        <HomeView
          selectedSession={selectedSession}
          onSelectSession={setSelectedSession}
          includeDragonFlags={includeDragonFlags}
          onToggleDragonFlags={handleToggleDragonFlags}
          overrides={overrides}
          onUpdatePrepSec={handleUpdatePrepSec}
          onUpdateExerciseTimer={handleUpdateExerciseTimer}
          onResetSessionTimers={handleResetSessionTimers}
          history={history}
          streakStats={streakStats}
          onClearHistory={handleClearHistory}
          muted={muted}
          onToggleMuted={() => setMuted((m) => !m)}
          hapticsEnabled={hapticsEnabled}
          onToggleHaptics={setHapticsEnabled}
          onStartWorkout={handleStartWorkout}
        />
      )}

      {screen === 'TIMER' && activeMeta && activeTimeline.length > 0 && (
        <ActiveTimerView
          sessionId={activeMeta.sessionId}
          timeline={activeTimeline}
          muted={muted}
          onToggleMuted={() => setMuted((m) => !m)}
          onExit={() => setScreen('HOME')}
          onComplete={handleWorkoutComplete}
        />
      )}

      {screen === 'COMPLETE' && completedState && (
        <CompleteView
          sessionId={completedState.sessionId}
          elapsedSec={completedState.elapsedSec}
          totalSets={completedState.totalSets}
          exerciseCount={completedState.exerciseCount}
          includeDragonFlags={completedState.includedDragonFlags}
          streakStats={streakStats}
          onReturnHome={handleReturnHome}
        />
      )}
    </>
  );
}
