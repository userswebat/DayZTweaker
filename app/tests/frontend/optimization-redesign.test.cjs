const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const source=read('app.js'),css=read('app.css'),html=read('index.html');
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j);};

test('optimization header and panel contain only the requested controls',()=>{
  const page=html.slice(html.indexOf('<section class="page" id="optim">'),html.indexOf('<section class="page" id="binds">'));
  for(const id of ['optTitle','optCategoryHead','optCategoryTitle','optRestorableCount','optChanges','optChangesTitle','optSelInfo','optRestoreInfo','optRestorePoints','optPanelToggle'])assert.doesNotMatch(page,new RegExp('id="'+id+'"'));
  for(const id of ['optListHead','optPresetHost','optSearchBox','suiteOptSearch','optSearchClear'])assert.doesNotMatch(page,new RegExp('id="'+id+'"'));
  for(const id of ['optPresetSegments','optSummary','optCancel','btnApplyTweaks'])assert.ok(page.includes('id="'+id+'"'),id);
  assert.ok(page.indexOf('id="optPresetSegments"')<page.indexOf('id="optSummary"'));
  assert.match(page,/<section class="opt-presets-panel"[^>]*>[\s\S]*?id="optPresetSegments"[\s\S]*?<\/section>\s*<div class="opt-tweaks" id="winTweaks"/);
  assert.match(source,/const OPT_PRESETS=\['standard','optimal','max'\]/);
  assert.doesNotMatch(page,/aria-describedby="optSelInfo"/);
});

