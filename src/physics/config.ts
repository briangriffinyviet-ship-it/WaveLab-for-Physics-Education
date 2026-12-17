import type {
  AttenuationMode,
  FieldMode,
  GridResolution,
  ModuleId,
  Precision,
  StandingMode,
  WaveLimits,
} from './types';

export const LOOP_SECONDS = 20;
export const MAX_SOURCES = 24;
export const MAX_BEAT_WAVES = 6;
export const MAX_STUDIO_OBJECTS = 24;

/** Muted, instrument-like categorical palette. Composite waves always use `ink`. */
export const SOURCE_COLORS = [
  '#7fb3c6',
  '#d1a56d',
  '#9bb58d',
  '#c98f81',
  '#a9a1c7',
  '#8bb6a8',
  '#c8bc8d',
  '#8c9fc9',
];

export const WAVE_LIMITS_1D: WaveLimits = {
  fMin: 0.05,
  fMax: 5,
  lambdaMin: 0.2,
  lambdaMax: 12,
  speedMin: 0.05 * 0.2,
  speedMax: 5 * 12,
};

export const WAVE_LIMITS_2D: WaveLimits = {
  fMin: 0.1,
  fMax: 4,
  lambdaMin: 0.25,
  lambdaMax: 4,
  speedMin: 0.1 * 0.25,
  speedMax: 4 * 4,
};

export const AMPLITUDE_LIMITS = {
  oneD: { min: 0, max: 2 },
  twoD: { min: 0, max: 2 },
  beats: { min: 0, max: 2 },
  standing: { min: 0, max: 2 },
  lissajous: { min: 0, max: 2 },
  shm: { min: 0, max: 3 },
} as const;

export const WAVE_1D_X_EXTENT = 8;
export const WAVE_1D_MIN_Y = 1.6;

export const FIELD_WORLD = {
  xMin: -6,
  xMax: 6,
  yMin: -4.5,
  yMax: 4.5,
} as const;

export const FIELD_GRID_DIMENSIONS: Record<GridResolution, { nx: number; ny: number }> = {
  low: { nx: 96, ny: 72 },
  standard: { nx: 160, ny: 120 },
  high: { nx: 240, ny: 180 },
};

export const DIFFRACTION_GRID_NX: Record<GridResolution, number> = {
  low: 72,
  standard: 112,
  high: 168,
};

export const BEAT_FREQ_RANGE = { min: 0.2, max: 600 };
export const LISSAJOUS_FREQ_RANGE = { min: 0.05, max: 40 };
export const LISSAJOUS_RATIO_QUICK = [
  { label: '1 : 1', p: 1, q: 1 },
  { label: '1 : 2', p: 1, q: 2 },
  { label: '2 : 1', p: 2, q: 1 },
  { label: '2 : 3', p: 2, q: 3 },
  { label: '3 : 2', p: 3, q: 2 },
] as const;
export const LISSAJOUS_PHASE_QUICK = [0, 30, 45, 60, 90, 120, 135, 180] as const;

export const STANDING_LIMITS = {
  fMin: 0.05,
  fMax: 3,
  lambdaMin: 0.4,
  lambdaMax: 12,
  xExtent: WAVE_1D_X_EXTENT,
} as const;

export const SHM_LIMITS = {
  fMin: 0.05,
  fMax: 5,
  amplitudeMax: 3,
} as const;

export const DIFFRACTION_LIMITS = {
  slitWidthMin: 0.3,
  slitWidthMax: 1.8,
  slitSpacingMin: 0.4,
  slitSpacingMax: 2.2,
  slitCountMin: 3,
  slitCountMax: 6,
  wavelengthMin: 0.25,
  wavelengthMax: 0.7,
  frequencyMin: 0.2,
  frequencyMax: 3,
  screenDistanceMin: 2.5,
  screenDistanceMax: 5.5,
  screenHalfHeightMin: 2.8,
  screenHalfHeightMax: 9,
} as const;

export const PHASE_TOLERANCE = 1e-10;
export const FREQUENCY_COHERENCE_TOLERANCE = 1e-9;

