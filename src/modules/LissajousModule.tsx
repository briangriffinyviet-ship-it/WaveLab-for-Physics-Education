import { useEffect, useMemo, useState } from 'react';
import { LissajousCanvas } from '../canvases/LissajousCanvas';
import {
  Button,
  Checkbox,
  Hint,
  NumericField,
  ParamControl,
  PhaseControl,
  ReadoutStrip,
  Section,
} from '../components/controls';
import { Tex } from '../components/Tex';
import {
  AMPLITUDE_LIMITS,
  LISSAJOUS_FREQ_RANGE,
  LISSAJOUS_PHASE_QUICK,
  LISSAJOUS_RATIO_QUICK,
} from '../physics/config';
import {
  analyzeLissajousRatio,
  lissajousPosition,
} from '../physics/lissajous';
import { useLabStore } from '../state/store';
import { angleValue, fmt, fmtPeriod } from '../utils/format';

function ratioStatusText(label: string, kind: string, closed: boolean): string {
  if (kind === 'irrational') return `${label} 无理比 · 不闭合`;
  if (closed) return `${label} 有理比 · 闭合`;
  return '未检出简单有理比 · 视作不闭合';
}

function LissajousReadout() {
  const lissajous = useLabStore((state) => state.lissajous);
  const time = useLabStore((state) => state.clock.time);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const ratio = analyzeLissajousRatio(lissajous.fx, lissajous.fy);
  const point = lissajousPosition(
    lissajous.ax,
    lissajous.ay,
    lissajous.fx,
    lissajous.fy,
    lissajous.deltaPhase,
    time,
  );

  let footer = '';
  if (ratio.kind === 'irrational') {
    footer = `f_x : f_y = ${ratio.label} 是无理比：轨迹不会在有限时间内严格闭合，只会不断填充可访问区域。`;
  } else if (ratio.kind === 'rational' && ratio.closurePeriod !== null) {
    footer = `f_x : f_y = ${ratio.label} 为简单有理比；闭合周期 T_close = ${fmt(ratio.closurePeriod, 3)} s，期间 x 完成 ${ratio.p} 个周期、y 完成 ${ratio.q} 个周期。`;
  } else {
    footer = '当前未检出分母不超过 64 的简单有理比；在有限时间窗口内不会形成可辨认的闭合图案。';
  }

  return (
    <ReadoutStrip
      footer={<span>{footer}</span>}
      items={[
        { label: '当前 x', value: `${fmt(point.x, 3)} a.u.` },
        { label: '当前 y', value: `${fmt(point.y, 3)} a.u.` },
        { label: '频率比', value: ratio.label },
        { label: '状态', value: ratioStatusText(ratio.label, ratio.kind, ratio.closed), tone: ratio.closed ? 'ok' : ratio.kind === 'irrational' ? 'warm' : 'accent' },
        {
          label: '闭合周期',
          value: ratio.closurePeriod === null ? '—' : fmtPeriod(ratio.closurePeriod),
        },
        {
          label: 'Δφ',
          value: `${fmt(angleValue(lissajous.deltaPhase, angleUnit), 1)}${angleUnit === 'deg' ? '°' : ' rad'}`,
        },
        { label: '轨迹', value: lissajous.showTrail ? '保留' : '仅当前点' },
      ]}
    />
  );
}

export function LissajousModule() {
  const lissajous = useLabStore((state) => state.lissajous);
  const setTrail = useLabStore((state) => state.setLissajousTrailVisible);
  const clearTrail = useLabStore((state) => state.clearLissajousTrail);
  const ratio = useMemo(
    () => analyzeLissajousRatio(lissajous.fx, lissajous.fy),
    [lissajous.fx, lissajous.fy],
  );

  return (
    <div className="module-shell">
      <div className="stage-toolbar">
        <div className="toolbar-checks">
          <Checkbox
            checked={lissajous.showTrail}
            onChange={setTrail}
            label="保留轨迹"
          />
          <Button size="sm" icon="reset" variant="ghost" onClick={clearTrail}>
            清除轨迹
          </Button>
        </div>
        <div className="toolbar-meta">
          <span className={ratio.closed ? 'status-ok' : 'status-warn'}>
            {ratioStatusText(ratio.label, ratio.kind, ratio.closed)}
          </span>
        </div>
      </div>
      <div className="stage stage-flat">
        <LissajousCanvas />
      </div>
      <LissajousReadout />
    </div>
  );
}

