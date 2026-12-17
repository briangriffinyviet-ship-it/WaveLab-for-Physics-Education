import { clamp, wrapPhase } from './math';
import type { ConstraintMode, WaveKinematics, WaveLimits } from './types';

export type KinematicEditField = 'frequency' | 'wavelength' | 'speed' | 'phase';

/**
 * Apply one edit while enforcing v = f * lambda according to the active policy.
 *
 * fixedSpeed:
 *   v is the anchor. A frequency edit changes lambda, a wavelength edit changes
 *   frequency, and a speed edit moves the anchor itself.
 *
 * fixedWavelength:
 *   lambda is the anchor. A frequency edit changes v, a speed edit changes f,
 *   and a wavelength edit moves the anchor itself.
 *
 * The feasible slider bounds are derived from the remaining two limits, so no
 * accepted edit can leave the system in a contradictory state.
 */
export function applyKinematicEdit<T extends WaveKinematics>(
  wave: T,
  field: KinematicEditField,
  rawValue: number,
  mode: ConstraintMode,
  limits: WaveLimits,
): T {
  const { fMin, fMax, lambdaMin, lambdaMax } = limits;

  let f = clamp(wave.frequency, fMin, fMax);
  let lambda = clamp(wave.wavelength, lambdaMin, lambdaMax);
  let v = clamp(wave.speed, limits.speedMin, limits.speedMax);
  let phase = wrapPhase(wave.phase);

  if (field === 'phase') {
    phase = wrapPhase(rawValue);
    return { ...wave, frequency: f, wavelength: lambda, speed: v, phase };
  }

  if (mode === 'fixedSpeed') {
    if (field === 'speed') {
      // Editing the anchor speed: keep the current frequency, solve for lambda.
      const feasibleV = clamp(rawValue, f * lambdaMin, f * lambdaMax);
      v = feasibleV;
      lambda = v / f;
    } else if (field === 'frequency') {
      const fLow = Math.max(fMin, v / lambdaMax);
      const fHigh = Math.min(fMax, v / lambdaMin);
      f = clamp(rawValue, Math.min(fLow, fHigh), Math.max(fLow, fHigh));
      lambda = v / f;
    } else {
      // wavelength edit
      const lambdaLow = Math.max(lambdaMin, v / fMax);
      const lambdaHigh = Math.min(lambdaMax, v / fMin);
      lambda = clamp(rawValue, Math.min(lambdaLow, lambdaHigh), Math.max(lambdaLow, lambdaHigh));
      f = v / lambda;
    }
    // Remove accumulated floating point drift between the anchor and product.
    lambda = v / f;
  } else {
    if (field === 'wavelength') {
      lambda = clamp(rawValue, lambdaMin, lambdaMax);
      v = f * lambda;
    } else if (field === 'frequency') {
      f = clamp(rawValue, fMin, fMax);
      v = f * lambda;
    } else {
      // speed edit; lambda is the anchor
      const vLow = fMin * lambda;
      const vHigh = fMax * lambda;
      v = clamp(rawValue, vLow, vHigh);
      f = v / lambda;
    }
  }

  // Defensive final guards: all stored kinematics must be finite and feasible.
  f = clamp(f, fMin, fMax);
  lambda = clamp(lambda, lambdaMin, lambdaMax);
  v = clamp(f * lambda, limits.speedMin, limits.speedMax);
  lambda = v / f;

  return {
    ...wave,
    frequency: f,
    wavelength: lambda,
    speed: v,
    phase,
  };
}

export function velocityFromFrequencyWavelength(frequency: number, wavelength: number): number {
  return frequency * wavelength;
}

export function waveNumberAngularFrequency(
  frequency: number,
  wavelength: number,
): { k: number; omega: number; period: number } {
  const k = wavelength > 0 ? (2 * Math.PI) / wavelength : 0;
  const omega = 2 * Math.PI * Math.max(0, frequency);
  const period = frequency > 0 ? 1 / frequency : Infinity;
  return { k, omega, period };
}
