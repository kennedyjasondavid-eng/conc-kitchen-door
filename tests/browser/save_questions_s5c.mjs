// S5c of the Edit Menu redesign (docs/DOOR_MENU_EDIT_REDESIGN_PLAN_2026-11-19.md): Save asks only what it must.
// D3, Jason 2026-11-19: "Follow lean". Still asked: halal when the meat changed; an allergen removal (keep is the
// default); a new anaphylactic conflict (red, acknowledged). Lines in What changes instead: a box that reads like more
// than one dish, held words, and the soft plate (asked only when the change can affect soft residents, and always with
// no resident list). Real app in Chromium, the published menu, network blocked, made-up residents only.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 700) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const RES = [
  { room: '101z', tags: ['Regular'] }, { room: '102z', tags: ['Halal'] }, { room: '103z', tags: ['Vegan'] }, { room: '104z', tags: ['No Eggs'] },
  { room: '900z', tags: ['No Peanuts'], isAnaph: true, anaphTags: ['noPeanuts'] },
];
const SOFT = { room: '105z', tags: ['Soft Meals'] };
const browser = await chromium.launch();
async function boot(res) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate((list) => {
    REGISTRY_LIST.length = 0; list.forEach((r) => REGISTRY_LIST.push(r));
    anaphRooms = list.filter((r) => r.isAnaph).map((r) => r.room);
    window.publishAndSync = () => {};
    showScreen('menu-config');
    // In the page: start Save, wait for the first question (or the end), report it, and answer it.
    // through: answer the old-ticks question with its default (Keep them) and report the next question instead.
    window.__saveAndSee = async (answer, through) => {
      const before = localStorage.getItem('concMenuBase');
      const done = saveMenuEdit();
      let fin = false; done.then(() => { fin = true; });
      const seen = [];
      for (let i = 0; i < 60 && !fin; i++) {
        await new Promise((r) => setTimeout(r, 25));
        const ask = document.querySelector('.door-ask');
        const halal = [...document.querySelectorAll('.modal-overlay.open')].find((o) => !o.classList.contains('door-ask') && /halal/i.test(o.textContent));
        if (ask || halal) {
          const title = ask ? ask.querySelector('h2').textContent : 'HALAL';
          const red = ask ? /danger/.test(ask.querySelector('h2').getAttribute('style') || '') : false;
          const go = ask ? ask.querySelector('.door-ask-go').textContent : '';
          const alt = ask && ask.querySelector('.door-ask-alt') ? ask.querySelector('.door-ask-alt').textContent : '';
          seen.push(title);
          // Re-pinned 2026-11-28 (A5): a new main also asks about the vegan and halal dishes; the walk-through keeps them.
          // 2026-12-16 (D30c 2a): through 'plates' keeps only the vegan and halal dishes and reports the next question.
          if (through && (through === 'plates' ? /^Keep the vegan and halal dishes\?$/ : /^(Take off the old dish’s meat marks|Keep the meal’s warnings|Take these allergens off the meal|Move these allergens to the dish that has them|Keep these allergens on the meal|Keep the vegan and halal dishes)\?$/).test(title)) { ask.querySelector('.door-ask-go').click(); await new Promise((r) => setTimeout(r, 30)); continue; }
          if (ask) ask.querySelector(answer === 'go' ? '.door-ask-go' : '.door-ask-cancel').click();
          else halal.remove();
          await new Promise((r) => setTimeout(r, 30));
          return { asked: title, seen, red, go, alt, wrote: localStorage.getItem('concMenuBase') !== before };
        }
      }
      await done;
      return { asked: null, seen, wrote: localStorage.getItem('concMenuBase') !== before };
    };
  }, res);
  return p;
}
try {
  const p = await boot(RES);
  // 1. A new anaphylactic conflict: red, named, acknowledged; going back writes nothing.
  const anaph = await p.evaluate(async () => {
    openMenuEdit(1, 'MONDAY', 'lunch');
    const cb = document.getElementById('mc-edit-flag-hasPeanuts'); if (cb && !cb.checked) cb.click();
    updateSlotSummary();
    const back = await window.__saveAndSee('back');
    const text = '';
    closeMenuEdit(true);
    openMenuEdit(1, 'MONDAY', 'lunch');
    const cb2 = document.getElementById('mc-edit-flag-hasPeanuts'); if (cb2 && !cb2.checked) cb2.click();
    updateSlotSummary();
    const go = await window.__saveAndSee('go');
    closeMenuEdit(true);
    return { back, go };
  });
  check('a new anaphylactic conflict is asked about in red before anything is written', anaph.back.asked === 'Anaphylactic residents affected' && anaph.back.red && !anaph.back.wrote, anaph);
  check('acknowledging it saves', anaph.go.asked === 'Anaphylactic residents affected' && anaph.go.go === 'I understand, save' && anaph.go.wrote, anaph);

  // 2. A box that reads like more than one dish is a line in What changes, not a question.
  const runOn = await p.evaluate(async () => {
    openMenuEdit(3, 'TUESDAY', 'lunch');
    slotAutoSave('vegside', 'Kale & Chard', 'enter');
    updateSlotSummary();
    const line = document.getElementById('mc-what-changes').textContent;
    const r = await window.__saveAndSee('back');
    closeMenuEdit(true);
    return { line, r };
  });
  check('a box that reads like more than one dish is a line in What changes and Save does not ask about it',
    /reads like more than one dish/.test(runOn.line) && runOn.r.asked !== 'More than one dish in a slot?', runOn);

  // 3. Halal: not asked when the meat did not change; asked when it did.
  const halal = await p.evaluate(async () => {
    const pick = () => { const cb = document.getElementById('mc-edit-flag-halalCertifiedMeat'); if (cb && cb.checked) cb.click(); };
    openMenuEdit(2, 'WEDNESDAY', 'lunch');
    pick();
    slotAutoSave('vegside', 'Steamed Kale', 'enter');
    updateSlotSummary();
    const same = await window.__saveAndSee('back', true);
    closeMenuEdit(true);
    openMenuEdit(2, 'WEDNESDAY', 'lunch');
    pick();
    slotAutoSave('main', 'Beef Stew', 'enter');
    updateSlotSummary();
    const changed = await window.__saveAndSee('back', true);
    document.querySelectorAll('.door-ask .door-ask-cancel').forEach((b) => b.click());
    closeMenuEdit(true);
    return { same, changed };
  });
  check('halal is not asked when the meat did not change', !halal.same.seen.includes('HALAL'), halal);
  check('halal is asked when the main meat changed (chicken to beef)', halal.changed.asked === 'HALAL' && !halal.changed.wrote, halal);

  // 4. Review fold: the meat marks follow the dish (W3a): sausage to a linked dish without meat, Take them off first.
  const ticks = await p.evaluate(async () => {
    openMenuEdit(1, 'THURSDAY', 'lunch');
    const rec = DOOR_RECIPE_DATA.find((r) => Array.isArray(r.allergens) && r.allergens.every((a) => !/gluten|wheat|pork|beef|processed|sausage/i.test(a)) && r.stream !== 'vegan' && /main|entree|protein/i.test(r.category || '') && !/pork|sausage|beef|ham|chicken|turkey|fish|tofu|bean/i.test(r.recipeName));
    slotSelect('main', rec.recipeName);
    updateSlotSummary();
    // Re-pinned 2026-12-16 (D30c slice 2a): the vegan and halal dishes are answered first, before the meat is read from the
    // boxes, so the walk keeps them ('plates') and reports the meat-marks question that follows.
    const r = await window.__saveAndSee('back', 'plates');
    closeMenuEdit(true);
    return { rec: rec.recipeName, ...r };
  });
  check('the old dish meat marks follow the dish: a different dish takes them off by default (W3a)',
    (ticks.asked === 'Take off the old dish’s meat marks?' && ticks.go === 'Take them off') || (ticks.asked === 'Keep the meal’s warnings?' && ticks.go === 'Keep them'), ticks);

  // 4b. Review fold (P1): an allergen coming off with the main unchanged (a dish tag switched off) is asked, keep by default.
  const pill = await p.evaluate(async () => {
    openMenuEdit(1, 'MONDAY', 'lunch');
    Object.keys(MEAL_SLOT_STATE).forEach((id) => { const x = MEAL_SLOT_STATE[id]; if (x && x.flags) x.flags.hasEgg = false; });
    renderSlots(); updateSlotSummary();
    const back = await window.__saveAndSee('back');
    closeMenuEdit(true);
    openMenuEdit(1, 'MONDAY', 'lunch');
    Object.keys(MEAL_SLOT_STATE).forEach((id) => { const x = MEAL_SLOT_STATE[id]; if (x && x.flags) x.flags.hasEgg = false; });
    renderSlots(); updateSlotSummary();
    const keep = await window.__saveAndSee('go');
    await new Promise((res) => setTimeout(res, 50));
    closeMenuEdit(true);
    const egg = !!((getMenuData()['1'] || {}).MONDAY || {}).lunch_flags.hasEgg;
    return { back, keep, egg };
  });
  // Re-pinned 2026-11-28 (A2): a dish still on the plate whose words name Egg owns it, so the question is the owner
  // question (keep or move it there), still keep by default and still before anything is written.
  const _removalTitle = t => t === 'Take these allergens off the meal?' || t === 'Keep these allergens on the meal?' || t === 'Move these allergens to the dish that has them?';
  check('an allergen coming off with the main unchanged is asked about, before anything is written',
    _removalTitle(pill.back.asked) && /^(Keep them|Move them)$/.test(pill.back.go) && !pill.back.wrote, pill);
  check('the default keeps it on the saved meal', _removalTitle(pill.keep.asked) && pill.egg === true, pill);

  // 4c. Review fold (P2): words held out of a save that changed something else stay in their box after the meal reopens.
  const held = await p.evaluate(async () => {
    openMenuEdit(3, 'TUESDAY', 'lunch');
    slotAutoSave('vegside', 'Steamed Kale', 'enter');
    SLOT_HELD.starch = { kind: 'half', typed: 'Home Fr', recipe: 'Home Fries' };
    renderSlots(); updateSlotSummary();
    const r = await window.__saveAndSee('go', true);
    await new Promise((res) => setTimeout(res, 50));
    const still = !!(SLOT_HELD.starch && SLOT_HELD.starch.typed === 'Home Fr') && !!document.querySelector('.slot-held-note');
    const status = (document.getElementById('mc-footer-status') || {}).textContent || '';
    closeMenuEdit(true);
    return { r, still, status };
  });
  check('held words are named on the saved line and stay in their box after the meal reopens', held.r.wrote && held.still && /Not saved: “Home Fr”/.test(held.status), held);

  // 5. The soft plate: not asked when no one on the list eats soft.
  const soft = await p.evaluate(async () => {
    const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    for (const per of ['dinner', 'lunch']) for (const wk of [1, 2, 3, 4]) for (const day of DAYS) {
      openMenuEdit(wk, day, per); updateSlotSummary();
      // Re-pinned 2026-12-09 (breakfast rows b1a, plan B3): a pork meal with no soft plate asks nothing (its soft
      // residents eat the halal plate), so the meal tried is one Save asks about; no dinner qualifies now, so lunch too.
      if (!buildAltMeals().length && !ALT_MEALS_NONE && DOOR_ALT_REQUIRED) {
        slotAutoSave('vegside', 'Steamed Kale', 'enter');
        updateSlotSummary();
        const line = document.getElementById('mc-what-changes').textContent;
        const r = await window.__saveAndSee('back');
        document.querySelectorAll('.door-ask .door-ask-cancel').forEach((b) => b.click());
        closeMenuEdit(true);
        return { meal: wk + ' ' + day + ' ' + per, line, r };
      }
      closeMenuEdit(true);
    }
    return null;
  });
  // Review fold: the soft line shows only when someone on the list eats soft (or there is no list).
  check('with no soft resident on the list, the soft plate is neither asked nor named', soft && soft.r.asked !== 'No soft or plain alternative?' && !/No soft plate is set/.test(soft.line), soft);
  await p.close();

  // 6. The soft plate is asked when a soft resident is on the list and a dish changed, and always with no list.
  for (const [label, list] of [['a soft resident on the list', RES.concat([SOFT])], ['no resident list', []]]) {
    const q = await boot(list);
    const r = await q.evaluate(async (meal) => {
      openMenuEdit(Number(meal[0]), meal[1], meal[2] || 'dinner');
      slotAutoSave('vegside', 'Steamed Kale', 'enter');
      updateSlotSummary();
      const r = await window.__saveAndSee('back');
      closeMenuEdit(true);
      return r;
    }, soft ? soft.meal.split(' ') : ['1', 'SUNDAY']);
    // Re-pinned 2026-11-29 (B4): with soft residents on the list the question names how many ("No soft plate for 1 resident?").
    check('the soft plate is asked with ' + label, (list.length ? r.asked === 'No soft plate for 1 resident?' : r.asked === 'No soft or plain alternative?') && !r.wrote, r);
    await q.close();
  }
  // U1 review (2026-11-19): splitting a box changes no dish, so a soft resident on the list brings no soft-plate question.
  {
    const q = await boot(RES.concat([SOFT]));
    const r = await q.evaluate(async () => {
      // Wk3 TUE lunch: no soft plate set, its vegetable side box reads "Garlic corn & Bean"; split into two side boxes,
      // the same dishes on every plate (a test of the rule, not a menu change).
      openMenuEdit(3, 'TUESDAY', 'lunch');
      const vs = MEAL_SLOT_STATE.vegside;
      MEAL_SLOT_STATE.vegside = { manual: 'Garlic corn', flags: JSON.parse(JSON.stringify((vs && vs.flags) || {})) };
      MEAL_SLOT_STATE.xtra = { manual: 'Bean', flags: {} };
      renderSlots(); updateSlotSummary();
      const r = await window.__saveAndSee('back', true);
      closeMenuEdit(true);
      return r;
    });
    // Re-pinned 2026-11-29 (B4): the soft question has two titles now; neither is asked.
    check('splitting a side box (the same dishes on every plate) does not ask the soft-plate question', !(r.seen || []).some((t) => /^No soft/.test(t)), r);
    await q.close();
  }
  check('no page errors', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); }
const passed = results.filter((r) => r.pass).length;
console.log(passed + '/' + results.length + ' passed');
if (passed !== results.length) process.exit(1);
