import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { EggMascot } from './EggMascot';
import styles from './Logo.module.css';

const PARTS = [
  { text: 'poké', className: styles.poke },
  { text: 'daily', className: styles.daily },
];

/** Sticker-style wordmark: bouncy letters with a white outline, plus the egg mascot. */
export function Logo() {
  let index = 0;
  return (
    <Link to="/" className={styles.logo} aria-label="PokéDaily, ir para o início">
      <EggMascot size={42} className={styles.mascot} />
      <span className={styles.word} aria-hidden="true">
        {PARTS.map((part) => (
          <span key={part.text} className={part.className}>
            {[...part.text].map((ch) => {
              const i = index++;
              return (
                <span key={i} className={styles.letter} style={{ '--i': i } as CSSProperties}>
                  {ch}
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </Link>
  );
}
