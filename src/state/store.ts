import { create } from 'zustand';
import {
  AMPLITUDE_LIMITS,
  BEAT_FREQ_RANGE,
  FIELD_WORLD,
  LISSAJOUS_FREQ_RANGE,
  LOOP_SECONDS,
  MAX_BEAT_WAVES,
  MAX_SOURCES,
  MAX_STUDIO_OBJECTS,
  SHM_LIMITS,
  STANDING_LIMITS,
  WAVE_1D_X_EXTENT,
  WAVE_LIMITS_1D,
  WAVE_LIMITS_2D,
} from '../physics/config';
import { advanceClockTime, seekClockTime, stepClockTime } from '../physics/clock';
import { applyKinematicEdit, type KinematicEditField } from '../physics/kinematics';
import { clamp, wrapPhase } from '../physics/math';
import type {
  AngleUnit,
  AppStateWithUi,
  AttenuationMode,
  ConstraintMode,
  DiffractionState,
  Direction,
  FieldDisplay,
  Lab1DState,
  LabFieldState,
  LissajousState,
  ModuleId,
  Precision,
  SavedScene,
  BeatsState,
  ShmState,
  StandingMode,
  StandingState,
  StandingWave,
  StudioObject,
  StudioObject1D,
  StudioObject2D,
  StudioState,
  View1D,
  WaveSource1D,
  WaveSource2D,
} from '../physics/types';
import { createDefaultState } from './defaults';
import {
  chooseColor,
  createWave1D,
  createWave2D,
  makeId,
  nextName,
} from './factories';
import { loadSavedScenes, persistSavedScenes } from './storage';

export type EditableKinematicField = KinematicEditField | 'amplitude';

type Wave1DMetaPatch = Partial<
  Pick<WaveSource1D, 'name' | 'x0' | 'direction' | 'enabled' | 'visible'>
>;
type Wave2DMetaPatch = Partial<Pick<WaveSource2D, 'name' | 'x' | 'y' | 'enabled'>>;
type StudioMetaPatch = Partial<{
  name: string;
  x0: number;
  direction: Direction;
  enabled: boolean;
  visible: boolean;
  x: number;
  y: number;
}>;

export interface LabStore extends AppStateWithUi {
  // navigation and UI
  setActiveModule(module: ModuleId): void;
  setFieldMode(mode: 'interference' | 'diffraction'): void;
  setStandingMode(mode: StandingMode): void;
  setLeftOpen(open: boolean): void;
  setInspectorOpen(open: boolean): void;
  openSettings(): void;
  closeSettings(): void;

  // global clock and settings
  tick(rawDt: number): void;
  togglePlaying(): void;
  setPlaying(playing: boolean): void;
  resetTime(): void;
  stepTime(direction: 1 | -1): void;
  seekTime(time: number): void;
  setSpeed(speed: number): void;
  toggleLoop(): void;
  setStepSec(seconds: number): void;
  setPrecision(precision: Precision): void;
  setAngleUnit(unit: AngleUnit): void;
  updateFps(fps: number): void;
  beginExperiment(module: ModuleId): void;
  restoreDefaults(): void;

  // one-dimensional lab
  selectWave1D(id: string | null): void;
  addWave1D(): void;
  duplicateWave1D(id: string): void;
  removeWave1D(id: string): void;
  setWave1DConstraint(mode: ConstraintMode): void;
  editWave1D(id: string, field: EditableKinematicField, value: number): void;
  updateWave1DMeta(id: string, patch: Wave1DMetaPatch): void;
  setWave1DView(patch: Partial<View1D>): void;
  replaceWave1D(patch: Partial<Lab1DState>): void;

  // two-dimensional point-source lab
  selectFieldSource(id: string | null): void;
  addFieldSourceAt(x: number, y: number): void;
  duplicateFieldSource(id: string): void;
  removeFieldSource(id: string): void;
  setFieldConstraint(mode: ConstraintMode): void;
  editFieldSource(id: string, field: EditableKinematicField, value: number): void;
  updateFieldSourceMeta(id: string, patch: Wave2DMetaPatch): void;
  setFieldSolo(id: string | null): void;
  setAttenuation(mode: AttenuationMode): void;
  setCustomAttenuation(value: number): void;
  setProbe(x: number, y: number): void;
  setFieldDisplay(patch: Partial<FieldDisplay>): void;
  replaceField(patch: Partial<LabFieldState>): void;
  updateDiffraction(patch: Partial<DiffractionState>): void;

