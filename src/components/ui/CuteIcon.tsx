import type { CSSProperties, ReactNode } from 'react';

/**
 * Hand-drawn, two-tone symbol set (used instead of emojis).
 * Outline uses `currentColor`; soft areas use `--icon-tint` (defaults to a light lavender).
 */
const T = 'var(--icon-tint, #ece4ff)';

const ICONS = {
  male: (
    <>
      <circle cx="10" cy="14" r="5.5" fill={T} />
      <path d="M14 10l5.5-5.5M14.5 4.5h5v5" />
    </>
  ),
  companion: (
    <>
      <path
        d="M12 12.5c-3.2 0-5.6 2.7-5.6 5.1 0 1.6 1.3 2.4 2.8 2.4 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.5 0 2.8-.8 2.8-2.4 0-2.4-2.4-5.1-5.6-5.1z"
        fill={T}
      />
      <ellipse cx="9" cy="6.6" rx="1.7" ry="2.3" fill={T} />
      <ellipse cx="15" cy="6.6" rx="1.7" ry="2.3" fill={T} />
      <ellipse cx="4.6" cy="11" rx="1.6" ry="2" fill={T} />
      <ellipse cx="19.4" cy="11" rx="1.6" ry="2" fill={T} />
    </>
  ),
  female: (
    <>
      <circle cx="12" cy="9" r="5.5" fill={T} />
      <path d="M12 14.5V21M9 18h6" />
    </>
  ),
  heart: (
    <path
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"
      fill={T}
    />
  ),
  hearts: (
    <>
      <path
        d="M10 20s-6.5-4-6.5-8.8A3.7 3.7 0 0 1 10 8.8a3.7 3.7 0 0 1 6.5 2.4C16.5 16 10 20 10 20z"
        fill={T}
      />
      <path
        d="M17.6 9.4s-3.1-1.9-3.1-4.2a1.8 1.8 0 0 1 3.1-1.1 1.8 1.8 0 0 1 3.1 1.1c0 2.3-3.1 4.2-3.1 4.2z"
        fill={T}
      />
    </>
  ),
  star: (
    <path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill={T} />
  ),
  sparkles: (
    <>
      <path d="M10 3l1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8z" fill={T} />
      <path d="M18 14l.9 2.1 2.1.9-2.1.9L18 20l-.9-2.1-2.1-.9 2.1-.9z" fill={T} />
    </>
  ),
  crown: (
    <>
      <path d="M4 17.5L3 8l5 4 4-6.5 4 6.5 5-4-1 9.5z" fill={T} />
      <path d="M5 20.5h14" />
      <circle cx="12" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  egg: (
    <>
      <path d="M12 3c-3.9 0-7 6-7 10.5a7 7 0 0 0 14 0C19 9 15.9 3 12 3z" fill={T} />
      <path d="M7.2 11.5l2-1.3 1.6 1.3 2-1.3 1.6 1.3 2-1.3" />
      <circle cx="10" cy="15" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14" cy="15" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-8.5" />
      <path d="M12 12.5C12 8.6 9.2 6.5 5 6.5c0 3.9 2.9 6 7 6z" fill={T} />
      <path d="M12 10.5c0-3.6 2.6-5.7 6.8-5.7 0 3.6-2.7 5.7-6.8 5.7z" fill={T} />
    </>
  ),
  flower: (
    <>
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="12"
          cy="6.8"
          rx="3"
          ry="3.6"
          fill={T}
          transform={`rotate(${deg} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12" r="2.3" fill="#fff" />
    </>
  ),
  clover: (
    <>
      <path d="M12 12c-1.5-1.5-4.8-2.2-5.6-.2-.8 2 1.6 3.5 5.6.2z" fill={T} />
      <path d="M12 12c1.5-1.5 4.8-2.2 5.6-.2.8 2-1.6 3.5-5.6.2z" fill={T} />
      <path d="M12 12c-1.5-1.5-2.2-4.8-.2-5.6 2-.8 3.5 1.6.2 5.6z" fill={T} />
      <path d="M12 12c1.2 2 1 5-1 5.4" />
      <path d="M11 17.4c-.4 1.3-.2 2.4.6 3.6" />
    </>
  ),
  gem: (
    <>
      <path d="M6.5 4h11l3.5 5-9 11L3 9z" fill={T} />
      <path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5" />
    </>
  ),
  flag: (
    <>
      <path
        d="M7 4.5c2.6-1.5 5 1.3 7.6 0 2-1 3.4-1 4.9 0v8.2c-1.5-1-2.9-1-4.9 0-2.6 1.3-5-1.5-7.6 0z"
        fill={T}
      />
      <path d="M7 3v18M4 21h6" />
    </>
  ),
  extra: (
    <>
      <circle cx="10" cy="14" r="7" fill={T} />
      <path d="M3 14h4.8M12.2 14H17" />
      <circle cx="10" cy="14" r="2.2" />
      <path d="M19 2.5v6.5M15.75 5.75h6.5" />
    </>
  ),
  coin: (
    <g stroke="#b7791f">
      <circle cx="12" cy="12" r="8.5" fill="#ffd66b" />
      <circle cx="12" cy="12" r="5.2" />
      <path
        d="M12 9.3l.9 1.8 1.8.9-1.8.9-.9 1.8-.9-1.8-1.8-.9 1.8-.9z"
        fill="#fff6cf"
        strokeWidth={1.2}
      />
    </g>
  ),
  ruler: (
    <>
      <path d="M3.5 16.5L16.5 3.5l4 4-13 13z" fill={T} />
      <path d="M7.5 12.5l1.8 1.8M10.5 9.5l1.8 1.8M13.5 6.5l1.8 1.8" />
    </>
  ),
  weight: (
    <>
      <path d="M8.5 9.5a3.5 3.5 0 1 1 7 0" />
      <path d="M6.2 9.5h11.6l1.6 9a2 2 0 0 1-2 2.4H6.6a2 2 0 0 1-2-2.4z" fill={T} />
      <path d="M10 15.5h4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="4" fill={T} />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path
        d="M12 18s-2.6-1.6-2.6-3.3a1.3 1.3 0 0 1 2.6-.6 1.3 1.3 0 0 1 2.6.6c0 1.7-2.6 3.3-2.6 3.3z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" fill={T} />
      <circle cx="12" cy="12" r="4.8" fill="#fff" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" fill={T} />
      <circle cx="12" cy="10" r="2.4" fill="#fff" />
    </>
  ),
  palette: (
    <>
      <path
        d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"
        fill={T}
      />
      <circle cx="7.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9.5" cy="7.3" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="7.3" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  bolt: <path d="M13.5 2.5L5 13.5h6.2L10 21.5l9-12h-6.3z" fill={T} />,
  basket: (
    <>
      <path d="M7.5 11.5a4.5 4.5 0 0 1 9 0" />
      <ellipse cx="9.8" cy="10.2" rx="1.9" ry="2.4" fill="#fff" />
      <ellipse cx="14.2" cy="10" rx="1.9" ry="2.4" fill="#fff" />
      <path d="M3 11.5h18l-2 7.6a2 2 0 0 1-2 1.4H7a2 2 0 0 1-2-1.4z" fill={T} />
    </>
  ),
  bag: (
    <>
      <path d="M9.5 6V5a2.5 2.5 0 0 1 5 0v1" />
      <rect x="5" y="6" width="14" height="15" rx="4" fill={T} />
      <path d="M5 10.5h14v1a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#fff" />
      <path d="M12 13.2v2.4" />
      <path d="M9 21v-2.5a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.5 1.5V21" />
    </>
  ),
  cloud: (
    <>
      <path
        d="M7 18.5a4.2 4.2 0 0 1-.6-8.4 5.7 5.7 0 0 1 11.1 1.3 3.6 3.6 0 0 1-.3 7.1z"
        fill={T}
      />
      <circle cx="10" cy="13.4" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14" cy="13.4" r="0.9" fill="currentColor" stroke="none" />
      <path d="M10.6 16.3q1.4-1 2.8 0" />
    </>
  ),
  book: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15.5H6.5A1.5 1.5 0 0 0 5 20z" fill={T} />
      <path d="M5 20a1.5 1.5 0 0 0 1.5 1.5H19" />
      <path
        d="M12 13.5s-2.6-1.6-2.6-3.3a1.3 1.3 0 0 1 2.6-.6 1.3 1.3 0 0 1 2.6.6c0 1.7-2.6 3.3-2.6 3.3z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" fill={T} />
      <path d="M15.5 15.5L20.5 20.5" />
      <path d="M8 8.5a3 3 0 0 1 2.5-1.5" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" fill={T} />,
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" fill={T} />
      <path d="M14.8 9.2l-1.6 4-4 1.6 1.6-4z" fill="#fff" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type CuteIconName = keyof typeof ICONS;

interface Props {
  name: CuteIconName;
  size?: number;
  /** Pastel fill for the soft areas of the icon. */
  tint?: string;
  className?: string;
  /** Accessible label; omit for decorative icons. */
  label?: string;
}

export function CuteIcon({ name, size = 24, tint, className, label }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={tint ? ({ '--icon-tint': tint } as CSSProperties) : undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {ICONS[name]}
    </svg>
  );
}
