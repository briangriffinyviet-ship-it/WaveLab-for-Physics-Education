import { TAU, wrapPhase } from './math';

export interface LissajousPosition {
  x: number;
  y: number;
  thetaX: number;
  thetaY: number;
}

export interface RationalApproximation {
  /** Numerator of the reduced fraction p/q approximating ratio. */
  p: number;
  /** Denominator of the reduced fraction p/q approximating ratio. */
  q: number;
  error: number;
}

/**
 * x(t) = A_x cos(omega_x t)
 * y(t) = A_y cos(omega_y t + deltaPhi)
 */
export function lissajousPosition(
  ax: number,
  ay: number,
  fx: number,
  fy: number,
  deltaPhase: number,
  t: number,
): LissajousPosition {
  const thetaX = TAU * fx * t;
  const thetaY = TAU * fy * t + deltaPhase;
  return {
    x: ax * Math.cos(thetaX),
    y: ay * Math.cos(thetaY),
    thetaX,
    thetaY,
  };
}

/**
 * Continued-fraction rational approximation with a maximum denominator.
 * Returns null when the value is not close to a simple rational p/q.
 */
export function approximateRational(
  value: number,
  maxDenominator = 64,
  tolerance = 1e-7,
): RationalApproximation | null {
  if (!Number.isFinite(value) || value < 0) return null;
  if (value === 0) return { p: 0, q: 1, error: 0 };
  const target = Math.abs(value);
  const relTol = tolerance * Math.max(1, target);

  let hPrev = 0;
  let h = 1;
  let kPrev = 1;
  let k = 0;
  let x = target;

  for (let iteration = 0; iteration < 40; iteration++) {
    const a = Math.floor(x);
    const hNext = a * h + hPrev;
    const kNext = a * k + kPrev;
    if (kNext > maxDenominator) break;
    const approx = hNext / kNext;
    const error = Math.abs(target - approx);
    if (error <= relTol) {
      const g = gcdInt(hNext, kNext);
      return { p: hNext / g, q: kNext / g, error };
    }
    hPrev = h;
    h = hNext;
    kPrev = k;
    k = kNext;

    const fractional = x - a;
    if (fractional < 1e-15) break;
    x = 1 / fractional;
  }
  return null;
}

export function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export interface RatioInfo {
  /** fy / fx */
  ratio: number;
  /** Display ratio fx : fy. */
  p: number | null;
  q: number | null;
  label: string;
  closed: boolean;
  closurePeriod: number | null;
  kind: 'rational' | 'irrational' | 'nonSimple';
}

/**
 * Determine whether the frequency pair closes and, if so, its minimal period.
 *
 * If fy/fx = p/q in lowest terms, the pattern repeats when both phase cycles
 * return to integers. The smallest positive T is q / fx, after which the x
 * oscillator has completed q cycles and the y oscillator p cycles.
 */
export function analyzeLissajousRatio(fx: number, fy: number): RatioInfo {
  const ratio = fx > 0 ? fy / fx : NaN;
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return {
      ratio,
      p: null,
      q: null,
      label: '—',
      closed: false,
      closurePeriod: null,
      kind: 'nonSimple',
    };
  }

  const irrationalTolerance = 1e-9 * Math.max(1, ratio);
  if (Math.abs(ratio - Math.SQRT2) <= irrationalTolerance) {
    return {
      ratio,
      p: null,
      q: null,
      label: '1 : √2',
      closed: false,
      closurePeriod: null,
      kind: 'irrational',
    };
  }
  if (Math.abs(ratio - 1 / Math.SQRT2) <= irrationalTolerance) {
    return {
      ratio,
      p: null,
      q: null,
      label: '√2 : 2',
      closed: false,
      closurePeriod: null,
      kind: 'irrational',
    };
  }
  if (Math.abs(ratio - Math.PI) <= irrationalTolerance) {
    return {
      ratio,
      p: null,
      q: null,
      label: '1 : π',
      closed: false,
      closurePeriod: null,
      kind: 'irrational',
    };
  }

  const approx = approximateRational(ratio);
  if (!approx) {
    return {
      ratio,
      p: null,
      q: null,
      label: '未检出简单有理比',
      closed: false,
      closurePeriod: null,
      kind: 'nonSimple',
    };
  }

  const displayP = approx.q;
  const displayQ = approx.p;
  return {
    ratio,
    p: displayP,
    q: displayQ,
    label: `${displayP} : ${displayQ}`,
    closed: true,
    closurePeriod: displayP > 0 ? displayP / fx : null,
    kind: 'rational',
  };
}

/** Number of trail samples appropriate for a time interval. */
export function lissajousSampleCount(
  fx: number,
  fy: number,
  startTime: number,
  endTime: number,
  samplesPerCycle: number,
  maxPoints: number,
): number {
  const duration = Math.max(0, endTime - startTime);
  const maxFrequency = Math.max(0.05, fx, fy);
  const desired = Math.ceil(duration * maxFrequency * samplesPerCycle) + 1;
  return Math.min(maxPoints, Math.max(80, desired));
}

/** Full closure time when a rational ratio is present (for display). */
export function lissajousClosurePeriod(fx: number, fy: number): number | null {
  return analyzeLissajousRatio(fx, fy).closurePeriod;
}

export function normalizePhase(phase: number): number {
  return wrapPhase(phase);
}
