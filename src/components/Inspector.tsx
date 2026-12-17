import { useEffect, useRef } from 'react';
import { MODULE_VIEWS } from '../app/registry';
import { useLabStore } from '../state/store';
import { Icon } from './Icon';

export function Inspector() {
  const activeModule = useLabStore((state) => state.activeModule);
  const fieldMode = useLabStore((state) => state.fieldMode);
  const standingMode = useLabStore((state) => state.standingMode);
  const studioTab = useLabStore((state) => state.studio.tab);
  const inspectorOpen = useLabStore((state) => state.ui.inspectorOpen);
  const setInspectorOpen = useLabStore((state) => state.setInspectorOpen);
  const InspectorView = MODULE_VIEWS[activeModule].Inspector;
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [activeModule, fieldMode, standingMode, studioTab]);

  return (
    <aside
      ref={panelRef}
      className={`side-right ${inspectorOpen ? 'is-open' : ''}`}
      aria-label="参数面板"
    >
      <button
        type="button"
        className="panel-close"
        aria-label="关闭参数面板"
        onClick={() => setInspectorOpen(false)}
      >
        <Icon name="close" size={15} />
      </button>
      <InspectorView />
    </aside>
  );
}
