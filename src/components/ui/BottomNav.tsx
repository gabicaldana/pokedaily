import { NavLink } from 'react-router-dom';
import { useSkinStyles } from '@/theme/useSkin';
import { Icon, type IconName } from './Icon';
import pastelStyles from './BottomNav.pastel.module.css';
import pixelStyles from './BottomNav.pixel.module.css';

const ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Hoje', icon: 'sun' },
  { to: '/pokedex', label: 'Pokédex', icon: 'book' },
  { to: '/mochila', label: 'Mochila', icon: 'bag' },
  { to: '/historico', label: 'Histórico', icon: 'clock' },
  { to: '/ajustes', label: 'Ajustes', icon: 'gear' },
];

export function BottomNav() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      {ITEMS.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
        >
          <Icon name={icon} size={32} className={styles.icon} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
