import { useMemo } from 'react';
import { BeatsCanvas } from '../canvases/BeatsCanvas';
import { StandingCanvas } from '../canvases/StandingCanvas';
import {
  Button,
  Checkbox,
  Hint,
  ParamControl,
  PhaseControl,
  ReadoutStrip,
  Section,
  Segmented,
} from '../components/controls';
import { Icon } from '../components/Icon';
import { SourceRow } from '../components/SourceRow';
import { Tex } from '../components/Tex';
import {
  AMPLITUDE_LIMITS,
  BEAT_FREQ_RANGE,
  MAX_BEAT_WAVES,
  QUALITY_PROFILES,
  STANDING_LIMITS,
} from '../physics/config';
import {
  analyzeBeats,
  beatPairInfo,
  effectiveBeatWindow,
} from '../physics/beats';
import { standingAnalysis } from '../physics/standing';
import type { BeatWave, StandingWave } from '../physics/types';
import { useLabStore } from '../state/store';
import { fmt, fmtPeriod, fmtTime } from '../utils/format';

const STANDING_COLORS = ['#7ca6c2', '#d0a56c'];

function standingMeta(wave: StandingWave): string {
  return `${fmt(wave.frequency, 2)} Hz · λ ${fmt(wave.wavelength, 2)} m · ${wave.direction === 1 ? '+x' : '−x'}`;
}

function beatMeta(wave: BeatWave): string {
  return `${fmt(wave.frequency, 2)} Hz · A ${fmt(wave.amplitude, 2)} m`;
}

function conditionLabel(key: keyof ReturnType<typeof standingAnalysis>['conditions']): string {
  switch (key) {
    case 'equalAmplitude':
      return '两列振幅相等';
    case 'equalFrequency':
      return '两列频率相等';
    case 'equalWavelength':
      return '两列波长相等';
    case 'oppositeDirections':
      return '传播方向相反';
    default:
      return '振幅不为零';
  }
}

function StandingsReadout() {
  const standing = useLabStore((state) => state.standing);
  const analysis = useMemo(
    () => standingAnalysis(standing.a, standing.b, STANDING_LIMITS.xExtent),
    [standing.a, standing.b],
  );

  const nodeText = analysis.stable
    ? analysis.perfectNodePositions
        .slice(0, 6)
        .map((value) => fmt(value, 2))
        .join(' / ')
    : '条件不满足时无标准波节';

  return (
    <ReadoutStrip
      footer={
        <span>
          {analysis.stable
            ? `波节 x (m)：${nodeText}${analysis.perfectNodePositions.length > 6 ? ' …' : ''}；波腹间距与波节间距均为 λ/2。`
            : '等幅、同频、同波长、反向传播四个条件未同时满足：当前显示真实一般叠加，不根据标准驻波公式标注节点。'}
        </span>
      }
      items={[
        { label: '状态', value: analysis.stable ? '稳定驻波' : '一般叠加', tone: analysis.stable ? 'ok' : 'warm' },
        { label: '波节', value: String(analysis.perfectNodePositions.length) },
        { label: '波腹', value: String(analysis.antinodePositions.length) },
        {
          label: '节点间距',
          value: analysis.stable ? `${fmt(analysis.nodeSpacing, 2)} m` : '—',
        },
        {
          label: '包络峰值',
          value: analysis.stable ? `${fmt(analysis.envelopePeak, 2)} m` : '—',
        },
        { label: 'f', value: `${fmt(standing.a.frequency, 2)} Hz` },
        { label: 'λ', value: `${fmt(standing.a.wavelength, 2)} m` },
        { label: 'v', value: `${fmt(standing.a.frequency * standing.a.wavelength, 2)} m/s` },
      ]}
    />
  );
}

