import { useMemo } from 'react';
import { DiffractionCanvas } from '../canvases/DiffractionCanvas';
import { WaveFieldPlot } from '../canvases/WaveFieldPlot';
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
import { SourceRow } from '../components/SourceRow';
import { Tex } from '../components/Tex';
import {
  AMPLITUDE_LIMITS,
  DIFFRACTION_LIMITS,
  FIELD_GRID_DIMENSIONS,
  FIELD_WORLD,
  FIELD_VIEW_LABELS,
  MAX_SOURCES,
  QUALITY_PROFILES,
  WAVE_LIMITS_2D,
} from '../physics/config';
import {
  analyzeIntensityProfile,
  diffractionSlitCount,
  fresnelNumber,
  screenIntensityProfile,
  theoreticalCentralEnvelopeWidth,
  theoreticalFringeSpacing,
} from '../physics/diffraction';
import { analyzeFieldPoint } from '../physics/field2d';
import { REGULARIZATION_RADIUS, wrapPhase } from '../physics/math';
import { areFrequenciesCoherent } from '../physics/wave1d';
import type {
  DiffractionState,
  FieldTool,
  FieldView,
  WaveSource2D,
} from '../physics/types';
import { FIELD_EXPERIMENTS } from '../state/presets';
import { useLabStore, type EditableKinematicField } from '../state/store';
import {
  angleValue,
  displayName,
  fmt,
  fmtPeriod,
  shortLabel,
} from '../utils/format';

const TYPE_LABELS = { single: '单缝', double: '双缝', multiple: '多缝' } as const;
const TOOL_LABELS: Record<FieldTool, string> = {
  select: '拖动彩色标记移动点源；拖动十字准星移动探针。',
  add: '在画布上点击，添加一个新的点波源。',
  probe: '点击场中任意位置移动探针 P，读取该点的相位与干涉状态。',
};

const TOOL_OPTIONS: Array<{ value: FieldTool; label: string }> = [
  { value: 'select', label: '选择 / 移动' },
  { value: 'add', label: '添加波源' },
  { value: 'probe', label: '测量点' },
];

const FIELD_VIEW_OPTIONS: Array<{
  value: FieldView;
  label: string;
  detail: string;
}> = [
  { value: 'diverging', label: '位移 · 发散', detail: 'ψ 符号，蓝 ↔ 橙' },
  { value: 'grayscale', label: '位移 · 灰度', detail: 'ψ 符号，暗 ↔ 亮' },
  { value: 'intensity', label: '强度 · 单色', detail: 'I ∝ ψ²' },
  { value: 'envelope', label: '包络 · 单色', detail: '|U|，需同频' },
];

function classificationLabel(classification: ReturnType<typeof analyzeFieldPoint>['classification']): string {
  if (classification === 'constructive') return '相长';
  if (classification === 'destructive') return '相消';
  if (classification === 'partial') return '部分干涉';
  if (classification === 'incoherent') return '非同频 · 时变';
  return '无启用波源';
}

function fieldMeta(source: WaveSource2D): string {
  return `(${fmt(source.x, 1)}, ${fmt(source.y, 1)}) m · ${fmt(source.frequency, 2)} Hz`;
}

function diffractionTypeLabel(params: DiffractionState): string {
  if (params.type === 'multiple') return `${diffractionSlitCount(params)} 缝`;
  return TYPE_LABELS[params.type];
}

function ProbeReadout() {
  const field = useLabStore((state) => state.field);
  const time = useLabStore((state) => state.clock.time);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const { sources, probe, attenuation, customAttenuation, soloId } = field;

  const effectiveSources = useMemo(() => {
    if (soloId) {
      const found = sources.find((source) => source.id === soloId);
      return found ? [{ ...found, enabled: true }] : [];
    }
    return sources;
  }, [sources, soloId]);

  const analysis = analyzeFieldPoint(
    effectiveSources,
    probe,
    time,
    attenuation,
    customAttenuation,
  );
  const displaySources = soloId
    ? sources.filter((source) => source.id === soloId).map((source) => ({ ...source, enabled: true }))
    : sources;

  const phaseText =
    analysis.phaseDifference === null
      ? '—'
      : `${fmt(angleValue(analysis.phaseDifference, angleUnit), 1)}${angleUnit === 'deg' ? '°' : ' rad'}`;
  const ratioText =
    analysis.envelopeRatio === null
      ? '—'
      : `${Math.round(analysis.envelopeRatio * 100)}%`;
  const tone =
    analysis.classification === 'constructive'
      ? 'ok'
      : analysis.classification === 'destructive'
        ? 'danger'
        : analysis.classification === 'partial'
          ? 'warm'
          : 'accent';

  let insight = '调整点源位置或探针 P，观察该点的场量与干涉状态。';
  if (analysis.enabledCount === 0) {
    insight = '当前没有启用的点波源，场强为零。';
  } else if (!analysis.coherent) {
    insight =
      '启用波源频率不同：探针处的相位差与干涉项随时间变化，图样不会保持固定。';
  } else if (analysis.enabledCount === 1) {
    insight = '单个点波源：场强随距离按所选的衰减模型变化。';
  } else if (analysis.classification === 'constructive') {
    insight = `探针位于相长干涉区域：结果包络为各波源振幅上限之和的 ${ratioText}。`;
  } else if (analysis.classification === 'destructive') {
    insight = `探针位于相消干涉区域：结果包络仅为振幅上限之和的 ${ratioText}。`;
  } else {
    insight = `探针位于部分干涉区域：当前包络为振幅上限之和的 ${ratioText}，可拖动探针寻找相长或相消位置。`;
  }
  if (soloId) insight = `单独查看模式：以下读数只针对 ${shortLabel(displayName(displaySources[0]?.name ?? ''), 14)}。${insight}`;

  return (
    <ReadoutStrip
      footer={<span>{insight}</span>}
      items={[
        { label: '探针 P', value: `(${fmt(probe.x, 2)}, ${fmt(probe.y, 2)}) m` },
        { label: 'ψ(P)', value: `${fmt(analysis.value, 3)} m` },
        { label: 'I(P)', value: `${fmt(analysis.intensity, 3)} m²` },
        { label: '⟨I⟩', value: `${fmt(analysis.meanIntensity, 3)} m²` },
        { label: 'Δφ₁₂', value: phaseText },
        { label: '包络比', value: ratioText },
        { label: '判定', value: classificationLabel(analysis.classification), tone },
      ]}
    />
  );
}

