const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
const source=fs.readFileSync(path.join(root,'suite-ui.js'),'utf8');
const reading=(processes=[{id:42,name:'DayZ',workingSetBytes:80,privateBytes:123,cpuPercent:0,canControl:true},
 {id:7,name:'Protected',workingSetBytes:20,privateBytes:45,cpuPercent:null,canControl:false}])=>({totalBytes:100,availableBytes:50,processes});

// Minimal DOM models the actual failure: replacing innerHTML destroys the scroller
// and its focused descendants. Native process commands are never executed.
function setup({demo=false}={}){
 const document={activeElement:null,addEventListener(){},querySelectorAll:()=>[]};
 const focusCalls=[];
 const focusable=owner=>({owner,disabled:false,focus(options){focusCalls.push({target:this,options});document.activeElement=this;}});
 const scroller=()=>{
  let top=0,left=0;
  return {get scrollTop(){return host.hidden?0:top;},set scrollTop(value){if(!host.hidden)top=value;},
   get scrollLeft(){return host.hidden?0:left;},set scrollLeft(value){if(!host.hidden)left=value;}};
 };
 const host={...focusable(null),html:'',wrap:null,buttons:[],renders:0,tabIndex:-1,hidden:false,
  getClientRects(){return this.hidden?[]:[{}];},
  setAttribute(){},contains(node){return node===this||node?.owner===this;},
  get innerHTML(){return this.html;},
  set innerHTML(html){
   if(this.contains(document.activeElement))document.activeElement=document.body;
   this.html=html;this.renders++;this.wrap=html.includes('suite-table-wrap')?scroller():null;
   this.buttons=Array.from(html.matchAll(/<button\b([^>]*)>/g),match=>{
    const button=Object.assign(focusable(this),{dataset:{},getAttribute(name){return this.attrs[name]??null;},attrs:{}});
    for(const attr of match[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)){
     button.attrs[attr[1]]=attr[2]??'';
     if(attr[1].startsWith('data-'))button.dataset[attr[1].slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=attr[2]??'';
    }
    return button;
   });
  },
  querySelectorAll(selector){
   const match=selector.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
   return match?this.buttons.filter(b=>b.getAttribute(match[1])!==null&&(match[2]===undefined||b.getAttribute(match[1])===match[2])):[];
  },
  querySelector(selector){return selector==='.suite-table-wrap'?this.wrap:this.querySelectorAll(selector)[0]||null;}
 };
 document.body=focusable(null);document.activeElement=document.body;
 const memory={innerHTML:'',setAttribute(){},querySelectorAll:()=>[]};
 document.getElementById=id=>({suiteMemoryContent:memory,suiteProcessList:host}[id]||null);
 const requests=[],calls=[];let confirmation;
 const context=vm.createContext({document,window:{},localStorage:{getItem:()=>null},bridge:demo?null:{},
  SuiteModel:require(path.join(root,'suite-model.js')),esc:String,escAttr:String,fmtBytes:x=>x+' B',
  toast(){},confirmModal:(...args)=>{confirmation=args;},
  call:(...args)=>{
   calls.push(args);
   if(args[0]==='getResourceInspection')return new Promise((resolve,reject)=>requests.push({resolve,reject}));
   return Promise.resolve();
  }});
 vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),context);
 context.I18N=context.window.I18N;context.t=k=>context.I18N.t(k);
 vm.runInContext(source,context);
 const set=data=>{context.data=data;vm.runInContext('suiteResource=data;',context);};
 const button=(action,pid=42)=>host.querySelector(`[data-proc-${action}="${pid}"]`);
 set(reading());context.renderSuiteResources();
 return {context,host,memory,document,requests,calls,focusCalls,set,button,get confirmation(){return confirmation;}};
}

