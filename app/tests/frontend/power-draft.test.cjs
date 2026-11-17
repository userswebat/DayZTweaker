const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/app.js'),'utf8');
function setup(call){const a=source.indexOf('let _powerSchemes'),b=source.indexOf('// ===== Очистка',a),notices=[],c=vm.createContext({notices,document:{getElementById(){return null}},call,toast:(...args)=>notices.push(args),t:k=>k});vm.runInContext(source.slice(a,b),c);vm.runInContext('syncPowerDraft=()=>{};renderPowerSchemes=()=>{}',c);return c;}
const run=(c,s)=>vm.runInContext(s,c);
test('scheme Apply activates the drafted plan once and clears the draft',async()=>{
 const calls=[],c=setup(async(...args)=>{calls.push(args);return {ok:true}});
 run(c,"_powerDraftScheme='new';_powerSchemes=[{guid:'new',active:false},{guid:'old',active:true}]");
 await c.applyPowerDraft();
 assert.deepEqual(calls,[['setPowerScheme','new']]);
 assert.equal(run(c,'_powerDraftScheme'),null);
 assert.equal(run(c,"_powerSchemes.find(s=>s.guid==='new').active"),true);
 assert.equal(run(c,"_powerSchemes.find(s=>s.guid==='old').active"),false);
 assert.equal(c.notices.some(n=>n[1]==='success'),true);
});
test('scheme Apply is a no-op without a drafted plan or while busy',async()=>{
 const calls=[],c=setup(async(...args)=>{calls.push(args);return {ok:true}});
 run(c,"_powerDraftScheme=null");await c.applyPowerDraft();
 run(c,"_powerBusy=true;_powerDraftScheme='x';_powerSchemes=[{guid:'x'}]");await c.applyPowerDraft();
 assert.equal(calls.length,0);
});
