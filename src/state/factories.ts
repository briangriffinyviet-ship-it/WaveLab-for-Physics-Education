import { SOURCE_COLORS } from '../physics/config';
import type {
  BeatWave,
  StandingWave,
  WaveKinematics,
  WaveSource1D,
  WaveSource2D,
} from '../physics/types';

let idCounter = 0;

export function makeId(prefix: string): string {
  idCounter += 1;
  const uuid =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${idCounter}`;
  return `${prefix}-${uuid}`;
}

export function nextName(prefix: string, existing: Array<{ name: string }>): string {
  let max = 0;
  const matcher = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+(\\d+)$`);
  for (const item of existing) {
    const match = item.name.match(matcher);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix} ${Math.max(existing.length, max) + 1}`;
}

export function chooseColor(used: Array<{ color: string }>): string {
  const usedSet = new Set(used.map((item) => item.color));
  for (const color of SOURCE_COLORS) {
    if (!usedSet.has(color)) return color;
  }
  return SOURCE_COLORS[used.length % SOURCE_COLORS.length];
}

export function defaultOneDimensions(): WaveSource1D {
  return {
    id: 'w1',
    name: '波源 1',
    color: SOURCE_COLORS[0],
    amplitude: 1,
    frequency: 0.5,
    wavelength: 2,
    speed: 1,
    phase: 0,
    x0: -2,
    direction: 1,
    enabled: true,
    visible: true,
  };
}

export function defaultOneDSecond(): WaveSource1D {
  return {
    id: 'w2',
    name: '波源 2',
    color: SOURCE_COLORS[1],
    amplitude: 1,
    frequency: 0.5,
    wavelength: 2,
    speed: 1,
    phase: 0,
    x0: 2,
    direction: 1,
    enabled: true,
    visible: true,
  };
}

export function createWave1D(existing: WaveSource1D[], index: number): WaveSource1D {
  const name = nextName('波源', existing);
  return {
    id: makeId('w'),
    name,
    color: chooseColor(existing),
    amplitude: 0.8,
    frequency: 0.5,
    wavelength: 2,
    speed: 1,
    phase: 0,
    x0: [-6, 6, -3, 3, 0][index % 5],
    direction: 1,
    enabled: true,
    visible: true,
  };
}

export function createWave2D(existing: WaveSource2D[], x = 0, y = 0): WaveSource2D {
  return {
    id: makeId('p'),
    name: nextName('波源', existing),
    color: chooseColor(existing),
    amplitude: 1,
    frequency: 0.6,
    wavelength: 1.2,
    speed: 0.72,
    phase: 0,
    x,
    y,
    enabled: true,
  };
}

export function defaultFieldPoint(x: number, y: number, index: number): WaveSource2D {
  return {
    id: `fp-${index}`,
    name: `波源 ${index}`,
    color: SOURCE_COLORS[index - 1],
    amplitude: 1,
    frequency: 0.6,
    wavelength: 1.2,
    speed: 0.72,
    phase: 0,
    x,
    y,
    enabled: true,
  };
}

export function defaultBeatWave(index: number, frequency: number): BeatWave {
  return {
    id: `beat-${index}`,
    color: SOURCE_COLORS[index % SOURCE_COLORS.length],
    amplitude: 1,
    frequency,
    phase: 0,
  };
}

export function defaultStandingWave(frequency = 0.4, direction: 1 | -1 = 1): StandingWave {
  return {
    amplitude: 1,
    frequency,
    wavelength: 4,
    phase: 0,
    direction,
  };
}

export function cloneKinematics<T extends WaveKinematics>(wave: T): Pick<WaveKinematics, keyof WaveKinematics> {
  return {
    amplitude: wave.amplitude,
    frequency: wave.frequency,
    wavelength: wave.wavelength,
    speed: wave.speed,
    phase: wave.phase,
  };
}

export function fitKinematicsToSpeed(
  base: WaveKinematics,
  speed: number,
): Pick<WaveKinematics, 'frequency' | 'wavelength' | 'speed'> {
  const frequency = base.frequency;
  const wavelength = frequency > 0 ? speed / frequency : base.wavelength;
  return { frequency, wavelength, speed };
}
