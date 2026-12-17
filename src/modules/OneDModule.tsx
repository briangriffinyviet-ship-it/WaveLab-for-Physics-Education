import { useMemo } from 'react';
import { OneDPlot } from '../canvases/OneDPlot';
import {
  Button,
  Checkbox,
  Hint,
  IconButton,
  ParamControl,
  PhaseControl,
  ReadoutStrip,
  Section,
  Segmented,
  TextField,
} from '../components/controls';
import { Tex } from '../components/Tex';
import {
  MAX_SOURCES,
  WAVE_1D_X_EXTENT,
  WAVE_LIMITS_1D,
  AMPLITUDE_LIMITS,
} from '../physics/config';
import { radToDeg } from '../physics/math';
import {
  analyze1DScene,
  areFrequenciesCoherent,
  enabledBeatFrequency,
  totalAmplitude1D,
} from '../physics/wave1d';
import type { WaveSource1D } from '../physics/types';
import { useLabStore } from '../state/store';
import { SourceRow } from '../components/SourceRow';
import {
  angleValue,
  displayName,
  fmt,
  fmtPeriod,
} from '../utils/format';

function metaFor(source: WaveSource1D): string {
  return `${fmt(source.frequency, 2)} Hz · A ${fmt(source.amplitude, 2)} m`;
}

function insightFor(sources: WaveSource1D[]): string {
  const enabled = sources.filter((source) => source.enabled);
  if (enabled.length === 0) return '没有启用的波源，合成位移恒为零。';
  if (enabled.length === 1) return '当前只有一个启用波源；叠加结果就是该行波。';
  const coherent = areFrequenciesCoherent(enabled);
  if (coherent) {
    const analysis = analyze1DScene(sources, 0, 0);
    const percent = Math.round((analysis.envelopeRatio ?? 0) * 100);
    if (analysis.classification === 'constructive') {
      return `启用波源同频：x = 0 处的合成包络达到总幅的 ${percent}%，当前为相长叠加。`;
    }
    if (analysis.classification === 'destructive') {
      return `启用波源同频：x = 0 处的合成包络仅为总幅的 ${percent}%，当前为相消叠加。`;
    }
    return `启用波源同频：x = 0 处的合成包络为总幅的 ${percent}%，属于部分干涉。`;
  }
  const beat = enabledBeatFrequency(enabled);
  if (beat > 0) {
    return `启用波源存在频差：最小拍频 f_beat = ${fmt(beat, 2)} Hz，拍周期 T_beat = ${fmtPeriod(1 / beat)}。`;
  }
  return '启用波源频率不同：合成波不再是单一频率的周期行波。';
}

