import {ChevronDown, Flame, History, Play, Trash2, Volume2, VolumeX} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  ExerciseTimerOverride,
  SessionId,
  TimerOverrides,
  WORKOUT_DATA,
  WorkoutLogEntry,
} from '../data/workouts';
import {
  StreakStats,
  formatRelativeDate,
  getRecommendedSession,
} from '../lib/storage';
import {
  compileWorkoutTimeline,
  formatDurationLabel,
  formatMinutesSeconds,
  getResolvedExercises,
  getTotalDurationSeconds,
  getTotalSetsCount,
} from '../lib/timeline';
import {EditTimersDrawer} from './EditTimersDrawer';
import {PWAInstallButton} from './PWAInstallButton';

interface HomeViewProps {
  selectedSession: SessionId;
  onSelectSession: (id: SessionId) => void;
  includeDragonFlags: boolean;
  onToggleDragonFlags: (next: boolean) => void;
  overrides: TimerOverrides;
  onUpdatePrepSec: (sec: number) => void;
  onUpdateExerciseTimer: (
    exerciseKey: string,
    field: keyof ExerciseTimerOverride,
    sec: number,
  ) => void;
  onResetSessionTimers: (sessionId: SessionId) => void;
  history: WorkoutLogEntry[];
  streakStats: StreakStats;
  onClearHistory: () => void;
  muted: boolean;
  onToggleMuted: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: (enabled: boolean) => void;
  onStartWorkout: () => void;
}

