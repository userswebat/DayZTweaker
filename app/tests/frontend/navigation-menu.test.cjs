const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
const MenuConfig=require(path.join(base,'menu.config.js')),NavigationMenu=require(path.join(base,'navigation-menu.js'));
// Minimal DOM event fixture. It does not emulate browser layout or native key defaults.
class Element{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.style={};this.events={};this.className='';this.hidden=false;this.disabled=false;this.scrollTop=0;this.scrollLeft=0;this.classList={add:(...values)=>{this.className=[...new Set([...this.className.split(' ').filter(Boolean),...values])].join(' ');},toggle:(key,on)=>{const set=new Set(this.className.split(' ').filter(Boolean));on?set.add(key):set.delete(key);this.className=[...set].join(' ');},contains:key=>this.className.split(' ').includes(key)};}
 appendChild(child){child.remove();child.parent=this;this.children.push(child);return child;}
 append(...children){children.forEach(c=>this.appendChild(c));}
 remove(){if(!this.parent)return;if(this===this.ownerDocument.activeElement||this.descendants().includes(this.ownerDocument.activeElement))this.ownerDocument.activeElement=null;this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
 descendants(){return this.children.flatMap(c=>[c,...c.descendants()]);}
 querySelectorAll(selector){if(selector.includes('>')){const [a,b]=selector.split('>');return this.querySelectorAll(a).flatMap(n=>n.children.filter(c=>b==='span'?c.tagName==='SPAN':false));}return this.descendants().filter(c=>selector.startsWith('.')?c.classList.contains(selector.slice(1)):c.tagName===selector.toUpperCase());}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}getAttribute(k){return this.attrs[k]??null;}
 addEventListener(k,fn){(this.events[k]??=[]).push(fn);}focus(){if(!this.disabled)this.ownerDocument.activeElement=this;}
}
function setup(items,options={}){const doc={activeElement:null,createElement(tag){return new Element(this,tag);}};const host=doc.createElement('nav');return {doc,host,menu:new NavigationMenu(host,{items,...options})};}
const item=(id,extra={})=>({id,label:id,icon:'home',route:{kind:'page',page:id},...extra});
test('all primary destinations exist and every menu uses unique stable IDs and configured icons',()=>{
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 for(const [key,items] of Object.entries(MenuConfig.menus)){
  assert.equal(items.length,new Set(items.map(i=>i.id)).size,key);
  for(const entry of items){if(entry.icon)assert.ok(MenuConfig.icons[entry.icon],entry.id);if(entry.route.kind==='page')assert.match(html,new RegExp('id="'+entry.route.page+'"'));}
 }
 for(const mount of Object.values(MenuConfig.mounts))assert.match(html,new RegExp('id="'+mount.host+'"'));
});
test('automatic active route distinguishes Monitoring, In game and Sessions',()=>{
 for(const page of ['home','optim','network','maintenance','graphics','binds','log','profile','settings']){
  const active=[...MenuConfig.menus.primary,...MenuConfig.menus.utility].filter(x=>MenuConfig.mainActive(x,{page}));assert.equal(active.length,1,page);
 }
 for(const stats of ['monitor','memory','processes','frametime','sessions']){
  const active=MenuConfig.menus.primary.filter(x=>MenuConfig.mainActive(x,{page:'stats',stats}));assert.equal(active.length,1);assert.equal(active[0].id,stats==='frametime'?'inGame':stats==='sessions'?'sessions':'monitor');
 }
});
test('one component preserves node identity, scroll and focus when translating grouped menus',()=>{
 let language='ru',calls=0;const items=[item('a',{group:'group'}),item('b',{group:'group'})];
 const {doc,host,menu}=setup(items,{translate:key=>language+':'+key,onSelect:()=>calls++});
 const button=menu.nodes.get('b');button.focus();host.scrollTop=44;language='en';menu.update(items,'b');
 assert.equal(menu.nodes.get('b'),button);assert.equal(doc.activeElement,button);assert.equal(host.scrollTop,44);assert.equal(calls,0);
 assert.equal(button.querySelector('.navigation-label').textContent,'en:b');assert.equal(button.getAttribute('aria-current'),'page');assert.equal(menu.nodes.get('a').getAttribute('aria-current'),null);
});
test('primary aria-current follows only the selected stats destination in RU and EN',()=>{
 for(const lang of ['ru','en']){
  const i18n=dictionary(lang);i18n.setLang(lang);
  const {menu}=setup(MenuConfig.menus.primary,{variant:'primary',translate:key=>i18n.t(key)});
  for(const [stats,id] of [['monitor','monitor'],['memory','monitor'],['processes','monitor'],['frametime','inGame'],['sessions','sessions'],['frametime','inGame']]){
   menu.update(MenuConfig.menus.primary,item=>MenuConfig.mainActive(item,{page:'stats',stats}));
   for(const [key,button] of menu.nodes){
    assert.equal(button.getAttribute('aria-current'),key===id?'page':null,lang+':'+stats+':'+key);
    assert.equal(button.classList.contains('active'),key===id);
   }
  }
 }
});
test('arrows and Home/End move focus and skip disabled/hidden items without activating pages',()=>{
 let calls=0;const {doc,menu}=setup([item('a'),item('disabled',{disabled:true}),item('hidden',{hidden:true}),item('b')],{onSelect:()=>calls++});menu.nodes.get('a').focus();
 const key=key=>menu.keydown({key,preventDefault(){}});
 key('ArrowDown');assert.equal(doc.activeElement,menu.nodes.get('b'));key('ArrowRight');assert.equal(doc.activeElement,menu.nodes.get('a'));key('End');assert.equal(doc.activeElement,menu.nodes.get('b'));key('Home');assert.equal(doc.activeElement,menu.nodes.get('a'));assert.equal(calls,0);
 assert.equal(menu.nodes.get('a').tagName,'BUTTON');assert.equal(menu.nodes.get('disabled').getAttribute('aria-disabled'),'true');
});
test('loading prevents duplicate activation and clears after completion or error',async()=>{
 let done,calls=0;const {menu}=setup([item('a')],{onSelect:()=>{calls++;return new Promise(resolve=>done=resolve);}}),button=menu.nodes.get('a');
 const task=menu.select(button);assert.equal(button.disabled,true);assert.equal(button.getAttribute('aria-busy'),'true');await menu.select(button);assert.equal(calls,1);done();await task;assert.equal(button.disabled,false);
 menu.options.onSelect=()=>Promise.reject(new Error('failed'));await assert.rejects(()=>menu.select(button));assert.equal(button.getAttribute('aria-busy'),'false');assert.equal(button.disabled,false);
});
test('visible labels use text nodes and hidden/disabled controls cannot route',async()=>{
 let calls=0;const {menu}=setup([item('<img src=x>'),item('off',{disabled:true}),item('hide',{hidden:true})],{onSelect:()=>calls++});
 assert.equal(menu.nodes.get('<img src=x>').querySelector('.navigation-label').textContent,'<img src=x>');await menu.select(menu.nodes.get('off'));await menu.select(menu.nodes.get('hide'));assert.equal(calls,0);
});
function dictionary(lang){
 const context=vm.createContext({window:{},document:{documentElement:{},querySelectorAll:()=>[]},localStorage:{getItem:()=>lang,setItem(){}}});
 vm.runInContext(fs.readFileSync(path.join(base,'i18n.js'),'utf8'),context);return context.window.I18N;
}
test('menu structure: DayZ has Graphics, Controls, In game and Sessions in order',()=>{
 const byId=new Map(MenuConfig.menus.primary.map(x=>[x.id,x]));
 assert.deepEqual([...MenuConfig.menus.primary.map(x=>x.id)],['home','optim','network','maintenance','monitor','graphics','binds','inGame','sessions']);
 assert.equal(byId.get('home').group,undefined);
 for(const id of ['optim','network','maintenance','monitor'])assert.equal(byId.get(id).group,'nav.group.system',id);
 for(const id of ['graphics','binds','inGame','sessions'])assert.equal(byId.get(id).group,'nav.group.game',id);
 for(const [id,section,icon] of [['monitor','monitor','monitor'],['inGame','frametime','game'],['sessions','sessions','clock']]){
  assert.equal(byId.get(id).route.section,section);assert.equal(byId.get(id).route.page,'stats');assert.equal(byId.get(id).icon,icon);
 }
 assert.deepEqual(MenuConfig.menus.stats.map(x=>x.id),['monitor','processes']);
 assert.equal(MenuConfig.menus.optArea,undefined);assert.equal(MenuConfig.mounts.optArea,undefined);
 assert.doesNotMatch(fs.readFileSync(path.join(base,'index.html'),'utf8'),/optAreaMenu/);
});
test('optimization menu is one column of 8 categories in two groups',()=>{
 const opt=MenuConfig.menus.opt;assert.equal(opt.length,8);
 assert.deepEqual([...opt.filter(x=>x.group==='nav.opt.performance').map(x=>x.id)],['Игровые функции Windows','CPU и планирование','Графика и ввод','Сеть','Система и питание']);
 assert.deepEqual([...opt.filter(x=>x.group==='nav.opt.background').map(x=>x.id)],['Приватность и телеметрия','Реклама и предложения','Службы и безопасность']);
 assert.equal(opt.filter(x=>!x.group).length,0);
 const {host,menu}=setup(opt,{translate:key=>key});assert.equal(host.querySelectorAll('.navigation-group').length,2);assert.equal(menu.nodes.size,8);
});
test('all menu labels, group names and navigation keys exist in RU and EN',()=>{
 const keys=new Set(['navigation.open','navigation.close','nav.guard.title','nav.guard.body','nav.guard.stay','nav.guard.discard','nav.guard.apply','stats.monitorLead','stats.inGameLead','stats.sessionsLead']);
 for(const [name,items] of Object.entries(MenuConfig.menus))for(const x of items){keys.add(x.label);if(x.group)keys.add(x.group);}
 for(const lang of ['ru','en']){const i18n=dictionary(lang);i18n.setLang(lang);for(const key of keys)assert.notEqual(i18n.t(key),key,lang+':'+key);}
 const ru=dictionary('ru'),en=dictionary('en');ru.setLang('ru');en.setLang('en');
 for(const [key,expectedRu,expectedEn] of [['nav.group.system','Система','System'],['nav.group.game','DayZ','DayZ'],['nav.controls','Управление','Controls'],
  ['nav.monitor','Мониторинг','Monitoring'],['nav.inGame','В игре','In game'],['nav.sessions','Сессии','Sessions'],['optspec.startup','Автозагрузка','Startup'],
  ['suite.safety','Восстановление','Recovery'],['optcat.Сеть','Сеть и задержки','Network & latency'],['nav.opt.background','Фон и приватность','Background & privacy']]){
  assert.equal(ru.t(key),expectedRu,key);assert.equal(en.t(key),expectedEn,key);
 }
});

