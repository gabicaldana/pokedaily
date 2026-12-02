import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { TodayPage } from '@/pages/TodayPage';
import { PokedexPage } from '@/pages/PokedexPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { PokemonDetailPage } from '@/pages/PokemonDetailPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

export const router = createBrowserRouter(
  [
    {
      element: <AppLayout />,
      children: [
        { index: true, element: <TodayPage /> },
        { path: 'pokedex', element: <PokedexPage /> },
        { path: 'historico', element: <HistoryPage /> },
        { path: 'pokemon/:id', element: <PokemonDetailPage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);
