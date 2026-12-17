import {
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  FIELD_GRID_DIMENSIONS,
  FIELD_WORLD,
} from '../physics/config';
import {
  buildFieldGrid,
  buildTwoSourcePhaseGrid,
  hasExactTwoSourceGeometry,
  type FieldGrid,
} from '../physics/field2d';
import { marchingSquares, phaseDifferenceLevels, type ContourSegment } from '../physics/contours';
import type { AttenuationMode, FieldDisplay, FieldView, WaveSource2D } from '../physics/types';
import {
  drawCrosshair,
  fitBox,
  mono,
  niceTicks,
  prepareCanvas,
  tickText,
  useCanvasSize,
  type PlotBox,
} from '../render/canvas';
import {
  fieldLegendLabel,
  fieldLegendStops,
  makeColorLut,
} from '../render/fieldColor';
import { useLabStore } from '../state/store';
import { COLORS, SANS_FONT } from '../theme';
import { displayName, shortLabel } from '../utils/format';

export const FIELD_PLOT_MARGINS = { left: 52, right: 18, top: 52, bottom: 34 } as const;

export function fieldPlotBox(width: number, height: number): PlotBox {
  return fitBox(
    width,
    height,
    FIELD_PLOT_MARGINS,
    (FIELD_WORLD.xMax - FIELD_WORLD.xMin) / (FIELD_WORLD.yMax - FIELD_WORLD.yMin),
  );
}

function fieldWorldToCanvas(x: number, y: number, box: PlotBox): { px: number; py: number } {
  return {
    px: box.x + ((x - FIELD_WORLD.xMin) / (FIELD_WORLD.xMax - FIELD_WORLD.xMin)) * box.w,
    py: box.y + ((FIELD_WORLD.yMax - y) / (FIELD_WORLD.yMax - FIELD_WORLD.yMin)) * box.h,
  };
}

function fieldCanvasToWorld(px: number, py: number, box: PlotBox): { x: number; y: number } {
  return {
    x: FIELD_WORLD.xMin + ((px - box.x) / box.w) * (FIELD_WORLD.xMax - FIELD_WORLD.xMin),
    y: FIELD_WORLD.yMax - ((py - box.y) / box.h) * (FIELD_WORLD.yMax - FIELD_WORLD.yMin),
  };
}

interface ContourGroup {
  kind: 'node' | 'antinode' | 'low' | 'high';
  segments: ContourSegment[];
}

interface WaveFieldPlotProps {
  sources: WaveSource2D[];
  selectedId: string | null;
  soloId?: string | null;
  probe: { x: number; y: number };
  display: FieldDisplay;
  attenuation: AttenuationMode;
  customAttenuation: number;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onAdd?: (x: number, y: number) => void;
  onProbe?: (x: number, y: number) => void;
}

type DragState =
  | { kind: 'source'; id: string; pointerId: number; offsetX: number; offsetY: number }
  | { kind: 'probe'; pointerId: number; offsetX: number; offsetY: number };

