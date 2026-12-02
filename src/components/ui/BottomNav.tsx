import { NavLink } from 'react-router-dom';
import { PixelIcon, type PixelIconName } from './PixelIcon';
import styles from './BottomNav.module.css';

const ITEMS: { to: string; label: string; icon: PixelIconName }[] = [
  { to: '/', label: 'Hoje', icon: 'sun' },
  { to: '/pokedex', label: 'Pokédex', icon: 'book' },
  { to: '/historico', label: 'Histórico', icon: 'clock' },
];

export function BottomNav() {
  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      {ITEMS.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
        >
          <PixelIcon name={icon} size={24} className={styles.icon} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
