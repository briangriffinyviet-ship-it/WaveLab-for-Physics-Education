import { TAU } from './math';
import type { BeatWave } from './types';

export interface BeatPairInfo {
  firstIndex: number;
  secondIndex: number;
  difference: number;
  period: number;
}

export interface BeatAnalysis {
  value: number;
  envelope: number;
  analyticRe: number;
  analyticIm: number;
  maxEnvelope: number;
  frequencySpread: number;
  beatFrequency: number;
  beatPeriod: number;
  pairs: BeatPairInfo[];
}

/**
 * y(t) = sum A_i cos(2 pi f_i t + phi_i).
 *
 * All frequencies are positive, so the analytic signal is simply
 *   z(t) = sum A_i exp(i(2 pi f_i t + phi_i)),
 * and the physical amplitude envelope is |z(t)|. This is exact for any number
 * of sinusoidal components, not only the classic two-equal-amplitude case.
 */
export function beatAnalytic(
  waves: BeatWave[],
  t: number,
): { re: number; im: number; envelope: number; value: number } {
  let re = 0;
  let im = 0;
  for (const wave of waves) {
    const theta = TAU * wave.frequency * t + wave.phase;
    re += wave.amplitude * Math.cos(theta);
    im += wave.amplitude * Math.sin(theta);
  }
  return { re, im, envelope: Math.hypot(re, im), value: re };
}

export function beatValue(waves: BeatWave[], t: number): number {
  let value = 0;
  for (const wave of waves) {
    value += wave.amplitude * Math.cos(TAU * wave.frequency * t + wave.phase);
  }
  return value;
}

export function beatEnvelope(waves: BeatWave[], t: number): number {
  return beatAnalytic(waves, t).envelope;
}

export function beatPairInfo(waves: BeatWave[]): BeatPairInfo[] {
  const pairs: BeatPairInfo[] = [];
  for (let i = 0; i < waves.length; i++) {
    for (let j = i + 1; j < waves.length; j++) {
      const difference = Math.abs(waves[i].frequency - waves[j].frequency);
      pairs.push({
        firstIndex: i,
        secondIndex: j,
        difference,
        period: difference > 1e-12 ? 1 / difference : Infinity,
      });
    }
  }
  return pairs.sort((a, b) => a.difference - b.difference);
}

export function analyzeBeats(waves: BeatWave[], t: number): BeatAnalysis {
  const analytic = beatAnalytic(waves, t);
  const frequencies = waves.map((w) => w.frequency);
  const frequencySpread =
    frequencies.length > 0 ? Math.max(...frequencies) - Math.min(...frequencies) : 0;
  const pairs = beatPairInfo(waves);
  const smallest = pairs.find((p) => p.difference > 1e-12);
  const beatFrequency = smallest?.difference ?? 0;
  const beatPeriod = beatFrequency > 0 ? 1 / beatFrequency : Infinity;
  const maxEnvelope = waves.reduce((sum, wave) => sum + Math.max(0, wave.amplitude), 0);

  return {
    value: analytic.value,
    envelope: analytic.envelope,
    analyticRe: analytic.re,
    analyticIm: analytic.im,
    maxEnvelope,
    frequencySpread,
    beatFrequency,
    beatPeriod,
    pairs,
  };
}

/** Window (seconds) used by the beat oscilloscope. */
export function effectiveBeatWindow(
  waves: BeatWave[],
  autoWindow: boolean,
  manualWindowSec: number,
): number {
  if (!autoWindow) return Math.min(12, Math.max(0.01, manualWindowSec));
  const music = analyzeBeats(waves, 0);
  const maxFrequency = Math.max(0.2, ...waves.map((w) => w.frequency));
  if (music.beatFrequency > 1e-9) {
    return Math.min(8, Math.max(0.02, 4 * music.beatPeriod));
  }
  return Math.min(8, Math.max(0.005, 4 / maxFrequency));
}

/** Classic two-wave beat formula for equal amplitudes. */
export function classicBeatEnvelope(
  a1: number,
  f1: number,
  phi1: number,
  a2: number,
  f2: number,
  phi2: number,
  t: number,
): number {
  if (Math.abs(a1 - a2) > 1e-12) {
    return beatEnvelope(
      [
        { id: 'a', color: '', amplitude: a1, frequency: f1, phase: phi1 },
        { id: 'b', color: '', amplitude: a2, frequency: f2, phase: phi2 },
      ],
      t,
    );
  }
  return Math.abs(
    2 * a1 * Math.cos(Math.PI * (f1 - f2) * t + (phi1 - phi2) / 2),
  );
}
