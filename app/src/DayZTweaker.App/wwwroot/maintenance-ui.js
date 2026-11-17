let _maintenanceSection='__startup__';
function buildMaintenanceSide(){if(typeof navigationRender==='function')navigationRender('maintenance');}
function selectMaintenance(key){
  if(key!=='memory'&&!OPT_SPECIAL.some(x=>x[0]===key))return;
  const changed=_maintenanceSection!==key;
  _maintenanceSection=key;
  const host=document.getElementById('maintenanceContent');
  [['optStartupView',OPT_STARTUP_KEY],['optPowerView',OPT_POWER_KEY],['statsMemoryView','memory'],['optCleanView',OPT_CLEAN_KEY],['optAppsView','__apps__']].forEach(([id,k])=>{
    const el=document.getElementById(id);if(el.parentElement!==host)host.appendChild(el);el.style.display=k===key?'':'none';
  });
  buildMaintenanceSide();
  if(changed){const page=document.getElementById('maintenance');if(page)page.scrollTop=0;}   // смена подраздела - страница в начало (12.4)
  if(changed){const pane=document.getElementById(key===OPT_STARTUP_KEY?'startupList':key===OPT_POWER_KEY?'powerContent':key===OPT_CLEAN_KEY?'cleanList':'suiteAppsList');if(pane)pane.scrollTop=0;}
  if(key===OPT_STARTUP_KEY)loadStartup();else if(key===OPT_POWER_KEY)loadPower();else if(key==='memory')loadSuiteResources();else if(key===OPT_CLEAN_KEY)loadReviewedCleanup();else loadInstalledApps();
  if(typeof syncMemoryPoller==='function')syncMemoryPoller();
}
document.addEventListener('DOMContentLoaded',buildMaintenanceSide);