function BeatReadout() {
  const beats = useLabStore((state) => state.beats);
  const time = useLabStore((state) => state.clock.time);
  const windowSec = useMemo(
    () => effectiveBeatWindow(beats.waves, beats.autoWindow, beats.windowSec),
    [beats.autoWindow, beats.windowSec, beats.waves],
  );
  const analysis = analyzeBeats(beats.waves, time);
  const hasBeat = analysis.beatFrequency > 1e-9;

  return (
    <ReadoutStrip
      footer={
        <span>
          {!hasBeat
            ? '所有拍波频率相同：没有慢变包络（拍频为 0）。改变任一频率即可看到拍频出现。'
            : beats.waves.length === 2 && Math.abs(beats.waves[0].amplitude - beats.waves[1].amplitude) < 1e-9
              ? '等幅双波：包络为 |2A cos(πΔf t + Δφ/2)|；当前读数由解析信号实时计算。'
              : '多频叠加：显示的是解析信号包络 |Σ Aᵢe^(i(2πfᵢt+φᵢ))|，最小频差给出现象的主拍频。'}
        </span>
      }
      items={[
        {
          label: '拍频',
          value: hasBeat ? `${fmt(analysis.beatFrequency, 2)} Hz` : '—',
          tone: 'accent',
        },
        {
          label: '拍周期',
          value: hasBeat ? fmtPeriod(analysis.beatPeriod) : '—',
        },
        { label: '当前位移 y', value: `${fmt(analysis.value, 3)} m` },
        { label: '当前包络', value: `${fmt(analysis.envelope, 3)} m` },
        { label: '显示窗口', value: fmtTime(windowSec) },
        { label: '频差范围', value: `${fmt(analysis.frequencySpread, 2)} Hz` },
        { label: '拍波数', value: `${beats.waves.length} / ${MAX_BEAT_WAVES}` },
      ]}
    />
  );
}

export function StandingModule() {
  const standingMode = useLabStore((state) => state.standingMode);
  const setStandingMode = useLabStore((state) => state.setStandingMode);
  const standing = useLabStore((state) => state.standing);
  const beats = useLabStore((state) => state.beats);
  const setStandingView = useLabStore((state) => state.setStandingView);
  const setBeatsView = useLabStore((state) => state.setBeatsView);
  const setBeatsAutoWindow = useLabStore((state) => state.setBeatsAutoWindow);

  const stable = standingAnalysis(standing.a, standing.b, STANDING_LIMITS.xExtent).stable;

  return (
    <div className="module-shell">
      <div className="subtab-bar" role="tablist" aria-label="驻波与拍实验类型">
        <button
          type="button"
          role="tab"
          aria-selected={standingMode === 'standing'}
          className={`subtab ${standingMode === 'standing' ? 'is-active' : ''}`}
          onClick={() => setStandingMode('standing')}
        >
          <span className="subtab-index">A</span>
          驻波
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={standingMode === 'beats'}
          className={`subtab ${standingMode === 'beats' ? 'is-active' : ''}`}
          onClick={() => setStandingMode('beats')}
        >
          <span className="subtab-index">B</span>
          拍现象
        </button>
        <div className="subtab-meta">
          {standingMode === 'standing'
            ? `${stable ? '理想驻波条件满足' : '一般叠加（驻波条件不满足）'}`
            : `${beats.waves.length} 个拍波 · ${beats.autoWindow ? '自动窗宽' : '手动窗宽'}`}
        </div>
      </div>

      {standingMode === 'standing' ? (
        <>
          <div className="stage-toolbar">
            <div className="toolbar-checks">
              <Checkbox
                checked={standing.showComponents}
                onChange={(showComponents) => setStandingView({ showComponents })}
                label="两列分波"
              />
              <Checkbox
                checked={standing.showEnvelope}
                onChange={(showEnvelope) => setStandingView({ showEnvelope })}
                label="振幅包络"
              />
              <Checkbox
                checked={standing.showNodes}
                onChange={(showNodes) => setStandingView({ showNodes })}
                label="波节 / 波腹"
              />
            </div>
            <div className="toolbar-meta">
              <span className={stable ? 'status-ok' : 'status-warn'}>
                {stable ? '稳定驻波' : '非理想条件'}
              </span>
            </div>
          </div>
          <div className="stage stage-flat">
            <StandingCanvas />
          </div>
          <StandingsReadout />
        </>
      ) : (
        <>
          <div className="stage-toolbar">
            <div className="toolbar-checks">
              <Checkbox
                checked={beats.showComponents}
                onChange={(showComponents) => setBeatsView({ showComponents })}
                label="独立波"
              />
              <Checkbox
                checked={beats.showEnvelope}
                onChange={(showEnvelope) => setBeatsView({ showEnvelope })}
                label="振幅包络"
              />
              <Checkbox
                checked={beats.autoWindow}
                onChange={setBeatsAutoWindow}
                label="自动窗宽"
                title="按拍周期和采样分辨率自动选择显示窗口"
              />
            </div>
            <div className="toolbar-meta">
              <span className="status-ok">解析包络 |z(t)|</span>
            </div>
          </div>
          <div className="stage stage-flat">
            <BeatsCanvas />
          </div>
          <BeatReadout />
        </>
      )}
    </div>
  );
}

