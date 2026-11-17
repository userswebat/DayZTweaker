const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
const part=(a,b)=>{const i=source.indexOf(a);assert.ok(i>=0,a);const j=source.indexOf(b,i+a.length);assert.ok(j>i,b);return source.slice(i,j)};
const el=()=>({textContent:'',className:'',disabled:false,dataset:{},style:{}});

test('action bar: N=0 disables apply and cancel with the "no changes" reason; N>0 shows count',()=>{
  const c=vm.createContext({t:k=>k,escAttr:String});vm.runInContext(part('function updateActionBar(','// Блокировка кнопки'),c);
  const bar={status:el(),apply:el(),cancel:el()};
  c.updateActionBar(bar,{n:0,busy:false,ready:true,pendingKey:'p',applyKey:'a {n}',baseKey:'base'});
  assert.equal(bar.apply.disabled,true);assert.equal(bar.cancel.disabled,true);assert.equal(bar.status.textContent,'act.noChanges');
  c.updateActionBar(bar,{n:3,busy:false,ready:true,pendingKey:'p {n}',applyKey:'a {n}',baseKey:'base'});
  assert.equal(bar.apply.disabled,false);assert.equal(bar.apply.textContent,'a 3');assert.equal(bar.status.textContent,'p 3');assert.match(bar.status.className,/is-draft/);
  c.updateActionBar(bar,{n:3,busy:true,ready:true,pendingKey:'p {n}',applyKey:'a {n}',baseKey:'base'});
  assert.equal(bar.apply.disabled,true,'busy blocks a second run');assert.equal(bar.cancel.disabled,true);
});
test('discard resets switches to the real state without calling the bridge',()=>{
  const mk=(applied,on,disabled)=>{const cls=new Set(on?['on']:[]);if(disabled)cls.add('disabled');return {dataset:{applied,why:'1'},classList:{contains:x=>cls.has(x),toggle(x,v){(v??!cls.has(x))?cls.add(x):cls.delete(x)}}}};
  const sws=[mk('Applied',false),mk('NotApplied',true),mk('NotApplied',true,true)];let updated=0;
  const c=vm.createContext({document:{querySelectorAll:()=>sws},updateOptSelInfo:()=>updated++,call(){throw new Error('no bridge')}});
  vm.runInContext(part('function optDiscardDraft(',"document.getElementById('optCancel')"),c);
  c.optDiscardDraft();
  assert.equal(sws[0].classList.contains('on'),true);assert.equal(sws[1].classList.contains('on'),false);
  assert.equal(sws[2].classList.contains('on'),true,'disabled switches are untouched');assert.equal(updated,1);assert.equal(sws[0].dataset.why,undefined);
});
test('optimization displays the selected category and supports category changes',()=>{
  const a={dataset:{cat:'A'},style:{}},b={dataset:{cat:'B'},style:{}};
  const host={querySelectorAll:()=>[a,b]};
  const c=vm.createContext({document:{getElementById:()=>host},_optCat:'A'});
  vm.runInContext(part('function optApplyFilter(','function applyOptCatFilter('),c);
  c.optApplyFilter();assert.equal(a.style.display,'');assert.equal(b.style.display,'none');
  c._optCat='B';c.optApplyFilter();assert.equal(a.style.display,'none');assert.equal(b.style.display,'');
  c._optCat='Все';c.optApplyFilter();assert.equal(a.style.display,'');assert.equal(b.style.display,'');
});

test('graphics cancel returns changed sliders to saved values (UI only)',()=>{
  const calls=[];const GFX=[{value:5,_orig:1},{value:2,_orig:2}];
  const inputs=[{},{}];
  const c=vm.createContext({GFX,document:{getElementById:id=>id.startsWith('gr')?inputs[+id.slice(2)]:null},valToStep:(s,v)=>v,call(){throw new Error('bridge')}});
  vm.runInContext(part('function gfxSetValue(','// «Значения DayZ'),c);
  inputs[0].oninput=()=>{GFX[0].value=inputs[0].value;calls.push('in')};
  GFX.forEach((s,i)=>{if(s._orig!==undefined&&s.value!==s._orig)c.gfxSetValue(i,s._orig)});
  assert.equal(GFX[0].value,1);assert.deepEqual(calls,['in']);
});
test('binds discard restores original chips and clears the draft',()=>{
  const c=vm.createContext({BINDS:[{id:'A',chips:[{code:'kE'}]},{id:'B',chips:[{code:'kS'}]}],dirty:new Set(['A']),_bindsResult:{},cancelAssign(){},
    _bindOriginalChips:new Map([['A',[{code:'kW'}]],['B',[{code:'kS'}]]]),structuredClone});
  vm.runInContext(part('function bindsDiscard(','document.getElementById(\'bindSearch\')'.length?'function renderAssignmentHint(':''),c);
  c.bindsDiscard();
  assert.equal(c.BINDS[0].chips[0].code,'kW');assert.equal(c.dirty.size,0);
});
test('all new i18n keys used by wave 3 sections exist in RU and EN',()=>{
  const code=fs.readFileSync(path.join(root,'i18n.js'),'utf8');const ctx={window:{},localStorage:{getItem:()=>null},document:{documentElement:{}}};
  vm.runInNewContext(code,ctx);const I=ctx.window.I18N;
  const keys=new Set([...source.matchAll(/\bt\('([\w.]+)'\)/g)].map(m=>m[1]).filter(k=>/^(act|st|state|opt|gfx|binds|log|profile|demo|search|aj)\./.test(k)));
  for(const k of keys){I.setLang('ru');const ru=I.t(k);I.setLang('en');const en=I.t(k);assert.notEqual(ru,k,'RU '+k);assert.notEqual(en,k,'EN '+k);}
  I.setLang('ru');
});
