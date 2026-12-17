import { FREQUENCY_COHERENCE_TOLERANCE, STANDING_LIMITS } from './config';
import { angularFrequency, waveNumber } from './math';
import type { StandingWave } from './types';

export interface StandingAnalysis {
  stable: boolean;
  conditions: {
    equalAmplitude: boolean;
    equalFrequency: boolean;
    equalWavelength: boolean;
    oppositeDirections: boolean;
    nonzero: boolean;
  };
  k: number;
  omega: number;
  speed: number;
  perfectNodePositions: number[];
  antinodePositions: number[];
  envelopePeak: number;
  nodeSpacing: number;
  antinodeSpacing: number;
  envelopeAt: ((x: number) => number | null) | null;
}

/** y(x,t) = A1 cos(k1 x - w1 t + p1) + A2 cos(k2 x + w2 t + p2). */
export function standingWaveValue(a: StandingWave, b: StandingWave, x: number, t: number): number {
  return (
    a.amplitude *
      Math.cos(
        waveNumber(a.wavelength) * a.direction * x - angularFrequency(a.frequency) * t + a.phase,
      ) +
    b.amplitude *
      Math.cos(
        waveNumber(b.wavelength) * b.direction * x - angularFrequency(b.frequency) * t + b.phase,
      )
  );
}

export function isIdealStandingPair(a: StandingWave, b: StandingWave): boolean {
  const frequencyTolerance =
    Math.max(1e-12, Math.abs(a.frequency) * FREQUENCY_COHERENCE_TOLERANCE) + 1e-12;
  const ampTolerance = Math.max(1e-9, Math.max(a.amplitude, b.amplitude) * 1e-9) + 1e-9;
  return (
    a.amplitude > 1e-9 &&
    Math.abs(a.amplitude - b.amplitude) <= ampTolerance &&
    Math.abs(a.frequency - b.frequency) <= frequencyTolerance &&
    Math.abs(a.wavelength - b.wavelength) <= 1e-9 &&
    a.direction === -b.direction
  );
}

/**
 * Using this application's source-frame convention,
 *   y_a = A cos(s k x - w t + phi_a)
 *   y_b = A cos(-s k x - w t + phi_b)     (s = a.direction, b.direction = -s)
 * the sum is
 *   y = 2A cos(omega t - (phi_a+phi_b)/2) cos(s k x + (phi_a-phi_b)/2).
 *
 * Nodes:     s k x + (phi_a-phi_b)/2 = (n + 1/2) pi
 * Antinodes: s k x + (phi_a-phi_b)/2 = n pi
 * For phi_a = phi_b = 0, s = +1 this gives x_node = (2n+1) lambda/4 and
 * x_antinode = n lambda/2, the textbook result.
 */
export function standingAnalysis(
  a: StandingWave,
  b: StandingWave,
  xExtent = STANDING_LIMITS.xExtent,
): StandingAnalysis {
  const k = waveNumber(a.wavelength);
  const omega = angularFrequency(a.frequency);
  const conditions = {
    equalAmplitude:
      Math.abs(a.amplitude - b.amplitude) <=
      Math.max(1e-9, Math.max(a.amplitude, b.amplitude) * 1e-9) + 1e-9,
    equalFrequency:
      Math.abs(a.frequency - b.frequency) <=
      Math.max(1e-12, Math.abs(a.frequency) * FREQUENCY_COHERENCE_TOLERANCE) + 1e-12,
    equalWavelength: Math.abs(a.wavelength - b.wavelength) <= 1e-9,
    oppositeDirections: a.direction === -b.direction,
    nonzero: a.amplitude > 1e-9 && b.amplitude > 1e-9,
  };
  const stable = isIdealStandingPair(a, b);
  const phaseDifferenceHalf = (a.phase - b.phase) / 2;
  const orientation = a.direction;
  const nodePositions: number[] = [];
  const antinodePositions: number[] = [];

  if (stable && k > 1e-12) {
    const listFor = (offset: number): number[] => {
      const positions: number[] = [];
      const aMin = -orientation * k * xExtent;
      const aMax = orientation * k * xExtent;
      const nMin =
        Math.floor((Math.min(aMin, aMax) - offset + phaseDifferenceHalf) / Math.PI) - 1;
      const nMax =
        Math.ceil((Math.max(aMin, aMax) - offset + phaseDifferenceHalf) / Math.PI) + 1;
      for (let n = nMin; n <= nMax; n++) {
        const x = (orientation * (n * Math.PI + offset - phaseDifferenceHalf)) / k;
        if (x >= -xExtent && x <= xExtent) positions.push(x);
      }
      // De-duplicate values that only differ by floating point noise.
      const unique = positions.sort((p, q) => p - q).filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 1e-9);
      return unique;
    };
    nodePositions.push(...listFor(Math.PI / 2));
    antinodePositions.push(...listFor(0));
  }

  const envelopeAt = stable
    ? (x: number) =>
        2 * a.amplitude * Math.abs(Math.cos(k * orientation * x + phaseDifferenceHalf))
    : null;

  return {
    stable,
    conditions,
    k,
    omega,
    speed: a.frequency * a.wavelength,
    perfectNodePositions: nodePositions,
    antinodePositions,
    envelopePeak: stable ? 2 * a.amplitude : 0,
    nodeSpacing: stable ? a.wavelength / 2 : NaN,
    antinodeSpacing: stable ? a.wavelength / 2 : NaN,
    envelopeAt,
  };
}

export function standingEnvelopeAt(a: StandingWave, b: StandingWave, x: number): number | null {
  const analysis = standingAnalysis(a, b);
  return analysis.envelopeAt ? analysis.envelopeAt(x) : null;
}

export function standingWaveType(a: StandingWave, b: StandingWave): 'standing' | 'general' {
  return isIdealStandingPair(a, b) ? 'standing' : 'general';
}

export function standingSpeed(a: StandingWave): number {
  return a.frequency * a.wavelength;
}
