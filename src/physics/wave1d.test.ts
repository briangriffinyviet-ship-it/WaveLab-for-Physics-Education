import { describe, expect, it } from 'vitest';
import {
  analyze1DScene,
  areFrequenciesCoherent,
  envelope1DAt,
  superposition1D,
  wave1DValue,
} from './wave1d';
import type { WaveSource1D } from './types';

let idCounter = 0;
function wave(overrides: Partial<WaveSource1D> = {}): WaveSource1D {
  return {
    id: `test-${idCounter++}`,
    name: 'test',
    color: '#7fb3c6',
    amplitude: 1,
    frequency: 0.5,
    wavelength: 2,
    speed: 1,
    phase: 0,
    x0: 0,
    direction: 1,
    enabled: true,
    visible: true,
    ...overrides,
  };
}

describe('one-dimensional harmonic travelling waves', () => {
  it('two in-phase equal waves superpose to 2A', () => {
    const a = wave({ x0: 0, phase: 0 });
    const b = wave({ x0: 0, phase: 0 });
    for (const t of [0, 0.31, 1.7]) {
      expect(superposition1D([a, b], 1.2, t)).toBeCloseTo(2 * Math.cos((2 * Math.PI / 2) * 1.2 - 2 * Math.PI * 0.5 * t), 10);
    }
    const analysis = analyze1DScene([a, b], 1.2, 0.3);
    expect(analysis.envelope).toBeCloseTo(2, 10);
    expect(analysis.classification).toBe('constructive');
  });

  it('two anti-phase equal waves cancel identically', () => {
    const a = wave({ x0: 0, phase: 0 });
    const b = wave({ x0: 0, phase: Math.PI });
    for (const t of [0, 0.2, 1.3]) {
      for (const x of [-3, 0, 2.4]) {
        expect(superposition1D([a, b], x, t)).toBeCloseTo(0, 12);
      }
    }
    const analysis = analyze1DScene([a, b], 0, 0);
    expect(analysis.envelope).toBeCloseTo(0, 12);
    expect(analysis.classification).toBe('destructive');
    expect(analysis.phaseDifference).toBeCloseTo(Math.PI, 12);
  });

  it('propagates in the labelled direction', () => {
    for (const direction of [1, -1] as const) {
      const w = wave({ direction, x0: 1, speed: 2, frequency: 1, wavelength: 2 });
      for (const t of [0, 0.25, 0.9]) {
        const crestX = 1 + direction * 2 * t;
        expect(wave1DValue(w, crestX, t)).toBeCloseTo(w.amplitude, 10);
      }
    }
  });

  it('initial phase changes the state at t = 0', () => {
    const zero = wave({ phase: 0 });
    const quarter = wave({ phase: Math.PI / 2 });
    expect(wave1DValue(zero, 0, 0)).toBeCloseTo(1, 12);
    expect(wave1DValue(quarter, 0, 0)).toBeCloseTo(0, 12);
  });

  it('moving the source position changes the local wave phase', () => {
    const left = wave({ x0: 0 });
    const right = wave({ x0: 0.5 });
    expect(superposition1D([left], 1, 0.2)).not.toBeCloseTo(superposition1D([right], 1, 0.2), 3);
  });

  it('dynamic superposition for 2, 5, 10 and 20 sources matches direct summation', () => {
    for (const count of [2, 5, 10, 20]) {
      const sources = Array.from({ length: count }, (_, i) =>
        wave({
          amplitude: 0.4 + (i % 5) * 0.1,
          frequency: 0.3 + (i % 4) * 0.2,
          wavelength: 0.8 + (i % 6) * 0.3,
          phase: (i * Math.PI) / 7,
          x0: -4 + i * 0.43,
          direction: i % 2 === 0 ? 1 : -1,
        }),
      );
      const x = 0.73;
      const t = 1.21;
      let manual = 0;
      for (const s of sources) {
        manual += s.amplitude * Math.cos((2 * Math.PI / s.wavelength) * s.direction * (x - s.x0) - 2 * Math.PI * s.frequency * t + s.phase);
      }
      expect(superposition1D(sources, x, t)).toBeCloseTo(manual, 10);
      expect(analyze1DScene(sources, x, t).enabledCount).toBe(count);
    }
  });

  it('disabled sources do not contribute; hidden sources still participate in the sum', () => {
    const a = wave();
    const disabled = wave({ enabled: false });
    const hidden = wave({ visible: false, phase: Math.PI });
    expect(superposition1D([a, disabled], 0, 0)).toBeCloseTo(wave1DValue(a, 0, 0), 12);
    expect(superposition1D([a, hidden], 0, 0)).toBeCloseTo(0, 12);
  });

  it('static envelope exists only for a single temporal frequency', () => {
    const a = wave({ x0: -1 });
    const b = wave({ x0: 1, phase: Math.PI / 3 });
    expect(areFrequenciesCoherent([a, b])).toBe(true);
    const env = envelope1DAt([a, b], 0);
    expect(env).not.toBeNull();
    expect(env!).toBeGreaterThan(0);
    const c = wave({ frequency: 0.7 });
    expect(areFrequenciesCoherent([a, c])).toBe(false);
    expect(envelope1DAt([a, c], 0)).toBeNull();
    expect(analyze1DScene([a, c], 0, 0).envelope).toBeNull();
  });

  it('reports the beat frequency of two close frequencies', () => {
    const a = wave({ frequency: 440, amplitude: 1 });
    const b = wave({ frequency: 442, amplitude: 1 });
    const analysis = analyze1DScene([a, b], 0, 0.13);
    expect(analysis.beatFrequency).toBeCloseTo(2, 9);
    expect(analysis.beatPeriod).toBeCloseTo(0.5, 9);
    expect(analysis.coherent).toBe(false);
  });

  it('handles zero amplitude sources without losing other contributions', () => {
    const zero = wave({ amplitude: 0 });
    const b = wave({ phase: Math.PI / 2 });
    expect(superposition1D([zero, b], 0.4, 0.2)).toBeCloseTo(superposition1D([b], 0.4, 0.2), 12);
    expect(analyze1DScene([zero], 0, 0).classification).toBe('none');
  });
});