export function StandingSidebar() {
  const standingMode = useLabStore((state) => state.standingMode);
  const standing = useLabStore((state) => state.standing);
  const beats = useLabStore((state) => state.beats);
  const selectStanding = useLabStore((state) => state.selectStanding);
  const makeStandingIdeal = useLabStore((state) => state.makeStandingIdeal);
  const selectBeat = useLabStore((state) => state.selectBeatWave);
  const addBeat = useLabStore((state) => state.addBeatWave);
  const removeBeat = useLabStore((state) => state.removeBeatWave);
  const load440 = useLabStore((state) => state.loadBeatExample440);
  const selectedBeat = beats.waves.find((wave) => wave.id === beats.selectedId) ?? null;

  if (standingMode === 'standing') {
    return (
      <div className="context-panel">
        <div className="context-head">
          <div>
            <span className="eyebrow">TWO WAVES</span>
            <h2>驻波波列</h2>
          </div>
          <span className="context-count">2 列</span>
        </div>
        <div className="source-list">
          <SourceRow
            name="波列 1"
            color={STANDING_COLORS[0]}
            meta={standingMeta(standing.a)}
            selected={standing.selected === 'a'}
            onSelect={() => selectStanding('a')}
          />
          <SourceRow
            name="波列 2"
            color={STANDING_COLORS[1]}
            meta={standingMeta(standing.b)}
            selected={standing.selected === 'b'}
            onSelect={() => selectStanding('b')}
          />
        </div>
        <Button icon="reset" className="full-width" onClick={makeStandingIdeal} title="把波列 2 的振幅、频率、波长对齐到波列 1，并反向传播">
          恢复理想驻波
        </Button>
        <Hint>
          标准驻波要求两列波等幅、同频、同波长且传播方向相反。任一条件被破坏后，右侧与画布会显示真实的一般叠加，不再套用标准的节点公式。
        </Hint>
        <div className="mini-info">
          <span>条件</span>
          <strong>{standingAnalysis(standing.a, standing.b).stable ? '满足' : '不满足'}</strong>
        </div>
      </div>
    );
  }

  return (
    <div className="context-panel">
      <div className="context-head">
        <div>
          <span className="eyebrow">TIME SIGNALS</span>
          <h2>拍波列表</h2>
        </div>
        <span className="context-count">{beats.waves.length} / {MAX_BEAT_WAVES}</span>
      </div>
      <Button icon="plus" className="full-width" onClick={addBeat} disabled={beats.waves.length >= MAX_BEAT_WAVES}>
        添加拍波
      </Button>
      <div className="source-list">
        {beats.waves.map((wave, index) => (
          <SourceRow
            key={wave.id}
            name={`波 ${index + 1}`}
            color={wave.color}
            meta={beatMeta(wave)}
            selected={wave.id === beats.selectedId}
            onSelect={() => selectBeat(wave.id)}
          />
        ))}
      </div>
      <div className="context-actions">
        <Button
          size="sm"
          icon="trash"
          variant="ghost"
          onClick={() => selectedBeat && removeBeat(selectedBeat.id)}
          disabled={!selectedBeat || beats.waves.length <= 2}
        >
          删除所选
        </Button>
      </div>
      <Button icon="reset" className="full-width" onClick={load440} title="载入 f₁ = 440 Hz, f₂ = 442 Hz">
        载入 440 / 442 Hz 示例
      </Button>
      <Hint>
        拍频 f_beat = |f₁ − f₂|，拍周期 T_beat = 1/f_beat。拍频只看频差；载波频率决定两个独立波的疏密。高载波 + 很慢拍频时，可缩短时间窗或提高精度以保持采样充分。
      </Hint>
    </div>
  );
}

