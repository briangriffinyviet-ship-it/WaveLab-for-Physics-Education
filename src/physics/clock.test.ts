import { describe, expect, it } from 'vitest';
import {
  advanceClockTime,
  clockWindowStart,
  seekClockTime,
  stepClockTime,
} from './clock';

describe('unified simulation clock', () => {
  it('advances by simulation dt and wraps when looping', () => {
    expect(advanceClockTime(1, 0.5, false, 20)).toMatchObject({ time: 1.5, wrapped: false });
    const wrapped = advanceClockTime(19.9, 0.3, true, 20);
    expect(wrapped.wrapped).toBe(true);
    expect(wrapped.time).toBeCloseTo(0.2, 10);
    expect(advanceClockTime(19.9, 0.3, false, 20)).toMatchObject({ time: 20.2, wrapped: false });
  });

  it('ignores non-positive or non-finite dt', () => {
    expect(advanceClockTime(2, 0, true)).toEqual({ time: 2, wrapped: false });
    expect(advanceClockTime(2, -1, true)).toEqual({ time: 2, wrapped: false });
    expect(advanceClockTime(2, NaN, true)).toEqual({ time: 2, wrapped: false });
  });

  it('steps forward by the configured interval and wraps when looping', () => {
    expect(stepClockTime(1, 1, 0.05, false, 20)).toMatchObject({ time: 1.05, changed: true, wrapped: false });
    const wrapped = stepClockTime(19.98, 1, 0.05, true, 20);
    expect(wrapped).toMatchObject({ wrapped: true, changed: true });
    expect(wrapped.time).toBeCloseTo(0.03, 10);
  });

  it('steps backward without going below zero', () => {
    expect(stepClockTime(0.02, -1, 0.05, true, 20)).toMatchObject({ time: 0, wrapped: false, changed: true });
    expect(stepClockTime(0, -1, 0.05, true, 20)).toMatchObject({ time: 0, wrapped: false, changed: false });
  });

  it('computes timeline windows for loop and non-loop playback', () => {
    expect(clockWindowStart(23.4, false, 20)).toBe(20);
    expect(clockWindowStart(23.4, true, 20)).toBe(0);
    expect(seekClockTime(5, false, 20, 20)).toBe(25);
    expect(seekClockTime(5, true, 20, 20)).toBe(5);
    expect(seekClockTime(99, true, 20)).toBe(20);
  });
});