for(const refresh of ['loadSuiteResources','refreshSuiteLanguage'])test(`hidden ${refresh} retains the scroller until visible busy/data renders`,async()=>{
 const s=setup(),initial=s.host.wrap,html=s.host.innerHTML,renders=s.host.renders;
 initial.scrollTop=900;initial.scrollLeft=344;
 s.host.hidden=true;
 assert.equal(initial.scrollTop,0,'hidden DOM reports zero vertical offset');
 assert.equal(initial.scrollLeft,0,'hidden DOM reports zero horizontal offset');
 s.host.hidden=false;
 assert.equal(initial.scrollTop,900,'showing the same DOM recovers its vertical offset');
 assert.equal(initial.scrollLeft,344,'showing the same DOM recovers its horizontal offset');
 s.host.hidden=true;
 const external={id:'suiteMemoryFree'};s.document.activeElement=external;
 const next=reading();next.availableBytes=25;next.processes[0].name='Updated mock process';
 if(refresh==='loadSuiteResources'){
  const pending=s.context.loadSuiteResources();
  assert.equal(s.host.renders,renders,'hidden busy render keeps the DOM');
  s.requests[0].resolve(next);await pending;
 }else{
  s.set(next);s.context.I18N.setLang('en');s.context.refreshSuiteLanguage();
 }
 assert.equal(s.host.wrap,initial,'hidden refresh must retain the original scroller');
 assert.equal(s.host.innerHTML,html,'hidden process markup is deferred');
 assert.equal(s.host.renders,renders);
 assert.match(s.memory.innerHTML,/Updated mock process/,'memory still updates while processes are hidden');
 assert.match(s.memory.innerHTML,/25 B/);
 assert.equal(s.document.activeElement,external);assert.equal(s.focusCalls.length,0);
 s.host.hidden=false;
 assert.equal(s.host.wrap.scrollTop,900);assert.equal(s.host.wrap.scrollLeft,344);
 const pending=s.context.loadSuiteResources();
 assert.equal(s.host.renders,renders+1,'visible busy render updates deferred data and language');
 assert.match(s.host.innerHTML,/Updated mock process/);
 assert.ok(s.host.innerHTML.includes('>'+s.context.t('suite.workingSet')+'</th>'));
 assert.equal(s.host.wrap.scrollTop,900);assert.equal(s.host.wrap.scrollLeft,344);
 const latest=reading();latest.processes[0].name='Latest mock process';
 s.requests.at(-1).resolve(latest);await pending;
 assert.equal(s.host.renders,renders+2,'visible result render uses the latest data');
 assert.match(s.host.innerHTML,/Latest mock process/);
 assert.equal(s.host.wrap.scrollTop,900);assert.equal(s.host.wrap.scrollLeft,344);
 assert.equal(s.document.activeElement,external);assert.equal(s.focusCalls.length,0);
 assert.ok(s.calls.every(args=>args[0]==='getResourceInspection'));
});

test('first entry during a hidden pending request shows loading without a duplicate request',async()=>{
 const s=setup();s.set(null);s.host.innerHTML='';s.host.hidden=true;
 const pending=s.context.loadSuiteResources();
 assert.equal(s.host.innerHTML,'','hidden initial loading is deferred');
 s.host.hidden=false;await s.context.loadSuiteResources();
 assert.match(s.host.innerHTML,/suite-skeleton/,'entering processes shows the pending request');
 assert.equal(s.requests.length,1,'entering must reuse the pending request');
 s.requests[0].resolve(reading());await pending;
 assert.match(s.host.innerHTML,/DayZ/);
 assert.equal(s.document.activeElement,s.document.body);
});

test('actual busy and data renders preserve both axes, including scrolling during await',async()=>{
 const s=setup(),initial=s.host.wrap;
 initial.scrollTop=480;initial.scrollLeft=64;
 const renders=s.host.renders,pending=s.context.loadSuiteResources();
 assert.equal(s.host.renders,renders+1,'busy render actually ran');
 assert.equal(s.host.wrap.scrollTop,480,'busy render preserves vertical position');
 assert.equal(s.host.wrap.scrollLeft,64,'busy render preserves horizontal position');
 s.host.wrap.scrollTop=760;s.host.wrap.scrollLeft=96;
 s.requests[0].resolve(reading());await pending;
 assert.equal(s.host.renders,renders+2,'data render actually ran');
 assert.equal(s.host.wrap.scrollTop,760,'snapshot must be taken at render, after await');
 assert.equal(s.host.wrap.scrollLeft,96);
 assert.deepEqual(s.calls,[['getResourceInspection']]);
});

