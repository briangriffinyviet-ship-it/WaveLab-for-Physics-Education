import { describe, expect, it } from 'vitest';
import {
  describeShmState,
  initialPhaseForCurrentPhase,
  nearestSpecialPhase,
  shmAt,
} from './shm';

const amplitude = 2;
const frequency = 0.75;
const A = amplitude;
const f = frequency;
const omega = 2 * Math.PI * f;

describe('simple harmonic motion', () => {
  it('matches the four special phase states', () => {
    const cases = [
      { phase: 0, x: A, v: 0, a: -omega * omega * A },
      { phase: Math.PI / 2, x: 0, v: -A * omega, a: 0 },
      { phase: Math.PI, x: -A, v: 0, a: omega * omega * A },
      { phase: (3 * Math.PI) / 2, x: 0, v: A * omega, a: 0 },
    ];
    for (const c of cases) {
      const sample = shmAt(A, f, c.phase, 0);
      expect(sample.x).toBeCloseTo(c.x, 10);
      expect(sample.v).toBeCloseTo(c.v, 10);
      expect(sample.a).toBeCloseTo(c.a, 10);
    }
  });

  it('has the negative sign in v = -A omega sin(omega t + phi)', () => {
    const sample = shmAt(A, f, 0, 1 / (4 * f));
    expect(sample.v).toBeCloseTo(-A * omega, 9);
  });

  it('velocity is a quarter cycle ahead of displacement', () => {
    for (const t of [0.1, 0.4, 1.23]) {
      const now = shmAt(A, f, 0.2, t);
      const later = shmAt(A, f, 0.2, t + (1 / f) / 4);
      // At the quarter-period-later state, x is where v/omega was.
      expect(later.x).toBeCloseTo(now.v / omega, 9);
    }
  });

  it('acceleration is exactly opposite to displacement', () => {
    for (const t of [0, 0.19, 0.73, 3.1]) {
      const s = shmAt(A, f, 0.4, t);
      expect(s.a).toBeCloseTo(-omega * omega * s.x, 10);
      expect(Math.sign(s.a) === -Math.sign(s.x) || s.x === 0).toBe(true);
    }
  });

  it('amplitude and frequency scale maxima as A omega and A omega^2', () => {
    const s = shmAt(A, f, 0.3, 0.2);
    expect(s.maxVelocity).toBeCloseTo(A * omega, 12);
    expect(s.maxAcceleration).toBeCloseTo(A * omega * omega, 12);
    expect(s.period).toBeCloseTo(1 / f, 12);
  });

  it('aligns the current phase by adjusting the initial phase', () => {
    const t = 2.7;
    const target = Math.PI / 2;
    const phi = initialPhaseForCurrentPhase(f, t, target);
    const sample = shmAt(A, f, phi, t);
    expect(sample.theta).toBeCloseTo(target, 9);
    // At theta = pi/2 with a positive amplitude, x = 0 and v = -A omega.
    expect(sample.x).toBeCloseTo(0, 9);
    expect(sample.v).toBeCloseTo(-A * omega, 9);
  });

  it('handles A = 0 and f > 0 without NaN', () => {
    const s = shmAt(0, f, 0.3, 1.2);
    expect(s.x).toBeCloseTo(0, 12);
    expect(s.v).toBeCloseTo(0, 12);
    expect(s.a).toBeCloseTo(0, 12);
    expect(describeShmState(0, s).label).toBe('静止于平衡位置');
  });

  it('describes the current motion without a canned animation', () => {
    const right = shmAt(A, f, 0, 0);
    expect(describeShmState(A, right).label).toBe('正最大位移');
    const left = shmAt(A, f, Math.PI, 0);
    expect(describeShmState(A, left).label).toBe('负最大位移');
    const through = shmAt(A, f, Math.PI / 2, 0);
    expect(describeShmState(A, through).label).toContain('向左');
  });

  it('finds the closest special phase row', () => {
    expect(nearestSpecialPhase(0.01).label).toBe('0');
    expect(nearestSpecialPhase(Math.PI / 2 + 0.01).label).toBe('π/2');
    expect(nearestSpecialPhase(Math.PI - 0.01).label).toBe('π');
    expect(nearestSpecialPhase(2 * Math.PI - 0.01).label).toBe('0');
  });
});
