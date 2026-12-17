import { describe, expect, it } from 'vitest';
import { WAVE_LIMITS_1D, WAVE_LIMITS_2D } from './config';
import { applyKinematicEdit } from './kinematics';
import type { ConstraintMode, WaveKinematics } from './types';

const base: WaveKinematics = {
  amplitude: 1,
  frequency: 1,
  wavelength: 2,
  speed: 2,
  phase: 0,
};

function expectConsistent(w: WaveKinematics, mode: ConstraintMode) {
  expect(w.speed).toBeCloseTo(w.frequency * w.wavelength, 10);
  if (mode === 'fixedSpeed') {
    expect(w.speed).toBeCloseTo(base.speed, 10);
  } else {
    // fixedWavelength anchor can itself be edited; after an f/v edit lambda stays put.
  }
}

describe('wave kinematics v = f lambda', () => {
  it('fixed speed: editing frequency recalculates wavelength', () => {
    const next = applyKinematicEdit(base, 'frequency', 2, 'fixedSpeed', WAVE_LIMITS_1D);
    expect(next.frequency).toBeCloseTo(2, 10);
    expect(next.speed).toBeCloseTo(2, 10);
    expect(next.wavelength).toBeCloseTo(1, 10);
    expectConsistent(next, 'fixedSpeed');
  });

  it('fixed speed: editing wavelength recalculates frequency', () => {
    const next = applyKinematicEdit(base, 'wavelength', 4, 'fixedSpeed', WAVE_LIMITS_1D);
    expect(next.wavelength).toBeCloseTo(4, 10);
    expect(next.frequency).toBeCloseTo(0.5, 10);
    expect(next.speed).toBeCloseTo(2, 10);
  });

  it('fixed wavelength: editing frequency recalculates speed', () => {
    const next = applyKinematicEdit(base, 'frequency', 3, 'fixedWavelength', WAVE_LIMITS_1D);
    expect(next.frequency).toBeCloseTo(3, 10);
    expect(next.wavelength).toBeCloseTo(2, 10);
    expect(next.speed).toBeCloseTo(6, 10);
  });

  it('fixed wavelength: editing speed recalculates frequency', () => {
    const next = applyKinematicEdit(base, 'speed', 5, 'fixedWavelength', WAVE_LIMITS_1D);
    expect(next.wavelength).toBeCloseTo(2, 10);
    expect(next.speed).toBeCloseTo(5, 10);
    expect(next.frequency).toBeCloseTo(2.5, 10);
  });

  it('normalises initial phase', () => {
    const next = applyKinematicEdit(base, 'phase', -Math.PI / 2, 'fixedSpeed', WAVE_LIMITS_1D);
    expect(next.phase).toBeCloseTo((3 * Math.PI) / 2, 10);
  });

  it('never leaves the feasible set across wide slider inputs', () => {
    for (const limits of [WAVE_LIMITS_1D, WAVE_LIMITS_2D]) {
      for (const mode of ['fixedSpeed', 'fixedWavelength'] as ConstraintMode[]) {
        for (const field of ['frequency', 'wavelength', 'speed'] as const) {
          for (const value of [-100, 0, 0.0001, 0.2, 1, 3.7, 1000]) {
            const next = applyKinematicEdit(base, field, value, mode, limits);
            expect(Number.isFinite(next.frequency)).toBe(true);
            expect(Number.isFinite(next.wavelength)).toBe(true);
            expect(Number.isFinite(next.speed)).toBe(true);
            expect(next.speed).toBeCloseTo(next.frequency * next.wavelength, 9);
            expect(next.frequency).toBeGreaterThanOrEqual(limits.fMin - 1e-12);
            expect(next.frequency).toBeLessThanOrEqual(limits.fMax + 1e-12);
            expect(next.wavelength).toBeGreaterThanOrEqual(limits.lambdaMin - 1e-12);
            expect(next.wavelength).toBeLessThanOrEqual(limits.lambdaMax + 1e-12);
            expect(next.speed).toBeGreaterThanOrEqual(limits.speedMin - 1e-12);
            expect(next.speed).toBeLessThanOrEqual(limits.speedMax + 1e-12);
          }
        }
      }
    }
  });
});
