const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const model=require(path.join(root,'home-dashboard.js'));
const tweak=(id,state='NotApplied',implemented=true)=>({id,state,implemented});

test('home score uses known supported settings and known monitoring results',()=>{
  const report={sections:[{level:'Good'},{level:'Unknown'}]};
  const result=model.summarize([tweak('A','Applied'),tweak('B'),tweak('C','Unsupported'),tweak('D','Unknown'),tweak('E','Applied',false)],report,()=>0);
  assert.equal(result.score,65);assert.equal(result.categories[0].total,2);assert.equal(result.categories[0].applied,1);
});
test('missing or wholly unknown input never becomes a zero or healthy score',()=>{
  assert.equal(model.summarize(null,null,()=>0).score,null);
  assert.equal(model.summarize([tweak('A','Unknown')],{sections:[{level:'Good'}]},()=>0).score,null);
  assert.equal(model.summarize([tweak('A','Applied')],{sections:[{level:'Unknown'}]},()=>0).score,null);
  assert.equal(model.summarize([tweak('A')],{sections:[{level:'Bad'}]},()=>0).score,0);
});
test('empty radar axes stay unavailable instead of claiming full optimization',()=>{
  const r=model.summarize([tweak('A','Applied')],{sections:[{level:'Good'}]},()=>2);
  assert.equal(r.categories.length,5);assert.equal(r.categories[2].ratio,1);assert.equal(r.categories[0].ratio,null);
});
test('real zero loads survive, while null sensors never become zero',()=>{
  const values=model.metrics({cpu:{loadPercent:7},sensors:{available:true,cpuLoad:0,gpuLoad:0},ram:{totalGb:32,usedGb:10.4},disk:{freeGb:186,totalGb:512}});
  assert.equal(values.cpuLoad,0);assert.equal(values.gpuLoad,0);assert.equal(values.ramLoad,32.5);assert.equal(values.ramFree,21.6);
  assert.equal(model.metrics(null).gpuLoad,null);assert.equal(model.metrics({sensors:{gpuLoad:200}}).gpuLoad,null);
  assert.equal(model.metrics({sensors:{available:false,gpuLoad:12}}).gpuLoad,null);
});
test('last session is the latest completed valid session regardless of response order',()=>{
  const rows=[{endUtc:'2026-11-10T10:00:00Z',durationMinutes:10},{endUtc:'invalid',durationMinutes:20},
    {endUtc:'2026-11-12T10:00:00Z',durationMinutes:84},{endUtc:'2026-11-13T10:00:00Z',durationMinutes:-1}];
  assert.equal(model.lastSession(rows).durationMinutes,84);assert.equal(model.lastSession([]),null);
});
test('poller waits for the request and never overlaps or reschedules after stopping',async()=>{
  let resolve,calls=0;const timers=new Map();let nextId=0;
  const poll=model.createPoller({load:()=>{calls++;return new Promise(r=>resolve=r)},visible:()=>true,
    schedule:fn=>{const id=++nextId;timers.set(id,fn);return id},cancel:id=>timers.delete(id)});
  poll.start();poll.start();assert.equal(calls,1);assert.equal(timers.size,0);
  resolve();await new Promise(r=>setImmediate(r));assert.equal(timers.size,1);
  const [id,fn]=timers.entries().next().value;timers.delete(id);fn();assert.equal(calls,2);
  poll.stop();resolve();await new Promise(r=>setImmediate(r));assert.equal(timers.size,0);
});
test('hidden pages do not start background collection',()=>{
  let calls=0;const poll=model.createPoller({load:()=>calls++,visible:()=>false,schedule(){throw Error('timer')},cancel(){}});
  poll.start();assert.equal(calls,0);poll.stop();
});
test('recommendations keep the pre-game heading even with a high score',()=>{
  assert.equal(model.summaryTitle(71,6),'dash.beforeGame');
  assert.equal(model.summaryTitle(99,1),'dash.beforeGame');
  assert.equal(model.summaryTitle(100,0),'home.noRecos');
  assert.equal(model.summaryTitle(null,6),'home.unavailable');
});
test('recommendation descriptions use the actual count and correct Russian form',()=>{
  for(const [n,form] of [[1,'one'],[2,'few'],[6,'many'],[11,'many'],[21,'one'],[22,'few'],[114,'many']])
    assert.equal(model.recommendationForm(n,'ru'),form);
  assert.equal(model.recommendationForm(1,'en'),'one');assert.equal(model.recommendationForm(6,'en'),'many');
});
test('metric history draws actual samples and leaves gaps for missing readings',()=>{
  const segments=model.sparkline([{cpuLoad:10},{cpuLoad:20},{cpuLoad:null},{cpuLoad:50}],'cpuLoad');
  assert.equal(segments.length,2);assert.equal(segments[0].length,2);assert.equal(segments[1].length,1);
  assert.deepEqual(model.sparkline([{cpuLoad:null}],'cpuLoad'),[]);
});
test('offline preview never collects demonstration readings into live sparklines',()=>{
  const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',hidden:false,toggleAttribute(name,on){if(name==='hidden')this.hidden=!!on;}});return nodes.get(id);};
  const c=vm.createContext({HomeDashboard:model,bridge:null,document:{getElementById:get},homeHistory:[]});
  vm.runInContext(source.slice(source.indexOf('function renderHomeTrends('),source.indexOf('async function loadHome(')),c);
  const report={sensors:{cpuLoad:20,gpuLoad:40},ram:{totalGb:16,usedGb:8},disk:{totalGb:100,freeGb:25}};
  c.renderHomeTrends(report);c.renderHomeTrends(report);
  for(const key of ['cpu','gpu','ram','disk'])assert.equal(get('homeSpark-'+key).innerHTML,'');
  assert.equal(c.homeHistory.length,0);
  c.bridge={};c.renderHomeTrends(report);assert.equal(get('homeSpark-cpu').hidden,true);
  c.renderHomeTrends(report);assert.match(get('homeSpark-cpu').innerHTML,/<polyline /);
  c.renderHomeTrends(null);assert.equal(c.homeHistory.at(-1).cpuLoad,null);
});
test('radar dots match actual category vertices and omit unavailable categories',()=>{
  const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',setAttribute(){},toggleAttribute(){}});return nodes.get(id);};
  const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const c=vm.createContext({HomeDashboard:model,document:{getElementById:get},esc:String,t:k=>k});
  vm.runInContext(source.slice(source.indexOf('function renderHomeRadar('),source.indexOf('function renderHomeMetrics(')),c);
  c.renderHomeRadar([{total:5,applied:1,ratio:.2},{total:0,applied:0,ratio:null},{total:4,applied:0,ratio:0},{total:2,applied:2,ratio:1},{total:4,applied:2,ratio:.5}]);
  const dots=get('homeRadarDots').innerHTML;
  assert.equal((dots.match(/<circle /g)||[]).length,4);
  assert.match(dots,/cx="120" cy="92"/);
  assert.doesNotMatch(dots,/NaN|undefined/);
  c.renderHomeRadar(Array.from({length:5},()=>({total:0,applied:0,ratio:null})));
  assert.equal(get('homeRadarDots').innerHTML,'');
});
test('initial home polling loads read-only summaries once; later ticks do not rescan tweaks or files',async()=>{
  const nodes=new Map(),calls=[],pending=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',style:{},classList:{toggle(){},add(){},remove(){}},appendChild(){},setAttribute(){},getAttribute:()=>null,toggleAttribute(){}});return nodes.get(id);};
  const c=vm.createContext({HomeDashboard:model,H_BOLT:'',H_WARN:'',H_GO:'',H_CHECK:'',bridge:{},setButtonBusy(){},OptimizationDashboard:require('../../src/DayZTweaker.App/wwwroot/optimization-dashboard.js'),optCatLabel:x=>x,statusBadge:()=>'',MenuConfig:{svg:()=>''},
    document:{getElementById:get,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){},createElement:()=>({})},
    I18N:{lang:'ru',locale:()=> 'ru-RU',tweak:x=>x},t:k=>k,tMon:x=>x,esc:String,optCat:()=> 'Игровые функции Windows',fmtBytes:String,
    call:method=>{calls.push(method);return new Promise(resolve=>pending.push({method,resolve}))}});
  const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
  vm.runInContext(source.slice(source.indexOf('let homeLoading='),source.indexOf('async function openRecommendation(reco){')),c);
  const first=c.loadHome(false),second=c.loadHome();
  assert.deepEqual(calls,['getWindowsTweaks','getMonitoring','getSessions','getCleanupItems']);
  for(const {method,resolve} of pending.splice(0))resolve(method==='getWindowsTweaks'?[tweak('A','Applied'),tweak('B')]:method==='getMonitoring'?{sections:[{level:'Good'}]}:[]);
  await Promise.all([first,second]);
  assert.equal(get('scoreVal').textContent,'65');assert.equal(get('scoreSub').textContent,'dash.beforeGame');
  calls.length=0;const tick=c.loadHome(false);assert.deepEqual(calls,['getMonitoring','getSessions']);
  for(const {method,resolve} of pending.splice(0))resolve(method==='getMonitoring'?{sections:[{level:'Good'}]}:[]);
  await tick;assert.equal(vm.runInContext('homeLoading',c),false);
});
test('all new dashboard translations resolve in RU and EN',()=>{
  const c=vm.createContext({window:{},document:{documentElement:{}},localStorage:{getItem:()=> 'ru',setItem(){}}});
  vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),c);
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const keys=[...new Set([...html.matchAll(/data-i18n(?:-aria)?="(dash\.[^"]+)"/g)].map(m=>m[1]))];
  assert.ok(keys.length>12);
  for(const lang of ['ru','en']){c.window.I18N.setLang(lang);for(const k of keys){const text=c.window.I18N.t(k);assert.notEqual(text,k);if(lang==='en')assert.doesNotMatch(text,/[А-Яа-яЁё]/);}}
});
test('removed weakest-category action has no markup, renderer, styles or translations',()=>{
  for(const file of ['index.html','app.js','app.css','i18n.js','home-dashboard.js']){
    const source=fs.readFileSync(path.join(root,file),'utf8');
    assert.doesNotMatch(source,/homeWeakest|home-weakest|dash\.weakest|function weakest\(/,file);
  }
  assert.equal(model.weakest,undefined);
});
test('radar labels share vertex angles and sit outside the full chart radius',()=>{
  const axes=model.radarAxes();
  assert.equal(axes.length,5);
  for(const [i,axis] of axes.entries()){
    const angle=-Math.PI/2+i*2*Math.PI/5;
    assert.ok(Math.abs(axis.x-Math.cos(angle))<1e-6);
    assert.ok(Math.abs(axis.y-Math.sin(angle))<1e-6);
    assert.equal(axis.align,i===0?'center':i<3?'left':'right');
  }
  const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',setAttribute(){},toggleAttribute(){}});return nodes.get(id);};
  const c=vm.createContext({HomeDashboard:model,document:{getElementById:get},esc:String,t:k=>k});
  vm.runInContext(source.slice(source.indexOf('function renderHomeRadar('),source.indexOf('function renderHomeMetrics(')),c);
  c.renderHomeRadar(Array.from({length:5},()=>({total:4,applied:4,ratio:1})));
  assert.equal((get('homeRadarLabels').innerHTML.match(/data-align=/g)||[]).length,5);
  assert.doesNotMatch(get('homeRadarLabels').innerHTML,/NaN|undefined/);
});
test('home recommendation action and setup profile title resolve without counts in both languages',()=>{
  const c=vm.createContext({window:{},document:{documentElement:{}},localStorage:{getItem:()=> 'ru',setItem(){}}});
  vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),c);
  for(const [lang,title,label] of [['ru','Профиль настройки','Посмотреть рекомендации'],['en','Setup profile','Review recommendations']]){
    c.window.I18N.setLang(lang);
    assert.equal(c.window.I18N.t('dash.setupProfile'),title);
    assert.equal(c.window.I18N.t('dash.review'),label);
  }
  const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
  assert.doesNotMatch(source,/dash\.reviewN/);
  assert.match(source,/review\.textContent=n\?t\('dash\.review'\)/);
});
test('score bars grow in height and fill by threshold; no score fills nothing',()=>{
  const bars=model.scoreBars(78,40);
  assert.equal(bars.length,40);assert.equal(bars[0].height,12);assert.equal(bars[39].height,100);for(let i=1;i<bars.length;i++)assert.ok(bars[i].height>bars[i-1].height);assert.ok(bars[20].height<45,"curve stays low on the left");
  assert.equal(bars.filter(b=>b.filled).length,31);assert.equal(bars[30].filled,true);assert.equal(bars[31].filled,false);
  assert.equal(model.scoreBars(100,40).every(b=>b.filled),true);assert.equal(model.scoreBars(2.4,40).some(b=>b.filled),false);
  for(const bad of [null,undefined,NaN,-1,101,'7'])assert.equal(model.scoreBars(bad,40).some(b=>b.filled),false);
  assert.equal(model.scoreBars(0,40).some(b=>b.filled),false);assert.equal(model.scoreBars(50,0).length,40);
});
test('hardware line uses only real monitoring fields',()=>{
  assert.deepEqual(model.hardwareLine({cpu:{name:' Ryzen 5 '},gpu:{name:'RTX'},ram:{totalGb:15.96}}).map(x=>[x.kind,x.text]),[['cpu','Ryzen 5'],['gpu','RTX'],['ram','16']]);
  assert.deepEqual(model.hardwareLine({cpu:{name:''},gpu:{},ram:{totalGb:0}}),[]);
  assert.deepEqual(model.hardwareLine(null),[]);
  assert.equal(model.hardwareLine({ram:{totalGb:'16'}}).length,0);
});
test('categories list their source categories with correct counts',()=>{
  const rows=[tweak('A','Applied'),tweak('B'),tweak('C'),tweak('D','Applied')];const src={A:'cpu',B:'cpu',C:'sys',D:'sys'};
  const r=model.summarize(rows,{sections:[{level:'Good'}]},()=>1,x=>src[x.id]);
  assert.deepEqual(JSON.parse(JSON.stringify(r.categories[1].sources)),[{key:'cpu',applied:1,total:2},{key:'sys',applied:1,total:2}]);
  assert.equal(r.categories[1].total,4);assert.deepEqual(r.categories[0].sources,[]);
  assert.equal(r.categories[1].sources.length,2);
});
