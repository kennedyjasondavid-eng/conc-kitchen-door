// tests/rex_split_whole_dishes_d3_gate.mjs — Rex's week sheet: dishes joined by "&" or "and" are split only between
// whole dishes, and a breakfast saves its dishes as boxes (D3, 2026-11-29).
// HOUSE walkthrough fix plan (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md) §11 row D3 and the
// review fold §11.1, which overrides the row (Jason, 2026-11-29: "add to plan, review proposed action, implement").
//   1 Rex's Wk2 Tue lunch ("Tuna Salad Sandwich & Seasonal Soup") reads as two dishes, also against a DOOR line that
//     lacks the soup; no plan anywhere reads a dish as changed or added while the same dish is removed ("+X, -X")
//   2 a breakfast saves its main as one dish and its sides as boxes, one dish per box; a box holding a whole meal (the
//     Nov 29 "Scrambled eggs & sausage & fruit & yoghurt & roll") is never kept
//   3 never off a one-word adjective: Sweet and Sour Pork, Salt and Pepper Tofu, Rice and Peas, Peas & Carrots,
//     Mac & Cheese and Cereal and milk stay one dish
//   4 every published meal of menu_current.json keeps its recipe links when its own words are re-read
// D1, D2, Week 1 and Week 4 plans are locked by rex_week_moves_d1_gate, rex_wording_same_d2_gate and
// rex_week_import_gate. Authored to fail on origin/main 20f731d.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rexWeekBox, rexCtx } from './helpers/rex_week_box.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (v) => JSON.parse(JSON.stringify(v));
const F = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/rex_week', f), 'utf8'));
const api = rexWeekBox(ROOT);
const REAL = F('Week 2 - Menu Nov 29- Dec 05.rows.json');
const WK2 = F('door_wk2_before_2026-11-29.json').days;
const MENU = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu_current.json'), 'utf8')).menu;
const ctx = (extra) => rexCtx(api, Object.assign({ datesFrom: '2026-11-29', today: '2026-11-29' }, extra || {}));
const plan = (rows, wk) => out(api.doorPlanRexWeek(api.doorReadRexWeekRows(rows || REAL), wk || WK2, ctx()));
const byKey = (p) => Object.fromEntries(p.meals.map(m => [m.key, m]));
const build = (m, wk) => out(api.doorRexBuildMeal(m, (wk || WK2)[m.moveFrom || m.day], {}, ctx()));
const word = (s) => (s ? (s.displayText || s.recipeName || s.manual || '') : '');
const BOXES = ['main', 'starch', 'vegside', 'xtra'];

function noPlusMinus(p) {
  p.meals.forEach(m => ['reg', 'veg'].forEach(ln => {
    const d = m.lines[ln].diffs;
    const gone = d.filter(x => x.status === 'removed').map(x => x.door);
    d.filter(x => x.status === 'changed' || x.status === 'added').forEach(x => {
      gone.forEach(g => assert.ok(!api.doorRexSameDish(x.rex, g, true), m.key + ' ' + ln + ': ' + (x.door || '') + ' → ' + x.rex + ' while ' + g + ' is removed'));
    });
  }));
}

test('1. Tue lunch: Tuna Salad Sandwich and Seasonal Soup are two dishes; no "+X, −X" plan', () => {
  const t = byKey(plan())['2-TUESDAY-lunch'];
  const rex = t.lines.reg.diffs.map(x => x.rex).filter(Boolean);
  assert.ok(rex.includes('Tuna Salad Sandwich') && rex.includes('Seasonal Soup'), JSON.stringify(rex));
  noPlusMinus(plan());
  // DOOR's line without the soup: the sandwich is still the same main, the soup its own dish (it was one new main).
  const wk = out(WK2); wk.TUESDAY.lunch = 'Tuna Salad Sandwich Mix, Chips, Fruit Cup';
  const p2 = plan(REAL, wk), t2 = byKey(p2)['2-TUESDAY-lunch'];
  assert.equal(t2.lines.reg.diffs[0].status, 'same', JSON.stringify(t2.lines.reg.diffs[0]));
  assert.equal(t2.lines.reg.diffs[0].rex, 'Tuna Salad Sandwich');
  assert.ok(t2.lines.reg.diffs.some(x => x.rex === 'Seasonal Soup'), JSON.stringify(t2.lines.reg.diffs));
  assert.ok(!t2.mainChanged, 'the main did not change');
  noPlusMinus(p2);
});