export interface QualityProfile {
  label: string;
  beatSamples: number;
  beatSamplesPerCycle: number;
  beatEnvelopeSamples: number;
  lissajousSamplesPerCycle: number;
  lissajousMaxPoints: number;
  shmSamples: number;
  diffractionFieldSamplesPerSlit: number;
  diffractionScreenSamplesPerSlit: number;
  diffractionScreenPoints: number;
}

export const QUALITY_PROFILES: Record<Precision, QualityProfile> = {
  low: {
    label: '低精度',
    beatSamples: 4096,
    beatSamplesPerCycle: 10,
    beatEnvelopeSamples: 220,
    lissajousSamplesPerCycle: 24,
    lissajousMaxPoints: 3600,
    shmSamples: 260,
    diffractionFieldSamplesPerSlit: 10,
    diffractionScreenSamplesPerSlit: 48,
    diffractionScreenPoints: 321,
  },
  standard: {
    label: '标准精度',
    beatSamples: 9000,
    beatSamplesPerCycle: 22,
    beatEnvelopeSamples: 320,
    lissajousSamplesPerCycle: 44,
    lissajousMaxPoints: 7200,
    shmSamples: 420,
    diffractionFieldSamplesPerSlit: 18,
    diffractionScreenSamplesPerSlit: 96,
    diffractionScreenPoints: 641,
  },
  high: {
    label: '高精度',
    beatSamples: 18000,
    beatSamplesPerCycle: 40,
    beatEnvelopeSamples: 480,
    lissajousSamplesPerCycle: 72,
    lissajousMaxPoints: 14000,
    shmSamples: 680,
    diffractionFieldSamplesPerSlit: 30,
    diffractionScreenSamplesPerSlit: 160,
    diffractionScreenPoints: 1101,
  },
};

export interface ModuleMeta {
  id: ModuleId;
  index: string;
  title: string;
  shortTitle: string;
  english: string;
  description: string;
}

export const MODULES: ModuleMeta[] = [
  {
    id: 'superposition',
    index: '01',
    title: '一维波的叠加实验室',
    shortTitle: '波的叠加',
    english: 'SUPERPOSITION',
    description: '任意数量的简谐行波在同一坐标系中叠加',
  },
  {
    id: 'field',
    index: '02',
    title: '二维波动、干涉与衍射',
    shortTitle: '二维波场',
    english: '2D WAVES',
    description: '点波源干涉图样与惠更斯-菲涅耳孔径衍射',
  },
  {
    id: 'standing',
    index: '03',
    title: '驻波与拍现象',
    shortTitle: '驻波与拍',
    english: 'STANDING & BEATS',
    description: '反向行波的驻波结构，以及接近频率的时间拍',
  },
  {
    id: 'lissajous',
    index: '04',
    title: '李萨如图形实验室',
    shortTitle: '李萨如图形',
    english: 'LISSAJOUS',
    description: '两个相互垂直的简谐振动的合成轨迹',
  },
  {
    id: 'shm',
    index: '05',
    title: '简谐振动与相位',
    shortTitle: '简谐振动',
    english: 'OSCILLATION',
    description: '位移、速度、加速度与旋转矢量的相位关系',
  },
  {
    id: 'studio',
    index: '06',
    title: '综合实验与自由探索',
    shortTitle: '综合探索',
    english: 'STUDIO & PRESETS',
    description: '自由组合一维与二维波源，保存场景，载入教学实验',
  },
];

export const FIELD_MODE_LABELS: Record<FieldMode, string> = {
  interference: '点波源干涉',
  diffraction: '孔径衍射',
};

export const STANDING_MODE_LABELS: Record<StandingMode, string> = {
  standing: '驻波',
  beats: '拍现象',
};

export const ATTENUATION_LABELS: Record<AttenuationMode, string> = {
  none: '理想无衰减',
  cylindrical: '圆柱波 1/√R',
  custom: '自定义指数',
};

export const PRECISION_NOTES: Record<Precision, string> = {
  low: '低采样数，适合拖动参数时快速预览',
  standard: '默认平衡点，推荐用于演示与学习',
  high: '更高采样数与积分点数，适合精细分析与截图',
};

export const FIELD_VIEW_LABELS = {
  diverging: '瞬时位移 · 发散',
  grayscale: '瞬时位移 · 灰度',
  intensity: '强度 I ∝ ψ²',
  envelope: '包络 |U|',
} as const;
