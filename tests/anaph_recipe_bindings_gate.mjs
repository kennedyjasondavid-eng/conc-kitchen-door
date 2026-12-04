// Jason's six missing separate meals now name exact, source-backed complete recipes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../'+n,import.meta.url),'utf8'));
const catalog=read('tests/fixtures/anaph_recipe_catalog_2026-11-16.json');
const menu=read('menu_current.json'),overlay=read('menu_overlay.json');
const definitions=[[1,'MONDAY','chicken'],[1,'WEDNESDAY','chicken'],[1,'FRIDAY','chicken'],[2,'WEDNESDAY','basa'],[3,'THURSDAY','chicken'],[4,'MONDAY','basa']];
test('six approved non-vegetarian defaults resolve uniquely to canonical CODEX plate names',()=>{
 for(const [week,day,protein]of definitions){
  const id='plain-'+(protein==='chicken'?'chicken-leg':'basa')+'-with-rice-and-vegetables';
  const matches=catalog.recipes.filter(r=>r.recipeId===id);assert.equal(matches.length,1);
  assert.equal(menu.menu[week][day].dinner_anaphAlt,matches[0].recipeName,`W${week} ${day} menu`);
  assert.equal(overlay[week][day].dinner_anaphAlt,matches[0].recipeName,`W${week} ${day} overlay`);
  assert.ok(matches[0].contentFingerprint);assert.equal(matches[0].door.recipeId,id);
  assert.ok(matches[0].door.allergens.some(x=>x.startsWith('Beans')));
  assert.ok(matches[0].door.allergens.some(x=>x.startsWith('Nightshades')));
  if(protein==='basa')assert.ok(matches[0].door.allergens.some(x=>x.startsWith('Fish')));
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
test('separate meal naming retains positive coconut triggers and resident-specific anaphylactic scope',()=>{
 for(const [week,day]of definitions)assert.equal(menu.menu[week][day].dinner_flags.hasCoconut,true,`W${week} ${day} trigger`);
 const state=read('door_state.json');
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
