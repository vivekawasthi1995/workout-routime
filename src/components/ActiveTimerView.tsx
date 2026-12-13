import {
  Check,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {PHASE_META, SessionId, TimelineStep} from '../data/workouts';
import {useWakeLock} from '../hooks/useWakeLock';
import {audioHaptics} from '../lib/audioHaptics';
import {formatMinutesSeconds} from '../lib/timeline';

interface ActiveTimerViewProps {
  sessionId: SessionId;
  timeline: TimelineStep[];
  muted: boolean;
  onToggleMuted: () => void;
  onExit: () => void;
  onComplete: (elapsedSec: number) => void;
}

function getPhaseDisplayLabel(step: TimelineStep): string {
  if (step.phase === 'WORK' && step.side) {
    return `WORK — ${step.side} SIDE`;
  }
  if (step.phase === 'PREP') {
    return 'PREP — GET IN POSITION';
  }
  return PHASE_META[step.phase].label;
}

export function ActiveTimerView({
  sessionId,
  timeline,
  muted,
  onToggleMuted,
  onExit,
  onComplete,
}: ActiveTimerViewProps) {
  const initialDurationMs = (timeline[0]?.durationSec ?? 10) * 1000;

  const [stepIndex, setStepIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState(initialDurationMs);
  const [stepTotalMs, setStepTotalMs] = useState(initialDurationMs);
  const [isPaused, setIsPaused] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  // Refs for drift-free Date.now() timing and synchronous access inside rAF/interval
  const stepIndexRef = useRef(0);
  const remainingMsRef = useRef(initialDurationMs);
  const stepTotalMsRef = useRef(initialDurationMs);
  const phaseEndMsRef = useRef<number>(Date.now() + initialDurationMs);
  const isPausedRef = useRef(false);
  const lastTickSecondRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const wasRunningBeforeExitRef = useRef(false);

  // Wall-clock active elapsed tracking (excludes paused duration)
  const elapsedBaseMsRef = useRef(0);
  const runSegmentStartMsRef = useRef<number | null>(Date.now());

  const currentStep = timeline[stepIndex] ?? timeline[0];
  const phaseMeta = PHASE_META[currentStep.phase];

  // Keep screen awake whenever workout is actively running
  useWakeLock(!isPaused && !showExitModal);

  const getActiveElapsedSec = useCallback(() => {
    const runningDelta =
      runSegmentStartMsRef.current !== null ? Date.now() - runSegmentStartMsRef.current : 0;
    return Math.max(1, Math.round((elapsedBaseMsRef.current + runningDelta) / 1000));
  }, []);

  // Play initial PREP cue on mount
  useEffect(() => {
    if (timeline[0]) {
      audioHaptics.playPhaseCue(timeline[0].phase);
    }
  }, [timeline]);

  const finishWorkout = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const elapsedSec = getActiveElapsedSec();
    audioHaptics.playFinishChord();
    onComplete(elapsedSec);
  }, [getActiveElapsedSec, onComplete]);

  const goToStep = useCallback(
    (nextIndex: number) => {
      if (completedRef.current) return;
      if (nextIndex >= timeline.length) {
        finishWorkout();
        return;
      }
      const clampedIndex = Math.max(0, nextIndex);
      const nextStep = timeline[clampedIndex];
      const nextDurationMs = nextStep.durationSec * 1000;

      stepIndexRef.current = clampedIndex;
      stepTotalMsRef.current = nextDurationMs;
      remainingMsRef.current = nextDurationMs;
      lastTickSecondRef.current = null;

      if (!isPausedRef.current) {
        phaseEndMsRef.current = Date.now() + nextDurationMs;
      }

      setStepIndex(clampedIndex);
      setStepTotalMs(nextDurationMs);
      setRemainingMs(nextDurationMs);
      audioHaptics.playPhaseCue(nextStep.phase);
    },
    [finishWorkout, timeline],
  );

  // Core tick evaluated from wall-clock Date.now() so phone sleep never causes drift
  const evaluateClock = useCallback(() => {
    if (isPausedRef.current || completedRef.current) return;

    const now = Date.now();
    const nextRemaining = phaseEndMsRef.current - now;

    if (nextRemaining <= 0) {
      goToStep(stepIndexRef.current + 1);
      return;
    }

    remainingMsRef.current = nextRemaining;
    setRemainingMs(nextRemaining);

    const ceilSec = Math.ceil(nextRemaining / 1000);
    if (
      ceilSec <= 3 &&
      ceilSec >= 1 &&
      lastTickSecondRef.current !== ceilSec &&
      nextRemaining < stepTotalMsRef.current - 120
    ) {
      lastTickSecondRef.current = ceilSec;
      audioHaptics.playCountdownTick();
    }
  }, [goToStep]);

  // Smooth rAF visual loop + 200ms background fallback for reliable audio transitions
  useEffect(() => {
    if (isPaused) return;

    let rafId = 0;
    const loop = () => {
      evaluateClock();
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    const intervalId = window.setInterval(() => {
      evaluateClock();
    }, 200);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        evaluateClock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [evaluateClock, isPaused]);

  const pauseTimer = useCallback(() => {
    if (isPausedRef.current) return;
    const now = Date.now();
    const rem = Math.max(0, phaseEndMsRef.current - now);
    if (runSegmentStartMsRef.current !== null) {
      elapsedBaseMsRef.current += now - runSegmentStartMsRef.current;
      runSegmentStartMsRef.current = null;
    }
    remainingMsRef.current = rem;
    isPausedRef.current = true;
    setRemainingMs(rem);
    setIsPaused(true);
  }, []);

  const resumeTimer = useCallback(() => {
    if (!isPausedRef.current) return;
    const now = Date.now();
    phaseEndMsRef.current = now + remainingMsRef.current;
    runSegmentStartMsRef.current = now;
    isPausedRef.current = false;
    setIsPaused(false);
  }, []);

  const handleTogglePause = () => {
    audioHaptics.playControlTap();
    if (isPausedRef.current) {
      resumeTimer();
    } else {
      pauseTimer();
    }
  };

  const handleAdd15Seconds = () => {
    const deltaMs = 15000;
    const nextRemaining = remainingMsRef.current + deltaMs;
    const nextTotal = Math.max(stepTotalMsRef.current + deltaMs, nextRemaining);

    remainingMsRef.current = nextRemaining;
    stepTotalMsRef.current = nextTotal;
    if (!isPausedRef.current) {
      phaseEndMsRef.current = Date.now() + nextRemaining;
    }
    if (Math.ceil(nextRemaining / 1000) > 3) {
      lastTickSecondRef.current = null;
    }

    setRemainingMs(nextRemaining);
    setStepTotalMs(nextTotal);
    audioHaptics.playControlTap();
  };

  const handleDoneSetEarly = () => {
    audioHaptics.playControlTap();
    goToStep(stepIndexRef.current + 1);
  };

  const handlePrevStep = () => {
    if (stepIndexRef.current <= 0) return;
    audioHaptics.playControlTap();
    goToStep(stepIndexRef.current - 1);
  };

  const handleSkipStep = () => {
    audioHaptics.playControlTap();
    goToStep(stepIndexRef.current + 1);
  };

  const handleOpenExitModal = () => {
    wasRunningBeforeExitRef.current = !isPausedRef.current;
    if (!isPausedRef.current) {
      pauseTimer();
    }
    setShowExitModal(true);
  };

  const handleCancelExit = () => {
    setShowExitModal(false);
    if (wasRunningBeforeExitRef.current) {
      resumeTimer();
    }
  };

  // Remaining total workout time including current step + all future steps
  const futureStepsSec = useMemo(() => {
    let total = 0;
    for (let i = stepIndex + 1; i < timeline.length; i++) {
      total += timeline[i].durationSec;
    }
    return total;
  }, [stepIndex, timeline]);

  const displaySec = Math.max(0, Math.ceil(remainingMs / 1000));
  const totalRemainingWorkoutSec = displaySec + futureStepsSec;
  const overallProgressPct = ((stepIndex + 1 - remainingMs / Math.max(1, stepTotalMs)) / timeline.length) * 100;

  // SVG Ring Math
  const ringRadius = 118;
  const circumference = 2 * Math.PI * ringRadius;
  const progressFraction = Math.max(0, Math.min(1, remainingMs / Math.max(1, stepTotalMs)));
  const strokeDashoffset = circumference * (1 - progressFraction);

  const isRestOrTransition = currentStep.phase === 'REST' || currentStep.phase === 'TRANSITION';
  const isWorkPhase = currentStep.phase === 'WORK';
  const showUpNext =
    (currentStep.phase === 'REST' ||
      currentStep.phase === 'TRANSITION' ||
      currentStep.phase === 'PREP' ||
      currentStep.phase === 'SWITCH') &&
    Boolean(currentStep.nextPreview);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0B0D10] text-[#F8FAFC]">
      {/* Top Bar */}
      <header className="shrink-0 border-b border-[#232936] bg-[#0B0D10] px-4 pb-3 pt-safe sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleOpenExitModal}
            aria-label="Exit workout"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#232936] bg-[#151921] text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex-1 min-w-0 max-w-md mx-auto">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400 tabular-nums">
              <span>
                Session {sessionId} · Step {stepIndex + 1} of {timeline.length}
              </span>
              <span className="text-slate-200 font-semibold">
                {formatMinutesSeconds(totalRemainingWorkoutSec)} left
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1C222D]">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${Math.max(2, Math.min(100, overallProgressPct))}%`,
                  backgroundColor: phaseMeta.color,
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMuted}
            aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#232936] bg-[#151921] text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-slate-500" />
            ) : (
              <Volume2 className="h-5 w-5 text-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Stage (Single-column mobile, balanced 2-column with timeline rail on lg desktop) */}
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col lg:grid lg:grid-cols-[1fr_300px] lg:gap-8 lg:px-6">
        {/* Focal Countdown Column */}
        <div className="flex min-h-0 flex-1 flex-col justify-between px-4 py-3 sm:py-5 lg:px-0">
          {/* Center Focal Timer & Cue */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 sm:gap-5">
            {/* Explicit Phase Indicator */}
            <div
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-1.5 text-xs font-extrabold tracking-widest uppercase sm:text-sm"
              style={{
                color: phaseMeta.color,
                backgroundColor: phaseMeta.bgTint,
                borderColor: phaseMeta.borderTint,
              }}
            >
              <span>{getPhaseDisplayLabel(currentStep)}</span>
            </div>

            {/* Oversized SVG Circular Countdown Ring */}
            <div className="relative flex items-center justify-center w-[min(54vw,224px)] h-[min(54vw,224px)] sm:w-[264px] sm:h-[264px] lg:w-[296px] lg:h-[296px] shrink-0">
              <svg
                viewBox="0 0 280 280"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="140"
                  cy="140"
                  r={ringRadius}
                  fill="none"
                  stroke="#1C222D"
                  strokeWidth="14"
                />
                <circle
                  cx="140"
                  cy="140"
                  r={ringRadius}
                  fill="none"
                  stroke={phaseMeta.color}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  aria-live="off"
                  className="text-[4.25rem] sm:text-[5.25rem] lg:text-[5.75rem] font-extrabold leading-none tracking-tight text-white tabular-nums"
                >
                  {displaySec >= 60 ? formatMinutesSeconds(displaySec) : displaySec}
                </span>
                <span className="mt-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  {isPaused ? 'PAUSED' : displaySec >= 60 ? 'MIN : SEC' : 'SECONDS'}
                </span>
              </div>
            </div>

            {/* Exercise Details & Form Cue */}
            <div className="w-full max-w-lg text-center space-y-1.5">
              <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-3xl text-balance leading-tight">
                {currentStep.phase === 'REST'
                  ? 'Recover & Breathe'
                  : currentStep.phase === 'TRANSITION'
                    ? 'Move to Next Station'
                    : currentStep.exerciseName}
              </h1>

              <p className="text-sm font-semibold text-slate-300 tabular-nums">
                {currentStep.phase === 'TRANSITION' ? (
                  <span>
                    Station {currentStep.exerciseIndex + 1} of {currentStep.totalExercises} ·{' '}
                    {currentStep.totalSets} sets
                  </span>
                ) : (
                  <span>
                    Set {currentStep.setNumber} of {currentStep.totalSets} ·{' '}
                    {currentStep.targetReps}
                  </span>
                )}
              </p>

              {!isRestOrTransition && (
                <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm line-clamp-2">
                  {currentStep.cue}
                </p>
              )}
            </div>

            {/* UP NEXT Banner during Rest / Transition / Prep / Switch */}
            {showUpNext && currentStep.nextPreview && (
              <div className="w-full max-w-lg rounded-2xl border border-[#232936] bg-[#151921] px-4 py-3 text-left">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold tracking-widest uppercase"
                    style={{color: phaseMeta.color}}
                  >
                    UP NEXT
                  </span>
                  <span className="text-xs font-semibold text-slate-400 tabular-nums">
                    Set {currentStep.nextPreview.setNumber} of {currentStep.nextPreview.totalSets}
                    {currentStep.nextPreview.side ? ` · ${currentStep.nextPreview.side} SIDE` : ''}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-sm font-bold text-white sm:text-base">
                    {currentStep.nextPreview.exerciseName}
                  </span>
                  <span className="text-xs font-medium text-slate-300">
                    {currentStep.nextPreview.targetReps}
                  </span>
                </div>
                {currentStep.phase === 'TRANSITION' && (
                  <p className="mt-1 text-xs leading-snug text-slate-400 line-clamp-2">
                    {currentStep.nextPreview.cue}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Bottom Thumb-Reachable Controls Dock */}
          <div className="shrink-0 space-y-2.5 pt-2 pb-safe">
            {/* Primary Context Action */}
            {isWorkPhase ? (
              <button
                type="button"
                onClick={handleDoneSetEarly}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] px-5 py-3 text-base font-extrabold text-[#0B0D10] shadow-lg shadow-emerald-500/15 transition-transform hover:bg-[#2BD66A] active:scale-[0.98]"
              >
                <Check className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
                <span>Done Set Early</span>
              </button>
            ) : isRestOrTransition ? (
              <button
                type="button"
                onClick={handleAdd15Seconds}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border px-5 py-3 text-base font-bold text-white transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: phaseMeta.bgTint,
                  borderColor: phaseMeta.borderTint,
                }}
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
                <span>
                  +15s {currentStep.phase === 'TRANSITION' ? 'Setup Time' : 'Recovery'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDoneSetEarly}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border px-5 py-3 text-base font-bold text-white transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: phaseMeta.bgTint,
                  borderColor: phaseMeta.borderTint,
                }}
              >
                <SkipForward className="h-5 w-5" aria-hidden="true" />
                <span>Start Set Now</span>
              </button>
            )}

            {/* Secondary Transport Row: Prev / Pause-Resume / Skip */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handlePrevStep}
                disabled={stepIndex === 0}
                className="flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl border border-[#232936] bg-[#151921] px-3 py-3 text-sm font-semibold text-slate-200 transition-transform hover:border-slate-600 active:scale-[0.98] disabled:opacity-35"
              >
                <SkipBack className="h-4 w-4" aria-hidden="true" />
                <span>Prev</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePause}
                className={`flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-3 text-sm font-bold transition-transform active:scale-[0.98] ${
                  isPaused
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                    : 'border-[#232936] bg-[#1C222D] text-white hover:border-slate-500'
                }`}
              >
                {isPaused ? (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSkipStep}
                className="flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl border border-[#232936] bg-[#151921] px-3 py-3 text-sm font-semibold text-slate-200 transition-transform hover:border-slate-600 active:scale-[0.98]"
              >
                <span>Skip</span>
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Side Rail: Upcoming Timeline Steps */}
        <aside className="hidden lg:flex lg:flex-col lg:min-h-0 lg:py-6">
          <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-[#232936] bg-[#151921] overflow-hidden">
            <div className="border-b border-[#232936] px-4 py-3">
              <h2 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Circuit Timeline
              </h2>
            </div>
            <ol className="flex-1 overflow-y-auto divide-y divide-[#232936]/70 px-4 py-2">
              {timeline.map((step) => {
                const isCurrent = step.index === stepIndex;
                const isPast = step.index < stepIndex;
                const meta = PHASE_META[step.phase];
                return (
                  <li
                    key={step.id}
                    className={`flex items-center justify-between gap-2 py-2.5 text-xs transition-opacity ${
                      isPast ? 'opacity-35' : 'opacity-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className="font-bold tracking-wide"
                        style={{color: isCurrent ? meta.color : '#94A3B8'}}
                      >
                        {step.phase === 'WORK' && step.side
                          ? `WORK (${step.side})`
                          : meta.label}
                        {isCurrent ? ' · NOW' : ''}
                      </div>
                      <div className="truncate font-medium text-slate-200">
                        {step.exerciseName}
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold text-slate-400 tabular-nums">
                      {step.durationSec}s
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>
      </div>

      {/* Exit Confirmation Modal */}
      {showExitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-workout-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#232936] bg-[#151921] p-6 shadow-2xl">
            <h2 id="exit-workout-title" className="text-lg font-bold text-white">
              Exit Workout?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Your timer is paused. Leaving now will end Session {sessionId} without logging it to
              your streak.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCancelExit}
                className="flex min-h-[48px] items-center justify-center rounded-xl border border-[#232936] bg-[#1C222D] px-4 py-2.5 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex min-h-[48px] items-center justify-center rounded-xl bg-red-500 px-4 py-2.5 text-sm font-bold text-white transition-transform hover:bg-red-400 active:scale-[0.98]"
              >
                End Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