function DiffractionReadout() {
  const params = useLabStore((state) => state.diffraction);
  const precision = useLabStore((state) => state.settings.precision);
  const grid = useLabStore((state) => state.field.display.grid);
  const profile = QUALITY_PROFILES[precision];
  const slitCount = diffractionSlitCount(params);

  const screen = useMemo(
    () =>
      screenIntensityProfile(
        params,
        profile.diffractionScreenPoints,
        profile.diffractionScreenSamplesPerSlit,
        params.regime,
      ),
    [params, profile],
  );
  const analysis = useMemo(
    () => analyzeIntensityProfile(screen.y, screen.normalized, slitCount),
    [screen, slitCount],
  );

  const centralWidth = analysis.centralWidth;
  const spacing = slitCount >= 2 ? analysis.fringeSpacing : null;
  const v = params.frequency * params.wavelength;
  const fresnel = fresnelNumber(params);

  let insight = '';
  const widthTheory = theoreticalCentralEnvelopeWidth(params);
  const spacingTheory = theoreticalFringeSpacing(params);
  if (params.regime === 'near') {
    insight =
      '近场模式使用惠更斯-菲涅耳直接传播积分（二维柱面波核 1/√r），不使用远场条纹公式判断位置。';
  } else if (slitCount === 1) {
    insight =
      widthTheory === null
        ? '缝宽不大于波长时，单缝远场图样没有零点，中央主极大占据整个观察范围。'
        : `远场单缝：中央主极大宽度约 ${fmt(widthTheory, 2)} m；缝宽 a 越小，中央主极大越宽。`;
  } else {
    insight =
      spacingTheory === null
        ? '当前缝间距 d 不大于波长，±1 级主极大不出现，远场图样以中央主极大为主。'
        : `多缝远场：主极大的几何间距约 ${fmt(spacingTheory, 2)} m（d sinθ = mλ）；有限缝宽包络会使局部峰值略偏离纯干涉位置。`;
  }

  return (
    <ReadoutStrip
      footer={<span>{insight}</span>}
      items={[
        { label: '模型', value: params.regime === 'far' ? '夫琅禾费远场' : '传播积分近场' },
        { label: '传播核', value: params.kernel === 'spherical' ? '球面 1/r' : '柱面 1/√r' },
        { label: '中央主极大宽', value: centralWidth === null ? '超出屏幕' : `${fmt(centralWidth, 2)} m` },
        { label: '相邻峰间距', value: spacing === null ? '—' : `${fmt(spacing, 2)} m` },
        { label: '极小 / 极大', value: `${analysis.minima.length} / ${analysis.peaks.length}` },
        { label: '菲涅耳数', value: fmt(fresnel, 2) },
        { label: 'v = fλ', value: `${fmt(v, 2)} m/s` },
        { label: '网格', value: `${grid === 'low' ? '低' : grid === 'standard' ? '标准' : '高'}` },
      ]}
    />
  );
}

