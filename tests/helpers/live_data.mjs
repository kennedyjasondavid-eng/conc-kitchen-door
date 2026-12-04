// tests/helpers/live_data.mjs — 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md).
// Shared readers for checks on DOOR's live published files. Those files change every time staff send the day's
// resident changes, so a check on them asserts relations and safety rules, never a count, a room or a section.
//
// datedMealOnSlot(week, day, period): the key of a one-date change or special meal that replaces this rotation slot on
// a date from today on (meal_swaps.json, special_meals.json), else null. On that date the routing file holds the dated
// meal, not the rotation one, so a check on the slot says so and checks nothing there (never a silent pass).
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => { try { return JSON.parse(fs.readFileSync(new URL(f, root), 'utf8')); } catch { return {}; } };

// The rotation anchor: Sunday 2026-06-07 is Week 1 (DOOR_CYCLE_ANCHOR, HUB/EXPO _cycleStart).
const ANCHOR = Date.UTC(2026, 5, 7);
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

export function slotOfDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  const days = Math.round((t - ANCHOR) / 86400000);
  const week = ((Math.floor(days / 7) % 4) + 4) % 4 + 1;
  return { week: String(week), day: DAYS[new Date(t).getUTCDay()] };
}

export function datedMealOnSlot(week, day, period, today = new Date()) {
  const todayIso = today.toISOString().slice(0, 10);
  const slot = String(week) + '-' + day + '-' + period;
  for (const file of ['meal_swaps.json', 'special_meals.json']) {
    for (const [key, entry] of Object.entries(read(file))) {
      const m = /^(\d{4}-\d{2}-\d{2})-(breakfast|lunch|dinner)$/.exec(key);
      if (!m || m[1] < todayIso) continue;
      if (entry && entry._rotationSlot === slot) return file + ' ' + key;
      const s = slotOfDate(m[1]);
      if (s.week === String(week) && s.day === day && m[2] === period) return file + ' ' + key;
    }
  }
  return null;
}
