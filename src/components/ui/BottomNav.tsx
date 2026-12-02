import { NavLink } from 'react-router-dom';
import type { ComponentType, SVGProps } from 'react';
import { BookIcon, ClockIcon, SunIcon } from './icons';
import styles from './BottomNav.module.css';

const ITEMS: { to: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { to: '/', label: 'Hoje', Icon: SunIcon },
  { to: '/pokedex', label: 'Pokédex', Icon: BookIcon },
  { to: '/historico', label: 'Histórico', Icon: ClockIcon },
];

export function BottomNav() {
  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      {ITEMS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
        >
          <Icon className={styles.icon} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
