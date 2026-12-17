import { MODULES } from '../physics/config';
import { useLabStore } from '../state/store';
import { fmt } from '../utils/format';
import { NumericField } from './controls';
import { Icon } from './Icon';

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 34 26" aria-hidden="true">
      <path
        d="M1 13 C5 2, 8 2, 12 13 S 19 24, 23 13 S 29 4, 33 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M1 19h32" stroke="currentColor" strokeWidth="1" opacity="0.32" />
    </svg>
  );
}

function TimeDisplay() {
  const time = useLabStore((state) => state.clock.time);
  return (
    <div className="time-display" aria-label="当前仿真时间">
      <span>t</span>
      <strong>{fmt(time, 2)}</strong>
      <span className="time-unit">s</span>
    </div>
  );
}

export function TopBar() {
  const activeModule = useLabStore((state) => state.activeModule);
  const playing = useLabStore((state) => state.clock.playing);
  const loop = useLabStore((state) => state.clock.loop);
  const speed = useLabStore((state) => state.clock.speed);
  const stepSec = useLabStore((state) => state.clock.stepSec);
  const leftOpen = useLabStore((state) => state.ui.leftOpen);
  const inspectorOpen = useLabStore((state) => state.ui.inspectorOpen);
  const togglePlaying = useLabStore((state) => state.togglePlaying);
  const stepTime = useLabStore((state) => state.stepTime);
  const resetTime = useLabStore((state) => state.resetTime);
  const toggleLoop = useLabStore((state) => state.toggleLoop);
  const setSpeed = useLabStore((state) => state.setSpeed);
  const setLeftOpen = useLabStore((state) => state.setLeftOpen);
  const setInspectorOpen = useLabStore((state) => state.setInspectorOpen);
  const openSettings = useLabStore((state) => state.openSettings);
  const meta = MODULES.find((module) => module.id === activeModule) ?? MODULES[0];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand-block">
          <BrandMark />
          <div className="brand-copy">
            <span className="brand-name">WaveLab</span>
            <span className="brand-sub">WAVE &amp; OSCILLATION LAB</span>
          </div>
        </div>
        <div className="topbar-context topbar-context-full">
          <span className="eyebrow">MODULE {meta.index}</span>
          <h1>{meta.title}</h1>
        </div>
        <div className="topbar-context topbar-context-short" aria-label={`当前模块：${meta.title}`}>
          <span className="eyebrow">MODULE {meta.index}</span>
          <h1>{meta.shortTitle}</h1>
        </div>
      </div>

      <div className="topbar-right">
        <div className="transport" role="group" aria-label="全局播放控制">
          <button
            type="button"
            className="transport-btn mobile-panel-btn mobile-modules-btn"
            aria-label={leftOpen ? '关闭实验模块面板' : '打开实验模块面板'}
            title="实验模块"
            onClick={() => setLeftOpen(!leftOpen)}
          >
            <Icon name="menu" size={17} />
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="单步后退"
            title={`单步后退 ${stepSec} s（自动暂停）`}
            onClick={() => stepTime(-1)}
          >
            <Icon name="stepBack" size={16} />
          </button>
          <button
            type="button"
            className={`transport-btn transport-play ${playing ? 'is-playing' : ''}`}
            aria-label={playing ? '暂停仿真' : '播放仿真'}
            title={playing ? '暂停（空格）' : '播放（空格）'}
            onClick={togglePlaying}
          >
            <Icon name={playing ? 'pause' : 'play'} size={16} />
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="单步前进"
            title={`单步前进 ${stepSec} s（自动暂停）`}
            onClick={() => stepTime(1)}
          >
            <Icon name="stepForward" size={16} />
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="重置时间"
            title="重置仿真时间到 0 s（Home）"
            onClick={resetTime}
          >
            <Icon name="reset" size={16} />
          </button>
          <span className="transport-divider" aria-hidden="true" />
          <TimeDisplay />
          <label className="topbar-speed" title="时间倍率（仿真时间 / 真实时间）">
            <span>倍率</span>
            <NumericField
              label="时间倍率"
              value={speed}
              min={0.05}
              max={4}
              digits={2}
              unit="×"
              ariaLabel="时间倍率"
              onChange={setSpeed}
            />
          </label>
          <button
            type="button"
            className={`transport-btn loop-btn ${loop ? 'is-active' : ''}`}
            aria-label={loop ? '关闭循环播放' : '开启循环播放'}
            title={loop ? '循环播放：开（20 s）' : '循环播放：关（20 s）'}
            aria-pressed={loop}
            onClick={toggleLoop}
          >
            <Icon name="loop" size={16} />
          </button>
        </div>

        <button
          type="button"
          className="transport-btn mobile-panel-btn mobile-inspector-btn"
          aria-label={inspectorOpen ? '关闭参数面板' : '打开参数面板'}
          title="参数面板"
          onClick={() => setInspectorOpen(!inspectorOpen)}
        >
          <Icon name="sliders" size={17} />
        </button>
        <button
          type="button"
          className="transport-btn settings-btn"
          aria-label="打开设置"
          title="设置与精度"
          onClick={openSettings}
        >
          <Icon name="settings" size={17} />
        </button>
      </div>
    </header>
  );
}
