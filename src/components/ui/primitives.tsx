import type { ComponentProps, CSSProperties, ElementType, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import pastelStyles from './primitives.pastel.module.css';
import pixelStyles from './primitives.pixel.module.css';
import { useSkinStyles } from '@/theme/useSkin';

const cx = (...classes: (string | false | undefined)[]) => classes.filter(Boolean).join(' ');

type CardProps<T extends ElementType> = {
  as?: T;
  className?: string;
  children: ReactNode;
} & Omit<ComponentProps<T>, 'as' | 'className' | 'children'>;

export function Card<T extends ElementType = 'section'>({
  as,
  className,
  children,
  ...rest
}: CardProps<T>) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  const Tag = as ?? 'section';
  return (
    <Tag className={cx(styles.card, className)} {...rest}>
      {children}
    </Tag>
  );
}

type Variant = 'primary' | 'soft' | 'ghost';

export function Button({
  variant = 'primary',
  className,
  ...rest
}: ComponentProps<'button'> & { variant?: Variant }) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <button type="button" className={cx(styles.button, styles[variant], className)} {...rest} />
  );
}

export function ButtonLink({
  variant = 'primary',
  className,
  ...rest
}: LinkProps & { variant?: Variant }) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return <Link className={cx(styles.button, styles[variant], className)} {...rest} />;
}

export function Skeleton({
  width = '100%',
  height = 16,
  radius,
  className,
}: {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  radius?: CSSProperties['borderRadius'];
  className?: string;
}) {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <span
      aria-hidden="true"
      className={cx(styles.skeleton, className)}
      style={{ width, height, borderRadius: radius }}
    />
  );
}
