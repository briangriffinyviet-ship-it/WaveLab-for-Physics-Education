import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { WAVE_1D_MIN_Y, WAVE_1D_X_EXTENT } from '../physics/config';
import { waveNumber } from '../physics/math';
import type { View1D, WaveSource1D } from '../physics/types';
import {
  areFrequenciesCoherent,
  totalAmplitude1D,
  wave1DValue,
} from '../physics/wave1d';
import {
  clampToBox,
  drawLine,
  innerBox,
  mono,
  niceTicks,
  prepareCanvas,
  tickText,
  useCanvasSize,
  type PlotBox,
} from '../render/canvas';
import { useLabStore } from '../state/store';
import { COLORS, SANS_FONT } from '../theme';
import { displayName, shortLabel } from '../utils/format';

interface OneDPlotProps {
  sources: WaveSource1D[];
  selectedId: string | null;
  view: View1D;
  onSelect?: (id: string) => void;
  onMove?: (id: string, x0: number) => void;
}

interface DrawGeometry {
  plot: PlotBox;
  yLimit: number;
  xMin: number;
  xMax: number;
  sumAmp: number;
}

function geometry(width: number, height: number, sumAmp: number): DrawGeometry {
  const plot = innerBox(width, height, { left: 54, right: 20, top: 46, bottom: 34 });
  const yLimit = Math.max(WAVE_1D_MIN_Y, sumAmp * 1.16 + 0.2);
  return { plot, yLimit, xMin: -WAVE_1D_X_EXTENT, xMax: WAVE_1D_X_EXTENT, sumAmp };
}

function xToCanvas(x: number, geo: DrawGeometry): number {
  return geo.plot.x + ((x - geo.xMin) / (geo.xMax - geo.xMin)) * geo.plot.w;
}

function yToCanvas(y: number, geo: DrawGeometry): number {
  return geo.plot.y + geo.plot.h / 2 - (y / geo.yLimit) * (geo.plot.h / 2);
}

function canvasToX(px: number, geo: DrawGeometry): number {
  return geo.xMin + ((px - geo.plot.x) / geo.plot.w) * (geo.xMax - geo.xMin);
}