test('active optimization category has a 3px bar and no perimeter border',()=>{
  assert.match(css,/#optSide \.navigation-item\[aria-current="page"\][^{]*\{[^}]*border:0[^}]*background:var\(--surface-3\)/);
  assert.match(css,/#optSide \.navigation-item\[aria-current="page"\]::before\{[^}]*width:3px[^}]*background:var\(--accent\)/);
});

test('row renders a name and accessible compact help without icon, details or status badges',()=>{
  const row=part('function optRow(', 'let _tweakSource=');
  assert.doesNotMatch(row,/opt-tweak-icon|opt-more|opt-row-status|opt-desc|PartiallyApplied/);
  assert.match(row,/opt-tweak-name/);assert.match(row,/opt-info/);assert.doesNotMatch(row,/opt-why|t\('opt.noRestore'\)/);
  assert.match(source,/function optHelpButton\(/);
});

test('operation result states never reuse the info help-button class',()=>{
  assert.match(source,/row.className='opt-apply-step opt-step-'\+state/);
  assert.match(css,/\.opt-apply-step>div\{flex:1;min-width:0\}/);
});

test('switch uses off, draft and applied colors, with a rounded sliding thumb',()=>{
  assert.match(css,/\.opt-tweak-row \.sw\{[^}]*width:36px[^}]*height:20px[^}]*border-radius:4px/);
  const thumb=css.match(/\.opt-tweak-row \.sw::after\{([^}]+)\}/)?.[1];
  assert.ok(thumb);
  assert.match(thumb,/width:14px;height:14px;top:2px;left:2px;border-radius:3px;background:var\(--surface-solid\)/);
  assert.doesNotMatch(thumb,/rotate\(-45deg\)|border-left|border-bottom|opacity/);
  assert.match(css,/\.opt-tweak-row \.sw\.on::after\{transform:translateX\(16px\);background:var\(--surface-solid\)\}/);
  assert.match(css,/\.opt-tweak-row \.sw\[aria-busy="true"\]::before\{left:5px/);
  assert.match(css,/\.opt-tweak-row \.sw\.on\[aria-busy="true"\]::before\{left:21px\}/);
  for(const [state,color] of [['off','crit'],['draft','warn'],['applied','accent']]){
    const selector='\\.opt-tweak-row \\.sw\\[data-state="'+state+'"\\]';
    assert.match(css,new RegExp(selector+','+selector+':hover\\{background:var\\(--'+color+'\\);border-color:var\\(--'+color+'\\)\\}'));
  }
  const c=vm.createContext({_optBusy:false,_optRunning:new Set(),_optErrors:new Map(),t:k=>k,optPending:(want,state,restore)=>state!=='Unsupported'&&(want?state!=='Applied':restore&&state==='Applied'),setSwitchLabel(){},optUpdateWarning(){}});
  vm.runInContext(part('function setOptRowState(', 'const OPTCATS='),c);
  for(const [actual,want,expected] of [['NotApplied',false,'off'],['NotApplied',true,'draft'],['Applied',false,'draft'],['Applied',true,'applied'],['PartiallyApplied',false,'off']]){
    const row={dataset:{},classList:{toggle(){}}};const sw={dataset:{id:'a',canRestore:'true'},closest:()=>row,classList:{contains:()=>false},setAttribute(){}};
    c.setOptRowState(sw,want,actual);assert.equal(sw.dataset.state,expected);
  }
});

test('apply action keeps a plain label and disables an empty or busy draft',()=>{
  const button={},cancel={};let list=[];
  const c=vm.createContext({document:{getElementById:id=>id==='winTweaks'?{querySelectorAll:()=>[]}:id==='btnApplyTweaks'?button:cancel,querySelectorAll:()=>[]},OptimizationDashboard:{pending:()=>list},_tweakSource:[],_optBusy:false,_optDataReady:true,t:k=>k,renderOptOverview(){},optSyncPresets(){}});
  vm.runInContext(part('function renderOptPending(', '// ---- updateOptSelInfo block ----'),c);
  vm.runInContext(part('function updateOptSelInfo(', '// ---- /updateOptSelInfo block ----'),c);
  c.updateOptSelInfo();assert.equal(button.disabled,true);assert.equal(button.textContent,'common.apply');
  list=[{}];c.updateOptSelInfo();assert.equal(button.disabled,false);assert.equal(cancel.disabled,false);assert.equal(button.textContent,'common.apply');
  c._optBusy=true;c.updateOptSelInfo();assert.equal(button.disabled,true);assert.equal(cancel.disabled,true);
});

function dialogFixture(call,options={}){
  const nodes=new Map(),calls=[],busy=[],errors=new Map(),animations=[];let back;
  class Element{
    constructor(){this.dataset={};this.children=[];this.style={};this.listeners={};this.classList={add(){}};this.hidden=false;}
    set innerHTML(value){this.html=value;}
    get innerHTML(){return this.html;}
    setAttribute(key,value){this[key]=value;}
    append(...items){this.children.push(...items);}
    appendChild(item){this.children.push(item);return item;}
    prepend(item){this.children.unshift(item);}
    querySelector(selector){if(!nodes.has(selector)){const element=new Element();element.hidden=selector==='.opt-apply-reboot';nodes.set(selector,element);}return nodes.get(selector);}
    addEventListener(type,fn){this.listeners[type]=fn;}
    remove(){this.removed=true;}
    scrollIntoView(){}
    focus(){this.focused=true;}
    getBoundingClientRect(){return {left:10};}
    animate(frames,config){animations.push({frames,config});}
  }
  const body=new Element();body.appendChild=item=>{back=item;};
  const context=vm.createContext({document:{createElement:()=>new Element(),body,querySelectorAll:()=>options.switches||[]},
    t:k=>k,escAttr:s=>String(s).replace(/</g,'&lt;'),_dlgSeq:0,AJ_IC:{ok:'ok',info:'info',fail:'fail'},I18N:{logText:x=>x},_optErrors:errors,
    call:async(...args)=>{calls.push(args);return call(...args);},optSetBusy:value=>busy.push(value),optMarkRunning(){},optReportResult(){},
    loadWinTweaks:async()=>{},enhanceModal(){},requestAnimationFrame:fn=>fn(),toast(){},
    matchMedia:()=>({matches:!!options.reduced}),getComputedStyle:()=>({getPropertyValue:key=>key==='--dur-nav-open'?'280ms':'ease-out'})});
  vm.runInContext(part('function runOptApplyDialog(', '// Кнопка «Откатить все твики»'),context);
  return {context,nodes,calls,busy,errors,animations,get back(){return back;},open:jobs=>context.runOptApplyDialog(jobs)};
}
const jobs=[{id:'a',name:'<Safe>',apply:true},{id:'b',name:'Second',apply:false}];
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('single alertdialog starts with a scrollable review and Escape cancels without bridge calls',async()=>{
  const f=dialogFixture(()=>assert.fail('review cannot call the bridge')),promise=f.open(jobs);
  assert.match(f.back.innerHTML,/role="alertdialog" aria-modal="true" aria-labelledby="optApply1Title" aria-describedby="optApply1Desc"/);
  assert.equal(f.nodes.get('.opt-review-list').children.length,2);assert.equal(f.calls.length,0);
  let prevented=false;f.back.listeners.keydown({key:'Escape',preventDefault(){prevented=true;},stopImmediatePropagation(){}});
  assert.equal(await promise,null);assert.equal(prevented,true);assert.equal(f.back.removed,true);
  assert.match(css,/\.opt-review-list\{[^}]*max-height:45vh[^}]*overflow-y:auto/);
});

