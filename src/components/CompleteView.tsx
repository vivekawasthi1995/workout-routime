import {ArrowRight, CheckCircle2, Flame, Home} from 'lucide-react';
import {SessionId, WORKOUT_DATA} from '../data/workouts';
import {StreakStats} from '../lib/storage';
import {formatMinutesSeconds} from '../lib/timeline';

interface CompleteViewProps {
  sessionId: SessionId;
  elapsedSec: number;
  totalSets: number;
  exerciseCount: number;
  includeDragonFlags: boolean;
  streakStats: StreakStats;
  onReturnHome: (nextSession?: SessionId) => void;
}

export function CompleteView({
  sessionId,
  elapsedSec,
  totalSets,
  exerciseCount,
  includeDragonFlags,
  streakStats,
  onReturnHome,
}: CompleteViewProps) {
  const nextSession: SessionId = sessionId === 'A' ? 'B' : 'A';
  const sessionTitle = WORKOUT_DATA.sessions[sessionId].title;

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0B0D10] px-4 py-8 text-[#F8FAFC] pt-safe pb-safe">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/12 text-emerald-400">
            <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              Workout Complete
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white text-balance">
              {sessionTitle}
            </h1>
            {sessionId === 'B' && (
              <p className="mt-1 text-xs text-slate-400">
                {includeDragonFlags
                  ? 'Completed with Dragon Flags'
                  : 'Completed with 3 sets Decline Reverse Crunch'}
              </p>
            )}
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="rounded-2xl border border-[#232936] bg-[#151921] p-6">
          <div className="text-center pb-5 border-b border-[#232936]">
            <div className="text-xs font-medium text-slate-400">Total Elapsed Time</div>
            <div className="mt-1 text-5xl font-extrabold tracking-tight text-white tabular-nums">
              {formatMinutesSeconds(elapsedSec)}
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#232936] pt-5 text-center">
            <div>
              <div className="text-xl font-bold text-white tabular-nums">{exerciseCount}</div>
              <div className="mt-0.5 text-xs text-slate-400">Exercises</div>
            </div>
            <div>
              <div className="text-xl font-bold text-white tabular-nums">{totalSets}</div>
              <div className="mt-0.5 text-xs text-slate-400">Sets Done</div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-xl font-bold text-amber-400 tabular-nums">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span>{streakStats.currentStreakDays}</span>
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Day Streak</div>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          Logged to this device · Session {nextSession} is recommended next.
        </p>

        {/* Actions */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => onReturnHome(nextSession)}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] px-5 py-3.5 text-base font-extrabold text-[#0B0D10] transition-transform hover:bg-[#2BD66A] active:scale-[0.98]"
          >
            <span>Queue Next: Session {nextSession}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onReturnHome(sessionId)}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-[#232936] bg-[#151921] px-5 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:text-white active:scale-[0.98]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    </div>
  );
}
