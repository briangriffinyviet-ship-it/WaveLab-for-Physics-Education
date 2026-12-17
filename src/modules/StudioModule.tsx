import { OneDPlot } from '../canvases/OneDPlot';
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
  FIELD_GRID_DIMENSIONS,
  FIELD_WORLD,
  MAX_STUDIO_OBJECTS,
  MODULES,
  WAVE_1D_X_EXTENT,
  WAVE_LIMITS_1D,
  WAVE_LIMITS_2D,
} from '../physics/config';
import { areFrequenciesCoherent } from '../physics/wave1d';
import { radToDeg, wrapPhase } from '../physics/math';
import type {
  FieldView,
  GridResolution,
  StudioObject,
  StudioObject1D,
  StudioObject2D,
  View1D,
} from '../physics/types';
import { PRESETS } from '../state/presets';
import { useLabStore } from '../state/store';
import { displayName, fmt } from '../utils/format';

const TOOL_OPTIONS: Array<{ value: 'select' | 'add' | 'probe'; label: string }> = [
  { value: 'select', label: '选择 / 移动' },
  { value: 'add', label: '点击添加点源' },
  { value: 'probe', label: '测量点' },
];

function isOneD(object: StudioObject): object is StudioObject1D {
  return object.type === 'wave1d';
}

function isTwoD(object: StudioObject): object is StudioObject2D {
  return object.type === 'point2d';
}

function objectTypeLabel(object: StudioObject): string {
  return object.type === 'wave1d' ? '一维行波' : '二维点源';
}

function objectMeta(object: StudioObject): string {
  if (object.type === 'wave1d') {
    return `${fmt(object.frequency, 2)} Hz · A ${fmt(object.amplitude, 2)} m · x₀ ${fmt(object.x0, 1)} m`;
  }
  return `${fmt(object.frequency, 2)} Hz · (${fmt(object.x, 1)}, ${fmt(object.y, 1)}) m`;
}

function SceneReadout() {
  const studio = useLabStore((state) => state.studio);
  const objects = studio.objects;
  const oneD = objects.filter(isOneD);
  const twoD = objects.filter(isTwoD);
  const selected = objects.find((object) => object.id === studio.selectedId) ?? null;

  return (
    <ReadoutStrip
      footer={
        <span>
          {oneD.length > 0 && twoD.length > 0
            ? '一维行波与二维点源共享全局时钟，但分别由各自波动方程求值：y(x,t) 与 ψ(x,y,t) 不会跨维度相加。'
            : oneD.length > 0
              ? '当前场景是一维行波叠加；拖动标记或修改任一参数，合成曲线立即重算。'
              : twoD.length > 0
                ? '当前场景是二维点源干涉；点击“探测 / 添加”工具可编辑探针位置与新增点源。'
                : '场景为空。向场景加入一维行波或二维点源。'}
        </span>
      }
      items={[
        { label: '对象', value: `${objects.length} / ${MAX_STUDIO_OBJECTS}` },
        { label: '一维', value: String(oneD.length) },
        { label: '二维', value: String(twoD.length) },
        {
          label: '约束',
          value: studio.constraint === 'fixedSpeed' ? '固定波速' : '固定波长',
        },
        {
          label: '选中',
          value: selected ? displayName(selected.name, '未命名') : '—',
        },
        { label: '类型', value: selected ? objectTypeLabel(selected) : '—' },
        {
          label: 'f',
          value: selected ? `${fmt(selected.frequency, 2)} Hz` : '—',
        },
        {
          label: 'A',
          value: selected ? `${fmt(selected.amplitude, 2)} m` : '—',
        },
      ]}
    />
  );
}

