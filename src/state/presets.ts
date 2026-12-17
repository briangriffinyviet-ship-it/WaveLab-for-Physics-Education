import { SOURCE_COLORS } from '../physics/config';
import type {
  BeatWave,
  Direction,
  ModuleId,
  StandingWave,
  WaveSource1D,
  WaveSource2D,
  View1D,
} from '../physics/types';
import { makeId } from './factories';
import { useLabStore } from './store';

interface PresetMeta {
  id: string;
  title: string;
  category: string;
  summary: string;
  targetModule: ModuleId;
  apply: () => void;
}

const defaultView: View1D = {
  individualMode: 'all',
  showSum: true,
  showPositions: true,
  showPhase: false,
  showEnvelope: true,
};

let presetSourceSequence = 0;
function w1(
  name: string,
  colorIndex: number,
  x0: number,
  overrides: Partial<WaveSource1D> = {},
): WaveSource1D {
  presetSourceSequence += 1;
  return {
    id: `preset-1d-${presetSourceSequence}`,
    name,
    color: SOURCE_COLORS[colorIndex % SOURCE_COLORS.length],
    amplitude: 1,
    frequency: 0.5,
    wavelength: 2,
    speed: 1,
    phase: 0,
    x0,
    direction: 1,
    enabled: true,
    visible: true,
    ...overrides,
  };
}

function p2(name: string, colorIndex: number, x: number, y: number, overrides: Partial<WaveSource2D> = {}): WaveSource2D {
  presetSourceSequence += 1;
  return {
    id: `preset-2d-${presetSourceSequence}`,
    name,
    color: SOURCE_COLORS[colorIndex % SOURCE_COLORS.length],
    amplitude: 1,
    frequency: 0.6,
    wavelength: 1.2,
    speed: 0.72,
    phase: 0,
    x,
    y,
    enabled: true,
    ...overrides,
  };
}

function applyOneD(
  sources: WaveSource1D[],
  view: View1D,
  constraint: 'fixedSpeed' | 'fixedWavelength' = 'fixedSpeed',
) {
  const store = useLabStore.getState();
  store.replaceWave1D({
    sources,
    selectedId: sources[0]?.id ?? null,
    constraint,
    view,
  });
  store.beginExperiment('superposition');
}

function fieldDisplay(showContours = true) {
  return {
    view: 'diverging' as const,
    grid: 'standard' as const,
    showContours,
    showMarkers: true,
    showProbe: true,
    tool: 'select' as const,
  };
}

function applyField(sources: WaveSource2D[], probe: { x: number; y: number }, showContours = true) {
  const store = useLabStore.getState();
  store.setFieldMode('interference');
  store.replaceField({
    sources,
    selectedId: sources[0]?.id ?? null,
    soloId: null,
    constraint: 'fixedSpeed',
    attenuation: 'none',
    customAttenuation: 0.5,
    probe,
    display: fieldDisplay(showContours),
  });
  store.beginExperiment('field');
}

const constructiveSources = () => [
  w1('波源 1', 0, -2, { phase: 0 }),
  w1('波源 2', 1, 2, { phase: 0 }),
];

const destructiveSources = () => [
  w1('波源 1', 0, -2, { phase: 0 }),
  w1('波源 2', 1, 2, { phase: Math.PI }),
];

const twoSlitSources = () => [
  p2('波源 1', 0, -1.8, 0, { frequency: 0.6, wavelength: 1.2, speed: 0.72, phase: 0 }),
  p2('波源 2', 1, 1.8, 0, { frequency: 0.6, wavelength: 1.2, speed: 0.72, phase: 0 }),
];

const ringSources = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + Math.PI / 2;
    const radius = 2.0;
    return p2(
      `波源 ${i + 1}`,
      i,
      radius * Math.cos(angle),
      radius * Math.sin(angle),
      {
        amplitude: 0.9,
        frequency: 0.6,
        wavelength: 0.9,
        speed: 0.54,
        phase: 0,
      },
    );
  });

const multiGeneralSources = () => [
  p2('波源 1', 0, -2.6, -1.2, { amplitude: 1.0, frequency: 0.55, wavelength: 1.1, speed: 0.605, phase: 0 }),
  p2('波源 2', 1, 2.5, 0.4, { amplitude: 0.8, frequency: 0.4, wavelength: 1.5, speed: 0.6, phase: Math.PI / 3 }),
  p2('波源 3', 2, -0.3, 2.5, { amplitude: 0.7, frequency: 0.7, wavelength: 0.85, speed: 0.595, phase: Math.PI / 2 }),
  p2('波源 4', 3, 0.8, -2.4, { amplitude: 0.6, frequency: 0.33, wavelength: 1.8, speed: 0.594, phase: Math.PI }),
];

