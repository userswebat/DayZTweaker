(function(root){
  'use strict';
  const icons={
    home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',
    sliders:'<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    network:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4h.01"/>',
    chip:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4m-6 12v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>',
    monitor:'<path d="M2 12h4l3-8 5 16 3-8h5"/>',
    tools:'<g transform="matrix(-1 0 0 1 24 0)"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></g><path d="M3.3 20.7a1.8 1.8 0 0 1 0-2.5l3.6-3.6 2.5 2.5-3.6 3.6a1.8 1.8 0 0 1-2.5 0zM8.2 15.8l8.3-8.3M16.5 7.5l1-3 3.5-1.5-1.5 3.5z"/>',
    screen:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
    keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10"/>',
    chart:'<path d="M4 3v17h17M8 16v-5m5 5V6m5 10v-7"/>',
    log:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8m-8 5h8m-8 5h5"/>',
    settings:'<path d="M9.9 5L10.3 2.6L13.7 2.6L14.1 5L15.5 5.6L17.5 4.1L19.9 6.5L18.4 8.5L19 9.9L21.4 10.3L21.4 13.7L19 14.1L18.4 15.5L19.9 17.5L17.5 19.9L15.5 18.4L14.1 19L13.7 21.4L10.3 21.4L9.9 19L8.5 18.4L6.5 19.9L4.1 17.5L5.6 15.5L5 14.1L2.6 13.7L2.6 10.3L5 9.9L5.6 8.5L4.1 6.5L6.5 4.1L8.5 5.6Z"/><circle cx="12" cy="12" r="3.4"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    game:'<path d="M6 8h12l3 10-4 1-3-4h-4l-3 4-4-1zM7 10v4m-2-2h4m6-1h.01m3 2h.01"/>',
    shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    power:'<path d="M12 2v10M5.6 5.6a9 9 0 1 0 12.8 0"/>',
    presetReset:'<path d="M3 11a9 9 0 1 1 2.7 7M3 4v7h7"/>',
    presetGauge:'<path d="M20.4 15.5a9 9 0 1 1-3.8-11M12 12l8-8"/><circle cx="12" cy="12" r="2"/>',
    presetDefault:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/>',
    presetOptimal:'<path d="M11 3c.8 5 1.9 6.2 6.9 7-5 .8-6.1 2-6.9 7-.8-5-1.9-6.2-6.9-7 5-.8 6.1-2 6.9-7Z"/><path d="M18.6 14.6c.25 1.6.65 2 2.25 2.25-1.6.25-2 .65-2.25 2.25-.25-1.6-.65-2-2.25-2.25 1.6-.25 2-.65 2.25-2.25Z"/>',
    presetMax:'<path d="M13 2 4 13.5h6.2L9 22l9-12.2h-6.2z"/>',
    refresh:'<path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v4h-4"/>',
    trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    startup:'<path d="m12 3 8 9h-5v8H9v-8H4z"/>',
    apps:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    memory:'<path d="M2 7.5h20v2.6a1.1 1.1 0 0 0 0 2.2v2.7H2v-2.7a1.1 1.1 0 0 0 0-2.2z"/><path d="M4.2 9.6h2v3h-2zM7.6 9.6h2v3h-2zM11 9.6h2v3h-2zM14.4 9.6h2v3h-2zM17.8 9.6h2v3h-2z"/><path d="M3 15v2h8.4v-2M12.6 15v2H21v-2"/>',
    disk:'<path d="M3 14l3.3-7.6A2 2 0 0 1 8.1 5.2h7.8a2 2 0 0 1 1.8 1.2L21 14"/><rect x="2.5" y="14" width="19" height="5.8" rx="1.6"/><path d="M17.5 16.9h.01" stroke-width="2.6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
    paint:'<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h3a5 5 0 0 0 0-10z"/>',
    ads:'<path d="m3 9 13-5v16L3 15zM6 16l2 5m11-13 3-2m-3 8 3 2"/>'
  };
  const entry=(id,label,icon,route,extra={})=>({id,label,icon,route,disabled:false,...extra});
  const page=(id,label,icon,group,section)=>entry(id,label,icon,{kind:'page',page:['monitor','inGame','sessions'].includes(id)?'stats':id,section},{group});
  const primary=[page('home','nav.home','home'),
    page('optim','nav.optim','sliders','nav.group.system'),page('network','suite.network','network','nav.group.system'),
    page('maintenance','nav.maintenance','tools','nav.group.system'),
    page('monitor','nav.monitor','monitor','nav.group.system','monitor'),
    page('graphics','nav.graphics','screen','nav.group.game'),page('binds','nav.controls','keyboard','nav.group.game'),
    page('inGame','nav.inGame','game','nav.group.game','frametime'),page('sessions','nav.sessions','clock','nav.group.game','sessions')];
  const utility=[page('log','nav.log','log'),
    page('settings','settings.btn','settings'),entry('profile','profile.btn','user',{kind:'page',page:'profile'},{buttonId:'profileBtn',avatarId:'topAvatar',labelId:'topNick',preserveLabel:true})];
  utility.find(x=>x.id==='settings').buttonId='settingsBtn';
  const sections=(kind,items)=>items.map(([id,label,icon,group])=>entry(id,label,icon,{kind,section:id,page:kind==='opt'?'optim':kind},group?{group}:{}));
  const menus={primary,utility,
    stats:sections('stats',[['monitor','stats.tab.monitor','monitor'],['processes','suite.processes','apps']]),
    maintenance:sections('maintenance',[['__startup__','optspec.startup','startup'],['__power__','optspec.power','power'],['memory','suite.ram','memory'],['__clean__','optspec.clean','trash'],['__apps__','suite.apps','apps']]),
    network:sections('network',[['adapters','suite.adapters','network'],['dns','navigation.dns','sliders'],['diagnostics','suite.diagnostics','monitor']]),
    settings:sections('settings',[['general','suite.general','sliders'],['appearance','suite.appearance','paint'],['safety','suite.safety','shield'],['about','suite.about','info']]),
    opt:sections('opt',[['Игровые функции Windows','optcat.Игровые функции Windows','game','nav.opt.performance'],['CPU и планирование','optcat.CPU и планирование','chip','nav.opt.performance'],['Графика и ввод','optcat.Графика и ввод','screen','nav.opt.performance'],['Сеть','optcat.Сеть','network','nav.opt.performance'],['Система и питание','optcat.Система и питание','power','nav.opt.performance'],
      ['Приватность и телеметрия','optcat.Приватность и телеметрия','shield','nav.opt.background'],['Реклама и предложения','optcat.Реклама и предложения','ads','nav.opt.background'],['Службы и безопасность','optcat.Службы и безопасность','lock','nav.opt.background']])
  };
  // Deprecated: the area tabs are gone; kept only because suite-ui.js still calls it (wave 3 removes the callers).
  function areaForCategory(category){return category==='Реклама и предложения'?'ads':category==='Приватность и телеметрия'?'privacy':category==='Службы и безопасность'?'services':'performance';}
  function mainActive(item,state){const r=item.route;if(r.kind!=='page'||r.page!==state.page)return false;if(r.page!=='stats')return true;return item.id==='monitor'?!['frametime','sessions'].includes(state.stats):r.section===state.stats;}
  function svg(key){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]||icons.info}</svg>`;}
  function optimization(keys){return keys.map(id=>menus.opt.find(x=>x.id===id)||entry(id,'cat.other','info',{kind:'opt',section:id,page:'optim'}));}
  const mounts={
    primary:{host:'mainMenu',label:'nav.aria',variant:'primary'},utility:{host:'utilityMenu',label:'navigation.utilities',variant:'primary'},
    opt:{host:'optSide',label:'opt.h1'},
    stats:{host:'statsSide',label:'nav.monitor'},maintenance:{host:'maintenanceSide',label:'nav.maintenance'},
    network:{host:'networkMenu',label:'suite.network',orientation:'horizontal'},
    settings:{host:'settingsMenu',label:'settings.h1'}
  };
  const api={menus,mounts,icons,areaForCategory,mainActive,svg,optimization};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.MenuConfig=api;
})(typeof window==='object'?window:globalThis);