export function OneDModule() {
  const wave1d = useLabStore((state) => state.wave1d);
  const setView = useLabStore((state) => state.setWave1DView);
  const { sources, selectedId, view } = wave1d;
  const selected = sources.find((source) => source.id === selectedId) ?? null;
  const enabled = sources.filter((source) => source.enabled);
  const coherent = areFrequenciesCoherent(enabled);
  const sumAmp = totalAmplitude1D(sources);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const insight = useMemo(() => insightFor(sources), [sources]);

  const readout = [
    { label: '波源', value: `${enabled.length} 启用 / ${sources.length}` },
    { label: 'ΣA', value: `${fmt(sumAmp, 2)} m` },
    {
      label: 'f',
      value: selected ? `${fmt(selected.frequency, 2)} Hz` : '—',
    },
    {
      label: 'A',
      value: selected ? `${fmt(selected.amplitude, 2)} m` : '—',
    },
    {
      label: 'λ',
      value: selected ? `${fmt(selected.wavelength, 2)} m` : '—',
    },
    {
      label: 'v',
      value: selected ? `${fmt(selected.speed, 2)} m/s` : '—',
    },
    {
      label: 'k',
      value: selected ? `${fmt((2 * Math.PI) / selected.wavelength, 2)} rad/m` : '—',
    },
    {
      label: 'ω',
      value: selected ? `${fmt(2 * Math.PI * selected.frequency, 2)} rad/s` : '—',
    },
    {
      label: 'T',
      value: selected ? fmtPeriod(1 / selected.frequency) : '—',
    },
    {
      label: 'φ',
      value: selected ? `${fmt(angleValue(selected.phase, angleUnit), 1)}${angleUnit === 'deg' ? '°' : ' rad'}` : '—',
    },
  ];

  return (
    <div className="module-shell">
      <div className="stage-toolbar">
        <div className="toolbar-group">
          <span className="toolbar-label">独立波</span>
          <Segmented
            ariaLabel="独立波显示模式"
            value={view.individualMode}
            onChange={(individualMode) => setView({ individualMode })}
            options={[
              { value: 'all', label: '全部' },
              { value: 'selected', label: '仅所选' },
              { value: 'none', label: '不显示' },
            ]}
          />
        </div>
        <div className="toolbar-checks">
          <Checkbox
            checked={view.showSum}
            onChange={(showSum) => setView({ showSum })}
            label="合成波"
          />
          <Checkbox
            checked={view.showPositions}
            onChange={(showPositions) => setView({ showPositions })}
            label="波源位置"
          />
          <Checkbox
            checked={view.showPhase}
            onChange={(showPhase) => setView({ showPhase })}
            label="相位"
          />
          <Checkbox
            checked={view.showEnvelope}
            onChange={(showEnvelope) => setView({ showEnvelope })}
            label="包络"
            title={!coherent ? '包络仅在启用波源同频时有效' : '显示同频相干叠加的静态包络'}
          />
        </div>
        <div className="toolbar-meta">
          {enabled.length === 1 && !coherent ? null : (
            <span className={coherent ? 'status-ok' : 'status-warn'}>
              {coherent ? '同频' : '多频'}
            </span>
          )}
          <span className="toolbar-count">{sources.length} / {MAX_SOURCES}</span>
        </div>
      </div>
      <div className="stage stage-flat">
        <OneDPlot
          sources={sources}
          selectedId={selectedId}
          view={view}
          onSelect={(id) => useLabStore.getState().selectWave1D(id)}
          onMove={(id, x0) => useLabStore.getState().updateWave1DMeta(id, { x0 })}
        />
      </div>
      <ReadoutStrip items={readout} footer={<span>{insight}</span>} />
    </div>
  );
}

export function OneDSidebar() {
  const wave1d = useLabStore((state) => state.wave1d);
  const addWave1D = useLabStore((state) => state.addWave1D);
  const duplicateWave1D = useLabStore((state) => state.duplicateWave1D);
  const removeWave1D = useLabStore((state) => state.removeWave1D);
  const updateMeta = useLabStore((state) => state.updateWave1DMeta);
  const selectWave = useLabStore((state) => state.selectWave1D);
  const { sources, selectedId } = wave1d;
  const selected = sources.find((source) => source.id === selectedId) ?? null;

  return (
    <div className="context-panel">
      <div className="context-head">
        <div>
          <span className="eyebrow">SOURCES</span>
          <h2>波源列表</h2>
        </div>
        <span className="context-count">{sources.length} / {MAX_SOURCES}</span>
      </div>
      <Button
        icon="plus"
        className="full-width"
        onClick={addWave1D}
        disabled={sources.length >= MAX_SOURCES}
        title={sources.length >= MAX_SOURCES ? '已达到 24 个波源的上限' : '添加一个独立的简谐行波'}
      >
        添加波源
      </Button>
      <div className="source-list">
        {sources.length === 0 ? (
          <div className="empty-list">还没有波源。添加一个波源，开始叠加。</div>
        ) : null}
        {sources.map((source) => (
          <SourceRow
            key={source.id}
            color={source.color}
            name={source.name}
            meta={metaFor(source)}
            selected={source.id === selectedId}
            active={source.enabled}
            enabled={source.enabled}
            onSelect={() => selectWave(source.id)}
            onToggleEnabled={() =>
              updateMeta(source.id, { enabled: !source.enabled })
            }
            visible={source.visible}
            onToggleVisible={() =>
              updateMeta(source.id, { visible: !source.visible })
            }
          />
        ))}
      </div>
      <div className="context-actions">
        <Button
          size="sm"
          icon="copy"
          onClick={() => selected && duplicateWave1D(selected.id)}
          disabled={!selected || sources.length >= MAX_SOURCES}
        >
          复制所选
        </Button>
        <Button
          size="sm"
          icon="trash"
          variant="ghost"
          onClick={() => selected && removeWave1D(selected.id)}
          disabled={!selected}
        >
          删除所选
        </Button>
      </div>
      <Hint>
        在画布中拖动彩色标记可改变波源位置 x₀；点击标记选中。独立波形可单独隐藏，隐藏或停用都不会改变其他波源的真实叠加规则。
      </Hint>
      <div className="mini-info">
        <span>约束模式</span>
        <strong>{wave1d.constraint === 'fixedSpeed' ? '固定波速' : '固定波长'}</strong>
      </div>
    </div>
  );
}

