import type { SavedScene, StudioObject } from '../physics/types';

export const SAVED_SCENES_KEY = 'wavelab.savedScenes.v2';

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isStudioObject(value: unknown): value is StudioObject {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.type !== 'wave1d' && candidate.type !== 'point2d') return false;
  const numericKeys = ['amplitude', 'frequency', 'wavelength', 'speed', 'phase'];
  if (!numericKeys.every((key) => isFiniteNumber(candidate[key]))) return false;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') return false;
  if (typeof candidate.color !== 'string' || typeof candidate.enabled !== 'boolean') return false;
  if (candidate.type === 'wave1d') {
    return (
      isFiniteNumber(candidate.x0) &&
      (candidate.direction === 1 || candidate.direction === -1) &&
      typeof candidate.visible === 'boolean'
    );
  }
  return isFiniteNumber(candidate.x) && isFiniteNumber(candidate.y);
}

function isSavedScene(value: unknown): value is SavedScene {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const view = candidate.view1D as Record<string, unknown> | undefined;
  const display = candidate.display2D as Record<string, unknown> | undefined;
  const probe = candidate.probe as Record<string, unknown> | undefined;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.createdAt === 'string' &&
    Array.isArray(candidate.objects) &&
    candidate.objects.every(isStudioObject) &&
    (candidate.constraint === 'fixedSpeed' || candidate.constraint === 'fixedWavelength') &&
    (candidate.attenuation === 'none' ||
      candidate.attenuation === 'cylindrical' ||
      candidate.attenuation === 'custom') &&
    isFiniteNumber(candidate.customAttenuation) &&
    view !== undefined &&
    (view.individualMode === 'all' ||
      view.individualMode === 'selected' ||
      view.individualMode === 'none') &&
    typeof view.showSum === 'boolean' &&
    typeof view.showPositions === 'boolean' &&
    typeof view.showPhase === 'boolean' &&
    typeof view.showEnvelope === 'boolean' &&
    display !== undefined &&
    (display.view === 'diverging' ||
      display.view === 'grayscale' ||
      display.view === 'intensity' ||
      display.view === 'envelope') &&
    (display.grid === 'low' || display.grid === 'standard' || display.grid === 'high') &&
    typeof display.showContours === 'boolean' &&
    typeof display.showMarkers === 'boolean' &&
    typeof display.showProbe === 'boolean' &&
    (display.tool === 'select' || display.tool === 'add' || display.tool === 'probe') &&
    probe !== undefined &&
    isFiniteNumber(probe.x) &&
    isFiniteNumber(probe.y)
  );
}

export function loadSavedScenes(): SavedScene[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_SCENES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedScene).slice(0, 40);
  } catch {
    return [];
  }
}

export function persistSavedScenes(scenes: SavedScene[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SAVED_SCENES_KEY, JSON.stringify(scenes));
  } catch {
    // Storage may be full or blocked (private mode); saving simply remains in memory.
  }
}
