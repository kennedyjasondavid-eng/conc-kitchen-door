// Current service stays unchanged when new canonical Library dishes arrive.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';import {isDeepStrictEqual} from 'node:util';import {createHash} from 'node:crypto';
import { publishedFiles } from '../helpers/published.mjs';
const fixture=JSON.parse(fs.readFileSync('tests/fixtures/manual_alt_lookup_2026-11-17.json','utf8'));
const files=publishedFiles();
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'door-library-boundary-')),old=path.join(tmp,'baseline.html');
fs.writeFileSync(old,execFileSync('git',['show','08f1dd59:index.html'],{maxBuffer:8*1024*1024}));
const harnesses=[];let checks=0;const check=(label,value)=>{assert.ok(value,label);checks++;console.log('PASS '+label);};
const storage={concAltFlagSweepV1:'done',concOperatorName:'QA only',concRegistryProvenance:files['door_state.json']._meta.registryModifiedAt,
 concLastImportDate:files['door_state.json'].lastImportDate,concLastImportFile:files['door_state.json'].lastImportFile,concLastImportCount:String(files['door_state.json'].lastImportCount),
 concRecentLog:JSON.stringify(files['recent_log.json']),concLearnedNR:JSON.stringify(files['learned_nr.json']),concCustomTagRules:JSON.stringify(files['custom_tag_rules.json'])};