export function OneDPlot({ sources, selectedId, view, onSelect, onMove }: OneDPlotProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ id: string; pointerId: number } | null>(null);
  const size = useCanvasSize(canvasRef);
  const time = useLabStore((state) => state.clock.time);
  const enabled = sources.filter((source) => source.enabled);
  const coherent = areFrequenciesCoherent(enabled);
  const sumAmp = totalAmplitude1D(sources);
  const selected = sources.find((source) => source.id === selectedId) ?? null;
  const selectedHidden = Boolean(selected && (!selected.enabled || !selected.visible));

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;

    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);

    const geo = geometry(width, height, sumAmp);
    const { plot } = geo;
    if (plot.w < 20 || plot.h < 20) return;

    const xTicks = niceTicks(geo.xMin, geo.xMax, 8);
    const yTicks = niceTicks(-geo.yLimit, geo.yLimit, 4);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : 1;
    const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : 1;

    // Low-contrast instrument grid.
    ctx.save();
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (const tick of xTicks) {
      const px = Math.round(xToCanvas(tick, geo)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(px, plot.y);
      ctx.lineTo(px, plot.y + plot.h);
      ctx.stroke();
    }
    for (const tick of yTicks) {
      const py = Math.round(yToCanvas(tick, geo)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(plot.x, py);
      ctx.lineTo(plot.x + plot.w, py);
      ctx.stroke();
    }
    ctx.restore();

    // Axes and equilibrium.
    drawLine(ctx, plot.x, yToCanvas(0, geo), plot.x + plot.w, yToCanvas(0, geo), COLORS.axis, 1.2);
    drawLine(ctx, plot.x, plot.y, plot.x, plot.y + plot.h, COLORS.axis, 1);
    drawLine(ctx, plot.x, plot.y + plot.h, plot.x + plot.w, plot.y + plot.h, COLORS.axis, 1);

    ctx.font = mono(10.5);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    for (const tick of xTicks) {
      ctx.fillText(tickText(tick, xStep), xToCanvas(tick, geo), plot.y + plot.h + 8);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of yTicks) {
      ctx.fillText(tickText(tick, yStep), plot.x - 9, yToCanvas(tick, geo));
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = mono(10.5);
    ctx.fillText('x (m)', plot.x + plot.w - 6, plot.y + plot.h + 27);
    ctx.textAlign = 'right';
    ctx.fillText('y (m)', plot.x - 8, plot.y - 24);

    // Source markers (behind the curves).
    if (view.showPositions) {
      const labelAll = sources.length <= 8;
      for (const source of sources) {
        const px = xToCanvas(source.x0, geo);
        const isSelected = source.id === selectedId;
        const alpha = isSelected ? 0.85 : source.enabled ? 0.36 : 0.2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = source.color;
        ctx.lineWidth = isSelected ? 1.3 : 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(Math.round(px) + 0.5, plot.y);
        ctx.lineTo(Math.round(px) + 0.5, plot.y + plot.h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = isSelected ? 1 : source.enabled ? 0.7 : 0.4;
        ctx.fillStyle = source.color;
        ctx.beginPath();
        ctx.arc(px, yToCanvas(0, geo), isSelected ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.plot;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        if (labelAll || isSelected) {
          const label = `${shortLabel(displayName(source.name), 14)} ${source.direction === 1 ? '→' : '←'}`;
          ctx.font = `500 10.5px ${SANS_FONT}`;
          ctx.fillStyle = isSelected ? COLORS.text : source.color;
          ctx.textAlign = clampToBox(px, plot.x + 28, plot.x + plot.w - 28) === px ? 'center' : px < plot.x + 28 ? 'left' : 'right';
          const labelX = clampToBox(px, plot.x + 4, plot.x + plot.w - 4);
          ctx.fillText(label, labelX, plot.y - (view.showPhase ? 19 : 8));
          if (view.showPhase) {
            ctx.font = mono(9.5);
            ctx.fillStyle = isSelected ? COLORS.accent : COLORS.textMuted;
            const phaseDeg = ((source.phase * 180) / Math.PI).toFixed(1);
            ctx.fillText(`φ = ${phaseDeg}°`, labelX, plot.y - 6);
          }
        }
      }
    }

    const sampleCount = Math.min(3200, Math.max(500, Math.ceil(plot.w * 1.4)));
    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, plot.y, plot.w, plot.h);
    ctx.clip();

    const drawCurve = (
      valueAt: (x: number) => number,
      color: string,
      lineWidth: number,
      alpha = 1,
      dash?: number[],
    ) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i <= sampleCount; i++) {
        const x = geo.xMin + ((geo.xMax - geo.xMin) * i) / sampleCount;
        const px = xToCanvas(x, geo);
        const py = yToCanvas(valueAt(x), geo);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    };

    // Individual components.
    const individualSources = (() => {
      if (view.individualMode === 'none') return [];
      if (view.individualMode === 'selected') {
        return selected && selected.enabled && selected.visible ? [selected] : [];
      }
      return enabled.filter((source) => source.visible);
    })();
    for (const source of individualSources) {
      drawCurve(
        (x) => wave1DValue(source, x, time),
        source.color,
        source.id === selectedId ? 1.55 : 1.15,
        view.individualMode === 'selected' ? 0.95 : 0.76,
      );
    }

    // Composite.
    if (view.showSum) {
      drawCurve(
        (x) => {
          let total = 0;
          for (const source of enabled) total += wave1DValue(source, x, time);
          return total;
        },
        COLORS.composite,
        2.15,
        1,
      );
    }

    // Static envelope, meaningful only when all enabled waves share a frequency.
    if (view.showEnvelope && coherent) {
      const envelopeAt = (x: number): number => {
        let re = 0;
        let im = 0;
        for (const source of enabled) {
          const k = waveNumber(source.wavelength);
          const spatial = k * source.direction * (x - source.x0) + source.phase;
          re += source.amplitude * Math.cos(spatial);
          im += source.amplitude * Math.sin(spatial);
        }
        return Math.hypot(re, im);
      };
      drawCurve(envelopeAt, COLORS.accent, 1.15, 0.95, [5, 4]);
      drawCurve((x) => -envelopeAt(x), COLORS.accent, 1.15, 0.95, [5, 4]);
    }
    ctx.restore();

  }, [sources, selectedId, view, time, sumAmp, coherent, enabled, size.width, size.height, size.dpr]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!onSelect && !onMove) return;
    if (!view.showPositions) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const geo = geometry(size.width, size.height, sumAmp);
    if (px < geo.plot.x - 14 || px > geo.plot.x + geo.plot.w + 14) return;
    let nearest: WaveSource1D | null = null;
    let best = 14;
    for (const source of sources) {
      const distance = Math.abs(xToCanvas(source.x0, geo) - px);
      if (distance < best) {
        best = distance;
        nearest = source;
      }
    }
    if (!nearest) return;
    onSelect?.(nearest.id);
    if (onMove) {
      dragRef.current = { id: nearest.id, pointerId: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'ew-resize';
      event.preventDefault();
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const drag = dragRef.current;
    if (!drag) {
      if (onMove && view.showPositions) {
        const rect = canvas.getBoundingClientRect();
        const px = event.clientX - rect.left;
        const geo = geometry(size.width, size.height, sumAmp);
        const near = sources.some((source) => Math.abs(xToCanvas(source.x0, geo) - px) < 11);
        canvas.style.cursor = near ? 'ew-resize' : 'default';
      } else if (canvas.style.cursor !== 'default') {
        canvas.style.cursor = 'default';
      }
      return;
    }
    if (drag.pointerId !== event.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const geo = geometry(size.width, size.height, sumAmp);
    onMove?.(drag.id, canvasToX(px, geo));
  };

  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.style.cursor = 'default';
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  const enabledCount = enabled.length;
  const showEnvelopeWarning = view.showEnvelope && !coherent && enabledCount > 1;
  const empty = sources.length === 0;
  const noActive = sources.length > 0 && enabledCount === 0;

  return (
    <div className="canvas-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-label="一维波动叠加图：横轴位置 x，纵轴位移 y"
      />
      {empty ? (
        <div className="canvas-empty">
          <span className="eyebrow">EMPTY WORKSPACE</span>
          <strong>还没有波源</strong>
          <span>从左侧添加一个波源，合成波会立即出现。</span>
        </div>
      ) : null}
      {noActive ? (
        <div className="canvas-note">所有波源均已停用，合成位移恒为零。</div>
      ) : null}
      {showEnvelopeWarning ? (
        <div className="canvas-note right">静态包络需要所有启用波源同频。</div>
      ) : null}
      {view.individualMode === 'selected' && selectedHidden && !noActive ? (
        <div className="canvas-note">所选波源已隐藏或已停用。</div>
      ) : null}
    </div>
  );
}
