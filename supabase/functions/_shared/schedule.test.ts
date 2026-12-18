// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  dueMissionNotices,
  dueNotice,
  isValidTimeZone,
  localClock,
  type MissionScheduleRow,
  type ScheduleRow,
} from './schedule.ts';

const SP = 'America/Sao_Paulo'; // UTC-3 all year

const row = (patch: Partial<ScheduleRow> = {}): ScheduleRow => ({
  time_zone: SP,
  notify_midnight: true,
  notify_morning: true,
  last_revealed: null,
  last_midnight_sent: null,
  last_morning_sent: null,
  ...patch,
});

/** A UTC instant for a São Paulo wall-clock time on 2026-12-15. */
const sp = (hhmm: string) => new Date(`2026-12-15T${hhmm}:00-03:00`);

describe('localClock', () => {
  it('gives the local day and minutes', () => {
    expect(localClock(new Date('2026-12-15T03:30:00Z'), SP)).toEqual({
      dateKey: '2026-12-15',
      minutes: 30,
    });
    expect(localClock(new Date('2026-12-15T02:59:00Z'), SP)).toEqual({
      dateKey: '2026-12-14',
      minutes: 23 * 60 + 59,
    });
  });

  it('handles half-hour offsets', () => {
    // India is UTC+5:30: 18:45 UTC is 00:15 the next day.
    expect(localClock(new Date('2026-12-14T18:45:00Z'), 'Asia/Kolkata')).toEqual({
      dateKey: '2026-12-15',
      minutes: 15,
    });
  });
});

describe('isValidTimeZone', () => {
  it('accepts IANA names and refuses anything else', () => {
    expect(isValidTimeZone(SP)).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
    expect(isValidTimeZone('A'.repeat(65))).toBe(false);
  });
});

describe('dueNotice', () => {
  it('sends the midnight notice from 00:00 until 02:00', () => {
    expect(dueNotice(row(), sp('00:00'))).toEqual({ notice: 'midnight', dateKey: '2026-12-15' });
    expect(dueNotice(row(), sp('01:59'))).toEqual({ notice: 'midnight', dateKey: '2026-12-15' });
    expect(dueNotice(row(), sp('02:00'))).toBeNull();
  });

  it('sends the morning notice from 08:00 until 10:00', () => {
    expect(dueNotice(row(), sp('07:59'))).toBeNull();
    expect(dueNotice(row(), sp('08:00'))).toEqual({ notice: 'morning', dateKey: '2026-12-15' });
    expect(dueNotice(row(), sp('09:59'))).toEqual({ notice: 'morning', dateKey: '2026-12-15' });
    expect(dueNotice(row(), sp('10:00'))).toBeNull();
  });

  it('sends each notice once per local day', () => {
    expect(dueNotice(row({ last_midnight_sent: '2026-12-15' }), sp('00:30'))).toBeNull();
    expect(dueNotice(row({ last_morning_sent: '2026-12-15' }), sp('08:30'))).toBeNull();
    // Yesterday's dates don't count.
    expect(
      dueNotice(
        row({ last_midnight_sent: '2026-12-14', last_morning_sent: '2026-12-14' }),
        sp('08:30'),
      ),
    ).toEqual({ notice: 'morning', dateKey: '2026-12-15' });
  });

  it('skips both notices once today is revealed', () => {
    expect(dueNotice(row({ last_revealed: '2026-12-15' }), sp('00:30'))).toBeNull();
    expect(dueNotice(row({ last_revealed: '2026-12-15' }), sp('08:30'))).toBeNull();
    expect(dueNotice(row({ last_revealed: '2026-12-14' }), sp('08:30'))).toEqual({
      notice: 'morning',
      dateKey: '2026-12-15',
    });
  });

  it('follows the switches', () => {
    expect(dueNotice(row({ notify_midnight: false }), sp('00:30'))).toBeNull();
    expect(dueNotice(row({ notify_morning: false }), sp('08:30'))).toBeNull();
    expect(dueNotice(row({ notify_midnight: false }), sp('08:30'))).toEqual({
      notice: 'morning',
      dateKey: '2026-12-15',
    });
  });

  it('uses the device time zone, not the server one', () => {
    // 03:30 UTC is 00:30 in São Paulo, 03:30 in Lisbon and 12:30 in Tokyo.
    const now = new Date('2026-12-15T03:30:00Z');
    expect(dueNotice(row(), now)?.notice).toBe('midnight');
    expect(dueNotice(row({ time_zone: 'Europe/Lisbon' }), now)).toBeNull();
    expect(dueNotice(row({ time_zone: 'Asia/Tokyo' }), now)).toBeNull();
  });

  it('ignores rows with a broken time zone', () => {
    expect(dueNotice(row({ time_zone: 'Nowhere/Land' }), sp('00:30'))).toBeNull();
  });
});

describe('dueMissionNotices', () => {
  const day = { at: '2026-12-15T18:00:00.000Z', kind: 'day' as const, title: 'Squirtle voltou!' };
  const night = { at: '2026-12-16T07:00:00.000Z', kind: 'night' as const, title: 'Gastly voltou!' };
  const missions = (patch: Partial<MissionScheduleRow> = {}): MissionScheduleRow => ({
    notify_mission: true,
    mission_notices: [night, day],
    mission_sent_until: null,
    ...patch,
  });
  const at = (iso: string) => new Date(iso);

  it('announces a mission once it is back, oldest first', () => {
    expect(dueMissionNotices(missions(), at('2026-12-15T17:59:00Z'))).toEqual([]);
    expect(dueMissionNotices(missions(), at('2026-12-15T18:00:00Z'))).toEqual([day]);
    expect(dueMissionNotices(missions(), at('2026-12-16T07:04:00Z'))).toEqual([night]);
    const both = missions({ mission_notices: [night, { ...day, at: '2026-12-16T06:00:00.000Z' }] });
    expect(dueMissionNotices(both, at('2026-12-16T07:04:00Z')).map((n) => n.kind)).toEqual([
      'day',
      'night',
    ]);
  });

  it('never twice: nothing at or before the last one sent', () => {
    const sent = missions({ mission_sent_until: day.at });
    expect(dueMissionNotices(sent, at('2026-12-15T18:05:00Z'))).toEqual([]);
    expect(dueMissionNotices(sent, at('2026-12-16T07:00:00Z'))).toEqual([night]);
  });

  it('skips returns older than six hours, and follows the switch', () => {
    expect(dueMissionNotices(missions(), at('2026-12-16T00:01:00Z'))).toEqual([]);
    expect(dueMissionNotices(missions({ notify_mission: false }), at(day.at))).toEqual([]);
    expect(dueMissionNotices(missions({ mission_notices: null }), at(day.at))).toEqual([]);
    // A notice queued in an older shape is skipped, never sent without a title.
    const old = { at: day.at, kind: 'day', body: 'Squirtle voltou!' } as unknown as typeof day;
    expect(dueMissionNotices(missions({ mission_notices: [old] }), at(day.at))).toEqual([]);
  });
});