async function boot(file,tag,mode,additions) {
 process.env.HOUSE_FLOW_HTML=file;const {harness}=await import('./menu_flow_f6_harness.mjs?boundary='+tag);
 const h=await harness();harnesses.push(h);const b=await h.boot(structuredClone(files),{storage});
 await b.page.clock.pauseAt(new Date('2026-11-17T12:00:00Z'));
 await b.page.evaluate(({fixture,mode,additions})=>{
  _doorRecipeBase=mode==='fallback'?DOOR_RECIPE_DATA_FALLBACK:fixture.base;_recipeDataSource=mode;
  if(mode==='cached')localStorage.setItem('door_recipe_data_cache',JSON.stringify(fixture.base));
  _doorSharedLibrary={...fixture.library,recipes:fixture.library.recipes.concat(additions?fixture.additions:[])};
  _doorSharedLibrarySource=mode;_doorApplySharedRecipes();
  window.XLSX={utils:{aoa_to_sheet:()=>({}),encode_cell:({r,c})=>String.fromCharCode(65+c)+(r+1),encode_range:({s,e})=>String.fromCharCode(65+s.c)+(s.r+1)+':'+String.fromCharCode(65+e.c)+(e.r+1)}};
 },{fixture,mode,additions});
 if(process.env.LIBRARY_BOUNDARY_LIB_DIR)await b.page.addScriptTag({path:path.resolve(process.env.LIBRARY_BOUNDARY_LIB_DIR,'xlsx.bundle.min.js')});
 return {h,b};
}
async function snapshot(b) {
 return b.page.evaluate(()=>{
  const slots=[];
  for(const w of [1,2,3,4])for(const d of ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'])for(const p of ['breakfast','lunch','dinner']) {
   const pd=computePlatingData(p,w,d);let sheet;try{sheet=buildDaySheet(p,w,d,pd);}catch(e){sheet={unavailable:e.message};}
   slots.push({w,d,p,html:buildPlatingHtml(pd,false),sheet,members:pd.sections.map(s=>({key:s.rule.key,rooms:s.residents.map(r=>r.room)})),anaph:pd.anaphSect});
  }
  return {slots,menu:buildMenuJSON(),routing:buildRoutingByMealJSON(),registry:buildStateJSON()};
 });
}
try {
 for(const mode of ['live','cached','fallback']) {
  const a=await boot(old,mode+'-old',mode,false);
 // 2026-11-20 (Jason: the no turkey note is noise): the current build names No Turkey nowhere; the baseline build's
 // No Turkey row is taken out here so both read the same.
  await a.b.page.evaluate(()=>{const i=CONFLICT_MAP.findIndex(r=>r.residentTag==='No Turkey');if(i>=0)CONFLICT_MAP.splice(i,1);delete RESIDENT_TO_MEAL_FLAG['No Turkey'];});
  const before=await snapshot(a.b);
  const b=await boot(path.resolve('index.html'),mode+'-guard',mode,false);
  // 2026-11-19 (call 4, Jason: "Follow lean"): No Dairy residents on a dairy-yoghurt breakfast now read "dairy-free: vegan
  // yoghurt". That note is the one intended change since the baseline; it is compared on its own, then switched off here.
  // 2026-11-20 (U3 S1 data, Jason: "We'll move forward with the notes in"): the published residents now carry breakfast
  // notes, which the baseline build does not print. They are their own gates' (breakfast_note_s1, u3_breakfast_notes_data);
  // switched off first, so the yoghurt comparison and the baseline comparison still read every other byte.
  // 2026-11-20 (publication 47, Jason: "Follow lean"): the halal section notes read the halal dish box
 // (_halalDishFlags), which the baseline build does not; tests/halal_dish_box_gate.mjs owns that note, switched off here.
 // 2026-11-22 (compliance C1): the normaliser documents room 801 for No Spicy from its May 3 resolution (its one intended change on today's list, owned by tests/compliance_docs_c1_gate.mjs 11); that record is put back first.
 // 2026-11-24: the Nov 23 publish stored 801's documented answer, so the put-back now restores each such record's
 // documentation fields to exactly what door_state.json holds (it used to assume the undocumented May record).
 await b.b.page.evaluate(orig=>{const by=Object.fromEntries(orig.map(o=>[o.room,o]));REGISTRY_LIST.forEach(r=>{if(!r._docsResolvedSig)return;const o=by[r.room]||{};for(const k of ['docs','_docsResolvedSig','confirm','confirmBy']){if(k in o)r[k]=JSON.parse(JSON.stringify(o[k]));else delete r[k];}});},files['door_state.json'].residents);
 // 2026-11-22 (v31-standard.140, Jason: "we don't usually request docs for no pork"): No Pork is self-declared, so the
 // rooms whose only restriction needing a note was No Pork now read Confirmed (owned by tests/compliance_anaph_allergen_gate.mjs 8 and compliance_docs_c1_gate 11); their stored status is put back here.
 await b.b.page.evaluate(orig=>{const by=Object.fromEntries(orig.map(o=>[o.room,o]));REGISTRY_LIST.forEach(r=>{const o=by[r.room];if(o&&(r.tags||[]).includes('No Pork')&&r.confirm!==o.confirm){r.confirm=o.confirm;r.confirmBy=o.confirmBy;}});},files['door_state.json'].residents);
 // 2026-11-28 (A5, the halal plate is a dish): the red "not recorded" line on vegan and halal plates is owned by
 // tests/browser/halal_plate_a5.mjs; switched off here so the identity checks still read every other byte.
 await b.b.page.evaluate(()=>{const sa=window.doorSectionAllergenStr;window.doorSectionAllergenStr=(...a)=>{const v=sa(...a);return v==='ALLERGENS NOT RECORDED: CHECK BEFORE SERVING'?null:v;};});
 // 2026-11-29 (A5 data, publication 64): a typed dish whose label is not checked (Wk2 THU dinner's Halal beef sausages)
 // reads not recorded with a label check, which the baseline build does not know; halal_plate_a5 1b/1c and
 // label_unchecked_gate own it, so the mark is set aside for the identity checks here.
 await b.b.page.evaluate(()=>{window.doorBreakfastNoteText=()=>'';window.doorPlatingBreakfastNotes=()=>({});const pf=window.doorPlateFacts;window.doorPlateFacts=(...a)=>{if(a[0]&&a[1]){const sl=a[0][a[1]+'_slots'];if(sl&&Object.keys(sl).some(k=>sl[k]&&!sl[k].recipeName&&sl[k].labelUnchecked)){a[0]={...a[0]};const c={};Object.keys(sl).forEach(k=>{c[k]=sl[k]&&!sl[k].recipeName&&sl[k].labelUnchecked?(({labelUnchecked,...x})=>({...x,declared:true}))(sl[k]):sl[k];});a[0][a[1]+'_slots']=c;}}const f=pf(...a);if(f&&f.mealFlags)delete f.mealFlags._halalDishFlags;return f;};});
 // 2026-11-30 (plate-items P4 data, publication 74): Wk3 SAT lunch's Fajita Chicken Strips sit in Also on the plate
 // (platextras), with the "Also on the plate" sheet line and a label check, which the baseline build does not know;
 // plate_items_p1_gate, plate_items_p4_data_gate and label_unchecked_gate own them, so the box is set aside here.
 await b.b.page.evaluate(()=>{window.doorPlateItemsLine=()=>'';const pf=window.doorPlateFacts;window.doorPlateFacts=(...a)=>{if(a[0]&&a[1]){const sl=a[0][a[1]+'_slots'];if(sl&&sl.platextras){a[0]={...a[0]};const c={...sl};delete c.platextras;a[0][a[1]+'_slots']=c;}}return pf(...a);};});
  // 2026-11-29 (A3b): an answered vegan or halal plate drops the copied floor allergens a regular dish owns (Wk1 MON lunch
  // vegan plate loses EGGS); tests/browser/a3b_answered_plate_floor.mjs owns it, switched off here.
  // 2026-11-29 (A3b review fold P1-3): the halal plate reads its own side versions and extras; on today's menu only the
  // order of Wk4 SUN lunch's halal CONTAINS moves (the tzatziki Dairy now comes from its dish). a3b_answered_plate_floor
  // 13/13b own it; the old reading is put back here, with A3b itself.
  await b.b.page.evaluate(()=>{window.doorPlateAnswered=()=>false;const g=window.getVegAltSlotAllergenStr;window.getVegAltSlotAllergenStr=(s,i)=>g(s,i);});
  // 2026-12-07 (Joan: every diabetic in green): every Diabetic or Low Carb resident on the regular plate is a green notes
  // row at every meal, and the Diabetics total counts Low Carb. tests/diabetic_green_gate.mjs and browser diabetic_green own
  // it; the rows only the diabetic mark adds are taken out and the old total put back here.
  await b.b.page.evaluate(()=>{const cp=window.computePlatingData;window.computePlatingData=(...a)=>{const pd=cp(...a);if(pd&&Array.isArray(pd.regularNotes)){pd.regularNotes=pd.regularNotes.filter(r=>!r.diabetic||r.conflictNote||r.serviceNote||r.labelNote||r.labelRed).map(r=>{const x={...r};delete x.diabetic;return x;});pd.diabCount=REGISTRY_LIST.filter(r=>(r.tags||[]).includes('Diabetic')).length;}return pd;};});
  // 2026-12-15 (B30c, HOUSE finished-product assessment H2): the anaphylactic banner names only the rooms held from the
  // meal, with whose roommate and what they get; tests/browser/anaph_banner_b30c.mjs owns it, so the old wording is put
  // back here (the helper's fallback) and the identity checks still read every other byte.
  await b.b.page.evaluate(()=>{window.doorAnaphBannerWords=()=>null;});
  // 2026-12-16 (D30b with Decisions 66): the plating sheet keeps a plate's confirmed allergens on CONTAINS and boxes what is
  // carried forward and the typed dishes nobody answered; tests/browser/d30b_check_before_serving.mjs owns it, so the old
  // lines are put back here and the identity checks still read every other byte.
  await b.b.page.evaluate(()=>{window.doorPlateCheckWords=()=>null;window.doorPlateCheckHtml=()=>'';window.doorSectionContainsShown=(s,pd,a)=>a;});
  // 2026-12-16 (B30f, Treatment C): the third column reads as plating instructions under a "Plating instructions" heading,
  // each section is its own table with a repeating header, and the Regular Meal notes carry their plate's CONTAINS and box;
  // tests/browser/b30f_plating_instructions.mjs owns it, so the old cells are put back here and the identity checks still
  // read every other byte.
  await b.b.page.evaluate(()=>{window.doorPlatingSectionOpen=undefined;window.doorPlatingCellHTML=undefined;window.doorSectionPlatingCell=undefined;window.doorPlatingCellWords=undefined;});
  // 2026-12-17 (D30c slice B): an anaphylactic resident on a plate with a typed dish nobody answered gets the UNRESOLVED
  // row; tests/browser/d30c_anaph_unverified_b.mjs owns it, so it is switched off here and the identity checks still read
  // every other byte.
  await b.b.page.evaluate(()=>{window.doorAnaphUnverifiedRows=undefined;});
  const withSwap=await snapshot(b.b);
  await b.b.page.evaluate(()=>{window.doorYoghurtSwapFor=()=>false;});
  const guard=await snapshot(b.b);
  const moved=withSwap.slots.filter((s,i)=>!isDeepStrictEqual(s,guard.slots[i]));
  check(mode+': the yoghurt note changes breakfast sheets only, and only by naming the vegan yoghurt',moved.length>0&&moved.every(s=>s.p==='breakfast'&&/vegan yoghurt/.test(JSON.stringify(s)))
    &&isDeepStrictEqual(withSwap.menu,guard.menu)&&isDeepStrictEqual(withSwap.routing,guard.routing)&&isDeepStrictEqual(withSwap.registry,guard.registry));
  check(mode+': guard alone preserves all 84 sheet HTML/worksheet objects, notes, memberships, roles and routing',isDeepStrictEqual(before,guard));
  await b.b.page.evaluate(additions=>{_doorSharedLibrary.recipes.push(...additions);_doorApplySharedRecipes();},fixture.additions);
  const after=await snapshot(b.b);
  check(mode+': all nine additions preserve current sheets, menu, registry and routing',isDeepStrictEqual(before,after));
  const identity=await b.b.page.evaluate(()=>{
   const plain=getVegAltAllergenStr('Green Beans'),full=getVegAltAllergenStr('Plain Cauliflower and Green Beans');
   const linked=getVegAltSlotAllergenStr({veganalt:{recipeId:'plain-cauliflower-and-green-beans',recipeName:'Plain Cauliflower and Green Beans',flags:{}}});
   const peas=getVegAltAllergenStr('Peas, Carrots and Onions (Plain)');
   return {plain,full,linked,peas};
  });
  check(mode+': unlinked Green Beans never borrows cauliflower, while exact and linked selections retain both facts',!identity.plain.includes('BRASSICAS')&&identity.full.includes('BRASSICAS')&&identity.full.includes('BEANS')&&identity.linked.includes('BRASSICAS')&&identity.linked.includes('BEANS')&&identity.peas.includes('BEANS'));
  if(mode==='live') {
   await a.b.publish();await b.b.publish();
   const left=a.b.remote.files,right=b.b.remote.files;
   check('actual coherent publication preserves legacy counts/components and F4 rotations/dated counts',isDeepStrictEqual(left['routing_by_meal.json'].routing,right['routing_by_meal.json'].routing)&&isDeepStrictEqual(left['routing_by_meal.json'].flow.rotation,right['routing_by_meal.json'].flow.rotation)&&isDeepStrictEqual(left['routing_by_meal.json'].flow.dated,right['routing_by_meal.json'].flow.dated));
   check('publication preserves all resident and anaphylactic records',isDeepStrictEqual(left['door_state.json'].residents,right['door_state.json'].residents)&&isDeepStrictEqual(left['door_state.json'].anaphRooms,right['door_state.json'].anaphRooms));
   const replay=await b.h.boot(structuredClone(right),{storage});
   await replay.page.evaluate(fixture=>{_doorRecipeBase=fixture.base;_doorSharedLibrary={...fixture.library,recipes:fixture.library.recipes.concat(fixture.additions)};_doorApplySharedRecipes();},fixture);
   const replayCounts=await replay.page.evaluate(()=>buildRoutingByMealJSON().routing);
   check('another-device replay retains the same routing with all nine recipes available',isDeepStrictEqual(replayCounts,right['routing_by_meal.json'].routing)&&!replay.errors.length);
  }
  check(mode+': no uncaught browser errors',!a.b.errors.length&&!b.b.errors.length);
 }
 if(process.env.LIBRARY_BOUNDARY_RECEIPT)fs.writeFileSync(process.env.LIBRARY_BOUNDARY_RECEIPT,JSON.stringify({asOf:new Date().toISOString(),baseline:'08f1dd59b7e2f7112afa79fbe9fabbf4afccfdc0',sourceSha256:createHash('sha256').update(fs.readFileSync('index.html')).digest('hex'),checks,
  currentServices:84,modes:['live','cached','fallback'],guardAloneUnchanged:true,guardAndAdditionsUnchanged:true,legacyAndF4CountsUnchanged:true,
  worksheetMode:process.env.LIBRARY_BOUNDARY_LIB_DIR?'Real pinned XLSX library':'Actual builder, coordinate utility adapter',codex:fixture.provenance},null,2)+'\n');
 console.log(checks+' Library recipe-boundary browser checks passed');
}finally{for(const h of harnesses)await h.close();fs.rmSync(old);fs.rmdirSync(tmp);}
