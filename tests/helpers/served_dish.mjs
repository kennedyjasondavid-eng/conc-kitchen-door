// tests/helpers/served_dish.mjs — 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M1; Jason: "Follow lean").
// A check on DOOR's live menu protects a dish, not a day. Staff move, rename and replace meals through Edit Menu, Rex's
// week sheet and swaps, and each change publishes to main. So a receipt finds its dish wherever it is served now and
// checks what was confirmed for it. A dish no longer served is reported (never a silent pass) and checked no further:
// Jason's ruling C1b. A served dish that lost a confirmed warning fails.
//
// servedSlots(menu, match): every dish item on the menu that match(item) accepts, each as
//   { week, day, period, box, index, line, item, meal }
// where box is the slot key (main, veganalt, platextras, ...), index the list position (0 for a single item), line
// 'vegan' or 'halal' for a line version of a shared side (else null), item the stored item and meal the day record.
// List boxes hold one item, an array, or { items: [...] }, as DOOR stores them (doorBoxItems).
const PERIODS = ['breakfast', 'lunch', 'dinner'];
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();

export function boxItems(v) {
  if (Array.isArray(v)) return v;
  if (v && Array.isArray(v.items)) return v.items;
  return v && typeof v === 'object' ? [v] : [];
}

export function servedSlots(menu, match) {
  const hits = [];
  for (const [week, days] of Object.entries(menu || {})) {
    for (const [day, meal] of Object.entries(days || {})) {
      if (!meal || typeof meal !== 'object') continue;
      for (const period of PERIODS) {
        const slots = meal[period + '_slots'];
        if (!slots || typeof slots !== 'object') continue;
        for (const [box, v] of Object.entries(slots)) {
          boxItems(v).forEach((item, index) => {
            if (!item || typeof item !== 'object') return;
            if (match(item)) hits.push({ week, day, period, box, index, line: null, item, meal });
            for (const line of ['vegan', 'halal']) {
              const lv = item.lines && item.lines[line];
              if (lv && lv.mode === 'swap' && match(lv)) hits.push({ week, day, period, box, index, line, item: lv, meal });
            }
          });
        }
      }
    }
  }
  return hits;
}

// The dish whose recipe ID is id.
export const byRecipeId = (id) => (item) => !!id && item.recipeId === id;
// The dish whose own words are these: what it shows on the menu (displayText), its typed name (manual) or its recipe.
export const byWords = (words) => (item) => {
  const w = norm(words);
  return !!w && [item.displayText, item.manual, item.recipeName].some((x) => norm(x) === w);
};
// Either: a recipe ID when the receipt confirmed a link, else the words.
export const byDish = ({ recipeId, words }) => (item) => (recipeId ? byRecipeId(recipeId)(item) : false) || (words ? byWords(words)(item) : false);

export const where = (h) => 'Wk' + h.week + ' ' + h.day.slice(0, 3) + ' ' + h.period + ' ' + h.box + (h.index ? '_' + (h.index + 1) : '') + (h.line ? ' (' + h.line + ' line)' : '');

// Runs check(hit) on every place the dish is served, or says it is not on the menu now. Returns the hits.
export function whileServed(t, label, hits, check) {
  if (!hits.length) {
    t.diagnostic(label + ': not on the menu now; nothing checked (a dish that leaves the menu is a menu decision, plan C1b)');
    return hits;
  }
  for (const h of hits) check(h);
  t.diagnostic(label + ': checked where it is served: ' + hits.map(where).join('; '));
  return hits;
}

// The flag names in want that flags lacks (want: a list of names, or an object whose true values are wanted).
export function missingFlags(flags, want) {
  const names = Array.isArray(want) ? want : Object.keys(want).filter((k) => want[k] === true);
  return names.filter((k) => !(flags && flags[k] === true));
}

// plateWarnings(menu): what each meal's plates warn, read through DOOR's own plating code (no residents needed).
//   { 'wk|DAY|period': { regular: <meal flags>, vegan: '<CONTAINS words>', halal: '<CONTAINS words>' } }
// word(flag): the word DOOR prints on a CONTAINS line for a flag (its own flagsToAllergenStr).
// warns(plates, hit, flag): true when the plate the hit is served on warns of flag. A regular-plate dish reads its
// meal's ticks; a vegan or halal dish (its box, its line version or its list) reads that plate's CONTAINS.
import fs from 'node:fs';
import { liftCornDoor } from './corn_gate_runtime.mjs';

const VEGAN_BOXES = new Set(['veganalt', 'vegextras']);
const HALAL_BOXES = new Set(['mainalt', 'halalextras', 'noporkalt']);
export const plateOf = (h) => (h.line ? h.line : VEGAN_BOXES.has(h.box) ? 'vegan' : HALAL_BOXES.has(h.box) ? 'halal' : 'regular');

export function plateWarnings(menu, htmlPath = new URL('../../index.html', import.meta.url)) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const { out, ctx } = liftCornDoor(html).engine(menu, null, []);
  const plates = {};
  for (const [key, v] of Object.entries(out)) {
    const [wk, day, period] = key.split('|');
    plates[key] = { regular: (menu[wk] && menu[wk][day] && menu[wk][day][period + '_flags']) || {}, vegan: v.veg, halal: v.halal };
  }
  const word = (flag) => String(ctx.flagsToAllergenStr({ [flag]: true }) || '').trim().toUpperCase();
  return { plates, word };
}

export function warns({ plates, word }, h, flag) {
  const p = plates[h.week + '|' + h.day + '|' + h.period];
  if (!p) return false;
  const plate = plateOf(h);
  if (plate === 'regular') return p.regular[flag] === true;
  const w = word(flag);
  // A vegan or halal CONTAINS line names gluten as WHEAT (flagsToAllergenStr) or GLUTEN (a recipe label read by name).
  const words = flag === 'hasGluten' ? [w, 'GLUTEN'] : [w];
  const said = String(p[plate] || '').toUpperCase().split(/\s*,\s*/);
  return !!w && words.some((x) => said.includes(x));
}

// The meal marks: never "at least" (review P1-a). Every other flag is an allergen or meat family, where more only
// over-warns.
export const MEAL_MARKS = new Set(['halalCertifiedMeat', 'isCarb']);
