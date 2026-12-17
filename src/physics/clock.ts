import { LOOP_SECONDS } from './config';

export interface ClockAdvance {
  time: number;
  wrapped: boolean;
}

/**
 * Advance simulation time. This is the only arithmetic that moves the global
 * clock, and it is kept pure so that pause/step/loop behaviour is testable.
 */
export function advanceClockTime(
  time: number,
  dtSim: number,
  loop: boolean,
  loopSeconds = LOOP_SECONDS,
): ClockAdvance {
  if (!Number.isFinite(dtSim) || dtSim <= 0) return { time, wrapped: false };
  const next = time + dtSim;
  if (!loop) return { time: next, wrapped: false };
  if (next >= loopSeconds) {
    return { time: next % loopSeconds, wrapped: true };
  }
  return { time: next, wrapped: false };
}

export interface ClockStep {
  time: number;
  wrapped: boolean;
  changed: boolean;
}

export function stepClockTime(
  time: number,
  direction: 1 | -1,
  stepSeconds: number,
  loop: boolean,
  loopSeconds = LOOP_SECONDS,
): ClockStep {
  const step = Math.max(0, stepSeconds);
  if (direction > 0) {
    const next = time + step;
    if (loop && next >= loopSeconds) {
      return { time: next % loopSeconds, wrapped: true, changed: true };
    }
    return { time: next, wrapped: false, changed: step > 0 };
  }
  const next = Math.max(0, time - step);
  return { time: next, wrapped: false, changed: next !== time };
}

export function clockWindowStart(time: number, loop: boolean, loopSeconds = LOOP_SECONDS): number {
  if (loop) return 0;
  return Math.floor(Math.max(0, time) / loopSeconds) * loopSeconds;
}

export function seekClockTime(
  localSeconds: number,
  loop: boolean,
  loopSeconds = LOOP_SECONDS,
  windowStart = 0,
): number {
  const local = Math.min(loopSeconds, Math.max(0, localSeconds));
  if (loop) return local;
  return Math.max(0, windowStart + local);
}
