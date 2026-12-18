/**
 * When each device gets the daily notices. Pure code with no imports, shared by the
 * `send-due` Edge Function (Deno) and the app's tests (Vitest).
 *
 * pg_cron calls `send-due` every 5 minutes. Each notice has a 2-hour window, so a run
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

/** The news goes in the title: the iPhone already adds "from PokéDaily" under it. */
export const NOTICE_TEXT: Record<Notice, { title: string; body: string }> = {
  midnight: {
    title: 'Um Pokémon novo chegou!',
    body: 'Ele está esperando por você. Toque para revelar!',
  },
  morning: {
    title: 'Seu Pokémon de hoje está esperando',
    body: 'Ele ainda não foi revelado. Toque para ver quem é!',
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

/** A mission notice the device is waiting for (see request.ts MissionNotice). */
export interface MissionNoticeRow {
  at: string;
  kind: 'day' | 'night';
  title: string;
}

export interface MissionScheduleRow {
  notify_mission: boolean;
  mission_notices: readonly MissionNoticeRow[] | null;
  /** The latest return time already notified: nothing at or before it goes out again. */
  mission_sent_until: string | null;
}

/** Older returns aren't announced: the push service would have dropped them by now. */
export const MISSION_NOTICE_TTL = 6 * 60 * 60;

export const MISSION_BODY = 'Toque para ver o que trouxe.';

/** Missions back by `now` and not notified yet, oldest first. */
export function dueMissionNotices(row: MissionScheduleRow, now: Date): MissionNoticeRow[] {
  if (!row.notify_mission || !Array.isArray(row.mission_notices)) return [];
  const sentUntil = row.mission_sent_until ? Date.parse(row.mission_sent_until) : -Infinity;
  const t = now.getTime();
  return row.mission_notices
    .filter((n) => {
      const at = Date.parse(n.at);
      return (
        typeof n.title === 'string' &&
        at > sentUntil &&
        at <= t &&
        at > t - MISSION_NOTICE_TTL * 1000
      );
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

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
