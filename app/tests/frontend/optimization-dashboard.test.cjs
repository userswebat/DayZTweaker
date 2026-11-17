const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const model=require(path.join(root,'optimization-dashboard.js'));
const row=(state,more={})=>({id:'A',state,implemented:true,canRestore:false,...more});
test('overview has binary application state and excludes unsupported and unknown settings',()=>{
  const r=model.summarize([row('Applied',{canRestore:true}),row('Applied'),row('NotApplied'),row('PartiallyApplied',{canRestore:true}),row('Unsupported'),row('Unknown'),row('NotApplied',{implemented:false})],()=> 'cat');
  assert.equal(r.total,4);assert.equal(r.applied,2);assert.equal(r.available,2);assert.equal('partial' in r,false);assert.equal(r.percent,50);
  assert.equal(r.restorable,1);assert.equal(r.unsupported,1);assert.equal(r.unknown,1);assert.equal(r.unimplemented,1);
  assert.equal(r.categories.get('cat').applied,2);assert.equal(r.categories.get('cat').total,4);
});
test('missing or wholly unknown states never become an all-applied percentage',()=>{
  assert.equal(model.summarize(null,()=> 'cat').percent,null);
  assert.equal(model.summarize([row('Unknown'),row('Unsupported')],()=> 'cat').percent,null);
  assert.equal(model.summarize([row('NotApplied')],()=> 'cat').percent,0);
  assert.equal(model.summarize([row('Applied')],()=> 'cat').percent,100);
});
test('changing draft intent never changes actual application progress',()=>{
  const rows=[row('Applied'),row('NotApplied',{want:true})];const a=model.summarize(rows,()=> 'cat');
  rows[0].want=false;rows[1].want=false;const b=model.summarize(rows,()=> 'cat');assert.equal(a.percent,b.percent);assert.equal(a.applied,b.applied);
});

test('apply button waits for the unified dialog and blocks duplicate requests',async()=>{
  const source=fs.readFileSync(path.join(root,'app.js'),'utf8');let finish,opened=0,updates=0;
  const sw={dataset:{id:'Safe',applied:'NotApplied',canRestore:'false'},classList:{contains:c=>c==='on'},closest:()=>null};
  const button={};
  const c=vm.createContext({document:{getElementById:id=>id==='btnApplyTweaks'?button:{querySelectorAll:()=>[sw]}},t:k=>k,toast(){},
    runOptApplyDialog:async jobs=>{assert.equal(jobs.length,1);opened++;return new Promise(resolve=>finish=resolve)},updateOptSelInfo(){updates++;button.disabled=false;}});
  vm.runInContext(source.slice(source.indexOf('function optPending('),source.indexOf('function updateOptSelInfo(')),c);
  vm.runInContext(source.slice(source.indexOf("document.getElementById('btnApplyTweaks').onclick"),source.indexOf('const AJ_IC=')),c);
  const result=button.onclick();assert.equal(opened,1);assert.equal(button.disabled,true);await button.onclick();assert.equal(opened,1);
  finish(null);await result;assert.equal(button.disabled,false);assert.equal(updates,1);
});

test('pending lists only effective draft changes in tweak order',()=>{
  const tweaks=[row('NotApplied',{id:'a'}),row('Applied',{id:'b',canRestore:true}),row('Applied',{id:'c'}),row('Unsupported',{id:'d'}),row('NotApplied',{id:'e',implemented:false}),row('NotApplied',{id:'f'}),row('Applied',{id:'g',canRestore:true})];
  const drafts=new Map([['a',true],['b',false],['c',false],['d',true],['e',true],['f',false],['g',true],['missing',true]]);
  const r=model.pending(tweaks,drafts);
  assert.deepEqual(r.map(x=>[x.id,x.kind,x.want]),[['a','apply',true],['b','revert',false]]);
  assert.equal(r[0].tweak,tweaks[0]);
});
test('pending accepts a plain object, ignores non-boolean drafts and bad input',()=>{
  assert.equal(model.pending([row('NotApplied',{id:'a'})],{a:true}).length,1);
  assert.equal(model.pending([row('NotApplied',{id:'a'})],{a:'yes'}).length,0);
  assert.deepEqual(model.pending(null,null),[]);assert.deepEqual(model.pending([row('NotApplied')],undefined),[]);
  assert.equal(model.pending([row('PartiallyApplied',{id:'p',canRestore:true})],{p:false}).length,0);
  assert.equal(model.pending([row('PartiallyApplied',{id:'p',canRestore:true})],{p:true})[0].kind,'apply');
});