test('primary groups retain translated accessible names while visual headings crossfade',()=>{
 let language='ru';const {host,menu}=setup(MenuConfig.menus.primary,{variant:'primary',translate:key=>language+':'+key});
 for(const lang of ['ru','en']){
  language=lang;menu.update();
  for(const group of host.querySelectorAll('.navigation-group')){
   const heading=group.querySelector('.navigation-group-label');
   assert.equal(group.getAttribute('role'),'group');assert.equal(group.getAttribute('aria-label'),heading.textContent);
   assert.ok(heading.textContent.startsWith(lang+':'));assert.equal(heading.getAttribute('aria-hidden'),'true');
   assert.equal(group.getAttribute('aria-hidden'),null);
  }
 }
});


test('hardware category, resources, routes and report export are absent; maintenance is intact',()=>{
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 assert.doesNotMatch(html,/id="hardware"|hardwareMenu|hardware-(?:ui|dashboard)\.js|hardware\.css/);
 assert.equal(MenuConfig.menus.hardware,undefined);assert.equal(MenuConfig.mounts.hardware,undefined);
 assert.equal(MenuConfig.menus.primary.some(x=>x.id==='hardware'),false);
 assert.deepEqual(MenuConfig.menus.maintenance.map(x=>x.id),['__startup__','__power__','memory','__clean__','__apps__']);
 for(const file of ['app.js','navigation-app.js','suite-ui.js','maintenance-ui.js']){
  const source=fs.readFileSync(path.join(base,file),'utf8');
  assert.doesNotMatch(source,/renderHardware|loadHardware|suiteHardware|HardwareDashboard|saveHardwareReport/);
 }
 for(const file of ['hardware-ui.js','hardware-dashboard.js','hardware.css'])assert.equal(fs.existsSync(path.join(base,file)),false,file);
 for(const file of ['maintenance-ui.js','maintenance.css'])assert.ok(html.includes(file+'?v='),file);
 const dict=fs.readFileSync(path.join(base,'i18n.js'),'utf8');
 assert.doesNotMatch(dict,/["'](?:hardware\.|nav\.hardware|suite\.(?:checks|saveReport|saved)["'])/);
 for(const lang of ['ru','en']){const i18n=dictionary(lang);i18n.setLang(lang);assert.notEqual(i18n.t('common.unknown'),'common.unknown');}
});
