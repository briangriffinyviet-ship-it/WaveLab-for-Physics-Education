import { displayName } from '../utils/format';
import { IconButton } from './controls';

interface SourceRowProps {
  name: string;
  color: string;
  meta: string;
  selected: boolean;
  active?: boolean;
  enabled?: boolean;
  onSelect: () => void;
  onToggleEnabled?: () => void;
  visible?: boolean;
  onToggleVisible?: () => void;
  solo?: boolean;
  onToggleSolo?: () => void;
}

export function SourceRow({
  name,
  color,
  meta,
  selected,
  active = true,
  enabled = true,
  onSelect,
  onToggleEnabled,
  visible,
  onToggleVisible,
  solo,
  onToggleSolo,
}: SourceRowProps) {
  return (
    <div className={`source-row ${selected ? 'is-selected' : ''} ${active ? '' : 'is-muted'}`}>
      <button type="button" className="source-main" onClick={onSelect} aria-pressed={selected}>
        <span className="source-swatch" style={{ background: color }} />
        <span className="source-copy">
          <span className="source-name">{displayName(name)}</span>
          <span className="source-meta">{meta}</span>
        </span>
      </button>
      <div className="source-actions">
        {onToggleVisible ? (
          <IconButton
            icon={visible ? 'eye' : 'eyeOff'}
            label={visible ? `隐藏 ${displayName(name)} 的独立波形` : `显示 ${displayName(name)} 的独立波形`}
            active={Boolean(visible)}
            size={14}
            className="row-action"
            onClick={onToggleVisible}
          />
        ) : null}
        {onToggleSolo ? (
          <IconButton
            icon="solo"
            label={solo ? '退出单独查看' : `单独查看 ${displayName(name)} 的波阵面`}
            active={Boolean(solo)}
            size={14}
            className="row-action"
            onClick={onToggleSolo}
          />
        ) : null}
        {onToggleEnabled ? (
          <IconButton
            icon="enabled"
            label={enabled ? `停用 ${displayName(name)}` : `启用 ${displayName(name)}`}
            active={enabled}
            size={14}
            className="row-action"
            onClick={onToggleEnabled}
          />
        ) : null}
      </div>
    </div>
  );
}
