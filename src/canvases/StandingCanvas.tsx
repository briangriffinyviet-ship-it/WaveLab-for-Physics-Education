import { useEffect, useMemo, useRef } from 'react';
import { STANDING_LIMITS } from '../physics/config';
import { angularFrequency, waveNumber } from '../physics/math';
import {
  standingAnalysis,
  standingWaveValue,
} from '../physics/standing';
import {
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
import { COLORS } from '../theme';

interface StandingGeometry {
  plot: PlotBox;
  yLimit: number;
  xMin: number;
  xMax: number;
}

function makeGeometry(width: number, height: number, yLimit: number): StandingGeometry {
  return {
    plot: innerBox(width, height, { left: 54, right: 20, top: 46, bottom: 34 }),
    yLimit,
    xMin: -STANDING_LIMITS.xExtent,
    xMax: STANDING_LIMITS.xExtent,
  };
}

export function StandingCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvasRef);
  const standing = useLabStore((state) => state.standing);
  const time = useLabStore((state) => state.clock.time);
  const analysis = useMemo(
    () => standingAnalysis(standing.a, standing.b, STANDING_LIMITS.xExtent),
    [standing.a, standing.b],
  );

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);

    const yLimit = Math.max(1.4, analysis.envelopePeak, standing.a.amplitude + standing.b.amplitude) * 1.12 + 0.15;
    const geo = makeGeometry(width, height, yLimit);
    const { plot } = geo;
    if (plot.w < 20 || plot.h < 20) return;

    const xToPx = (x: number) => plot.x + ((x - geo.xMin) / (geo.xMax - geo.xMin)) * plot.w;
    const yToPx = (y: number) => plot.y + plot.h / 2 - (y / geo.yLimit) * (plot.h / 2);

    const xTicks = niceTicks(geo.xMin, geo.xMax, 8);
    const yTicks = niceTicks(-geo.yLimit, geo.yLimit, 4);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : 1;
    const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : 1;
    ctx.save();
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (const tick of xTicks) {
      const px = Math.round(xToPx(tick)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(px, plot.y);
      ctx.lineTo(px, plot.y + plot.h);
      ctx.stroke();
    }
    for (const tick of yTicks) {
      const py = Math.round(yToPx(tick)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(plot.x, py);
      ctx.lineTo(plot.x + plot.w, py);
      ctx.stroke();
    }
    ctx.restore();

    drawLine(ctx, plot.x, yToPx(0), plot.x + plot.w, yToPx(0), COLORS.axis, 1.2);
    drawLine(ctx, plot.x, plot.y, plot.x, plot.y + plot.h, COLORS.axis, 1);
    drawLine(ctx, plot.x, plot.y + plot.h, plot.x + plot.w, plot.y + plot.h, COLORS.axis, 1);

    ctx.font = mono(10.5);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const tick of xTicks) ctx.fillText(tickText(tick, xStep), xToPx(tick), plot.y + plot.h + 8);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of yTicks) ctx.fillText(tickText(tick, yStep), plot.x - 9, yToPx(tick));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = mono(10.5);
    ctx.fillText('x (m)', plot.x + plot.w, plot.y + plot.h + 27);
    ctx.fillText('y (m)', plot.x - 8, plot.y - 8);

    const sampleCount = Math.min(3200, Math.max(600, Math.ceil(plot.w * 1.4)));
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
        const px = xToPx(x);
        const py = yToPx(valueAt(x));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (standing.showComponents) {
      const kA = waveNumber(standing.a.wavelength);
      const omegaA = angularFrequency(standing.a.frequency);
      const kB = waveNumber(standing.b.wavelength);
      const omegaB = angularFrequency(standing.b.frequency);
      drawCurve(
        (x) =>
          standing.a.amplitude *
          Math.cos(
            kA * standing.a.direction * x - omegaA * time + standing.a.phase,
          ),
        COLORS.blue,
        1.15,
        0.65,
      );
      drawCurve(
        (x) =>
          standing.b.amplitude *
          Math.cos(
            kB * standing.b.direction * x - omegaB * time + standing.b.phase,
          ),
        COLORS.warm,
        1.15,
        0.65,
      );
    }

    // The actual sum is always drawn, even when the ideal standing-wave
    // conditions are not met.
    drawCurve(
      (x) => standingWaveValue(standing.a, standing.b, x, time),
      COLORS.composite,
      2.2,
      1,
    );

    const envelopeAt = analysis.envelopeAt;
    if (standing.showEnvelope && analysis.stable && envelopeAt) {
      drawCurve((x) => envelopeAt(x) ?? 0, COLORS.accent, 1.15, 0.95, [5, 4]);
      drawCurve((x) => -(envelopeAt(x) ?? 0), COLORS.accent, 1.15, 0.95, [5, 4]);
    }

    // Leave the curve clip before drawing the node/antinode markers in the
    // top margin. Their labels would otherwise be clipped away.
    ctx.restore();

    // Node and antinode markers.
    if (standing.showNodes && analysis.stable) {
      const spacingPx =
        analysis.perfectNodePositions.length > 1
          ? Math.abs(xToPx(analysis.perfectNodePositions[1]) - xToPx(analysis.perfectNodePositions[0]))
          : 100;
      const label = spacingPx > 26;
      ctx.save();
      ctx.lineWidth = 1;
      for (const x of analysis.perfectNodePositions) {
        const px = xToPx(x);
        ctx.strokeStyle = COLORS.blue;
        ctx.globalAlpha = 0.22;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(px, plot.y);
        ctx.lineTo(px, plot.y + plot.h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.moveTo(px, plot.y - 2);
        ctx.lineTo(px - 3.5, plot.y - 8);
        ctx.lineTo(px + 3.5, plot.y - 8);
        ctx.closePath();
        ctx.fill();
        if (label) {
          ctx.font = mono(9);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText('节', px, plot.y - 10);
        }
      }
      for (const x of analysis.antinodePositions) {
        const px = xToPx(x);
        ctx.strokeStyle = COLORS.warm;
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.moveTo(px, plot.y);
        ctx.lineTo(px, plot.y + plot.h);
        ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = COLORS.warm;
        ctx.beginPath();
        ctx.moveTo(px, plot.y - 2);
        ctx.lineTo(px - 3.5, plot.y - 8);
        ctx.lineTo(px + 3.5, plot.y - 8);
        ctx.closePath();
        ctx.fill();
        if (label) {
          ctx.font = mono(9);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText('腹', px, plot.y - 10);
        }
      }
      ctx.restore();
    }
  }, [analysis, size.dpr, size.height, size.width, standing, time]);

  const unstable = !analysis.stable;
  return (
    <div className="canvas-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        aria-label="驻波图：两条反向行波及其合成波形，标记波节与波腹"
      />
      {unstable ? (
        <div className="canvas-note">
          条件不满足（等幅、同频、同波长、反向）：当前显示真实的一般叠加，不绘制标准驻波节点。
        </div>
      ) : null}
    </div>
  );
}
