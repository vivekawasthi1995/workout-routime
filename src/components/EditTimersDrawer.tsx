import {ChevronDown, RotateCcw, SlidersHorizontal, Vibrate} from 'lucide-react';
import {useState} from 'react';
import {
  ExerciseTimerOverride,
  SessionId,
  TimerOverrides,
  WORKOUT_DATA,
} from '../data/workouts';
import {ResolvedExercise, clampSeconds} from '../lib/timeline';

interface EditTimersDrawerProps {
  sessionId: SessionId;
  exercises: ResolvedExercise[];
  overrides: TimerOverrides;
  hapticsEnabled: boolean;
  onUpdatePrepSec: (sec: number) => void;
  onUpdateExerciseTimer: (
    exerciseKey: string,
    field: keyof ExerciseTimerOverride,
    sec: number,
  ) => void;
  onResetSessionTimers: (sessionId: SessionId) => void;
  onToggleHaptics: (enabled: boolean) => void;
}

interface StepperFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
}

function StepperField({label, value, min, max, step = 5, onChange}: StepperFieldProps) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#232936] bg-[#0B0D10] px-3 py-2">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(clampSeconds(value - step, min, max))}
          disabled={value <= min}
          aria-label={`Decrease ${label} by ${step} seconds`}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#232936] bg-[#151921] text-base font-bold text-slate-200 transition-transform hover:border-slate-600 active:scale-95 disabled:opacity-35"
        >
          −
        </button>
        <span className="w-11 text-center text-sm font-bold text-white tabular-nums">
          {value}s
        </span>
        <button
          type="button"
          onClick={() => onChange(clampSeconds(value + step, min, max))}
          disabled={value >= max}
          aria-label={`Increase ${label} by ${step} seconds`}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#232936] bg-[#151921] text-base font-bold text-slate-200 transition-transform hover:border-slate-600 active:scale-95 disabled:opacity-35"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function EditTimersDrawer({
  sessionId,
  exercises,
  overrides,
  hapticsEnabled,
  onUpdatePrepSec,
  onUpdateExerciseTimer,
  onResetSessionTimers,
  onToggleHaptics,
}: EditTimersDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  const prepSec = overrides.prepSec ?? WORKOUT_DATA.prepSec;
  const hasCustomOverrides =
    overrides.prepSec !== undefined && overrides.prepSec !== WORKOUT_DATA.prepSec
      ? true
      : exercises.some((ex) => {
          const custom = overrides.exercises[ex.key];
          if (!custom) return false;
          return (
            (custom.workSec !== undefined && custom.workSec !== ex.workSec) ||
            (custom.restSec !== undefined && custom.restSec !== ex.restSec) ||
            (custom.switchSec !== undefined && custom.switchSec !== (ex.switchSec ?? 10)) ||
            (custom.transitionSec !== undefined && custom.transitionSec !== ex.transitionSec)
          );
        });

  return (
    <section className="rounded-2xl border border-[#232936] bg-[#151921]">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#1A202B] rounded-2xl"
      >
        <div className="flex items-center gap-3">
          <SlidersHorizontal className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <div>
            <span className="text-sm font-semibold text-white">Edit Timers &amp; Haptics</span>
            <span className="ml-2 text-xs text-slate-400">
              Session {sessionId}
              {hasCustomOverrides ? ' · Custom' : ' · Default'}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="border-t border-[#232936] px-5 pb-5 pt-4 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StepperField
              label="Initial Prep"
              value={prepSec}
              min={3}
              max={60}
              step={5}
              onChange={onUpdatePrepSec}
            />
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#232936] bg-[#0B0D10] px-3 py-2">
              <div className="flex items-center gap-2">
                <Vibrate className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-300">Haptic Vibration</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hapticsEnabled}
                onClick={() => onToggleHaptics(!hapticsEnabled)}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors ${
                  hapticsEnabled
                    ? 'border-emerald-500/60 bg-emerald-500/25'
                    : 'border-[#232936] bg-[#151921]'
                }`}
              >
                <span className="sr-only">Toggle haptic vibration</span>
                <span
                  className={`inline-block h-6 w-6 rounded-full transition-transform ${
                    hapticsEnabled
                      ? 'translate-x-7 bg-emerald-400'
                      : 'translate-x-1 bg-slate-500'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {exercises.map((ex, idx) => {
              const isLast = idx === exercises.length - 1;
              return (
                <div
                  key={ex.key}
                  className="border-t border-[#232936] pt-4 first:border-t-0 first:pt-0"
                >
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white">{ex.name}</h4>
                    <span className="text-xs text-slate-400 tabular-nums shrink-0">
                      {ex.resolvedSets} sets · {ex.targetReps}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    <StepperField
                      label={ex.unilateral ? 'Work / side' : 'Work'}
                      value={ex.resolvedWorkSec}
                      min={10}
                      max={180}
                      step={5}
                      onChange={(sec) => onUpdateExerciseTimer(ex.key, 'workSec', sec)}
                    />
                    <StepperField
                      label="Rest"
                      value={ex.resolvedRestSec}
                      min={10}
                      max={180}
                      step={5}
                      onChange={(sec) => onUpdateExerciseTimer(ex.key, 'restSec', sec)}
                    />
                    {ex.unilateral && (
                      <StepperField
                        label="Switch"
                        value={ex.resolvedSwitchSec}
                        min={5}
                        max={30}
                        step={5}
                        onChange={(sec) => onUpdateExerciseTimer(ex.key, 'switchSec', sec)}
                      />
                    )}
                    {!isLast && (
                      <StepperField
                        label="Transition"
                        value={ex.resolvedTransitionSec}
                        min={0}
                        max={180}
                        step={5}
                        onChange={(sec) => onUpdateExerciseTimer(ex.key, 'transitionSec', sec)}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-[#232936] pt-4">
            <p className="text-xs text-slate-500">
              Saved automatically to this device.
            </p>
            <button
              type="button"
              onClick={() => onResetSessionTimers(sessionId)}
              disabled={!hasCustomOverrides}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#232936] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
