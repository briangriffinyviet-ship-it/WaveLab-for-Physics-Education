import { FREQUENCY_COHERENCE_TOLERANCE } from './config';
import { angularFrequency, signedPhase, waveNumber, wrapPhase } from './math';
import type { WaveSource1D } from './types';

export interface ComplexAmplitude {
  re: number;
  im: number;
}

export interface Scene1DAnalysis {
  enabledCount: number;
  totalAmplitude: number;
  instantaneous: number;
  coherent: boolean;
  envelope: number | null;
  envelopeRatio: number | null;
  phaseDifference: number | null;
  frequencySpread: number;
  beatFrequency: number;
  beatPeriod: number;
  classification: 'none' | 'incoherent' | 'constructive' | 'destructive' | 'partial';
}

/** y_i(x,t) = A_i cos(k_i d_i (x - x0_i) - omega_i t + phi_i). */
export function wave1DValue(source: WaveSource1D, x: number, t: number): number {
  const k = waveNumber(source.wavelength);
  const omega = angularFrequency(source.frequency);
  const phase = k * source.direction * (x - source.x0) - omega * t + source.phase;
  return source.amplitude * Math.cos(phase);
}

export function enabledSources1D(sources: WaveSource1D[]): WaveSource1D[] {
  return sources.filter((s) => s.enabled);
}

export function superposition1D(sources: WaveSource1D[], x: number, t: number): number {
  let total = 0;
  for (const s of sources) {
    if (!s.enabled) continue;
    total += wave1DValue(s, x, t);
  }
  return total;
}

export function totalAmplitude1D(sources: WaveSource1D[]): number {
  let total = 0;
  for (const s of sources) {
    if (s.enabled) total += Math.max(0, s.amplitude);
  }
  return total;
}

export function areFrequenciesCoherent(
  sources: Array<{ enabled?: boolean; frequency: number }>,
): boolean {
  const list = sources.filter((s) => s.enabled !== false);
  if (list.length === 0) return false;
  const reference = list[0].frequency;
  const tolerance = Math.max(1e-12, Math.abs(reference) * FREQUENCY_COHERENCE_TOLERANCE);
  return list.every((s) => Math.abs(s.frequency - reference) <= tolerance);
}

/** Spatial complex amplitude for one wave: A exp(i [k d (x-x0) + phi]). */
export function complexAmplitudeAt(source: WaveSource1D, x: number): ComplexAmplitude {
  const k = waveNumber(source.wavelength);
  const spatial = k * source.direction * (x - source.x0) + source.phase;
  const amplitude = Math.max(0, source.amplitude);
  return {
    re: amplitude * Math.cos(spatial),
    im: amplitude * Math.sin(spatial),
  };
}

/**
 * Static envelope |U(x)| for a set of enabled waves. It exists only when all
 * enabled waves share one temporal frequency. Returns null otherwise.
 */
export function envelope1DAt(sources: WaveSource1D[], x: number): number | null {
  const enabled = enabledSources1D(sources);
  if (enabled.length === 0 || !areFrequenciesCoherent(enabled)) return null;
  let re = 0;
  let im = 0;
  for (const source of enabled) {
    const c = complexAmplitudeAt(source, x);
    re += c.re;
    im += c.im;
  }
  return Math.hypot(re, im);
}

/** Instantaneous phase of a source at a point, including -omega t. */
export function instantaneousPhaseAt(source: WaveSource1D, x: number, t: number): number {
  const k = waveNumber(source.wavelength);
  const omega = angularFrequency(source.frequency);
  return k * source.direction * (x - source.x0) - omega * t + source.phase;
}

export function enabledBeatFrequency(sources: WaveSource1D[]): number {
  const enabled = enabledSources1D(sources);
  let smallest = Infinity;
  for (let i = 0; i < enabled.length; i++) {
    for (let j = i + 1; j < enabled.length; j++) {
      const difference = Math.abs(enabled[i].frequency - enabled[j].frequency);
      if (difference > 1e-12 && difference < smallest) smallest = difference;
    }
  }
  return Number.isFinite(smallest) ? smallest : 0;
}

export function analyze1DScene(
  sources: WaveSource1D[],
  x: number,
  t: number,
): Scene1DAnalysis {
  const enabled = enabledSources1D(sources);
  const total = totalAmplitude1D(sources);
  const instantaneous = superposition1D(sources, x, t);
  const coherent = areFrequenciesCoherent(enabled);
  const envelope = coherent ? envelope1DAt(sources, x) : null;
  const envelopeRatio =
    coherent && envelope !== null && total > 1e-12 ? envelope / total : null;

  let phaseDifference: number | null = null;
  if (enabled.length >= 2) {
    phaseDifference = signedPhase(
      instantaneousPhaseAt(enabled[0], x, t) - instantaneousPhaseAt(enabled[1], x, t),
    );
  }

  let frequencySpread = 0;
  if (enabled.length >= 2) {
    const { min, max } = frequencyExtent(enabled);
    frequencySpread = max - min;
  }
  const beatFrequency = enabledBeatFrequency(enabled);
  const beatPeriod = beatFrequency > 0 ? 1 / beatFrequency : Infinity;

  let classification: Scene1DAnalysis['classification'];
  if (enabled.length === 0) classification = 'none';
  else if (!coherent) classification = 'incoherent';
  else if (envelopeRatio === null) classification = 'none';
  else if (envelopeRatio >= 0.85) classification = 'constructive';
  else if (envelopeRatio <= 0.15) classification = 'destructive';
  else classification = 'partial';

  return {
    enabledCount: enabled.length,
    totalAmplitude: total,
    instantaneous,
    coherent,
    envelope,
    envelopeRatio,
    phaseDifference,
    frequencySpread,
    beatFrequency,
    beatPeriod,
    classification,
  };
}

export function frequencyExtent(
  sources: Array<{ frequency: number }>,
): { min: number; max: number } {
  if (sources.length === 0) return { min: 0, max: 0 };
  let min = Infinity;
  let max = -Infinity;
  for (const s of sources) {
    if (s.frequency < min) min = s.frequency;
    if (s.frequency > max) max = s.frequency;
  }
  return { min, max };
}

/** Normalised phase for labels; simply exposes wrapPhase for UI consumers. */
export function sourceInitialPhase(source: WaveSource1D, angleUnit: 'deg' | 'rad'): number {
  const phase = wrapPhase(source.phase);
  return angleUnit === 'deg' ? (phase * 180) / Math.PI : phase;
}

export function directionUnit(direction: 1 | -1): number {
  return direction;
}