export function FieldModule() {
  const fieldMode = useLabStore((state) => state.fieldMode);
  const field = useLabStore((state) => state.field);
  const diffraction = useLabStore((state) => state.diffraction);
  const setFieldMode = useLabStore((state) => state.setFieldMode);
  const setDisplay = useLabStore((state) => state.setFieldDisplay);
  const setSolo = useLabStore((state) => state.setFieldSolo);
  const updateDiffraction = useLabStore((state) => state.updateDiffraction);
  const soloSource = field.soloId
    ? field.sources.find((source) => source.id === field.soloId) ?? null
    : null;
  const enabledCount = field.sources.filter((source) => source.enabled).length;

  return (
    <div className="module-shell">
      <div className="subtab-bar" role="tablist" aria-label="二维波场实验类型">
        <button
          type="button"
          role="tab"
          aria-selected={fieldMode === 'interference'}
          className={`subtab ${fieldMode === 'interference' ? 'is-active' : ''}`}
          onClick={() => setFieldMode('interference')}
        >
          <span className="subtab-index">A</span>
          点波源干涉
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={fieldMode === 'diffraction'}
          className={`subtab ${fieldMode === 'diffraction' ? 'is-active' : ''}`}
          onClick={() => setFieldMode('diffraction')}
        >
          <span className="subtab-index">B</span>
          孔径衍射
        </button>
        <div className="subtab-meta">
          {fieldMode === 'interference'
            ? `${enabledCount} 启用 · ${field.display.grid.toUpperCase()} GRID`
            : `${diffractionTypeLabel(diffraction)} · ${diffraction.regime === 'far' ? 'FRAUNHOFER' : 'NEAR-FIELD INTEGRAL'}`}
        </div>
      </div>

      {fieldMode === 'interference' ? (
        <>
          <div className="stage-toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">工具</span>
              <Segmented
                ariaLabel="二维波场交互工具"
                value={field.display.tool}
                onChange={(tool) => setDisplay(tool === 'probe' ? { tool, showProbe: true } : { tool })}
                options={TOOL_OPTIONS}
              />
            </div>
            <div className="toolbar-note">{TOOL_LABELS[field.display.tool]}</div>
            <div className="toolbar-meta">
              {soloSource ? (
                <button type="button" className="chip chip-button" onClick={() => setSolo(null)}>
                  单独查看：{shortLabel(displayName(soloSource.name), 10)} ×
                </button>
              ) : null}
              <span className="toolbar-count">{field.sources.length} / {MAX_SOURCES}</span>
            </div>
          </div>
          <div className="stage stage-flat">
            <WaveFieldPlot
              sources={field.sources}
              selectedId={field.selectedId}
              soloId={field.soloId}
              probe={field.probe}
              display={field.display}
              attenuation={field.attenuation}
              customAttenuation={field.customAttenuation}
              onSelect={(id) => useLabStore.getState().selectFieldSource(id)}
              onMove={(id, x, y) =>
                useLabStore.getState().updateFieldSourceMeta(id, { x, y })
              }
              onAdd={(x, y) => useLabStore.getState().addFieldSourceAt(x, y)}
              onProbe={(x, y) => useLabStore.getState().setProbe(x, y)}
            />
          </div>
          <ProbeReadout />
        </>
      ) : (
        <>
          <div className="stage-toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">孔径</span>
              <Segmented
                ariaLabel="衍射孔径类型"
                value={diffraction.type}
                onChange={(type) => updateDiffraction({ type })}
                options={[
                  { value: 'single', label: '单缝' },
                  { value: 'double', label: '双缝' },
                  { value: 'multiple', label: '多缝' },
                ]}
              />
            </div>
            <div className="toolbar-group">
              <span className="toolbar-label">传播</span>
              <Segmented
                ariaLabel="衍射传播近似"
                value={diffraction.regime}
                onChange={(regime) => updateDiffraction({ regime })}
                options={[
                  { value: 'near', label: '近场积分' },
                  { value: 'far', label: '远场夫琅禾费' },
                ]}
              />
            </div>
            <div className="toolbar-meta">
              <span className="toolbar-count">
                {diffractionTypeLabel(diffraction)} · λ {fmt(diffraction.wavelength, 2)} m
              </span>
            </div>
          </div>
          <div className="stage stage-flat">
            <DiffractionCanvas />
          </div>
          <DiffractionReadout />
        </>
      )}
    </div>
  );
}

