import { ShmScopeCanvas } from '../canvases/ShmScopeCanvas';
import { ShmStageCanvas } from '../canvases/ShmStageCanvas';
import {
  Hint,
  ParamControl,
  PhaseControl,
  ReadoutStrip,
  Section,
} from '../components/controls';
import { Tex } from '../components/Tex';
import { SHM_LIMITS } from '../physics/config';
import { radToDeg, wrapPhase } from '../physics/math';
import {
  describeShmState,
  nearestSpecialPhase,
  SHM_SPECIAL_PHASES,
  shmAt,
} from '../physics/shm';
import { useLabStore } from '../state/store';
import { angleValue, fmt, fmtSigned } from '../utils/format';

const ALIGN_PHASES = [
  { rad: 0, deg: '0°', sym: '0' },
  { rad: Math.PI / 2, deg: '90°', sym: 'π/2' },
  { rad: Math.PI, deg: '180°', sym: 'π' },
  { rad: (3 * Math.PI) / 2, deg: '270°', sym: '3π/2' },
];

function alignLabel(rad: number, angleUnit: 'deg' | 'rad'): string {
  if (angleUnit === 'deg') return `${Math.round(radToDeg(rad))}°`;
  if (Math.abs(rad - Math.PI / 2) < 1e-9) return 'π/2';
  if (Math.abs(rad - Math.PI) < 1e-9) return 'π';
  if (Math.abs(rad - (3 * Math.PI) / 2) < 1e-9) return '3π/2';
  return '0';
}

function ShmReadout() {
  const shm = useLabStore((state) => state.shm);
  const time = useLabStore((state) => state.clock.time);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const sample = shmAt(shm.amplitude, shm.frequency, shm.phase, time);
  const state = describeShmState(shm.amplitude, sample);

  return (
    <ReadoutStrip
      footer={<span>{state.label} — {state.detail}。速度超前位移 π/2，加速度与位移反相。</span>}
      items={[
        { label: 'x', value: `${fmtSigned(sample.x)} m` },
        { label: 'v', value: `${fmtSigned(sample.v)} m/s`, tone: sample.v < 0 ? 'accent' : undefined },
        { label: 'a', value: `${fmtSigned(sample.a)} m/s²`, tone: sample.a > 0 ? 'warm' : 'accent' },
        {
          label: '当前相位 θ',
          value: `${fmt(angleValue(wrapPhase(sample.theta), angleUnit), 1)}${angleUnit === 'deg' ? '°' : ' rad'}`,
        },
        { label: 'v_max', value: `${fmt(sample.maxVelocity, 3)} m/s` },
        { label: 'a_max', value: `${fmt(sample.maxAcceleration, 3)} m/s²` },
        { label: '状态', value: state.label },
      ]}
    />
  );
}

function NearestPhaseReadout() {
  const shm = useLabStore((state) => state.shm);
  const time = useLabStore((state) => state.clock.time);
  const sample = shmAt(shm.amplitude, shm.frequency, shm.phase, time);
  return (
    <div className="mini-info">
      <span>最接近的参考行</span>
      <strong>{nearestSpecialPhase(sample.theta).label}</strong>
    </div>
  );
}

export function ShmModule() {
  return (
    <div className="module-shell">
      <div className="shm-layout">
        <div className="shm-pane shm-stage-pane">
          <ShmStageCanvas />
        </div>
        <div className="shm-pane shm-scope-pane">
          <ShmScopeCanvas />
        </div>
      </div>
      <ShmReadout />
    </div>
  );
}

export function ShmSidebar() {
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const align = useLabStore((state) => state.alignShmPhase);

  return (
    <div className="context-panel">
      <div className="context-head">
        <div>
          <span className="eyebrow">PHASE ALIGNMENT</span>
          <h2>当前相位对齐</h2>
        </div>
        <span className="context-count">ωt + φ</span>
      </div>
      <div className="align-grid">
        {ALIGN_PHASES.map((item) => (
          <button
            key={item.sym}
            type="button"
            className="align-button"
            onClick={() => align(item.rad)}
            title={`调整初相位，使当前相位 θ 对齐到 ${item.deg}`}
            aria-label={`将当前相位对齐到 ${item.deg}`}
          >
            <span>{alignLabel(item.rad, angleUnit)}</span>
            <small>{item.sym}</small>
          </button>
        ))}
      </div>
      <Hint>
        对齐后，{angleUnit === 'deg' ? '0°' : '0'} 对应正最大位移；{angleUnit === 'deg' ? '90°' : 'π/2'} 对应经过平衡位置且速度为负最大；
        {angleUnit === 'deg' ? '180°' : 'π'} 对应负最大位移；{angleUnit === 'deg' ? '270°' : '3π/2'} 对应经过平衡位置且速度为正最大。
      </Hint>
      <div className="theory-note">
        <span className="eyebrow">REFERENCE</span>
        <p>
          相位圆中的矢量以角速度 ω 逆时针旋转。质量块位置是矢量在 x 轴上的投影，因此速度为负正弦，加速度为 −ω²x。
        </p>
      </div>
      <NearestPhaseReadout />
    </div>
  );
}

