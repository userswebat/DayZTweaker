const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
const flow=require(path.join(root,'quick-actions.js'));
test('memory starts in review without effects, always trims, blocks duplicate runs and finishes with result',async()=>{
 const calls=[],stages=[];let finish;
 const f=flow.create({action:'memory',call:(...args)=>{calls.push(args);return new Promise(r=>finish=r)},onChange:s=>stages.push(s.stage)});
 assert.equal(f.state.stage,'review');assert.equal(calls.length,0);assert.equal('trimProcesses' in f.state,false);assert.equal('setTrim' in f,false);
 const task=f.run();assert.equal(f.state.stage,'running');await f.run();assert.deepEqual(calls,[['freeMemory',true]]);
 finish({freedBytes:20,errors:[]});await task;assert.equal(f.state.result.freedBytes,20);assert.deepEqual(stages,['running','done']);
});
test('memory always passes true, including a legacy false trim option',async()=>{
 for(const options of [{},{trimProcesses:false}]){
  const calls=[];const f=flow.create({action:'memory',...options,call:async(...args)=>{calls.push(args);return {errors:[]}}});
  assert.deepEqual(calls,[]);await f.run();assert.deepEqual(calls,[['freeMemory',true]]);
 }
});
test('cleanup only deletes on a second confirmed click with selected preview categories and token',async()=>{
 const calls=[],preview={token:'token',items:[{id:'temp',fileCount:1,bytes:12},{id:'empty',fileCount:0,bytes:0}]};
 const f=flow.create({action:'clean',call:async(...a)=>{calls.push(a);return a[0]==='previewCleanup'?preview:{deletedBytes:12}}});
 assert.equal(calls.length,0);await f.run();assert.equal(f.state.stage,'review');assert.deepEqual(calls,[['previewCleanup']]);
 await f.run();assert.equal(calls.length,1);f.select('temp',true);assert.equal(calls.length,1);await f.run();
 assert.deepEqual(calls[1],['executeReviewedCleanup','token','["temp"]']);assert.equal(f.state.stage,'done');
});
test('preview failure permits retry without deletion; execution failures finish with an error',async()=>{
 const f=flow.create({action:'clean',call:async()=>{throw Error('denied')}});await f.run();assert.equal(f.state.stage,'review');assert.equal(f.state.error,'denied');
 const m=flow.create({action:'memory',call:async()=>{throw Error('administrator')}});await m.run();assert.equal(m.state.stage,'done');assert.equal(m.state.error,'administrator');
});
test('network diagnoses an active gateway without DNS changes; diagnostics only reads hardware',async()=>{
 const calls=[];const f=flow.create({action:'network',call:async(...a)=>{calls.push(a);return a[0]==='getNetworkAdapters'?[{id:'off',status:'Down',gateways:['g']},{id:'on',name:'Ethernet',status:'Up',gateways:['g']}]:{gatewayMs:1}}});
 await f.run();assert.deepEqual(calls,[['getNetworkAdapters'],['diagnoseNetwork','on']]);assert.equal(f.state.result.adapterName,'Ethernet');
 const d=flow.create({action:'diagnostics',call:async m=>{assert.equal(m,'getHardwareAnalysis');return {probes:{}}}});await d.run();assert.equal(d.state.stage,'done');
});
test('memory belongs to maintenance and selection loads resource data; stats only retains monitor and processes',()=>{
 const menu=require(path.join(root,'menu.config.js'));
 assert.ok(menu.menus.maintenance.some(x=>x.id==='memory'));assert.ok(!menu.menus.stats.some(x=>x.id==='memory'));
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.ok(html.indexOf('id="statsMemoryView"')>html.indexOf('id="maintenance"'));assert.ok(html.indexOf('id="statsMemoryView"')<html.indexOf('id="optim"'));
 assert.doesNotMatch(html,/suiteMemoryTrim|memory\.trim/);
 assert.match(fs.readFileSync(path.join(root,'suite-ui.js'),'utf8'),/id="suiteMemoryFree"/);
 const src=fs.readFileSync(path.join(root,'maintenance-ui.js'),'utf8');const nodes={};let loaded=0;
 const c=vm.createContext({OPT_SPECIAL:[],OPT_STARTUP_KEY:'startup',OPT_POWER_KEY:'power',OPT_CLEAN_KEY:'clean',document:{getElementById:id=>nodes[id]??={style:{},appendChild(el){el.parentElement=this;}}},buildMaintenanceSide(){},loadSuiteResources(){loaded++}});
 vm.runInContext(src.slice(0,src.indexOf('document.addEventListener(')),c);c.selectMaintenance('memory');assert.equal(loaded,1);assert.equal(nodes.statsMemoryView.style.display,'');
});
test('all four executable home actions open a dialog without navigation',()=>{
 const src=fs.readFileSync(path.join(root,'app.js'),'utf8');const buttons=['memory','clean','network','diagnostics'].map(homeAction=>({dataset:{homeAction}})),opened=[];
 const c=vm.createContext({document:{querySelectorAll:()=>buttons},runQuickActionDialog:k=>opened.push(k),showPage(){assert.fail('no navigation')},NavigationApp:{activate(){assert.fail('no navigation')}}});
 const start=src.indexOf("document.querySelectorAll('[data-home-action]')");
 vm.runInContext(src.slice(start,src.indexOf("document.addEventListener('visibilitychange'",start)),c);
 buttons.forEach(b=>b.onclick());assert.deepEqual(opened,['memory','clean','network','diagnostics']);
});

