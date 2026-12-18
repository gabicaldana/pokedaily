import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { BackupFile } from '@/domain/backup';
import { disablePush } from '@/features/notifications/pushService';
import { pushConfig, pushDeviceQueryKey } from '@/features/notifications/usePush';
import { getStorage } from '@/services/storage/idbStorage';
import { isSkin } from '@/theme/skins';
import { useSkin } from '@/theme/useSkin';

export const userIdQueryKey = ['userId'] as const;

/** The anonymous id, kept in the query cache so "Salvar cópia" can build the file synchronously. */
export function useUserId() {
  return useQuery({
    queryKey: userIdQueryKey,
    queryFn: () => getStorage().getUserId(),
    staleTime: Infinity,
  });
}

/** Drops every cached view of user data, so all screens reload from storage. */
function resetUserQueries(queryClient: QueryClient) {
  // Today's draw is cached forever; after a wipe or a restore it must be drawn/read again.
  queryClient.removeQueries({ queryKey: ['daily'] });
  queryClient.removeQueries({ queryKey: userIdQueryKey });
  void queryClient.invalidateQueries({ queryKey: ['history'] });
  void queryClient.invalidateQueries({ queryKey: ['collection'] });
  void queryClient.invalidateQueries({ queryKey: ['companion'] });
  void queryClient.invalidateQueries({ queryKey: ['evolutions'] });
  void queryClient.invalidateQueries({ queryKey: ['purchases'] });
  void queryClient.invalidateQueries({ queryKey: ['missions'] });
  void queryClient.invalidateQueries({ queryKey: ['gifts'] });
  void queryClient.invalidateQueries({ queryKey: pushDeviceQueryKey });
}

export function useRestoreBackup() {
  const queryClient = useQueryClient();
  const { setSkin } = useSkin();
  return useMutation({
    mutationFn: (backup: BackupFile) =>
      getStorage().replaceAll({
        userId: backup.userId,
        history: backup.history,
        collection: backup.collection,
        companion: backup.companion,
        evolutions: backup.evolutions,
        purchases: backup.purchases,
        missions: backup.missions,
        gifts: backup.gifts,
      }),
    onSuccess: (_result, backup) => {
      if (isSkin(backup.skin)) setSkin(backup.skin);
    },
    onSettled: () => resetUserQueries(queryClient),
  });
}

export function useClearUserData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // Notices off first (best effort: the browser side ends even with the server down).
      if (pushConfig) await disablePush(getStorage(), pushConfig).catch(() => undefined);
      await getStorage().clearAll();
    },
    onSettled: () => resetUserQueries(queryClient),
  });
}
