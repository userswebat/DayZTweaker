const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const maintenanceSource=fs.readFileSync(path.join(__dirname,'../../src/DayZTweaker.App/wwwroot/maintenance-ui.js'),'utf8');
const source = fs.readFileSync(path.join(__dirname, '../../src/DayZTweaker.App/wwwroot/app.js'), 'utf8');
const cases = [
  ...[['tweaks','new','optim'],['startup','__startup__','startupList'],['power','__power__','powerContent'],['cleanup','__clean__','cleanList']].map(([section,key,id])=>({name:(section==='tweaks'?'optimization ':'maintenance ')+section,state:section==='tweaks'?'_optSection':'_maintenanceSection',fn:section==='tweaks'?'selectOptSection':'selectMaintenance',start:section==='tweaks'?'function selectOptSection(key){':'function selectMaintenance(key){',end:section==='tweaks'?'function applyOptCatFilter(){':'document.addEventListener(',id,key,maintenance:section!=='tweaks'})),
  { name: 'statistics', state: '_statsSection', fn: 'selectStatsSection', start: 'function selectStatsSection(key){', end: 'async function loadStats(){', id: 'stats' }
];

for (const item of cases) {
  for (const changed of [true, false]) {
    test(`${item.name} ${changed ? 'opens a different section at the top' : 'preserves position when refreshing the same section'}`, () => {
      const pane = { scrollTop: 88 };
      const context = vm.createContext({
        [item.state]: changed?'old':(item.key||'new'),
        document: {
          getElementById: id => id===item.id?pane:({ style: {},appendChild(){},classList:{contains:()=>true} }),
          querySelectorAll: () => [],
          querySelector: selector => selector === item.pane ? pane : null
        },
        OPT_SPECIAL:[['__startup__'],['__power__'],['__clean__']],
        OPT_STARTUP_KEY: '__startup__', OPT_POWER_KEY: '__power__', OPT_CLEAN_KEY: '__clean__',
        matchMedia:()=>({matches:true,addEventListener(){}}),
        ...Object.fromEntries(['buildMaintenanceSide','buildStatsSide','applyOptCatFilter', 'loadStartup', 'loadPower', 'loadClean','loadReviewedCleanup','loadInstalledApps',
          'initFpsOverlayCard', 'renderFpsExtra', 'refreshFpsLive', 'loadSessions', 'refreshStats'].map(name => [name, () => {}]))
      });
      const selectedSource=item.maintenance?maintenanceSource:source;
      const functionSource = selectedSource.slice(selectedSource.indexOf(item.start), selectedSource.indexOf(item.end));
      vm.runInContext(functionSource + `\n${item.fn}('${item.key||'new'}');`, context);
      assert.equal(pane.scrollTop, changed ? 0 : 88);
    });
  }
}
