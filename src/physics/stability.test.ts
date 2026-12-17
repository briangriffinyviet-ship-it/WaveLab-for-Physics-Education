import { describe, expect, it } from 'vitest';
import { attenuationGain, waveNumber } from './math';
import { field2DValue, analyzeFieldPoint } from './field2d';
import { analyze1DScene, superposition1D, wave1DValue } from './wave1d';
import type { WaveSource1D, WaveSource2D } from './types';

function wave1D(overrides: Partial<WaveSource1D> = {}): WaveSource1D {
  return {
    id: 'stability-1d',
    name: 'edge',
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

function wave2D(overrides: Partial<WaveSource2D> = {}): WaveSource2D {
  return {
    id: 'stability-2d',
    name: 'edge',
    color: '#7fb3c6',
    amplitude: 1,
    frequency: 0.5,
    wavelength: 1,
    speed: 0.5,
    phase: 0,
    x: 0,
    y: 0,
    enabled: true,
    ...overrides,
  };
}

describe('numerical stability guards', () => {
  it('keeps zero frequency and zero wavelength finite', () => {
    const zeroFrequency = wave1D({ frequency: 0, wavelength: 0 });
    expect(Number.isFinite(wave1DValue(zeroFrequency, 1, 2))).toBe(true);
    expect(Number.isFinite(superposition1D([zeroFrequency, zeroFrequency], 1, 2))).toBe(true);
    expect(Number.isFinite(analyze1DScene([zeroFrequency], 1, 2).instantaneous)).toBe(true);
    expect(waveNumber(0)).toBe(0);
    expect(Number.isFinite(field2DValue([wave2D({ frequency: 0, wavelength: 0 })], 1, 1, 1, 'none'))).toBe(true);
  });

  it('handles coincident 2D sources and R = 0 at all attenuation settings', () => {
    for (const mode of ['none', 'cylindrical', 'custom'] as const) {
      const value = field2DValue([wave2D(), wave2D({ phase: Math.PI })], 0, 0, 0, mode, 0.7);
      expect(Number.isFinite(value)).toBe(true);
    }
    const probe = analyzeFieldPoint([wave2D({ phase: Math.PI / 2 }), wave2D()], { x: 0, y: 0 }, 0.3, 'cylindrical');
    expect(Number.isFinite(probe.value)).toBe(true);
    expect(Number.isFinite(probe.meanIntensity)).toBe(true);
  });

  it('clamps an extreme custom attenuation exponent without producing NaN/Infinity', () => {
    for (const exponent of [-100, 0, 0.5, 2, 1e6]) {
      const gain = attenuationGain(0, 'custom', exponent);
      expect(Number.isFinite(gain)).toBe(true);
      expect(Math.abs(gain)).toBeLessThan(1e6);
    }
  });

  it('clips extreme field values and arithmetic at high source counts', () => {
    const sources1D = Array.from({ length: 32 }, (_, i) =>
      wave1D({
        id: `s-${i}`,
        frequency: 0.2 + i * 0.15,
        wavelength: 0.15,
        phase: i * 0.7,
        x0: -7 + (i % 16),
        direction: i % 2 === 0 ? 1 : -1,
      }),
    );
    for (let i = 0; i < 8; i++) {
      expect(Number.isFinite(superposition1D(sources1D, -5 + i, 1.3))).toBe(true);
    }
    const sources2D = Array.from({ length: 32 }, (_, i) =>
      wave2D({
        id: `p-${i}`,
        x: -4 + (i % 8),
        y: -3 + Math.floor(i / 8) * 2,
        frequency: 0.1 + (i % 9) * 0.4,
        wavelength: 0.4 + (i % 5) * 0.3,
      }),
    );
    for (let i = 0; i < 8; i++) {
      const value = field2DValue(sources2D, -3 + i, i * 0.5, 1.4, 'cylindrical');
      expect(Number.isFinite(value)).toBe(true);
    }
  });
});