  // standing waves and beats
  selectStanding(which: 'a' | 'b'): void;
  editStanding(
    which: 'a' | 'b',
    field: 'amplitude' | 'frequency' | 'wavelength' | 'phase' | 'direction',
    value: number,
  ): void;
  setStandingView(
    patch: Partial<Pick<StandingState, 'showEnvelope' | 'showNodes' | 'showComponents'>>,
  ): void;
  makeStandingIdeal(): void;
  replaceStanding(patch: Partial<StandingState>): void;
  selectBeatWave(id: string): void;
  addBeatWave(): void;
  removeBeatWave(id: string): void;
  editBeatWave(id: string, field: 'amplitude' | 'frequency' | 'phase', value: number): void;
  setBeatsView(patch: Partial<Pick<BeatsState, 'showComponents' | 'showEnvelope'>>): void;
  setBeatsAutoWindow(auto: boolean): void;
  setBeatsWindow(seconds: number): void;
  loadBeatExample440(): void;
  replaceBeats(patch: Partial<import('../physics/types').BeatsState>): void;

  // Lissajous
  editLissajous(field: 'ax' | 'ay' | 'fx' | 'fy', value: number): void;
  setLissajousPhase(radians: number): void;
  setLissajousTrailVisible(show: boolean): void;
  clearLissajousTrail(): void;
  applyLissajousRatio(p: number, q: number): void;
  replaceLissajous(patch: Partial<LissajousState>): void;

  // simple harmonic motion
  editShm(field: 'amplitude' | 'frequency' | 'phase', value: number): void;
  alignShmPhase(targetRadians: number): void;
  replaceShm(patch: Partial<ShmState>): void;

  // free studio
  selectStudioObject(id: string | null): void;
  addStudio1D(): void;
  addStudio2DAt(x: number, y: number): void;
  addStudio2D(): void;
  duplicateStudioObject(id: string): void;
  removeStudioObject(id: string): void;
  editStudioKinematic(id: string, field: EditableKinematicField, value: number): void;
  updateStudioMeta(id: string, patch: StudioMetaPatch): void;
  setStudioConstraint(mode: ConstraintMode): void;
  setStudioAttenuation(mode: AttenuationMode): void;
  setStudioCustomAttenuation(value: number): void;
  setStudioView1D(patch: Partial<View1D>): void;
  setStudioDisplay(patch: Partial<FieldDisplay>): void;
  setStudioProbe(x: number, y: number): void;
  setStudioTab(tab: 'compose' | 'library'): void;
  setStudioSceneName(name: string): void;
  saveStudioScene(): void;
  loadStudioScene(id: string): void;
  deleteStudioScene(id: string): void;
  replaceStudio(patch: Partial<StudioState>): void;
}

function mergeSelected<T extends { id: string }>(sources: T[], selectedId: string | null): string | null {
  if (selectedId && sources.some((s) => s.id === selectedId)) return selectedId;
  return sources[0]?.id ?? null;
}

function clamp1DPosition(x: number): number {
  return clamp(x, -WAVE_1D_X_EXTENT + 0.05, WAVE_1D_X_EXTENT - 0.05);
}

function clamp2DPosition(x: number, y: number): { x: number; y: number } {
  return {
    x: clamp(x, FIELD_WORLD.xMin + 0.15, FIELD_WORLD.xMax - 0.15),
    y: clamp(y, FIELD_WORLD.yMin + 0.15, FIELD_WORLD.yMax - 0.15),
  };
}

function editWaveKinematics<T extends WaveSource1D | WaveSource2D>(
  wave: T,
  field: EditableKinematicField,
  value: number,
  mode: ConstraintMode,
  limits: typeof WAVE_LIMITS_1D,
  amplitudeMax: number,
): T {
  if (field === 'amplitude') {
    return { ...wave, amplitude: clamp(value, 0, amplitudeMax) };
  }
  return applyKinematicEdit(wave, field, value, mode, limits);
}

function replaceObject<T extends StudioObject>(objects: T[], id: string, updater: (obj: T) => T): T[] {
  return objects.map((obj) => (obj.id === id ? updater(obj as T) : obj));
}

function editStudioWaveKinematics(
  obj: StudioObject,
  field: EditableKinematicField,
  value: number,
  mode: ConstraintMode,
): StudioObject {
  if (obj.type === 'wave1d') {
    return editWaveKinematics(obj, field, value, mode, WAVE_LIMITS_1D, AMPLITUDE_LIMITS.oneD.max);
  }
  return editWaveKinematics(obj, field, value, mode, WAVE_LIMITS_2D, AMPLITUDE_LIMITS.twoD.max);
}

function createStudio1D(objects: StudioObject[]): StudioObject1D {
  const id = makeId('so');
  const oneD = objects.filter((o): o is StudioObject1D => o.type === 'wave1d');
  return {
    id,
    type: 'wave1d',
    name: nextName('行波', objects),
    color: chooseColor(objects),
    amplitude: 0.8,
    frequency: 0.5,
    wavelength: 2,
    speed: 1,
    phase: 0,
    x0: [-3, 3, 0, -6, 6][oneD.length % 5],
    direction: 1,
    enabled: true,
    visible: true,
  };
}

