import { useEffect, useRef } from 'react';
import { QUALITY_PROFILES } from '../physics/config';
import {
  lissajousPosition,
  lissajousSampleCount,
} from '../physics/lissajous';
import {
  drawLine,
  fitBox,
  mono,
  niceTicks,
  prepareCanvas,
  tickText,
  useCanvasSize,
} from '../render/canvas';
import { useLabStore } from '../state/store';
import { COLORS } from '../theme';

export function LissajousCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvasRef);
  const lissajous = useLabStore((state) => state.lissajous);
  const time = useLabStore((state) => state.clock.time);
  const precision = useLabStore((state) => state.settings.precision);
  const profile = QUALITY_PROFILES[precision];

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);
    const box = fitBox(width, height, { left: 38, right: 28, top: 30, bottom: 38 }, 1);
    if (box.w < 20 || box.h < 20) return;

    const extent = Math.max(lissajous.ax, lissajous.ay, 0.4) * 1.12;
    const xToPx = (x: number) => box.x + ((x + extent) / (2 * extent)) * box.w;
    const yToPx = (y: number) => box.y + ((extent - y) / (2 * extent)) * box.h;

    ctx.strokeStyle = COLORS.lineStrong;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.w), Math.round(box.h));

    // Equal-scale square grid.
    const ticks = niceTicks(-extent, extent, 6);
    const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 1;
    for (const tick of ticks) {
      const px = xToPx(tick);
      const py = yToPx(tick);
      ctx.strokeStyle = tick === 0 ? COLORS.axis : COLORS.grid;
      ctx.lineWidth = tick === 0 ? 1.1 : 1;
      ctx.beginPath();
      ctx.moveTo(px, box.y);
      ctx.lineTo(px, box.y + box.h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(box.x, py);
      ctx.lineTo(box.x + box.w, py);
      ctx.stroke();
    }
    ctx.font = mono(10);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const tick of ticks) {
      ctx.fillText(tickText(tick, step), xToPx(tick), box.y + box.h + 8);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of ticks) {
      ctx.fillText(tickText(tick, step), box.x - 8, yToPx(tick));
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText('x', box.x + box.w, box.y + box.h + 29);
    ctx.textAlign = 'left';
    ctx.fillText('y', box.x + 8, box.y + 14);

    const point = lissajousPosition(
      lissajous.ax,
      lissajous.ay,
      lissajous.fx,
      lissajous.fy,
      lissajous.deltaPhase,
      time,
    );
    const px = xToPx(point.x);
    const py = yToPx(point.y);

    // Current point projections make the two coordinate components readable.
    drawLine(ctx, px, py, px, yToPx(0), COLORS.accent, 1, [2, 4]);
    drawLine(ctx, px, py, xToPx(0), py, COLORS.accent, 1, [2, 4]);

    if (lissajous.showTrail) {
      const startTime = lissajous.trailResetAt > time ? 0 : Math.max(0, lissajous.trailResetAt);
      const samples = lissajousSampleCount(
        lissajous.fx,
        lissajous.fy,
        startTime,
        time,
        profile.lissajousSamplesPerCycle,
        profile.lissajousMaxPoints,
      );
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.strokeStyle = COLORS.accent;
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 1.25;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      const from = startTime;
      const span = Math.max(1e-9, time - from);
      for (let i = 0; i < samples; i++) {
        const t = from + (span * i) / (samples - 1);
        const p = lissajousPosition(
          lissajous.ax,
          lissajous.ay,
          lissajous.fx,
          lissajous.fy,
          lissajous.deltaPhase,
          t,
        );
        const x = xToPx(p.x);
        const y = yToPx(p.y);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Moving endpoint and a small ring.
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.fillStyle = COLORS.composite;
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, [lissajous, profile, size.dpr, size.height, size.width, time]);

  return (
    <div className="canvas-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        aria-label="李萨如轨迹：横轴为 x 振动，纵轴为 y 振动，显示保留轨迹和当前运动点"
      />
    </div>
  );
}
