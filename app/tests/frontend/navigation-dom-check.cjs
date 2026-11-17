const {parseHTML}=require(process.argv[2]||'linkedom');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');const {window}=parseHTML(html),document=window.document;
const store={};
let focused=document.body;Object.defineProperty(document,'activeElement',{get:()=>focused});
window.HTMLElement.prototype.focus=function(){focused=this;};
window.HTMLElement.prototype.getBoundingClientRect=function(){return {width:500,height:300,top:0,left:0,bottom:300,right:500};};
window.HTMLElement.prototype.animate=function(){return {cancel(){},finish(){},finished:Promise.resolve(),effect:{getComputedTiming:()=>({progress:1})}};};
window.HTMLCanvasElement.prototype.getContext=function(){return null;};
Object.assign(window,{window,document,console,innerWidth:1200,innerHeight:760,devicePixelRatio:1,
 requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},
 getComputedStyle:()=>({getPropertyValue:()=>'',fontSize:'13px'}),ResizeObserver:class{observe(){}disconnect(){}},
 localStorage:{getItem:k=>Object.hasOwn(store,k)?store[k]:null,setItem(k,v){store[k]=String(v);}},matchMedia:query=>({matches:false,addEventListener(){}}),
 fetch:async url=>({json:async()=>JSON.parse(fs.readFileSync(path.join(root,String(url)),'utf8'))})});