function conditionLine(ok: boolean, label: string) {
  return (
    <div className={`condition-row ${ok ? 'is-ok' : 'is-bad'}`} key={label}>
      <Icon name={ok ? 'check' : 'close'} size={12} />
      <span>{label}</span>
    </div>
  );
}

function StandingFormula({ wave, label }: { wave: StandingWave; label: string }) {
  const k = (2 * Math.PI) / wave.wavelength;
  const omega = 2 * Math.PI * wave.frequency;
  return (
    <div className="formula-block">
      <Tex
        block
        latex={`${label}=${fmt(wave.amplitude, 2)}\\cos\\!\\big(${wave.direction === 1 ? '' : '-'}${fmt(k, 3)}x-${fmt(omega, 3)}t+${fmt(wave.phase, 2)}\\big)`}
      />
    </div>
  );
}

export function StandingInspector() {
  const standingMode = useLabStore((state) => state.standingMode);
  if (standingMode === 'beats') return <BeatsInspector />;
  return <StandingWaveInspector />;
}

function StandingWaveInspector() {
  const standing = useLabStore((state) => state.standing);
  const selectStanding = useLabStore((state) => state.selectStanding);
  const editStanding = useLabStore((state) => state.editStanding);
  const makeIdeal = useLabStore((state) => state.makeStandingIdeal);
  const analysis = useMemo(
    () => standingAnalysis(standing.a, standing.b, STANDING_LIMITS.xExtent),
    [standing.a, standing.b],
  );
  const which = standing.selected;
  const wave = standing[which];

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>驻波波列参数</h1>
      </div>

      <div className="object-tabs" role="tablist" aria-label="选择驻波波列">
        {(['a', 'b'] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={which === key}
            className={`object-tab ${which === key ? 'is-active' : ''}`}
            onClick={() => selectStanding(key)}
          >
            <span className="object-swatch" style={{ background: STANDING_COLORS[key === 'a' ? 0 : 1] }} />
            波列 {key === 'a' ? '1' : '2'}
          </button>
        ))}
      </div>

      <Section eyebrow="KINEMATICS" title="波列参数" className="section-first">
        <ParamControl
          label="振幅 A"
          value={wave.amplitude}
          min={0}
          max={AMPLITUDE_LIMITS.standing.max}
          step={0.05}
          digits={2}
          unit="m"
          onChange={(value) => editStanding(which, 'amplitude', value)}
        />
        <ParamControl
          label="频率 f"
          value={wave.frequency}
          min={STANDING_LIMITS.fMin}
          max={STANDING_LIMITS.fMax}
          slider="log"
          digits={3}
          unit="Hz"
          onChange={(value) => editStanding(which, 'frequency', value)}
        />
        <ParamControl
          label="波长 λ"
          value={wave.wavelength}
          min={STANDING_LIMITS.lambdaMin}
          max={STANDING_LIMITS.lambdaMax}
          step={0.05}
          digits={2}
          unit="m"
          onChange={(value) => editStanding(which, 'wavelength', value)}
        />
        <PhaseControl
          label="初相位 φ"
          value={wave.phase}
          onChange={(value) => editStanding(which, 'phase', value)}
        />
        <div className="segmented-field">
          <span className="field-label">传播方向</span>
          <Segmented
            ariaLabel="驻波波列传播方向"
            value={wave.direction === 1 ? 'positive' : 'negative'}
            onChange={(value) => editStanding(which, 'direction', value === 'positive' ? 1 : -1)}
            options={[
              { value: 'positive', label: '+x' },
              { value: 'negative', label: '−x' },
            ]}
          />
        </div>
        <div className="derived-grid">
          <div>
            <span>v = fλ</span>
            <strong>{fmt(wave.frequency * wave.wavelength, 2)} m/s</strong>
          </div>
          <div>
            <span>T = 1/f</span>
            <strong>{fmtPeriod(1 / wave.frequency)}</strong>
          </div>
        </div>
      </Section>

      <Section eyebrow="CONDITIONS" title="驻波条件">
        <div className="condition-grid">
          {(
            Object.keys(analysis.conditions) as Array<
              keyof typeof analysis.conditions
            >
          ).map((key) => conditionLine(analysis.conditions[key], conditionLabel(key)))}
        </div>
        <Hint>
          {analysis.stable
            ? '四个条件同时满足：合成波形可写成 2A cos(ωt − (φ₁+φ₂)/2) cos(kx + (φ₁−φ₂)/2)，波节和波腹以 λ/2 等间距排列。'
            : '当前不满足稳定驻波条件；画布仍按真实叠加公式求值，并已隐藏标准驻波节点。'}
        </Hint>
        <Button icon="reset" className="full-width" onClick={makeIdeal}>
          对齐为理想驻波
        </Button>
      </Section>

      <Section eyebrow="MODEL" title="数学表达">
        <StandingFormula wave={wave} label={`y_${which}`} />
        <div className="formula-block">
          <Tex
            block
            latex={`y_a(x,t)=A_a\\cos\\!\\big(k_a d_a x-\\omega_a t+\\varphi_a\\big)`}
          />
          <Tex
            block
            latex={`y_b(x,t)=A_b\\cos\\!\\big(k_b d_b x-\\omega_b t+\\varphi_b\\big)`}
          />
          <span className="formula-note">d = +1 表示沿 +x，d = −1 表示沿 −x；当前选中波列 {which === 'a' ? '1' : '2'}。</span>
        </div>
        <div className="formula-block">
          <Tex
            block
            latex={`y_{\\rm stable}=2A\\cos\\!\\Big(\\omega t-\\frac{\\varphi_a+\\varphi_b}{2}\\Big)\\cos\\!\\Big(s k x+\\frac{\\varphi_a-\\varphi_b}{2}\\Big)`}
          />
          <span className="formula-note">等价形式仅在稳定条件下成立：A_a=A_b=A，f_a=f_b，λ_a=λ_b，d_a=−d_b= s。</span>
        </div>
        <div className="formula-block">
          <Tex
            block
            latex={`x_{\\rm node}=\\frac{s}{k}\\left[\\left(n+\\frac12\\right)\\pi-\\frac{\\varphi_a-\\varphi_b}{2}\\right]`}
          />
          <span className="formula-note">由空间因子 cos(skx + (φ_a−φ_b)/2) = 0 解得；对当前数字参数实时判定。</span>
        </div>
      </Section>

      <div className="insight">
        <span className="eyebrow">OBSERVATION</span>
        <p>
          {analysis.stable
            ? `合成波包络峰值 ${fmt(analysis.envelopePeak, 2)} m，波节 ${analysis.perfectNodePositions.length} 个、波腹 ${analysis.antinodePositions.length} 个（−8 m 到 +8 m 内）。`
            : '改变振幅、频率、波长或方向后，系统立即退出标准驻波假设；请以当前合成曲线为准。'}
        </p>
      </div>
    </div>
  );
}

