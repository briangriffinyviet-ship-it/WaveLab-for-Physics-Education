export type Precision = 'low' | 'standard' | 'high';
export type AngleUnit = 'deg' | 'rad';
export type ConstraintMode = 'fixedSpeed' | 'fixedWavelength';
export type AttenuationMode = 'none' | 'cylindrical' | 'custom';
export type FieldView = 'diverging' | 'grayscale' | 'intensity' | 'envelope';
export type FieldTool = 'select' | 'add' | 'probe';
export type FieldMode = 'interference' | 'diffraction';
export type GridResolution = 'low' | 'standard' | 'high';
export type Direction = 1 | -1;
export type ModuleId = 'superposition' | 'field' | 'standing' | 'lissajous' | 'shm' | 'studio';
export type StandingMode = 'standing' | 'beats';
export type DiffractionType = 'single' | 'double' | 'multiple';
export type PropagationRegime = 'near' | 'far';
export type DiffractionKernel = 'spherical' | 'cylindrical';

export interface WaveLimits {
  fMin: number;
  fMax: number;
  lambdaMin: number;
  lambdaMax: number;
  speedMin: number;
  speedMax: number;
}

export interface WaveKinematics {
  amplitude: number;
  frequency: number;
  wavelength: number;
  speed: number;
  phase: number;
}

export interface WaveSource1D extends WaveKinematics {
  id: string;
  name: string;
  color: string;
  x0: number;
  direction: Direction;
  enabled: boolean;
  visible: boolean;
}

export interface WaveSource2D extends WaveKinematics {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  enabled: boolean;
}

export interface BeatWave {
  id: string;
  color: string;
  amplitude: number;
  frequency: number;
  phase: number;
}

export interface StandingWave {
  amplitude: number;
  frequency: number;
  wavelength: number;
  phase: number;
  direction: Direction;
}

export interface View1D {
  individualMode: 'all' | 'selected' | 'none';
  showSum: boolean;
  showPositions: boolean;
  showPhase: boolean;
  showEnvelope: boolean;
}

export interface Lab1DState {
  sources: WaveSource1D[];
  selectedId: string | null;
  constraint: ConstraintMode;
  view: View1D;
}

export interface FieldDisplay {
  view: FieldView;
  grid: GridResolution;
  showContours: boolean;
  showMarkers: boolean;
  showProbe: boolean;
  tool: FieldTool;
}

export interface LabFieldState {
  mode: FieldMode;
  sources: WaveSource2D[];
  selectedId: string | null;
  soloId: string | null;
  constraint: ConstraintMode;
  attenuation: AttenuationMode;
  customAttenuation: number;
  probe: { x: number; y: number };
  display: FieldDisplay;
}

export interface StandingState {
  a: StandingWave;
  b: StandingWave;
  selected: 'a' | 'b';
  showEnvelope: boolean;
  showNodes: boolean;
  showComponents: boolean;
}

export interface BeatsState {
  waves: BeatWave[];
  selectedId: string;
  autoWindow: boolean;
  windowSec: number;
  showComponents: boolean;
  showEnvelope: boolean;
}

export interface LissajousState {
  ax: number;
  ay: number;
  fx: number;
  fy: number;
  deltaPhase: number;
  trailResetAt: number;
  showTrail: boolean;
  customP: number;
  customQ: number;
}

export interface ShmState {
  amplitude: number;
  frequency: number;
  phase: number;
}

export interface DiffractionState {
  type: DiffractionType;
  slitCount: number;
  slitWidth: number;
  slitSpacing: number;
  wavelength: number;
  frequency: number;
  screenDistance: number;
  regime: PropagationRegime;
  /** 1/r (spherical, the textbook Kirchhoff kernel) or 1/sqrt(r) (2D cylindrical). */
  kernel: DiffractionKernel;
}

export interface StudioObject1D extends WaveSource1D {
  type: 'wave1d';
}

export interface StudioObject2D extends WaveSource2D {
  type: 'point2d';
}

export type StudioObject = StudioObject1D | StudioObject2D;

export interface StudioState {
  objects: StudioObject[];
  selectedId: string | null;
  constraint: ConstraintMode;
  attenuation: AttenuationMode;
  customAttenuation: number;
  view1D: View1D;
  display2D: FieldDisplay;
  probe: { x: number; y: number };
  tab: 'compose' | 'library';
  sceneName: string;
}

export interface SavedScene {
  id: string;
  name: string;
  createdAt: string;
  objects: StudioObject[];
  constraint: ConstraintMode;
  attenuation: AttenuationMode;
  customAttenuation: number;
  view1D: View1D;
  display2D: FieldDisplay;
  probe: { x: number; y: number };
}

export interface AppSettings {
  angleUnit: AngleUnit;
  precision: Precision;
}

export interface ClockState {
  time: number;
  playing: boolean;
  speed: number;
  loop: boolean;
  stepSec: number;
  fps: number;
}

export interface AppState {
  activeModule: ModuleId;
  fieldMode: FieldMode;
  standingMode: StandingMode;
  clock: ClockState;
  settings: AppSettings;
  wave1d: Lab1DState;
  field: LabFieldState;
  diffraction: DiffractionState;
  standing: StandingState;
  beats: BeatsState;
  lissajous: LissajousState;
  shm: ShmState;
  studio: StudioState;
  savedScenes: SavedScene[];
}

export interface UiState {
  leftOpen: boolean;
  inspectorOpen: boolean;
  settingsOpen: boolean;
}

export type AppStateWithUi = AppState & { ui: UiState };
