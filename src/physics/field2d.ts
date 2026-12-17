import { FIELD_WORLD, FREQUENCY_COHERENCE_TOLERANCE } from './config';
import {
  angularFrequency,
  attenuationGain,
  signedPhase,
  waveNumber,
} from './math';
import type { AttenuationMode, WaveSource2D } from './types';
import { areFrequenciesCoherent } from './wave1d';

export interface FieldContribution {
  sourceId: string;
  name: string;
  color: string;
  distance: number;
  amplitude: number;
  phase: number;
  instantaneous: number;
  omega: number;
}

export interface FieldPointAnalysis {
  point: { x: number; y: number };
  enabledCount: number;
  value: number;
  intensity: number;
  meanIntensity: number;
  coherent: boolean;
  resultantAmplitude: number | null;
  envelope: number | null;
  envelopeRatio: number | null;
  phaseDifference: number | null;
  classification: 'none' | 'incoherent' | 'constructive' | 'destructive' | 'partial';
  contributions: FieldContribution[];
}

export interface FieldGridPair {
  frequency: number;
  omega: number;
  re: Float32Array;
  im: Float32Array;
}

export interface FieldGrid {
  nx: number;
  ny: number;
  pairs: FieldGridPair[];
  coherent: boolean;
  normalization: number;
  /** Local |U| / sum(A_i(R)) when coherent; used for interference contours. */
  ratio: Float32Array | null;
  sourceCount: number;
}

export function pointDistance2D(source: WaveSource2D, x: number, y: number): number {
  return Math.hypot(x - source.x, y - source.y);
}

/** Effective amplitude A_i(R) for one enabled source at a point. */
export function sourceAmplitudeAt(
  source: WaveSource2D,
  x: number,
  y: number,
  attenuation: AttenuationMode,
  customExponent = 0.5,
): number {
  const r = pointDistance2D(source, x, y);
  return Math.max(0, source.amplitude) * attenuationGain(r, attenuation, customExponent);
}

/**
 * psi_i(r,t) = A_i(R_i) cos(k_i R_i - omega_i t + phi_i).
 * The caller decides whether disabled sources are included by passing the
 * effective source set; by default this function evaluates the given source.
 */
export function field2DSourceValue(
  source: WaveSource2D,
  x: number,
  y: number,
  t: number,
  attenuation: AttenuationMode,
  customExponent = 0.5,
): number {
  const r = pointDistance2D(source, x, y);
  const k = waveNumber(source.wavelength);
  const omega = angularFrequency(source.frequency);
  const amplitude = Math.max(0, source.amplitude) * attenuationGain(r, attenuation, customExponent);
  return amplitude * Math.cos(k * r - omega * t + source.phase);
}

export function field2DValue(
  sources: WaveSource2D[],
  x: number,
  y: number,
  t: number,
  attenuation: AttenuationMode,
  customExponent = 0.5,
): number {
  let total = 0;
  for (const source of sources) {
    if (!source.enabled) continue;
    total += field2DSourceValue(source, x, y, t, attenuation, customExponent);
  }
  return total;
}

/**
 * Resultant complex amplitude U = sum A_i(R) exp(i[k_i R + phi_i]).
 * Only meaningful (as a static envelope) when all enabled sources share a
 * frequency; null is returned for mixed-frequency fields.
 */
export function field2DComplexAt(
  sources: WaveSource2D[],
  x: number,
  y: number,
  attenuation: AttenuationMode,
  customExponent = 0.5,
): { re: number; im: number; sumAmplitude: number } | null {
  const enabled = sources.filter((s) => s.enabled);
  if (enabled.length === 0 || !areFrequenciesCoherent(enabled)) return null;
  let re = 0;
  let im = 0;
  let sumAmplitude = 0;
  for (const source of enabled) {
    const r = pointDistance2D(source, x, y);
    const amplitude =
      Math.max(0, source.amplitude) * attenuationGain(r, attenuation, customExponent);
    const k = waveNumber(source.wavelength);
    const spatialPhase = k * r + source.phase;
    re += amplitude * Math.cos(spatialPhase);
    im += amplitude * Math.sin(spatialPhase);
    sumAmplitude += amplitude;
  }
  return { re, im, sumAmplitude };
}

