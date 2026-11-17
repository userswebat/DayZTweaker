const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/app.js'),'utf8');
function section(start,end){const i=source.indexOf(start);assert.ok(i>=0);const j=source.indexOf(end,i);assert.ok(j>i);return source.slice(i,j)}

test('unsupported components never become pending in either switch position',()=>{
  const ctx=vm.createContext({});vm.runInContext(section('function optPending(', 'function updateOptSelInfo('),ctx);
  assert.equal(ctx.optPending(true,'Unsupported'),false);assert.equal(ctx.optPending(false,'Unsupported'),false);
  assert.equal(ctx.optPending(true,'PartiallyApplied'),true);assert.equal(ctx.optPending(false,'PartiallyApplied',true),false);
});

test('unsupported row is disabled and explains its diagnostic without exposing HTML',()=>{
  const sw={dataset:{}};let html='';const row={dataset:{},querySelectorAll:()=>[],querySelector:sel=>sel==='.sw'?sw:{dataset:{},setAttribute(){},classList:{toggle(){}}},set innerHTML(v){html=v}};
  const ctx=vm.createContext({document:{createElement:()=>row},t:k=>k,INFO_SVG:'',ST_IC:{attention:'','draft-revert':'',error:''},OPT_RISKY:new Set(['DisableNagle']),escAttr:s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'),I18N:{logText:s=>s},optShortDescription:String,optHelpButton(){},optUpdateWarning(){},_optErrors:new Map(),_optBusy:false});
  vm.runInContext(section('function optRow(', 'let _tweakSource='),ctx);
  ctx.optRow({id:'DefenderExclusion',state:'Unsupported',implemented:true,name:'Defender',description:'Description',impact:'Impact',diagnostic:'Stopped <test>'});
  assert.match(html,/disabled/);assert.match(sw.dataset.warning,/opt.unavailable/);assert.match(sw.dataset.warning,/Stopped <test>/);assert.equal(sw.onclick,undefined);
});

test('apply button excludes disabled and unsupported switches before creating restore point',async()=>{
  const button={};let jobs;
  const switches=[{dataset:{id:'DefenderExclusion',applied:'Unsupported'},classList:{contains:c=>c==='disabled'},closest:()=>null},
    {dataset:{id:'Ready',applied:'NotApplied'},classList:{contains:c=>c==='on'},closest:()=>null}];
  const ctx=vm.createContext({document:{getElementById:id=>id==='btnApplyTweaks'?button:{querySelectorAll:()=>switches}},
    t:k=>k,toast(){},runOptApplyDialog:async j=>{jobs=j;return {applied:0}},updateOptSelInfo(){}});
  button.setAttribute=()=>{};
  vm.runInContext(section('function optPending(', 'function updateOptSelInfo('),ctx);
  vm.runInContext(section("document.getElementById('btnApplyTweaks').onclick",'const AJ_IC='),ctx);
  await button.onclick();assert.deepEqual(Array.from(jobs,j=>j.id),['Ready']);
});
