import { describe, expect, it } from 'vitest';
import { FIELD_WORLD } from './config';
import { attenuationGain } from './math';
import {
  analyzeFieldPoint,
  buildFieldGrid,
  buildTwoSourcePhaseGrid,
  field2DComplexAt,
  field2DSourceValue,
  field2DValue,
  hasExactTwoSourceGeometry,
} from './field2d';
import type { WaveSource2D } from './types';

let idCounter = 0;
function point(overrides: Partial<WaveSource2D> = {}): WaveSource2D {
  return {
    id: `p-${idCounter++}`,
    name: 'P',
    color: '#7fb3c6',
    amplitude: 1,
    frequency: 0.5,
    wavelength: 1.2,
    speed: 0.6,
    phase: 0,
    x: 0,
    y: 0,
    enabled: true,
    ...overrides,
  };
}

describe('two-dimensional point-source fields', () => {
  it('two coherent sources with a pi phase difference cancel on the bisector', () => {
    const a = point({ x: -1.5, phase: 0 });
    const b = point({ x: 1.5, phase: Math.PI });
    for (const y of [-2, 0, 2.4]) {
      for (const t of [0, 0.33, 1.1]) {
        expect(field2DValue([a, b], 0, y, t, 'none')).toBeCloseTo(0, 12);
      }
      const analysis = analyzeFieldPoint([a, b], { x: 0, y }, 0.4, 'none');
      expect(analysis.classification).toBe('destructive');
      expect(analysis.phaseDifference).toBeCloseTo(Math.PI, 10);
    }
  });

  it('changing a source position changes the field at a probe', () => {
    const source = point({ x: 0, y: 0 });
    const near = field2DValue([source], 1, 0.8, 0.3, 'none');
    const moved = point({ x: 1.4, y: -0.6 });
    const far = field2DValue([moved], 1, 0.8, 0.3, 'none');
    expect(near).not.toBeCloseTo(far, 3);
  });

  it('a source produces a finite field at R = 0 with every attenuation model', () => {
    for (const mode of ['none', 'cylindrical', 'custom'] as const) {
      const gain = attenuationGain(0, mode, 0.65);
      expect(Number.isFinite(gain)).toBe(true);
      expect(gain).toBeGreaterThan(0);
      const value = field2DSourceValue(point({ x: 0, y: 0, phase: 0 }), 0, 0, 0, mode, 0.65);
      expect(Number.isFinite(value)).toBe(true);
    }
  });

  it('cylindrical attenuation approaches 1/sqrt(R) away from the source', () => {
    const rFar = 100;
    const gain = attenuationGain(rFar, 'cylindrical');
    expect(gain).toBeCloseTo(1 / Math.sqrt(rFar), 3);
    expect(attenuationGain(0, 'none')).toBe(1);
    expect(attenuationGain(2, 'custom', 0)).toBeCloseTo(1, 12);
  });

  it('equal-frequency interference pattern is time-independent in envelope form', () => {
    const a = point({ x: -1.5, y: 0 });
    const b = point({ x: 1.5, y: 0, phase: Math.PI / 3 });
    const u0 = field2DComplexAt([a, b], 0.2, 1.2, 'none');
    const u1 = field2DComplexAt([a, b], 0.2, 1.2, 'none');
    expect(u0).not.toBeNull();
    expect(u0!.re).toBeCloseTo(u1!.re, 12);
    expect(u0!.im).toBeCloseTo(u1!.im, 12);
  });

  it('different frequencies produce a field pattern that varies in time', () => {
    const a = point({ frequency: 0.5 });
    const b = point({ x: 1.7, frequency: 0.83 });
    expect(field2DComplexAt([a, b], 0.2, 0.4, 'none')).toBeNull();
    const first = analyzeFieldPoint([a, b], { x: 0.2, y: 0.4 }, 0.1, 'none');
    const second = analyzeFieldPoint([a, b], { x: 0.2, y: 0.4 }, 1.1, 'none');
    expect(first.classification).toBe('incoherent');
    expect(Math.abs(first.value - second.value)).toBeGreaterThan(1e-3);
  });

  it('20 sources are superposed without dropping contributions', () => {
    const sources = Array.from({ length: 20 }, (_, i) =>
      point({
        x: -4.5 + (i % 5) * 2.25,
        y: -3 + Math.floor(i / 5) * 2,
        amplitude: 0.3 + (i % 3) * 0.25,
        frequency: 0.3 + (i % 4) * 0.17,
        wavelength: 0.8 + (i % 3) * 0.35,
        phase: (i * Math.PI) / 4,
      }),
    );
    const probe = { x: 0.8, y: -0.4 };
    const t = 0.87;
    let manual = 0;
    for (const s of sources) {
      manual += s.amplitude * Math.cos((2 * Math.PI / s.wavelength) * Math.hypot(probe.x - s.x, probe.y - s.y) - 2 * Math.PI * s.frequency * t + s.phase);
    }
    expect(field2DValue(sources, probe.x, probe.y, t, 'none')).toBeCloseTo(manual, 10);
    expect(analyzeFieldPoint(sources, probe, t, 'none').enabledCount).toBe(20);
  });

  it('supports zero amplitude and disabled sources', () => {
    const live = point({ x: 0.5, y: 0.5 });
    const zero = point({ amplitude: 0 });
    const off = point({ enabled: false, amplitude: 4 });
    expect(field2DValue([live, zero, off], 0.9, 0.2, 0.3, 'none')).toBeCloseTo(
      field2DWave(live, 0.9, 0.2, 0.3),
      12,
    );
    expect(analyzeFieldPoint([zero], { x: 0, y: 0 }, 0, 'none').classification).toBe('none');
  });

  it('exact two-source nodal geometry requires equal amplitudes, wavelengths and no attenuation', () => {
    const a = point({ x: -1.5 });
    const b = point({ x: 1.5, phase: Math.PI / 2 });
    expect(hasExactTwoSourceGeometry([a, b], 'none')).toBe(true);
    expect(hasExactTwoSourceGeometry([a, b], 'cylindrical')).toBe(false);
    expect(hasExactTwoSourceGeometry([a, point({ x: 1.5, amplitude: 0.8 })], 'none')).toBe(false);
  });

  it('builds a cached grid whose reconstructed value matches direct evaluation', () => {
    const sources = [
      point({ x: -1.4, y: 0.2, frequency: 0.6, wavelength: 1.1, phase: 0.3 }),
      point({ x: 1.2, y: -0.7, frequency: 0.6, wavelength: 1.1, phase: 2.1 }),
      point({ x: 0.4, y: 1.7, frequency: 0.9, wavelength: 0.8, phase: 0.9 }),
    ];
    const nx = 16;
    const ny = 12;
    const grid = buildFieldGrid(sources, nx, ny, 'cylindrical');
    expect(grid.pairs.length).toBe(2);
    expect(grid.coherent).toBe(false);
    const ix = 7;
    const iy = 5;
    const x = FIELD_WORLD.xMin + ((ix + 0.5) / nx) * (FIELD_WORLD.xMax - FIELD_WORLD.xMin);
    const y = FIELD_WORLD.yMin + ((iy + 0.5) / ny) * (FIELD_WORLD.yMax - FIELD_WORLD.yMin);
    const t = 0.77;
    let reconstructed = 0;
    for (const pair of grid.pairs) {
      const idx = iy * nx + ix;
      reconstructed += pair.re[idx] * Math.cos(pair.omega * t) + pair.im[idx] * Math.sin(pair.omega * t);
    }
    // Spatial phasors are cached in Float32Array for render speed.
    expect(reconstructed).toBeCloseTo(field2DValue(sources, x, y, t, 'cylindrical'), 6);
  });

  it('builds a coherent ratio grid with values in [0,1]', () => {
    const sources = [
      point({ x: -1.5, frequency: 0.5, wavelength: 1 }),
      point({ x: 1.5, frequency: 0.5, wavelength: 1, phase: Math.PI / 2 }),
    ];
    const grid = buildFieldGrid(sources, 24, 18, 'none');
    expect(grid.coherent).toBe(true);
    expect(grid.ratio).not.toBeNull();
    for (const value of grid.ratio!) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1.0000001);
    }
  });

  it('phase-difference grid is at zero on the perpendicular bisector', () => {
    const a = point({ x: -2, y: 0 });
    const b = point({ x: 2, y: 0 });
    const grid = buildTwoSourcePhaseGrid(a, b, 21, 21);
    const center = Math.floor(21 / 2) * 21 + Math.floor(21 / 2);
    expect(Math.abs(grid.values[center])).toBeLessThan(1e-6);
  });
});

function field2DWave(source: WaveSource2D, x: number, y: number, t: number): number {
  return field2DSourceValue(source, x, y, t, 'none');
}
