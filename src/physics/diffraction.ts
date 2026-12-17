import {
  DIFFRACTION_GRID_NX,
  DIFFRACTION_LIMITS,
} from './config';
import { angularFrequency, clamp, waveNumber } from './math';
import type {
  DiffractionKernel,
  DiffractionState,
  GridResolution,
  PropagationRegime,
} from './types';

export const DIFFRACTION_WORLD_LEFT = -2.0;
export const DIFFRACTION_INTENSITY_WIDTH = 1.8;
export const DIFFRACTION_RIGHT_PADDING = 0.4;
const SCREEN_REGULARISATION = 0.08;

export interface ApertureSample {
  y: number;
  weight: number;
}

export interface Aperture {
  slitCount: number;
  centers: number[];
  slitWidth: number;
  slitSpacing: number;
  extent: number;
  samples: ApertureSample[];
}

export interface DiffractionFieldGrid {
  nx: number;
  ny: number;
  re: Float32Array;
  im: Float32Array;
  scale: number;
  omega: number;
  screenHalfHeight: number;
}

export interface ScreenProfile {
  y: Float64Array;
  intensity: Float64Array;
  normalized: Float64Array;
  aperture: Aperture;
  regime: PropagationRegime;
  samplesPerSlit: number;
}

function kernelAmplitude(weight: number, rEff: number, kernel: DiffractionKernel): number {
  return kernel === 'cylindrical' ? weight / Math.sqrt(rEff) : weight / rEff;
}

export interface ProfileAnalysis {
  peaks: number[];
  minima: number[];
  peakIntensity: number;
  centralPeakY: number | null;
  /** Numeric width between the two nearest local minima around y = 0. */
  centralWidth: number | null;
  /** Mean spacing from the central peak to the nearest significant side peaks. */
  fringeSpacing: number | null;
  principalPeakThreshold: number;
}

export function diffractionSlitCount(params: DiffractionState): number {
  if (params.type === 'single') return 1;
  if (params.type === 'double') return 2;
  return clamp(Math.round(params.slitCount), DIFFRACTION_LIMITS.slitCountMin, DIFFRACTION_LIMITS.slitCountMax);
}

export function diffractionSlitCenters(params: DiffractionState): number[] {
  const count = diffractionSlitCount(params);
  if (count <= 1) return [0];
  const spacing = params.slitSpacing;
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * spacing);
}

/** World half-height needed to show the central diffraction structure. */
export function diffractionHalfHeight(params: DiffractionState): number {
  const count = diffractionSlitCount(params);
  const extent = (count - 1) * params.slitSpacing + params.slitWidth;
  const ratio = params.wavelength / Math.max(params.slitWidth, 1e-6);
  // Exact first-minimum position when it exists; otherwise a generous
  // small-angle span so the broad central lobe is still visible.
  const firstMinY =
    ratio < 1
      ? (params.screenDistance * ratio) / Math.sqrt(1 - ratio * ratio)
      : 1.25 * (params.screenDistance * ratio);
  return clamp(
    Math.max(
      DIFFRACTION_LIMITS.screenHalfHeightMin,
      1.9 * firstMinY,
      0.65 * extent + 1.3,
    ),
    DIFFRACTION_LIMITS.screenHalfHeightMin,
    DIFFRACTION_LIMITS.screenHalfHeightMax,
  );
}

export function diffractionWorld(params: DiffractionState): {
  xMin: number;
  xMax: number;
  screenX: number;
  intensityX: number;
  yHalf: number;
} {
  return {
    xMin: DIFFRACTION_WORLD_LEFT,
    xMax: params.screenDistance + DIFFRACTION_INTENSITY_WIDTH + DIFFRACTION_RIGHT_PADDING,
    screenX: params.screenDistance,
    intensityX: params.screenDistance + DIFFRACTION_INTENSITY_WIDTH,
    yHalf: diffractionHalfHeight(params),
  };
}

/**
 * Top-hat aperture built from uniformly spaced secondary Huygens samples.
 * The integral in the model is approximated by sum_j a(s_j) exp(i k r_j) ds_j.
 */
export function makeAperture(params: DiffractionState, samplesPerSlit: number): Aperture {
  const slitCount = diffractionSlitCount(params);
  const centers = diffractionSlitCenters(params);
  const perSlit = Math.max(1, Math.round(samplesPerSlit));
  const samples: ApertureSample[] = [];
  const ds = params.slitWidth / perSlit;

  for (const center of centers) {
    for (let j = 0; j < perSlit; j++) {
      const y = center - params.slitWidth / 2 + (j + 0.5) * ds;
      samples.push({ y, weight: ds });
    }
  }

  const extent = (slitCount - 1) * params.slitSpacing + params.slitWidth;
  return {
    slitCount,
    centers,
    slitWidth: params.slitWidth,
    slitSpacing: params.slitSpacing,
    extent,
    samples,
  };
}

/** Fresnel number using the full slit width: F = a^2 / (lambda L). */
export function fresnelNumber(params: DiffractionState): number {
  return (params.slitWidth * params.slitWidth) / (params.wavelength * params.screenDistance);
}

