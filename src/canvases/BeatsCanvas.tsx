import { useEffect, useMemo, useRef } from 'react';
import { QUALITY_PROFILES } from '../physics/config';
import { effectiveBeatWindow } from '../physics/beats';
import { TAU } from '../physics/math';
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

interface Layout {
  signal: PlotBox;
  envelope: PlotBox;
  width: number;
  height: number;
}

function makeLayout(width: number, height: number): Layout {
  const inner = innerBox(width, height, { left: 56, right: 20, top: 26, bottom: 36 });
  const gap = 22;
  const signalH = Math.floor((inner.h - gap) * 0.64);
  const envelopeH = Math.max(40, inner.h - gap - signalH);
  return {
    signal: { x: inner.x, y: inner.y, w: inner.w, h: signalH },
    envelope: { x: inner.x, y: inner.y + signalH + gap, w: inner.w, h: envelopeH },
    width,
    height,
  };
}

export function BeatsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvasRef);
  const beats = useLabStore((state) => state.beats);
  const time = useLabStore((state) => state.clock.time);
  const precision = useLabStore((state) => state.settings.precision);
  const profile = QUALITY_PROFILES[precision];
  const windowSec = useMemo(
    () => effectiveBeatWindow(beats.waves, beats.autoWindow, beats.windowSec),
    [beats.autoWindow, beats.windowSec, beats.waves],
  );
  const frequencies = beats.waves.map((wave) => wave.frequency);
  const maxFrequency = Math.max(0.05, ...frequencies);
  const minFrequency = Math.min(...frequencies, maxFrequency);
  const spread = Math.max(0, maxFrequency - minFrequency);
  const envelopeSamplesNeeded =
    Math.ceil(Math.max(0.35, spread) * windowSec * 14) + 1;
  const envelopeUndersampled = envelopeSamplesNeeded > profile.beatSamples;

  useEffect(() => {
    const ctx = prepareCanvas(canvasRef.current, size.width, size.height, size.dpr);
    if (!ctx) return;
    const width = size.width;
    const height = size.height;
    ctx.fillStyle = COLORS.plot;
    ctx.fillRect(0, 0, width, height);
    const layout = makeLayout(width, height);
    if (layout.signal.w < 20 || layout.signal.h < 20 || layout.envelope.h < 20) return;

    const sumAmplitude = beats.waves.reduce((acc, wave) => acc + Math.max(0, wave.amplitude), 0);
    const yLimit = Math.max(0.3, sumAmplitude) * 1.08;

    // When carriers are denser than the screen can resolve, the upper panel
    // switches to a true zoom of the latest few carrier cycles. The lower panel
    // keeps the full beat window, so the envelope and its period remain visible.
    const dense =
      (maxFrequency * windowSec) / Math.max(1, layout.signal.w) > 0.2;
    const zoomCycles = 8;
    const topWindow = dense ? zoomCycles / maxFrequency : windowSec;
    const zoomSamples = Math.ceil(zoomCycles * profile.beatSamplesPerCycle) + 1;
    const normalSamples = Math.ceil(windowSec * maxFrequency * profile.beatSamplesPerCycle) + 1;
    const topSamples = Math.min(
      profile.beatSamples,
      Math.max(dense ? 180 : 240, dense ? zoomSamples : normalSamples),
    );
    const envelopeSamples = Math.min(
      profile.beatSamples,
      Math.max(profile.beatEnvelopeSamples, envelopeSamplesNeeded),
    );

    const total = new Float64Array(topSamples);
    const envelopeAtTop = new Float64Array(topSamples);
    const components = beats.waves.map(() => new Float64Array(topSamples));

    for (let i = 0; i < topSamples; i++) {
      const tau = -topWindow + (topWindow * i) / (topSamples - 1);
      const t = time + tau;
      let re = 0;
      let im = 0;
      for (let w = 0; w < beats.waves.length; w++) {
        const wave = beats.waves[w];
        const theta = TAU * wave.frequency * t + wave.phase;
        const cosine = Math.cos(theta);
        const sine = Math.sin(theta);
        const value = wave.amplitude * cosine;
        components[w][i] = value;
        re += value;
        im += wave.amplitude * sine;
      }
      total[i] = re;
      envelopeAtTop[i] = Math.hypot(re, im);
    }

    const envelopeOnly = new Float64Array(envelopeSamples);
    for (let i = 0; i < envelopeSamples; i++) {
      const tau = -windowSec + (windowSec * i) / (envelopeSamples - 1);
      const t = time + tau;
      let re = 0;
      let im = 0;
      for (const wave of beats.waves) {
        const theta = TAU * wave.frequency * t + wave.phase;
        re += wave.amplitude * Math.cos(theta);
        im += wave.amplitude * Math.sin(theta);
      }
      envelopeOnly[i] = Math.hypot(re, im);
    }

    const xForTau = (box: PlotBox, tau: number, span: number) =>
      box.x + ((tau + span) / span) * box.w;
    const signalY = (y: number) =>
      layout.signal.y + layout.signal.h / 2 - (y / yLimit) * (layout.signal.h / 2);
    const envelopeY = (value: number) =>
      layout.envelope.y + layout.envelope.h - (value / yLimit) * layout.envelope.h;

    // Background panels.
    for (const box of [layout.signal, layout.envelope]) {
      ctx.fillStyle = COLORS.plot;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = COLORS.lineStrong;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.w), Math.round(box.h));
    }

    const topTicks = niceTicks(-topWindow, 0, 4);
    const windowTicks = niceTicks(-windowSec, 0, 4);
    const windowStep = windowTicks.length > 1 ? Math.abs(windowTicks[1] - windowTicks[0]) : 1;

    // Shared time guides; the two plots can use different spans in dense mode.
    for (const box of [layout.signal, layout.envelope]) {
      const span = box === layout.signal ? topWindow : windowSec;
      const ticks = box === layout.signal ? topTicks : windowTicks;
      for (const tick of ticks) {
        const px = Math.round(xForTau(box, tick, span)) + 0.5;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, box.y);
        ctx.lineTo(px, box.y + box.h);
        ctx.stroke();
      }
      const nowX = Math.round(xForTau(box, 0, span)) + 0.5;
      ctx.strokeStyle = COLORS.accent;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(nowX, box.y);
      ctx.lineTo(nowX, box.y + box.h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const signalTicks = niceTicks(-yLimit, yLimit, 4);
    const envelopeTicks = niceTicks(0, yLimit, 3);
    const signalStep = signalTicks.length > 1 ? Math.abs(signalTicks[1] - signalTicks[0]) : 1;
    const envelopeStep = envelopeTicks.length > 1 ? Math.abs(envelopeTicks[1] - envelopeTicks[0]) : 1;

    // Signal axes and labels.
    for (const tick of signalTicks) {
      const py = Math.round(signalY(tick)) + 0.5;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(layout.signal.x, py);
      ctx.lineTo(layout.signal.x + layout.signal.w, py);
      ctx.stroke();
    }
    drawLine(ctx, layout.signal.x, signalY(0), layout.signal.x + layout.signal.w, signalY(0), COLORS.axis, 1.2);
    drawLine(ctx, layout.signal.x, layout.signal.y, layout.signal.x, layout.signal.y + layout.signal.h, COLORS.axis, 1);
    ctx.font = mono(10.5);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of signalTicks) {
      ctx.fillText(tickText(tick, signalStep), layout.signal.x - 9, signalY(tick));
    }
    ctx.fillStyle = COLORS.textSecondary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('y (m)', layout.signal.x, layout.signal.y - 10);
    ctx.font = mono(9.5);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText(
      dense ? `载波局部 · 最近 ${zoomCycles} 个周期` : '合成波与分波',
      layout.signal.x + layout.signal.w,
      layout.signal.y - 10,
    );

    // Signal curves. In dense mode the upper panel is a real zoom over a
    // shorter time span; it is not an invented carrier shape.
    ctx.save();
    ctx.beginPath();
    ctx.rect(layout.signal.x, layout.signal.y, layout.signal.w, layout.signal.h);
    ctx.clip();
    if (beats.showComponents) {
      for (let w = 0; w < beats.waves.length; w++) {
        const data = components[w];
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = beats.waves[w].color;
        ctx.lineWidth = 1.05;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < topSamples; i++) {
          const tau = -topWindow + (topWindow * i) / (topSamples - 1);
          const px = xForTau(layout.signal, tau, topWindow);
          const py = signalY(data[i]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.save();
    ctx.strokeStyle = COLORS.composite;
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < topSamples; i++) {
      const tau = -topWindow + (topWindow * i) / (topSamples - 1);
      const px = xForTau(layout.signal, tau, topWindow);
      const py = signalY(total[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
    if (beats.showEnvelope && !dense) {
      ctx.save();
      ctx.strokeStyle = COLORS.accent;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 4]);
      for (const sign of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i < topSamples; i++) {
          const tau = -topWindow + (topWindow * i) / (topSamples - 1);
          const px = xForTau(layout.signal, tau, topWindow);
          const py = signalY(envelopeAtTop[i] * sign);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // Current values at tau = 0.
    const nowSignalX = xForTau(layout.signal, 0, topWindow);
    ctx.fillStyle = COLORS.composite;
    ctx.beginPath();
    ctx.arc(nowSignalX, signalY(total[topSamples - 1]), 3, 0, Math.PI * 2);
    ctx.fill();

    // Envelope panel: always the full beat window.
    for (const tick of envelopeTicks) {
      const py = Math.round(envelopeY(tick)) + 0.5;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(layout.envelope.x, py);
      ctx.lineTo(layout.envelope.x + layout.envelope.w, py);
      ctx.stroke();
    }
    drawLine(
      ctx,
      layout.envelope.x,
      layout.envelope.y + layout.envelope.h,
      layout.envelope.x + layout.envelope.w,
      layout.envelope.y + layout.envelope.h,
      COLORS.axis,
      1,
    );
    drawLine(
      ctx,
      layout.envelope.x,
      layout.envelope.y,
      layout.envelope.x,
      layout.envelope.y + layout.envelope.h,
      COLORS.axis,
      1,
    );
    ctx.font = mono(10.5);
    ctx.fillStyle = COLORS.textMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of envelopeTicks) {
      ctx.fillText(tickText(tick, envelopeStep), layout.envelope.x - 9, envelopeY(tick));
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = mono(10);
    ctx.fillText(
      dense ? '包络 |yₐ|（完整拍窗）' : '包络 |yₐ| (m)',
      layout.envelope.x,
      layout.envelope.y - 8,
    );
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = mono(10.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const tick of windowTicks) {
      ctx.fillText(
        tickText(tick, windowStep),
        xForTau(layout.envelope, tick, windowSec),
        layout.envelope.y + layout.envelope.h + 8,
      );
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('t − t_now (s)', layout.envelope.x + layout.envelope.w, layout.envelope.y + layout.envelope.h + 27);

    // Envelope fill + line.
    ctx.save();
    ctx.beginPath();
    ctx.rect(layout.envelope.x, layout.envelope.y, layout.envelope.w, layout.envelope.h);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(layout.envelope.x, layout.envelope.y + layout.envelope.h);
    for (let i = 0; i < envelopeSamples; i++) {
      const tau = -windowSec + (windowSec * i) / (envelopeSamples - 1);
      ctx.lineTo(xForTau(layout.envelope, tau, windowSec), envelopeY(envelopeOnly[i]));
    }
    ctx.lineTo(layout.envelope.x + layout.envelope.w, layout.envelope.y + layout.envelope.h);
    ctx.closePath();
    ctx.fillStyle = COLORS.accent;
    ctx.globalAlpha = 0.09;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1.35;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < envelopeSamples; i++) {
      const tau = -windowSec + (windowSec * i) / (envelopeSamples - 1);
      const px = xForTau(layout.envelope, tau, windowSec);
      const py = envelopeY(envelopeOnly[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    const nowEnvX = xForTau(layout.envelope, 0, windowSec);
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.arc(nowEnvX, envelopeY(envelopeOnly[envelopeSamples - 1]), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }, [
    beats,
    envelopeSamplesNeeded,
    maxFrequency,
    minFrequency,
    profile,
    size.dpr,
    size.height,
    size.width,
    time,
    windowSec,
  ]);

  return (
    <div className="canvas-panel">
      <canvas
        ref={canvasRef}
        className="sim-canvas"
        aria-label="拍现象示波图：上方为分波与合成波，下方为完整时间窗内的解析包络。载波过密时上方自动放大到最近若干载波周期，下方仍显示完整拍窗。"
      />
      {envelopeUndersampled ? (
        <div className="canvas-note">
          当前频率跨度与窗宽使包络采样达到上限，包络可能欠采样；可缩短时间窗或提高精度。
        </div>
      ) : null}
    </div>
  );
}