function BeatsInspector() {
  const beats = useLabStore((state) => state.beats);
  const selectBeat = useLabStore((state) => state.selectBeatWave);
  const editBeat = useLabStore((state) => state.editBeatWave);
  const setAutoWindow = useLabStore((state) => state.setBeatsAutoWindow);
  const setWindow = useLabStore((state) => state.setBeatsWindow);
  const precision = useLabStore((state) => state.settings.precision);
  const profile = QUALITY_PROFILES[precision];
  const selectedWave = beats.waves.find((wave) => wave.id === beats.selectedId) ?? beats.waves[0] ?? null;
  const pairs = beatPairInfo(beats.waves);
  const windowSec = effectiveBeatWindow(beats.waves, beats.autoWindow, beats.windowSec);
  const analysis = analyzeBeats(beats.waves, 0);
  const equalAmplitudePair =
    beats.waves.length === 2 &&
    Math.abs(beats.waves[0].amplitude - beats.waves[1].amplitude) < 1e-9;

  return (
    <div className="inspector-content">
      <div className="inspector-head">
        <span className="eyebrow">PARAMETERS</span>
        <h1>拍现象参数</h1>
      </div>

      {selectedWave ? (
        <>
          <div className="object-head">
            <span className="object-swatch" style={{ background: selectedWave.color }} />
            <div className="object-name">
              <span className="eyebrow">BEAT WAVE</span>
              <strong>
                波 {beats.waves.findIndex((wave) => wave.id === selectedWave.id) + 1}
              </strong>
            </div>
          </div>
          <div className="wave-tabs" role="tablist" aria-label="选择拍波">
            {beats.waves.map((wave, index) => (
              <button
                key={wave.id}
                type="button"
                role="tab"
                aria-selected={wave.id === selectedWave.id}
                className={`chip ${wave.id === selectedWave.id ? 'is-active' : ''}`}
                onClick={() => selectBeat(wave.id)}
              >
                波 {index + 1}
              </button>
            ))}
          </div>
          <Section eyebrow="SIGNAL" title="拍波参数" className="section-first">
            <ParamControl
              label="振幅 A"
              value={selectedWave.amplitude}
              min={0}
              max={AMPLITUDE_LIMITS.beats.max}
              step={0.05}
              digits={2}
              unit="m"
              onChange={(value) => editBeat(selectedWave.id, 'amplitude', value)}
            />
            <ParamControl
              label="频率 f"
              value={selectedWave.frequency}
              min={BEAT_FREQ_RANGE.min}
              max={BEAT_FREQ_RANGE.max}
              slider="log"
              digits={selectedWave.frequency >= 100 ? 1 : 3}
              unit="Hz"
              onChange={(value) => editBeat(selectedWave.id, 'frequency', value)}
              hint="低频便于观察包络；440 / 442 Hz 示例用于演示 2 Hz 拍频"
            />
            <PhaseControl
              label="初相位 φ"
              value={selectedWave.phase}
              onChange={(value) => editBeat(selectedWave.id, 'phase', value)}
            />
          </Section>
        </>
      ) : null}

      <Section eyebrow="TIME BASE" title="相位与采样">
        <Checkbox
          checked={beats.autoWindow}
          onChange={setAutoWindow}
          label="自动选择时间窗宽"
          title="按拍周期与采样分辨率自动选择"
        />
        {beats.autoWindow ? (
          <div className="inline-readout">
            <span>自动窗宽</span>
            <strong>{fmtTime(windowSec)}</strong>
          </div>
        ) : (
          <ParamControl
            label="手动窗宽"
            value={beats.windowSec}
            min={0.01}
            max={12}
            slider="log"
            digits={2}
            unit="s"
            onChange={setWindow}
          />
        )}
        <Hint>
          自动模式按拍周期选择完整拍窗；当载波密到屏幕无法分辨时，上方自动放大到最近 8 个载波周期的真实局部，下方包络仍显示完整拍窗。全局精度：{profile.label}（约 {profile.beatSamplesPerCycle} 点/载波周期）。
        </Hint>
      </Section>

      <Section eyebrow="BEAT ANALYSIS" title="拍频与包络">
        <div className="inline-readout">
          <span>主拍频（最小正频差）</span>
          <strong>{analysis.beatFrequency > 0 ? `${fmt(analysis.beatFrequency, 3)} Hz` : '—'}</strong>
        </div>
        <div className="inline-readout">
          <span>拍周期</span>
          <strong>{analysis.beatFrequency > 0 ? fmtPeriod(analysis.beatPeriod) : '—'}</strong>
        </div>
        <div className="beat-pairs">
          {pairs.slice(0, 8).map((pair) => (
            <div key={`${pair.firstIndex}-${pair.secondIndex}`} className="beat-pair">
              <span>
                |f<sub>{pair.firstIndex + 1}</sub> − f<sub>{pair.secondIndex + 1}</sub>|
              </span>
              <strong>{fmt(pair.difference, 3)} Hz</strong>
              <span className="beat-pair-period">{Number.isFinite(pair.period) ? fmtPeriod(pair.period) : '—'}</span>
            </div>
          ))}
        </div>
        <Hint>
          对等幅双波，叠加可写成 2A cos(πΔf t + Δφ/2) cos(2πf_avg t + (φ₁+φ₂)/2)，包络以拍频 |Δf| 缓慢变化。
        </Hint>
      </Section>

      <Section eyebrow="MODEL" title="数学表达">
        <div className="formula-block">
          <Tex
            block
            latex={`y_i(t)=A_i\\cos(2\\pi f_i t+\\varphi_i),\\qquad y(t)=\\sum_i y_i(t)`}
          />
          {selectedWave ? (
            <Tex
              block
              latex={`y_{${beats.waves.findIndex((wave) => wave.id === selectedWave.id) + 1}}(t)=${fmt(selectedWave.amplitude, 2)}\\cos\\!\\Big(2\\pi\\cdot${fmt(selectedWave.frequency, selectedWave.frequency >= 100 ? 1 : 3)}t+${fmt(selectedWave.phase, 2)}\\Big)`}
            />
          ) : null}
          <span className="formula-note">
            {equalAmplitudePair
              ? '两个等幅频率的经典拍：包络 = |2A cos(π(f₁−f₂)t + (φ₁−φ₂)/2)|。'
              : '任意数量、任意振幅的拍波：按线性叠加相加，显示包络取解析信号模。'}
          </span>
        </div>
        {equalAmplitudePair ? (
          <div className="formula-block">
            <Tex
              block
              latex={`y(t)=2A\\cos\\!\\Big(\\pi\\Delta f\\,t+\\frac{\\Delta\\varphi}{2}\\Big)\\cos\\!\\Big(2\\pi\\frac{f_1+f_2}{2}t+\\frac{\\varphi_1+\\varphi_2}{2}\\Big)`}
            />
            <span className="formula-note">拍频 f_beat = |Δf|，拍周期 T_beat = 1/f_beat；包络相位移动量为 Δφ/2。</span>
          </div>
        ) : (
          <div className="formula-block">
            <Tex
              block
              latex={`z(t)=\\sum_i A_i e^{i(2\\pi f_i t+\\varphi_i)},\\qquad E(t)=|z(t)|`}
            />
            <span className="formula-note">由于所有频率为正，z(t) 就是 y(t) 的解析信号；E(t) = |z(t)| 为振幅包络。</span>
          </div>
        )}
      </Section>

      <div className="insight">
        <span className="eyebrow">OBSERVATION</span>
        <p>
          {analysis.beatFrequency > 0
            ? `当前主拍频 ${fmt(analysis.beatFrequency, 2)} Hz，拍周期 ${fmtPeriod(analysis.beatPeriod)}。${analysis.beatFrequency <= 2 ? '这是可听的 2 Hz 差频附近。' : '调小频差会让拍周期变长。'}`
            : '当前所有拍波频率相同，合成振幅不出现慢周期拍现象。'}
        </p>
      </div>
    </div>
  );
}
