export const POKEAPI_BASE_URL = 'https://pokeapi.co/api/v2';
const DEFAULT_TIMEOUT_MS = 12_000;

export type PokeApiErrorKind = 'not-found' | 'http' | 'network' | 'timeout' | 'parse';

export class PokeApiError extends Error {
  constructor(
    readonly kind: PokeApiErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'PokeApiError';
  }

  /** Not-found errors are permanent; everything else may succeed on retry. */
  get retryable(): boolean {
    return this.kind !== 'not-found' && this.kind !== 'parse';
  }
}

export async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const url = path.startsWith('http') ? path : `${POKEAPI_BASE_URL}${path}`;
  const timeout = AbortSignal.timeout(DEFAULT_TIMEOUT_MS);
  const canCombine = typeof AbortSignal.any === 'function';
  const combined = signal && canCombine ? AbortSignal.any([signal, timeout]) : (signal ?? timeout);

  let response: Response;
  try {
    response = await fetch(url, { signal: combined });
  } catch (err) {
    if (timeout.aborted) throw new PokeApiError('timeout', `Tempo esgotado ao acessar ${url}`);
    if (signal?.aborted) throw err; // Cancelled by caller (e.g. TanStack Query) — propagate as-is.
    throw new PokeApiError('network', `Falha de rede ao acessar ${url}`);
  }

  if (response.status === 404) throw new PokeApiError('not-found', `Não encontrado: ${url}`, 404);
  if (!response.ok)
    throw new PokeApiError('http', `Erro ${response.status} em ${url}`, response.status);

  try {
    return (await response.json()) as T;
  } catch {
    throw new PokeApiError('parse', `Resposta inválida de ${url}`);
  }
}

/** Extracts the numeric id from a PokéAPI resource URL (".../evolution-chain/10/"). */
export function idFromUrl(url: string): number | null {
  const match = /\/(\d+)\/?$/.exec(url);
  return match ? Number(match[1]) : null;
}
