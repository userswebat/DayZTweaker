const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('summary shows five applies and three reverts, then hides zero rows',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/app.js'),'utf8');
  const nodes=Object.fromEntries(['optWillApply','optWillApplyText','optWillRevert','optWillRevertText'].map(id=>[id,{}]));
  const start=source.indexOf('function renderOptPending('),end=source.indexOf('// ---- updateOptSelInfo block ----',start);
  assert.ok(start>=0&&end>start);
  const context=vm.createContext({document:{getElementById:id=>nodes[id]},t:key=>key+' {n}'});
  vm.runInContext(source.slice(start,end),context);
  context.renderOptPending([...Array(5).fill({kind:'apply'}),...Array(3).fill({kind:'revert'})]);
  assert.equal(nodes.optWillApply.hidden,false);assert.equal(nodes.optWillApplyText.textContent,'opt.willApply 5');
  assert.equal(nodes.optWillRevert.hidden,false);assert.equal(nodes.optWillRevertText.textContent,'opt.willRevert 3');
  context.renderOptPending([{kind:'apply'}]);assert.equal(nodes.optWillRevert.hidden,true);
  context.renderOptPending([]);assert.equal(nodes.optWillApply.hidden,true);assert.equal(nodes.optWillRevert.hidden,true);
});