const differentFrequencySources = () => [
  p2('波源 1 · 0.45 Hz', 0, -2.0, 0, { amplitude: 1, frequency: 0.45, wavelength: 1.2, speed: 0.54 }),
  p2('波源 2 · 0.70 Hz', 1, 2.0, 0, { amplitude: 1, frequency: 0.7, wavelength: 0.9, speed: 0.63 }),
];

const oppositeSources = () => [
  p2('波源 1', 0, -1.8, 0, { amplitude: 1, frequency: 0.6, wavelength: 1.2, speed: 0.72, phase: 0 }),
  p2('波源 2', 1, 1.8, 0, { amplitude: 1, frequency: 0.6, wavelength: 1.2, speed: 0.72, phase: Math.PI }),
];

function applyLissajousPreset() {
  const store = useLabStore.getState();
  store.replaceLissajous({
    ax: 1,
    ay: 1,
    fx: 1,
    fy: 1.5,
    deltaPhase: Math.PI / 2,
    trailResetAt: 0,
    showTrail: true,
    customP: 2,
    customQ: 3,
  });
  store.beginExperiment('lissajous');
}

function applyStandingPreset() {
  const store = useLabStore.getState();
  const a: StandingWave = { amplitude: 1, frequency: 0.4, wavelength: 4, phase: 0, direction: 1 };
  const b: StandingWave = { amplitude: 1, frequency: 0.4, wavelength: 4, phase: 0, direction: -1 };
  store.setStandingMode('standing');
  store.replaceStanding({
    a,
    b,
    selected: 'a',
    showEnvelope: true,
    showNodes: true,
    showComponents: true,
  });
  store.beginExperiment('standing');
}

function applyBeatsPreset() {
  const store = useLabStore.getState();
  const firstId = makeId('beat');
  const secondId = makeId('beat');
  const waves: BeatWave[] = [
    { id: firstId, color: SOURCE_COLORS[0], amplitude: 1, frequency: 440, phase: 0 },
    { id: secondId, color: SOURCE_COLORS[1], amplitude: 1, frequency: 442, phase: 0 },
  ];
  store.setStandingMode('beats');
  store.replaceBeats({
    waves,
    selectedId: firstId,
    autoWindow: true,
    windowSec: 2,
    showComponents: true,
    showEnvelope: true,
  });
  store.beginExperiment('standing');
}

