/**
 * What a push carries and how it becomes a notification. Shared by the service worker
 * (src/sw/sw.ts) and, as plain data, by the server (supabase/functions/_shared/schedule.ts
 * writes the same shape). No DOM or worker APIs here, so it is tested like any module.
 */

/** Body of a push message. */
export interface PushPayload {
  title: string;
  body: string;
  /** Notifications with the same tag replace each other (the 08h one replaces the 00h one). */
  tag: string;
}

const MAX_TEXT = 240;

const isText = (v: unknown, max = MAX_TEXT): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/** Reads a push body; anything unexpected falls back to a generic daily notice. */
export function parsePushPayload(raw: unknown): PushPayload {
  if (typeof raw === 'object' && raw !== null) {
    const p = raw as Record<string, unknown>;
    if (isText(p.title, 80) && isText(p.body) && isText(p.tag, 40)) {
      return { title: p.title, body: p.body, tag: p.tag };
    }
  }
  return FALLBACK;
}

const FALLBACK: PushPayload = {
  title: 'PokéDaily',
  body: 'Um Pokémon novo está esperando por você. Toque para revelar!',
  tag: 'daily',
};

/** Options for showNotification; `base` is the app's scope (e.g. /pokedaily/). */
export function notificationOptions(payload: PushPayload, base: string) {
  return {
    body: payload.body,
    tag: payload.tag,
    // A new notice with the same tag should still buzz.
    renotify: true,
    icon: `${base}icons/icon-192.png`,
    badge: `${base}icons/badge-96.png`,
    lang: 'pt-BR',
    data: { url: base },
  };
}