export function ShmInspector() {
  const shm = useLabStore((state) => state.shm);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const edit = useLabStore((state) => state.editShm);
  const align = useLabStore((state) => state.alignShmPhase);
  const omega = 2 * Math.PI * shm.frequency;
  const vMax = shm.amplitude * omega;
  const aMax = shm.amplitude * omega * omega;
  const period = shm.frequency > 0 ? 1 / shm.frequency : Infinity;
  const phase = wrapPhase(shm.phase);
  const phaseTex =
    angleUnit === 'deg'
      ? `${fmt(radToDeg(phase), 1)}^{\\circ}`
      : `${fmt(phase, 2)}\\,\\text{rad}`;

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>简谐振动参数</h1>
      </div>

      <Section eyebrow="OSCILLATOR" title="振动参数" className="section-first">
        <ParamControl
          label="振幅 A"
          value={shm.amplitude}
          min={0}
          max={SHM_LIMITS.amplitudeMax}
          step={0.05}
          digits={2}
          unit="m"
          onChange={(value) => edit('amplitude', value)}
        />
        <ParamControl
          label="频率 f"
          value={shm.frequency}
          min={SHM_LIMITS.fMin}
          max={SHM_LIMITS.fMax}
          slider="log"
          digits={3}
          unit="Hz"
          onChange={(value) => edit('frequency', value)}
          hint="ω = 2πf；T = 1/f"
        />
        <PhaseControl
          label="初相位 φ"
          value={shm.phase}
          onChange={(value) => edit('phase', value)}
        />
        <div className="derived-grid">
          <div>
            <span>ω = 2πf</span>
            <strong>{fmt(omega, 3)} rad/s</strong>
          </div>
          <div>
            <span>T = 1/f</span>
            <strong>{fmt(period, 3)} s</strong>
          </div>
          <div>
            <span>v_max = Aω</span>
            <strong>{fmt(vMax, 3)} m/s</strong>
          </div>
          <div>
            <span>a_max = Aω²</span>
            <strong>{fmt(aMax, 3)} m/s²</strong>
          </div>
        </div>
        <Hint>
          最大位移为 +A 与 −A，平衡位置为 x = 0；最大速度出现在 x = 0，最大加速度出现在 x = ±A。切换频率或振幅会立刻改变 v_max 与 a_max。
        </Hint>
      </Section>

      <Section eyebrow="PHASE TABLE" title="相位与运动状态">
        <div className="phase-table" role="table" aria-label="相位与运动状态对照表">
          <div className="phase-row phase-head" role="row">
            <span>相位 θ</span>
            <span>x</span>
            <span>v</span>
            <span>a</span>
            <span />
          </div>
          {SHM_SPECIAL_PHASES.map((row) => (
            <div className="phase-row" role="row" key={row.label}>
              <span>{row.label}</span>
              <span>{row.displacement}</span>
              <span>{row.velocity}</span>
              <span>{row.acceleration}</span>
              <button
                type="button"
                className="chip"
                onClick={() => align(row.phase)}
                title={`调整初相位，使当前 θ = ${row.label}`}
              >
                对齐
              </button>
            </div>
          ))}
        </div>
        <Hint>
          表中 x 的相位为 θ。v 使用 −Aω sin θ，因此 θ = π/2 时 v = −Aω；a = −ω²x，因此 a 总与 x 反相。
        </Hint>
      </Section>

      <Section eyebrow="MODEL" title="数学表达">
        <div className="formula-block">
          <Tex
            block
            latex={`x(t)=${fmt(shm.amplitude, 2)}\\cos(2\\pi\\cdot${fmt(shm.frequency, 3)}t+${phaseTex})`}
          />
          <Tex
            block
            latex={`v(t)=-${fmt(shm.amplitude, 2)}\\cdot${fmt(omega, 3)}\\sin(2\\pi\\cdot${fmt(shm.frequency, 3)}t+${phaseTex})`}
          />
          <Tex
            block
            latex={`a(t)=-${fmt(omega * omega, 3)}\\cdot x(t)`}
          />
          <span className="formula-note">三个表达式由同一个时间参数 t 与同一个初相位 φ 计算，使用相同的全局仿真时钟。</span>
        </div>
        <div className="formula-block">
          <Tex
            block
            latex={`v(t)=A\\omega\\cos(\\theta+\\pi/2),\\qquad a(t)=A\\omega^2\\cos(\\theta+\\pi)`}
          />
          <span className="formula-note">v 的相位比 x 超前 π/2；a 的相位比 x 超前 π（反相）。</span>
        </div>
      </Section>

      <div className="insight">
        <span className="eyebrow">OBSERVATION</span>
        <p>
          同一时刻，位移最大时速度为零、加速度反向最大；位移为零时速度达到最大、加速度为零。可以使用左侧相位对齐按钮或表格中的“对齐”，在特定相位暂停并对照三条时间曲线。
        </p>
      </div>
    </div>
  );
}