export function analyzeFieldPoint(
  sources: WaveSource2D[],
  point: { x: number; y: number },
  t: number,
  attenuation: AttenuationMode,
  customExponent = 0.5,
): FieldPointAnalysis {
  const enabled = sources.filter((s) => s.enabled);
  const contributions: FieldContribution[] = [];
  let value = 0;
  let sumSquares = 0;

  for (const source of enabled) {
    const r = pointDistance2D(source, point.x, point.y);
    const amplitude =
      Math.max(0, source.amplitude) * attenuationGain(r, attenuation, customExponent);
    const k = waveNumber(source.wavelength);
    const omega = angularFrequency(source.frequency);
    const phase = k * r - omega * t + source.phase;
    const instantaneous = amplitude * Math.cos(phase);
    value += instantaneous;
    sumSquares += amplitude * amplitude;
    contributions.push({
      sourceId: source.id,
      name: source.name,
      color: source.color,
      distance: r,
      amplitude,
      phase,
      instantaneous,
      omega,
    });
  }

  const coherent = areFrequenciesCoherent(enabled);
  const complex = field2DComplexAt(enabled, point.x, point.y, attenuation, customExponent);
  const envelope = complex ? Math.hypot(complex.re, complex.im) : null;
  const sumAmplitude = complex?.sumAmplitude ?? contributions.reduce((acc, c) => acc + c.amplitude, 0);
  const envelopeRatio =
    envelope !== null && sumAmplitude > 1e-12 ? envelope / sumAmplitude : null;

  let phaseDifference: number | null = null;
  if (contributions.length >= 2) {
    phaseDifference = signedPhase(contributions[0].phase - contributions[1].phase);
  }

  let classification: FieldPointAnalysis['classification'];
  if (enabled.length === 0) classification = 'none';
  else if (!coherent) classification = 'incoherent';
  else if (envelopeRatio === null) classification = 'none';
  else if (envelopeRatio >= 0.85) classification = 'constructive';
  else if (envelopeRatio <= 0.15) classification = 'destructive';
  else classification = 'partial';

  return {
    point,
    enabledCount: enabled.length,
    value,
    intensity: value * value,
    meanIntensity: coherent && envelope !== null ? 0.5 * envelope * envelope : 0.5 * sumSquares,
    coherent,
    resultantAmplitude: envelope,
    envelope,
    envelopeRatio,
    phaseDifference,
    classification,
    contributions,
  };
}

/**
 * Build a time-independent complex field cache. Rendering can then animate via
 *   psi(x,y,t) = sum_f [ Re_f cos(omega_f t) + Im_f sin(omega_f t) ],
 * which avoids recomputing one trig pair per source per pixel on every frame.
 */
