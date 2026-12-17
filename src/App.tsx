import { useEffect, useRef } from 'react';
import { MODULE_VIEWS } from './app/registry';
import { Footer } from './components/Footer';
import { Inspector } from './components/Inspector';
import { SettingsDialog } from './components/SettingsDialog';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MODULES } from './physics/config';
import { useLabStore } from './state/store';

export function App() {
  const activeModule = useLabStore((state) => state.activeModule);
  const fieldMode = useLabStore((state) => state.fieldMode);
  const standingMode = useLabStore((state) => state.standingMode);
  const studioTab = useLabStore((state) => state.studio.tab);
  const leftOpen = useLabStore((state) => state.ui.leftOpen);
  const inspectorOpen = useLabStore((state) => state.ui.inspectorOpen);
  const settingsOpen = useLabStore((state) => state.ui.settingsOpen);
  const setLeftOpen = useLabStore((state) => state.setLeftOpen);
  const setInspectorOpen = useLabStore((state) => state.setInspectorOpen);
  const CenterView = MODULE_VIEWS[activeModule].Center;
  const meta = MODULES.find((module) => module.id === activeModule) ?? MODULES[0];
  const workspaceRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = `WaveLab — ${meta.title}`;
  }, [meta.title]);

  useEffect(() => {
    workspaceRef.current?.scrollTo({ top: 0 });
  }, [activeModule, fieldMode, standingMode, studioTab]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useLabStore.getState();
      if (state.ui.settingsOpen) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element) {
        if (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) {
          return;
        }
        // Space activates the focused control (button/link) natively; do not
        // intercept it there. Arrow keys and Home have no native button action
        // in this app, so they remain global transport shortcuts.
        if (event.code === 'Space' && target.closest('button, a')) return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        state.togglePlaying();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        state.stepTime(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        state.stepTime(1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        state.resetTime();
      } else if (event.key === 'Escape') {
        if (state.ui.leftOpen || state.ui.inspectorOpen) {
          event.preventDefault();
          setLeftOpen(false);
          setInspectorOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setInspectorOpen, setLeftOpen]);

  const backdropOpen = leftOpen || inspectorOpen;

  return (
    <div className="app-shell">
      <TopBar />
      <div className="app-body">
        {backdropOpen ? (
          <button
            type="button"
            className="panel-backdrop"
            aria-label="关闭侧边面板"
            onClick={() => {
              setLeftOpen(false);
              setInspectorOpen(false);
            }}
          />
        ) : null}
        <Sidebar />
        <main ref={workspaceRef} className="workspace" aria-label={`${meta.title} 工作区`}>
          <CenterView />
        </main>
        <Inspector />
      </div>
      <Footer />
      {settingsOpen ? <SettingsDialog /> : null}
    </div>
  );
}
