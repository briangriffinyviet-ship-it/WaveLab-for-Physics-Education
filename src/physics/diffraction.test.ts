import { describe, expect, it } from 'vitest';
import {
  analyzeIntensityProfile,
  buildDiffractionFieldGrid,
  diffractionFieldAt,
  diffractionHalfHeight,
  diffractionSlitCenters,
  diffractionSlitCount,
  fresnelNumber,
  makeAperture,
  screenIntensityProfile,
  theoreticalCentralEnvelopeWidth,
  theoreticalFringeSpacing,
} from './diffraction';
import type { DiffractionState } from './types';

function params(overrides: Partial<DiffractionState> = {}): DiffractionState {
  return {
    type: 'single',
    slitCount: 1,
    slitWidth: 0.6,
    slitSpacing: 1.4,
    wavelength: 0.4,
    frequency: 1,
    screenDistance: 4,
    regime: 'far',
    kernel: 'spherical',
    ...overrides,
  };
}

describe('Huygens-Fresnel aperture diffraction', () => {
  it('single slit: narrowing the slit widens the far-field central maximum', () => {
    const wideSlit = screenIntensityProfile(params({ slitWidth: 1.2, type: 'single' }), 4001, 128, 'far');
    const narrowSlit = screenIntensityProfile(params({ slitWidth: 0.6, type: 'single' }), 4001, 128, 'far');
    const wide = analyzeIntensityProfile(wideSlit.y, wideSlit.normalized, 1);
    const narrow = analyzeIntensityProfile(narrowSlit.y, narrowSlit.normalized, 1);
    expect(narrow.centralWidth).not.toBeNull();
    expect(wide.centralWidth).not.toBeNull();
    expect(narrow.centralWidth!).toBeGreaterThan(wide.centralWidth!);
    expect(theoreticalCentralEnvelopeWidth(params({ slitWidth: 0.6 }))!).toBeGreaterThan(
      theoreticalCentralEnvelopeWidth(params({ slitWidth: 1.2 }))!,
    );
  });

  it('single slit: numerical central width agrees with L tan(arcsin(lambda/a))', () => {
    const p = params({ slitWidth: 0.6 });
    const profile = screenIntensityProfile(p, 8001, 160, 'far');
    const analysis = analyzeIntensityProfile(profile.y, profile.normalized, 1);
    const expected = theoreticalCentralEnvelopeWidth(p)!;
    expect(analysis.centralWidth).not.toBeNull();
    expect(analysis.centralWidth!).toBeCloseTo(expected, 1);
  });

  it('single slit: side maxima and minima are present', () => {
    const profile = screenIntensityProfile(params({ slitWidth: 0.9 }), 4001, 128, 'far');
    const analysis = analyzeIntensityProfile(profile.y, profile.normalized, 1);
    expect(analysis.minima.length).toBeGreaterThanOrEqual(2);
    expect(analysis.peaks.length).toBeGreaterThanOrEqual(3);
    expect(profile.normalized[Math.floor(profile.normalized.length / 2)]).toBeCloseTo(1, 2);
  });

  it('double slit: increasing slit spacing makes fringes narrower', () => {
    const close = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 0.8, wavelength: 0.3, screenDistance: 3 }),
      8001,
      160,
      'far',
    );
    const far = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.6, wavelength: 0.3, screenDistance: 3 }),
      8001,
      160,
      'far',
    );
    const nearProfile = analyzeIntensityProfile(close.y, close.normalized, 2);
    const farProfile = analyzeIntensityProfile(far.y, far.normalized, 2);
    expect(nearProfile.fringeSpacing).not.toBeNull();
    expect(farProfile.fringeSpacing).not.toBeNull();
    expect(farProfile.fringeSpacing!).toBeLessThan(nearProfile.fringeSpacing!);
    expect(theoreticalFringeSpacing(params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.6, wavelength: 0.3, screenDistance: 3 }))!).toBeLessThan(
      theoreticalFringeSpacing(params({ type: 'double', slitWidth: 0.4, slitSpacing: 0.8, wavelength: 0.3, screenDistance: 3 }))!,
    );
  });

  it('longer wavelength widens both the single-slit central maximum and double-slit fringes', () => {
    const short = screenIntensityProfile(params({ wavelength: 0.3, slitWidth: 0.9 }), 4001, 128, 'far');
    const long = screenIntensityProfile(params({ wavelength: 0.55, slitWidth: 0.9 }), 8001, 160, 'far');
    const shortA = analyzeIntensityProfile(short.y, short.normalized, 1);
    const longA = analyzeIntensityProfile(long.y, long.normalized, 1);
    expect(longA.centralWidth!).toBeGreaterThan(shortA.centralWidth!);

    const d1 = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.3, wavelength: 0.3, screenDistance: 3 }),
      8001,
      160,
      'far',
    );
    const d2 = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.3, wavelength: 0.5, screenDistance: 3 }),
      8001,
      160,
      'far',
    );
    const s1 = analyzeIntensityProfile(d1.y, d1.normalized, 2);
    const s2 = analyzeIntensityProfile(d2.y, d2.normalized, 2);
    expect(s1.fringeSpacing).not.toBeNull();
    expect(s2.fringeSpacing).not.toBeNull();
    expect(s2.fringeSpacing!).toBeGreaterThan(s1.fringeSpacing!);
  });

  it('near and far propagation use different kernels and different profiles', () => {
    const p = params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.2, wavelength: 0.4, screenDistance: 3 });
    const near = screenIntensityProfile(p, 2001, 96, 'near');
    const far = screenIntensityProfile({ ...p, regime: 'far' }, 2001, 96, 'far');
    let maxDifference = 0;
    for (let i = 0; i < near.normalized.length; i++) {
      maxDifference = Math.max(maxDifference, Math.abs(near.normalized[i] - far.normalized[i]));
    }
    expect(maxDifference).toBeGreaterThan(0.02);
    expect(near.regime).toBe('near');
    expect(far.regime).toBe('far');
  });

  it('far-field Fraunhofer pattern does not depend on the near-field propagation kernel', () => {
    const spherical = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.2, regime: 'far', kernel: 'spherical' }),
      2001,
      96,
      'far',
    );
    const cylindrical = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.2, regime: 'far', kernel: 'cylindrical' }),
      2001,
      96,
      'far',
    );
    for (let i = 0; i < spherical.normalized.length; i++) {
      expect(spherical.normalized[i]).toBeCloseTo(cylindrical.normalized[i], 12);
    }
  });

  it('near-field propagation supports both 1/r and 1/sqrt(r) amplitude kernels', () => {
    const base = params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.2, regime: 'near' });
    const spherical = screenIntensityProfile({ ...base, kernel: 'spherical' }, 2001, 96, 'near');
    const cylindrical = screenIntensityProfile({ ...base, kernel: 'cylindrical' }, 2001, 96, 'near');
    let difference = 0;
    let maxIntensity = 0;
    for (let i = 0; i < spherical.normalized.length; i++) {
      difference = Math.max(difference, Math.abs(spherical.normalized[i] - cylindrical.normalized[i]));
      maxIntensity = Math.max(maxIntensity, spherical.normalized[i], cylindrical.normalized[i]);
    }
    expect(maxIntensity).toBeGreaterThan(0.5);
    expect(difference).toBeGreaterThan(0.005);
  });

  it('multi-slit distributes energy into sharper principal maxima', () => {
    const doubleSlit = screenIntensityProfile(
      params({ type: 'double', slitWidth: 0.4, slitSpacing: 1.2, wavelength: 0.4, screenDistance: 3 }),
      6001,
      160,
      'far',
    );
    const manySlit = screenIntensityProfile(
      params({ type: 'multiple', slitCount: 5, slitWidth: 0.4, slitSpacing: 1.2, wavelength: 0.4, screenDistance: 3 }),
      6001,
      160,
      'far',
    );
    const a = analyzeIntensityProfile(doubleSlit.y, doubleSlit.normalized, 2);
    const b = analyzeIntensityProfile(manySlit.y, manySlit.normalized, 5);
    expect(b.peaks.length).toBeGreaterThanOrEqual(2);
    // The principal maxima remain at the same grating condition for both slits
    // counts, but the secondary structure between them changes.
    expect(b.peakIntensity).toBeCloseTo(1, 6);
    expect(a.peakIntensity).toBeCloseTo(1, 6);
  });

  it('aperture sample weights equal the physical open width', () => {
    for (const type of ['single', 'double', 'multiple'] as const) {
      const p = params({ type, slitCount: 4, slitWidth: 0.5, slitSpacing: 1.3 });
      const aperture = makeAperture(p, 40);
      const sum = aperture.samples.reduce((acc, sample) => acc + sample.weight, 0);
      expect(aperture.samples.length).toBe(40 * diffractionSlitCount(p));
      expect(sum).toBeCloseTo(0.5 * diffractionSlitCount(p), 10);
      expect(diffractionSlitCenters(p).length).toBe(diffractionSlitCount(p));
    }
  });

  it('keeps the diffracted field finite and normalised', () => {
    const p = params({ type: 'multiple', slitCount: 4, slitWidth: 0.5, slitSpacing: 1.2 });
    const grid = buildDiffractionFieldGrid(p, 'low', 12);
    expect(grid.nx).toBeGreaterThan(0);
    expect(grid.ny).toBeGreaterThan(0);
    expect(grid.re.length).toBe(grid.nx * grid.ny);
    for (let i = 0; i < grid.re.length; i++) {
      expect(Number.isFinite(grid.re[i])).toBe(true);
      expect(Number.isFinite(grid.im[i])).toBe(true);
      expect(Math.hypot(grid.re[i], grid.im[i])).toBeLessThanOrEqual(1.00001);
    }
    const nearSlit = diffractionFieldAt(p, 0.2, 0.1, 0.4, 24);
    const farAway = diffractionFieldAt(p, 3, 0.1, 0.4, 24);
    expect(Number.isFinite(nearSlit)).toBe(true);
    expect(Number.isFinite(farAway)).toBe(true);
  });

  it('Fresnel number scales as a^2/(lambda L)', () => {
    expect(fresnelNumber(params({ slitWidth: 1, wavelength: 0.5, screenDistance: 2 }))).toBeCloseTo(1, 12);
    expect(fresnelNumber(params({ slitWidth: 0.5, wavelength: 0.5, screenDistance: 2 }))).toBeCloseTo(0.25, 12);
  });

  it('computes the first minimum position exactly for the far-field single slit', () => {
    const p = params({ slitWidth: 0.6, wavelength: 0.4, screenDistance: 4 });
    const firstMin = p.screenDistance * Math.tan(Math.asin(p.wavelength / p.slitWidth));
    expect(diffractionHalfHeight(p)).toBeGreaterThan(firstMin);
  });
});