export const PRESETS: PresetMeta[] = [
  {
    id: 'constructive',
    title: '两列波的相长干涉',
    category: '一维叠加',
    summary: '同频、同相、同向传播，合振幅为 2A。调整任一初相位即可观察叠加结果变化。',
    targetModule: 'superposition',
    apply: () => applyOneD(constructiveSources(), { ...defaultView, showPhase: true }),
  },
  {
    id: 'destructive',
    title: '两列波的相消干涉',
    category: '一维叠加',
    summary: '同频、等幅、反向相位差 π，合成位移恒为零。',
    targetModule: 'superposition',
    apply: () => applyOneD(destructiveSources(), { ...defaultView, showPhase: true }),
  },
  {
    id: 'double-source',
    title: '双点波源干涉',
    category: '二维干涉',
    summary: '两个同频同相点源在中垂线上产生相长干涉，两侧出现双曲节线。',
    targetModule: 'field',
    apply: () => applyField(twoSlitSources(), { x: 0, y: 1.6 }),
  },
  {
    id: 'multi-source',
    title: '多点波源干涉',
    category: '二维干涉',
    summary: '五个等幅同频点源排列成环，中心相长，周围形成更复杂的叠加图样。',
    targetModule: 'field',
    apply: () => applyField(ringSources(5), { x: 0, y: 0 }),
  },
  {
    id: 'single-slit',
    title: '单缝衍射',
    category: '孔径衍射',
    summary: '远场单缝：中央主极大最亮最宽，两侧为对称的次极大与极小。',
    targetModule: 'field',
    apply: () => {
      const store = useLabStore.getState();
      store.setFieldMode('diffraction');
      store.setFieldDisplay({ grid: 'standard' });
      store.updateDiffraction({
        type: 'single',
        slitCount: 3,
        slitWidth: 0.85,
        slitSpacing: 1.4,
        wavelength: 0.4,
        frequency: 1,
        screenDistance: 4.5,
        regime: 'far',
        kernel: 'spherical',
      });
      store.beginExperiment('field');
    },
  },
  {
    id: 'double-slit',
    title: '双缝干涉与衍射',
    category: '孔径衍射',
    summary: '有限缝宽的双缝：细密干涉条纹受到单缝包络调制，体现干涉与衍射的共同作用。',
    targetModule: 'field',
    apply: () => {
      const store = useLabStore.getState();
      store.setFieldMode('diffraction');
      store.setFieldDisplay({ grid: 'standard' });
      store.updateDiffraction({
        type: 'double',
        slitCount: 2,
        slitWidth: 0.45,
        slitSpacing: 1.2,
        wavelength: 0.4,
        frequency: 1,
        screenDistance: 4.5,
        regime: 'far',
        kernel: 'spherical',
      });
      store.beginExperiment('field');
    },
  },
  {
    id: 'standing',
    title: '驻波形成',
    category: '驻波',
    summary: '两列等幅同频反向行波叠加：波节间距与波腹间距均为 λ/2。',
    targetModule: 'standing',
    apply: applyStandingPreset,
  },
  {
    id: 'beats',
    title: '拍现象（440 / 442 Hz）',
    category: '拍',
    summary: '两频率相差 2 Hz，拍频 2 Hz、拍周期 0.5 s。包络与载波同时显示。',
    targetModule: 'standing',
    apply: applyBeatsPreset,
  },
  {
    id: 'lissajous',
    title: '李萨如图形（2 : 3）',
    category: '垂直振动合成',
    summary: '频率比 2 : 3、相位差 90°，轨迹在 2 s 后闭合。',
    targetModule: 'lissajous',
    apply: applyLissajousPreset,
  },
  {
    id: 'shm-phase',
    title: '简谐振动相位变化',
    category: '简谐振动',
    summary: '从正最大位移释放；在同一时间基准下对照 x(t)、v(t)、a(t) 与旋转矢量。',
    targetModule: 'shm',
    apply: () => {
      const store = useLabStore.getState();
      store.replaceShm({ amplitude: 1.2, frequency: 0.5, phase: 0 });
      store.beginExperiment('shm');
    },
  },
  {
    id: 'multi-frequency',
    title: '多频率波叠加',
    category: '一维叠加',
    summary: '四个频率、振幅、初相位与传播方向不同的行波同时叠加，合成波不再简单周期重复。',
    targetModule: 'superposition',
    apply: () => {
      const speed = 1.2;
      const values = [
        { f: 0.35, a: 1.0, phi: 0, x0: -2, dir: 1 },
        { f: 0.55, a: 0.75, phi: Math.PI / 3, x0: 1, dir: 1 },
        { f: 0.8, a: 0.55, phi: Math.PI / 2, x0: -1, dir: -1 },
        { f: 1.1, a: 0.4, phi: Math.PI, x0: 3, dir: -1 },
      ];
      const sources = values.map((v, i) =>
        w1(`波源 ${i + 1}`, i, v.x0, {
          amplitude: v.a,
          frequency: v.f,
          wavelength: speed / v.f,
          speed,
          phase: v.phi,
          direction: v.dir as Direction,
        }),
      );
      applyOneD(sources, { ...defaultView, showEnvelope: false, showPhase: true });
    },
  },
  {
    id: 'source-position',
    title: '波源位置改变干涉图样',
    category: '二维干涉',
    summary: '两个相干点源分离 5.2 m。拖动任一标记，观察节线、腹线与探针判据实时重算。',
    targetModule: 'field',
    apply: () =>
      applyField(
        [
          p2('波源 1', 0, -2.6, 0, { frequency: 0.5, wavelength: 1.2, speed: 0.6, phase: 0 }),
          p2('波源 2', 1, 2.6, 0, { frequency: 0.5, wavelength: 1.2, speed: 0.6, phase: 0 }),
        ],
        { x: 0.6, y: 1.2 },
      ),
  },
];

export interface FieldExperiment {
  id: string;
  label: string;
  note: string;
  apply: () => void;
}

export const FIELD_EXPERIMENTS: FieldExperiment[] = [
  {
    id: 'dual-coherent',
    label: 'A · 双点波源干涉',
    note: '同频同相，中垂线相长',
    apply: () => applyField(twoSlitSources(), { x: 0, y: 1.6 }),
  },
  {
    id: 'multi-general',
    label: 'B · 多点波源干涉',
    note: '四个不同频率与振幅',
    apply: () => applyField(multiGeneralSources(), { x: 0.4, y: 0.8 }, false),
  },
  {
    id: 'dual-different',
    label: 'C · 两不同频率波源',
    note: '0.45 Hz 与 0.70 Hz，图样随时间变化',
    apply: () => applyField(differentFrequencySources(), { x: 0, y: 1.6 }, false),
  },
  {
    id: 'dual-opposite',
    label: 'D · 相同频率、相位差 π',
    note: '中垂线为相消节线',
    apply: () => applyField(oppositeSources(), { x: 0, y: 1.6 }, true),
  },
  {
    id: 'coherent-five',
    label: 'E · 五波源相干叠加',
    note: '等幅同频同相，中心相长',
    apply: () => applyField(ringSources(5), { x: 0, y: 0 }, true),
  },
];

export function presetById(id: string): PresetMeta | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
