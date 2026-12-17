import type { ComponentType } from 'react';
import { FieldInspector, FieldModule, FieldSidebar } from '../modules/FieldModule';
import { LissajousInspector, LissajousModule, LissajousSidebar } from '../modules/LissajousModule';
import { OneDInspector, OneDModule, OneDSidebar } from '../modules/OneDModule';
import { ShmInspector, ShmModule, ShmSidebar } from '../modules/ShmModule';
import { StandingInspector, StandingModule, StandingSidebar } from '../modules/StandingModule';
import { StudioInspector, StudioModule, StudioSidebar } from '../modules/StudioModule';
import type { ModuleId } from '../physics/types';

export interface ModuleViews {
  Center: ComponentType;
  Sidebar: ComponentType;
  Inspector: ComponentType;
}

export const MODULE_VIEWS: Record<ModuleId, ModuleViews> = {
  superposition: { Center: OneDModule, Sidebar: OneDSidebar, Inspector: OneDInspector },
  field: { Center: FieldModule, Sidebar: FieldSidebar, Inspector: FieldInspector },
  standing: { Center: StandingModule, Sidebar: StandingSidebar, Inspector: StandingInspector },
  lissajous: { Center: LissajousModule, Sidebar: LissajousSidebar, Inspector: LissajousInspector },
  shm: { Center: ShmModule, Sidebar: ShmSidebar, Inspector: ShmInspector },
  studio: { Center: StudioModule, Sidebar: StudioSidebar, Inspector: StudioInspector },
};
