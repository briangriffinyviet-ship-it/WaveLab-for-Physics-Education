import { describe, expect, it } from 'vitest';
import { standingAnalysis, standingWaveType, standingWaveValue } from './standing';
import type { StandingWave } from './types';

function sw(overrides: Partial<StandingWave> = {}): StandingWave {
  return {
    amplitude: 1,
    frequency: 0.5,
    wavelength: 4,
    phase: 0,
    direction: 1,
    ...overrides,
  };
}

describe('standing waves', () => {
  it('identifies the classic node and antinode positions', () => {
    const a = sw();
    const b = sw({ direction: -1 });
    const analysis = standingAnalysis(a, b);
    expect(analysis.stable).toBe(true);
    const nodes = analysis.perfectNodePositions;
    for (const expected of [-7, -5, -3, -1, 1, 3, 5, 7]) {
      expect(nodes.some((x) => Math.abs(x - expected) < 1e-9)).toBe(true);
    }
    const antinodes = analysis.antinodePositions;
    for (const expected of [-8, -6, -4, -2, 0, 2, 4, 6, 8]) {
      expect(antinodes.some((x) => Math.abs(x - expected) < 1e-9)).toBe(true);
    }
    expect(analysis.nodeSpacing).toBeCloseTo(2, 10);
    expect(analysis.antinodeSpacing).toBeCloseTo(2, 10);
    expect(analysis.envelopePeak).toBeCloseTo(2, 10);
  });

  it('composing the two waves gives 2A cos(kx) cos(omega t)', () => {
    const a = sw();
    const b = sw({ direction: -1 });
    const k = (2 * Math.PI) / a.wavelength;
    const omega = 2 * Math.PI * a.frequency;
    for (const t of [0, 0.3, 1.4]) {
      for (const x of [-2.1, 0.7, 3.4]) {
        expect(standingWaveValue(a, b, x, t)).toBeCloseTo(
          2 * a.amplitude * Math.cos(k * x) * Math.cos(omega * t),
          10,
        );
      }
    }
  });

  it('places nodes where the instantaneous sum vanishes at every time', () => {
    const a = sw({ phase: 0.3 });
    const b = sw({ direction: -1, phase: -0.8 });
    const analysis = standingAnalysis(a, b);
    expect(analysis.stable).toBe(true);
    for (const x of analysis.perfectNodePositions) {
      for (const t of [0, 0.21, 1.73]) {
        expect(Math.abs(standingWaveValue(a, b, x, t))).toBeLessThan(1e-9);
      }
      expect(analysis.envelopeAt!(x)).toBeLessThan(1e-9);
    }
    for (const x of analysis.antinodePositions) {
      expect(analysis.envelopeAt!(x)).toBeCloseTo(2 * a.amplitude, 9);
    }
  });

  it('changing the relative phase shifts the pattern by half the phase', () => {
    const base = standingAnalysis(sw({ phase: 0 }), sw({ direction: -1, phase: 0 }));
    const shifted = standingAnalysis(sw({ phase: Math.PI / 2 }), sw({ direction: -1, phase: 0 }));
    // d(phase_diff)/2 = pi/4 -> shift = (pi/4)/k = lambda/8.
    const shift = Math.PI / 4 / ((2 * Math.PI) / 4);
    expect(
      shifted.perfectNodePositions.some((x) => Math.abs(x - (base.perfectNodePositions[0] - shift)) < 1e-8),
    ).toBe(true);
  });

  it('reports non-standing conditions instead of faking a standing pattern', () => {
    const cases: Array<[StandingWave, StandingWave]> = [
      [sw(), sw({ direction: -1, amplitude: 0.7 })],
      [sw(), sw({ direction: -1, frequency: 0.7 })],
      [sw(), sw({ direction: -1, wavelength: 3 })],
      [sw(), sw({ direction: 1 })],
    ];
    for (const [a, b] of cases) {
      const analysis = standingAnalysis(a, b);
      expect(analysis.stable).toBe(false);
      expect(analysis.perfectNodePositions).toEqual([]);
      expect(analysis.antinodePositions).toEqual([]);
      expect(analysis.envelopeAt).toBeNull();
      expect(standingWaveType(a, b)).toBe('general');
    }
  });

  it('a zero amplitude pair is not a meaningful standing wave', () => {
    expect(standingAnalysis(sw({ amplitude: 0 }), sw({ direction: -1, amplitude: 0 })).stable).toBe(false);
  });
});
