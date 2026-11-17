const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
// navigation-app.js in a sandbox with stand-ins for the globals owned by app.js / suite-ui.js.
function load(extra=''){
 const store={};
 const context=vm.createContext({MenuConfig:require(path.join(base,'menu.config.js')),NavigationMenu:require(path.join(base,'navigation-menu.js')),
  document:{addEventListener(){},querySelectorAll:()=>[],getElementById:()=>null},t:key=>key,requestAnimationFrame:fn=>{fn();return 1;},
  setTimeout,clearTimeout,localStorage:{getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem(k,v){store[k]=String(v);},removeItem(k){delete store[k];}},store});
 vm.runInContext(fs.readFileSync(path.join(base,'navigation-app.js'),'utf8')+'\nthis.app=NavigationApp;\n'+extra,context);
 return {app:context.app,context,store};
}
const choose=(app,choice,state={})=>{const log=[];app.state=()=>({page:'optim'});app.confirmLeave=async()=>{log.push('dialog');return choice;};
 let count=state.count??2;app.unsaved=()=>({count,label:'nav.optim',apply:async()=>{log.push('apply');if(state.applyThrows)throw new Error('x');if(!state.applyKeeps)count=0;},discard:async()=>{log.push('discard');count=0;}});return log;};
const route=(page,kind='page')=>({kind,page});

test('leaving a page with unsaved changes asks first; Stay blocks navigation',async()=>{
 const {app}=load();const log=choose(app,'stay');
 assert.equal(await app.guard(route('log')),false);assert.deepEqual(log,['dialog']);
});
test('Discard resets the draft and then navigates',async()=>{
 const {app}=load();const log=choose(app,'discard');
 assert.equal(await app.guard(route('log')),true);assert.deepEqual(log,['dialog','discard']);
});
test('Apply navigates only after the changes were really applied',async()=>{
 let {app}=load();let log=choose(app,'apply');
 assert.equal(await app.guard(route('log')),true);assert.deepEqual(log,['dialog','apply']);
 ({app}=load());log=choose(app,'apply',{applyKeeps:true});assert.equal(await app.guard(route('log')),false,'confirmation cancelled / partial failure keeps the user on the page');
 ({app}=load());log=choose(app,'apply',{applyThrows:true});assert.equal(await app.guard(route('log')),false);
});
test('no dialog without changes, within the same page, or for the language switch',async()=>{
 let {app}=load();let log=choose(app,'stay',{count:0});assert.equal(await app.guard(route('log')),true);assert.deepEqual(log,[]);
 ({app}=load());log=choose(app,'stay');assert.equal(await app.guard(route('optim','opt')),true);assert.equal(await app.guard({kind:'language'}),true);assert.deepEqual(log,[]);
});
test('unsaved sources: optimization switches, graphics values and bind edits',()=>{
 const {app,context}=load(`
  var optionSwitches=[],optPending=(want,state,canRestore)=>state!=='Unsupported'&&(want?state!=='Applied':canRestore&&state!=='NotApplied');
  var GFX=[{_orig:1,value:2},{_orig:1,value:1},{_orig:undefined,value:5}];
  let dirty=new Set(['a','b']);`);
 const sw=(on,applied,canRestore='true',disabled=false)=>({classList:{contains:c=>c==='on'?on:c==='disabled'?disabled:false,toggle(){}},dataset:{applied,canRestore}});
 context.document.querySelectorAll=selector=>selector==='#winTweaks .sw[data-id]'?[sw(true,'NotApplied'),sw(false,'Applied'),sw(true,'Applied'),sw(false,'Applied','false'),sw(true,'NotApplied','true',true),sw(true,'Unsupported')]:[];
 assert.equal(app.unsaved('optim').count,2,'on+not applied and off+restorable are changes; applied, unowned and disabled rows are not');
 assert.equal(app.unsaved('graphics').count,1);assert.equal(app.unsaved('binds').count,2);assert.equal(app.unsaved('log').count,0);
});
test('scroll positions are remembered per page and section',()=>{
 const {app,context}=load("var _optSection='A',_statsSection='monitor',_maintenanceSection='x',suiteNetworkSection='',suiteSettingsSection='';");
 const area={scrollTop:120},page={scrollTop:30,querySelectorAll:()=>[area]};
 context.document.getElementById=id=>id==='optim'?page:null;
 app.saveScroll('optim');area.scrollTop=0;page.scrollTop=0;app.restoreScroll('optim');assert.equal(area.scrollTop,120);assert.equal(page.scrollTop,30);
 area.scrollTop=0;vm.runInContext("_optSection='B'",context);app.restoreScroll('optim');assert.equal(area.scrollTop,0,'another section starts at the top');
 vm.runInContext("_optSection='A'",context);app.restoreScroll('optim');assert.equal(area.scrollTop,120);
});