function screenPointKernel(
  params: DiffractionState,
  aperture: Aperture,
  y: number,
  regime: PropagationRegime,
): { re: number; im: number } {
  const k = waveNumber(params.wavelength);
  const L = params.screenDistance;
  let re = 0;
  let im = 0;

  if (regime === 'far') {
    const sinTheta = y / Math.hypot(y, L);
    for (const sample of aperture.samples) {
      const phase = -k * sample.y * sinTheta;
      re += sample.weight * Math.cos(phase);
      im += sample.weight * Math.sin(phase);
    }
  } else {
    for (const sample of aperture.samples) {
      const dy = y - sample.y;
      const r = Math.hypot(L, dy);
      const rEff = Math.sqrt(r * r + SCREEN_REGULARISATION * SCREEN_REGULARISATION);
      const phase = k * r;
      const amplitude = kernelAmplitude(sample.weight, rEff, params.kernel);
      re += amplitude * Math.cos(phase);
      im += amplitude * Math.sin(phase);
    }
  }

  return { re, im };
}

/**
 * Screen intensity profile I(y) proportional to |U(y)|^2.
 * Near field: direct Huygens-Fresnel propagation integral.
 * Far field: Fraunhofer kernel exp(-i k s sin(theta)).
 */
export function screenIntensityProfile(
  params: DiffractionState,
  count: number,
  samplesPerSlit: number,
  regime: PropagationRegime = params.regime,
): ScreenProfile {
  const n = Math.max(3, Math.round(count));
  const oddN = n % 2 === 0 ? n + 1 : n;
  const yHalf = diffractionHalfHeight(params);
  const aperture = makeAperture(params, samplesPerSlit);
  const y = new Float64Array(oddN);
  const intensity = new Float64Array(oddN);
  let maxIntensity = 0;

  for (let i = 0; i < oddN; i++) {
    const yi = -yHalf + (2 * yHalf * i) / (oddN - 1);
    y[i] = yi;
    const U = screenPointKernel(params, aperture, yi, regime);
    const I = U.re * U.re + U.im * U.im;
    intensity[i] = I;
    if (I > maxIntensity) maxIntensity = I;
  }

  const normalized = new Float64Array(oddN);
  if (maxIntensity > 1e-30) {
    for (let i = 0; i < oddN; i++) normalized[i] = intensity[i] / maxIntensity;
  }

  return {
    y,
    intensity,
    normalized,
    aperture,
    regime,
    samplesPerSlit,
  };
}

/** Samples of the diffracted real field for rendering, phase cached in arrays. */
export function buildDiffractionFieldGrid(
  params: DiffractionState,
  gridResolution: GridResolution,
  samplesPerSlit: number,
): DiffractionFieldGrid {
  const yHalf = diffractionHalfHeight(params);
  const L = params.screenDistance;
  const nx = DIFFRACTION_GRID_NX[gridResolution];
  const nyRaw = Math.round((nx * (2 * yHalf)) / L);
  const ny = clamp(nyRaw, 48, 300);
  const aperture = makeAperture(params, samplesPerSlit);
  const k = waveNumber(params.wavelength);
  const re = new Float32Array(nx * ny);
  const im = new Float32Array(nx * ny);
  let maxAbs = 0;

  for (let iy = 0; iy < ny; iy++) {
    const y = -yHalf + ((iy + 0.5) / ny) * (2 * yHalf);
    const row = iy * nx;
    for (let ix = 0; ix < nx; ix++) {
      const x = ((ix + 0.5) / nx) * L;
      let sumRe = 0;
      let sumIm = 0;
      for (const sample of aperture.samples) {
        const dy = y - sample.y;
        const r = Math.hypot(x, dy);
        const rEff = Math.sqrt(r * r + SCREEN_REGULARISATION * SCREEN_REGULARISATION);
        const phase = k * r;
        const weight = kernelAmplitude(sample.weight, rEff, params.kernel);
        sumRe += weight * Math.cos(phase);
        sumIm += weight * Math.sin(phase);
      }
      re[row + ix] = sumRe;
      im[row + ix] = sumIm;
      const magnitude = Math.hypot(sumRe, sumIm);
      if (magnitude > maxAbs) maxAbs = magnitude;
    }
  }

  const scale = maxAbs > 1e-30 ? maxAbs : 1;
  for (let i = 0; i < re.length; i++) {
    re[i] /= scale;
    im[i] /= scale;
  }

  return {
    nx,
    ny,
    re,
    im,
    scale,
    omega: angularFrequency(params.frequency),
    screenHalfHeight: yHalf,
  };
}

/** Real diffracted field at one point, used for tests and small probes. */
export function diffractionFieldAt(
  params: DiffractionState,
  x: number,
  y: number,
  t: number,
  samplesPerSlit = 32,
): number {
  if (x <= 0) return 0;
  const aperture = makeAperture(params, samplesPerSlit);
  const k = waveNumber(params.wavelength);
  const omega = angularFrequency(params.frequency);
  let re = 0;
  let im = 0;
  for (const sample of aperture.samples) {
    const r = Math.hypot(x, y - sample.y);
    const rEff = Math.sqrt(r * r + SCREEN_REGULARISATION * SCREEN_REGULARISATION);
    const phase = k * r;
    const weight = kernelAmplitude(sample.weight, rEff, params.kernel);
    re += weight * Math.cos(phase);
    im += weight * Math.sin(phase);
  }
  return re * Math.cos(omega * t) + im * Math.sin(omega * t);
}

