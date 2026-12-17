import type { ReactNode, SVGProps } from 'react';

export type IconName =
  | 'play'
  | 'pause'
  | 'stepBack'
  | 'stepForward'
  | 'reset'
  | 'loop'
  | 'settings'
  | 'plus'
  | 'copy'
  | 'trash'
  | 'eye'
  | 'eyeOff'
  | 'enabled'
  | 'solo'
  | 'close'
  | 'menu'
  | 'sliders'
  | 'chevronDown'
  | 'chevronRight'
  | 'chevronLeft'
  | 'check'
  | 'download'
  | 'upload'
  | 'save'
  | 'info';

const iconNodes: Record<IconName, ReactNode> = {
  play: <path d="M8 5.2 19 12 8 18.8Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.4" height="14" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5" width="3.4" height="14" fill="currentColor" stroke="none" />
    </>
  ),
  stepBack: (
    <>
      <path d="M18 6.2 9.5 12 18 17.8Z" fill="currentColor" stroke="none" />
      <path d="M6.2 5.8v12.4" />
    </>
  ),
  stepForward: (
    <>
      <path d="M6 6.2 14.5 12 6 17.8Z" fill="currentColor" stroke="none" />
      <path d="M17.8 5.8v12.4" />
    </>
  ),
  reset: (
    <>
      <path d="M4.5 9.2A8 8 0 1 1 4 14.5" />
      <path d="M4.5 4.8v4.7h4.7" />
    </>
  ),
  loop: (
    <>
      <path d="M17.5 3.8 20.5 6.8 17.5 9.8" />
      <path d="M4.2 12.5V10a3.2 3.2 0 0 1 3.2-3.2h13" />
      <path d="M6.5 20.2 3.5 17.2 6.5 14.2" />
      <path d="M19.8 11.5V14a3.2 3.2 0 0 1-3.2 3.2h-13" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  copy: (
    <>
      <rect x="8" y="8" width="11" height="11" />
      <path d="M16 8V5H5v11h3" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9 7V4.5h6V7M7 7l.8 12h8.4L17 7" />
      <path d="M10 10.5v5.5M14 10.5v5.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3.2 3.6 20.8 20.4" />
      <path d="M9.7 6.2A10.7 10.7 0 0 1 12 5.8c5.8 0 9.2 6.2 9.2 6.2a15 15 0 0 1-2.8 3.6" />
      <path d="M6 8.4A15.5 15.5 0 0 0 2.8 12s3.4 6.2 9.2 6.2a10 10 0 0 0 3.5-.6" />
      <path d="M9.7 9.8a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  enabled: (
    <>
      <path d="M12 3v8" />
      <path d="M6.7 6.8a7.5 7.5 0 1 0 10.6 0" />
    </>
  ),
  solo: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
    </>
  ),
  close: <path d="M5 5l14 14M19 5 5 19" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  sliders: (
    <>
      <path d="M5 6h14M5 12h14M5 18h14" />
      <circle cx="9" cy="6" r="1.8" fill="var(--panel)" />
      <circle cx="15" cy="12" r="1.8" fill="var(--panel)" />
      <circle cx="10" cy="18" r="1.8" fill="var(--panel)" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  chevronLeft: <path d="m15 5-7 7 7 7" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  download: (
    <>
      <path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5" />
      <path d="M4 19.5h16" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15.5v-11M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 19.5h16" />
    </>
  ),
  save: (
    <>
      <path d="M4 4h13l3 3v13H4Z" />
      <path d="M8 4v5h8V4M7.5 20v-7h9v7" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 10.7v5.8M12 7.4v.2" />
    </>
  ),
};

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 16, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {iconNodes[name]}
    </svg>
  );
}