test('2. a breakfast saves its main as one dish and its sides as boxes', () => {
  const p = plan();
  p.meals.filter(m => m.period === 'breakfast').forEach(m => {
    const b = build(m);
    const sl = b.fields.breakfast_slots;
    assert.ok(sl && sl.main, m.key + ' saves its boxes');
    assert.equal(word(sl.main), m.lines.reg.merged[0], m.key + ' main is the main only');
    const texts = BOXES.map(k => word(sl[k])).filter(Boolean);
    texts.forEach(t => assert.ok(t.indexOf(',') < 0, m.key + ': one dish per box: ' + t));
    assert.deepEqual(texts.slice().sort(), m.lines.reg.merged.slice().sort(), m.key + ' every dish has its box');
  });
  // The Nov 29 box holding the whole meal is not kept.
  const wk = out(WK2);
  wk.TUESDAY.breakfast_slots = { main: { manual: 'Cereal and milk & fruit', flags: {} } };
  const tue = byKey(plan(REAL, wk))['2-WEDNESDAY-breakfast'];
  const wed = build(tue, wk);
  assert.equal(word(wed.fields.breakfast_slots.main), 'Cereal and milk');
});

test('3. never off a one-word adjective', () => {
  const rows = out(REAL);
  rows[7][3] = 'Sweet and Sour Pork, Salt and Pepper Tofu, Rice and Peas, Peas & Carrots, Mac & Cheese';
  rows[1][3] = 'Cereal and milk';
  const m = byKey(plan(rows));
  const rex = m['2-TUESDAY-lunch'].lines.reg.diffs.map(x => x.rex);
  ['Sweet and Sour Pork', 'Salt and Pepper Tofu', 'Rice and Peas', 'Peas & Carrots', 'Mac & Cheese'].forEach(n => assert.ok(rex.includes(n), n + ' stays one: ' + JSON.stringify(rex)));
  assert.ok(m['2-TUESDAY-breakfast'].lines.reg.diffs.some(x => x.rex === 'Cereal and milk'));
});

test('4. every published meal keeps its recipe links when its own words are re-read', () => {
  let checked = 0;
  ['1', '2', '3', '4'].forEach(w => {
    const D = MENU[w];
    const days = {};
    Object.keys(D).forEach(day => {
      days[day] = {};
      ['breakfast', 'lunch', 'dinner'].forEach(p => {
        days[day][p] = { reg: D[day][p] || '', veg: D[day][p + '_veg'] || '', halal: D[day][p + '_halal'] || '', vegRow: [], allergens: '' };
      });
    });
    const pl = out(api.doorPlanRexWeek({ week: w, days }, D, ctx()));
    pl.meals.forEach(m => {
      const old = D[m.day][m.period + '_slots'] || {};
      const built = out(api.doorRexBuildMeal(m, D[m.day], {}, ctx())).fields[m.period + '_slots'] || {};
      const links = Object.values(built).map(s => s && s.recipeName).filter(Boolean);
      ['main', 'veganalt', 'mainalt', 'starch', 'vegside', 'xtra'].forEach(id => {
        const s = old[id];
        if (!s || !s.recipeName) return;
        checked++;
        assert.ok(links.includes(s.recipeName), m.key + ' keeps ' + id + ' ' + s.recipeName + ': ' + JSON.stringify(links));
      });
    });
  });
  assert.ok(checked > 50, 'checked ' + checked + ' links');
});
