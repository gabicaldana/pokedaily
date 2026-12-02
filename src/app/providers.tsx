import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PokeApiError } from '@/services/pokeapi/client';
import { SkinProvider } from '@/theme/SkinProvider';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof PokeApiError && !error.retryable) return false;
          return failureCount < 2;
        },
      },
    },
  });
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <SkinProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SkinProvider>
  );
}
