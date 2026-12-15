import { describe, expect, it } from 'vitest';
import { notificationOptions, parsePushPayload } from './notifications';

const MIDNIGHT = 'Um Pokémon novo está esperando por você. Toque para revelar!';
const MORNING = 'Seu Pokémon de hoje ainda está esperando para ser revelado.';

describe('parsePushPayload', () => {
  it('reads what the server sends', () => {
    // Same shape as send-due: NOTICE_TEXT[notice] + { tag: NOTICE_TAG }.
    const morning = { title: 'PokéDaily', body: MORNING, tag: 'daily' };
    expect(parsePushPayload(morning)).toEqual(morning);
  });

  it('falls back to the midnight notice on anything unexpected', () => {
    const fallback = { title: 'PokéDaily', body: MIDNIGHT, tag: 'daily' };
    for (const raw of [
      null,
      'texto',
      42,
      {},
      { title: 'PokéDaily', body: MORNING },
      { title: '', body: MORNING, tag: 'daily' },
      { title: '   ', body: MORNING, tag: 'daily' },
      { title: 'PokéDaily', body: 'x'.repeat(241), tag: 'daily' },
      { title: 'x'.repeat(81), body: MORNING, tag: 'daily' },
      { title: 'PokéDaily', body: MORNING, tag: 7 },
    ]) {
      expect(parsePushPayload(raw), JSON.stringify(raw)).toEqual(fallback);
    }
  });
});

describe('notificationOptions', () => {
  it('builds the notice under the app path, replacing the previous one', () => {
    const options = notificationOptions(
      { title: 'PokéDaily', body: MORNING, tag: 'daily' },
      '/pokedaily/',
    );
    expect(options).toEqual({
      body: MORNING,
      tag: 'daily',
      renotify: true,
      icon: '/pokedaily/icons/icon-192.png',
      badge: '/pokedaily/icons/badge-96.png',
      lang: 'pt-BR',
      data: { url: '/pokedaily/' },
    });
  });
});
