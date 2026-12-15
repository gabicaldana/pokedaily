import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getStorage } from '@/services/storage/idbStorage';
import type { PushDevice } from '@/services/storage/storage';
import {
  disablePush,
  enablePush,
  PushServerError,
  readPushConfig,
  setNotices,
  syncPush,
} from './pushService';

/** Null when the app was built without the server's public values (notices hidden). */
export const pushConfig = readPushConfig();

export const pushDeviceQueryKey = ['pushDevice'] as const;
/** Invalidate it to send the server the latest state (e.g. after a reveal). */
export const pushSyncQueryKey = ['pushSync'] as const;

export function usePushDevice() {
  return useQuery({
    queryKey: pushDeviceQueryKey,
    queryFn: () => getStorage().getPushDevice(),
    staleTime: Infinity,
  });
}

/** Mounted once in the layout: syncs when the app opens and whenever invalidated. */
export function usePushSync() {
  return useQuery({
    queryKey: pushSyncQueryKey,
    queryFn: () => syncPush(getStorage(), pushConfig!),
    enabled: pushConfig !== null,
    staleTime: Infinity,
    retry: 1,
  });
}

export function usePushActions() {
  const queryClient = useQueryClient();
  const settled = () => void queryClient.invalidateQueries({ queryKey: pushDeviceQueryKey });
  const enable = useMutation({
    mutationFn: () => enablePush(getStorage(), pushConfig!),
    onSettled: settled,
  });
  const disable = useMutation({
    mutationFn: () => disablePush(getStorage(), pushConfig!),
    onSettled: settled,
  });
  const notices = useMutation({
    mutationFn: (value: Pick<PushDevice, 'notifyMidnight' | 'notifyMorning'>) =>
      setNotices(getStorage(), pushConfig!, value),
    onMutate: (value) => {
      queryClient.setQueryData<PushDevice | null>(pushDeviceQueryKey, (d) =>
        d ? { ...d, ...value } : d,
      );
    },
    onSettled: settled,
  });
  return { enable, disable, notices };
}

export const isServerError = (error: unknown): boolean => error instanceof PushServerError;
