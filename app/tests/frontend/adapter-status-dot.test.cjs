const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('adapter status is an accessible dot, and only Up is green',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/suite-ui.js'),'utf8');
 const c=vm.createContext({tx:(key,ru)=>ru,t:key=>key,escAttr:s=>s.replace(/"/g,'&quot;')});
 vm.runInContext(source.slice(source.indexOf('function suiteAdapterState('),source.indexOf('function renderSuiteNetwork(')),c);
 assert.match(c.suiteAdapterStatus({status:'Up'}),/data-status="applied".*role="img".*aria-label="Подключён"/);
 for(const state of ['Down','Disabled','NotPresent',''])assert.doesNotMatch(c.suiteAdapterStatus({status:state}),/data-status="applied"/);
 assert.doesNotMatch(c.suiteAdapterStatus({status:'Up'}),/>Подключён</);
});