test('dialog titles stay exact in RU/EN at review, running and done, including cleanup confirmation',async()=>{
 const src=fs.readFileSync(path.join(root,'app.js'),'utf8'),code=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
 const titles={ru:{memory:'Освободить память',clean:'Очистка',network:'Проверить шлюз',diagnostics:'Диагностика'},en:{memory:'Free memory',clean:'Cleanup',network:'Check gateway',diagnostics:'Diagnostics'}};
 for(const lang of ['ru','en'])for(const action of Object.keys(titles[lang])){
  const node=()=>({dataset:{stage:'review'},classList:{toggle(){},add(){}},setAttribute(){},focus(){},querySelectorAll:()=>[]});
  const modal=node(),title=node(),desc=node(),content=node(),cancel=node(),run=node();
  const nodes={'.modal':modal,h3:title,p:desc,'.opt-apply-content':content,'[data-act="cancel"]':cancel,'[data-act="run"]':run};
  const back={querySelector:s=>nodes[s],addEventListener(){},remove(){},classList:{add(){}}};
  let finish,activeFlow;const calls=[];
  const c=vm.createContext({window:{},localStorage:{getItem:()=>null},document:{documentElement:{},createElement:()=>back,body:{appendChild(){}}},
   QuickActions:{create:options=>activeFlow=flow.create(options)},call:(...args)=>{calls.push(args);return new Promise(r=>finish=r)},
   esc:String,escAttr:String,bridge:null,suiteDemo:()=>'',enhanceModal(){},requestAnimationFrame(){},quickActionResult:()=>'',fmtBytes:String,suiteFileCount:String});
  vm.runInContext(code,c);c.I18N=c.window.I18N;c.t=k=>c.I18N.t(k);c.I18N.setLang(lang);
  vm.runInContext('let _quickDialog=null,_dlgSeq=0;'+src.slice(src.indexOf('function runQuickActionDialog('),src.indexOf('// Одно окно: обзор')),c);
  // A legacy caller passing false must not disable trimming through the dialog either.
  const dialog=c.runQuickActionDialog(action,{trimProcesses:false});
  const check=stage=>{assert.equal(modal.dataset.stage,stage);assert.equal(title.textContent,titles[lang][action]);assert.ok(desc.textContent);};
  check('review');assert.equal(desc.textContent,c.t('quick.reviewHint'));assert.deepEqual(calls,[]);
  assert.doesNotMatch(content.innerHTML,/data-quick-trim/);
  let task=run.onclick();check('running');
  if(action==='clean'){
   finish({token:'test',items:[{id:'temp',fileCount:1,bytes:1}]});await task;check('review');
   activeFlow.select('temp',true);check('review');task=run.onclick();check('running');finish({deletedBytes:1});
  }else if(action==='network'){
   finish([{id:'on',name:'Ethernet',status:'Up',gateways:['gateway']}]);await Promise.resolve();check('running');finish({gatewayMs:1});
  }else finish({});
  await task;check('done');if(action==='memory')assert.deepEqual(calls,[['freeMemory',true]]);
  cancel.onclick();await dialog;
 }
});