export function HomeView({
  selectedSession,
  onSelectSession,
  includeDragonFlags,
  onToggleDragonFlags,
  overrides,
  onUpdatePrepSec,
  onUpdateExerciseTimer,
  onResetSessionTimers,
  history,
  streakStats,
  onClearHistory,
  muted,
  onToggleMuted,
  hapticsEnabled,
  onToggleHaptics,
  onStartWorkout,
}: HomeViewProps) {
  const [showLog, setShowLog] = useState(false);
  const [confirmClearLog, setConfirmClearLog] = useState(false);

  const recommendedSession = getRecommendedSession(history);
  const lastEntry = history[0] ?? null;

  const sessionSummaries = useMemo(() => {
    const build = (id: SessionId) => {
      const exercises = getResolvedExercises(id, includeDragonFlags, overrides);
      const timeline = compileWorkoutTimeline(id, includeDragonFlags, overrides);
      const totalSec = getTotalDurationSeconds(timeline);
      const totalSets = getTotalSetsCount(exercises);
      return {
        config: WORKOUT_DATA.sessions[id],
        exercises,
        totalSec,
        totalSets,
        stepCount: timeline.length,
      };
    };
    return {
      A: build('A'),
      B: build('B'),
    };
  }, [includeDragonFlags, overrides]);

  const activeSummary = sessionSummaries[selectedSession];

  return (
    <div className="min-h-[100dvh] bg-[#0B0D10] text-[#F8FAFC] pb-28">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#232936] bg-[#0B0D10]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./icon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-lg"
            />
            <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
              Core 15
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleMuted}
              aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#232936] bg-[#151921] text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
            >
              {muted ? <VolumeX className="h-5 w-5 text-slate-500" /> : <Volume2 className="h-5 w-5 text-emerald-400" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 space-y-5">
        {/* Hero Header + Last Session / Streak Bar */}
        <section className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
                15-Minute Core Circuit
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                {lastEntry ? (
                  <>
                    Last completed:{' '}
                    <span className="font-semibold text-slate-200">
                      Session {lastEntry.sessionId}
                    </span>{' '}
                    · {formatRelativeDate(lastEntry.completedAt)} · Recommended next:{' '}
                    <button
                      type="button"
                      onClick={() => onSelectSession(recommendedSession)}
                      className="font-semibold text-emerald-400 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-300"
                    >
                      Session {recommendedSession}
                    </button>
                  </>
                ) : (
                  <>
                    Alternating A / B core protocol · Recommended first:{' '}
                    <span className="font-semibold text-emerald-400">Session A</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Compact Streak & Recent Log Card */}
          <div className="rounded-2xl border border-[#232936] bg-[#151921]">
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <Flame
                    className={`h-4 w-4 ${
                      streakStats.currentStreakDays > 0 ? 'text-amber-400' : 'text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-bold text-white tabular-nums">
                    {streakStats.currentStreakDays}
                  </span>
                  <span className="text-slate-400">
                    day{streakStats.currentStreakDays === 1 ? '' : 's'} streak
                  </span>
                </div>

                <div className="text-slate-400 tabular-nums">
                  <span className="font-semibold text-slate-200">
                    {streakStats.sessionsLast7Days}
                  </span>{' '}
                  this week
                </div>

                <div className="text-slate-400 tabular-nums">
                  <span className="font-semibold text-slate-200">
                    {streakStats.totalSessions}
                  </span>{' '}
                  total
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowLog((prev) => !prev);
                  setConfirmClearLog(false);
                }}
                aria-expanded={showLog}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-300 transition-colors hover:text-white"
              >
                <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Recent Log</span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform ${
                    showLog ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {showLog && (
              <div className="border-t border-[#232936] px-5 py-4">
                {history.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No workouts logged yet. Complete Session A or Session B to start your streak.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <ul className="divide-y divide-[#232936]">
                      {history.slice(0, 8).map((entry) => (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0 text-sm"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-white">
                              Session {entry.sessionId}
                            </span>
                            {entry.sessionId === 'B' && entry.includedDragonFlags !== undefined && (
                              <span className="ml-2 text-xs text-slate-400">
                                {entry.includedDragonFlags ? 'with Dragon Flags' : 'no Dragon Flags'}
                              </span>
                            )}
                            <div className="text-xs text-slate-400">
                              {formatRelativeDate(entry.completedAt)}
                            </div>
                          </div>
                          <div className="text-right text-xs text-slate-300 tabular-nums shrink-0">
                            <div className="font-semibold text-white">
                              {formatMinutesSeconds(entry.elapsedSec)}
                            </div>
                            <div className="text-slate-400">{entry.totalSets} sets</div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="flex justify-end pt-2 border-t border-[#232936]">
                      {confirmClearLog ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">Clear all history?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onClearHistory();
                              setConfirmClearLog(false);
                            }}
                            className="min-h-[40px] rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/30"
                          >
                            Confirm Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearLog(false)}
                            className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearLog(true)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Clear Log</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Session A & Session B Selection Cards */}
        <section
          aria-label="Workout Sessions"
          className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-stretch"
        >
          {(['A', 'B'] as SessionId[]).map((id) => {
            const summary = sessionSummaries[id];
            const isSelected = selectedSession === id;
            const isRecommended = recommendedSession === id;

            return (
              <div
                key={id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => onSelectSession(id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSession(id);
                  }
                }}
                className={`flex flex-col rounded-2xl border p-5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  isSelected
                    ? 'border-emerald-500/80 bg-[#151921] shadow-[0_0_0_1px_rgba(34,197,94,0.25)]'
                    : 'border-[#232936] bg-[#151921]/75 hover:border-slate-600'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span
                        className={`font-semibold ${
                          isSelected ? 'text-emerald-400' : 'text-slate-300'
                        }`}
                      >
                        Session {id}
                      </span>
                      {isRecommended && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-400">Up Next</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 text-lg font-bold leading-snug text-white">
                      {summary.config.title.replace(/^Session [AB]:\s*/, '')}
                    </h2>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-lg font-bold text-white">
                      {formatDurationLabel(summary.totalSec)}
                    </div>
                    <div className="text-xs text-slate-400">
                      {summary.exercises.length} moves · {summary.totalSets} sets
                    </div>
                  </div>
                </div>

                {/* Session B Dragon Flags Toggle */}
                {id === 'B' && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#232936] bg-[#0B0D10] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Include Dragon Flags</div>
                      <div className="text-xs text-slate-400">
                        {includeDragonFlags
                          ? '2 sets Dragon Flag + 2 sets Decline Reverse Crunch'
                          : 'Skipped · 3 sets Decline Reverse Crunch'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={includeDragonFlags}
                      aria-label="Include Dragon Flags"
                      onClick={() => {
                        onSelectSession('B');
                        onToggleDragonFlags(!includeDragonFlags);
                      }}
                      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors ${
                        includeDragonFlags
                          ? 'border-emerald-500/60 bg-emerald-500/25'
                          : 'border-[#232936] bg-[#151921]'
                      }`}
                    >
                      <span
                        className={`inline-block h-6 w-6 rounded-full transition-transform ${
                          includeDragonFlags
                            ? 'translate-x-7 bg-emerald-400'
                            : 'translate-x-1 bg-slate-500'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {/* Exercise Breakdown List */}
                <ol className="mt-4 divide-y divide-[#232936] border-t border-[#232936] flex-1">
                  {summary.exercises.map((ex, idx) => (
                    <li key={ex.key} className="flex items-start justify-between gap-3 py-3 last:pb-0">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="mt-0.5 text-xs font-bold text-slate-500 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-100 leading-snug">
                            {ex.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400">
                            {ex.resolvedSets} sets · {ex.targetReps}
                            {ex.unilateral ? ' · Left & Right' : ''}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-400 tabular-nums shrink-0 pt-0.5">
                        <span className="font-medium text-emerald-400">{ex.resolvedWorkSec}s</span>
                        <span> / </span>
                        <span className="text-sky-400">{ex.resolvedRestSec}s</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </section>

        {/* Inline Edit Timers Accordion */}
        <EditTimersDrawer
          sessionId={selectedSession}
          exercises={activeSummary.exercises}
          overrides={overrides}
          hapticsEnabled={hapticsEnabled}
          onUpdatePrepSec={onUpdatePrepSec}
          onUpdateExerciseTimer={onUpdateExerciseTimer}
          onResetSessionTimers={onResetSessionTimers}
          onToggleHaptics={onToggleHaptics}
        />
      </main>

      {/* Sticky Bottom Start Workout CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/95 to-transparent pt-5 pb-safe">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <button
            type="button"
            onClick={onStartWorkout}
            className="flex min-h-[58px] w-full items-center justify-center gap-3 rounded-2xl bg-[#22C55E] px-6 py-3.5 text-base font-extrabold tracking-wide text-[#0B0D10] shadow-lg shadow-emerald-500/20 transition-transform hover:bg-[#2BD66A] active:scale-[0.98]"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            <span>
              START SESSION {selectedSession}
            </span>
            <span className="text-sm font-bold opacity-80 tabular-nums">
              · {formatDurationLabel(activeSummary.totalSec)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
