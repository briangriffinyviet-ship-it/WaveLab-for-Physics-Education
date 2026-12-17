import { TAU, wrapPhase } from './math';

export interface ShmSample {
  theta: number;
  x: number;
  v: number;
  a: number;
  maxVelocity: number;
  maxAcceleration: number;
  omega: number;
  period: number;
}

/**
 * x(t)  = A cos(omega t + phi)
 * v(t)  = -A omega sin(omega t + phi)
 * a(t)  = -omega^2 x(t)
 */
export function shmAt(
  amplitude: number,
  frequency: number,
  initialPhase: number,
  t: number,
): ShmSample {
  const omega = TAU * Math.max(0, frequency);
  const theta = omega * t + initialPhase;
  const x = amplitude * Math.cos(theta);
  const v = -amplitude * omega * Math.sin(theta);
  const a = -omega * omega * x;
  return {
    theta: wrapPhase(theta),
    x,
    v,
    a,
    maxVelocity: amplitude * omega,
    maxAcceleration: amplitude * omega * omega,
    omega,
    period: frequency > 0 ? 1 / frequency : Infinity,
  };
}

/** Choose phi so that the instantaneous phase omega t + phi equals target. */
export function initialPhaseForCurrentPhase(
  frequency: number,
  t: number,
  targetPhase: number,
): number {
  return wrapPhase(targetPhase - TAU * frequency * t);
}

export interface SpecialPhaseRow {
  phase: number;
  label: string;
  displacement: string;
  velocity: string;
  acceleration: string;
}

export const SHM_SPECIAL_PHASES: SpecialPhaseRow[] = [
  {
    phase: 0,
    label: '0',
    displacement: '+A',
    velocity: '0',
    acceleration: '−ω²A',
  },
  {
    phase: Math.PI / 2,
    label: 'π/2',
    displacement: '0',
    velocity: '−Aω',
    acceleration: '0',
  },
  {
    phase: Math.PI,
    label: 'π',
    displacement: '−A',
    velocity: '0',
    acceleration: '+ω²A',
  },
  {
    phase: (3 * Math.PI) / 2,
    label: '3π/2',
    displacement: '0',
    velocity: '+Aω',
    acceleration: '0',
  },
];

export function nearestSpecialPhase(theta: number): SpecialPhaseRow {
  const normalized = wrapPhase(theta);
  let best = SHM_SPECIAL_PHASES[0];
  let bestDistance = Infinity;
  for (const row of SHM_SPECIAL_PHASES) {
    const diff = Math.abs(Math.atan2(Math.sin(normalized - row.phase), Math.cos(normalized - row.phase)));
    if (diff < bestDistance) {
      bestDistance = diff;
      best = row;
    }
  }
  return best;
}

/**
 * Human-readable motion state. The wording follows the signs of x, v and a
 * rather than a pre-canned animation state.
 */
export function describeShmState(
  amplitude: number,
  sample: ShmSample,
): { label: string; detail: string } {
  if (amplitude <= 1e-9) {
    return { label: '静止于平衡位置', detail: 'A = 0，x、v、a 均为零' };
  }
  const epsX = Math.max(1e-9, amplitude * 0.01);
  const epsV = Math.max(1e-9, sample.maxVelocity * 0.01);
  const epsA = Math.max(1e-9, sample.maxAcceleration * 0.01);
  const atRight = sample.x >= amplitude - epsX;
  const atLeft = sample.x <= -amplitude + epsX;
  const atCenter = Math.abs(sample.x) <= epsX;

  if (atRight && Math.abs(sample.v) <= epsV) {
    return { label: '正最大位移', detail: '速度为零，加速度沿 −x 方向且最大' };
  }
  if (atLeft && Math.abs(sample.v) <= epsV) {
    return { label: '负最大位移', detail: '速度为零，加速度沿 +x 方向且最大' };
  }
  if (atCenter && Math.abs(sample.v) > epsV) {
    return sample.v < 0
      ? { label: '经过平衡位置向左', detail: '位移为零，速度达到负向最大，加速度为零' }
      : { label: '经过平衡位置向右', detail: '位移为零，速度达到正向最大，加速度为零' };
  }
  if (sample.v < -epsV) {
    return {
      label: '向平衡位置 / 负向运动',
      detail: `x ${sample.x >= 0 ? '为正' : '为负'}，v < 0，a ${sample.a <= 0 ? '沿 −x' : '沿 +x'}`,
    };
  }
  if (sample.v > epsV) {
    return {
      label: '向平衡位置 / 正向运动',
      detail: `x ${sample.x >= 0 ? '为正' : '为负'}，v > 0，a ${sample.a <= 0 ? '沿 −x' : '沿 +x'}`,
    };
  }
  if (Math.abs(sample.a) > epsA) {
    return {
      label: '速度接近零',
      detail: `加速度方向与位移相反（a = −ω²x）`,
    };
  }
  return { label: '静止于平衡位置', detail: 'A = 0，x、v、a 均为零' };
}

export function shmCurrentPhase(
  amplitude: number,
  frequency: number,
  initialPhase: number,
  t: number,
): ShmSample {
  return shmAt(amplitude, frequency, initialPhase, t);
}