test('memory note explains mandatory process cleanup and brief lag in RU/EN',()=>{
 const c=vm.createContext({window:{},localStorage:{getItem:()=>null},document:{documentElement:{}}});
 vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),c);
 const notes={ru:'Очищает кэш Windows и освобождает часть оперативной памяти, занятой приложениями. Во время очистки возможен кратковременный лаг. Эффект временный: приложения постепенно заполняют память снова. Требуются права администратора.',en:'Clears the Windows cache and frees some of the RAM used by applications. Cleanup may cause a brief lag. The effect is temporary: applications gradually fill memory again. Administrator rights are required.'};
 for(const lang of ['ru','en']){c.window.I18N.setLang(lang);assert.equal(c.window.I18N.t('suite.memoryNote'),notes[lang]);}
});
test('new action labels and memory errors resolve in both languages without encoding loss',()=>{
 const src=fs.readFileSync(path.join(root,'app.js'),'utf8'),code=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
 const c=vm.createContext({window:{},localStorage:{getItem:()=>null},document:{documentElement:{}}});vm.runInContext(code,c);
 const I=c.window.I18N;c.t=k=>I.t(k);c.I18N=I;
 vm.runInContext(src.slice(src.indexOf('function memoryError('),src.indexOf('function quickActionResult(')),c);
 const keys=[...code.matchAll(/"((?:memory|quick)\.[\w]+)":/g)].map(m=>m[1]);
 for(const lang of ['ru','en']){I.setLang(lang);for(const k of keys){assert.notEqual(I.t(k),k);assert.doesNotMatch(I.t(k),/\?\?/);}}
 I.setLang('ru');assert.match(c.memoryError('Memory cleanup requires administrator rights.'),/администратора/);
 assert.match(c.memoryError('File cache: Privilege SeIncreaseQuotaPrivilege is unavailable (Win32 1300).'),/Файловый кэш: Привилегия SeIncreaseQuotaPrivilege недоступна \(Win32 1300\)/);
 I.setLang('en');assert.match(c.memoryError('Memory cleanup requires administrator rights.'),/administrator/);
});


test('diagnostics renders successful CPU objects and arrays without the removed dashboard',()=>{
 const src=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const c=vm.createContext({t:k=>k,esc:s=>String(s).replaceAll('<','&lt;'),I18N:{logText:s=>s}});
 vm.runInContext(src.slice(src.indexOf('function quickActionResult('),src.indexOf('function runQuickActionDialog(')),c);
 for(const value of [{Name:'CPU <real>'},[{Name:'CPU <real>'},null,{}]]){
  assert.match(c.quickActionResult('diagnostics',{probes:{cpu:{ok:true,value}}}),/CPU &lt;real>/);
 }
 for(const cpu of [undefined,{ok:false,value:{Name:'unread CPU'},error:'denied'},{ok:true,value:null}]){
  const result=c.quickActionResult('diagnostics',{probes:cpu?{cpu}:{}});
  assert.doesNotMatch(result,/unread CPU/);
  if(cpu?.ok===false)assert.match(result,/denied/);
 }
});


test('maintenance preserves startup, power, memory, cleanup and apps loaders and views',()=>{
 const source=fs.readFileSync(path.join(root,'maintenance-ui.js'),'utf8');
 const nodes={},calls=[];
 const c=vm.createContext({OPT_SPECIAL:[['__startup__'],['__power__'],['__clean__'],['__apps__']],OPT_STARTUP_KEY:'__startup__',OPT_POWER_KEY:'__power__',OPT_CLEAN_KEY:'__clean__',
  document:{addEventListener(){},getElementById:id=>nodes[id]??={style:{},appendChild(el){el.parentElement=this;}}},
  ...Object.fromEntries(['loadStartup','loadPower','loadSuiteResources','loadReviewedCleanup','loadInstalledApps'].map(name=>[name,()=>calls.push(name)]))});
 vm.runInContext(source,c);
 const cases=[['__startup__','optStartupView','loadStartup'],['__power__','optPowerView','loadPower'],['memory','statsMemoryView','loadSuiteResources'],['__clean__','optCleanView','loadReviewedCleanup'],['__apps__','optAppsView','loadInstalledApps']];
 for(const [key,id,loader] of cases){c.selectMaintenance(key);assert.equal(calls.at(-1),loader);for(const [,view] of cases)assert.equal(nodes[view].style.display,view===id?'':'none');}
 const count=calls.length;c.selectMaintenance('invalid');assert.equal(calls.length,count);
});