export function FieldSidebar() {
  const fieldMode = useLabStore((state) => state.fieldMode);
  const field = useLabStore((state) => state.field);
  const diffraction = useLabStore((state) => state.diffraction);
  const duplicate = useLabStore((state) => state.duplicateFieldSource);
  const remove = useLabStore((state) => state.removeFieldSource);
  const select = useLabStore((state) => state.selectFieldSource);
  const updateMeta = useLabStore((state) => state.updateFieldSourceMeta);
  const setSolo = useLabStore((state) => state.setFieldSolo);
  const setDisplay = useLabStore((state) => state.setFieldDisplay);
  const updateDiffraction = useLabStore((state) => state.updateDiffraction);
  const selected =
    field.sources.find((source) => source.id === field.selectedId) ?? null;

  if (fieldMode === 'diffraction') {
    return (
      <div className="context-panel">
        <div className="context-head">
          <div>
            <span className="eyebrow">APERTURE</span>
            <h2>衍射配置</h2>
          </div>
          <span className="context-count">{diffractionTypeLabel(diffraction)}</span>
        </div>
        <div className="experiment-list">
          {(
            [
              ['single', '单缝衍射', '一个有限宽度孔径；中央主极大最宽。'],
              ['double', '双缝衍射', '两个孔径的干涉，受单缝包络调制。'],
              ['multiple', '多缝衍射', 'N 条等宽等间距孔径；主极大变锐。'],
            ] as const
          ).map(([type, title, note]) => (
            <button
              key={type}
              type="button"
              className={`experiment-option ${diffraction.type === type ? 'is-active' : ''}`}
              onClick={() => updateDiffraction({ type })}
            >
              <span className="experiment-title">{title}</span>
              <span className="experiment-note">{note}</span>
            </button>
          ))}
        </div>
        <div className="theory-note">
          <span className="eyebrow">SCALING</span>
          <p>
            远场中央包络宽度 ∝ Lλ/a；主极大间距 ∝ Lλ/d。近场必须使用传播积分，不能用这两个远场近似替代。
          </p>
        </div>
        <Hint>
          画布左侧是入射平面波，中间是实际开孔位置，右侧是屏幕及强度曲线。可在右侧参数栏切换近场传播积分与远场夫琅禾费近似。
        </Hint>
      </div>
    );
  }

  return (
    <div className="context-panel">
      <div className="context-head">
        <div>
          <span className="eyebrow">POINT SOURCES</span>
          <h2>点波源</h2>
        </div>
        <span className="context-count">{field.sources.length} / {MAX_SOURCES}</span>
      </div>

      <Button
        icon="plus"
        className="full-width"
        onClick={() => setDisplay({ tool: 'add' })}
        disabled={field.sources.length >= MAX_SOURCES}
        title="切换为添加工具，然后在画布上点击"
      >
        添加波源（点击画布）
      </Button>

      <div className="source-list">
        {field.sources.length === 0 ? (
          <div className="empty-list">
            还没有点波源。把工具切到“添加波源”，然后在画布上点击。
          </div>
        ) : null}
        {field.sources.map((source) => (
          <SourceRow
            key={source.id}
            color={source.color}
            name={source.name}
            meta={fieldMeta(source)}
            selected={source.id === field.selectedId}
            active={source.enabled}
            enabled={source.enabled}
            onSelect={() => select(source.id)}
            onToggleEnabled={() => updateMeta(source.id, { enabled: !source.enabled })}
            solo={field.soloId === source.id}
            onToggleSolo={() => setSolo(field.soloId === source.id ? null : source.id)}
          />
        ))}
      </div>

      <div className="context-actions">
        <Button
          size="sm"
          icon="copy"
          onClick={() => selected && duplicate(selected.id)}
          disabled={!selected || field.sources.length >= MAX_SOURCES}
        >
          复制所选
        </Button>
        <Button
          size="sm"
          icon="trash"
          variant="ghost"
          onClick={() => selected && remove(selected.id)}
          disabled={!selected}
        >
          删除所选
        </Button>
      </div>

      <div className="sidebar-section-title">
        <span className="eyebrow">EXPERIMENTS</span>
        <span>A — E</span>
      </div>
      <div className="experiment-list">
        {FIELD_EXPERIMENTS.map((experiment) => (
          <button
            key={experiment.id}
            type="button"
            className="experiment-option"
            onClick={experiment.apply}
            title={experiment.note}
          >
            <span className="experiment-title">{experiment.label}</span>
            <span className="experiment-note">{experiment.note}</span>
          </button>
        ))}
      </div>
      <Hint>
        左侧的 A—E 都是真实参数配置，载入后仍可继续修改。波源数量上限 {MAX_SOURCES}；点击空白处会取消选中，拖动标记会立即重算场。
      </Hint>
      <div className="mini-info">
        <span>场量</span>
        <strong>{FIELD_VIEW_LABELS[field.display.view]}</strong>
      </div>
    </div>
  );
}

export function FieldInspector() {
  const fieldMode = useLabStore((state) => state.fieldMode);
  if (fieldMode === 'diffraction') return <DiffractionInspector />;
  return <InterferenceInspector />;
}