function SavedScenesPanel() {
  const savedScenes = useLabStore((state) => state.savedScenes);
  const load = useLabStore((state) => state.loadStudioScene);
  const remove = useLabStore((state) => state.deleteStudioScene);

  return (
    <div className="saved-scenes">
      <div className="sidebar-section-title">
        <span className="eyebrow">SAVED SCENES</span>
        <span>{savedScenes.length}</span>
      </div>
      {savedScenes.length === 0 ? (
        <div className="empty-list">还没有保存的场景。保存后会写入浏览器本地存储。</div>
      ) : (
        <div className="saved-list">
          {savedScenes.map((scene) => (
            <div className="saved-row" key={scene.id}>
              <button type="button" className="saved-main" onClick={() => load(scene.id)} title="载入并继续编辑">
                <span className="saved-name">{scene.name}</span>
                <span className="saved-meta">
                  {scene.objects.length} 对象 · {new Date(scene.createdAt).toLocaleDateString('zh-CN')}
                </span>
              </button>
              <IconButton
                icon="trash"
                label={`删除场景 ${scene.name}`}
                size={13}
                className="row-action"
                onClick={() => remove(scene.id)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StudioLibrary() {
  return (
    <div className="preset-library">
      <div className="library-head">
        <div>
          <span className="eyebrow">TEACHING PRESETS</span>
          <h2>从可编辑的实验开始</h2>
        </div>
        <p>每个预设都是真实的参数组，不会锁住任何滑块或交互；载入后可在对应模块继续探索。</p>
      </div>
      <div className="preset-grid">
        {PRESETS.map((preset, index) => {
          const target = MODULES.find((module) => module.id === preset.targetModule);
          return (
            <article className="preset-card" key={preset.id}>
              <div className="preset-top">
                <span className="preset-number">{String(index + 1).padStart(2, '0')}</span>
                <span className="preset-category">{preset.category}</span>
              </div>
              <h3>{preset.title}</h3>
              <p>{preset.summary}</p>
              <div className="preset-bottom">
                <span className="preset-target">→ {target?.shortTitle ?? preset.targetModule}</span>
                <Button size="sm" onClick={preset.apply}>
                  载入并编辑
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function StudioModule() {
  const studio = useLabStore((state) => state.studio);
  const setTab = useLabStore((state) => state.setStudioTab);
  const setDisplay = useLabStore((state) => state.setStudioDisplay);
  const add1D = useLabStore((state) => state.addStudio1D);
  const add2D = useLabStore((state) => state.addStudio2D);
  const oneD = studio.objects.filter(isOneD);
  const twoD = studio.objects.filter(isTwoD);
  const limitReached = studio.objects.length >= MAX_STUDIO_OBJECTS;

  return (
    <div className="module-shell">
      <div className="subtab-bar" role="tablist" aria-label="综合实验工作区">
        <button
          type="button"
          role="tab"
          aria-selected={studio.tab === 'compose'}
          className={`subtab ${studio.tab === 'compose' ? 'is-active' : ''}`}
          onClick={() => setTab('compose')}
        >
          <span className="subtab-index">A</span>
          自由合成
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studio.tab === 'library'}
          className={`subtab ${studio.tab === 'library' ? 'is-active' : ''}`}
          onClick={() => setTab('library')}
        >
          <span className="subtab-index">B</span>
          预设实验
        </button>
        <div className="subtab-meta">
          {studio.tab === 'compose'
            ? `${oneD.length} 一维 · ${twoD.length} 二维 · 共同时间基准`
            : `${PRESETS.length} 个真实参数预设`}
        </div>
      </div>

      {studio.tab === 'library' ? (
        <StudioLibrary />
      ) : (
        <>
          <div className="stage-toolbar">
            <div className="toolbar-group">
              <Button size="sm" icon="plus" onClick={add1D} disabled={limitReached}>
                一维行波
              </Button>
              <Button size="sm" icon="plus" onClick={add2D} disabled={limitReached}>
                二维点源
              </Button>
            </div>
            {twoD.length > 0 ? (
              <div className="toolbar-group">
                <span className="toolbar-label">二维工具</span>
                <Segmented
                  ariaLabel="二维场景编辑工具"
                  value={studio.display2D.tool}
                  onChange={(tool) =>
                    setDisplay(tool === 'probe' ? { tool, showProbe: true } : { tool })
                  }
                  options={TOOL_OPTIONS}
                />
              </div>
            ) : null}
            <div className="toolbar-meta">
              <span className="toolbar-count">
                {oneD.length + twoD.length} / {MAX_STUDIO_OBJECTS}
              </span>
            </div>
          </div>

          <div className="stage stage-flat">
            {oneD.length === 0 && twoD.length === 0 ? (
              <div className="studio-empty">
                <span className="eyebrow">COMPOSER</span>
                <strong>空白场景</strong>
                <span>添加任意数量的一维行波或二维点源。所有对象共享同一个全局时钟。</span>
                <div className="studio-empty-actions">
                  <Button icon="plus" onClick={add1D} disabled={limitReached}>
                    添加一维行波
                  </Button>
                  <Button icon="plus" onClick={add2D} disabled={limitReached}>
                    添加二维点源
                  </Button>
                </div>
              </div>
            ) : (
              <div className={`studio-panes ${oneD.length > 0 && twoD.length > 0 ? 'is-split' : ''}`}>
                {oneD.length > 0 ? (
                  <section className={`studio-pane ${twoD.length === 0 ? 'is-single' : ''}`}>
                    <header className="pane-head">
                      <span className="pane-title">一维行波叠加</span>
                      <span className="pane-meta">y(x,t) · {oneD.length} 源</span>
                    </header>
                    <OneDPlot
                      sources={oneD}
                      selectedId={studio.selectedId}
                      view={studio.view1D}
                      onSelect={(id) => id && useLabStore.getState().selectStudioObject(id)}
                      onMove={(id, x0) => useLabStore.getState().updateStudioMeta(id, { x0 })}
                    />
                  </section>
                ) : null}
                {twoD.length > 0 ? (
                  <section className={`studio-pane ${oneD.length === 0 ? 'is-single' : ''}`}>
                    <header className="pane-head">
                      <span className="pane-title">二维点波源场</span>
                      <span className="pane-meta">ψ(x,y,t) · {twoD.length} 源</span>
                    </header>
                    <WaveFieldPlot
                      sources={twoD}
                      selectedId={studio.selectedId}
                      probe={studio.probe}
                      display={studio.display2D}
                      attenuation={studio.attenuation}
                      customAttenuation={studio.customAttenuation}
                      onSelect={(id) => useLabStore.getState().selectStudioObject(id)}
                      onMove={(id, x, y) =>
                        useLabStore.getState().updateStudioMeta(id, { x, y })
                      }
                      onAdd={(x, y) => useLabStore.getState().addStudio2DAt(x, y)}
                      onProbe={(x, y) => useLabStore.getState().setStudioProbe(x, y)}
                    />
                  </section>
                ) : null}
              </div>
            )}
          </div>
          <SceneReadout />
        </>
      )}
    </div>
  );
}

export function StudioSidebar() {
  const studio = useLabStore((state) => state.studio);
  const add1D = useLabStore((state) => state.addStudio1D);
  const add2D = useLabStore((state) => state.addStudio2D);
  const duplicate = useLabStore((state) => state.duplicateStudioObject);
  const remove = useLabStore((state) => state.removeStudioObject);
  const editMeta = useLabStore((state) => state.updateStudioMeta);
  const select = useLabStore((state) => state.selectStudioObject);
  const save = useLabStore((state) => state.saveStudioScene);
  const setName = useLabStore((state) => state.setStudioSceneName);
  const selected = studio.objects.find((object) => object.id === studio.selectedId) ?? null;
  const limitReached = studio.objects.length >= MAX_STUDIO_OBJECTS;

  if (studio.tab === 'library') {
    const categories = PRESETS.reduce<Record<string, number>>((acc, preset) => {
      acc[preset.category] = (acc[preset.category] ?? 0) + 1;
      return acc;
    }, {});
    return (
      <div className="context-panel">
        <div className="context-head">
          <div>
            <span className="eyebrow">PRESET LIBRARY</span>
            <h2>实验预设</h2>
          </div>
          <span className="context-count">{PRESETS.length} 个</span>
        </div>
        <Hint>
          每个预设会切换到对应实验模块并载入真实参数。载入后所有控件与画布交互仍然有效，不会锁定。
        </Hint>
        <div className="category-summary">
          {Object.entries(categories).map(([category, count]) => (
            <div key={category}>
              <span>{category}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
        <SavedScenesPanel />
      </div>
    );
  }

  return (
    <div className="context-panel">
      <div className="context-head">
        <div>
          <span className="eyebrow">SCENE OBJECTS</span>
          <h2>场景对象</h2>
        </div>
        <span className="context-count">{studio.objects.length} / {MAX_STUDIO_OBJECTS}</span>
      </div>
      <div className="context-actions">
        <Button size="sm" icon="plus" onClick={add1D} disabled={limitReached}>
          一维行波
        </Button>
        <Button size="sm" icon="plus" onClick={add2D} disabled={limitReached}>
          二维点源
        </Button>
      </div>
      <div className="source-list">
        {studio.objects.length === 0 ? (
          <div className="empty-list">场景为空。添加一维行波或二维点源。</div>
        ) : null}
        {studio.objects.map((object) => (
          <SourceRow
            key={object.id}
            color={object.color}
            name={object.name}
            meta={objectMeta(object)}
            selected={object.id === studio.selectedId}
            active={object.enabled}
            enabled={object.enabled}
            onSelect={() => select(object.id)}
            onToggleEnabled={() => editMeta(object.id, { enabled: !object.enabled })}
            visible={object.type === 'wave1d' ? object.visible : undefined}
            onToggleVisible={
              object.type === 'wave1d'
                ? () => editMeta(object.id, { visible: !object.visible })
                : undefined
            }
          />
        ))}
      </div>
      <div className="context-actions">
        <Button
          size="sm"
          icon="copy"
          onClick={() => selected && duplicate(selected.id)}
          disabled={!selected || limitReached}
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

      <div className="scene-save">
        <TextField
          label="场景名称"
          value={studio.sceneName}
          maxLength={36}
          onChange={setName}
          placeholder="例如：双源 + 两个行波"
        />
        <Button
          icon="save"
          className="full-width"
          onClick={save}
          disabled={studio.objects.length === 0}
          title={studio.objects.length === 0 ? '场景为空，无法保存' : '保存到浏览器本地存储'}
        >
          保存当前场景
        </Button>
        <Hint>同名场景会覆盖更新；场景数组保存在本机 localStorage，不依赖网络。</Hint>
      </div>
      <SavedScenesPanel />
    </div>
  );
}

const ONE_D_VIEW_OPTIONS: Array<{ value: View1D['individualMode']; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'selected', label: '仅所选' },
  { value: 'none', label: '不显示' },
];

const STUDIO_FIELD_VIEWS: Array<{ value: FieldView; label: string }> = [
  { value: 'diverging', label: '发散' },
  { value: 'grayscale', label: '灰度' },
  { value: 'intensity', label: '强度' },
  { value: 'envelope', label: '包络' },
];

function studioPhaseTex(radians: number, angleUnit: 'deg' | 'rad'): string {
  const value = wrapPhase(radians);
  return angleUnit === 'deg'
    ? `${fmt(radToDeg(value), 1)}^{\\circ}`
    : `${fmt(value, 2)}\\,\\text{rad}`;
}

function StudioObjectFormula({
  object,
  angleUnit,
  studio,
}: {
  object: StudioObject;
  angleUnit: 'deg' | 'rad';
  studio: ReturnType<typeof useLabStore.getState>['studio'];
}) {
  if (object.type === 'wave1d') {
    const k = (2 * Math.PI) / object.wavelength;
    const omega = 2 * Math.PI * object.frequency;
    const shift =
      object.x0 >= 0
        ? `x - ${fmt(object.x0, 2)}`
        : `x + ${fmt(Math.abs(object.x0), 2)}`;
    return (
      <Tex
        block
        latex={`y_i(x,t)=${fmt(object.amplitude, 2)}\\cos\\!\\Big(${object.direction === 1 ? '' : '-'}${fmt(k, 3)}\\big(${shift}\\big)-${fmt(omega, 3)}t+${studioPhaseTex(object.phase, angleUnit)}\\Big)`}
      />
    );
  }
  const k = (2 * Math.PI) / object.wavelength;
  const omega = 2 * Math.PI * object.frequency;
  const exponent =
    studio.attenuation === 'cylindrical'
      ? 0.5
      : studio.attenuation === 'custom'
        ? studio.customAttenuation
        : 0;
  return (
    <div className="formula-block">
      <Tex
        block
        latex={`\\psi_i(\\mathbf r,t)=A_i(R)\\cos\\!\\big(${fmt(k, 3)}R-${fmt(omega, 3)}t+${studioPhaseTex(object.phase, angleUnit)}\\big)`}
      />
      <Tex
        block
        latex={`A_i(R)=${fmt(object.amplitude, 2)}\\left(\\frac{1}{\\sqrt{R^2+R_{\\varepsilon}^2}}\\right)^{${fmt(exponent, 2)}}`}
      />
    </div>
  );
}

export function StudioInspector() {
  const studio = useLabStore((state) => state.studio);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const select = useLabStore((state) => state.selectStudioObject);
  const editKinematic = useLabStore((state) => state.editStudioKinematic);
  const editMeta = useLabStore((state) => state.updateStudioMeta);
  const duplicate = useLabStore((state) => state.duplicateStudioObject);
  const remove = useLabStore((state) => state.removeStudioObject);
  const setConstraint = useLabStore((state) => state.setStudioConstraint);
  const setAttenuation = useLabStore((state) => state.setStudioAttenuation);
  const setCustomAttenuation = useLabStore((state) => state.setStudioCustomAttenuation);
  const setView1D = useLabStore((state) => state.setStudioView1D);
  const setDisplay = useLabStore((state) => state.setStudioDisplay);
  const objects = studio.objects;
  const selected = objects.find((object) => object.id === studio.selectedId) ?? null;
  const oneD = objects.filter(isOneD);
  const twoD = objects.filter(isTwoD);
  const coherent2D = areFrequenciesCoherent(twoD);

  if (studio.tab === 'library') {
    const categoryCounts = PRESETS.reduce<Record<string, number>>((acc, preset) => {
      acc[preset.category] = (acc[preset.category] ?? 0) + 1;
      return acc;
    }, {});
    const targetModules = Array.from(
      new Map(
        PRESETS.map((preset) => [
          preset.targetModule,
          MODULES.find((module) => module.id === preset.targetModule)?.shortTitle ?? preset.targetModule,
        ]),
      ).entries(),
    );
    return (
      <div className="inspector-content">
        <div className="inspector-head">
          <span className="eyebrow">PRESET LIBRARY</span>
          <h1>预设使用方法</h1>
        </div>
        <Section eyebrow="HOW IT WORKS" title="载入并继续编辑" className="section-first">
          <Hint>
            点击“载入并编辑”会切换到该预设所属的实验模块，时间重置为 0。预设只写入一组初始参数，之后的任何滑块、数字输入与画布交互都照常工作。
          </Hint>
          <div className="category-summary">
            {Object.entries(categoryCounts).map(([category, count]) => (
              <div key={category}>
                <span>{category}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
          <div className="inline-readout">
            <span>目标模块</span>
            <strong>{targetModules.map(([, title]) => title).join(' / ')}</strong>
          </div>
        </Section>
        <Section eyebrow="SCENES" title="保存自己的场景">
          <Hint>
            在“自由合成”页混合一维行波与二维点源，然后使用左侧的“保存当前场景”。场景名称、对象参数、显示方式与衰减设置都会保存到本机浏览器。
          </Hint>
        </Section>
        <div className="insight">
          <span className="eyebrow">NOTE</span>
          <p>预设是教学入口，不是只读演示。它们不会改变全局时钟倍率、精度或角度单位。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>综合实验参数</h1>
      </div>

      {!selected ? (
        <div className="empty-inspector">
          <span className="eyebrow">NO OBJECT</span>
          <p>场景中还没有选中的对象。在左侧列表里选择一个对象，或在画布上点击标记。</p>
        </div>
      ) : (
        <>
          <div className="object-head">
            <span className="object-swatch" style={{ background: selected.color }} />
            <div className="object-name">
              <span className="eyebrow">{objectTypeLabel(selected)}</span>
              <strong>{displayName(selected.name)}</strong>
            </div>
            <div className="object-actions">
              <IconButton
                icon="copy"
                label="复制对象"
                disabled={objects.length >= MAX_STUDIO_OBJECTS}
                onClick={() => duplicate(selected.id)}
              />
              <IconButton icon="trash" label="删除对象" onClick={() => remove(selected.id)} />
            </div>
          </div>
          <div className="field-block">
            <TextField
              label="对象名称"
              value={selected.name}
              maxLength={36}
              onChange={(name) => editMeta(selected.id, { name })}
              placeholder="给这个对象命名"
            />
          </div>
          {objects.length > 1 ? (
            <div className="wave-tabs" role="tablist" aria-label="场景对象">
              {objects.map((object) => (
                <button
                  key={object.id}
                  type="button"
                  role="tab"
                  aria-selected={object.id === selected.id}
                  className={`chip ${object.id === selected.id ? 'is-active' : ''}`}
                  onClick={() => select(object.id)}
                >
                  {displayName(object.name, objectTypeLabel(object))}
                </button>
              ))}
            </div>
          ) : null}

          <Section eyebrow="OBJECT" title={selected.type === 'wave1d' ? '一维行波参数' : '二维点源参数'} className="section-first">
            <ParamControl
              label="振幅 A"
              value={selected.amplitude}
              min={0}
              max={selected.type === 'wave1d' ? AMPLITUDE_LIMITS.oneD.max : AMPLITUDE_LIMITS.twoD.max}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => editKinematic(selected.id, 'amplitude', value)}
            />
            <ParamControl
              label="频率 f"
              value={selected.frequency}
              min={selected.type === 'wave1d' ? WAVE_LIMITS_1D.fMin : WAVE_LIMITS_2D.fMin}
              max={selected.type === 'wave1d' ? WAVE_LIMITS_1D.fMax : WAVE_LIMITS_2D.fMax}
              slider="log"
              digits={2}
              unit="Hz"
              onChange={(value) => editKinematic(selected.id, 'frequency', value)}
              linked={studio.constraint === 'fixedSpeed'}
            />
            <ParamControl
              label="波长 λ"
              value={selected.wavelength}
              min={selected.type === 'wave1d' ? WAVE_LIMITS_1D.lambdaMin : WAVE_LIMITS_2D.lambdaMin}
              max={selected.type === 'wave1d' ? WAVE_LIMITS_1D.lambdaMax : WAVE_LIMITS_2D.lambdaMax}
              slider="log"
              digits={2}
              unit="m"
              onChange={(value) => editKinematic(selected.id, 'wavelength', value)}
              linked={studio.constraint === 'fixedSpeed'}
            />
            <ParamControl
              label="波速 v"
              value={selected.speed}
              min={selected.type === 'wave1d' ? WAVE_LIMITS_1D.speedMin : WAVE_LIMITS_2D.speedMin}
              max={selected.type === 'wave1d' ? WAVE_LIMITS_1D.speedMax : WAVE_LIMITS_2D.speedMax}
              slider="log"
              digits={2}
              unit="m/s"
              onChange={(value) => editKinematic(selected.id, 'speed', value)}
              linked={studio.constraint === 'fixedWavelength'}
            />
            <PhaseControl
              label="初相位 φ"
              value={selected.phase}
              onChange={(value) => editKinematic(selected.id, 'phase', value)}
            />
            {selected.type === 'wave1d' ? (
              <>
                <ParamControl
                  label="波源位置 x₀"
                  value={selected.x0}
                  min={-WAVE_1D_X_EXTENT + 0.05}
                  max={WAVE_1D_X_EXTENT - 0.05}
                  step={0.05}
                  digits={2}
                  unit="m"
                  onChange={(value) => editMeta(selected.id, { x0: value })}
                />
                <div className="segmented-field">
                  <span className="field-label">传播方向</span>
                  <Segmented
                    ariaLabel="一维对象传播方向"
                    value={selected.direction === 1 ? 'positive' : 'negative'}
                    onChange={(value) =>
                      editMeta(selected.id, { direction: value === 'positive' ? 1 : -1 })
                    }
                    options={[
                      { value: 'positive', label: '+x' },
                      { value: 'negative', label: '−x' },
                    ]}
                  />
                </div>
              </>
            ) : (
              <>
                <ParamControl
                  label="X 坐标"
                  value={selected.x}
                  min={FIELD_WORLD.xMin + 0.15}
                  max={FIELD_WORLD.xMax - 0.15}
                  step={0.05}
                  digits={2}
                  unit="m"
                  onChange={(value) => editMeta(selected.id, { x: value })}
                />
                <ParamControl
                  label="Y 坐标"
                  value={selected.y}
                  min={FIELD_WORLD.yMin + 0.15}
                  max={FIELD_WORLD.yMax - 0.15}
                  step={0.05}
                  digits={2}
                  unit="m"
                  onChange={(value) => editMeta(selected.id, { y: value })}
                />
              </>
            )}
            <div className="check-stack">
              <Checkbox
                checked={selected.enabled}
                onChange={(enabled) => editMeta(selected.id, { enabled })}
                label="参与该系统内的叠加"
              />
              {selected.type === 'wave1d' ? (
                <Checkbox
                  checked={selected.visible}
                  onChange={(visible) => editMeta(selected.id, { visible })}
                  label="显示独立波形"
                />
              ) : null}
            </div>
          </Section>
        </>
      )}

      <Section eyebrow="POLICY" title="场景约束">
        <Segmented
          ariaLabel="场景运动学约束"
          value={studio.constraint}
          onChange={setConstraint}
          options={[
            { value: 'fixedSpeed', label: '固定波速' },
            { value: 'fixedWavelength', label: '固定波长' },
          ]}
        />
        <Hint>
          约束分别作用于场景内每个一维与二维对象，始终满足 v = fλ；它不会把不同对象的速度强制设为同一值。
        </Hint>
      </Section>

      {oneD.length > 0 ? (
        <Section eyebrow="1D VIEW" title="一维场显示">
          <div className="segmented-field">
            <span className="field-label">独立波</span>
            <Segmented
              ariaLabel="场景一维独立波显示"
              value={studio.view1D.individualMode}
              onChange={(individualMode) => setView1D({ individualMode })}
              options={ONE_D_VIEW_OPTIONS}
            />
          </div>
          <div className="check-stack">
            <Checkbox checked={studio.view1D.showSum} onChange={(showSum) => setView1D({ showSum })} label="合成波" />
            <Checkbox checked={studio.view1D.showPositions} onChange={(showPositions) => setView1D({ showPositions })} label="波源位置" />
            <Checkbox checked={studio.view1D.showPhase} onChange={(showPhase) => setView1D({ showPhase })} label="相位信息" />
            <Checkbox checked={studio.view1D.showEnvelope} onChange={(showEnvelope) => setView1D({ showEnvelope })} label="静态包络（同频时）" />
          </div>
        </Section>
      ) : null}

      {twoD.length > 0 ? (
        <Section eyebrow="2D FIELD" title="二维场显示与衰减">
          <div className="segmented-field">
            <span className="field-label">场量</span>
            <Segmented
              ariaLabel="场景二维场量"
              value={studio.display2D.view}
              onChange={(view) => setDisplay({ view })}
              options={STUDIO_FIELD_VIEWS.map((option) => ({
                ...option,
                disabled: option.value === 'envelope' && !coherent2D,
                title: option.value === 'envelope' && !coherent2D ? '需要启用中的二维点源同频' : undefined,
              }))}
            />
          </div>
          <div className="segmented-field">
            <span className="field-label">网格</span>
            <Segmented
              ariaLabel="场景二维网格"
              value={studio.display2D.grid}
              onChange={(grid) => setDisplay({ grid })}
              options={[
                { value: 'low', label: '低' },
                { value: 'standard', label: '标准' },
                { value: 'high', label: '高' },
              ]}
            />
          </div>
          <div className="check-stack">
            <Checkbox
              checked={studio.display2D.showContours}
              onChange={(showContours) => setDisplay({ showContours })}
              label="节线 / 腹线等值线"
            />
            <Checkbox
              checked={studio.display2D.showMarkers}
              onChange={(showMarkers) => setDisplay({ showMarkers })}
              label="显示波源标记"
            />
            <Checkbox
              checked={studio.display2D.showProbe}
              onChange={(showProbe) => setDisplay({ showProbe })}
              label="显示探针 P"
            />
          </div>
          <div className="segmented-field">
            <span className="field-label">衰减</span>
            <Segmented
              ariaLabel="场景二维衰减"
              value={studio.attenuation}
              onChange={setAttenuation}
              options={[
                { value: 'none', label: '理想' },
                { value: 'cylindrical', label: '1/√R' },
                { value: 'custom', label: '自定义' },
              ]}
            />
          </div>
          {studio.attenuation === 'custom' ? (
            <ParamControl
              label="衰减指数 p"
              value={studio.customAttenuation}
              min={0}
              max={1.5}
              step={0.01}
              digits={2}
              onChange={setCustomAttenuation}
            />
          ) : null}
          <Hint>
            网格 {FIELD_GRID_DIMENSIONS[studio.display2D.grid as GridResolution].nx} × {FIELD_GRID_DIMENSIONS[studio.display2D.grid as GridResolution].ny}；
            二维点源按 ψᵢ = Aᵢ(R)cos(kᵢR−ωᵢt+φᵢ) 独立求值后叠加。
          </Hint>
        </Section>
      ) : null}

      {selected ? (
        <Section eyebrow="MODEL" title="数学表达">
          <div className="formula-block">
            <StudioObjectFormula object={selected} angleUnit={angleUnit} studio={studio} />
          </div>
          <div className="formula-block">
            {oneD.length > 0 ? (
              <Tex block latex={`y(x,t)=\\sum_{i\\in 1D} y_i(x,t)`} />
            ) : null}
            {twoD.length > 0 ? (
              <Tex block latex={`\\psi(\\mathbf r,t)=\\sum_{i\\in 2D}\\psi_i(\\mathbf r,t)`} />
            ) : null}
            <span className="formula-note">
              两类场分别按自己的变量与方程求值，不会跨维度求和；所有时间因子共用同一个全局时钟 t。
            </span>
          </div>
        </Section>
      ) : null}

      <div className="insight">
        <span className="eyebrow">OBSERVATION</span>
        <p>
          {oneD.length > 0 && twoD.length > 0
            ? '当前是混合场景：一维行波与二维点源同时可见、共享时间，但分别遵循一维与二维波动模型。'
            : '场景中的对象全部参与各自系统的叠加；停用的对象不贡献，隐藏只影响一维独立波形的显示。每次编辑都会立即重算对应的场。'}
        </p>
      </div>
    </div>
  );
}
