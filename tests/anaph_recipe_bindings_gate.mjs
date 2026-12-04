// Jason's six missing separate meals now name exact, source-backed complete recipes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../'+n,import.meta.url),'utf8'));
const catalog=read('tests/fixtures/anaph_recipe_catalog_2026-11-16.json');
const menu=read('menu_current.json'),overlay=read('menu_overlay.json');
// 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M2, review P3; Jason: "Follow lean"): a check on the live menu
// protects a rule, not a day. Recorded 2026-12-04 from publication 2026-12-04T14:18:08.992Z (menu_current.json
// _meta.exported), no longer re-checked (tests 1 and 2 asserted these): the six dinners Wk1 MON, Wk1 WED, Wk1 FRI,
// Wk3 THU (dinner_anaphAlt "Plain Chicken Leg with Rice and Vegetables") and Wk2 WED, Wk4 MON ("Plain Basa with Rice and
// Vegetables"), the same in menu_overlay.json, each ticking hasCoconut. What stays live: the two catalog plates resolve
// uniquely with their allergens; a meal naming a catalog plate names it exactly; and every meal that ticks coconut, or a
// trigger an anaphylactic resident on the published list is anaphylactic to, names an anaphylactic plate.
const PLAIN=['plain-chicken-leg-with-rice-and-vegetables','plain-basa-with-rice-and-vegetables'];
const meals=[];for(const [week,days] of Object.entries(menu.menu))for(const [day,d] of Object.entries(days||{}))for(const p of ['breakfast','lunch','dinner'])if(d&&(d[p]||d[p+'_flags']))meals.push({week,day,p,d});
test('the approved plain plates resolve uniquely in the catalog, and a meal naming one names it exactly',()=>{
 for(const id of PLAIN){
  const matches=catalog.recipes.filter(r=>r.recipeId===id);assert.equal(matches.length,1,id);
  assert.ok(matches[0].contentFingerprint);assert.equal(matches[0].door.recipeId,id);
  assert.ok(matches[0].door.allergens.some(x=>x.startsWith('Beans')));
  assert.ok(matches[0].door.allergens.some(x=>x.startsWith('Nightshades')));
  if(id.includes('basa'))assert.ok(matches[0].door.allergens.some(x=>x.startsWith('Fish')));
 }
 const names=new Map(catalog.recipes.map(r=>[String(r.recipeName).toLowerCase(),r]));
 for(const {week,day,p,d} of meals){
  const v=String(d[p+'_anaphAlt']||'').trim();const r=names.get(v.toLowerCase());
  if(!r||!PLAIN.includes(r.recipeId))continue;
  assert.equal(v,r.recipeName,`W${week} ${day} ${p}: the catalog name, exactly`);
  const o=overlay[week]&&overlay[week][day];
  if(o&&(p+'_anaphAlt') in o)assert.equal(o[p+'_anaphAlt'],v,`W${week} ${day} ${p} overlay`);
 }
});
// 2026-12-04 (docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md, Jason: "follow leans"): this check named room 213 and its
// tags as published on 2026-11-16, so it would turn red the day 213 leaves or its tags change. The record of that
// publication: 213 on the anaphylactic list, anaphTags noCoconut and noTreeNuts, tags Soft Meals and No Corn, No Corn
// not anaphylactic. What must hold on any day: every anaphylactic tag is an allergen the picker can offer, so an avoidance
// such as No Corn is never promoted. (Whether the resident still holds that restriction is a staff answer at Generate,
// v31-standard.39, not a code check.)
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8').replace(/\r\n?/g,'\n');
const literal=(start)=>{const s=html.indexOf(start);assert.ok(s>=0,'missing '+start);return html.slice(s,html.indexOf('\n}',s)+2);};
const TAG_LABELS=new Function(literal('const TAG_LABELS_MAP = {')+';return TAG_LABELS_MAP;')();
const ALLERGEN=new Function(html.slice(html.indexOf('const ALLERGEN_TAGS = new Set(['),html.indexOf(']);',html.indexOf('const ALLERGEN_TAGS = new Set(['))+3)+'\n'+html.slice(html.indexOf('const ANAPH_ROUTING_ALLERGEN_TAGS'),html.indexOf('\n',html.indexOf('const ANAPH_ROUTING_ALLERGEN_TAGS')))+';return l=>ALLERGEN_TAGS.has(l)||ANAPH_ROUTING_ALLERGEN_TAGS.includes(l);')();
const ANAPH_MAP=new Function(literal('const ANAPH_TAG_TO_MEAL_FLAG = {')+';return ANAPH_TAG_TO_MEAL_FLAG;')();
// The meal flags an anaphylactic resident on the published list is contained on, read as getAnaphDisplayAllergens and
// anaphTagMealFlags read them: the anaphTags when set, else every restriction with a meal flag.
function anaphTriggerFlags(state){
 const rooms=state.anaphRooms||[];const out=new Set(['hasCoconut']);
 for(const r of state.residents||[]){
  if(!(r.isAnaph||rooms.includes(r.room)))continue;
  const labels=(r.anaphTags&&r.anaphTags.length)?r.anaphTags.map(k=>TAG_LABELS[k]).filter(Boolean):[...(r.tags||[]),...(r.avoidances||[])].filter(t=>/^No /.test(t)||(ANAPH_MAP[t]||[]).length);
  for(const l of labels)for(const f of ANAPH_MAP[l]||[])out.add(f);
 }
 return [...out];
}
test('every meal that ticks coconut or a listed resident anaphylactic trigger names an anaphylactic plate; anaphylactic scope stays resident-specific',(t)=>{
 const state=read('door_state.json');
 const triggers=anaphTriggerFlags(state);let n=0;
 for(const {week,day,p,d} of meals){
  const f=d[p+'_flags']||{};const hit=triggers.filter(k=>f[k]===true);
  if(!hit.length)continue;n++;
  assert.ok(String(d[p+'_anaphAlt']||'').trim(),`W${week} ${day} ${p} ticks ${hit.join(', ')} and names no anaphylactic plate`);
 }
 t.diagnostic('triggers '+triggers.join(', ')+': '+n+' meals checked');
 assert.ok(!ALLERGEN('No Corn'),'No Corn is an avoidance, never offered as anaphylactic');
 for(const r of state.residents)for(const k of r.anaphTags||[]){
  const label=TAG_LABELS[k];
  assert.ok(label&&ALLERGEN(label),'an anaphylactic tag is an allergen the picker offers: '+k);
 }
});
test('the binding data change remains a coherent publication without a schema extension',()=>{
 const flow=menu._meta.flow;
 for(const name of ['menu_overlay.json','routing_by_meal.json','registry_summary.json','door_state.json'])assert.deepEqual(read(name)._meta.flow,flow,name);
 assert.deepEqual(read('door_flow_publication.json').flow,flow);
 assert.equal(menu._meta.version,32);assert.equal(read('routing_by_meal.json')._meta.version,31);
 assert.equal(read('door_state.json')._meta.version,30);
});
