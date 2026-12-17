import { useLayoutEffect, useState, type RefObject } from 'react';
import { COLORS, MONO_FONT } from '../theme';

export interface CanvasSize {
  width: number;
  height: number;
  dpr: number;
}

export interface PlotBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Margins {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>): CanvasSize {
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0, dpr: 1 });

  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(0, Math.floor(rect.width));
      const height = Math.max(0, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setSize((previous) =>
        previous.width === width && previous.height === height && previous.dpr === dpr
          ? previous
          : { width, height, dpr },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref]);

  return size;
}

/**
 * Resize the backing store for a high-DPI screen and return a context already
 * scaled to CSS pixels. The canvas element is expected to fill its parent with
 * `width: 100%; height: 100%`.
 */
export function prepareCanvas(
  canvas: HTMLCanvasElement | null,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): CanvasRenderingContext2D | null {
  if (!canvas || cssWidth <= 0 || cssHeight <= 0) return null;
  const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  return ctx;
}

export function innerBox(width: number, height: number, margins: Margins): PlotBox {
  return {
    x: margins.left,
    y: margins.top,
    w: Math.max(0, width - margins.left - margins.right),
    h: Math.max(0, height - margins.top - margins.bottom),
  };
}

export function fitBox(
  width: number,
  height: number,
  margins: Margins,
  worldAspect: number,
): PlotBox {
  const inner = innerBox(width, height, margins);
  if (inner.w <= 0 || inner.h <= 0) return inner;
  const safeAspect = Number.isFinite(worldAspect) && worldAspect > 0 ? worldAspect : 1;
  let plotW = inner.w;
  let plotH = plotW / safeAspect;
  if (plotH > inner.h) {
    plotH = inner.h;
    plotW = plotH * safeAspect;
  }
  return {
    x: inner.x + (inner.w - plotW) / 2,
    y: inner.y + (inner.h - plotH) / 2,
    w: plotW,
    h: plotH,
  };
}

export function niceTicks(min: number, max: number, approximate = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const span = max - min;
  const rawStep = span / Math.max(1, approximate);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let step: number;
  if (normalized <= 1.2) step = 1;
  else if (normalized <= 2.4) step = 2;
  else if (normalized <= 6) step = 5;
  else step = 10;
  step *= magnitude;
  const start = Math.ceil((min - step * 1e-9) / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= max + step * 1e-9; value += step) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

export function tickText(value: number, step = 1): string {
  if (value === 0) return '0';
  const magnitude = Math.max(Math.abs(value), 1e-9);
  const digits = Math.max(0, Math.min(4, Math.ceil(-Math.log10(step)) + (step < 1 ? 1 : 0)));
  if (magnitude >= 1000) return value.toExponential(1);
  if (magnitude < 0.01) return value.toExponential(1);
  return Number(value.toFixed(digits)).toString();
}

export function mono(size: number, weight = 400): string {
  return `${weight} ${size}px ${MONO_FONT}`;
}

export function drawLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string = COLORS.line,
  lineWidth: number = 1,
  dash?: number[],
): void {
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dash) ctx.setLineDash(dash);
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function arrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string = COLORS.textSecondary,
  lineWidth: number = 1.5,
  head: number = 7,
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (length < 0.5) return;
  const h = Math.min(head, length * 0.6);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - h * Math.cos(angle - Math.PI / 7), y2 - h * Math.sin(angle - Math.PI / 7));
  ctx.lineTo(x2 - h * Math.cos(angle + Math.PI / 7), y2 - h * Math.sin(angle + Math.PI / 7));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.moveTo(x - radius - 3, y);
  ctx.lineTo(x + radius + 3, y);
  ctx.moveTo(x, y - radius - 3);
  ctx.lineTo(x, y + radius + 3);
  ctx.stroke();
  ctx.restore();
}

export function clampToBox(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Linear interpolation of RGB colours, both in #rrggbb form. */
export function mixColor(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const amount = Math.min(1, Math.max(0, t));
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * amount);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * amount);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * amount);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return [0, 0, 0];
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}
