import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { TodayPage } from '@/pages/TodayPage';
import { PokedexPage } from '@/pages/PokedexPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { PokemonDetailPage } from '@/pages/PokemonDetailPage';
import { EvolvePage } from '@/pages/EvolvePage';
import { BagPage } from '@/pages/BagPage';
import { ShopPage } from '@/pages/ShopPage';
import { ItemPage } from '@/pages/ItemPage';
import { MissionsPage } from '@/pages/MissionsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { BrandLabPage } from '@/pages/BrandLabPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { GiftPage } from '@/pages/GiftPage';

export const router = createBrowserRouter(
  [
    {
      element: <AppLayout />,
      children: [
        { index: true, element: <TodayPage /> },
        { path: 'pokedex', element: <PokedexPage /> },
        { path: 'missoes', element: <MissionsPage /> },
        { path: 'mochila', element: <BagPage /> },
        { path: 'mochila/loja', element: <ShopPage /> },
        { path: 'mochila/itens/:item', element: <ItemPage /> },
        { path: 'historico', element: <HistoryPage /> },
        { path: 'pokemon/:id', element: <PokemonDetailPage /> },
        { path: 'pokemon/:id/evoluir', element: <EvolvePage /> },
        { path: 'ajustes', element: <SettingsPage /> },
        { path: 'presente/:code', element: <GiftPage /> },
        ...(import.meta.env.DEV ? [{ path: 'marca', element: <BrandLabPage /> }] : []),
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  {
    // Served from a sub-path on GitHub Pages (e.g. /pokedaily/).
    basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);
