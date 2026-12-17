import type { AngleUnit } from '../physics/types';

export function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = value.toFixed(digits);
  return rounded === '-0.00' || rounded === '-0.0' || rounded === '-0' ? rounded.slice(1) : rounded;
}

export function fmtSigned(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  const text = fmt(Math.abs(value), digits);
  if (Number(text) === 0) return text;
  return value < 0 ? `−${text}` : `+${text}`;
}

export function fmtInteger(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return Math.round(value).toString();
}

export function angleValue(radians: number, unit: AngleUnit): number {
  return unit === 'deg' ? (radians * 180) / Math.PI : radians;
}

export function fmtAngle(radians: number, unit: AngleUnit, digits = 1): string {
  const value = angleValue(radians, unit);
  return `${fmt(value, digits)}${unit === 'deg' ? '°' : ' rad'}`;
}

export function displayName(name: string, fallback = '未命名波源'): string {
  const trimmed = name.trim();
  return trimmed || fallback;
}

export function fmtPeriod(period: number, unit = 's'): string {
  if (!Number.isFinite(period)) return '—';
  if (period < 0.001) return `${fmt(period * 1e6, 1)} µ${unit}`;
  if (period < 0.1) return `${fmt(period * 1000, 2)} m${unit}`;
  return `${fmt(period, 2)} ${unit}`;
}

export function fmtFrequency(frequency: number): string {
  if (!Number.isFinite(frequency)) return '—';
  if (frequency >= 100) return `${fmt(frequency, 1)} Hz`;
  return `${fmt(frequency, 2)} Hz`;
}

export function fmtLength(length: number, digits = 2): string {
  return `${fmt(length, digits)} m`;
}

export function fmtSpeed(speed: number): string {
  return `${fmt(speed, 2)} m/s`;
}

export function fmtTime(seconds: number): string {
  return `${fmt(seconds, 2)} s`;
}

export function shortLabel(name: string, max = 12): string {
  const value = name.trim() || '—';
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