function statsNavigation(){
 const {app,context}=load("var _statsSection='monitor',NavigationViews={primary:{update(){}},utility:{update(){}}};");let current='stats';
 const page={scrollTop:0,querySelectorAll:()=>[]};
 context.document.activeElement={};context.document.getElementById=id=>id==='stats'?page:null;app.sidebar={contains:()=>false};
 context.selectStatsSection=key=>{if(context._statsSection!==key)page.scrollTop=0;context._statsSection=key;};
 context.showPage=id=>{current=id;};context.toast=message=>assert.fail(message);
 app.state=()=>({page:current,stats:context._statsSection});app.guard=async()=>true;
 context.syncLangButton=()=>{};app.render=()=>{};app.applyNav=()=>{};
 app.closeDrawer=()=>{};app.collapseAfterNavigation=()=>{};
 const choose=id=>app.activate(context.MenuConfig.menus.primary.find(item=>item.id===id)||{route:{kind:'page',page:id}});
 return {app,context,page,choose};
}
test('In game and Sessions always open their own section; Monitoring remembers its subsection',async()=>{
 const {app,context,choose}=statsNavigation();
 context._statsSection='processes';app.sync();
 for(const [id,expected] of [['inGame','frametime'],['sessions','sessions'],['inGame','frametime'],['monitor','processes'],['sessions','sessions'],['monitor','processes']]){
  await choose(id);assert.equal(context._statsSection,expected,id);
 }
 // Explicit links (home actions and recommendations) select the requested section, not the remembered one.
 await app.activate({route:{kind:'page',page:'stats',section:'monitor'}});assert.equal(context._statsSection,'monitor');
});
test('scroll is saved independently when switching stats menu items and returning from Home',async()=>{
 const {context,page,choose}=statsNavigation();
 page.scrollTop=31;await choose('inGame');assert.equal(page.scrollTop,0);
 page.scrollTop=61;await choose('sessions');assert.equal(page.scrollTop,0);
 page.scrollTop=91;await choose('monitor');assert.equal(page.scrollTop,31);
 await choose('inGame');assert.equal(page.scrollTop,61);
 await choose('sessions');assert.equal(page.scrollTop,91);
 page.scrollTop=0;await choose('home');await choose('sessions');assert.equal(page.scrollTop,0,'returning to a saved zero must not restore an older position');
 assert.equal(context._statsSection,'sessions');
});
test('stats submenu contains only monitoring sections and clears in game destinations',()=>{
 const {app,context}=load("var _statsSection='monitor',NavigationViews={};");
 context.document.getElementById=()=>({});context.suiteIsMonitor=()=>!['frametime','sessions'].includes(context._statsSection);
 context.NavigationMenu=class{constructor(host,options){this.options=options;}update(items,active){this.items=items;this.active=active;}};
 for(const section of ['monitor','processes','frametime','sessions']){
  context._statsSection=section;app.render('stats');const view=context.NavigationViews.stats;
  assert.deepEqual(Array.from(view.items,item=>item.id),['frametime','sessions'].includes(section)?[]:['monitor','processes']);
  assert.equal(view.options.label,'nav.monitor');assert.equal(view.active,section);
 }
});
const sidebarFixture=(extra={})=>{
 const {app,store,context}=load();
 const el=()=>({dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},contains:()=>false});
 Object.assign(app,{app:el(),sidebar:el(),toggle:el(),backdrop:{hidden:true},tiny:{matches:false},expanded:false,hover:false,suppress:false,...extra});
 return {app,store,context};
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('sidebar has no pin button, saved mode, mode handler or pinned layout',()=>{
 const {app}=sidebarFixture();app.applyNav();
 assert.equal(app.sidebar.dataset.look,'rail');assert.equal(app.app.dataset.navView,undefined);
 for(const key of ['mode','modeButton','loadMode','saveMode','onModeButton','isPinned','MODE_KEY','wide'])assert.equal(app[key],undefined,key);
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8'),css=fs.readFileSync(path.join(base,'navigation-menu.css'),'utf8'),i18n=fs.readFileSync(path.join(base,'i18n.js'),'utf8');
 assert.doesNotMatch(html,/navMode|nav-mode|nav\.pin/);assert.doesNotMatch(css,/pinned|nav-mode|data-nav-view/);
 assert.doesNotMatch(i18n,/nav\.mode\.|nav\.(?:un)?pin['"]/);
});
test('hover: 80 ms to open (a fly-by does not), 300 ms to close, the strip beside the menu counts as inside',async()=>{
 const {app}=sidebarFixture();app.OPEN_DELAY=20;app.CLOSE_DELAY=40;
 app.pointerEnter({pointerType:'mouse'});app.pointerLeave({pointerType:'mouse'});await sleep(40);assert.equal(app.expanded,false,'fly-by');
 app.pointerEnter({pointerType:'mouse'});await sleep(40);assert.equal(app.expanded,true);assert.equal(app.sidebar.dataset.look,'panel');assert.equal(app.app.dataset.navOpen,'true');
 app.pointerLeave({pointerType:'mouse'});await sleep(10);app.pointerEnter({pointerType:'mouse'});await sleep(50);assert.equal(app.expanded,true,'returning inside the delay (or entering the strip) cancels closing');
 app.pointerLeave({pointerType:'mouse'});await sleep(60);assert.equal(app.expanded,false);assert.equal(app.sidebar.dataset.look,'rail');
 app.pointerEnter({pointerType:'touch'});await sleep(40);assert.equal(app.expanded,false,'touch never opens by hover');
});
test('a click collapses until the pointer leaves and returns; dialogs and tiny windows block hover',async()=>{
 const {app}=sidebarFixture();app.OPEN_DELAY=10;
 app.pointerEnter({pointerType:'mouse'});await sleep(30);assert.equal(app.expanded,true);
 app.collapseAfterNavigation();assert.equal(app.expanded,false);assert.equal(app.suppress,true);
 app.pointerEnter({pointerType:'mouse'});await sleep(30);assert.equal(app.expanded,false,'suppressed');
 app.pointerLeave({pointerType:'mouse'});assert.equal(app.suppress,false);app.pointerEnter({pointerType:'mouse'});await sleep(30);assert.equal(app.expanded,true);
 app.collapse();app.dialogOpen=()=>true;app.expand();assert.equal(app.expanded,false,'dialog');
 app.dialogOpen=()=>false;app.tiny.matches=true;app.expand();assert.equal(app.expanded,false,'tiny window');
});
test('CSS: sidebar is a clipped 208px box (no reflow), icons keep x=28, labels fade, hysteresis strip, no tooltip, no scrollbar-width',()=>{
 const css=fs.readFileSync(path.join(base,'navigation-menu.css'),'utf8'),html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 assert.match(css,/--nav-rail:56px;--nav-panel:208px/);assert.match(css,/\.app-sidebar\{[^}]*width:var\(--nav-panel\)[^}]*clip-path:inset\(0 calc\(var\(--nav-panel\) - var\(--nav-rail\)\) 0 0\)/);
 assert.match(css,/\.app-sidebar \.navigation-item\{padding-left:10px\}/);
 assert.match(css,/\.nav-label[^{]*\{opacity:0/);assert.match(css,/transition-delay:var\(--dur-nav-label-delay\)/);
 assert.match(css,/\.nav-zone\{[^}]*width:24px/);
 assert.doesNotMatch(css,/\.nav-tip/);assert.doesNotMatch(html,/navTip/);assert.doesNotMatch(css,/scrollbar-width|scrollbar-color/);
 assert.match(css,/\.navigation-counter,\.opt-category-counter\{font-size:var\(--fs-xs\)/);
 assert.doesNotMatch(css,/font-size:\s*(9|10)px/);
});

test('group separators crossfade inside a fixed row; motion and non-intercepting scrim use app tokens',()=>{
 const css=fs.readFileSync(path.join(base,'navigation-menu.css'),'utf8'),tokens=fs.readFileSync(path.join(base,'app.css'),'utf8'),html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 assert.match(css,/\.app-sidebar \.navigation-group\{[^}]*border:0/);
 assert.match(css,/\.app-sidebar \.navigation-group-label\{[^}]*height:16px/);
 assert.match(css,/\.app-sidebar \.navigation-group::before\{[^}]*height:1px/);
 assert.match(css,/\[data-look="panel"\] \.navigation-group::before[^}]*opacity:0;transform:scaleX\(0\)/);
 assert.match(css,/\.navigation-scrim\{[^}]*pointer-events:none/);assert.match(html,/id="navScrim"[^>]*aria-hidden="true"/);
 for(const token of ['dur-nav-open','dur-nav-close','dur-nav-label-in','dur-nav-label-out','dur-nav-label-delay','ease-nav']){
  assert.ok(tokens.includes('--'+token+':'),token);assert.ok(css.includes('var(--'+token+')'),token);
 }
 assert.match(tokens,/--dur-nav-open:280ms/);assert.match(tokens,/--dur-nav-close:240ms/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[\s\S]*\.navigation-scrim[^}]*transition:none/);
});

function initializedSidebar(saved='pinned'){
 const fixture=sidebarFixture(),{app,context,store}=fixture;
 const wire=el=>{el.events={};el.addEventListener=(name,fn)=>el.events[name]=fn;return el;};
 const zone=wire({}),close={},nodes={mainSidebar:wire(app.sidebar),navToggle:app.toggle,navBackdrop:app.backdrop,navZone:zone,navClose:close};
 context.document.events={};context.document.addEventListener=(name,fn)=>context.document.events[name]=fn;
 context.document.querySelector=selector=>selector==='.app'?app.app:null;
 context.document.getElementById=id=>nodes[id]||null;
 const tiny={matches:false,addEventListener(name,fn){this.change=fn;}};
 context.matchMedia=query=>{assert.equal(query,'(max-width:760px)');return tiny;};
 store.dztNav=saved;app.sync=()=>app.applyNav();app.loadVersion=()=>{};app.init();
 return {...fixture,zone,tiny};
}

test('initialization removes every legacy saved value; blocked storage still leaves a working rail',()=>{
 for(const saved of ['pinned','rail','expanded','collapsed','garbage']){
  const {app,store}=initializedSidebar(saved);assert.equal(store.dztNav,undefined);assert.equal(app.sidebar.dataset.look,'rail');
  assert.equal(app.OPEN_DELAY,80);assert.equal(app.CLOSE_DELAY,300);
 }
 const {app,context}=initializedSidebar();context.localStorage.removeItem=()=>{throw new Error('blocked');};
 assert.doesNotThrow(()=>app.init());app.expand();assert.equal(app.sidebar.dataset.look,'panel');
});

test('keyboard focus opens immediately, pointer leaving preserves keyboard focus; Escape restores and focusout collapses',()=>{
 const {app,context}=initializedSidebar();let focused=false,prevented=false;
 const outside={isConnected:true,matches:()=>true,focus(){focused=true;context.document.activeElement=this;}};
 const button={matches:selector=>selector===':focus-visible'};app.sidebar.contains=el=>el===button;context.document.activeElement=button;
 app.sidebar.events.focusin({target:button,relatedTarget:outside});assert.equal(app.expanded,true);
 app.pointerLeave({pointerType:'mouse'});assert.equal(app.closeTimer,0);
 context.document.events.keydown({key:'Escape',preventDefault(){prevented=true;}});
 assert.equal(app.expanded,false);assert.equal(focused,true);assert.equal(prevented,true);
 context.document.activeElement=button;app.sidebar.events.focusin({target:button,relatedTarget:outside});
 app.sidebar.events.focusout({relatedTarget:outside});assert.equal(app.expanded,false);
});

test('tiny drawer keeps modal semantics, inert state, focus trap, Escape and backdrop dismissal',()=>{
 const {app,context,tiny}=initializedSidebar();tiny.matches=true;
 const main={inert:false},topbar={inert:true};context.document.querySelectorAll=()=>[main,topbar];
 const button=()=>({disabled:false,hidden:false,offsetParent:{},focus(){context.document.activeElement=this;}});
 const first=button(),last=button();app.toggle.focus=()=>{context.document.activeElement=app.toggle;};
 app.sidebar.querySelector=()=>first;app.sidebar.querySelectorAll=()=>[first,last];
 app.openDrawer();app.openDrawer(); // A second call must not overwrite the original inert states.
 assert.equal(app.sidebar.attrs.role,'dialog');assert.equal(app.sidebar.attrs['aria-modal'],'true');assert.equal(app.toggle.attrs['aria-expanded'],'true');
 assert.equal(app.backdrop.hidden,false);assert.equal(main.inert,true);assert.equal(context.document.activeElement,first);
 let prevented=0;const key=(key,shiftKey=false)=>context.document.events.keydown({key,shiftKey,preventDefault(){prevented++;}});
 last.focus();key('Tab');assert.equal(context.document.activeElement,first);
 key('Tab',true);assert.equal(context.document.activeElement,last);
 key('Escape');assert.equal(prevented,3);assert.equal(app.drawerOpen(),false);assert.equal(app.sidebar.attrs['aria-modal'],undefined);
 assert.equal(app.toggle.attrs['aria-expanded'],'false');assert.equal(app.backdrop.hidden,true);assert.equal(context.document.activeElement,app.toggle);
 assert.equal(main.inert,false);assert.equal(topbar.inert,true,'preexisting inert state is preserved');
 app.openDrawer();app.backdrop.onclick();assert.equal(app.drawerOpen(),false);assert.equal(context.document.activeElement,app.toggle);
 app.openDrawer();tiny.matches=false;tiny.change();assert.equal(app.drawerOpen(),false);assert.equal(main.inert,false);assert.equal(app.sidebar.dataset.look,'rail');
});
test('Escape closes an open menu and returns focus to the element focused before entering it',async()=>{
 const {app}=sidebarFixture();let focused=null;
 const target={isConnected:true,focus(){focused=this;},matches:()=>true};
 app.prevFocus=target;app.expanded=true;app.sidebar.contains=el=>el===undefined;
 app.collapse({restore:true});assert.equal(app.expanded,false);assert.equal(focused,target);
});