function InterferenceInspector() {
  const field = useLabStore((state) => state.field);
  const setDisplay = useLabStore((state) => state.setFieldDisplay);
  const setConstraint = useLabStore((state) => state.setFieldConstraint);
  const setAttenuation = useLabStore((state) => state.setAttenuation);
  const setCustomAttenuation = useLabStore((state) => state.setCustomAttenuation);
  const edit = useLabStore((state) => state.editFieldSource);
  const updateMeta = useLabStore((state) => state.updateFieldSourceMeta);
  const setSolo = useLabStore((state) => state.setFieldSolo);
  const duplicate = useLabStore((state) => state.duplicateFieldSource);
  const remove = useLabStore((state) => state.removeFieldSource);
  const { sources, selectedId, constraint, attenuation, display, soloId } = field;
  const selected = sources.find((source) => source.id === selectedId) ?? null;
  const enabled = sources.filter((source) => source.enabled);
  const coherent = areFrequenciesCoherent(enabled);
  const reference =
    selected && selected.enabled
      ? enabled.find((source) => source.id !== selected.id) ?? null
      : null;

  const selectedPhaseDifference =
    selected && reference ? wrapPhase(selected.phase - reference.phase) : null;

  const updateKinematic = (source: WaveSource2D, target: EditableKinematicField, value: number) => {
    edit(source.id, target, value);
  };

  const attenuationPower =
    attenuation === 'cylindrical' ? 0.5 : attenuation === 'custom' ? field.customAttenuation : 0;
  const gridDims = FIELD_GRID_DIMENSIONS[display.grid];

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>二维波场参数</h1>
      </div>

      <Section eyebrow="FIELD" title="场显示与数值" className="section-first">
        <div className="view-options" role="group" aria-label="二维波场显示量与色阶">
          {FIELD_VIEW_OPTIONS.map((option) => {
            const disabled = option.value === 'envelope' && !coherent;
            return (
              <button
                key={option.value}
                type="button"
                className={`view-option ${display.view === option.value ? 'is-active' : ''}`}
                aria-pressed={display.view === option.value}
                disabled={disabled}
                onClick={() => setDisplay({ view: option.value })}
                title={disabled ? '静态包络需要所有启用波源频率相同' : option.detail}
              >
                <span>{option.label}</span>
                <small>{option.detail}</small>
              </button>
            );
          })}
        </div>
        <Hint>
          {display.view === 'envelope' && !coherent
            ? '当前启用波源非同频，静态包络不存在；画布回退显示瞬时位移。'
            : '场量以 ΣA 归一化；强度按 I ∝ ψ² 计算。灰度与发散色阶都保留位移的正负号。'}
        </Hint>
        <div className="segmented-field">
          <span className="field-label">波场网格</span>
          <Segmented
            ariaLabel="二维波场网格分辨率"
            value={display.grid}
            onChange={(grid) => setDisplay({ grid })}
            options={[
              { value: 'low', label: '低' },
              { value: 'standard', label: '标准' },
              { value: 'high', label: '高' },
            ]}
          />
        </div>
        <div className="inline-readout">
          <span>渲染网格</span>
          <strong>{gridDims.nx} × {gridDims.ny}</strong>
        </div>
        <div className="check-stack">
          <Checkbox
            checked={display.showContours}
            onChange={(showContours) => setDisplay({ showContours })}
            label="显示节线 / 腹线"
            title="两个等幅同频、无衰减点源显示解析节线与腹线；更一般情况显示低/高振幅等值线"
          />
          <Checkbox
            checked={display.showMarkers}
            onChange={(showMarkers) => setDisplay({ showMarkers })}
            label="显示波源标记与名称"
          />
          <Checkbox
            checked={display.showProbe}
            onChange={(showProbe) => setDisplay({ showProbe })}
            label="显示探针 P"
          />
        </div>
      </Section>

      <Section eyebrow="ATTENUATION" title="振幅衰减模型">
        <Segmented
          ariaLabel="振幅衰减模型"
          value={attenuation}
          onChange={setAttenuation}
          options={[
            { value: 'none', label: '理想' },
            { value: 'cylindrical', label: '1/√R' },
            { value: 'custom', label: '自定义' },
          ]}
        />
        {attenuation === 'custom' ? (
          <ParamControl
            label="指数 p"
            value={field.customAttenuation}
            min={0}
            max={1.5}
            step={0.01}
            digits={2}
            onChange={setCustomAttenuation}
            hint="A(R) ∝ (R² + Rε²)^(-p/2)"
          />
        ) : null}
        <Hint>
          {attenuation === 'none'
            ? '理想无衰减：A(R) = A，波源振幅不随距离变化。'
            : attenuation === 'cylindrical'
              ? `二维柱面波近似：A(R) ∝ 1/√R。Rε = ${REGULARIZATION_RADIUS} m 用于避免 R = 0 的数值奇异。`
              : `A(R) ∝ (R² + Rε²)^(-p/2)，当前 p = ${fmt(field.customAttenuation, 2)}，Rε = ${REGULARIZATION_RADIUS} m。`}
        </Hint>
      </Section>

      {!selected ? (
        <div className="empty-inspector">
          <span className="eyebrow">NO SOURCE</span>
          <p>在画布或左侧列表中选择一个点波源，以编辑它的位置、振幅、频率、波长、初相位与衰减。</p>
        </div>
      ) : (
        <>
          <div className="object-head">
            <span className="object-swatch" style={{ background: selected.color }} />
            <div className="object-name">
              <span className="eyebrow">POINT SOURCE</span>
              <strong>{displayName(selected.name)}</strong>
            </div>
            <div className="object-actions">
              <IconButton
                icon="copy"
                label="复制点波源"
                disabled={sources.length >= MAX_SOURCES}
                onClick={() => duplicate(selected.id)}
              />
              <IconButton icon="trash" label="删除点波源" onClick={() => remove(selected.id)} />
            </div>
          </div>
          <div className="field-block">
            <TextField
              label="波源名称"
              value={selected.name}
              maxLength={36}
              onChange={(name) => updateMeta(selected.id, { name })}
              placeholder="给这个点波源命名"
            />
          </div>

          <Section eyebrow="POSITION" title="波源位置">
            <ParamControl
              label="X 坐标"
              value={selected.x}
              min={FIELD_WORLD.xMin + 0.15}
              max={FIELD_WORLD.xMax - 0.15}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => updateMeta(selected.id, { x: value })}
            />
            <ParamControl
              label="Y 坐标"
              value={selected.y}
              min={FIELD_WORLD.yMin + 0.15}
              max={FIELD_WORLD.yMax - 0.15}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => updateMeta(selected.id, { y: value })}
            />
            <Hint>也可以直接在画布中拖动波源标记；位置变化会立即重算全场。</Hint>
          </Section>

          <Section eyebrow="POLICY" title="波约束">
            <Segmented
              ariaLabel="点波源运动学约束"
              value={constraint}
              onChange={setConstraint}
              options={[
                { value: 'fixedSpeed', label: '固定波速' },
                { value: 'fixedWavelength', label: '固定波长' },
              ]}
            />
            <Hint>
              {constraint === 'fixedSpeed'
                ? 'v 为锚点；修改 f 自动求 λ = v/f，修改 λ 自动求 f = v/λ。'
                : 'λ 为锚点；修改 f 自动求 v = fλ，修改 v 自动求 f = v/λ。'}
              始终满足 v = fλ。
            </Hint>
          </Section>

          <Section eyebrow="KINEMATICS" title="运动学参数">
            <ParamControl
              label="振幅 A"
              value={selected.amplitude}
              min={0}
              max={AMPLITUDE_LIMITS.twoD.max}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => updateKinematic(selected, 'amplitude', value)}
            />
            <ParamControl
              label="频率 f"
              value={selected.frequency}
              min={WAVE_LIMITS_2D.fMin}
              max={WAVE_LIMITS_2D.fMax}
              slider="log"
              digits={2}
              unit="Hz"
              linked={constraint === 'fixedSpeed'}
              onChange={(value) => updateKinematic(selected, 'frequency', value)}
            />
            <ParamControl
              label="波长 λ"
              value={selected.wavelength}
              min={WAVE_LIMITS_2D.lambdaMin}
              max={WAVE_LIMITS_2D.lambdaMax}
              slider="log"
              digits={2}
              unit="m"
              linked={constraint === 'fixedSpeed'}
              onChange={(value) => updateKinematic(selected, 'wavelength', value)}
            />
            <ParamControl
              label="波速 v"
              value={selected.speed}
              min={WAVE_LIMITS_2D.speedMin}
              max={WAVE_LIMITS_2D.speedMax}
              slider="log"
              digits={2}
              unit="m/s"
              linked={constraint === 'fixedWavelength'}
              onChange={(value) => updateKinematic(selected, 'speed', value)}
            />
            <PhaseControl
              label="初相位 φ"
              value={selected.phase}
              onChange={(value) => updateKinematic(selected, 'phase', value)}
            />
            {reference && selectedPhaseDifference !== null ? (
              <PhaseControl
                label={`与 ${shortLabel(displayName(reference.name), 10)} 的相位差 Δφ`}
                value={selectedPhaseDifference}
                onChange={(delta) => updateKinematic(selected, 'phase', wrapPhase(reference.phase + delta))}
                quick={[0, 90, 180, 270]}
                showQuick
              />
            ) : (
              <Hint>要使用独立的相位差控制，需要至少两个启用中的波源。</Hint>
            )}
            <div className="derived-grid">
              <div>
                <span>k = 2π/λ</span>
                <strong>{fmt((2 * Math.PI) / selected.wavelength, 2)} rad/m</strong>
              </div>
              <div>
                <span>ω = 2πf</span>
                <strong>{fmt(2 * Math.PI * selected.frequency, 2)} rad/s</strong>
              </div>
              <div>
                <span>T = 1/f</span>
                <strong>{fmtPeriod(1 / selected.frequency)}</strong>
              </div>
              <div>
                <span>v = fλ</span>
                <strong>{fmt(selected.speed, 2)} m/s</strong>
              </div>
            </div>
            <div className="check-stack">
              <Checkbox
                checked={selected.enabled}
                onChange={(enabledValue) => updateMeta(selected.id, { enabled: enabledValue })}
                label="参与波场叠加"
              />
              <Checkbox
                checked={soloId === selected.id}
                onChange={(checked) => setSolo(checked ? selected.id : null)}
                label="单独查看此波源的波场"
              />
            </div>
          </Section>

          <Section eyebrow="MODEL" title="数学表达">
            <div className="formula-block">
              <Tex
                block
                latex={`\\psi_i(\\mathbf r,t)=A_i(R_i)\\cos\\!\\big(k_iR_i-\\omega_i t+\\varphi_i\\big)`}
              />
              <span className="formula-note">Rᵢ = |r − rᵢ|；kᵢ = 2π/λᵢ；ωᵢ = 2πfᵢ。</span>
            </div>
            <div className="formula-block">
              <Tex
                block
                latex={`A_i(R)=A_i\\left(\\frac{R_{\\rm ref}}{\\sqrt{R^2+R_{\\varepsilon}^2}}\\right)^{${fmt(attenuationPower, 2)}}`}
              />
              <span className="formula-note">
                p = {fmt(attenuationPower, 2)}（理想 p = 0，柱面波 p = 1/2）；R_ref = 1 m，Rε = {REGULARIZATION_RADIUS} m。
              </span>
            </div>
            <div className="formula-block">
              <Tex
                block
                latex={`\\psi(\\mathbf r,t)=\\sum_{i=1}^{${Math.max(1, enabled.length)}}\\psi_i(\\mathbf r,t)`}
              />
              <span className="formula-note">只对启用波源求和；线性叠加逐点成立。</span>
            </div>
          </Section>

          <div className="insight">
            <span className="eyebrow">OBSERVATION</span>
            <p>
              {!coherent
                ? '启用波源包含不同频率：不存在固定的静态干涉图样，全场图样随时间演化。'
                : enabled.length >= 2
                  ? '启用波源同频：节线与包络的空间位置固定，整体随 e^(−iωt) 振荡；把探针移到相长/相消区可直接读出包络比。'
                  : '当前只有一个启用波源；场图样随距离与衰减模型变化。'}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function DiffractionInspector() {
  const params = useLabStore((state) => state.diffraction);
  const precision = useLabStore((state) => state.settings.precision);
  const update = useLabStore((state) => state.updateDiffraction);
  const setDisplay = useLabStore((state) => state.setFieldDisplay);
  const grid = useLabStore((state) => state.field.display.grid);
  const profile = QUALITY_PROFILES[precision];
  const slitCount = diffractionSlitCount(params);
  const typeLabel = diffractionTypeLabel(params);
  const fresnel = fresnelNumber(params);
  const widthTheory = theoreticalCentralEnvelopeWidth(params);
  const spacingTheory = theoreticalFringeSpacing(params);

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>孔径衍射参数</h1>
      </div>

      <Section eyebrow="APERTURE" title="孔径结构" className="section-first">
        <Segmented
          ariaLabel="孔径类型"
          value={params.type}
          onChange={(type) => update({ type })}
          options={[
            { value: 'single', label: '单缝' },
            { value: 'double', label: '双缝' },
            { value: 'multiple', label: '多缝' },
          ]}
        />
        {params.type === 'multiple' ? (
          <div className="segmented-field">
            <span className="field-label">缝数 N</span>
            <Segmented
              ariaLabel="多缝缝数"
              value={String(params.slitCount)}
              onChange={(value) => update({ slitCount: Number(value) })}
              options={[3, 4, 5, 6].map((n) => ({
                value: String(n),
                label: String(n),
              }))}
            />
          </div>
        ) : null}
        <ParamControl
          label="缝宽 a"
          value={params.slitWidth}
          min={DIFFRACTION_LIMITS.slitWidthMin}
          max={DIFFRACTION_LIMITS.slitWidthMax}
          step={0.01}
          digits={2}
          unit="m"
          onChange={(value) => update({ slitWidth: value })}
          hint="中央主极大宽度 ∝ 1/a"
        />
        {params.type !== 'single' ? (
          <ParamControl
            label="缝间距 d"
            value={params.slitSpacing}
            min={Math.max(DIFFRACTION_LIMITS.slitSpacingMin, params.slitWidth + 0.05)}
            max={DIFFRACTION_LIMITS.slitSpacingMax}
            step={0.01}
            digits={2}
            unit="m"
            onChange={(value) => update({ slitSpacing: value })}
            hint="相邻主极大间距 ∝ 1/d"
          />
        ) : null}
        <Hint>
          当前 {typeLabel}，共 {slitCount} 条等宽开孔。孔径不是纹理：它的开孔区间直接决定次级惠更斯源的积分范围。
        </Hint>
      </Section>

      <Section eyebrow="INCIDENT WAVE" title="入射波">
        <ParamControl
          label="波长 λ"
          value={params.wavelength}
          min={DIFFRACTION_LIMITS.wavelengthMin}
          max={DIFFRACTION_LIMITS.wavelengthMax}
          step={0.005}
          digits={3}
          unit="m"
          onChange={(value) => update({ wavelength: value })}
          hint="衍射图样的空间尺度随 λ 增大"
        />
        <ParamControl
          label="频率 f"
          value={params.frequency}
          min={DIFFRACTION_LIMITS.frequencyMin}
          max={DIFFRACTION_LIMITS.frequencyMax}
          slider="log"
          digits={2}
          unit="Hz"
          onChange={(value) => update({ frequency: value })}
          hint="只改变时间相位与动画速度，稳态强度分布不随 f 改变"
        />
        <div className="derived-grid">
          <div>
            <span>v = fλ</span>
            <strong>{fmt(params.frequency * params.wavelength, 2)} m/s</strong>
          </div>
          <div>
            <span>T = 1/f</span>
            <strong>{fmtPeriod(1 / params.frequency)}</strong>
          </div>
        </div>
      </Section>

      <Section eyebrow="PROPAGATION" title="传播与观察">
        <ParamControl
          label="屏幕距离 L"
          value={params.screenDistance}
          min={DIFFRACTION_LIMITS.screenDistanceMin}
          max={DIFFRACTION_LIMITS.screenDistanceMax}
          step={0.05}
          digits={2}
          unit="m"
          onChange={(value) => update({ screenDistance: value })}
        />
        <div className="segmented-field">
          <span className="field-label">传播模型</span>
          <Segmented
            ariaLabel="传播近似"
            value={params.regime}
            onChange={(regime) => update({ regime })}
            options={[
              { value: 'near', label: '近场传播积分' },
              { value: 'far', label: '远场夫琅禾费' },
            ]}
          />
        </div>
        <div className="segmented-field">
          <span className="field-label">传播核</span>
          <Segmented
            ariaLabel="惠更斯-菲涅耳传播核"
            value={params.kernel}
            onChange={(kernel) => update({ kernel })}
            options={[
              { value: 'spherical', label: '球面 1/r' },
              { value: 'cylindrical', label: '柱面 1/√r' },
            ]}
          />
        </div>
        <Hint>
          {params.regime === 'far'
            ? '屏幕强度使用夫琅禾费核 exp(−ik s sinθ)；适用条件是孔径的菲涅耳数 F = a²/(λL) 较小。'
            : params.kernel === 'spherical'
              ? '近场屏幕强度使用惠更斯-菲涅耳传播积分，振幅因子为 1/r（球面核，默认按 U(P)=∫a(s)e^(ikr)/r ds）。'
              : '近场屏幕强度使用惠更斯-菲涅耳传播积分，振幅因子为 1/√r（二维截面柱面核）。'}
        </Hint>
        {params.kernel === 'spherical' ? (
          <Hint>
            球面核的场幅从孔径近端到远端跨数个量级。上方波场图使用 γ=0.4 的对称对比度压缩以便同时看清近端与远端；屏幕强度曲线不进行该显示变换。
          </Hint>
        ) : null}
        <div className="inline-readout">
          <span>菲涅耳数 F = a²/(λL)</span>
          <strong className={fresnel > 1 ? 'status-warn' : 'status-ok'}>{fmt(fresnel, 3)}</strong>
        </div>
        <div className="inline-readout">
          <span>中央包络宽度（远场理论）</span>
          <strong>{widthTheory === null ? '无零点' : `${fmt(widthTheory, 2)} m`}</strong>
        </div>
        <div className="inline-readout">
          <span>主极大几何间距（远场理论）</span>
          <strong>{slitCount < 2 || spacingTheory === null ? '—' : `${fmt(spacingTheory, 2)} m`}</strong>
        </div>
      </Section>

      <Section eyebrow="NUMERICS" title="数值网格">
        <div className="segmented-field">
          <span className="field-label">波场网格</span>
          <Segmented
            ariaLabel="衍射波场网格分辨率"
            value={grid}
            onChange={(value) => setDisplay({ grid: value })}
            options={[
              { value: 'low', label: '低' },
              { value: 'standard', label: '标准' },
              { value: 'high', label: '高' },
            ]}
          />
        </div>
        <Hint>
          全局精度为“{profile.label}”：每缝 {profile.diffractionFieldSamplesPerSlit} 个波场次级源，
          每缝 {profile.diffractionScreenSamplesPerSlit} 个屏幕积分点，屏幕共 {profile.diffractionScreenPoints} 个采样。
        </Hint>
      </Section>

      <Section eyebrow="MODEL" title="数学表达">
        <div className="formula-block">
          <Tex
            block
            latex={
              params.kernel === 'spherical'
                ? `U(P)=\\int_{\\text{aperture}} a(s)\\,\\frac{e^{ikr}}{\\sqrt{r^2+R_{\\varepsilon}^2}}\\,ds,\\qquad I(P)\\propto|U(P)|^2`
                : `U(P)=\\int_{\\text{aperture}} a(s)\\,\\frac{e^{ikr}}{\\sqrt{\\sqrt{r^2+R_{\\varepsilon}^2}}}\\,ds,\\qquad I(P)\\propto|U(P)|^2`
            }
          />
          <span className="formula-note">
            {params.kernel === 'spherical'
              ? `默认球面核 1/r；r 由 √(r² + Rε²) 正则化，Rε = ${REGULARIZATION_RADIUS} m。`
              : `二维柱面核 1/√r；r 由 √(r² + Rε²) 正则化，Rε = ${REGULARIZATION_RADIUS} m。`}
          </span>
        </div>
        <div className="formula-block">
          <Tex
            block
            latex={`U_{\\rm far}(\\theta)\\propto\\sum_j a_j e^{-iks_j\\sin\\theta}`}
          />
          <span className="formula-note">远场模式下屏幕强度采用该夫琅禾费离散核；近场使用上式的直接传播积分。</span>
        </div>
        <div className="formula-block">
          <Tex
            block
            latex={`\\psi(\\mathbf r,t)=\\mathrm{Re}\\big\\{U(\\mathbf r)e^{-i\\omega t}\\big\\},\\qquad \\omega=2\\pi f`}
          />
          <span className="formula-note">衍射波场由 U 与共同时间相位 e^(−iωt) 振荡；屏幕强度取自稳态复振幅。</span>
        </div>
      </Section>
    </div>
  );
}
