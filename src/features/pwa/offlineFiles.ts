import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * Runtime caches filled while browsing (names set in vite.config.ts). The app shell
 * precache is left alone: without it the app wouldn't open offline.
 */
const DATA_CACHE = 'pokeapi';
const FILE_CACHES = ['pokemon-images', 'fonts'];

export interface OfflineFiles {
  /** Saved images and fonts. */
  files: number;
  /** Saved PokéAPI responses. */
  data: number;
}

const supported = () => typeof caches !== 'undefined';

async function countEntries(name: string): Promise<number> {
  if (!(await caches.has(name))) return 0;
  return (await (await caches.open(name)).keys()).length;
}

/**
 * Counts entries rather than bytes: images come from another origin without CORS, and
 * browsers report each of those as several MB of padding, so a size would be fiction.
 */
async function countOfflineFiles(): Promise<OfflineFiles | null> {
  if (!supported()) return null;
  const [data, ...files] = await Promise.all([DATA_CACHE, ...FILE_CACHES].map(countEntries));
  return { data: data ?? 0, files: files.reduce((a, b) => a + b, 0) };
}

const queryKey = ['offline-files'] as const;

export function useOfflineFiles() {
  return useQuery({ queryKey, queryFn: countOfflineFiles, staleTime: 0 });
}

export function useClearOfflineFiles() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!supported()) return;
      await Promise.all([DATA_CACHE, ...FILE_CACHES].map((name) => caches.delete(name)));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
