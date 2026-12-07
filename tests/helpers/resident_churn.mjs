// tests/helpers/resident_churn.mjs — 2026-12-07 (moved out of tests/resident_churn_gate.mjs so the browser rehearsal,
// scripts/browser_churn_rehearsal.mjs, applies the same ordinary day without running that gate).
// The day (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md S3), on a copy in dir: a plain Regular resident and an
// anaphylactic resident are discharged, another resident gains a breakfast note, registry_summary.json is rebuilt with
// DOOR's own buildRegistrySummaryJSON, and the routing file loses one Regular plate on every meal.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function summaryBuilder(html, residents, rooms) {
  const between = (a, b) => { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); return html.slice(s, e); };
  const fn = (n) => between('function ' + n + '(', '\n}\n') + '\n}\n';
  const fnOpt = (n) => (html.includes('function ' + n + '(') ? fn(n) : '');
  const c = { REGISTRY_LIST: residents, anaphRooms: rooms };
  vm.createContext(c);
  vm.runInContext(between('const TAG_LABELS_MAP = {', '\n};\n') + '\n};\n' + between('const ANAPH_TAG_TO_MEAL_FLAG = {', '\n};\n') + '\n};\n' +
    between('const ALLERGEN_TAGS = new Set([', '\n]);\n') + '\n]);\n' + between('const ANAPH_ROUTING_ALLERGEN_TAGS = ', ';\n') + ';\n' +
    fn('doorIsAnaphAllergenTag') + fn('anaphTagMealFlags') + fn('getAnaphDisplayAllergens') + fnOpt('doorIsAnaphResident') +
    fnOpt('doorAnaphTriggerSummary') + fn('buildRegistrySummaryJSON'), c, { filename: 'index.html#churn', timeout: 2000 });
  return JSON.parse(JSON.stringify(c.buildRegistrySummaryJSON()));
}

const pieces = (text) => String(text || '').split(/\s*(?:,|&|—)\s*/).map((s) => s.trim().toLowerCase()).filter(Boolean);

// The ordinary day, applied to the copy in dir. Returns what it did, for the receipt.
export function churn(dir) {
  const p = (f) => path.join(dir, f);
  const state = JSON.parse(fs.readFileSync(p('door_state.json'), 'utf8'));
  const anaphRooms = new Set(state.anaphRooms || []);
  const plain = (r) => ((r.tags || []).length === 0 || (r.tags.length === 1 && r.tags[0] === 'Regular')) && !r.isAnaph && !anaphRooms.has(r.room);
  const leaving = state.residents.find((r) => plain(r) && !r.breakfastNote);
  const anaphLeaving = state.residents.find((r) => anaphRooms.has(r.room) || r.isAnaph);
  const noted = state.residents.find((r) => r !== leaving && plain(r) && !r.breakfastNote);
  assert.ok(leaving && noted, 'today\'s list has plain Regular residents to rehearse with');
  state.residents = state.residents.filter((r) => r !== leaving && r !== anaphLeaving);
  if (anaphLeaving) state.anaphRooms = (state.anaphRooms || []).filter((x) => x !== anaphLeaving.room);
  noted.breakfastNote = 'extra fruit';
  if (state._meta && 'count' in state._meta) state._meta.count = state.residents.length;   // as a publish writes it
  fs.writeFileSync(p('door_state.json'), JSON.stringify(state, null, 2));

  const summary = JSON.parse(fs.readFileSync(p('registry_summary.json'), 'utf8'));
  const built = summaryBuilder(fs.readFileSync(p('index.html'), 'utf8').replace(/\r\n?/g, '\n'), state.residents, state.anaphRooms || []);
  fs.writeFileSync(p('registry_summary.json'), JSON.stringify({ ...built, _meta: summary._meta }, null, 2));

  const routing = JSON.parse(fs.readFileSync(p('routing_by_meal.json'), 'utf8'));
  const menu = JSON.parse(fs.readFileSync(p('menu_current.json'), 'utf8')).menu;
  let meals = 0;
  for (const [w, days] of Object.entries(routing.routing || {})) for (const [day, periods] of Object.entries(days)) for (const [period, r] of Object.entries(periods)) {
    if (!r || !Number.isInteger(r.Regular) || r.Regular < 1) continue;
    r.Regular -= 1; meals++;
    const words = new Set(pieces(menu?.[w]?.[day]?.[period]));
    for (const k of Object.keys(r._components || {})) if (words.has(k.toLowerCase()) && r._components[k] > 0) r._components[k] -= 1;
  }
  fs.writeFileSync(p('routing_by_meal.json'), JSON.stringify(routing, null, 2));
  return { meals, anaph: !!anaphLeaving };
}
