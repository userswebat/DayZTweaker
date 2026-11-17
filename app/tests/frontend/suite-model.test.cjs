const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const model=require('../../src/DayZTweaker.App/wwwroot/suite-model.js');
test('memory never fabricates zero readings for unavailable or invalid totals',()=>{
 for(const data of [null,{totalBytes:0,availableBytes:0},{totalBytes:100,availableBytes:200},{totalBytes:100,availableBytes:null}])assert.equal(model.memory(data).percent,null);
 assert.deepEqual(model.memory({totalBytes:100,availableBytes:0}),{total:100,available:0,used:100,percent:100});
});
test('process search and sorting preserve source and unknown CPU measurements',()=>{
 const source={processes:[{id:1,name:'Browser',workingSetBytes:100,cpuPercent:null},{id:2,name:'Game',workingSetBytes:50,cpuPercent:0}]};
 assert.equal(model.processes(source,'','cpu')[0].id,2);assert.equal(model.processes(source,'browser')[0].id,1);assert.equal(source.processes[0].id,1);
});
test('process list initializes and refreshes in RU/EN without the removed controls',()=>{
 const root=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),source=fs.readFileSync(path.join(root,'suite-ui.js'),'utf8');
 const removed=['suiteProcessSearch','suiteProcessSort','suiteProcessSummary','procGameFocus'];
 const node=()=>({innerHTML:'',dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:()=>null,contains:()=>false});
 const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].filter(m=>!removed.includes(m[1])).map(m=>[m[1],node()]));
 let ready;const enhanced=[];
 const document={documentElement:node(),getElementById:id=>nodes[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(event,fn)=>{if(event==='DOMContentLoaded')ready=fn;}};
 const Dropdown={enhance:el=>{assert.ok(el,'dropdown target must exist');enhanced.push(el);}};
 const context=vm.createContext({document,window:{Dropdown},Dropdown,localStorage:{getItem:()=>null},matchMedia:()=>({addEventListener(){}}),
  SuiteModel:model,bridge:{},esc:String,escAttr:String,fmtBytes:x=>x+' B',call(){throw new Error('No native calls during rendering');}});
 vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),context);
 context.I18N=context.window.I18N;context.t=k=>context.I18N.t(k);
 vm.runInContext(source,context);ready();assert.deepEqual(enhanced,[nodes.suiteAdapter]);
 for(const lang of ['ru','en']){
  context.I18N.setLang(lang);
  vm.runInContext('suiteResource=null;suiteResourceBusy=true;',context);context.renderSuiteResources();
  assert.match(nodes.suiteProcessList.innerHTML,/suite-skeleton/);
  vm.runInContext("suiteResourceBusy=false;suiteResourceError='Read failed';",context);context.renderSuiteResources();
  assert.match(nodes.suiteProcessList.innerHTML,/data-suite-retry/);
  const buttons=Object.fromEntries(['loc','low','end'].map(action=>['[data-proc-'+action+']',[{dataset:{procLoc:'2',procLow:'2',procEnd:'2',procName:'DayZ'}}]]));
  nodes.suiteProcessList.querySelectorAll=selector=>buttons[selector]||[];
  vm.runInContext("suiteResource={totalBytes:100,availableBytes:50,processes:[{id:2,name:'DayZ',workingSetBytes:20,privateBytes:123,cpuPercent:null,isGame:true,canControl:true},{id:1,name:'Browser',workingSetBytes:80,privateBytes:456,cpuPercent:0,canControl:false}]};",context);
  context.renderSuiteResources();const rendered=nodes.suiteProcessList.innerHTML;
  assert.ok(rendered.indexOf('Browser')<rendered.indexOf('DayZ'),'default memory order and both processes remain');
  assert.match(rendered,/class="num">-<\/td>/);assert.match(rendered,/class="num">0%<\/td>/);
  const head=rendered.match(/<thead>(.*?)<\/thead>/)[1],rows=rendered.match(/<tbody>(.*?)<\/tbody>/)[1];
  assert.equal((head.match(/<th[ >]/g)||[]).length,6);
  assert.match(head,new RegExp('>'+ (lang==='ru'?'Память':'Memory')+'</th>'));
  assert.doesNotMatch(head,/Расположение|Location|Частная выделенная память|Private committed memory/);
  for(const row of rows.matchAll(/<tr[^>]*>(.*?)<\/tr>/g))assert.equal((row[1].match(/<td[ >]/g)||[]).length,6);
  assert.match(rendered,/123 B<\/td><td class="proc-actions"><span class="proc-action-group">/);
  assert.match(rendered,/456 B<\/td>/);
  assert.equal((nodes.suiteMemoryContent.innerHTML.match(/<th[ >]/g)||[]).length,4,'memory overview retains its compact table');
  for(const action of ['loc','low','end']){
   assert.match(rendered,new RegExp('data-proc-'+action+'="2"'));assert.doesNotMatch(rendered,new RegExp('data-proc-'+action+'="1"'));
   assert.equal(typeof buttons['[data-proc-'+action+']'][0].onclick,'function');
  }
  assert.doesNotMatch(rendered,/proc-game|data-proc-raise|procGameFocus|suiteProcessSummary|suiteProcessSearch|suiteProcessSort/);
  vm.runInContext('suiteResource.processes=[];',context);context.renderSuiteResources();
  assert.match(nodes.suiteProcessList.innerHTML,/class="empty"/);assert.doesNotMatch(nodes.suiteProcessList.innerHTML,/data-suite-reset-search/);
 }
});

