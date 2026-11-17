const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/app.js'),'utf8');
function setup(call){
 const notices=[];const c=vm.createContext({notices,document:{getElementById(){return null}},call,t:k=>k,toast:(...args)=>notices.push(args),esc:s=>s,confirmModal(t,b,l,ok){ok();}});
 const a=source.indexOf('let _startupItems'),b=source.indexOf('// ===== Электропитание',a);
 assert.ok(a>=0&&b>a,'startup draft state must exist');
 vm.runInContext(source.slice(a,b),c);vm.runInContext('renderStartup=()=>{};syncStartupDraft=()=>{}',c);return c;
}
const run=(c,s)=>vm.runInContext(s,c);
test('startup draft reverses to clean and delete undo preserves toggle without writes',()=>{
 const calls=[],c=setup(async(...args)=>calls.push(args));run(c,"_startupItems=[{id:'a',enabled:true}];stageStartupEnabled('a',false);stageStartupDelete('a');stageStartupDelete('a')");
 assert.equal(run(c,"_startupDraft.get('a').enabled"),false);run(c,"stageStartupEnabled('a',true)");assert.equal(run(c,'_startupDraft.size'),0);assert.equal(calls.length,0);
});
for(const failure of ['throw','ok','success'])test(`startup partial ${failure} failure retains failed and later entries; busy and retry`,async()=>{
 let fail=true,release;const calls=[],c=setup(async(method,id)=>{calls.push([method,id]);if(id==='a')await new Promise(r=>release=r);if(id==='b'&&fail){if(failure==='throw')throw Error('failed');return {[failure]:false,message:'failed'};}return {ok:true};});
 run(c,"_startupReady=true;_startupItems=['a','b','c'].map(id=>({id,name:id.toUpperCase(),enabled:true}));for(const it of _startupItems)stageStartupEnabled(it.id,false)");
 const p=c.applyStartupDraft();await c.applyStartupDraft();run(c,"stageStartupDelete('c')");assert.equal(calls.length,1);assert.equal(run(c,"!!_startupDraft.get('c').delete"),false);release();await p;
 assert.equal(run(c,"_startupDraft.has('a')"),false);assert.equal(run(c,'_startupDraft.size'),2);assert.equal(c.notices.some(n=>n[1]==='success'),false);
 assert.equal(run(c,'_startupSaved'),1);assert.match(c.notices.at(-1)[0],/B: failed/);
 fail=false;await c.applyStartupDraft();assert.equal(run(c,'_startupDraft.size'),0);assert.deepEqual(calls.map(x=>x[1]),['a','b','b','c']);
});
test('startup refresh reconciles vanished and externally completed changes, load failure preserves pending',async()=>{
 let fail=false;const host={innerHTML:'',setAttribute(){}},c=setup(async()=>{if(fail)throw Error('offline');return [{id:'a',enabled:false},{id:'c',enabled:true}];});
 c.document.getElementById=()=>host;c.skeletonRows=()=>'loading';c.showStateError=()=>{host.innerHTML='load error'};
 run(c,"_startupItems=['a','b','c'].map(id=>({id,enabled:true}));for(const it of _startupItems)stageStartupEnabled(it.id,false)");await c.loadStartup();assert.equal(run(c,'_startupDraft.size'),1);assert.equal(run(c,"_startupDraft.has('c')"),true);
 host.innerHTML='existing rows';fail=true;await c.loadStartup();assert.equal(host.innerHTML,'existing rows');assert.equal(run(c,'_startupDraft.size'),1);assert.equal(run(c,'_startupLoading'),false);assert.equal(run(c,'_startupReady'),false);
});
test('startup deletion waits for confirmation after Apply and cancel retains draft',async()=>{
 const calls=[],c=setup(async(...args)=>{calls.push(args);return {ok:true}});let confirm;
 c.confirmModal=(title,body,label,ok,opts)=>{confirm={ok,opts}};
 run(c,"_startupReady=true;_startupItems=[{id:'a',name:'A',enabled:true}];stageStartupDelete('a')");assert.equal(calls.length,0);const p=c.applyStartupDraft();assert.equal(calls.length,0);confirm.opts.onCancel();await p;assert.equal(run(c,'_startupDraft.size'),1);
 const retry=c.applyStartupDraft();confirm.ok();await retry;assert.equal(calls[0][0],'deleteStartupItem');assert.equal(run(c,'_startupDraft.size'),0);
});
