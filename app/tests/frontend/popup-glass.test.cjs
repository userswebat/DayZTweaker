const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
test('all shared popup surfaces use one glass material with opaque accessibility fallbacks',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/href="popup-glass\.css\?v=/);
  assert.match(html,/data-popup-glass="true"/);
  const css=fs.readFileSync(path.join(root,'popup-glass.css'),'utf8');
  for(const selector of ['.modal','.dd-pop','.opt-tooltip','.toast','.app-sidebar'])assert.ok(css.includes(selector),selector);
  assert.match(css,/background:var\(--surface-solid\)/);
  assert.match(css,/background:var\(--popup-glass\)/);
  assert.match(css,/backdrop-filter:var\(--popup-filter\)/);
  assert.match(css,/@supports/);
  assert.match(css,/prefers-reduced-transparency:reduce/);
  assert.match(css,/forced-colors:active/);
});
