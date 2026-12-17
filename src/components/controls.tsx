import {
  useEffect,
  forwardRef,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { clamp, degToRad, radToDeg, wrapPhase } from '../physics/math';
import type { AngleUnit } from '../physics/types';
import { useLabStore } from '../state/store';
import { angleValue, fmt } from '../utils/format';
import { Icon, type IconName } from './Icon';

export function Section({
  title,
  eyebrow,
  action,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className ? `section ${className}` : 'section'}>
      <div className="section-head">
        <div>
          {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
          <h2>{title}</h2>
        </div>
        {action ? <div className="section-action">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="hint">{children}</p>;
}

export function Button({
  children,
  variant = 'default',
  size = 'md',
  icon,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  icon?: IconName;
}) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} btn-${size} ${className}`.trim()}
      {...rest}
    >
      {icon ? <Icon name={icon} size={size === 'sm' ? 13 : 15} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    icon: IconName;
    label: string;
    active?: boolean;
    size?: number;
  }
>(function IconButton(
  { icon, label, active = false, size = 16, className = '', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`icon-btn ${active ? 'is-active' : ''} ${className}`.trim()}
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
});

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  title?: string;
  disabled?: boolean;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  small = false,
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  small?: boolean;
}) {
  return (
    <div className={`segmented ${small ? 'segmented-small' : ''}`} role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'is-active' : ''}
          aria-pressed={option.value === value}
          title={option.title}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  title,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  title?: string;
}) {
  const id = useId();
  return (
    <label className={`check-row ${disabled ? 'is-disabled' : ''}`} htmlFor={id} title={title}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="check-box" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

interface NumericFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  digits: number;
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function NumericField({
  label,
  value,
  min,
  max,
  digits,
  unit,
  onChange,
  disabled = false,
  ariaLabel,
}: NumericFieldProps) {
  const [draft, setDraft] = useState(() => fmt(value, digits));
  const focused = useRef(false);
  const id = useId();

  useEffect(() => {
    if (!focused.current) setDraft(fmt(value, digits));
  }, [value, digits]);

  const commit = (text: string) => {
    const parsed = Number(text.replace(',', '.').trim());
    if (!Number.isFinite(parsed) || text.trim() === '') return false;
    onChange(clamp(parsed, min, max));
    return true;
  };

  return (
    <div className="num-field" title={`${label}（${fmt(min, digits)} – ${fmt(max, digits)}${unit ? ` ${unit}` : ''}）`}>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel ?? `${label}数值`}
        value={draft}
        disabled={disabled}
        onFocus={(event) => {
          focused.current = true;
          event.currentTarget.select();
        }}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          const parsed = Number(next.replace(',', '.').trim());
          if (next.trim() !== '' && Number.isFinite(parsed)) {
            if (parsed >= min && parsed <= max) onChange(parsed);
          }
        }}
        onBlur={() => {
          focused.current = false;
          const text = draft;
          if (!commit(text)) {
            setDraft(fmt(value, digits));
          } else {
            const parsed = Number(text.replace(',', '.').trim());
            setDraft(fmt(clamp(parsed, min, max), digits));
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          } else if (event.key === 'Escape') {
            setDraft(fmt(value, digits));
            focused.current = false;
            event.currentTarget.blur();
          }
        }}
      />
      {unit ? <span className="num-unit">{unit}</span> : null}
    </div>
  );
}

export function ParamControl({
  label,
  value,
  min,
  max,
  step,
  digits = 2,
  unit,
  slider = 'linear',
  onChange,
  disabled = false,
  hint,
  linked = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  digits?: number;
  unit?: string;
  slider?: 'linear' | 'log';
  onChange: (value: number) => void;
  disabled?: boolean;
  hint?: string;
  linked?: boolean;
}) {
  const logarithmic = slider === 'log' && min > 0;
  const linearStep = step ?? (max - min) / 1000;
  const sliderValue = logarithmic
    ? Math.round(
        (Math.log(clamp(value, min, max) / min) / Math.log(max / min)) * 1000,
      )
    : clamp(value, min, max);

  return (
    <div className={`param ${disabled ? 'is-disabled' : ''}`}>
      <div className="param-head">
        <div className="param-label">
          <span>{label}</span>
          {linked ? <span className="tag">联动</span> : null}
        </div>
        <NumericField
          label={label}
          value={value}
          min={min}
          max={max}
          digits={digits}
          unit={unit}
          onChange={onChange}
          disabled={disabled}
        />
      </div>
      <input
        className="range"
        type="range"
        aria-label={`${label}滑块`}
        min={logarithmic ? 0 : min}
        max={logarithmic ? 1000 : max}
        step={logarithmic ? 1 : linearStep}
        value={sliderValue}
        disabled={disabled}
        onChange={(event) => {
          const raw = Number(event.target.value);
          const next = logarithmic ? min * Math.pow(max / min, raw / 1000) : raw;
          onChange(next);
        }}
      />
      {hint ? <div className="param-hint">{hint}</div> : null}
    </div>
  );
}

export function PhaseControl({
  label = '初相位 φ',
  value,
  onChange,
  quick,
  showQuick = false,
}: {
  label?: string;
  value: number;
  onChange: (radians: number) => void;
  quick?: readonly number[];
  showQuick?: boolean;
}) {
  const angleUnit = useLabStore((state) => state.settings.angleUnit);
  const unit = angleUnit === 'deg' ? '°' : 'rad';
  const min = 0;
  const max = angleUnit === 'deg' ? 360 : Math.PI * 2;
  const display = angleUnit === 'deg' ? radToDeg(wrapPhase(value)) : wrapPhase(value);
  const step = angleUnit === 'deg' ? 1 : 0.01;

  return (
    <div className="phase-control">
      <ParamControl
        label={label}
        value={Number(display.toFixed(angleUnit === 'deg' ? 4 : 5))}
        min={min}
        max={max}
        step={step}
        digits={angleUnit === 'deg' ? 1 : 3}
        unit={unit}
        onChange={(next) =>
          onChange(angleUnit === 'deg' ? degToRad(next) : wrapPhase(next))
        }
      />
      {showQuick && quick && quick.length > 0 ? (
        <div className="phase-quick">
          {quick.map((degrees) => (
            <button
              key={degrees}
              type="button"
              className={`chip ${Math.abs(wrapPhase(value) - degToRad(degrees)) < 1e-6 ? 'is-active' : ''}`}
              onClick={() => onChange(degToRad(degrees))}
            >
              {degrees}°
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-field">
      <span className="text-field-label">{label}</span>
      <input
        type="text"
        aria-label={label}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        {...rest}
      />
    </label>
  );
}

export function ReadoutStrip({
  items,
  footer,
}: {
  items: Array<{ label: string; value: string; tone?: 'warm' | 'accent' | 'danger' | 'ok' }>;
  footer?: ReactNode;
}) {
  return (
    <div className="readout-strip">
      <div className="readout-items">
        {items.map((item) => (
          <div className={`readout-item ${item.tone ? `tone-${item.tone}` : ''}`} key={item.label}>
            <span className="readout-label">{item.label}</span>
            <span className="readout-value">{item.value}</span>
          </div>
        ))}
      </div>
      {footer ? <div className="readout-footer">{footer}</div> : null}
    </div>
  );
}

export function AngleUnitLabel({ unit }: { unit: AngleUnit }) {
  return <span>{unit === 'deg' ? '度' : '弧度'}</span>;
}

export function angleToDisplay(radians: number, unit: AngleUnit, digits = 1): string {
  return `${fmt(angleValue(radians, unit), digits)}${unit === 'deg' ? '°' : ' rad'}`;
}
