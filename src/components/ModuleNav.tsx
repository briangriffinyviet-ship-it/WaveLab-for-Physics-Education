import { MODULES } from '../physics/config';
import { useLabStore } from '../state/store';

export function ModuleNav() {
  const active = useLabStore((state) => state.activeModule);
  const setActiveModule = useLabStore((state) => state.setActiveModule);

  return (
    <nav className="module-nav" aria-label="实验模块">
      <div className="nav-head">
        <span className="eyebrow">EXPERIMENTS</span>
        <h2>实验模块</h2>
      </div>
      <div className="module-list">
        {MODULES.map((module) => (
          <button
            key={module.id}
            type="button"
            className={`module-item ${module.id === active ? 'is-active' : ''}`}
            aria-current={module.id === active ? 'page' : undefined}
            onClick={() => setActiveModule(module.id)}
            title={module.description}
          >
            <span className="module-index">{module.index}</span>
            <span className="module-copy">
              <strong>{module.shortTitle}</strong>
              <small>{module.english}</small>
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
