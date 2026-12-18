import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { describeGiftReward } from '@/domain/gifts';
import type { GiftReward } from '@/domain/models';
import { speciesIndex, speciesName } from '@/domain/speciesIndex';
import { useTerms } from '@/features/pokemon/queries';
import { getStorage } from '@/services/storage/idbStorage';
import {
  GiftForbidden,
  GiftRefused,
  cancelGiftCode,
  checkModerator,
  createGiftCode,
  enrollModerator,
  leaveModeration,
  listGiftCodes,
  peekGift,
  redeemGift,
  type GiftDays,
} from './giftService';

export const giftKeys = {
  moderator: ['moderator'] as const,
  codes: ['moderator', 'codes'] as const,
};

/** The words for a reward, with the item and Pokémon names of this app. */
export function useDescribeReward(): ((reward: GiftReward) => string) | null {
  const terms = useTerms().data;
  if (!terms) return null;
  return (reward) =>
    describeGiftReward(reward, { pokemon: speciesName, item: (slug) => terms.item(slug).text });
}

/** What a failed gift call should say to the user. */
export function giftErrorText(error: unknown): string {
  if (error instanceof GiftRefused) return error.message;
  if (error instanceof GiftForbidden) return 'Código de moderador incorreto.';
  return 'Não deu para falar com o servidor de presentes. Confira a internet e tente de novo.';
}

/** What a code gives, asked once while its offer is open (null: nothing to ask). */
export function useGiftPeek(code: string | null) {
  return useQuery({
    queryKey: ['gift-peek', code],
    queryFn: () => peekGift(getStorage(), code!),
    enabled: code !== null,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });
}

export function useRedeemGift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => redeemGift(getStorage(), code, speciesIndex),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['gifts'] }),
        queryClient.invalidateQueries({ queryKey: ['collection'] }),
        queryClient.invalidateQueries({ queryKey: ['history'] }),
      ]),
  });
}

/** Whether this device is a moderator (asked to the server once per app start). */
export function useIsModerator() {
  return useQuery({
    queryKey: giftKeys.moderator,
    queryFn: () => checkModerator(getStorage()),
    staleTime: Infinity,
  });
}

export function useEnrollModerator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => enrollModerator(getStorage(), code),
    onSuccess: () => queryClient.setQueryData(giftKeys.moderator, true),
  });
}

export function useLeaveModeration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => leaveModeration(getStorage()),
    onSuccess: () => {
      queryClient.setQueryData(giftKeys.moderator, false);
      queryClient.removeQueries({ queryKey: giftKeys.codes });
    },
  });
}

export function useGiftCodes(enabled: boolean) {
  return useQuery({
    queryKey: giftKeys.codes,
    queryFn: () => listGiftCodes(getStorage()),
    enabled,
    staleTime: 30_000,
  });
}

export function useCreateGiftCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { reward: GiftReward; days: GiftDays; note: string }) =>
      createGiftCode(getStorage(), v.reward, v.days, v.note),
    onSettled: () => queryClient.invalidateQueries({ queryKey: giftKeys.codes }),
  });
}

export function useCancelGiftCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => cancelGiftCode(getStorage(), code),
    onSettled: () => queryClient.invalidateQueries({ queryKey: giftKeys.codes }),
  });
}
