const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/app.js'),'utf8');
function helpers(){const context=vm.createContext({});const start=source.indexOf('function backupPage(');assert.ok(start>=0,'pagination helpers missing');vm.runInContext(source.slice(start,source.indexOf('function renderBackups(',start)),context);return context;}
test('all restore points remain reachable once through pages',()=>{const {backupPage}=helpers();const records=Array.from({length:37},(_,seq)=>({seq}));const seen=[];for(let page=0;page<13;page++){const result=backupPage(records,page,3);seen.push(...result.items.map(x=>x.seq));assert.ok(result.items.length<=3);}assert.deepEqual(seen,records.map(x=>x.seq));});
test('page is clamped after resize or a shorter refreshed history',()=>{const {backupPage}=helpers();const records=[1,2,3,4,5];let result=backupPage(records,9,2);assert.equal(result.page,2);assert.deepEqual([...result.items],[5]);result=backupPage(records,2,5);assert.equal(result.page,0);assert.deepEqual([...result.items],records);const empty=backupPage([],99,0);assert.equal(empty.page,0);assert.equal(empty.pages,1);assert.equal(empty.items.length,0);});
test('row count uses available height and preserves a usable minimum',()=>{const {backupRowsForHeight}=helpers();assert.equal(backupRowsForHeight(54),1);assert.equal(backupRowsForHeight(116),2);assert.equal(backupRowsForHeight(180),3);assert.equal(backupRowsForHeight(0),1);assert.equal(backupRowsForHeight(NaN),1);});

test('real pager renders only fitting rows and navigates cached history without new system reads',async()=>{
  const elements=new Map();class Element{constructor(){this.children=[];this.clientHeight=116;this.hidden=false;this.disabled=false;this.textContent='';}set innerHTML(s){this.children=[];}appendChild(x){this.children.push(x)}setAttribute(){}removeAttribute(){}}
  const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};let calls=0;
  const context=vm.createContext({document:{getElementById:get,createElement:()=>new Element()},window:{addEventListener(){}},getComputedStyle:()=>({getPropertyValue:()=> '54px'}),t:key=>key==='backup.page'?'{page} of {total}':key,backupRow:item=>({seq:item.seq}),call:async()=>{calls++;return Array.from({length:37},(_,seq)=>({seq}))}});
  const start=source.indexOf('let _backupItems=');vm.runInContext(source.slice(start,source.indexOf('const RP_IC=',start)),context);
  context.initBackupPager();await context.loadBackups();
  assert.deepEqual(get('backupList').children.map(x=>x.seq),[0,1]);assert.equal(get('backupPrev').disabled,true);assert.equal(get('backupNext').disabled,false);
  get('backupNext').onclick();assert.deepEqual(get('backupList').children.map(x=>x.seq),[2,3]);
  await context.loadBackups(true);assert.equal(calls,1);assert.equal(get('backupPageInfo').textContent,'2 of 19');
  get('backupList').clientHeight=0;context.renderBackups();assert.deepEqual(get('backupList').children.map(x=>x.seq),[2,3],'hidden page keeps its current view');
  get('backupList').clientHeight=54;context.renderBackups();assert.equal(get('backupList').children.length,1);
});
