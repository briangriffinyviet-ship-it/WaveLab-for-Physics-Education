import { useEffect, useMemo, useRef } from 'react';
import { QUALITY_PROFILES } from '../physics/config';
import { shmAt } from '../physics/shm';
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
import { COLORS, SANS_FONT } from '../theme';

interface ScopePanel {
  title: string;
  unit: string;
  color: string;
  limit: number;
  values: Float64Array;
}

function panelLimit(max: number): number {
  return Math.max(0.05, max * 1.12);
}

export function ShmScopeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvasRef);
  const shm = useLabStore((state) => state.shm);
  const time = useLabStore((state) => state.clock.time);
  const precision = useLabStore((state) => state.settings.precision);
  const profile = QUALITY_PROFILES[precision];
  const period = shm.frequency > 0 ? 1 / shm.frequency : 4;
  const windowSec = Math.min(20, Math.max(0.5, 3 * period));

  const data = useMemo(() => {
    const n = profile.shmSamples;
    const x = new Float64Array(n);
    const v = new Float64Array(n);
    const a = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const tau = -windowSec + (windowSec * i) / (n - 1);
      const sample = shmAt(shm.amplitude, shm.frequency, shm.phase, time + tau);
      x[i] = sample.x;
      v[i] = sample.v;
      a[i] = sample.a;
    }
    return { x, v, a, n };
  }, [profile.shmSamples, shm.amplitude, shm.frequency, shm.phase, time, windowSec]);

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);
    const inner = innerBox(width, height, { left: 52, right: 22, top: 18, bottom: 38 });
    if (inner.w < 20 || inner.h < 60) return;
    const gap = 18;
    const panelH = (inner.h - gap * 2) / 3;
    const boxes: PlotBox[] = [0, 1, 2].map((i) => ({
      x: inner.x,
      y: inner.y + i * (panelH + gap),
      w: inner.w,
      h: panelH,
    }));

    const maxX = shm.amplitude;
    const omega = 2 * Math.PI * shm.frequency;
    const maxV = shm.amplitude * omega;
    const maxA = shm.amplitude * omega * omega;
    const panels: ScopePanel[] = [
      { title: '位移', unit: 'm', color: COLORS.composite, limit: panelLimit(maxX), values: data.x },
      { title: '速度', unit: 'm/s', color: COLORS.blue, limit: panelLimit(maxV), values: data.v },
      { title: '加速度', unit: 'm/s²', color: COLORS.warm, limit: panelLimit(maxA), values: data.a },
    ];

    const xTicks = niceTicks(-windowSec, 0, 4);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : 1;
    const tauToX = (box: PlotBox, tau: number) =>
      box.x + ((tau + windowSec) / windowSec) * box.w;

    panels.forEach((panel, index) => {
      const box = boxes[index];
      const yToPx = (y: number) => box.y + box.h / 2 - (y / panel.limit) * (box.h / 2);
      ctx.strokeStyle = COLORS.lineStrong;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.w), Math.round(box.h));

      // Vertical time grid, shared by all three panels.
      for (const tick of xTicks) {
        const px = Math.round(tauToX(box, tick)) + 0.5;
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(px, box.y);
        ctx.lineTo(px, box.y + box.h);
        ctx.stroke();
      }

      const yTicks = niceTicks(-panel.limit, panel.limit, 2);
      const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : 1;
      for (const tick of yTicks) {
        const py = Math.round(yToPx(tick)) + 0.5;
        ctx.strokeStyle = tick === 0 ? COLORS.axis : COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(box.x, py);
        ctx.lineTo(box.x + box.w, py);
        ctx.stroke();
      }
      drawLine(ctx, box.x, yToPx(0), box.x + box.w, yToPx(0), COLORS.axis, 1.1);

      ctx.font = mono(9.5);
      ctx.fillStyle = COLORS.textMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const tick of yTicks) {
        if (tick === 0) continue;
        ctx.fillText(tickText(tick, yStep), box.x - 8, yToPx(tick));
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `600 10px ${SANS_FONT}`;
      ctx.fillStyle = panel.color;
      const title = `${panel.title} (t)`;
      ctx.fillText(title, box.x + 8, box.y + 15);
      const titleWidth = ctx.measureText(title).width;
      ctx.font = mono(9.5);
      ctx.fillStyle = COLORS.textMuted;
      ctx.fillText(panel.unit, box.x + 8 + titleWidth + 6, box.y + 15);

      // Curve.
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.strokeStyle = panel.color;
      ctx.lineWidth = index === 0 ? 1.7 : 1.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < data.n; i++) {
        const tau = -windowSec + (windowSec * i) / (data.n - 1);
        const px = tauToX(box, tau);
        const py = yToPx(panel.values[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Current value at the right edge.
      ctx.fillStyle = panel.color;
      ctx.beginPath();
      ctx.arc(tauToX(box, 0), yToPx(panel.values[data.n - 1]), 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (index === panels.length - 1) {
        ctx.font = mono(10);
        ctx.fillStyle = COLORS.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (const tick of xTicks) {
          ctx.fillText(tickText(tick, xStep), tauToX(box, tick), box.y + box.h + 8);
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('t − t_now (s)', box.x + box.w, box.y + box.h + 28);
      }
    });
  }, [data, shm.amplitude, shm.frequency, shm.phase, size.dpr, size.height, size.width, windowSec]);

  return (
    <div className="canvas-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        aria-label="简谐振动示波图：同一时间基准下的位移、速度、加速度时间曲线"
      />
    </div>
  );
}