export function OneDInspector() {
  const wave1d = useLabStore((state) => state.wave1d);
  const settings = useLabStore((state) => state.settings);
  const edit = useLabStore((state) => state.editWave1D);
  const updateMeta = useLabStore((state) => state.updateWave1DMeta);
  const setConstraint = useLabStore((state) => state.setWave1DConstraint);
  const duplicate = useLabStore((state) => state.duplicateWave1D);
  const remove = useLabStore((state) => state.removeWave1D);
  const { sources, selectedId, constraint } = wave1d;
  const selected = sources.find((source) => source.id === selectedId) ?? null;

  const selectedK = selected ? (2 * Math.PI) / selected.wavelength : 0;
  const selectedOmega = selected ? 2 * Math.PI * selected.frequency : 0;
  const phaseTex = selected
    ? settings.angleUnit === 'deg'
      ? `${fmt(radToDeg(selected.phase), 1)}^{\\circ}`
      : `${fmt(selected.phase, 2)}\\,\\text{rad}`
    : '0';
  const xShift = selected
    ? selected.x0 >= 0
      ? `x - ${fmt(selected.x0, 2)}`
      : `x + ${fmt(Math.abs(selected.x0), 2)}`
    : 'x';
  const directionPrefix = selected?.direction === -1 ? '-' : '';
  const phaseDisplay = selected
    ? settings.angleUnit === 'deg'
      ? `${fmt(radToDeg(selected.phase), 1)}°`
      : `${fmt(selected.phase, 2)} rad`
    : '—';

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>一维波的参数</h1>
      </div>

      <Section eyebrow="POLICY" title="波约束" className="section-first">
        <Segmented
          ariaLabel="波参数约束模式"
          value={constraint}
          onChange={setConstraint}
          options={[
            { value: 'fixedSpeed', label: '固定波速' },
            { value: 'fixedWavelength', label: '固定波长' },
          ]}
        />
        <Hint>
          {constraint === 'fixedSpeed'
            ? '波速 v 作为锚点；改变 f 时自动计算 λ = v/f，反之亦然。'
            : '波长 λ 作为锚点；改变 f 时自动计算 v = fλ，反之亦然。'}
          始终满足 v = fλ。
        </Hint>
      </Section>

      {!selected ? (
        <div className="empty-inspector">
          <span className="eyebrow">NO SOURCE</span>
          <p>当前没有选中的波源。添加波源，或在左侧列表中选择一个。</p>
          <Button icon="plus" onClick={() => useLabStore.getState().addWave1D()}>
            添加波源
          </Button>
        </div>
      ) : (
        <>
          <div className="object-head">
            <span className="object-swatch" style={{ background: selected.color }} />
            <div className="object-name">
              <span className="eyebrow">WAVE SOURCE</span>
              <strong>{displayName(selected.name)}</strong>
            </div>
            <div className="object-actions">
              <IconButton
                icon="copy"
                label="复制波源"
                disabled={sources.length >= MAX_SOURCES}
                onClick={() => duplicate(selected.id)}
              />
              <IconButton icon="trash" label="删除波源" onClick={() => remove(selected.id)} />
            </div>
          </div>

          <div className="field-block">
            <TextField
              label="波源名称"
              value={selected.name}
              maxLength={36}
              onChange={(name) => updateMeta(selected.id, { name })}
              placeholder="给这个波源命名"
            />
          </div>

          <Section eyebrow="KINEMATICS" title="运动学参数">
            <ParamControl
              label="振幅 A"
              value={selected.amplitude}
              min={0}
              max={AMPLITUDE_LIMITS.oneD.max}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => edit(selected.id, 'amplitude', value)}
            />
            <ParamControl
              label="频率 f"
              value={selected.frequency}
              min={WAVE_LIMITS_1D.fMin}
              max={WAVE_LIMITS_1D.fMax}
              slider="log"
              digits={3}
              unit="Hz"
              linked={constraint === 'fixedSpeed'}
              onChange={(value) => edit(selected.id, 'frequency', value)}
            />
            <ParamControl
              label="波长 λ"
              value={selected.wavelength}
              min={WAVE_LIMITS_1D.lambdaMin}
              max={WAVE_LIMITS_1D.lambdaMax}
              slider="log"
              digits={3}
              unit="m"
              linked={constraint === 'fixedSpeed'}
              onChange={(value) => edit(selected.id, 'wavelength', value)}
            />
            <ParamControl
              label="波速 v"
              value={selected.speed}
              min={WAVE_LIMITS_1D.speedMin}
              max={WAVE_LIMITS_1D.speedMax}
              slider="log"
              digits={3}
              unit="m/s"
              linked={constraint === 'fixedWavelength'}
              onChange={(value) => edit(selected.id, 'speed', value)}
            />
            <PhaseControl
              label="初相位 φ"
              value={selected.phase}
              onChange={(value) => edit(selected.id, 'phase', value)}
            />
            <ParamControl
              label="波源位置 x₀"
              value={selected.x0}
              min={-WAVE_1D_X_EXTENT + 0.05}
              max={WAVE_1D_X_EXTENT - 0.05}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => updateMeta(selected.id, { x0: value })}
            />
            <div className="segmented-field">
              <span className="field-label">传播方向</span>
              <Segmented
                ariaLabel="波的传播方向"
                value={selected.direction === 1 ? 'positive' : 'negative'}
                onChange={(value) =>
                  updateMeta(selected.id, { direction: value === 'positive' ? 1 : -1 })
                }
                options={[
                  { value: 'positive', label: '+x 正向' },
                  { value: 'negative', label: '−x 反向' },
                ]}
              />
            </div>
            <div className="check-stack">
              <Checkbox
                checked={selected.enabled}
                onChange={(enabled) => updateMeta(selected.id, { enabled })}
                label="参与合成"
              />
              <Checkbox
                checked={selected.visible}
                onChange={(visible) => updateMeta(selected.id, { visible })}
                label="显示独立波形"
              />
            </div>
          </Section>

          <div className="derived-grid">
            <div>
              <span>k = 2π/λ</span>
              <strong>{fmt(selectedK, 3)} rad/m</strong>
            </div>
            <div>
              <span>ω = 2πf</span>
              <strong>{fmt(selectedOmega, 3)} rad/s</strong>
            </div>
            <div>
              <span>T = 1/f</span>
              <strong>{fmtPeriod(1 / selected.frequency)}</strong>
            </div>
            <div>
              <span>φ</span>
              <strong>{phaseDisplay}</strong>
            </div>
          </div>

          <Section eyebrow="MODEL" title="数学表达">
            <div className="formula-block">
              <Tex
                block
                latex={`y_i(x,t)=A_i\\cos\\!\\big(k_i d_i(x-x_{0i})-\\omega_i t+\\varphi_i\\big)`}
              />
              <span className="formula-note">dᵢ = +1 沿 +x 传播，dᵢ = −1 沿 −x 传播；kᵢ = 2π/λᵢ，ωᵢ = 2πfᵢ。</span>
            </div>
            <div className="formula-block">
              <Tex
                block
                latex={`y(x,t)=${fmt(selected.amplitude, 2)}\\cos\\!\\Big(${directionPrefix}${fmt(selectedK, 3)}\\big(${xShift}\\big)-${fmt(selectedOmega, 3)}t+${phaseTex}\\Big)`}
              />
              <span className="formula-note">将当前选中波源的数值代入；波形与相位随参数和全局时间实时重算。</span>
            </div>
            <div className="formula-block">
              <Tex
                block
                latex={`y_{\\text{sum}}(x,t)=\\sum_{i=1}^{${Math.max(1, sources.filter((s) => s.enabled).length)}} y_i(x,t)`}
              />
              <span className="formula-note">只对“参与合成”的波源求和；停用的波源不贡献，隐藏只影响独立波形显示。</span>
            </div>
          </Section>

          <div className="insight">
            <span className="eyebrow">OBSERVATION</span>
            <p>{insightFor(sources)}</p>
          </div>
        </>
      )}
    </div>
  );
}
