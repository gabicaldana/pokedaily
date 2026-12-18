/// <reference lib="webworker" />
/*
 * The app's service worker (vite-plugin-pwa, injectManifest). Same caching as before
 * (generateSW): the app shell precached, PokéAPI data stale-while-revalidate, sprites
 * and fonts cache-first. On top of it: daily push notifications.
 */
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { notificationOptions, parsePushPayload } from './notifications';

declare const self: ServiceWorkerGlobalScope;

const DAY = 24 * 60 * 60;
const BASE = import.meta.env.BASE_URL;

// "Atualizar" (registerType: 'prompt') asks the waiting worker to take over.
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL(`${BASE}index.html`)));

// Pokémon data barely changes: serve from cache, refresh in background.
registerRoute(
  ({ url }) => url.origin === 'https://pokeapi.co',
  new StaleWhileRevalidate({
    cacheName: 'pokeapi',
    plugins: [
      new ExpirationPlugin({ maxEntries: 600, maxAgeSeconds: 60 * DAY }),
      new CacheableResponsePlugin({ statuses: [200] }),
    ],
  }),
);

// Sprites and artwork are immutable.
registerRoute(
  ({ url }) =>
    url.origin === 'https://raw.githubusercontent.com' &&
    url.pathname.startsWith('/PokeAPI/sprites/'),
  new CacheFirst({
    cacheName: 'pokemon-images',
    plugins: [
      new ExpirationPlugin({ maxEntries: 800, maxAgeSeconds: 180 * DAY }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);

registerRoute(
  ({ request }) => request.destination === 'font',
  new CacheFirst({
    cacheName: 'fonts',
    plugins: [new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 365 * DAY })],
  }),
);

// ---------- Push ----------

self.addEventListener('push', (event) => {
  let raw: unknown = null;
  try {
    raw = event.data?.json();
  } catch {
    raw = null;
  }
  const payload = parsePushPayload(raw);
  // Every push must show a notification (browsers revoke silent ones).
  event.waitUntil(
    self.registration.showNotification(payload.title, notificationOptions(payload, BASE)),
  );
});

// Tapping the notification opens Today (or the screen it is about, such as Missões),
// reusing an open window when there is one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const home = new URL(BASE, self.location.origin).href;
  // The screen the notice is about (missions), always inside the app.
  const data: unknown = event.notification.data;
  const wanted =
    typeof data === 'object' && data !== null && typeof (data as { url?: unknown }).url === 'string'
      ? new URL((data as { url: string }).url, self.location.origin).href
      : home;
  const url = wanted.startsWith(home) ? wanted : home;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => w.url.startsWith(home));
      if (open) {
        await open.focus();
        if (open.url !== url) await open.navigate(url).catch(() => undefined);
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
