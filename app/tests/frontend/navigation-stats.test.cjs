const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
const source=fs.readFileSync(path.join(base,'app.js'),'utf8'),html=fs.readFileSync(path.join(base,'index.html'),'utf8');
const MenuConfig=require(path.join(base,'menu.config.js'));
const part=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));

for(const lang of ['ru','en'])test(`stats destinations render their own heading, content and sidebar in ${lang}`,()=>{
 const element=()=>({attrs:{},style:{},setAttribute(k,v){this.attrs[k]=v;}}),classes=new Set(),nodes={};
  for(const id of ['statsSide','statsTitle','statsMonitorView','statsProcessesView','statsFrametimeView','statsSessionsView'])nodes[id]=element();
 const lead=element();nodes.statsSide.parentElement={hidden:false};
 nodes.stats={scrollTop:0,querySelector:()=>lead,classList:{toggle:(key,on)=>on?classes.add(key):classes.delete(key)}};
 const calls=[];
 const c=vm.createContext({window:{},localStorage:{getItem:()=>lang},document:{documentElement:{},getElementById:id=>nodes[id]},_statsSection:'monitor',
  navigationRender:key=>calls.push('render:'+key),navigationSync:()=>{},
  ...Object.fromEntries(['initFpsOverlayCard','renderFpsExtra','refreshFpsLive','loadSessions','loadSuiteResources','refreshStats'].map(key=>[key,()=>calls.push(key)]))});
 vm.runInContext(fs.readFileSync(path.join(base,'i18n.js'),'utf8'),c);c.window.I18N.setLang(lang);c.t=key=>c.window.I18N.t(key);
 c.suiteIsMonitor=()=>!['frametime','sessions'].includes(c._statsSection);
 vm.runInContext(part('function buildStatsSide(){','async function loadStats(){'),c);
 for(const [section,id,titleKey,leadKey,expectedCalls] of [
  ['frametime','inGame','nav.inGame','stats.inGameLead',['initFpsOverlayCard','renderFpsExtra','refreshFpsLive']],
  ['sessions','sessions','nav.sessions','stats.sessionsLead',['loadSessions']],
  ['monitor','monitor','nav.monitor','stats.monitorLead',['refreshStats']],
  ['processes','monitor','nav.monitor','stats.monitorLead',['loadSuiteResources']],
  ['frametime','inGame','nav.inGame','stats.inGameLead',['initFpsOverlayCard','renderFpsExtra','refreshFpsLive']]
 ]){
  calls.length=0;c.selectStatsSection(section);
  assert.equal(nodes.statsTitle.textContent,c.t(titleKey));assert.equal(nodes.statsTitle.attrs['data-i18n'],titleKey);
  assert.equal(lead.textContent,c.t(leadKey));assert.equal(lead.attrs['data-i18n'],leadKey);
  const game=section==='frametime'||section==='sessions';
  assert.equal(nodes.statsSide.parentElement.hidden,game);assert.equal(classes.has('stats-single'),game);
  assert.equal(classes.has('stats-processes'),section==='processes');
   for(const [key,view] of [['monitor','statsMonitorView'],['processes','statsProcessesView'],['frametime','statsFrametimeView'],['sessions','statsSessionsView']])assert.equal(nodes[view].style.display,key===section?'':'none');
  assert.deepEqual(calls,['render:stats',...expectedCalls]);
  assert.deepEqual(MenuConfig.menus.primary.filter(item=>MenuConfig.mainActive(item,{page:'stats',stats:section})).map(item=>item.id),[id]);
 }
});

test('game panels have no duplicate heading; retired game submenu keys and code are removed',()=>{
 const fps=html.slice(html.indexOf('<div id="statsFrametimeView"'),html.indexOf('<div id="statsSessionsView"'));
 const sessions=html.slice(html.indexOf('<div id="statsSessionsView"'),html.indexOf('<section class="page" id="log"'));
 assert.doesNotMatch(fps,/<h2\b/);assert.doesNotMatch(sessions,/<h2\b/);
 assert.match(fps,/id="fpsCard"/);assert.match(fps,/id="fpsExtra"/);assert.match(sessions,/id="sessionsList"/);
 for(const file of ['menu.config.js','navigation-app.js','app.js','i18n.js','index.html'])assert.doesNotMatch(fs.readFileSync(path.join(base,file),'utf8'),/gameStats|stats\.gameLead|stats\.tab\.(frametime|sessions)|STATS_SECTIONS|GAME_SECTIONS/);
});

test('Home history, quick actions and stats recommendations use exact navigation routes',async()=>{
  const actions=['monitor','processes','frametime','inGame','sessions'],buttons=actions.map(homeAction=>({dataset:{homeAction}})),routes=[];
 const c=vm.createContext({document:{querySelectorAll:()=>buttons},NavigationApp:{activate:async item=>routes.push(item.route)},showPage:()=>assert.fail('stats links must use navigation')});
  vm.runInContext(part("document.querySelectorAll('[data-home-action]')","document.addEventListener('visibilitychange'"),c);
 for(const button of buttons){await button.onclick();const route=routes.at(-1);assert.equal(route.kind,'page');assert.equal(route.page,'stats');assert.equal(route.section,button.dataset.homeAction==='inGame'?'frametime':button.dataset.homeAction);}
 assert.match(html,/data-home-action="sessions"[^>]*data-i18n="dash.history"/);
 vm.runInContext(part('async function openRecommendation(reco){','let GFX='),c);
  for(const section of ['frametime','sessions','monitor','processes',undefined]){
  await c.openRecommendation({go:'stats',section});assert.equal(routes.at(-1).section,section||'monitor');
 }
});