export function buildFieldGrid(
  sources: WaveSource2D[],
  nx: number,
  ny: number,
  attenuation: AttenuationMode,
  customExponent = 0.5,
): FieldGrid {
  const width = FIELD_WORLD.xMax - FIELD_WORLD.xMin;
  const height = FIELD_WORLD.yMax - FIELD_WORLD.yMin;
  const count = nx * ny;
  const groups = new Map<number, { frequency: number; re: Float32Array; im: Float32Array }>();

  for (const source of sources) {
    const key = Math.round(source.frequency * 1e9) / 1e9;
    if (!groups.has(key)) {
      groups.set(key, {
        frequency: key,
        re: new Float32Array(count),
        im: new Float32Array(count),
      });
    }
  }

  const sumAmplitudeGrid = new Float32Array(count);
  let normalization = 0;

  for (const source of sources) {
    const amplitudeNominal = Math.max(0, source.amplitude);
    if (amplitudeNominal === 0) continue;
    normalization += amplitudeNominal;
    const key = Math.round(source.frequency * 1e9) / 1e9;
    const group = groups.get(key);
    if (!group) continue;
    const k = waveNumber(source.wavelength);
    const phaseOffset = source.phase;

    for (let iy = 0; iy < ny; iy++) {
      const y = FIELD_WORLD.yMin + ((iy + 0.5) / ny) * height;
      const row = iy * nx;
      for (let ix = 0; ix < nx; ix++) {
        const x = FIELD_WORLD.xMin + ((ix + 0.5) / nx) * width;
        const r = Math.hypot(x - source.x, y - source.y);
        const amplitude = amplitudeNominal * attenuationGain(r, attenuation, customExponent);
        const spatial = k * r + phaseOffset;
        const idx = row + ix;
        group.re[idx] += amplitude * Math.cos(spatial);
        group.im[idx] += amplitude * Math.sin(spatial);
        sumAmplitudeGrid[idx] += amplitude;
      }
    }
  }

  const pairs: FieldGridPair[] = [];
  for (const group of groups.values()) {
    pairs.push({
      frequency: group.frequency,
      omega: angularFrequency(group.frequency),
      re: group.re,
      im: group.im,
    });
  }

  const enabledLike = sources;
  const coherent = enabledLike.length > 0 && areFrequenciesCoherent(enabledLike);
  let ratio: Float32Array | null = null;
  if (coherent && pairs.length === 1) {
    ratio = new Float32Array(count);
    const { re, im } = pairs[0];
    for (let i = 0; i < count; i++) {
      const amplitude = Math.hypot(re[i], im[i]);
      ratio[i] = sumAmplitudeGrid[i] > 1e-12 ? amplitude / sumAmplitudeGrid[i] : 0;
    }
  }

  return {
    nx,
    ny,
    pairs,
    coherent,
    normalization: normalization > 1e-12 ? normalization : 1,
    ratio,
    sourceCount: sources.length,
  };
}

export interface TwoSourcePhaseGrid {
  nx: number;
  ny: number;
  values: Float32Array;
  k: number;
}

/**
 * Phase-difference field g(x,y) = k (R1 - R2) + (phi1 - phi2) for two coherent
 * point sources with equal wavelength. Its level sets are the exact nodal and
 * antinodal lines when amplitudes are equal and there is no attenuation.
 */
export function buildTwoSourcePhaseGrid(
  first: WaveSource2D,
  second: WaveSource2D,
  nx: number,
  ny: number,
): TwoSourcePhaseGrid {
  const values = new Float32Array(nx * ny);
  const width = FIELD_WORLD.xMax - FIELD_WORLD.xMin;
  const height = FIELD_WORLD.yMax - FIELD_WORLD.yMin;
  const k = waveNumber(first.wavelength);
  const phaseOffset = first.phase - second.phase;
  for (let iy = 0; iy < ny; iy++) {
    const y = FIELD_WORLD.yMin + ((iy + 0.5) / ny) * height;
    for (let ix = 0; ix < nx; ix++) {
      const x = FIELD_WORLD.xMin + ((ix + 0.5) / nx) * width;
      const r1 = Math.hypot(x - first.x, y - first.y);
      const r2 = Math.hypot(x - second.x, y - second.y);
      values[iy * nx + ix] = k * (r1 - r2) + phaseOffset;
    }
  }
  return { nx, ny, values, k };
}

/** True when exact two-source nodal geometry applies. */
export function hasExactTwoSourceGeometry(
  sources: WaveSource2D[],
  attenuation: AttenuationMode,
): boolean {
  const enabled = sources.filter((s) => s.enabled);
  if (enabled.length !== 2 || attenuation !== 'none') return false;
  if (!areFrequenciesCoherent(enabled)) return false;
  const [a, b] = enabled;
  const freqTolerance = Math.max(1e-12, Math.abs(a.frequency) * FREQUENCY_COHERENCE_TOLERANCE);
  const wavelengthTolerance = Math.max(1e-9, a.wavelength * 1e-9);
  return (
    Math.abs(a.amplitude - b.amplitude) <= 1e-9 &&
    Math.abs(a.frequency - b.frequency) <= freqTolerance &&
    Math.abs(a.wavelength - b.wavelength) <= wavelengthTolerance &&
    pointDistance2D(a, b.x, b.y) > 1e-9
  );
}
