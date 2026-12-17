import { useEffect, useRef } from 'react';
import {
  PRECISION_NOTES,
  QUALITY_PROFILES,
} from '../physics/config';
import { useLabStore } from '../state/store';
import { Button, Hint, IconButton, ParamControl, Section, Segmented } from './controls';

const SHORTCUTS: Array<[string, string]> = [
  ['空格', '播放 / 暂停'],
  ['← / →', '按设定步长单步后退 / 前进（自动暂停）'],
  ['Home', '重置仿真时间到 0'],
  ['Esc', '关闭设置、对话框或侧边面板'],
];

export function SettingsDialog() {
  const settings = useLabStore((state) => state.settings);
  const speed = useLabStore((state) => state.clock.speed);
  const close = useLabStore((state) => state.closeSettings);
  const setAngleUnit = useLabStore((state) => state.setAngleUnit);
  const setPrecision = useLabStore((state) => state.setPrecision);
  const setSpeed = useLabStore((state) => state.setSpeed);
  const restoreDefaults = useLabStore((state) => state.restoreDefaults);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close]);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        tabIndex={-1}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">SETTINGS</span>
            <h2 id="settings-title">设置与数值精度</h2>
          </div>
          <IconButton ref={closeRef} icon="close" label="关闭设置" onClick={close} />
        </div>

        <div className="modal-body">
          <Section eyebrow="READOUT" title="角度与读数" className="section-first">
            <div className="segmented-field">
              <span className="field-label">相位单位</span>
              <Segmented
                ariaLabel="相位单位"
                value={settings.angleUnit}
                onChange={setAngleUnit}
                options={[
                  { value: 'deg', label: '度 °' },
                  { value: 'rad', label: '弧度 rad' },
                ]}
              />
            </div>
            <Hint>
              所有初相位、相位差读数与公式会切换单位；内部存储始终使用弧度，波形计算不受影响。
            </Hint>
          </Section>

          <Section eyebrow="TIME" title="动画速度 / 时间倍率">
            <ParamControl
              label="时间倍率"
              value={speed}
              min={0.05}
              max={4}
              step={0.05}
              digits={2}
              unit="×"
              onChange={setSpeed}
              hint="只改变仿真时间推进速度，不改变物理公式。暂停时该倍率不会推进画面。"
            />
          </Section>

          <Section eyebrow="PRECISION" title="全局数值精度">
            <Segmented
              ariaLabel="全局数值精度"
              value={settings.precision}
              onChange={setPrecision}
              options={[
                { value: 'low', label: '低精度' },
                { value: 'standard', label: '标准' },
                { value: 'high', label: '高精度' },
              ]}
            />
            <Hint>{PRECISION_NOTES[settings.precision]}</Hint>
            <div className="settings-table">
              <div>
                <span>拍现象采样</span>
                <strong>
                  约 {QUALITY_PROFILES[settings.precision].beatSamplesPerCycle} 点 / 载波周期
                </strong>
              </div>
              <div>
                <span>李萨如采样</span>
                <strong>
                  {QUALITY_PROFILES[settings.precision].lissajousSamplesPerCycle} 点 / 周期
                </strong>
              </div>
              <div>
                <span>简谐振动示波</span>
                <strong>{QUALITY_PROFILES[settings.precision].shmSamples} 点</strong>
              </div>
              <div>
                <span>衍射屏幕积分</span>
                <strong>
                  {QUALITY_PROFILES[settings.precision].diffractionScreenPoints} 点 ·{' '}
                  {QUALITY_PROFILES[settings.precision].diffractionScreenSamplesPerSlit} 点 / 缝
                </strong>
              </div>
            </div>
            <Hint>
              二维点源干涉的分辨率由右侧“波场网格”单独控制；关闭设置后也可在底部状态栏快速切换全局精度。
            </Hint>
          </Section>

          <Section eyebrow="KEYS" title="键盘快捷键">
            <div className="shortcut-list">
              {SHORTCUTS.map(([keys, action]) => (
                <div key={keys}>
                  <kbd>{keys}</kbd>
                  <span>{action}</span>
                </div>
              ))}
            </div>
            <Hint>快捷键在输入框、滑块或按钮获得焦点时不会抢占按键。</Hint>
          </Section>

          <Section eyebrow="RESET" title="恢复默认">
            <Hint>
              恢复全部模块的默认实验参数、时钟设置与界面偏好，保留已保存的自定义场景。该操作会重置当前时间。
            </Hint>
            <Button
              variant="danger"
              icon="reset"
              onClick={() => {
                if (window.confirm('恢复 WaveLab 的默认实验参数并重置当前时间？已保存的场景会保留。')) {
                  restoreDefaults();
                }
              }}
            >
              恢复默认实验参数
            </Button>
          </Section>
        </div>

        <div className="modal-foot">
          <span className="modal-note">WaveLab · 本地数值仿真 · 无网络依赖</span>
          <Button variant="primary" onClick={close}>
            完成
          </Button>
        </div>
      </div>
    </div>
  );
}
