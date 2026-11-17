const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/app.js'),'utf8');
const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function sw(id,state,on,canRestore){const classes=new Set(on?['on']:[]);return {dataset:{id,applied:state,canRestore:String(canRestore)},
  classList:{contains:c=>classes.has(c),toggle(c,v){if(v??!classes.has(c))classes.add(c);else classes.delete(c)}},closest:()=>null};}
test('unowned current state is not pending restore, while only actually applied snapshot-owned settings are pending restore',()=>{
  const c=vm.createContext({});vm.runInContext(part('function optPending(', 'function updateOptSelInfo('),c);
  for(const state of ['Applied','PartiallyApplied','Unknown'])assert.equal(c.optPending(false,state,false),false,state);
  assert.equal(c.optPending(false,'Applied',true),true);assert.equal(c.optPending(false,'PartiallyApplied',true),false);
  assert.equal(c.optPending(true,'NotApplied',false),true);assert.equal(c.optPending(true,'Applied',false),false);
});
test('standard preset preserves existing applied settings without a snapshot and selects owned restores',()=>{
  const switches=[sw('AutoPagefile','Applied',true,false),sw('DisableHags','Applied',true,true),sw('NewDraft','NotApplied',true,false)];
  const c=vm.createContext({document:{querySelectorAll:()=>switches},updateOptSelInfo(){},toast(){},t:x=>x});
  vm.runInContext(part('function optPending(', 'function updateOptSelInfo('),c);
  vm.runInContext(part('function applyOptPreset(', '// Наборы в правой панели'),c);
  c.applyOptPreset('standard');assert.equal(switches[0].classList.contains('on'),true);
  assert.equal(switches[1].classList.contains('on'),false);assert.equal(switches[2].classList.contains('on'),false);
});

test('manual-only additions are never enabled by optimal, maximum or extreme presets',()=>{
  for(const preset of ['optimal','max','extreme']){
    const control=sw('DisablePaintAI','NotApplied',false,false);control.dataset.manualOnly='true';
    const c=vm.createContext({document:{querySelectorAll:()=>[control]},updateOptSelInfo(){},toast(){},t:x=>x});
    vm.runInContext(part('function applyOptPreset(', '// Наборы в правой панели'),c);
    c.applyOptPreset(preset);assert.equal(control.classList.contains('on'),false,preset);
  }
});
test('apply queue includes only snapshot-owned restores and explicit new applies',async()=>{
  const button={setAttribute(){}};let jobs;
  const switches=[sw('AutoPagefile','Applied',false,false),sw('AutoGcBuffer','Applied',false,false),sw('WindowsPowerPlan','Applied',false,false),
    sw('DisableHags','Applied',false,false),sw('Owned','Applied',false,true),sw('New','NotApplied',true,false)];
  const c=vm.createContext({document:{getElementById:id=>id==='btnApplyTweaks'?button:{querySelectorAll:()=>switches}},
    t:x=>x,toast(){},runOptApplyDialog:async j=>{jobs=j;return {applied:0}},updateOptSelInfo(){}});
  vm.runInContext(part('function optPending(', 'function updateOptSelInfo('),c);
  vm.runInContext(part("document.getElementById('btnApplyTweaks').onclick",'const AJ_IC='),c);
  await button.onclick();assert.deepEqual(Array.from(jobs,j=>[j.id,j.apply]),[['Owned',false],['New',true]]);
});
test('manual toggle keeps an applied unowned setting and explains why restore is unavailable',()=>{
  const control=sw('DisableHags','Applied',true,false);let notice,updates=0;
  const c=vm.createContext({document:{createElement:()=>({dataset:{},querySelector:()=>control,querySelectorAll:()=>[],set innerHTML(v){}})},
    t:k=>k,INFO_SVG:'',ST_IC:{attention:'','draft-revert':'',error:''},OPT_RISKY:new Set(['DisableNagle']),escAttr:String,I18N:{logText:x=>x},optShortDescription:String,optHelpButton(){},optUpdateWarning(){},_optErrors:new Map(),_optBusy:false,toast:x=>notice=x,updateOptSelInfo:()=>updates++});
  vm.runInContext(part('function optRow(', 'let _tweakSource='),c);
  c.optRow({id:'DisableHags',state:'Applied',implemented:true,canRestore:false,name:'HAGS',description:'Description',impact:'Impact'});
  assert.equal(control.dataset.canRestore,'false');control.onclick();
  assert.equal(control.classList.contains('on'),true);assert.equal(notice,undefined);assert.equal(updates,0);
});
test('manual toggle still restores an applied snapshot-owned setting',()=>{
  const control=sw('DisableHags','Applied',true,true);let updates=0;
  const c=vm.createContext({document:{createElement:()=>({dataset:{},querySelector:()=>control,querySelectorAll:()=>[],set innerHTML(v){}})},
    t:k=>k,INFO_SVG:'',ST_IC:{attention:'','draft-revert':'',error:''},OPT_RISKY:new Set(['DisableNagle']),escAttr:String,I18N:{logText:x=>x},optShortDescription:String,optHelpButton(){},optUpdateWarning(){},_optErrors:new Map(),_optBusy:false,toast(){throw new Error('unexpected warning')},updateOptSelInfo:()=>updates++});
  vm.runInContext(part('function optRow(', 'let _tweakSource='),c);
  c.optRow({id:'DisableHags',state:'Applied',implemented:true,canRestore:true,name:'HAGS',description:'Description',impact:'Impact'});
  control.onclick();assert.equal(control.classList.contains('on'),false);assert.equal(updates,1);
});
