import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/Icon';
import { Button } from '@/components/ui/primitives';
import { SparkleBurst, type SparklePoints } from '@/components/ui/SparkleBurst';
import { formatDateKey } from '@/lib/date';
import { useSkin, useSkinStyles } from '@/theme/useSkin';
import type { Release } from './changelog';
import pastelStyles from './news.pastel.module.css';
import pixelStyles from './news.pixel.module.css';

/** Sparkles fanning out around the title. */
const TITLE_SPARKLES: SparklePoints = [
  [-140, 10],
  [-118, -34],
  [-70, -62],
  [-20, -76],
  [20, -76],
  [70, -62],
  [118, -34],
  [140, 10],
];

interface Props {
  /** Newest first. */
  releases: readonly Release[];
  /** Opening after an update: "Oba! Nova atualização!" with sparkles. Otherwise the list. */
  celebrate: boolean;
  onClose: () => void;
}

/** Modal with what changed in one or more versions. Esc, the button or the backdrop close it. */
export function NewsDialog({ releases, celebrate, onClose }: Props) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const { skin } = useSkin();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    buttonRef.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, []);

  // Keep Tab inside the window.
  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onKeyDown={trapTab}
      >
        {celebrate && (
          <SparkleBurst
            pixel={skin === 'pixel'}
            delay={200}
            points={TITLE_SPARKLES}
            className={styles.burst}
          />
        )}
        <header className={styles.header}>
          <Icon name="sparkles" size={32} className={styles.icon} />
          <h2 id={titleId} className={styles.title}>
            {celebrate ? 'Oba! Nova atualização!' : 'Novidades do PokéDaily'}
          </h2>
        </header>

        <div className={styles.body}>
          {celebrate && <p className={styles.label}>Novidades:</p>}
          {releases.map((release) => (
            <section key={release.version} className={styles.release}>
              <p className={styles.meta}>
                Versão {release.version} · {formatDateKey(release.date)}
              </p>
              <ul className={styles.list}>
                {release.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className={styles.actions}>
          <Button ref={buttonRef} onClick={onClose}>
            Legal!
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
