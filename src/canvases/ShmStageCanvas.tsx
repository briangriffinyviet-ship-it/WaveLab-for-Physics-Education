import { useEffect, useRef } from 'react';
import { shmAt } from '../physics/shm';
import {
  arrow,
  drawLine,
  mono,
  prepareCanvas,
  useCanvasSize,
} from '../render/canvas';
import { useLabStore } from '../state/store';
import { COLORS, SANS_FONT } from '../theme';
import { angleValue, fmt } from '../utils/format';

function haloText(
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
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function ShmStageCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvasRef);
  const shm = useLabStore((state) => state.shm);
  const time = useLabStore((state) => state.clock.time);
  const angleUnit = useLabStore((state) => state.settings.angleUnit);

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);
    if (width < 120 || height < 160) return;

    const sample = shmAt(shm.amplitude, shm.frequency, shm.phase, time);
    const topH = Math.floor(height * 0.56);
    const lowerTop = topH + 8;
    const titleFont = `600 9.5px ${SANS_FONT}`;
    const stepFont = `500 10px ${SANS_FONT}`;

    // Divider between oscillator and phasor.
    drawLine(ctx, 14, topH + 2, width - 14, topH + 2, COLORS.line, 1);
    haloText(ctx, '弹簧振子', 16, 16, COLORS.textMuted, titleFont);
    haloText(ctx, '相位圆（单位半径） / 旋转矢量', 16, lowerTop + 15, COLORS.textMuted, titleFont);
    haloText(
      ctx,
      `x = ${fmt(sample.x, 2)} m`,
      16,
      32,
      COLORS.accent,
      mono(10, 500),
    );
    haloText(
      ctx,
      `θ = ${fmt(angleValue(sample.theta, angleUnit), 1)}${angleUnit === 'deg' ? '°' : ' rad'}`,
      width - 16,
      16,
      COLORS.accent,
      mono(10, 500),
      'right',
    );

    // ---------------------------------------------------------------------
    // Spring-mass oscillator
    // ---------------------------------------------------------------------
    const areaLeft = 18;
    const areaRight = width - 18;
    const areaW = areaRight - areaLeft;
    const railY = 36 + (topH - 42) * 0.54;
    const massW = 46;
    const massH = 32;
    const ampPx = Math.max(24, Math.min((areaW - 114) / 2, 152));
    const eqX = width * 0.54;
    const wallX = eqX - ampPx - 36;
    const railEnd = eqX + ampPx + 38;
    const massX = eqX + (shm.amplitude > 1e-9 ? (sample.x / shm.amplitude) * ampPx : 0);
    const blockLeft = massX - massW / 2;

    // Guide rail and ±A, 0 ticks.
    drawLine(ctx, wallX - 3, railY + 25, railEnd, railY + 25, COLORS.lineStrong, 1);
    for (const tick of [-1, 0, 1]) {
      const tx = eqX + tick * ampPx;
      drawLine(ctx, tx, railY + 21, tx, railY + 29, COLORS.lineStrong, 1);
      if (Math.abs(tick * shm.amplitude) > 1e-6 || tick === 0) {
        const label = tick === 0 ? '0' : tick > 0 ? '+A' : '−A';
        haloText(
          ctx,
          label,
          tx,
          railY + 39,
          tick === 0 ? COLORS.textMuted : COLORS.textSecondary,
          mono(9.5),
          'center',
        );
      }
    }
    // Equilibrium marker.
    drawLine(ctx, eqX, railY - 30, eqX, railY + 26, COLORS.axis, 1, [2, 4]);

    // Wall.
    ctx.save();
    ctx.strokeStyle = COLORS.lineStrong;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wallX - 4, railY - 28);
    ctx.lineTo(wallX - 4, railY + 34);
    ctx.stroke();
    for (let h = railY - 24; h <= railY + 28; h += 8) {
      ctx.beginPath();
      ctx.moveTo(wallX - 4, h);
      ctx.lineTo(wallX - 12, h + 5);
      ctx.stroke();
    }
    ctx.restore();

    // Spring from wall to the mass.
    const springStart = wallX;
    const springEnd = blockLeft - 2;
    if (springEnd > springStart + 6) {
      ctx.save();
      ctx.strokeStyle = COLORS.textSecondary;
      ctx.lineWidth = 1.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const lead = Math.min(8, (springEnd - springStart) * 0.12);
      ctx.moveTo(springStart, railY);
      ctx.lineTo(springStart + lead, railY);
      const coils = 11;
      const zigStart = springStart + lead;
      const zigEnd = springEnd - lead;
      const zigLen = zigEnd - zigStart;
      for (let i = 0; i <= coils * 2; i++) {
        const t = i / (coils * 2);
        const x = zigStart + zigLen * t;
        const y = railY + (i === 0 || i === coils * 2 ? 0 : i % 2 === 0 ? 7 : -7);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(springEnd, railY);
      ctx.stroke();
      ctx.restore();
    } else {
      drawLine(ctx, springStart, railY, springEnd, railY, COLORS.textSecondary, 1.2);
    }

    // Moving mass.
    ctx.save();
    ctx.fillStyle = COLORS.panel3;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1.4;
    ctx.fillRect(blockLeft, railY - massH / 2, massW, massH);
    ctx.strokeRect(blockLeft + 0.5, railY - massH / 2 + 0.5, massW - 1, massH - 1);
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = mono(10, 600);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('m', massX, railY + 0.5);
    ctx.restore();

    // Direction arrows for v and a, whose signs come from the analytic state.
    const vNorm = sample.maxVelocity > 1e-12 ? Math.min(1, Math.abs(sample.v) / sample.maxVelocity) : 0;
    const aNorm = sample.maxAcceleration > 1e-12 ? Math.min(1, Math.abs(sample.a) / sample.maxAcceleration) : 0;
    const vSign = Math.sign(sample.v);
    const aSign = Math.sign(sample.a);
    const vY = Math.max(34, railY - 64);
    const aY = Math.max(50, railY - 82);
    if (vNorm > 1e-6) {
      const length = 12 + 38 * vNorm;
      arrow(ctx, massX, vY, massX + vSign * length, vY, COLORS.blue, 1.5, 6);
      haloText(ctx, 'v', massX + vSign * (length + 9), vY, COLORS.blue, mono(10, 600), vSign > 0 ? 'left' : 'right');
    } else {
      ctx.fillStyle = COLORS.blue;
      ctx.beginPath();
      ctx.arc(massX, vY, 2, 0, Math.PI * 2);
      ctx.fill();
      haloText(ctx, 'v = 0', massX + 8, vY, COLORS.blue, mono(9.5), 'left');
    }
    if (aNorm > 1e-6) {
      const length = 12 + 38 * aNorm;
      arrow(ctx, massX, aY, massX + aSign * length, aY, COLORS.warm, 1.5, 6);
      haloText(ctx, 'a', massX + aSign * (length + 9), aY, COLORS.warm, mono(10, 600), aSign > 0 ? 'left' : 'right');
    } else {
      ctx.fillStyle = COLORS.warm;
      ctx.beginPath();
      ctx.arc(massX, aY, 2, 0, Math.PI * 2);
      ctx.fill();
      haloText(ctx, 'a = 0', massX + 8, aY, COLORS.warm, mono(9.5), 'left');
    }

    // Direction of +x.
    arrow(ctx, railEnd - 30, railY + 54, railEnd, railY + 54, COLORS.textMuted, 1, 5);
    haloText(ctx, '+x', railEnd + 4, railY + 54, COLORS.textMuted, stepFont, 'left');

    // ---------------------------------------------------------------------
    // Phase circle (unit-radius rotating phasor)
    // ---------------------------------------------------------------------
    const cx = width * 0.52;
    const circleTop = lowerTop + 34;
    const circleBottom = height - 14;
    const cy = (circleTop + circleBottom) / 2;
    const radius = Math.max(22, Math.min(width * 0.25, (circleBottom - circleTop) / 2 - 24, 105));
    const theta = sample.theta;
    const tipX = cx + radius * Math.cos(theta);
    const tipY = cy - radius * Math.sin(theta);

    ctx.save();
    ctx.strokeStyle = COLORS.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Axis arrows.
    arrow(ctx, cx, cy, cx + radius + 24, cy, COLORS.textMuted, 1, 5);
    arrow(ctx, cx, cy, cx, cy - radius - 20, COLORS.textMuted, 1, 5);
    haloText(ctx, '+x', cx + radius + 27, cy + 2, COLORS.textMuted, stepFont);
    haloText(ctx, '+y', cx + 6, cy - radius - 25, COLORS.textMuted, stepFont);

    // Four cardinal phase labels.
    const phaseLabels = [
      { angle: 0, label: '0' },
      { angle: Math.PI / 2, label: 'π/2' },
      { angle: Math.PI, label: 'π' },
      { angle: (3 * Math.PI) / 2, label: '3π/2' },
    ];
    for (const item of phaseLabels) {
      const lx = cx + Math.cos(item.angle) * (radius + 15);
      const ly = cy - Math.sin(item.angle) * (radius + 15);
      ctx.fillStyle = COLORS.textMuted;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(item.angle) * radius, cy - Math.sin(item.angle) * radius, 1.6, 0, Math.PI * 2);
      ctx.fill();
      haloText(
        ctx,
        item.label,
        lx,
        ly,
        COLORS.textMuted,
        mono(9),
        item.angle === 0 ? 'left' : item.angle === Math.PI ? 'right' : 'center',
      );
    }

    if (shm.amplitude > 1e-9) {
      // Swept angle in the counter-clockwise mathematical direction.
      if (theta > 1e-5) {
        ctx.save();
        ctx.strokeStyle = COLORS.accent;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.23, 0, -theta, true);
        ctx.stroke();
        ctx.restore();
      }
      drawLine(ctx, tipX, tipY, tipX, cy, COLORS.accent, 1, [2, 4]);
      drawLine(ctx, cx, cy, tipX, tipY, COLORS.composite, 2);
      ctx.fillStyle = COLORS.composite;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.accent;
      ctx.beginPath();
      ctx.arc(tipX, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      haloText(
        ctx,
        `x/A = ${fmt(Math.cos(theta), 2)}`,
        cx,
        cy + radius + 24,
        COLORS.accent,
        mono(9.5, 500),
        'center',
      );
    } else {
      haloText(ctx, 'A = 0 · 无旋转矢量', cx, cy, COLORS.textSecondary, `500 11px ${SANS_FONT}`, 'center');
    }
    ctx.restore();
  }, [angleUnit, shm, size.dpr, size.height, size.width, time]);

  return (
    <div className="canvas-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        aria-label="简谐振子动画与相位圆：显示质量块位移、速度和加速度方向，以及旋转矢量的当前相位"
      />
    </div>
  );
}
