export const COLORS = {
  bg: '#111518',
  bgElevated: '#14191d',
  panel: '#171c20',
  panel2: '#1b2227',
  panel3: '#20272d',
  plot: '#12171b',
  plotAlt: '#161c20',
  line: '#283138',
  lineStrong: '#3a454d',
  text: '#e4e7e5',
  textSecondary: '#aab4b9',
  textMuted: '#7f8b92',
  textFaint: '#56626a',
  accent: '#82b6c4',
  accentSoft: '#a6ccd6',
  accentDim: '#23363e',
  warm: '#d0a56c',
  warmSoft: '#e3c493',
  warmDim: '#3f3324',
  blue: '#7ca6c2',
  blueDim: '#24343f',
  positive: '#cc9860',
  negative: '#5f8da9',
  danger: '#c98779',
  ok: '#90af97',
  grid: '#20282d',
  gridStrong: '#303c44',
  axis: '#5c6a72',
  composite: '#ece7db',
  white: '#f4f3ee',
  nearBlack: '#0d1114',
} as const;

export const MONO_FONT =
  '"Cascadia Mono", "SFMono-Regular", "Consolas", "Liberation Mono", monospace';
export const SANS_FONT = '"Segoe UI", "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif';

export const FIELD_PALETTES = {
  diverging: {
    negative: COLORS.negative,
    zero: COLORS.plot,
    positive: COLORS.positive,
  },
  grayscale: {
    negative: '#5f676d',
    zero: COLORS.plot,
    positive: '#e5e4de',
  },
  intensity: {
    low: '#11171b',
    mid: '#5f6560',
    high: '#e6d6b5',
  },
  envelope: {
    low: '#11171b',
    mid: '#5b6f70',
    high: '#d6dfdd',
  },
} as const;