test('cleanup totals include only selected categories from current preview',()=>{
 const result=model.cleanupSelection({items:[{id:'temp',bytes:100,fileCount:2},{id:'dumps',bytes:500,fileCount:1}]},new Set(['temp','not-in-preview']));
 assert.equal(result.bytes,100);assert.equal(result.files,2);
});
test('DNS timeouts never rank as fastest zero latency',()=>{
 assert.equal(model.rankDns([{id:'timeout',medianMs:null},{id:'good',medianMs:2}])[0].id,'good');
});
test('DNS requires explicit confirmation and escapes adapter labels',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/suite-ui.js'),'utf8');
 const fn=source.slice(source.indexOf('function suiteConfirmDns('),source.indexOf('async function loadReviewedCleanup'));
 let confirmation,calls=[];
 const context=vm.createContext({suiteDns:[{id:'cloudflare',name:'Cloudflare',servers:['1.1.1.1']}],suiteNetworkBusy:false,bridge:{},t:x=>x,
  esc:x=>String(x).replaceAll('<','&lt;').replaceAll('>','&gt;'),confirmModal:(title,body,label,run)=>confirmation={body,run},
  call:async(...args)=>calls.push(args),toast(){},renderSuiteNetwork(){},loadSuiteNetwork(){}});
 vm.runInContext(fn,context);context.suiteConfirmDns({id:'adapter',name:'<img src=x>'},'cloudflare');assert.equal(calls.length,0);assert.doesNotMatch(confirmation.body,/<img/);
 await confirmation.run();assert.equal(calls[0][0],'applyNetworkDns');assert.equal(calls[0][1],'adapter');
});
test('cleanup waits for confirmation and submits only reviewed selected category IDs',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/suite-ui.js'),'utf8');
 const fn=source.slice(source.indexOf('function executeSuiteCleanup('),source.indexOf('async function loadInstalledApps'));
 let confirmation,calls=[];
 const context=vm.createContext({SuiteModel:model,suiteCleanup:{token:'review-token',items:[{id:'temp',bytes:100,fileCount:1},{id:'dumps',bytes:500,fileCount:2}]},suiteCleanSelected:new Set(['temp']),suiteCleanupBusy:false,bridge:{},
  t:x=>x,fmtBytes:String,suiteFileCount:n=>String(n),confirmModal:(title,body,label,run)=>confirmation=run,renderReviewedCleanup(){},loadReviewedCleanup(){},toast(){},
  call:async(...args)=>{calls.push(args);return {deletedBytes:100,skippedFiles:0};}});
 vm.runInContext(fn,context);context.executeSuiteCleanup();assert.equal(calls.length,0);assert.equal(typeof confirmation,'function');
 await confirmation();assert.deepEqual(Array.from(calls[0]),['executeReviewedCleanup','review-token','["temp"]']);
});
test('all suite static and literal dynamic translations resolve in RU and EN',()=>{
 const root=path.join(__dirname,'../../src/DayZTweaker.App/wwwroot');
 const code=fs.readFileSync(path.join(root,'i18n.js'),'utf8');const context=vm.createContext({window:{},document:{documentElement:{}},localStorage:{getItem:()=>null,setItem(){}}});vm.runInContext(code,context);
 const files=['index.html','suite-ui.js','maintenance-ui.js'],keys=new Set();
 for(const file of files){const text=fs.readFileSync(path.join(root,file),'utf8');for(const match of text.matchAll(/(?:['"])(suite\.[\w]+)(?:['"])/g))keys.add(match[1]);}
 assert.ok(keys.size>50);
 for(const lang of ['ru','en']){context.window.I18N.setLang(lang);for(const key of keys){assert.notEqual(context.window.I18N.t(key),key,key);if(lang==='en')assert.doesNotMatch(context.window.I18N.t(key),/[А-Яа-яЁё]/,key);}}
});
test('adapter options: label is the name, sub carries status then description; an empty list stays empty',()=>{
 const list=[{id:'a',name:'Ethernet',description:'Realtek PCIe',status:'Up'},{id:'b',name:'Wi-Fi',description:'Wi-Fi',status:'Down'},{id:'',name:'bad'},null,{id:'c',name:'',description:'',status:'Weird'}];
 const r=model.adapterOptions(list,a=>a.status==='Up'?'Connected':a.status==='Down'?'Disconnected':a.status);
 assert.deepEqual(r.map(o=>[o.value,o.label,o.sub]),[['a','Ethernet','Connected \u00b7 Realtek PCIe'],['b','Wi-Fi','Disconnected'],['c','c','Weird']]);
 assert.deepEqual(model.adapterOptions([]),[]);assert.deepEqual(model.adapterOptions(null),[]);
 assert.equal(model.adapterOptions([{id:'x',name:'N',status:'Up'}])[0].sub,'Up');
});
test('network render passes sub text through data-sub and shows the empty state with a refresh action',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/suite-ui.js'),'utf8');
 assert.match(source,/data-sub="\$\{escAttr\(o\.sub\)\}"/);assert.match(source,/net\.noActiveTitle/);assert.match(source,/data-suite-empty-refresh/);
 assert.doesNotMatch(source,/\$\{esc\(a\.name\)\} - \$\{esc\(a\.status\)\}/);
});