test('refresh restores the same PID and action with preventScroll, even when rows reorder',async()=>{
 const s=setup();s.document.activeElement=s.button('low');s.host.wrap.scrollTop=360;
 const pending=s.context.loadSuiteResources();
 assert.equal(s.document.activeElement,s.button('low'),'busy render restores action');
 s.host.wrap.scrollTop=620;
 const next=reading();next.processes[0].workingSetBytes=1;
 s.requests[0].resolve(next);await pending;
 assert.equal(s.document.activeElement,s.button('low'),'data render uses PID, not row index');
 assert.equal(s.host.wrap.scrollTop,620);
 assert.equal(s.focusCalls.length,2);
 for(const call of s.focusCalls)assert.equal(call.options?.preventScroll,true);
});

test('data render restores the action focused during await rather than the old one',async()=>{
 const s=setup();s.document.activeElement=s.button('loc');
 const pending=s.context.loadSuiteResources();s.document.activeElement=s.button('end');
 s.requests[0].resolve(reading());await pending;
 assert.equal(s.document.activeElement,s.button('end'));
 assert.equal(s.focusCalls.at(-1).options.preventScroll,true);
});

for(const destination of ['dialog','outside'])test(`refresh does not steal ${destination} focus moved during await`,async()=>{
 const s=setup();s.document.activeElement=s.button('end');
 const pending=s.context.loadSuiteResources(),external={name:destination};
 s.document.activeElement=external;s.host.wrap.scrollTop=700;s.host.wrap.scrollLeft=80;
 const focusCount=s.focusCalls.length;s.requests[0].resolve(reading());await pending;
 assert.equal(s.document.activeElement,external);assert.equal(s.focusCalls.length,focusCount);
 assert.equal(s.host.wrap.scrollTop,700);assert.equal(s.host.wrap.scrollLeft,80);
 s.context.renderSuiteResources();assert.equal(s.document.activeElement,external);
});

for(const change of ['gone','protected'])test(`a ${change} focused process falls back to the focusable list`,async()=>{
 const s=setup();s.document.activeElement=s.button('loc');
 const pending=s.context.loadSuiteResources(),next=reading();
 if(change==='gone')next.processes.shift();else next.processes[0].canControl=false;
 s.requests[0].resolve(next);await pending;
 assert.equal(s.document.activeElement,s.host);assert.equal(s.host.tabIndex,-1);
 assert.equal(s.focusCalls.at(-1).options.preventScroll,true);
});

test('loading, error/retry, empty and demo lifecycle remains usable without native actions',async()=>{
 const s=setup({demo:true});s.set(null);
 let pending=s.context.loadSuiteResources();assert.match(s.host.innerHTML,/suite-skeleton/);
 s.requests[0].reject(new Error('Read failed'));await pending;
 assert.match(s.host.innerHTML,/Read failed/);
 const retry=s.host.querySelector('[data-suite-retry]');assert.equal(typeof retry.onclick,'function');
 s.document.activeElement=retry;pending=retry.onclick();
 assert.equal(s.document.activeElement,s.host,'removed retry falls back to list');
 s.requests[1].resolve(reading([]));await pending;assert.match(s.host.innerHTML,/class="empty"/);
 assert.match(s.host.innerHTML,/note demo/);
 s.set(reading());s.context.renderSuiteResources();assert.match(s.host.innerHTML,/note demo/);
 assert.equal(s.focusCalls.at(-1).options.preventScroll,true);
 assert.ok(s.calls.every(args=>args[0]==='getResourceInspection'));
});

test('existing row actions keep target PID, protection and end confirmation using stubs only',async()=>{
 const s=setup();
 for(const action of ['loc','low','end'])assert.equal(s.button(action,7),null);
 await s.button('loc').onclick();assert.deepEqual(s.calls.shift(),['openProcessLocation',42]);
 s.button('end').onclick();assert.equal(s.calls.length,0);assert.ok(s.confirmation);
 assert.equal(s.confirmation[4].danger,true);assert.match(s.confirmation[1],/DayZ/);
 const ending=s.confirmation[3]();await new Promise(setImmediate);
 assert.deepEqual(s.calls[0],['endProcess',42]);s.requests[0].resolve(reading());await ending;
 const lowering=s.button('low').onclick();await new Promise(setImmediate);
 assert.deepEqual(s.calls.at(-2),['setProcessPriority',42,'BelowNormal']);
 s.requests[1].resolve(reading());await lowering;
});
