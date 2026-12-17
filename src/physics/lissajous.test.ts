import { describe, expect, it } from 'vitest';
import {
  analyzeLissajousRatio,
  approximateRational,
  lissajousClosurePeriod,
  lissajousPosition,
  lissajousSampleCount,
} from './lissajous';

describe('Lissajous frequency ratios', () => {
  it('recognises 1:1, 1:2, 2:1, 2:3 and 3:2', () => {
    expect(analyzeLissajousRatio(1, 1).label).toBe('1 : 1');
    expect(analyzeLissajousRatio(1, 2).label).toBe('1 : 2');
    expect(analyzeLissajousRatio(2, 1).label).toBe('2 : 1');
    expect(analyzeLissajousRatio(1, 1.5).label).toBe('2 : 3');
    expect(analyzeLissajousRatio(1.5, 1).label).toBe('3 : 2');
    expect(analyzeLissajousRatio(1, 2).closed).toBe(true);
  });

  it('computes closure period q / fx for fy/fx = p/q', () => {
    // fx:fy = 2:3 -> fy/fx = 3/2 -> period = 2/fx = 2 s at fx = 1 Hz.
    expect(analyzeLissajousRatio(1, 1.5).closurePeriod).toBeCloseTo(2, 9);
    expect(lissajousClosurePeriod(2, 3)).toBeCloseTo(1, 9);
    const info = analyzeLissajousRatio(1, 2);
    expect(info.p).toBe(1);
    expect(info.q).toBe(2);
    expect(info.closurePeriod).toBeCloseTo(1, 9);
  });

  it('marks sqrt(2) and pi ratios as non-closing', () => {
    const root2 = analyzeLissajousRatio(1, Math.SQRT2);
    expect(root2.closed).toBe(false);
    expect(root2.label).toBe('1 : √2');
    expect(root2.kind).toBe('irrational');
    const pi = analyzeLissajousRatio(1, Math.PI);
    expect(pi.closed).toBe(false);
    expect(pi.kind).toBe('irrational');
  });

  it('does not fake a closed ratio for atypical decimals', () => {
    const odd = analyzeLissajousRatio(1, 1.23456789);
    expect(odd.closed).toBe(false);
    expect(odd.kind).toBe('nonSimple');
    expect(odd.label).not.toContain(':');
  });

  it('rational approximation keeps small denominators exact', () => {
    expect(approximateRational(1.5)).toMatchObject({ p: 3, q: 2 });
    expect(approximateRational(2)).toMatchObject({ p: 2, q: 1 });
    expect(approximateRational(Math.SQRT2)).toBeNull();
  });

  it('returns to the same point after the closure period for rational ratios', () => {
    const fx = 1;
    const fy = 1.5;
    const period = analyzeLissajousRatio(fx, fy).closurePeriod!;
    expect(period).toBeCloseTo(2, 9);
    for (const t of [0.12, 0.5, 1.7]) {
      const p0 = lissajousPosition(1, 1, fx, fy, Math.PI / 5, t);
      const p1 = lissajousPosition(1, 1, fx, fy, Math.PI / 5, t + period);
      expect(p0.x).toBeCloseTo(p1.x, 9);
      expect(p0.y).toBeCloseTo(p1.y, 9);
    }
  });

  it('1:1 in phase is a diagonal line and 90 degrees is an ellipse', () => {
    for (const t of [0, 0.11, 0.7, 2.3]) {
      const diag = lissajousPosition(1, 1, 1, 1, 0, t);
      expect(diag.y).toBeCloseTo(diag.x, 10);
      const ellipse = lissajousPosition(1, 1, 1, 1, Math.PI / 2, t);
      expect(ellipse.x * ellipse.x + ellipse.y * ellipse.y).toBeCloseTo(1, 10);
    }
  });

  it('1:2 with zero phase is the parabola y = 2 (x/Ax)^2 - 1', () => {
    for (const t of [0, 0.07, 0.31, 1.9]) {
      const p = lissajousPosition(1, 1, 1, 2, 0, t);
      expect(p.y).toBeCloseTo(2 * p.x * p.x - 1, 10);
    }
  });

  it('parallel frequency edits preserve the displayed ratio only when both are scaled', () => {
    const base = analyzeLissajousRatio(1, 1.5).label;
    expect(analyzeLissajousRatio(2, 3).label).toBe(base);
    expect(analyzeLissajousRatio(1, 2).label).not.toBe(base);
  });

  it('chooses a bounded trail sample count', () => {
    expect(lissajousSampleCount(1, 1.5, 0, 2, 48, 7200)).toBeGreaterThan(80);
    expect(lissajousSampleCount(1, 1.5, 0, 1000, 48, 7200)).toBe(7200);
  });
});