export function LissajousSidebar() {
  const lissajous = useLabStore((state) => state.lissajous);
  const applyRatio = useLabStore((state) => state.applyLissajousRatio);
  const ratio = analyzeLissajousRatio(lissajous.fx, lissajous.fy);

  return (
    <div className="context-panel">
      <div className="context-head">
        <div>
          <span className="eyebrow">FREQUENCY RATIO</span>
          <h2>频率比</h2>
        </div>
        <span className="context-count">{ratio.label}</span>
      </div>
      <div className="ratio-grid">
        {LISSAJOUS_RATIO_QUICK.map((item) => (
          <button
            key={item.label}
            type="button"
            className={`ratio-button ${ratio.kind === 'rational' && ratio.label === item.label ? 'is-active' : ''}`}
            onClick={() => applyRatio(item.p, item.q)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="sidebar-section-title">
        <span className="eyebrow">NON-RATIONAL DEMO</span>
        <span>不闭合</span>
      </div>
      <div className="ratio-grid">
        <button
          type="button"
          className={`ratio-button ${ratio.kind === 'irrational' && ratio.label === '1 : √2' ? 'is-active' : ''}`}
          onClick={() => applyRatio(1, Math.SQRT2)}
        >
          1 : √2
        </button>
        <button
          type="button"
          className={`ratio-button ${ratio.kind === 'irrational' && ratio.label === '1 : π' ? 'is-active' : ''}`}
          onClick={() => applyRatio(1, Math.PI)}
        >
          1 : π
        </button>
      </div>
      <Hint>
        有理频率比会在 T_close 后严格闭合；1 : √2 与 1 : π 是无理比，轨迹不会精确重复。改变 f_x 或 f_y 会独立改变实际频率比，界面始终按当前两频率重新判定。
      </Hint>
      <div className="mini-info">
        <span>当前闭合周期</span>
        <strong>{ratio.closurePeriod === null ? '—' : fmtPeriod(ratio.closurePeriod)}</strong>
      </div>
    </div>
  );
}

export function LissajousInspector() {
  const lissajous = useLabStore((state) => state.lissajous);
  const edit = useLabStore((state) => state.editLissajous);
  const setPhase = useLabStore((state) => state.setLissajousPhase);
  const setTrail = useLabStore((state) => state.setLissajousTrailVisible);
  const clearTrail = useLabStore((state) => state.clearLissajousTrail);
  const applyRatio = useLabStore((state) => state.applyLissajousRatio);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const ratio = analyzeLissajousRatio(lissajous.fx, lissajous.fy);
  const [p, setP] = useState(lissajous.customP);
  const [q, setQ] = useState(lissajous.customQ);
  const [error, setError] = useState('');

  useEffect(() => {
    setP(lissajous.customP);
    setQ(lissajous.customQ);
  }, [lissajous.customP, lissajous.customQ]);

  const applyCustomRatio = () => {
    if (!Number.isFinite(p) || !Number.isFinite(q) || p <= 0 || q <= 0) {
      setError('p 与 q 必须为正数。');
      return;
    }
    const factor = q / p;
    const lower = Math.max(LISSAJOUS_FREQ_RANGE.min, LISSAJOUS_FREQ_RANGE.min / factor);
    const upper = Math.min(LISSAJOUS_FREQ_RANGE.max, LISSAJOUS_FREQ_RANGE.max / factor);
    if (lower > upper) {
      setError('这个比例超出当前频率范围（0.05–40 Hz），无法保持精确比值。');
      return;
    }
    setError('');
    applyRatio(p, q);
  };

  const phaseTex =
    angleUnit === 'deg'
      ? `${fmt((lissajous.deltaPhase * 180) / Math.PI, 1)}^{\\circ}`
      : `${fmt(lissajous.deltaPhase, 3)}\\,\\text{rad}`;

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>李萨如参数</h1>
      </div>

      <Section eyebrow="AMPLITUDE" title="振幅" className="section-first">
        <ParamControl
          label="Aₓ"
          value={lissajous.ax}
          min={0}
          max={AMPLITUDE_LIMITS.lissajous.max}
          step={0.05}
          digits={2}
          unit="a.u."
          onChange={(value) => edit('ax', value)}
        />
        <ParamControl
          label="Aᵧ"
          value={lissajous.ay}
          min={0}
          max={AMPLITUDE_LIMITS.lissajous.max}
          step={0.05}
          digits={2}
          unit="a.u."
          onChange={(value) => edit('ay', value)}
        />
      </Section>

      <Section eyebrow="FREQUENCY" title="频率">
        <ParamControl
          label="fₓ"
          value={lissajous.fx}
          min={LISSAJOUS_FREQ_RANGE.min}
          max={LISSAJOUS_FREQ_RANGE.max}
          slider="log"
          digits={3}
          unit="Hz"
          onChange={(value) => edit('fx', value)}
        />
        <ParamControl
          label="fᵧ"
          value={lissajous.fy}
          min={LISSAJOUS_FREQ_RANGE.min}
          max={LISSAJOUS_FREQ_RANGE.max}
          slider="log"
          digits={3}
          unit="Hz"
          onChange={(value) => edit('fy', value)}
          hint="fₓ 与 fᵧ 可直接独立输入；下方频率比控件只改变 fᵧ。"
        />
        <div className="ratio-inline">
          <span>fₓ : fᵧ =</span>
          <NumericField
            label="比例 p"
            value={p}
            min={0.01}
            max={100}
            digits={2}
            onChange={setP}
            ariaLabel="自定义频率比 p"
          />
          <span>:</span>
          <NumericField
            label="比例 q"
            value={q}
            min={0.01}
            max={100}
            digits={2}
            onChange={setQ}
            ariaLabel="自定义频率比 q"
          />
          <Button size="sm" onClick={applyCustomRatio}>
            应用比例
          </Button>
        </div>
        {error ? <div className="inline-error">{error}</div> : null}
        <Hint>
          选择有理比、无理比或直接键入 fₓ、fᵧ。闭合性按实际频率实时重算；系统不会把任何比值预先画成固定图案。
        </Hint>
      </Section>

      <Section eyebrow="PHASE" title="相位差">
        <PhaseControl
          label="相位差 Δφ"
          value={lissajous.deltaPhase}
          onChange={setPhase}
          quick={LISSAJOUS_PHASE_QUICK}
          showQuick
        />
        <Hint>
          当前 y 相对 x 的相位：y 的余弦在 t = 0 处为 cos Δφ。θₓ = 2πfₓt，θᵧ = 2πfᵧt + Δφ。
        </Hint>
      </Section>

      <Section eyebrow="TRAIL" title="轨迹">
        <Checkbox checked={lissajous.showTrail} onChange={setTrail} label="保留从起点到当前时刻的轨迹" />
        <Button icon="reset" className="full-width" onClick={clearTrail}>
          清除轨迹
        </Button>
        <Hint>
          清除后，轨迹从当前全局时刻重新累积。全局暂停会冻结轨迹与运动点；重置时间或循环播放回到开头时，轨迹也会从 t = 0 重新开始。
        </Hint>
      </Section>

      <Section eyebrow="MODEL" title="数学表达">
        <div className="formula-block">
          <Tex
            block
            latex={`x(t)=${fmt(lissajous.ax, 2)}\\cos(2\\pi\\cdot${fmt(lissajous.fx, 3)}t)`}
          />
          <Tex
            block
            latex={`y(t)=${fmt(lissajous.ay, 2)}\\cos(2\\pi\\cdot${fmt(lissajous.fy, 3)}t+${phaseTex})`}
          />
          <span className="formula-note">
            x、y 相互垂直；当前频率比 fₓ : fᵧ = {ratio.label}，{ratio.closed ? `闭合周期 ${fmtPeriod(ratio.closurePeriod ?? 0)}` : '不形成闭合周期'}。
          </span>
        </div>
        <div className="formula-block">
          <Tex
            block
            latex={`f_x:f_y=p:q\\;\\Rightarrow\\;T_{\\rm close}=\\frac{p}{f_x},\\quad p,q\\in\\mathbb{Z}_{>0}`}
          />
          <span className="formula-note">这里 p、q 为互质整数（x、y 在闭合周期内分别完成 p、q 个周期）。无理比的轨迹永不严格闭合。</span>
        </div>
      </Section>

      <div className="insight">
        <span className="eyebrow">OBSERVATION</span>
        <p>
          {ratio.kind === 'irrational'
            ? '当前为无理频率比：即使运行很久，轨迹也不会精确重复，只会越来越密地覆盖可访问区域。'
            : ratio.closed
              ? `当前 fₓ : fᵧ = ${ratio.label}，轨迹每 ${fmtPeriod(ratio.closurePeriod ?? 0)} 严格闭合一次。拖到相干条纹重合处即可看到闭合前逐渐成形的过程。`
              : '当前比值未落入简单有理比检测范围：短时间内不会闭合，可增大时间或直接选择 1 : √2 演示不等比轨迹。'}
        </p>
      </div>
    </div>
  );
}