export function analyzeIntensityProfile(
  y: ArrayLike<number>,
  normalizedIntensity: ArrayLike<number>,
  slitCount: number,
): ProfileAnalysis {
  const n = Math.min(y.length, normalizedIntensity.length);
  if (n < 3) {
    return {
      peaks: [],
      minima: [],
      peakIntensity: 0,
      centralPeakY: null,
      centralWidth: null,
      fringeSpacing: null,
      principalPeakThreshold: 0,
    };
  }

  let peakIntensity = 0;
  let peakIndex = 0;
  for (let i = 0; i < n; i++) {
    if (normalizedIntensity[i] > peakIntensity) {
      peakIntensity = normalizedIntensity[i];
      peakIndex = i;
    }
  }

  const peaks: number[] = [];
  const minima: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    const prev = normalizedIntensity[i - 1];
    const cur = normalizedIntensity[i];
    const next = normalizedIntensity[i + 1];
    if (cur >= prev && cur >= next && cur > 1e-12) peaks.push(y[i]);
    if (cur <= prev && cur <= next) minima.push(y[i]);
  }

  const centerIndex = Math.round((n - 1) / 2);
  const centerY = y[centerIndex];

  let centralWidth: number | null = null;
  {
    let left: number | null = null;
    let right: number | null = null;
    for (let i = centerIndex - 1; i > 0; i--) {
      if (
        normalizedIntensity[i] <= normalizedIntensity[i - 1] &&
        normalizedIntensity[i] <= normalizedIntensity[i + 1] &&
        normalizedIntensity[i] < 0.5
      ) {
        left = y[i];
        break;
      }
    }
    for (let i = centerIndex + 1; i < n - 1; i++) {
      if (
        normalizedIntensity[i] <= normalizedIntensity[i - 1] &&
        normalizedIntensity[i] <= normalizedIntensity[i + 1] &&
        normalizedIntensity[i] < 0.5
      ) {
        right = y[i];
        break;
      }
    }
    if (left !== null && right !== null) centralWidth = right - left;
  }

  let fringeSpacing: number | null = null;
  if (slitCount >= 2) {
    const threshold = slitCount === 2 ? 0.03 : 0.2;
    let leftPeak: number | null = null;
    let rightPeak: number | null = null;
    for (let i = centerIndex - 1; i >= 1; i--) {
      if (
        normalizedIntensity[i] >= threshold &&
        normalizedIntensity[i] >= normalizedIntensity[i - 1] &&
        normalizedIntensity[i] >= normalizedIntensity[i + 1]
      ) {
        leftPeak = y[i];
        break;
      }
    }
    for (let i = centerIndex + 1; i < n - 1; i++) {
      if (
        normalizedIntensity[i] >= threshold &&
        normalizedIntensity[i] >= normalizedIntensity[i - 1] &&
        normalizedIntensity[i] >= normalizedIntensity[i + 1]
      ) {
        rightPeak = y[i];
        break;
      }
    }
    if (leftPeak !== null && rightPeak !== null) {
      fringeSpacing = (Math.abs(leftPeak - centerY) + Math.abs(rightPeak - centerY)) / 2;
    } else if (leftPeak !== null) {
      fringeSpacing = Math.abs(leftPeak - centerY);
    } else if (rightPeak !== null) {
      fringeSpacing = Math.abs(rightPeak - centerY);
    }
  }

  return {
    peaks,
    minima,
    peakIntensity,
    centralPeakY: peakIndex >= 0 ? y[peakIndex] : null,
    centralWidth,
    fringeSpacing,
    principalPeakThreshold: slitCount === 2 ? 0.03 : 0.2,
  };
}

/** Far-field central envelope width: 2 L tan(arcsin(lambda / a)). */
export function theoreticalCentralEnvelopeWidth(params: DiffractionState): number | null {
  if (params.wavelength >= params.slitWidth) return null;
  const angle = Math.asin(clamp(params.wavelength / params.slitWidth, -1, 1));
  return 2 * params.screenDistance * Math.tan(angle);
}

/** Small-angle central width, shown as a comparison value in the UI. */
export function theoreticalCentralWidthSmallAngle(params: DiffractionState): number {
  return (2 * params.screenDistance * params.wavelength) / params.slitWidth;
}

/** Far-field principal-maximum spacing from the centre to first order. */
export function theoreticalFringeSpacing(params: DiffractionState): number | null {
  const d = params.slitSpacing;
  if (d <= 0) return null;
  const ratio = params.wavelength / d;
  if (ratio >= 1) return null;
  const angle = Math.asin(ratio);
  return params.screenDistance * Math.tan(angle);
}

export function diffractionVelocity(params: DiffractionState): number {
  return params.frequency * params.wavelength;
}

export function diffractionPeriod(params: DiffractionState): number {
  return 1 / params.frequency;
}
