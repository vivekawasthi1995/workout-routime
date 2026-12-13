import {PhaseType} from '../data/workouts';

class AudioHapticsEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private hapticsEnabled = true;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public setHapticsEnabled(enabled: boolean) {
    this.hapticsEnabled = enabled;
  }

  /**
   * Must be called synchronously inside a user interaction handler (e.g. Start Workout)
   * so mobile Safari & Chrome unlock Web Audio playback.
   */
  public unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // Play a silent 1-sample buffer to reliably unlock iOS Safari audio
    try {
      const buffer = this.ctx.createBuffer(1, 1, 22050);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      source.start(0);
    } catch {
      // Ignore unlock fallback errors
    }
  }

  private vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported browser errors
      }
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    options?: {
      type?: OscillatorType;
      gain?: number;
      delaySec?: number;
    },
  ) {
    if (this.muted) return;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime + (options?.delaySec ?? 0);
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const peakGain = options?.gain ?? 0.22;

    osc.type = options?.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Crisp envelope without clicks
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Soft short tick on 3 - 2 - 1 countdown seconds */
  public playCountdownTick() {
    this.playTone(620, 0.08, {type: 'triangle', gain: 0.14});
    this.vibrate(25);
  }

  /** Phase transition tone + haptic pattern */
  public playPhaseCue(phase: PhaseType) {
    switch (phase) {
      case 'PREP':
        this.playTone(520, 0.14, {type: 'sine', gain: 0.18});
        this.vibrate(40);
        break;
      case 'WORK':
        // Bright high tone on WORK start
        this.playTone(880, 0.18, {type: 'triangle', gain: 0.28});
        this.playTone(1174.66, 0.24, {type: 'sine', gain: 0.24, delaySec: 0.11});
        this.vibrate([85, 40, 120]);
        break;
      case 'SWITCH':
        // Crisp mid tone on SWITCH SIDES
        this.playTone(698.46, 0.22, {type: 'triangle', gain: 0.24});
        this.vibrate([60, 45, 60]);
        break;
      case 'REST':
        // Low double tone on REST start
        this.playTone(392, 0.14, {type: 'sine', gain: 0.22});
        this.playTone(329.63, 0.22, {type: 'sine', gain: 0.22, delaySec: 0.15});
        this.vibrate([50, 60, 50]);
        break;
      case 'TRANSITION':
        // Distinct rising pair for station transition
        this.playTone(440, 0.14, {type: 'sine', gain: 0.2});
        this.playTone(587.33, 0.2, {type: 'sine', gain: 0.2, delaySec: 0.14});
        this.vibrate([70, 50, 70]);
        break;
    }
  }

  /** Celebratory major triad chord on workout FINISH */
  public playFinishChord() {
    this.playTone(523.25, 0.45, {type: 'triangle', gain: 0.22, delaySec: 0});
    this.playTone(659.25, 0.45, {type: 'triangle', gain: 0.2, delaySec: 0.11});
    this.playTone(783.99, 0.55, {type: 'triangle', gain: 0.22, delaySec: 0.22});
    this.playTone(1046.5, 0.7, {type: 'sine', gain: 0.24, delaySec: 0.34});
    this.vibrate([100, 60, 100, 60, 220]);
  }

  /** Subtle tap feedback when adding +15s or skipping */
  public playControlTap() {
    this.vibrate(18);
  }
}

export const audioHaptics = new AudioHapticsEngine();
