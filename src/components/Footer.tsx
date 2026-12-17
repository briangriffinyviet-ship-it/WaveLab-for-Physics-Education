import { LOOP_SECONDS } from '../physics/config';
import { clockWindowStart, seekClockTime } from '../physics/clock';
import { useLabStore } from '../state/store';
import { fmt } from '../utils/format';
import { Segmented } from './controls';

function Timeline() {
  const time = useLabStore((state) => state.clock.time);
  const loop = useLabStore((state) => state.clock.loop);
  const seek = useLabStore((state) => state.seekTime);
  const windowStart = clockWindowStart(time, loop, LOOP_SECONDS);
  const local = loop ? time : time - windowStart;

  return (
    <div className="timeline">
      <div className="timeline-copy">
        <span className="eyebrow">TIME</span>
        <span>{loop ? `LOOP ${LOOP_SECONDS}s` : 'WINDOW'}</span>
      </div>
      <div className="timeline-control">
        <span className="timeline-end">{fmt(windowStart, 0)} s</span>
        <input
          type="range"
          className="timeline-range"
          aria-label="仿真时间轴"
          min={0}
          max={LOOP_SECONDS}
          step={0.01}
          value={Math.max(0, Math.min(LOOP_SECONDS, local))}
          onChange={(event) => {
            const value = Number(event.target.value);
            seek(loop ? seekClockTime(value, true, LOOP_SECONDS) : windowStart + value);
          }}
        />
        <span className="timeline-end">{fmt(windowStart + LOOP_SECONDS, 0)} s</span>
      </div>
    </div>
  );
}

function StepSelect() {
  const stepSec = useLabStore((state) => state.clock.stepSec);
  const setStepSec = useLabStore((state) => state.setStepSec);
  const steps = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5];
  return (
    <label className="footer-field" title="单步前进/后退的时间间隔">
      <span>步长</span>
      <select
        value={stepSec}
        aria-label="单步时间间隔"
        onChange={(event) => setStepSec(Number(event.target.value))}
      >
        {steps.map((step) => (
          <option key={step} value={step}>
            {step.toFixed(2)} s
          </option>
        ))}
      </select>
    </label>
  );
}

function PrecisionSelect() {
  const precision = useLabStore((state) => state.settings.precision);
  const setPrecision = useLabStore((state) => state.setPrecision);
  return (
    <div className="footer-field precision-field" title="全局数值精度：影响采样点数、二维波场网格默认精度与衍射积分点数（二维网格也可单独调整）">
      <span>精度</span>
      <Segmented
        small
        ariaLabel="全局数值精度"
        value={precision}
        onChange={setPrecision}
        options={[
          { value: 'low', label: '低' },
          { value: 'standard', label: '标准' },
          { value: 'high', label: '高' },
        ]}
      />
    </div>
  );
}

function StatusReadout() {
  const playing = useLabStore((state) => state.clock.playing);
  const fps = useLabStore((state) => state.clock.fps);
  const loop = useLabStore((state) => state.clock.loop);
  return (
    <div className="status-readout" aria-label="仿真状态">
      <span className={`status-dot ${playing ? 'is-running' : ''}`} />
      <span>{playing ? '运行中' : '已暂停'}</span>
      <span className="status-divider" aria-hidden="true" />
      <span className="status-fps">{fps} FPS</span>
      {loop ? <span className="status-loop">LOOP</span> : null}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="statusbar">
      <Timeline />
      <div className="status-controls">
        <StepSelect />
        <PrecisionSelect />
        <StatusReadout />
      </div>
    </footer>
  );
}