function createStudio2D(objects: StudioObject[], x?: number, y?: number): StudioObject2D {
  const twoD = objects.filter((o): o is StudioObject2D => o.type === 'point2d');
  const fallbackPositions = [
    { x: -1.6, y: 0.4 },
    { x: 1.4, y: -0.5 },
    { x: 0, y: 1.4 },
    { x: -2.6, y: -1.2 },
  ];
  const fallback = fallbackPositions[twoD.length % fallbackPositions.length];
  const pos =
    x !== undefined && y !== undefined
      ? clamp2DPosition(x, y)
      : fallback;
  return {
    id: makeId('so'),
    type: 'point2d',
    name: nextName('点源', objects),
    color: chooseColor(objects),
    amplitude: 0.9,
    frequency: 0.5,
    wavelength: 1,
    speed: 0.5,
    phase: 0,
    x: pos.x,
    y: pos.y,
    enabled: true,
  };
}

function sanitizeName(name: string): string {
  return name.slice(0, 36);
}

function cloneStudioObjects(objects: StudioObject[]): StudioObject[] {
  return objects.map((obj) => ({ ...obj }));
}

const initialSavedScenes = loadSavedScenes();

export const useLabStore = create<LabStore>()((set, get) => ({
  ...createDefaultState(initialSavedScenes),

  // ---------------------------------------------------------------------------
  // Navigation and overlay UI
  // ---------------------------------------------------------------------------
  setActiveModule: (module) =>
    set((state) => ({
      activeModule: module,
      ui: { ...state.ui, leftOpen: false, inspectorOpen: false },
    })),
  setFieldMode: (mode) =>
    set((state) => ({
      fieldMode: mode,
      field: { ...state.field, mode },
    })),
  setStandingMode: (mode) => set({ standingMode: mode }),
  setLeftOpen: (open) => set((state) => ({ ui: { ...state.ui, leftOpen: open } })),
  setInspectorOpen: (open) => set((state) => ({ ui: { ...state.ui, inspectorOpen: open } })),
  openSettings: () => set((state) => ({ ui: { ...state.ui, settingsOpen: true } })),
  closeSettings: () => set((state) => ({ ui: { ...state.ui, settingsOpen: false } })),

  // ---------------------------------------------------------------------------
  // Global simulation clock
  // ---------------------------------------------------------------------------
  tick: (rawDt) => {
    const state = get();
    if (!state.clock.playing) return;
    const simDt = Math.min(0.1, Math.max(0, rawDt)) * state.clock.speed;
    if (simDt <= 0) return;
    const advanced = advanceClockTime(state.clock.time, simDt, state.clock.loop, LOOP_SECONDS);
    set({
      clock: { ...state.clock, time: advanced.time },
      lissajous: advanced.wrapped
        ? { ...state.lissajous, trailResetAt: 0 }
        : state.lissajous,
    });
  },
  togglePlaying: () =>
    set((state) => ({ clock: { ...state.clock, playing: !state.clock.playing } })),
  setPlaying: (playing) => set((state) => ({ clock: { ...state.clock, playing } })),
  resetTime: () =>
    set((state) => ({
      clock: { ...state.clock, time: 0 },
      lissajous: { ...state.lissajous, trailResetAt: 0 },
      ui: { ...state.ui },
    })),
  stepTime: (direction) => {
    const state = get();
    const step = stepClockTime(
      state.clock.time,
      direction,
      state.clock.stepSec,
      state.clock.loop,
      LOOP_SECONDS,
    );
    let trailResetAt = state.lissajous.trailResetAt;
    if (step.wrapped) trailResetAt = 0;
    else if (direction < 0) trailResetAt = Math.min(trailResetAt, step.time);
    set({
      clock: { ...state.clock, playing: false, time: step.time },
      lissajous: { ...state.lissajous, trailResetAt },
    });
  },
  seekTime: (time) => {
    const state = get();
    const oldTime = state.clock.time;
    const local = state.clock.loop ? clamp(time, 0, LOOP_SECONDS) : undefined;
    const next = state.clock.loop
      ? seekClockTime(local ?? 0, true, LOOP_SECONDS)
      : Math.max(0, time);
    let trailResetAt = state.lissajous.trailResetAt;
    if (next < oldTime) trailResetAt = next;
    set({
      clock: { ...state.clock, time: next },
      lissajous: { ...state.lissajous, trailResetAt },
    });
  },
  setSpeed: (speed) =>
    set((state) => ({ clock: { ...state.clock, speed: clamp(speed, 0.05, 4) } })),
  toggleLoop: () => set((state) => ({ clock: { ...state.clock, loop: !state.clock.loop } })),
  setStepSec: (seconds) =>
    set((state) => ({ clock: { ...state.clock, stepSec: clamp(seconds, 0.01, 0.5) } })),
  setPrecision: (precision) => set((state) => ({ settings: { ...state.settings, precision } })),
  setAngleUnit: (angleUnit) => set((state) => ({ settings: { ...state.settings, angleUnit } })),
  updateFps: (fps) => {
    const rounded = Math.round(fps);
    if (rounded === get().clock.fps) return;
    set((state) => ({ clock: { ...state.clock, fps: rounded } }));
  },
  beginExperiment: (module) =>
    set((state) => ({
      activeModule: module,
      clock: { ...state.clock, time: 0, playing: true },
      lissajous: { ...state.lissajous, trailResetAt: 0 },
      ui: { ...state.ui, leftOpen: false, inspectorOpen: false },
    })),
  restoreDefaults: () => {
    const savedScenes = get().savedScenes;
    set({ ...createDefaultState(savedScenes), savedScenes });
  },

  // ---------------------------------------------------------------------------
  // Module 01 — one-dimensional superposition
  // ---------------------------------------------------------------------------
  selectWave1D: (id) => set((state) => ({ wave1d: { ...state.wave1d, selectedId: id } })),
  addWave1D: () => {
    const state = get();
    const sources = state.wave1d.sources;
    if (sources.length >= MAX_SOURCES) return;
    const created = createWave1D(sources, sources.length);
    set({
      wave1d: { ...state.wave1d, sources: [...sources, created], selectedId: created.id },
    });
  },
  duplicateWave1D: (id) => {
    const state = get();
    const sources = state.wave1d.sources;
    if (sources.length >= MAX_SOURCES) return;
    const source = sources.find((s) => s.id === id);
    if (!source) return;
    const copy: WaveSource1D = {
      ...source,
      id: makeId('w'),
      name: sanitizeName(`${source.name} 副本`),
      color: chooseColor(sources),
      x0: clamp1DPosition(source.x0 + 0.6),
    };
    const index = sources.findIndex((s) => s.id === id);
    const next = [...sources];
    next.splice(index + 1, 0, copy);
    set({ wave1d: { ...state.wave1d, sources: next, selectedId: copy.id } });
  },
  removeWave1D: (id) => {
    const state = get();
    const sources = state.wave1d.sources;
    const index = sources.findIndex((s) => s.id === id);
    if (index < 0) return;
    const next = sources.filter((s) => s.id !== id);
    const selectedId =
      state.wave1d.selectedId === id
        ? next[Math.min(index, next.length - 1)]?.id ?? null
        : state.wave1d.selectedId;
    set({ wave1d: { ...state.wave1d, sources: next, selectedId } });
  },
  setWave1DConstraint: (mode) =>
    set((state) => ({ wave1d: { ...state.wave1d, constraint: mode } })),
  editWave1D: (id, field, value) => {
    const state = get();
    const { constraint } = state.wave1d;
    set({
      wave1d: {
        ...state.wave1d,
        sources: state.wave1d.sources.map((source) =>
          source.id === id
            ? editWaveKinematics(
                source,
                field,
                value,
                constraint,
                WAVE_LIMITS_1D,
                AMPLITUDE_LIMITS.oneD.max,
              )
            : source,
        ),
      },
    });
  },
  updateWave1DMeta: (id, patch) => {
    set((state) => ({
      wave1d: {
        ...state.wave1d,
        sources: state.wave1d.sources.map((source) => {
          if (source.id !== id) return source;
          const next = { ...source };
          if (patch.name !== undefined) next.name = sanitizeName(patch.name);
          if (patch.x0 !== undefined) next.x0 = clamp1DPosition(patch.x0);
          if (patch.direction !== undefined) next.direction = patch.direction === -1 ? -1 : 1;
          if (patch.enabled !== undefined) next.enabled = Boolean(patch.enabled);
          if (patch.visible !== undefined) next.visible = Boolean(patch.visible);
          return next;
        }),
      },
    }));
  },
  setWave1DView: (patch) =>
    set((state) => ({ wave1d: { ...state.wave1d, view: { ...state.wave1d.view, ...patch } } })),
  replaceWave1D: (patch) =>
    set((state) => {
      const merged = { ...state.wave1d, ...patch };
      merged.selectedId = mergeSelected(merged.sources, merged.selectedId);
      return { wave1d: merged };
    }),

  // ---------------------------------------------------------------------------
  // Module 02 — 2D wave field
  // ---------------------------------------------------------------------------
  selectFieldSource: (id) => set((state) => ({ field: { ...state.field, selectedId: id } })),
  addFieldSourceAt: (x, y) => {
    const state = get();
    const sources = state.field.sources;
    if (sources.length >= MAX_SOURCES) return;
    const pos = clamp2DPosition(x, y);
    const created = createWave2D(sources, pos.x, pos.y);
    set({
      field: { ...state.field, sources: [...sources, created], selectedId: created.id, soloId: null },
    });
  },
  duplicateFieldSource: (id) => {
    const state = get();
    const sources = state.field.sources;
    if (sources.length >= MAX_SOURCES) return;
    const source = sources.find((s) => s.id === id);
    if (!source) return;
    const pos = clamp2DPosition(source.x + 0.5, source.y + 0.5);
    const copy: WaveSource2D = {
      ...source,
      id: makeId('p'),
      name: sanitizeName(`${source.name} 副本`),
      color: chooseColor(sources),
      x: pos.x,
      y: pos.y,
    };
    const index = sources.findIndex((s) => s.id === id);
    const next = [...sources];
    next.splice(index + 1, 0, copy);
    set({
      field: { ...state.field, sources: next, selectedId: copy.id, soloId: null },
    });
  },
  removeFieldSource: (id) => {
    const state = get();
    const sources = state.field.sources;
    const index = sources.findIndex((s) => s.id === id);
    if (index < 0) return;
    const next = sources.filter((s) => s.id !== id);
    const selectedId =
      state.field.selectedId === id
        ? next[Math.min(index, next.length - 1)]?.id ?? null
        : state.field.selectedId;
    const soloId = state.field.soloId === id ? null : state.field.soloId;
    set({ field: { ...state.field, sources: next, selectedId, soloId } });
  },
  setFieldConstraint: (mode) =>
    set((state) => ({ field: { ...state.field, constraint: mode } })),
  editFieldSource: (id, field, value) => {
    const state = get();
    set({
      field: {
        ...state.field,
        sources: state.field.sources.map((source) =>
          source.id === id
            ? editWaveKinematics(
                source,
                field,
                value,
                state.field.constraint,
                WAVE_LIMITS_2D,
                AMPLITUDE_LIMITS.twoD.max,
              )
            : source,
        ),
      },
    });
  },
  updateFieldSourceMeta: (id, patch) => {
    set((state) => ({
      field: {
        ...state.field,
        sources: state.field.sources.map((source) => {
          if (source.id !== id) return source;
          const next = { ...source };
          if (patch.name !== undefined) next.name = sanitizeName(patch.name);
          if (patch.x !== undefined || patch.y !== undefined) {
            const pos = clamp2DPosition(patch.x ?? source.x, patch.y ?? source.y);
            next.x = pos.x;
            next.y = pos.y;
          }
          if (patch.enabled !== undefined) next.enabled = Boolean(patch.enabled);
          return next;
        }),
      },
    }));
  },
  setFieldSolo: (id) => {
    const state = get();
    if (id === null) {
      set({ field: { ...state.field, soloId: null } });
      return;
    }
    if (!state.field.sources.some((s) => s.id === id)) return;
    set({ field: { ...state.field, soloId: id, selectedId: id } });
  },
  setAttenuation: (mode) => set((state) => ({ field: { ...state.field, attenuation: mode } })),
  setCustomAttenuation: (value) =>
    set((state) => ({ field: { ...state.field, customAttenuation: clamp(value, 0, 1.5) } })),
  setProbe: (x, y) => {
    const pos = clamp2DPosition(x, y);
    set((state) => ({ field: { ...state.field, probe: pos } }));
  },
  setFieldDisplay: (patch) =>
    set((state) => ({
      field: { ...state.field, display: { ...state.field.display, ...patch } },
    })),
  replaceField: (patch) =>
    set((state) => {
      const merged = { ...state.field, ...patch };
      merged.selectedId = mergeSelected(merged.sources, merged.selectedId);
      if (merged.soloId && !merged.sources.some((s) => s.id === merged.soloId)) merged.soloId = null;
      return { field: merged };
    }),
  updateDiffraction: (patch) =>
    set((state) => {
      const current = state.diffraction;
      const next: DiffractionState = { ...current, ...patch };
      next.slitCount = Math.round(clamp(next.slitCount, 3, 6));
      next.slitWidth = clamp(next.slitWidth, 0.3, 1.8);
      next.slitSpacing = clamp(next.slitSpacing, 0.4, 2.2);
      next.wavelength = clamp(next.wavelength, 0.25, 0.7);
      next.frequency = clamp(next.frequency, 0.2, 3);
      next.screenDistance = clamp(next.screenDistance, 2.5, 5.5);
      if (next.regime !== 'near' && next.regime !== 'far') next.regime = current.regime;
      if (next.kernel !== 'spherical' && next.kernel !== 'cylindrical') next.kernel = current.kernel;
      if (next.type !== 'single' && next.type !== 'double' && next.type !== 'multiple') {
        next.type = current.type;
      }
      if (next.type !== 'single' && next.slitSpacing < next.slitWidth + 0.05) {
        next.slitSpacing = Math.min(2.2, next.slitWidth + 0.05);
        if (next.slitSpacing <= next.slitWidth) next.slitWidth = next.slitSpacing - 0.05;
      }
      return { diffraction: next };
    }),

  // ---------------------------------------------------------------------------
  // Module 03 — standing waves and beats
  // ---------------------------------------------------------------------------
  selectStanding: (which) => set((state) => ({ standing: { ...state.standing, selected: which } })),
  editStanding: (which, field, value) => {
    set((state) => {
      const wave = state.standing[which] as StandingWave;
      const next: StandingWave = { ...wave };
      if (field === 'amplitude') next.amplitude = clamp(value, 0, AMPLITUDE_LIMITS.standing.max);
      else if (field === 'frequency') next.frequency = clamp(value, STANDING_LIMITS.fMin, STANDING_LIMITS.fMax);
      else if (field === 'wavelength') next.wavelength = clamp(value, STANDING_LIMITS.lambdaMin, STANDING_LIMITS.lambdaMax);
      else if (field === 'phase') next.phase = wrapPhase(value);
      else if (field === 'direction') next.direction = value === -1 ? -1 : 1;
      return { standing: { ...state.standing, [which]: next } };
    });
  },
  setStandingView: (patch) =>
    set((state) => ({ standing: { ...state.standing, ...patch } })),
  makeStandingIdeal: () =>
    set((state) => {
      const a = state.standing.a;
      return {
        standing: {
          ...state.standing,
          b: {
            ...state.standing.b,
            amplitude: a.amplitude,
            frequency: a.frequency,
            wavelength: a.wavelength,
            direction: a.direction === 1 ? -1 : 1,
          },
        },
      };
    }),
  replaceStanding: (patch) =>
    set((state) => ({ standing: { ...state.standing, ...patch } })),
  selectBeatWave: (id) => set((state) => ({ beats: { ...state.beats, selectedId: id } })),
  addBeatWave: () => {
    const state = get();
    const waves = state.beats.waves;
    if (waves.length >= MAX_BEAT_WAVES) return;
    const last = waves[waves.length - 1];
    let frequency = last.frequency + 0.35;
    if (frequency > BEAT_FREQ_RANGE.max) frequency = last.frequency - 0.35;
    frequency = clamp(frequency, BEAT_FREQ_RANGE.min, BEAT_FREQ_RANGE.max);
    const wave = {
      id: makeId('beat'),
      color: chooseColor(waves.map((w) => ({ color: w.color }))),
      amplitude: 1,
      frequency,
      phase: 0,
    };
    set({ beats: { ...state.beats, waves: [...waves, wave], selectedId: wave.id } });
  },
  removeBeatWave: (id) => {
    const state = get();
    if (state.beats.waves.length <= 2) return;
    const index = state.beats.waves.findIndex((w) => w.id === id);
    if (index < 0) return;
    const next = state.beats.waves.filter((w) => w.id !== id);
    const selectedId =
      state.beats.selectedId === id
        ? next[Math.min(index, next.length - 1)]?.id ?? next[0].id
        : state.beats.selectedId;
    set({ beats: { ...state.beats, waves: next, selectedId } });
  },
  editBeatWave: (id, field, value) => {
    set((state) => ({
      beats: {
        ...state.beats,
        waves: state.beats.waves.map((wave) => {
          if (wave.id !== id) return wave;
          const next = { ...wave };
          if (field === 'amplitude') next.amplitude = clamp(value, 0, AMPLITUDE_LIMITS.beats.max);
          else if (field === 'frequency') {
            next.frequency = clamp(value, BEAT_FREQ_RANGE.min, BEAT_FREQ_RANGE.max);
          } else if (field === 'phase') next.phase = wrapPhase(value);
          return next;
        }),
      },
    }));
  },
  setBeatsView: (patch) =>
    set((state) => ({ beats: { ...state.beats, ...patch } })),
  setBeatsAutoWindow: (auto) => set((state) => ({ beats: { ...state.beats, autoWindow: auto } })),
  setBeatsWindow: (seconds) =>
    set((state) => ({ beats: { ...state.beats, windowSec: clamp(seconds, 0.01, 12) } })),
  loadBeatExample440: () =>
    set((state) => {
      const firstId = makeId('beat');
      const secondId = makeId('beat');
      return {
        beats: {
          ...state.beats,
          waves: [
            { id: firstId, color: state.beats.waves[0]?.color ?? '#7fb3c6', amplitude: 1, frequency: 440, phase: 0 },
            { id: secondId, color: state.beats.waves[1]?.color ?? '#d1a56d', amplitude: 1, frequency: 442, phase: 0 },
          ],
          selectedId: firstId,
          autoWindow: true,
          windowSec: 2,
          showComponents: true,
          showEnvelope: true,
        },
      };
    }),
  replaceBeats: (patch) =>
    set((state) => {
      const merged = { ...state.beats, ...patch };
      merged.selectedId =
        mergeSelected(merged.waves, merged.selectedId) ?? merged.waves[0]?.id ?? '';
      return { beats: merged };
    }),

  // ---------------------------------------------------------------------------
  // Module 04 — Lissajous figures
  // ---------------------------------------------------------------------------
  editLissajous: (field, value) =>
    set((state) => {
      const next = { ...state.lissajous };
      if (field === 'ax') next.ax = clamp(value, 0, AMPLITUDE_LIMITS.lissajous.max);
      else if (field === 'ay') next.ay = clamp(value, 0, AMPLITUDE_LIMITS.lissajous.max);
      else if (field === 'fx') next.fx = clamp(value, LISSAJOUS_FREQ_RANGE.min, LISSAJOUS_FREQ_RANGE.max);
      else if (field === 'fy') next.fy = clamp(value, LISSAJOUS_FREQ_RANGE.min, LISSAJOUS_FREQ_RANGE.max);
      return { lissajous: next };
    }),
  setLissajousPhase: (radians) =>
    set((state) => ({ lissajous: { ...state.lissajous, deltaPhase: wrapPhase(radians) } })),
  setLissajousTrailVisible: (show) =>
    set((state) => ({ lissajous: { ...state.lissajous, showTrail: show } })),
  clearLissajousTrail: () =>
    set((state) => ({
      lissajous: { ...state.lissajous, trailResetAt: state.clock.time },
    })),
  applyLissajousRatio: (p, q) => {
    const state = get();
    if (!Number.isFinite(p) || !Number.isFinite(q) || p <= 0 || q <= 0) return;
    const ratio = q / p;
    const fMin = LISSAJOUS_FREQ_RANGE.min;
    const fMax = LISSAJOUS_FREQ_RANGE.max;
    const lower = Math.max(fMin, fMin / ratio);
    const upper = Math.min(fMax, fMax / ratio);
    if (lower > upper) return;
    const fx = clamp(state.lissajous.fx, lower, upper);
    set({
      lissajous: {
        ...state.lissajous,
        fx,
        fy: clamp(fx * ratio, fMin, fMax),
        customP: p,
        customQ: q,
      },
    });
  },
  replaceLissajous: (patch) =>
    set((state) => ({ lissajous: { ...state.lissajous, ...patch } })),

  // ---------------------------------------------------------------------------
  // Module 05 — simple harmonic motion
  // ---------------------------------------------------------------------------
  editShm: (field, value) =>
    set((state) => {
      const next = { ...state.shm };
      if (field === 'amplitude') next.amplitude = clamp(value, 0, SHM_LIMITS.amplitudeMax);
      else if (field === 'frequency') next.frequency = clamp(value, SHM_LIMITS.fMin, SHM_LIMITS.fMax);
      else if (field === 'phase') next.phase = wrapPhase(value);
      return { shm: next };
    }),
  alignShmPhase: (targetRadians) =>
    set((state) => ({
      shm: {
        ...state.shm,
        phase: wrapPhase(targetRadians - 2 * Math.PI * state.shm.frequency * state.clock.time),
      },
    })),
  replaceShm: (patch) => set((state) => ({ shm: { ...state.shm, ...patch } })),

  // ---------------------------------------------------------------------------
  // Module 06 — free studio
  // ---------------------------------------------------------------------------
  selectStudioObject: (id) => set((state) => ({ studio: { ...state.studio, selectedId: id } })),
  addStudio1D: () => {
    const state = get();
    if (state.studio.objects.length >= MAX_STUDIO_OBJECTS) return;
    const created = createStudio1D(state.studio.objects);
    set({
      studio: {
        ...state.studio,
        objects: [...state.studio.objects, created],
        selectedId: created.id,
      },
    });
  },
  addStudio2DAt: (x, y) => {
    const state = get();
    if (state.studio.objects.length >= MAX_STUDIO_OBJECTS) return;
    const created = createStudio2D(state.studio.objects, x, y);
    set({
      studio: {
        ...state.studio,
        objects: [...state.studio.objects, created],
        selectedId: created.id,
      },
    });
  },
  addStudio2D: () => {
    const state = get();
    if (state.studio.objects.length >= MAX_STUDIO_OBJECTS) return;
    const created = createStudio2D(state.studio.objects);
    set({
      studio: {
        ...state.studio,
        objects: [...state.studio.objects, created],
        selectedId: created.id,
      },
    });
  },
  duplicateStudioObject: (id) => {
    const state = get();
    const objects = state.studio.objects;
    if (objects.length >= MAX_STUDIO_OBJECTS) return;
    const obj = objects.find((o) => o.id === id);
    if (!obj) return;
    const newId = makeId('so');
    const base = {
      ...obj,
      id: newId,
      name: sanitizeName(`${obj.name} 副本`),
      color: chooseColor(objects),
    } as StudioObject;
    if (base.type === 'wave1d') {
      base.x0 = clamp1DPosition(base.x0 + 0.6);
    } else {
      const pos = clamp2DPosition(base.x + 0.4, base.y + 0.4);
      base.x = pos.x;
      base.y = pos.y;
    }
    const index = objects.findIndex((o) => o.id === id);
    const next = [...objects];
    next.splice(index + 1, 0, base);
    set({ studio: { ...state.studio, objects: next, selectedId: newId } });
  },
  removeStudioObject: (id) => {
    const state = get();
    const objects = state.studio.objects;
    const index = objects.findIndex((o) => o.id === id);
    if (index < 0) return;
    const next = objects.filter((o) => o.id !== id);
    const selectedId =
      state.studio.selectedId === id
        ? next[Math.min(index, next.length - 1)]?.id ?? null
        : state.studio.selectedId;
    set({ studio: { ...state.studio, objects: next, selectedId } });
  },
  editStudioKinematic: (id, field, value) => {
    set((state) => ({
      studio: {
        ...state.studio,
        objects: replaceObject(state.studio.objects, id, (obj) =>
          editStudioWaveKinematics(obj, field, value, state.studio.constraint),
        ),
      },
    }));
  },
  updateStudioMeta: (id, patch) => {
    set((state) => ({
      studio: {
        ...state.studio,
        objects: state.studio.objects.map((obj) => {
          if (obj.id !== id) return obj;
          if (obj.type === 'wave1d') {
            const next = { ...obj };
            if (patch.name !== undefined) next.name = sanitizeName(patch.name);
            if (patch.x0 !== undefined) next.x0 = clamp1DPosition(patch.x0);
            if (patch.direction !== undefined) next.direction = patch.direction === -1 ? -1 : 1;
            if (patch.enabled !== undefined) next.enabled = Boolean(patch.enabled);
            if (patch.visible !== undefined) next.visible = Boolean(patch.visible);
            return next;
          }
          const next = { ...obj };
          if (patch.name !== undefined) next.name = sanitizeName(patch.name);
          if (patch.enabled !== undefined) next.enabled = Boolean(patch.enabled);
          if (patch.x !== undefined || patch.y !== undefined) {
            const pos = clamp2DPosition(patch.x ?? obj.x, patch.y ?? obj.y);
            next.x = pos.x;
            next.y = pos.y;
          }
          return next;
        }),
      },
    }));
  },
  setStudioConstraint: (mode) =>
    set((state) => ({ studio: { ...state.studio, constraint: mode } })),
  setStudioAttenuation: (mode) =>
    set((state) => ({ studio: { ...state.studio, attenuation: mode } })),
  setStudioCustomAttenuation: (value) =>
    set((state) => ({ studio: { ...state.studio, customAttenuation: clamp(value, 0, 1.5) } })),
  setStudioView1D: (patch) =>
    set((state) => ({ studio: { ...state.studio, view1D: { ...state.studio.view1D, ...patch } } })),
  setStudioDisplay: (patch) =>
    set((state) => ({ studio: { ...state.studio, display2D: { ...state.studio.display2D, ...patch } } })),
  setStudioProbe: (x, y) => {
    const pos = clamp2DPosition(x, y);
    set((state) => ({ studio: { ...state.studio, probe: pos } }));
  },
  setStudioTab: (tab) => set((state) => ({ studio: { ...state.studio, tab } })),
  setStudioSceneName: (name) =>
    set((state) => ({ studio: { ...state.studio, sceneName: sanitizeName(name) } })),
  saveStudioScene: () => {
    const state = get();
    const name = state.studio.sceneName.trim() || `场景 ${state.savedScenes.length + 1}`;
    const existing = state.savedScenes.find((scene) => scene.name === name);
    const scene: SavedScene = {
      id: existing?.id ?? makeId('scene'),
      name,
      createdAt: new Date().toISOString(),
      objects: cloneStudioObjects(state.studio.objects),
      constraint: state.studio.constraint,
      attenuation: state.studio.attenuation,
      customAttenuation: state.studio.customAttenuation,
      view1D: { ...state.studio.view1D },
      display2D: { ...state.studio.display2D, tool: 'select' },
      probe: { ...state.studio.probe },
    };
    const savedScenes = [
      scene,
      ...state.savedScenes.filter((item) => item.id !== scene.id),
    ].slice(0, 40);
    persistSavedScenes(savedScenes);
    set({ savedScenes, studio: { ...state.studio, sceneName: name } });
  },
  loadStudioScene: (id) => {
    const state = get();
    const scene = state.savedScenes.find((item) => item.id === id);
    if (!scene) return;
    const objects = cloneStudioObjects(scene.objects);
    set({
      studio: {
        ...state.studio,
        objects,
        selectedId: objects[0]?.id ?? null,
        constraint: scene.constraint,
        attenuation: scene.attenuation,
        customAttenuation: scene.customAttenuation,
        sceneName: scene.name,
        tab: 'compose',
        view1D: { ...scene.view1D },
        display2D: { ...scene.display2D, tool: 'select' },
        probe: { ...scene.probe },
      },
      clock: { ...state.clock, time: 0, playing: true },
      lissajous: { ...state.lissajous, trailResetAt: 0 },
      ui: { ...state.ui, leftOpen: false, inspectorOpen: false },
    });
  },
  deleteStudioScene: (id) => {
    const state = get();
    const savedScenes = state.savedScenes.filter((scene) => scene.id !== id);
    if (savedScenes.length === state.savedScenes.length) return;
    persistSavedScenes(savedScenes);
    set({ savedScenes });
  },
  replaceStudio: (patch) =>
    set((state) => {
      const merged = { ...state.studio, ...patch };
      merged.selectedId = mergeSelected(merged.objects, merged.selectedId);
      return { studio: merged };
    }),
}));

/** Convenience selector used by canvas overlays. */
export function currentSelectedStudioObject(state: LabStore): StudioObject | null {
  const id = state.studio.selectedId;
  return state.studio.objects.find((obj) => obj.id === id) ?? null;
}

/** Check whether a source list can accept another object. */
export function canAddSource(current: number): boolean {
  return current < MAX_SOURCES;
}
