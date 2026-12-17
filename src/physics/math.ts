import type { AttenuationMode } from './types';

export const TAU = Math.PI * 2;
export const REGULARIZATION_RADIUS = 0.18; // metres; keeps R = 0 finite
export const ATTENUATION_REFERENCE = 1; // metre, normalisation length for A(R)

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function wrapPhase(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  const wrapped = rad % TAU;
  return wrapped < 0 ? wrapped + TAU : wrapped;
}

/** Signed version in (-pi, pi]; useful for reading a phase difference. */
export function signedPhase(rad: number): number {
  const wrapped = wrapPhase(rad);
  if (wrapped > Math.PI) return wrapped - TAU;
  return wrapped;
}

export function waveNumber(wavelength: number): number {
  if (!Number.isFinite(wavelength) || wavelength <= 1e-9) return 0;
  return TAU / wavelength;
}

export function angularFrequency(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) return 0;
  return TAU * frequency;
}

export function wavePeriod(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) return Infinity;
  return 1 / frequency;
}

export function regularizedDistance(distance: number): number {
  return Math.sqrt(distance * distance + REGULARIZATION_RADIUS * REGULARIZATION_RADIUS);
}

/**
 * Amplitude gain relative to the nominal source amplitude A_i.
 *
 *   none           -> 1
 *   cylindrical    -> sqrt(R_ref / sqrt(R^2 + R_eps^2))
 *   custom         -> (R_ref / sqrt(R^2 + R_eps^2))^p
 *
 * The regularisation R_eps removes the 1/sqrt(R) singularity at R = 0 while
 * recovering the cylindrical 1/sqrt(R) law for R >> R_eps.
 */
export function attenuationGain(
  distance: number,
  mode: AttenuationMode,
  customExponent = 0.5,
): number {
  if (mode === 'none') return 1;
  const r = regularizedDistance(Math.max(0, distance));
  const exponent = mode === 'cylindrical' ? 0.5 : clamp(customExponent, 0, 2);
  return Math.pow(ATTENUATION_REFERENCE / r, exponent);
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Clamp / normalise a finite input, else return a fallback. */
export function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** Greatest common divisor for non-negative integers. */
export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.round(a));
  const y = Math.abs(Math.round(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}