test('the same dialog shows running and done, cancels only future jobs and uses changed > 0 for reboot',async()=>{
  let finish;
  const classes=new Set();const unfinished={dataset:{id:'b'},classList:{contains:()=>false,toggle:(name,on)=>{if(on)classes.add(name);else classes.delete(name);}}};
  const f=dialogFixture(async method=>{if(method==='ensureRestorePoint')return {created:true};return new Promise(resolve=>finish=resolve);},{switches:[unfinished]});
  const promise=f.open(jobs),back=f.back,run=f.nodes.get('[data-act="apply"]').onclick();await tick();
  assert.equal(f.nodes.get('.modal').dataset.stage,'running');assert.equal(f.nodes.get('.modal')['aria-busy'],'true');assert.match(f.nodes.get('.opt-apply-content').innerHTML,/spinner/);
  f.nodes.get('[data-act="cancel"]').onclick();assert.equal(f.nodes.get('[data-act="cancel"]').disabled,true);assert.equal(f.back.removed,undefined);
  finish({success:true});await run;
  assert.deepEqual(f.calls.map(c=>c[0]),['ensureRestorePoint','applyOptimization']);assert.equal(f.back,back);
  assert.equal(f.nodes.get('.modal').dataset.stage,'done');assert.equal(f.nodes.get('.modal')['aria-busy'],'false');assert.equal(f.nodes.get('.opt-apply-reboot').hidden,false);
  assert.equal(f.nodes.get('[data-act="apply"]').textContent,'reboot.now');assert.equal(f.nodes.get('[data-act="cancel"]').textContent,'common.close');
  assert.deepEqual(f.busy,[true,false]);assert.equal(f.animations.length,1);assert.equal(classes.has('on'),false,'unstarted revert intent is retained');
  f.nodes.get('[data-act="cancel"]').onclick();const result=await promise;assert.equal(result.applied,1);assert.equal(result.restored,0);
});

test('all failures offer Close without reboot; reduced motion omits the button movement',async()=>{
  const f=dialogFixture(async method=>{if(method==='ensureRestorePoint')throw new Error('restore point unavailable');return {success:false,message:'Failure <unsafe>'};},{reduced:true});
  const promise=f.open(jobs);await f.nodes.get('[data-act="apply"]').onclick();
  assert.equal(f.nodes.get('.modal').dataset.stage,'done');assert.equal(f.nodes.get('.opt-apply-reboot').hidden,true);
  assert.equal(f.nodes.get('[data-act="apply"]').hidden,true);assert.equal(f.animations.length,0);
  assert.equal(f.errors.size,2);assert.equal(f.calls.length,3,'restore point failure does not stop the selected operations');
  assert.ok(f.nodes.get('.opt-apply-steps').children.some(step=>step.innerHTML.includes('&lt;unsafe>')));
  f.nodes.get('[data-act="cancel"]').onclick();assert.equal((await promise).failures.length,2);
});

test('reboot calls the existing bridge method only on an explicit click and remains recoverable on error',async()=>{
  let rebootAttempts=0;
  const f=dialogFixture(async method=>{if(method==='rebootSystem'){if(!rebootAttempts++)throw new Error('reboot failed');}return {success:true};});
  const promise=f.open(jobs.slice(0,1));await f.nodes.get('[data-act="apply"]').onclick();
  assert.equal(f.calls.filter(c=>c[0]==='rebootSystem').length,0);
  await f.nodes.get('[data-act="apply"]').onclick();assert.equal(f.nodes.get('[data-act="apply"]').disabled,false);assert.equal(f.back.removed,undefined);
  await f.nodes.get('[data-act="apply"]').onclick();assert.equal((await promise).applied,1);assert.equal(f.calls.filter(c=>c[0]==='rebootSystem').length,2);
});

test('right panel presets retain selection; a manual change clears it',()=>{
  const buttons=['standard','optimal','max','extreme'].map(preset=>({dataset:{preset},setAttribute(k,v){this[k]=v;}}));
  const c=vm.createContext({document:{querySelectorAll:()=>buttons,querySelector:()=>null},_optPreset:null,_optBusy:false,_optDataReady:true});
  vm.runInContext(part('function optSetPreset(', 'function setSwitchLabel('),c);
  vm.runInContext(part('function optSyncPresets(', 'function initOptPresets('),c);
  c.optSetPreset('max');assert.deepEqual(buttons.map(b=>b['aria-pressed']),['false','false','true','false']);
  c.optOnManualChange();assert.ok(buttons.every(b=>b['aria-pressed']==='false'));
});
