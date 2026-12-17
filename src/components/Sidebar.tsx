import { MODULE_VIEWS } from '../app/registry';
import { useLabStore } from '../state/store';
import { Icon } from './Icon';
import { ModuleNav } from './ModuleNav';

export function Sidebar() {
  const activeModule = useLabStore((state) => state.activeModule);
  const fieldMode = useLabStore((state) => state.fieldMode);
  const standingMode = useLabStore((state) => state.standingMode);
  const studioTab = useLabStore((state) => state.studio.tab);
  const leftOpen = useLabStore((state) => state.ui.leftOpen);
  const setLeftOpen = useLabStore((state) => state.setLeftOpen);
  const SidebarView = MODULE_VIEWS[activeModule].Sidebar;

  return (
    <aside className={`side-left ${leftOpen ? 'is-open' : ''}`} aria-label="实验导航与对象">
      <button
        type="button"
        className="panel-close"
        aria-label="关闭模块与对象面板"
        onClick={() => setLeftOpen(false)}
      >
        <Icon name="close" size={15} />
      </button>
      <ModuleNav />
      <SidebarView key={`${activeModule}:${fieldMode}:${standingMode}:${studioTab}`} />
    </aside>
  );
}