export function WaveFieldPlot({
  sources,
  selectedId,
  soloId = null,
  probe,
  display,
  attenuation,
  customAttenuation,
  onSelect,
  onMove,
  onAdd,
  onProbe,
}: WaveFieldPlotProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const size = useCanvasSize(canvasRef);
  const time = useLabStore((state) => state.clock.time);
  const dims = FIELD_GRID_DIMENSIONS[display.grid];

  const effectiveSources = useMemo<WaveSource2D[]>(() => {
    if (soloId) {
      const found = sources.find((source) => source.id === soloId);
      return found ? [{ ...found, enabled: true }] : [];
    }
    return sources.filter((source) => source.enabled);
  }, [sources, soloId]);

  const grid = useMemo<FieldGrid>(
    () => buildFieldGrid(effectiveSources, dims.nx, dims.ny, attenuation, customAttenuation),
    [effectiveSources, dims.nx, dims.ny, attenuation, customAttenuation],
  );

  const actualView: FieldView =
    display.view === 'envelope' && !grid.coherent ? 'diverging' : display.view;
  const lut = useMemo(() => makeColorLut(actualView), [actualView]);

  const contours = useMemo<ContourGroup[]>(() => {
    if (!display.showContours || !grid.coherent || effectiveSources.length === 0) return [];
    const groups: ContourGroup[] = [];
    const exact =
      hasExactTwoSourceGeometry(effectiveSources, attenuation) &&
      effectiveSources.length === 2;
    if (exact) {
      const [first, second] = effectiveSources;
      const phaseGrid = buildTwoSourcePhaseGrid(first, second, grid.nx, grid.ny);
      let min = Infinity;
      let max = -Infinity;
      for (const value of phaseGrid.values) {
        if (value < min) min = value;
        if (value > max) max = value;
      }
      for (const level of phaseDifferenceLevels(min, max, 'node', 12)) {
        groups.push({
          kind: 'node',
          segments: marchingSquares(
            phaseGrid.values,
            grid.nx,
            grid.ny,
            level,
            FIELD_WORLD.xMin,
            FIELD_WORLD.xMax,
            FIELD_WORLD.yMin,
            FIELD_WORLD.yMax,
          ),
        });
      }
      for (const level of phaseDifferenceLevels(min, max, 'antinode', 12)) {
        groups.push({
          kind: 'antinode',
          segments: marchingSquares(
            phaseGrid.values,
            grid.nx,
            grid.ny,
            level,
            FIELD_WORLD.xMin,
            FIELD_WORLD.xMax,
            FIELD_WORLD.yMin,
            FIELD_WORLD.yMax,
          ),
        });
      }
      return groups;
    }
    if (grid.ratio) {
      groups.push({
        kind: 'low',
        segments: marchingSquares(
          grid.ratio,
          grid.nx,
          grid.ny,
          0.18,
          FIELD_WORLD.xMin,
          FIELD_WORLD.xMax,
          FIELD_WORLD.yMin,
          FIELD_WORLD.yMax,
        ),
      });
      groups.push({
        kind: 'high',
        segments: marchingSquares(
          grid.ratio,
          grid.nx,
          grid.ny,
          0.82,
          FIELD_WORLD.xMin,
          FIELD_WORLD.xMax,
          FIELD_WORLD.yMin,
          FIELD_WORLD.yMax,
        ),
      });
    }
    return groups;
  }, [display.showContours, effectiveSources, grid, attenuation]);

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);
    const box = fieldPlotBox(width, height);
    if (box.w < 20 || box.h < 20) return;

    // Compose the cached complex field into an image at grid resolution.
    const off = offscreenRef.current ?? document.createElement('canvas');
    offscreenRef.current = off;
    off.width = grid.nx;
    off.height = grid.ny;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    const image = offCtx.createImageData(grid.nx, grid.ny);
    const data = image.data;
    const normalization = grid.normalization;

    const pairCount = grid.pairs.length;
    const cosines = new Float64Array(pairCount);
    const sines = new Float64Array(pairCount);
    for (let p = 0; p < pairCount; p++) {
      const pair = grid.pairs[p];
      cosines[p] = Math.cos(pair.omega * time);
      sines[p] = Math.sin(pair.omega * time);
    }
    const intensity = actualView === 'intensity';
    const envelope = actualView === 'envelope';
    const envelopePair = envelope && pairCount === 1 ? grid.pairs[0] : null;

    for (let iy = 0; iy < grid.ny; iy++) {
      const targetRow = grid.ny - 1 - iy;
      for (let ix = 0; ix < grid.nx; ix++) {
        const index = iy * grid.nx + ix;
        let colorIndex = 0;
        if (envelopePair) {
          const magnitude = Math.hypot(envelopePair.re[index], envelopePair.im[index]) / normalization;
          colorIndex = Math.max(0, Math.min(255, Math.round(magnitude * 255)));
        } else {
          let psi = 0;
          for (let p = 0; p < pairCount; p++) {
            const pair = grid.pairs[p];
            psi += pair.re[index] * cosines[p] + pair.im[index] * sines[p];
          }
          psi /= normalization;
          if (intensity) {
            colorIndex = Math.max(0, Math.min(255, Math.round(psi * psi * 255)));
          } else {
            colorIndex = Math.max(0, Math.min(255, Math.round((Math.max(-1, Math.min(1, psi)) + 1) * 127.5)));
          }
        }
        const target = (targetRow * grid.nx + ix) * 4;
        data[target] = lut[colorIndex * 3];
        data[target + 1] = lut[colorIndex * 3 + 1];
        data[target + 2] = lut[colorIndex * 3 + 2];
        data[target + 3] = 255;
      }
    }
    offCtx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, box.x, box.y, box.w, box.h);
    ctx.strokeStyle = COLORS.lineStrong;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.w), Math.round(box.h));

    // Coordinate ticks and labels around the field.
    const xTicks = niceTicks(FIELD_WORLD.xMin, FIELD_WORLD.xMax, 6);
    const yTicks = niceTicks(FIELD_WORLD.yMin, FIELD_WORLD.yMax, 5);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : 1;
    const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : 1;
    ctx.font = mono(10);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const tick of xTicks) {
      const px = fieldWorldToCanvas(tick, 0, box).px;
      ctx.fillText(tickText(tick, xStep), px, box.y + box.h + 7);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of yTicks) {
      const py = fieldWorldToCanvas(0, tick, box).py;
      ctx.fillText(tickText(tick, yStep), box.x - 8, py);
    }
    ctx.font = mono(10);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('x (m)', box.x + box.w, box.y + box.h + 26);
    ctx.fillText('y (m)', box.x - 8, box.y - 8);

    // Interference contour overlays.
    const strokeGroups = (
      groups: ContourGroup[],
      kind: ContourGroup['kind'],
      color: string,
      dash: number[] | undefined,
      lineWidth: number,
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.globalAlpha = 0.85;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      for (const group of groups) {
        if (group.kind !== kind) continue;
        for (const segment of group.segments) {
          const a = fieldWorldToCanvas(segment.x1, segment.y1, box);
          const b = fieldWorldToCanvas(segment.x2, segment.y2, box);
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
        }
      }
      ctx.stroke();
      ctx.restore();
    };
    strokeGroups(contours, 'node', COLORS.blue, [4, 3], 1.15);
    strokeGroups(contours, 'low', COLORS.blue, [4, 3], 1.05);
    strokeGroups(contours, 'antinode', COLORS.warm, undefined, 1.1);
    strokeGroups(contours, 'high', COLORS.warm, undefined, 1.05);

    const haloText = (
      text: string,
      x: number,
      y: number,
      color: string,
      align: CanvasTextAlign,
      font: string,
    ) => {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = COLORS.nearBlack;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    };

    // Source markers and names.
    if (display.showMarkers) {
      const labelAll = sources.length <= 8;
      for (const source of sources) {
      const point = fieldWorldToCanvas(source.x, source.y, box);
      const selected = source.id === selectedId;
      ctx.save();
      ctx.globalAlpha = source.enabled ? 1 : 0.55;
      if (selected) {
        ctx.strokeStyle = COLORS.accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(point.px, point.py, 10.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (source.enabled) {
        ctx.fillStyle = source.color;
        ctx.beginPath();
        ctx.arc(point.px, point.py, 5.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = source.color;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.arc(point.px, point.py, 5.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = COLORS.nearBlack;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(point.px, point.py, 5.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

        if (labelAll || selected) {
          haloText(
            shortLabel(displayName(source.name), 12),
            point.px + 9,
            point.py - 10,
            selected ? COLORS.text : source.color,
            'left',
            `500 10px ${SANS_FONT}`,
          );
        }
      }
    }

    // Probe marker.
    if (display.showProbe) {
      const p = fieldWorldToCanvas(probe.x, probe.y, box);
      drawCrosshair(ctx, p.px, p.py, 6, COLORS.accent);
      ctx.fillStyle = COLORS.accent;
      ctx.beginPath();
      ctx.arc(p.px, p.py, 2.2, 0, Math.PI * 2);
      ctx.fill();
      haloText('P', p.px + 9, p.py + 10, COLORS.accent, 'left', mono(10, 600));
    }

    if (effectiveSources.length === 0 && sources.length > 0) {
      haloText('所有波源已停用 · 波场恒为零', box.x + box.w / 2, box.y + box.h / 2, COLORS.textMuted, 'center', `400 12px ${SANS_FONT}`);
    }
  }, [
    actualView,
    attenuation,
    contours,
    display.showMarkers,
    display.showProbe,
    display.view,
    effectiveSources,
    grid,
    lut,
    probe,
    selectedId,
    size.dpr,
    size.height,
    size.width,
    sources,
    time,
  ]);

  const pointerGeometry = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const box = fieldPlotBox(rect.width, rect.height);
    return { canvas, rect, box };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const geometry = pointerGeometry();
    if (!geometry) return;
    const { canvas, rect, box } = geometry;
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    if (px < box.x || px > box.x + box.w || py < box.y || py > box.y + box.h) return;
    const world = fieldCanvasToWorld(px, py, box);

    const findSource = (): WaveSource2D | null => {
      if (!display.showMarkers) return null;
      let nearest: WaveSource2D | null = null;
      let best = 16;
      for (const source of sources) {
        const p = fieldWorldToCanvas(source.x, source.y, box);
        const distance = Math.hypot(p.px - px, p.py - py);
        if (distance < best) {
          best = distance;
          nearest = source;
        }
      }
      return nearest;
    };

    const probeCanvas = fieldWorldToCanvas(probe.x, probe.y, box);
    const nearProbe =
      display.showProbe && Math.hypot(probeCanvas.px - px, probeCanvas.py - py) < 14;

    if (display.tool === 'add') {
      const near = findSource();
      if (near) {
        onSelect?.(near.id);
      } else {
        onAdd?.(world.x, world.y);
      }
      return;
    }

    if (display.tool === 'probe' || nearProbe) {
      onProbe?.(world.x, world.y);
      if (onProbe) {
        dragRef.current = {
          kind: 'probe',
          pointerId: event.pointerId,
          offsetX: world.x - probe.x,
          offsetY: world.y - probe.y,
        };
        canvas.setPointerCapture(event.pointerId);
        event.preventDefault();
      }
      return;
    }

    if (display.tool === 'select') {
      const near = findSource();
      if (near) {
        onSelect?.(near.id);
        if (onMove) {
          dragRef.current = {
            kind: 'source',
            id: near.id,
            pointerId: event.pointerId,
            offsetX: world.x - near.x,
            offsetY: world.y - near.y,
          };
          canvas.setPointerCapture(event.pointerId);
          canvas.style.cursor = 'grabbing';
          event.preventDefault();
        }
      } else {
        onSelect?.(null);
      }
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const geometry = pointerGeometry();
    if (!geometry) return;
    const { canvas, rect, box } = geometry;
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const world = fieldCanvasToWorld(px, py, box);
    const drag = dragRef.current;
    if (!drag) {
      if (display.tool === 'select') {
        const p = fieldWorldToCanvas(probe.x, probe.y, box);
        const nearProbe = display.showProbe && Math.hypot(p.px - px, p.py - py) < 14;
        const nearSource = display.showMarkers && sources.some((source) => {
          const q = fieldWorldToCanvas(source.x, source.y, box);
          return Math.hypot(q.px - px, q.py - py) < 14;
        });
        canvas.style.cursor = nearSource ? 'grab' : nearProbe ? 'crosshair' : 'default';
      }
      return;
    }
    if (drag.pointerId !== event.pointerId) return;
    if (drag.kind === 'source') {
      onMove?.(drag.id, world.x - drag.offsetX, world.y - drag.offsetY);
    } else {
      onProbe?.(world.x - drag.offsetX, world.y - drag.offsetY);
    }
  };

  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.style.cursor = display.tool === 'add' || display.tool === 'probe' ? 'crosshair' : 'default';
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  const legend = fieldLegendLabel(actualView);
  const stops = fieldLegendStops(actualView);
  const legendStyle: CSSProperties = {
    background: `linear-gradient(90deg, ${stops.join(', ')})`,
  };
  const exactTwoSource =
    hasExactTwoSourceGeometry(effectiveSources, attenuation) &&
    effectiveSources.length === 2 &&
    grid.coherent;
  const hasContours = display.showContours && grid.coherent;
  const envelopeFallback = display.view === 'envelope' && !grid.coherent;

  return (
    <div className="canvas-panel field-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        style={{ cursor: display.tool === 'select' ? 'default' : 'crosshair' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-label="二维波场：颜色表示归一化瞬时位移、强度或包络；可拖动波源与探针"
      />
      <div className="field-legend" aria-hidden="true">
        <span>{legend.caption}</span>
        <span className="legend-bar" style={legendStyle} />
        <span className="legend-ticks">
          <span>{legend.low}</span>
          <span>{legend.high}</span>
        </span>
      </div>
      {sources.length === 0 ? (
        <div className="canvas-empty">
          <span className="eyebrow">FIELD</span>
          <strong>没有点波源</strong>
          <span>选择“添加波源”工具，在画布上点击放置点源。</span>
        </div>
      ) : null}
      {soloId ? (
        <div className="canvas-note right">
          单独查看 · {shortLabel(displayName(sources.find((s) => s.id === soloId)?.name ?? ''), 18)}
        </div>
      ) : null}
      {envelopeFallback ? (
        <div className="canvas-note">启用波源非同频：静态包络不存在，显示瞬时位移。</div>
      ) : null}
      {display.showContours && !grid.coherent && effectiveSources.length > 1 ? (
        <div className="canvas-note">非同频场没有固定节线 / 腹线，图样随时间变化。</div>
      ) : null}
      {display.showContours && hasContours && effectiveSources.length > 0 ? (
        <div className="contour-key">
          <span className="key-node" /> {exactTwoSource ? '节线' : '低振幅等值线'}
          <span className="key-antinode" /> {exactTwoSource ? '腹线' : '高振幅等值线'}
        </div>
      ) : null}
    </div>
  );
}
