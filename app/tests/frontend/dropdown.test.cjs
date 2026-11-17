const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const dd=require(path.join(root,'dropdown.js')),u=dd.util;
const opts=labels=>labels.map((l,i)=>typeof l==='string'?{value:String(i),label:l}:{value:String(i),...l});
const all=o=>o.map((_,i)=>i);

test('public API matches ui-spec 12.5.1',()=>{
  assert.equal(typeof dd.enhance,'function');assert.equal(typeof dd.create,'function');
});
test('search appears only above 10 options unless forced',()=>{
  assert.equal(u.shouldSearch('auto',10),false);assert.equal(u.shouldSearch('auto',11),true);
  assert.equal(u.shouldSearch(false,50),false);assert.equal(u.shouldSearch(true,2),true);assert.equal(u.shouldSearch(undefined,30),true);
});
test('filter matches label and sub text case-insensitively and keeps order',()=>{
  const o=opts([{label:'Ethernet',sub:'Realtek'},{label:'Wi-Fi',sub:'Intel'},{label:'Loopback'}]);
  assert.deepEqual(u.filterOptions(o,'WI'),[1]);assert.deepEqual(u.filterOptions(o,'real'),[0]);
  assert.deepEqual(u.filterOptions(o,'  '),[0,1,2]);assert.deepEqual(u.filterOptions(o,'zzz'),[]);
});
test('arrow navigation skips disabled options and does not wrap',()=>{
  const o=opts(['a',{label:'b',disabled:true},'c']),l=all(o);
  assert.equal(u.step(o,l,0,1),2);assert.equal(u.step(o,l,2,1),2);assert.equal(u.step(o,l,2,-1),0);assert.equal(u.step(o,l,0,-1),0);
  assert.equal(u.edge(o,l,false),0);assert.equal(u.edge(o,l,true),2);
  assert.equal(u.edge(opts([{label:'x',disabled:true}]),[0],false),-1);
});
test('PageUp/PageDown move by 8 and clamp to enabled edges',()=>{
  const o=opts(Array.from({length:20},(_,i)=>String(i))),l=all(o);
  assert.equal(u.page(o,l,0,1),8);assert.equal(u.page(o,l,15,1),19);assert.equal(u.page(o,l,3,-1),0);assert.equal(u.page(o,l,-1,1),7);
  const d=opts(Array.from({length:12},(_,i)=>i===8?{label:'x',disabled:true}:String(i)));
  assert.equal(u.page(d,all(d),0,1),7);
});
test('typeahead finds by first letters and cycles on a repeated letter',()=>{
  const o=opts(['Apple','Avocado','Banana',{label:'Blue',disabled:true},'Cherry']),l=all(o);
  assert.equal(u.typeahead(o,l,0,'b'),2);assert.equal(u.typeahead(o,l,0,'av'),1);
  assert.equal(u.typeahead(o,l,0,'a'),1);assert.equal(u.typeahead(o,l,1,'a'),0);assert.equal(u.typeahead(o,l,0,'aa'),1);
  assert.equal(u.typeahead(o,l,0,'bl'),-1);assert.equal(u.typeahead(o,l,0,'q'),-1);assert.equal(u.typeahead(o,l,0,''),-1);
});
test('placement opens down when it fits, up when there is more room above, and always inside the window',()=>{
  const a=(top,h=32)=>({left:100,top,bottom:top+h,right:400,width:300});
  let p=u.place({anchor:a(100),vw:1000,vh:640,height:200,width:300});
  assert.equal(p.dir,'down');assert.equal(p.top,136);
  p=u.place({anchor:a(560),vw:1000,vh:640,height:300,width:300});
  assert.equal(p.dir,'up');assert.ok(p.top>=0&&p.top+Math.min(300,p.maxHeight)<=560-4+0.001);
  p=u.place({anchor:a(60),vw:1000,vh:200,height:300,width:300});
  assert.equal(p.dir,'down');assert.ok(p.maxHeight<=200-92-8);
  p=u.place({anchor:{left:900,top:10,bottom:42,right:960,width:60},vw:1000,vh:640,height:100,width:300});
  assert.equal(p.left,1000-8-300);
  p=u.place({anchor:a(10),vw:1000,vh:640,height:9999,width:300,cap:320});assert.equal(p.maxHeight,320);
});

test('component keeps the contract: roles, classes, change event and observer in the source',()=>{
  const src=fs.readFileSync(path.join(root,'dropdown.js'),'utf8');
  for(const s of ["role:'combobox'","'aria-haspopup':'listbox'",'aria-expanded','aria-controls','aria-activedescendant',"role:'listbox'","role:'option'",'aria-selected',
    "role:'status'",'MutationObserver',"new Event('change'",'hidden=true','tabIndex=-1','.dd-opt','dd-trigger','dd-pop','dd-search','dd-sub','dd-empty'])
    assert.ok(src.includes(s),s);
  assert.doesNotMatch(src,/alert\(/);
});
test('stylesheet uses app tokens only (no raw colors) and thin scrollbars come from the global rule',()=>{
  const css=fs.readFileSync(path.join(root,'dropdown.css'),'utf8');
  assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b|rgba?\(/i);assert.doesNotMatch(css,/scrollbar-(width|color)/);
  for(const s of ['.dd-trigger','.dd-pop','.dd-opt','.dd-sub','.dd-empty','max-width:100%','prefers-reduced-motion'])assert.ok(css.includes(s),s);
});
