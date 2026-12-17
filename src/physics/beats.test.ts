import { describe, expect, it } from 'vitest';
import {
  analyzeBeats,
  beatAnalytic,
  beatEnvelope,
  beatValue,
  classicBeatEnvelope,
  effectiveBeatWindow,
} from './beats';
import type { BeatWave } from './types';

function bw(overrides: Partial<BeatWave> = {}): BeatWave {
  return {
    id: Math.random().toString(36),
    color: '#7fb3c6',
    amplitude: 1,
    frequency: 3,
    phase: 0,
    ...overrides,
  };
}

describe('beats', () => {
  it('two waves at 440 Hz and 442 Hz beat at 2 Hz with a 0.5 s period', () => {
    const waves = [bw({ frequency: 440 }), bw({ frequency: 442 })];
    const analysis = analyzeBeats(waves, 0);
    expect(analysis.beatFrequency).toBeCloseTo(2, 9);
    expect(analysis.beatPeriod).toBeCloseTo(0.5, 9);
    expect(analysis.maxEnvelope).toBeCloseTo(2, 12);
    expect(analysis.envelope).toBeCloseTo(2, 10);
    // Equal amplitudes and equal initial phases: the envelope is 2A|cos(pi df t)|.
    for (const t of [0, 0.125, 0.25, 0.375, 0.5, 0.77]) {
      const expected = Math.abs(2 * Math.cos(Math.PI * 2 * t));
      expect(beatEnvelope(waves, t)).toBeCloseTo(expected, 9);
      expect(classicBeatEnvelope(1, 440, 0, 1, 442, 0, t)).toBeCloseTo(expected, 9);
    }
  });

  it('superposes individual time signals linearly', () => {
    const waves = [
      bw({ frequency: 3.1, amplitude: 0.7, phase: 0.2 }),
      bw({ frequency: 3.4, amplitude: 1.1, phase: -0.4 }),
      bw({ frequency: 4.2, amplitude: 0.3, phase: 1.1 }),
    ];
    for (const t of [0, 0.37, 2.2]) {
      let expected = 0;
      for (const w of waves) expected += w.amplitude * Math.cos(2 * Math.PI * w.frequency * t + w.phase);
      expect(beatValue(waves, t)).toBeCloseTo(expected, 10);
      expect(beatAnalytic(waves, t).value).toBeCloseTo(expected, 10);
    }
  });

  it('initial phase difference shifts the envelope minima', () => {
    const waves = [
      bw({ frequency: 3, amplitude: 1, phase: 0 }),
      bw({ frequency: 3.2, amplitude: 1, phase: Math.PI }),
    ];
    const analysis = analyzeBeats(waves, 0);
    expect(analysis.beatFrequency).toBeCloseTo(0.2, 10);
    // At t = 0 the two components are exactly anti-phase, so the envelope is 0.
    expect(analysis.envelope).toBeCloseTo(0, 10);
    expect(beatEnvelope(waves, 5)).toBeCloseTo(0, 9);
    expect(beatEnvelope(waves, 2.5)).toBeCloseTo(2, 9);
  });

  it('reports no beat when all frequencies are equal', () => {
    const waves = [bw({ frequency: 3, phase: 0 }), bw({ frequency: 3, phase: Math.PI / 3 })];
    const analysis = analyzeBeats(waves, 0.1);
    expect(analysis.beatFrequency).toBe(0);
    expect(Number.isFinite(analysis.beatPeriod)).toBe(false);
    expect(analysis.frequencySpread).toBe(0);
  });

  it('returns all pairwise beat information for more than two waves', () => {
    const waves = [bw({ frequency: 3 }), bw({ frequency: 3.2 }), bw({ frequency: 3.5 })];
    const analysis = analyzeBeats(waves, 0);
    expect(analysis.pairs.length).toBe(3);
    expect(analysis.beatFrequency).toBeCloseTo(0.2, 10);
    expect(analysis.pairs[0].firstIndex).toBe(0);
    expect(analysis.pairs[0].secondIndex).toBe(1);
  });

  it('auto window shows several beat periods at low frequencies', () => {
    const window = effectiveBeatWindow([bw({ frequency: 3 }), bw({ frequency: 3.4 })], true, 5);
    // T_beat = 2.5 s, four periods = 10 s, capped at 8 s.
    expect(window).toBeCloseTo(8, 10);
    const slow = effectiveBeatWindow([bw({ frequency: 3 }), bw({ frequency: 3.4 })], false, 5);
    expect(slow).toBe(5);
  });

  it('auto window can show a full beat period for high-carrier, close-frequency pairs', () => {
    // 600 Hz and 600.2 Hz -> T_beat = 5 s, four periods would be 20 s -> capped at 8 s.
    // Carrier rendering is handled separately by a true local zoom, so the
    // beat window no longer has to be shortened for carrier sampling.
    const window = effectiveBeatWindow([bw({ frequency: 600 }), bw({ frequency: 600.2 })], true, 5);
    expect(window).toBeCloseTo(8, 9);
  });
});