const context=vm.createContext(window);
(async()=>{
 for(const match of html.matchAll(/<script src="([^"?]+)[^"]*"/g))vm.runInContext(fs.readFileSync(path.join(root,match[1]),'utf8'),context,{filename:match[1]});
 document.dispatchEvent(new window.Event('DOMContentLoaded'));
 await new Promise(r=>setTimeout(r,50));
 const app=vm.runInContext('NavigationApp',context),config=window.MenuConfig;
 const first=document.querySelector('#mainMenu [data-nav-id="home"]');let screens=[];
 for(const item of [...config.menus.primary,...config.menus.utility.filter(x=>x.route.kind==='page')]){
  await app.activate(item);assert.equal(document.querySelector('.page.active').id,item.route.page,item.id);
  const active=[...document.querySelectorAll('#mainMenu [aria-current="page"],#utilityMenu [aria-current="page"]')];
  assert.equal(active.length,1,item.id);assert.equal(active[0].dataset.navId,item.id);
  assert.equal(document.querySelector('#mainMenu [data-nav-id="home"]'),first);
  screens.push(item.id);
 }
 let nested=0;
 for(const [key,items] of Object.entries(config.menus).filter(([key])=>!['primary','utility'].includes(key))){
  for(const item of items){
   const parent=item.route.kind==='stats'?config.menus.primary.find(x=>x.id==='monitor'):[...config.menus.primary,...config.menus.utility].find(x=>x.route.page===item.route.page);
   assert.ok(parent,key);await app.activate(parent);await app.activate(item);
   assert.equal(document.querySelector('.page.active').id,item.route.page,item.id);
   const view=window.NavigationViews[key];assert.equal(view.nodes.get(item.id)?.getAttribute('aria-current'),'page',key+':'+item.id);nested++;
  }
 }
 const primary=id=>config.menus.primary.find(x=>x.id===id),text=sel=>document.querySelector(sel)?.textContent.trim();
 const key=(k,extra={})=>document.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{key:k,...extra}));
 // Optimization: one column with all 8 categories in 2 groups, no area tabs.
 await app.activate(primary('optim'));
 assert.equal(document.getElementById('optAreaMenu'),null);assert.equal(config.menus.optArea,undefined);
 const optNodes=[...document.querySelectorAll('#optSide [data-nav-id]')];
 assert.equal(optNodes.length,8);assert.equal(document.querySelectorAll('#optSide .navigation-group').length,2);
 assert.deepEqual(optNodes.map(n=>n.dataset.navId),[...config.menus.opt].map(x=>x.id));
 for(const node of optNodes)assert.equal(node.hidden,false,node.dataset.navId);
 // Every primary and utility destination is present and reachable (visible, enabled, in the DOM).
 for(const item of [...config.menus.primary,...config.menus.utility]){const node=document.querySelector(`[data-nav-id="${item.id}"]`);assert.ok(node,item.id);assert.equal(node.hidden,false,item.id);assert.equal(node.disabled,false,item.id);}
 // Monitoring and game statistics: separate highlight, separate title.
 await app.activate(primary('gameStats'));
 assert.equal(document.querySelector('.page.active').id,'stats');assert.equal(window.NavigationViews.primary.nodes.get('gameStats').getAttribute('aria-current'),'page');assert.equal(window.NavigationViews.primary.nodes.get('monitor').getAttribute('aria-current'),null);
 assert.equal(text('#statsTitle'),window.I18N.t('nav.gameStats'));assert.deepEqual([...document.querySelectorAll('#statsSide [data-nav-id]')].map(n=>n.dataset.navId),['frametime','sessions']);
 await app.activate(primary('monitor'));
 assert.equal(text('#statsTitle'),window.I18N.t('nav.monitor'));assert.deepEqual([...document.querySelectorAll('#statsSide [data-nav-id]')].map(n=>n.dataset.navId),['monitor','memory','processes']);
 // 4.4: a page remembers its last sub-section; monitoring remembers its own across a visit to game statistics.
 await app.activate(config.menus.stats.find(x=>x.id==='memory'));await app.activate(primary('gameStats'));await app.activate(primary('monitor'));
 assert.equal(vm.runInContext('_statsSection',context),'memory');
 await app.activate(primary('optim'));await app.activate(config.menus.opt.find(x=>x.id==='CPU и планирование'));await app.activate(config.menus.utility.find(x=>x.id==='log'));await app.activate(primary('optim'));
 assert.equal(vm.runInContext('_optSection',context),'CPU и планирование');assert.equal(window.NavigationViews.opt.nodes.get('CPU и планирование').getAttribute('aria-current'),'page');
 // 4.4: scroll position is restored on return (same page and section only).
 const realRaf=window.requestAnimationFrame;window.requestAnimationFrame=fn=>{fn();return 1;};
 const list=document.getElementById('winTweaks');list.scrollTop=140;
 await app.activate(config.menus.utility.find(x=>x.id==='log'));list.scrollTop=0;await app.activate(primary('optim'));assert.equal(list.scrollTop,140);
 window.requestAnimationFrame=realRaf;
 // 4.5: unsaved changes block leaving; Stay keeps the page, Discard resets and continues.
 const sw=document.querySelector('#winTweaks .sw[data-id]:not(.disabled)');assert.ok(sw,'demo tweak switch');
 sw.classList.toggle('on');vm.runInContext('updateOptSelInfo()',context);assert.equal(app.unsaved('optim').count,1);
 const logItem=config.menus.utility.find(x=>x.id==='log'),dialog=()=>document.querySelector('.modal-back .nav-guard');
 let task=app.activate(logItem);await new Promise(r=>setTimeout(r,5));
 assert.ok(dialog());assert.equal(dialog().getAttribute('role'),'alertdialog');
 const buttons=[...dialog().querySelectorAll('button')];assert.deepEqual(buttons.map(b=>b.dataset.act),['cancel','discard','ok']);
 buttons[0].click();await task;assert.equal(document.querySelector('.page.active').id,'optim');assert.equal(dialog(),null);assert.equal(app.unsaved('optim').count,1);
 task=app.activate(logItem);await new Promise(r=>setTimeout(r,5));[...dialog().querySelectorAll('button')][1].click();await task;
 assert.equal(document.querySelector('.page.active').id,'log');assert.equal(app.unsaved('optim').count,0);
 // 4.2: modes. Narrow: rail + layer. Wide: panel/rail by the toggle, saved between launches.
 const sidebar=app.sidebar,mode=app.modeButton,appEl=document.querySelector('.app');
 app.wide.matches=false;app.applyNav();assert.equal(appEl.dataset.navView,'rail');assert.equal(sidebar.dataset.look,'rail');assert.equal(mode.getAttribute('aria-expanded'),'false');
 app.openDrawer(mode);assert.equal(sidebar.dataset.look,'panel');assert.equal(sidebar.getAttribute('aria-modal'),'true');assert.equal(app.backdrop.hidden,false);assert.equal(document.querySelector('main').inert,true);assert.equal(mode.getAttribute('aria-expanded'),'true');
 key('Escape');assert.equal(sidebar.dataset.drawerOpen,undefined);assert.equal(sidebar.dataset.look,'rail');assert.equal(document.activeElement,mode);assert.equal(app.backdrop.hidden,true);
 app.openDrawer(mode);app.backdrop.onclick();assert.equal(sidebar.dataset.drawerOpen,undefined);assert.equal(document.activeElement,mode);
 app.openDrawer(mode);const layerButtons=[...sidebar.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden);
 layerButtons[layerButtons.length-1].focus();key('Tab');assert.equal(document.activeElement,layerButtons[0]);app.closeDrawer();
 app.wide.matches=true;app.mode=app.loadMode();app.applyNav();assert.equal(appEl.dataset.navView,'panel');assert.equal(sidebar.dataset.look,'panel');assert.equal(mode.getAttribute('aria-expanded'),'true');
 app.onModeButton();assert.equal(appEl.dataset.navView,'rail');assert.equal(store.dztNav,'collapsed');assert.equal(app.loadMode(),'collapsed');assert.equal(mode.getAttribute('aria-expanded'),'false');
 app.onModeButton();assert.equal(appEl.dataset.navView,'panel');assert.equal(store.dztNav,'expanded');app.openDrawer(mode);assert.equal(sidebar.dataset.drawerOpen,undefined);
 app.wide.matches=false;app.applyNav();
 for(const lang of ['en','ru']){vm.runInContext(`I18N.setLang('${lang}');I18N.applyStatic(document);NavigationApp.sync();`,context);for(const node of document.querySelectorAll('.navigation-label'))assert.ok(!/^navigation\.|^optcat\./.test(node.textContent),node.textContent);}
 app.wide.matches=false;app.openDrawer();assert.equal(app.sidebar.getAttribute('aria-modal'),'true');assert.equal(document.querySelector('main').inert,true);app.openDrawer();app.closeDrawer();assert.equal(Boolean(document.querySelector('main').inert),false);assert.equal(document.activeElement,app.toggle);assert.equal(app.toggle.getAttribute('aria-expanded'),'false');
 console.log('DOM route checks passed:',screens.join(', '));
 console.log('Nested routes checked:',nested,'; identities, RU/EN, drawer inert/focus restoration: passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
