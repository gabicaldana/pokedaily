/**
 * When each device gets the daily notices. Pure code with no imports, shared by the
 * `send-due` Edge Function (Deno) and the app's tests (Vitest).
 *
 * pg_cron calls `send-due` every 15 minutes. Each notice has a 2-hour window, so a run
 * that fails or is late is made up by the next one; the `last_*_sent` dates make sure a
 * notice goes out at most once per local day.
 */

export type Notice = 'midnight' | 'morning';

export interface ScheduleRow {
  time_zone: string;
  notify_midnight: boolean;
  notify_morning: boolean;
  /** Local day (YYYY-MM-DD) of the last reveal reported by the app. */
  last_revealed: string | null;
  last_midnight_sent: string | null;
  last_morning_sent: string | null;
}

export interface DueNotice {
  notice: Notice;
  /** The device's local day the notice is for. */
  dateKey: string;
}

/** Minutes after local midnight: [start, end). */
export const WINDOWS: Record<Notice, readonly [number, number]> = {
  midnight: [0, 120],
  morning: [8 * 60, 10 * 60],
};

export const NOTICE_TEXT: Record<Notice, { title: string; body: string }> = {
  midnight: {
    title: 'PokéDaily',
    body: 'Um Pokémon novo está esperando por você. Toque para revelar!',
  },
  morning: {
    title: 'PokéDaily',
    body: 'Seu Pokémon de hoje ainda está esperando para ser revelado.',
  },
};

/** How long the push service keeps an undelivered notice (seconds). */
export const NOTICE_TTL: Record<Notice, number> = {
  midnight: 6 * 60 * 60,
  morning: 4 * 60 * 60,
};

/** Both notices share the tag (on the phone) and the topic (at the push service), so the
 * 8h reminder replaces the midnight one instead of piling up. */
export const NOTICE_TAG = 'daily';

export function isValidTimeZone(timeZone: string): boolean {
  if (timeZone.length === 0 || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The device's local day (YYYY-MM-DD) and minutes since its local midnight. */
export function localClock(now: Date, timeZone: string): { dateKey: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return {
    dateKey: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

/** The notice this device should get now, if any. */
export function dueNotice(row: ScheduleRow, now: Date): DueNotice | null {
  if (!isValidTimeZone(row.time_zone)) return null;
  const { dateKey, minutes } = localClock(now, row.time_zone);
  // Today's Pokémon is already revealed: neither notice has anything to say.
  if (row.last_revealed !== null && row.last_revealed >= dateKey) return null;

  const inWindow = (n: Notice) => minutes >= WINDOWS[n][0] && minutes < WINDOWS[n][1];
  if (row.notify_midnight && inWindow('midnight') && row.last_midnight_sent !== dateKey) {
    return { notice: 'midnight', dateKey };
  }
  if (row.notify_morning && inWindow('morning') && row.last_morning_sent !== dateKey) {
    return { notice: 'morning', dateKey };
  }
  return null;
}
