import { useEffect, useMemo, useRef } from 'react';
import { QUALITY_PROFILES } from '../physics/config';
import {
  buildDiffractionFieldGrid,
  diffractionSlitCenters,
  diffractionSlitCount,
  diffractionWorld,
  screenIntensityProfile,
} from '../physics/diffraction';
import type { DiffractionState, GridResolution, Precision } from '../physics/types';
import {
  arrow,
  drawLine,
  fitBox,
  mono,
  niceTicks,
  prepareCanvas,
  tickText,
  useCanvasSize,
  type PlotBox,
} from '../render/canvas';
import { fieldLegendStops, makeColorLut } from '../render/fieldColor';
import { useLabStore } from '../state/store';
import { COLORS, SANS_FONT } from '../theme';
import { fmt } from '../utils/format';

export const DIFFRACTION_MARGINS = { left: 52, right: 18, top: 50, bottom: 34 } as const;
const SPHERICAL_FIELD_GAMMA = 0.4;

interface Geometry {
  box: PlotBox;
  xMin: number;
  xMax: number;
  xScreen: number;
  xIntensity: number;
  yHalf: number;
  xToPx: (x: number) => number;
  yToPx: (y: number) => number;
}

function geometry(width: number, height: number, params: DiffractionState): Geometry {
  const world = diffractionWorld(params);
  const box = fitBox(
    width,
    height,
    DIFFRACTION_MARGINS,
    (world.xMax - world.xMin) / (2 * world.yHalf),
  );
  return {
    box,
    xMin: world.xMin,
    xMax: world.xMax,
    xScreen: world.screenX,
    xIntensity: world.intensityX,
    yHalf: world.yHalf,
    xToPx: (x) => box.x + ((x - world.xMin) / (world.xMax - world.xMin)) * box.w,
    yToPx: (y) => box.y + ((world.yHalf - y) / (2 * world.yHalf)) * box.h,
  };
}

function useDiffractionSelector() {
  return useLabStore((state) => state.diffraction);
}

function useGridSelector(): GridResolution {
  return useLabStore((state) => state.field.display.grid);
}

function usePrecisionSelector(): Precision {
  return useLabStore((state) => state.settings.precision);
}

function drawHaloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  font: string,
  align: CanvasTextAlign = 'left',
): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = COLORS.nearBlack;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function DiffractionCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const size = useCanvasSize(canvasRef);
  const params = useDiffractionSelector();
  const gridResolution = useGridSelector();
  const precision = usePrecisionSelector();
  const time = useLabStore((state) => state.clock.time);
  const profile = QUALITY_PROFILES[precision];

  const fieldGrid = useMemo(
    () =>
      buildDiffractionFieldGrid(
        params,
        gridResolution,
        profile.diffractionFieldSamplesPerSlit,
      ),
    [params, gridResolution, profile],
  );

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

  const divergingLut = useMemo(() => makeColorLut('diverging'), []);
  const legendStops = useMemo(() => fieldLegendStops('diverging'), []);

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);
    const geo = geometry(width, height, params);
    const { box } = geo;
    if (box.w < 20 || box.h < 20) return;

    // Regions: incident plane wave, diffracted field, screen intensity strip.
    ctx.fillStyle = COLORS.plotAlt;
    ctx.fillRect(geo.xToPx(geo.xMin), box.y, geo.xToPx(0) - geo.xToPx(geo.xMin), box.h);
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(geo.xToPx(geo.xScreen), box.y, geo.xToPx(geo.xMax) - geo.xToPx(geo.xScreen), box.h);

    // Diffracted field image (normalised to its own envelope maximum).
    const off = offscreenRef.current ?? document.createElement('canvas');
    offscreenRef.current = off;
    off.width = fieldGrid.nx;
    off.height = fieldGrid.ny;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    const imageData = offCtx.createImageData(fieldGrid.nx, fieldGrid.ny);
    const data = imageData.data;
    const cosT = Math.cos(fieldGrid.omega * time);
    const sinT = Math.sin(fieldGrid.omega * time);
    const fieldGamma = params.kernel === 'spherical' ? SPHERICAL_FIELD_GAMMA : 1;
    for (let iy = 0; iy < fieldGrid.ny; iy++) {
      const targetRow = fieldGrid.ny - 1 - iy;
      for (let ix = 0; ix < fieldGrid.nx; ix++) {
        const idx = iy * fieldGrid.nx + ix;
        const psi = fieldGrid.re[idx] * cosT + fieldGrid.im[idx] * sinT;
        const clipped = Math.max(-1, Math.min(1, psi));
        const displayValue =
          fieldGamma === 1 ? clipped : Math.sign(clipped) * Math.pow(Math.abs(clipped), fieldGamma);
        const colorIndex = Math.max(
          0,
          Math.min(255, Math.round((displayValue + 1) * 127.5)),
        );
        const target = (targetRow * fieldGrid.nx + ix) * 4;
        data[target] = divergingLut[colorIndex * 3];
        data[target + 1] = divergingLut[colorIndex * 3 + 1];
        data[target + 2] = divergingLut[colorIndex * 3 + 2];
        data[target + 3] = 255;
      }
    }
    offCtx.putImageData(imageData, 0, 0);
    ctx.imageSmoothingEnabled = true;

    // A clip keeps the diffracted field strictly to the right of the aperture.
    ctx.save();
    ctx.beginPath();
    ctx.rect(geo.xToPx(0), box.y, geo.xToPx(geo.xScreen) - geo.xToPx(0), box.h);
    ctx.clip();
    ctx.drawImage(
      off,
      geo.xToPx(0),
      geo.yToPx(geo.yHalf),
      geo.xToPx(geo.xScreen) - geo.xToPx(0),
      geo.yToPx(-geo.yHalf) - geo.yToPx(geo.yHalf),
    );
    ctx.restore();

    // Incident plane wavefronts. For y = cos(kx - omega t), crests obey
    // kx - omega t = 2 pi n, so their positions move with speed omega/k.
    const k = (2 * Math.PI) / params.wavelength;
    const omega = 2 * Math.PI * params.frequency;
    const leftPx = geo.xToPx(geo.xMin);
    const aperturePx = geo.xToPx(0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(leftPx, box.y, aperturePx - leftPx, box.h);
    ctx.clip();
    ctx.strokeStyle = COLORS.blue;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1;
    const phaseNow = omega * time;
    const nMin = Math.ceil((k * geo.xMin + phaseNow) / (2 * Math.PI));
    const nMax = Math.floor((k * 0 - 1e-9 + phaseNow) / (2 * Math.PI));
    for (let n = nMin; n <= nMax; n++) {
      const x = (2 * Math.PI * n + phaseNow) / k;
      if (x < geo.xMin || x > 0) continue;
      const px = geo.xToPx(x);
      ctx.beginPath();
      ctx.moveTo(px, box.y);
      ctx.lineTo(px, box.y + box.h);
      ctx.stroke();
    }
    ctx.restore();

    arrow(
      ctx,
      geo.xToPx(geo.xMin + 0.1),
      geo.yToPx(geo.yHalf * 0.78),
      geo.xToPx(geo.xMin + 1.35),
      geo.yToPx(geo.yHalf * 0.78),
      COLORS.blue,
      1.3,
      6,
    );
    drawHaloText(
      ctx,
      '入射平面波',
      geo.xToPx(geo.xMin + 0.1),
      geo.yToPx(geo.yHalf * 0.78) - 12,
      COLORS.blue,
      `500 10px ${SANS_FONT}`,
    );

    // Opaque barrier with real open slit intervals.
    const slitCount = diffractionSlitCount(params);
    const centers = diffractionSlitCenters(params);
    const sorted = centers.slice().sort((a, b) => a - b);
    const barrierX = geo.xToPx(0);
    const drawBarrier = (from: number, to: number) => {
      if (to - from < 1e-6) return;
      ctx.save();
      ctx.strokeStyle = COLORS.textSecondary;
      ctx.lineWidth = 5;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(barrierX, geo.yToPx(from));
      ctx.lineTo(barrierX, geo.yToPx(to));
      ctx.stroke();
      ctx.restore();
    };
    let cursor = -geo.yHalf;
    for (const center of sorted) {
      const start = Math.max(-geo.yHalf, center - params.slitWidth / 2);
      const end = Math.min(geo.yHalf, center + params.slitWidth / 2);
      if (start > cursor) drawBarrier(cursor, start);
      cursor = Math.max(cursor, end);
    }
    if (cursor < geo.yHalf) drawBarrier(cursor, geo.yHalf);

    // Small edge accents mark each open slit without hiding the gap.
    ctx.save();
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1;
    for (const center of sorted) {
      const top = geo.yToPx(center + params.slitWidth / 2);
      const bottom = geo.yToPx(center - params.slitWidth / 2);
      ctx.beginPath();
      ctx.moveTo(barrierX - 5, top);
      ctx.lineTo(barrierX + 5, top);
      ctx.moveTo(barrierX - 5, bottom);
      ctx.lineTo(barrierX + 5, bottom);
      ctx.stroke();
    }
    ctx.restore();

    // Observation screen.
    drawLine(
      ctx,
      geo.xToPx(geo.xScreen),
      box.y,
      geo.xToPx(geo.xScreen),
      box.y + box.h,
      COLORS.textSecondary,
      1.5,
    );
    drawHaloText(
      ctx,
      '屏幕',
      geo.xToPx(geo.xScreen) - 6,
      box.y - 10,
      COLORS.textSecondary,
      `500 10px ${SANS_FONT}`,
      'right',
    );

    // Intensity curve I(y)/I_max, plotted horizontally to the right.
    const baseline = geo.xToPx(geo.xScreen);
    const scaleX = geo.xToPx(geo.xIntensity) - baseline;
    const points: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < screen.y.length; i++) {
      points.push({
        x: baseline + screen.normalized[i] * scaleX,
        y: geo.yToPx(screen.y[i]),
      });
    }
    if (points.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(baseline, geo.yToPx(screen.y[0]));
      for (const point of points) ctx.lineTo(point.x, point.y);
      ctx.lineTo(baseline, geo.yToPx(screen.y[screen.y.length - 1]));
      ctx.closePath();
      ctx.fillStyle = COLORS.warm;
      ctx.globalAlpha = 0.13;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (const point of points) ctx.lineTo(point.x, point.y);
      ctx.strokeStyle = COLORS.warm;
      ctx.lineWidth = 1.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Intensity axis (0 on the screen, 1 at the far edge of its strip).
    drawLine(
      ctx,
      baseline,
      box.y,
      baseline,
      box.y + box.h,
      COLORS.lineStrong,
      1,
    );
    drawLine(
      ctx,
      geo.xToPx(geo.xIntensity),
      box.y,
      geo.xToPx(geo.xIntensity),
      box.y + box.h,
      COLORS.line,
      1,
      [2, 4],
    );
    drawHaloText(
      ctx,
      'I / I_max',
      geo.xToPx(geo.xScreen) + 8,
      box.y - 10,
      COLORS.warm,
      mono(9.5, 500),
    );
    drawHaloText(
      ctx,
      '1',
      geo.xToPx(geo.xIntensity),
      box.y + 10,
      COLORS.textMuted,
      mono(9),
      'center',
    );

    // Axes, ticks and labels.
    ctx.strokeStyle = COLORS.lineStrong;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.w), Math.round(box.h));

    const xTicks = niceTicks(geo.xMin, geo.xMax, 7);
    const yTicks = niceTicks(-geo.yHalf, geo.yHalf, 5);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : 1;
    const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : 1;
    ctx.font = mono(10);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const tick of xTicks) {
      ctx.fillText(tickText(tick, xStep), geo.xToPx(tick), box.y + box.h + 7);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of yTicks) {
      ctx.fillText(tickText(tick, yStep), box.x - 8, geo.yToPx(tick));
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('x (m)', box.x + box.w, box.y + box.h + 26);
    ctx.fillText('y (m)', box.x - 8, box.y - 8);

    // Aperture note inside the incident margin.
    drawHaloText(
      ctx,
      `${slitCount === 1 ? '单缝' : slitCount === 2 ? '双缝' : `${slitCount} 缝`} · a = ${fmt(params.slitWidth, 2)} m`,
      geo.xToPx(geo.xMin + 0.1),
      box.y + box.h - 16,
      COLORS.textMuted,
      `500 9.5px ${SANS_FONT}`,
    );
  }, [divergingLut, fieldGrid, params, screen, size.dpr, size.height, size.width, time]);

  const regimeLabel = params.regime === 'far' ? '远场 · 夫琅禾费' : '近场 · 传播积分';
  return (
    <div className="canvas-panel field-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        aria-label={`孔径衍射场：${regimeLabel}，显示入射波、狭缝、波阵面和屏幕强度曲线`}
      />
      <div className="field-legend" aria-hidden="true">
        <span>
          波场 ψ / max|U|
          {params.kernel === 'spherical' ? ` · γ=${SPHERICAL_FIELD_GAMMA}` : ''}
        </span>
        <span
          className="legend-bar"
          style={{ background: `linear-gradient(90deg, ${legendStops.join(', ')})` }}
        />
        <span className="legend-ticks">
          <span>−1</span>
          <span>+1</span>
        </span>
      </div>
      <div className="canvas-badge">{regimeLabel}</div>
    </div>
  );
}
