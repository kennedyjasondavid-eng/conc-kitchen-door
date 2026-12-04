// tests/resident_churn_gate.mjs — 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md S3; Jason: "follow leans").
// Since Dec 2 every daily DOOR publish turned the DOOR tests check red: three checks pinned counts and a section in the
// live published files, which staff change every day. This rehearses an ordinary day of resident changes on a copy of
// today's files and runs every check that reads the resident files. They must all stay green, so a check that pins
// resident data fails here, on its own pull request, not on a publish weeks later.
//
// The day it rehearses (on a temporary copy; the repository is never written):
//   - a plain Regular resident is discharged: off door_state, Regular one less on every meal of the routing file, and
//     one less on each dish the regular plate names;
//   - an anaphylactic resident is discharged and taken off the anaphylactic list (the routing file keeps its plate,
//     as a list sent before the next Generate would);
//   - a breakfast note is added to another resident;
//   - registry_summary.json is rebuilt from the changed list with DOOR's own buildRegistrySummaryJSON.
// Publish stamps (_meta) are left as they are, so the files stay one publication.
//
// Not rehearsed here: a restriction change (it moves compliance answers and plates through the editor's writers, which
// need the browser) and menu edits (call C1 of the plan, a later slice).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const SELF = 'resident_churn_gate.mjs';
const RESIDENT_FILES = ['door_state.json', 'registry_summary.json', 'routing_by_meal.json'];
const readerPattern = new RegExp('[\'"/](' + RESIDENT_FILES.map((f) => f.replace('.', '\\.')).join('|') + ')');

function readersIn(dir) {
  return fs.readdirSync(path.join(dir, 'tests')).filter((f) => f.endsWith('.mjs') && f !== SELF)
    .filter((f) => readerPattern.test(fs.readFileSync(path.join(dir, 'tests', f), 'utf8'))).sort();
}

function copyRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'door-churn-'));
  for (const e of fs.readdirSync(repo, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'snapshots'].includes(e.name)) continue;
    fs.cpSync(path.join(repo, e.name), path.join(dir, e.name), { recursive: true });
  }
  return dir;
}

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

export function rehearse(dir) {
  const files = readersIn(dir);
  const res = spawnSync(process.execPath, ['--test', ...files.map((f) => path.join('tests', f))], {
    cwd: dir, encoding: 'utf8', env: (() => { const e = { ...process.env, CODEX_NODE_ONLY: '1' }; delete e.NODE_TEST_CONTEXT; return e; })(), timeout: 240000, maxBuffer: 64 * 1024 * 1024,
  });
  const failed = (res.stdout || '').split('\n').filter((l) => /^not ok \d+ - /.test(l)).map((l) => l.replace(/^not ok \d+ - /, ''));
  return { files, status: res.status, failed, tail: (res.stdout || '').split('\n').filter((l) => /^# (pass|fail|tests)/.test(l)).join(' ') };
}

test('C-1 an ordinary day of resident changes leaves every check on the resident files green', { timeout: 300000 }, (t) => {
  const dir = copyRepo();
  try {
    const did = churn(dir);
    assert.ok(did.meals > 50, 'the routing file was changed on most meals: ' + did.meals);
    const r = rehearse(dir);
    t.diagnostic('rehearsed ' + did.meals + ' meals, ' + r.files.length + ' files: ' + r.tail);
    assert.ok(r.files.length >= 30, 'the checks that read the resident files were found: ' + r.files.length);
    assert.deepEqual(r.failed, [], 'these checks pin resident data that staff change every day (rule: '
      + 'docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md §2). ' + r.tail);
    assert.equal(r.status, 0, r.tail);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
