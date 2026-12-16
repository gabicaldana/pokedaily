import { NavLink } from 'react-router-dom';
import { useMissionBack } from '@/features/missions/queries';
import { useSkinStyles } from '@/theme/useSkin';
import { Icon, type IconName } from './Icon';
import pastelStyles from './BottomNav.pastel.module.css';
import pixelStyles from './BottomNav.pixel.module.css';

const ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Hoje', icon: 'sun' },
  { to: '/pokedex', label: 'Pokédex', icon: 'book' },
  { to: '/missoes', label: 'Missões', icon: 'flag' },
  { to: '/mochila', label: 'Mochila', icon: 'bag' },
  { to: '/historico', label: 'Histórico', icon: 'clock' },
  { to: '/ajustes', label: 'Ajustes', icon: 'gear' },
];

export function BottomNav() {
  const styles = useSkinStyles({ pastel: pastelStyles, pixel: pixelStyles });
  // A mission is back: a dot on its tab until what it brought is opened.
  const missionBack = useMissionBack();
  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      {ITEMS.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
        >
          <span className={styles.iconBox}>
            <Icon name={icon} size={32} className={styles.icon} />
            {to === '/missoes' && missionBack && <span className={styles.dot} />}
          </span>
          <span>{label}</span>
          {to === '/missoes' && missionBack && (
            <span className="visually-hidden">: uma missão voltou</span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
