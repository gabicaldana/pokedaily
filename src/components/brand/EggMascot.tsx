import styles from './EggMascot.module.css';

/** PokéDaily's mascot: a little egg about to hatch, with a sparkle on its crack. */
export function EggMascot({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={`${styles.mascot} ${className ?? ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="egg-shell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f3edff" />
        </linearGradient>
      </defs>
      {/* soft shadow */}
      <ellipse cx="24" cy="44.5" rx="11" ry="2" fill="#5a3fb0" opacity="0.12" className={styles.shadow} />
      <g className={styles.body}>
        {/* shell */}
        <path
          d="M24 5C16.5 5 10 17 10 27.5 10 36 16.3 42 24 42s14-6 14-14.5C38 17 31.5 5 24 5z"
          fill="url(#egg-shell)"
          stroke="#5a3fb0"
          strokeWidth="2.2"
        />
        {/* pastel spots */}
        <circle cx="16.5" cy="20" r="3" fill="#f9c6d9" />
        <circle cx="31" cy="15.5" r="2.2" fill="#bfe0f8" />
        <circle cx="33.5" cy="31" r="2.6" fill="#c8f0dd" />
        {/* crack */}
        <path
          d="M12.6 25.5l4.2-2.8 3.4 2.8 3.8-2.8 3.8 2.8 3.4-2.8 4.4 2.8"
          fill="none"
          stroke="#5a3fb0"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* face */}
        <g className={styles.eyes}>
          <ellipse cx="19.5" cy="31.5" rx="1.8" ry="2.2" fill="#3b2a4f" />
          <ellipse cx="28.5" cy="31.5" rx="1.8" ry="2.2" fill="#3b2a4f" />
          <circle cx="20.1" cy="30.7" r="0.6" fill="#fff" />
          <circle cx="29.1" cy="30.7" r="0.6" fill="#fff" />
        </g>
        <ellipse cx="16.2" cy="35" rx="2.2" ry="1.3" fill="#f08bb3" opacity="0.55" />
        <ellipse cx="31.8" cy="35" rx="2.2" ry="1.3" fill="#f08bb3" opacity="0.55" />
        <path d="M22.4 34.6q1.6 1.4 3.2 0" fill="none" stroke="#3b2a4f" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      {/* sparkle */}
      <path
        className={styles.sparkle}
        d="M40 4l1.3 3.7L45 9l-3.7 1.3L40 14l-1.3-3.7L35 9l3.7-1.3z"
        fill="#f08bb3"
      />
    </svg>
  );
}
