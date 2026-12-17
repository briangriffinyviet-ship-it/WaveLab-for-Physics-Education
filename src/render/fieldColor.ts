import type { FieldView } from '../physics/types';
import { FIELD_PALETTES } from '../theme';
import { hexToRgb } from './canvas';

export function fieldLegendStops(view: FieldView): string[] {
  if (view === 'diverging') {
    return [FIELD_PALETTES.diverging.negative, FIELD_PALETTES.diverging.zero, FIELD_PALETTES.diverging.positive];
  }
  if (view === 'grayscale') {
    return [FIELD_PALETTES.grayscale.negative, FIELD_PALETTES.grayscale.zero, FIELD_PALETTES.grayscale.positive];
  }
  if (view === 'intensity') {
    return [FIELD_PALETTES.intensity.low, FIELD_PALETTES.intensity.mid, FIELD_PALETTES.intensity.high];
  }
  return [FIELD_PALETTES.envelope.low, FIELD_PALETTES.envelope.mid, FIELD_PALETTES.envelope.high];
}

export function makeColorLut(view: FieldView): Uint8Array {
  const data = new Uint8Array(256 * 3);
  let stopping: Array<[number, [number, number, number]]>;
  if (view === 'diverging') {
    stopping = [
      [0, hexToRgb(FIELD_PALETTES.diverging.negative)],
      [0.5, hexToRgb(FIELD_PALETTES.diverging.zero)],
      [1, hexToRgb(FIELD_PALETTES.diverging.positive)],
    ];
  } else if (view === 'grayscale') {
    stopping = [
      [0, hexToRgb(FIELD_PALETTES.grayscale.negative)],
      [0.5, hexToRgb(FIELD_PALETTES.grayscale.zero)],
      [1, hexToRgb(FIELD_PALETTES.grayscale.positive)],
    ];
  } else if (view === 'intensity') {
    stopping = [
      [0, hexToRgb(FIELD_PALETTES.intensity.low)],
      [0.5, hexToRgb(FIELD_PALETTES.intensity.mid)],
      [1, hexToRgb(FIELD_PALETTES.intensity.high)],
    ];
  } else {
    stopping = [
      [0, hexToRgb(FIELD_PALETTES.envelope.low)],
      [0.5, hexToRgb(FIELD_PALETTES.envelope.mid)],
      [1, hexToRgb(FIELD_PALETTES.envelope.high)],
    ];
  }

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let lower = stopping[0];
    let upper = stopping[stopping.length - 1];
    for (let s = 0; s < stopping.length - 1; s++) {
      if (t >= stopping[s][0] && t <= stopping[s + 1][0]) {
        lower = stopping[s];
        upper = stopping[s + 1];
        break;
      }
    }
    const span = upper[0] - lower[0] || 1;
    const local = (t - lower[0]) / span;
    data[i * 3] = Math.round(lower[1][0] + (upper[1][0] - lower[1][0]) * local);
    data[i * 3 + 1] = Math.round(lower[1][1] + (upper[1][1] - lower[1][1]) * local);
    data[i * 3 + 2] = Math.round(lower[1][2] + (upper[1][2] - lower[1][2]) * local);
  }
  return data;
}

export function fieldLegendLabel(view: FieldView): { caption: string; low: string; high: string } {
  if (view === 'diverging' || view === 'grayscale') {
    return { caption: '瞬时位移 ψ / ΣA', low: '−1', high: '+1' };
  }
  if (view === 'intensity') {
    return { caption: '强度 I / (ΣA)²', low: '0', high: '1' };
  }
  return { caption: '包络 |U| / ΣA', low: '0', high: '1' };
}
