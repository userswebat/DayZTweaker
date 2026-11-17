const NavigationApp={
  // One scroll per page (12.4): the page root is saved separately; only the allowed nested scrollers are listed here.
  SCROLL_SELECTOR:'.suite-table-wrap,.opt-changes,.opt-side,.suite-side,.aj-list',
  scrolls:new Map(),
  lastMonitorSection:'monitor',
  state(){return {page:document.querySelector('.page.active')?.id||'home',stats:_statsSection};},
  // Current sub-section of a page (used as the scroll-position key).
  sectionOf(page){
    return page==='optim'?_optSection:page==='stats'?_statsSection:page==='maintenance'?_maintenanceSection
      :page==='network'?suiteNetworkSection:page==='settings'?suiteSettingsSection:'';
  },
  render(key,available){
    const mount=MenuConfig.mounts[key];if(!mount)return;
    const host=document.getElementById(mount.host);if(!host)return;
    let items=MenuConfig.menus[key],active,label=mount.label;
    if(key==='opt'){
      const keys=available||[...new Set((_tweakSource||[]).map(optCat))];
      const ordered=[...OPTCATS.filter(k=>keys.includes(k)),...keys.filter(k=>!OPTCATS.includes(k))];
      const summary=OptimizationDashboard.summarize(_optDataReady?_tweakSource:null,optCat);
      // One column, all categories (the former area tabs are gone).
      items=MenuConfig.optimization(ordered).map(x=>{
        const stat=summary.categories.get(x.id);return {...x,badge:stat?.total?`${stat.applied}/${stat.total}`:'-',progress:stat?.total?stat.applied/stat.total*100:0};
      });active=_optCat;
    }else if(key==='stats'){
      items=suiteIsMonitor()?items:[];active=_statsSection;
    }
    else if(key==='maintenance')active=_maintenanceSection;
    else if(key==='network')active=suiteNetworkSection;
    else if(key==='settings')active=suiteSettingsSection;
    if(!NavigationViews[key])NavigationViews[key]=new NavigationMenu(host,{...mount,items:[],translate:t,icon:MenuConfig.svg,onSelect:item=>this.activate(item)});
    NavigationViews[key].options.label=label;
    NavigationViews[key].update(items,active);
  },
  sync(){
    const state=this.state();
    if(MenuConfig.menus.stats.some(item=>item.id===state.stats))this.lastMonitorSection=state.stats;
    NavigationViews.primary.update(MenuConfig.menus.primary,item=>MenuConfig.mainActive(item,state));
    NavigationViews.utility.update(MenuConfig.menus.utility,item=>MenuConfig.mainActive(item,state));
    syncLangButton();for(const key of ['opt','stats','maintenance','network','settings'])this.render(key);
    if(this.sidebar)this.applyNav();
  },

  // ---- 4.5 unsaved changes ----
  // Sources are the existing section states: optimization switches (optPending), graphics (_orig), binds (dirty).
  unsaved(page){
    const click=id=>async()=>{const button=document.getElementById(id);if(button&&typeof button.onclick==='function')await button.onclick.call(button);};
    if(page==='optim'&&typeof optPending==='function'){
      const switches=[...document.querySelectorAll('#winTweaks .sw[data-id]')];
      const count=switches.filter(sw=>!sw.classList.contains('disabled')&&optPending(sw.classList.contains('on'),sw.dataset.applied,sw.dataset.canRestore==='true')).length;
      return {count,label:'nav.optim',apply:click('btnApplyTweaks'),discard:async()=>{
        switches.forEach(sw=>sw.classList.toggle('on',sw.dataset.applied==='Applied'));
        if(typeof optSetPreset==='function')optSetPreset(null);
        if(typeof updateOptSelInfo==='function')updateOptSelInfo();
      }};
    }
    if(page==='graphics'&&typeof GFX!=='undefined'){
      const count=GFX.filter(s=>s._orig!==undefined&&s.value!==s._orig).length;
      return {count,label:'nav.graphics',apply:click('gfxApply'),discard:async()=>{
        GFX.forEach((s,idx)=>{
          if(s._orig===undefined||s.value===s._orig)return;
          const input=document.getElementById('gr'+idx);if(!input)return;
          input.value=valToStep(s,s._orig);input.dispatchEvent(new Event('input'));
        });
      }};
    }
    if(page==='binds'&&typeof dirty!=='undefined'){
      return {count:dirty.size,label:'nav.controls',apply:click('bSave'),discard:async()=>{await loadBinds();}};
    }
    return {count:0};
  },
  confirmLeave(info){
    return new Promise(resolve=>{
      const doc=document,make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
      const back=make('div','modal-back'),modal=make('div','modal nav-guard');
      modal.setAttribute('role','alertdialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','navGuardTitle');modal.setAttribute('aria-describedby','navGuardBody');
      const title=make('h3','',t('nav.guard.title')),body=make('p','',t('nav.guard.body').replace('{section}',t(info.label)).replace('{n}',String(info.count)));
      title.id='navGuardTitle';body.id='navGuardBody';
      const acts=make('div','acts'),stay=make('button','bbtn',t('nav.guard.stay')),discard=make('button','bbtn ghost',t('nav.guard.discard')),apply=make('button','bbtn primary',t('nav.guard.apply'));
      for(const b of [stay,discard,apply])b.type='button';
      // data-act="cancel" is what enhanceModal closes on Escape: Escape means "stay".
      stay.dataset.act='cancel';discard.dataset.act='discard';apply.dataset.act='ok';
      acts.append(stay,discard,apply);modal.append(title,body,acts);back.appendChild(modal);
      let closed=false;const close=value=>{if(closed)return;closed=true;back.remove();resolve(value);};
      stay.onclick=()=>close('stay');discard.onclick=()=>close('discard');apply.onclick=()=>close('apply');
      back.onclick=event=>{if(event.target===back)close('stay');};
      doc.body.appendChild(back);requestAnimationFrame(()=>back.classList.add('show'));
    });
  },
  // true: navigation may continue. false: the user stayed, or applying did not finish.
  async guard(route){
    const from=this.state().page,to=route.page;
    if(route.kind==='language'||!to||to===from)return true;
    const info=this.unsaved(from);if(!info.count)return true;
    const choice=await this.confirmLeave(info);
    if(choice==='stay')return false;
    if(choice==='discard'){await info.discard();return true;}
    try{await info.apply();}catch{return false;}
    return this.unsaved(from).count===0;
  },

  // ---- 4.4 scroll positions ----
  scrollKey(page){return page+':'+this.sectionOf(page);},
  saveScroll(page){
    const root=document.getElementById(page);if(!root)return;
    const list=[root,...root.querySelectorAll(this.SCROLL_SELECTOR)].filter(el=>el.scrollTop>0).map(el=>[el,el.scrollTop]);
    this.scrolls.set(this.scrollKey(page),list);
  },
  restoreScroll(page){
    const list=this.scrolls.get(this.scrollKey(page))||[];if(!list.length)return;
    const apply=entries=>{for(const [el,top] of entries)el.scrollTop=top;};
    requestAnimationFrame(()=>{
      apply(list);
      // Content that loads asynchronously may not be tall enough yet: retry once, only for areas the user has not moved.
      const late=list.filter(([el,top])=>Math.abs(el.scrollTop-top)>1&&el.scrollTop===0);
      if(late.length)setTimeout(()=>apply(late.filter(([el])=>el.scrollTop===0)),300);
    });
  },

  async activate(item){
    const trigger=document.activeElement;
    try{
      const route=item.route;let key=route.section;
      if(route.kind==='language'){await applyLang(I18N.lang==='ru'?'en':'ru');this.sync();return;}
      if(!await this.guard(route)){setTimeout(()=>{try{trigger?.focus?.({preventScroll:true});}catch{}},0);return;}
      const from=this.state().page,pageChange=route.page&&route.page!==from,sectionBefore=this.sectionOf(route.page);
      // Only the main Monitoring sidebar item (a page link) reopens a remembered subsection.
      // The in-page "Датчики" sub-tab shares id 'monitor' but is a stats route and must use its own target.
      if(item.id==='monitor'&&route.kind==='page')key=this.lastMonitorSection;
      const statsChange=route.kind==='page'&&route.page==='stats'&&key&&key!==sectionBefore;
      if(pageChange||statsChange)this.saveScroll(from);
      if(route.kind==='page'){
        if(key)selectStatsSection(key);showPage(route.page);if(route.page==='profile')loadProfile();
      }else if(route.kind==='opt')selectOptSection(key);
      else if(route.kind==='stats')selectStatsSection(key);
      else if(route.kind==='maintenance')selectMaintenance(key);
      else if(route.kind==='network'){suiteNetworkSection=key;renderSuiteNetwork();}
      else if(route.kind==='settings')suiteSettingsTab(key);
      this.sync();if(route.kind==='page'){this.closeDrawer(false);this.collapseAfterNavigation();
        // Фокус не должен оставаться на удалённом/свёрнутом элементе: после перехода - на заголовок страницы.
        const cur=document.activeElement;if(!cur||cur===document.body||this.sidebar.contains(cur)){const h=document.querySelector('.page.active h1');if(h){h.tabIndex=-1;try{h.focus({preventScroll:true});}catch{}}}}
      // A different sub-section starts at the top of the page; coming back to a page restores its position.
      if(route.kind!=='page'&&route.kind!=='language'&&sectionBefore!==this.sectionOf(route.page)){const root=document.getElementById(route.page);if(root)root.scrollTop=0;}
      if((pageChange||statsChange)&&route.kind==='page')this.restoreScroll(route.page);
    }catch(error){toast(error.message,'error');}
  },

  // ---- Sidebar: rail / open over the content (hover, focus) / layer (<=760px) ----
  OPEN_DELAY:80,CLOSE_DELAY:300,
  drawerOpen(){return this.sidebar?.dataset.drawerOpen==='true';},
  dialogOpen(){return !!document.querySelector?.('.modal-back');},
  // The rail always reserves 56px; the panel and drawer show labels over the content.
  applyNav(){
    const layer=this.drawerOpen(),tiny=!!this.tiny?.matches;
    if(layer||tiny||this.dialogOpen())this.expanded=false;
    const open=!!this.expanded;
    this.app.dataset.navOpen=String(open);
    this.sidebar.dataset.look=layer||tiny||open?'panel':'rail';
    if(open)this.sidebar.dataset.open='true';else delete this.sidebar.dataset.open;
  },
  clearTimers(){clearTimeout(this.openTimer);clearTimeout(this.closeTimer);this.openTimer=this.closeTimer=0;},
  canExpand(){return !this.drawerOpen()&&!this.tiny.matches&&!this.dialogOpen();},
  expand(){if(!this.canExpand()||this.expanded)return;this.clearTimers();this.expanded=true;this.applyNav();},
  // restore: where the focus goes when the menu closes by Escape (the element focused before entering, else the page heading).
  collapse({restore=false}={}){
    this.clearTimers();const was=this.expanded;this.expanded=false;if(was||this.sidebar.dataset.look==='panel')this.applyNav();
    if(restore&&was){
      let target=this.prevFocus&&this.prevFocus.isConnected&&!this.sidebar.contains(this.prevFocus)?this.prevFocus:document.querySelector('.page.active h1');
      if(target){if(!target.matches?.('button,a,input,select,textarea,[tabindex]'))target.tabIndex=-1;try{target.focus({preventScroll:true});}catch{}}
    }
  },
  // Pointer: 120 ms to open (a fly-by does not open it), 350 ms to close; the strip next to the open sidebar counts as inside.
  pointerEnter(event){
    if(event.pointerType==='touch')return;
    this.hover=true;clearTimeout(this.closeTimer);this.closeTimer=0;
    if(this.expanded||this.suppress||!this.canExpand())return;
    clearTimeout(this.openTimer);this.openTimer=setTimeout(()=>this.expand(),this.OPEN_DELAY);
  },
  pointerLeave(event){
    if(event.pointerType==='touch')return;
    this.hover=false;this.suppress=false;clearTimeout(this.openTimer);this.openTimer=0;
    if(!this.expanded)return;
    if(this.focusInside())return;
    clearTimeout(this.closeTimer);this.closeTimer=setTimeout(()=>{this.closeTimer=0;if(!this.hover&&!this.focusInside())this.collapse();},this.CLOSE_DELAY);
  },
  focusInside(){const el=document.activeElement;return !!el&&this.sidebar.contains(el)&&!!el.matches?.(':focus-visible');},
  // A click on a page item collapses the menu at once; it does not reopen until the pointer has left and returned.
  collapseAfterNavigation(){this.suppress=!!this.hover;this.collapse();},
  loadVersion(){
    const el=document.getElementById('navVersion');if(!el||typeof call!=='function')return;
    Promise.resolve().then(()=>call('getApplicationInfo')).then(info=>{if(info&&info.version)el.textContent='v'+info.version;el.title=el.textContent;}).catch(()=>{});
  },
  openDrawer(opener){
    if(!this.tiny.matches||this.drawerOpen())return;this.opener=opener&&opener.focus?opener:this.toggle;
    this.inertStates=[...document.querySelectorAll('main,.topbar')].map(el=>[el,el.inert]);for(const [el] of this.inertStates)el.inert=true;
    this.sidebar.dataset.drawerOpen='true';this.sidebar.setAttribute('role','dialog');this.sidebar.setAttribute('aria-modal','true');
    this.toggle.setAttribute('aria-expanded','true');this.backdrop.hidden=false;this.applyNav();
    (this.sidebar.querySelector('[aria-current="page"]')||this.sidebar.querySelector('button')).focus();
  },
  closeDrawer(restore=true){
    if(!this.drawerOpen())return;
    delete this.sidebar.dataset.drawerOpen;this.sidebar.removeAttribute('role');this.sidebar.removeAttribute('aria-modal');this.backdrop.hidden=true;this.toggle.setAttribute('aria-expanded','false');
    for(const [el,previous] of this.inertStates||[])el.inert=previous;
    this.applyNav();
    if(restore)(this.opener||this.toggle).focus();else{const target=document.querySelector('.page.active h1');if(target){target.tabIndex=-1;target.focus({preventScroll:true});}}
  },

  init(){
    this.app=document.querySelector('.app');this.sidebar=document.getElementById('mainSidebar');this.toggle=document.getElementById('navToggle');
    this.backdrop=document.getElementById('navBackdrop');this.zone=document.getElementById('navZone');
    // Discard the retired preference without reading or replacing it.
    try{localStorage.removeItem('dztNav');}catch{}
    this.tiny=matchMedia('(max-width:760px)');this.expanded=false;this.hover=false;this.suppress=false;
    this.toggle.onclick=()=>this.openDrawer(this.toggle);
    document.getElementById('navClose').onclick=()=>this.closeDrawer();this.backdrop.onclick=()=>this.closeDrawer();
    this.tiny.addEventListener('change',()=>{this.closeDrawer(false);this.collapse();this.applyNav();});
    // Mouse and pen: the sidebar and the strip next to it are one region.
    for(const part of [this.sidebar,this.zone].filter(Boolean)){part.addEventListener('pointerenter',e=>this.pointerEnter(e));part.addEventListener('pointerleave',e=>this.pointerLeave(e));}
    // Keyboard: focus-visible inside the sidebar opens it at once, leaving the sidebar closes it at once.
    this.sidebar.addEventListener('focusin',event=>{
      let visible=false;try{visible=event.target.matches(':focus-visible');}catch{}
      if(!visible)return;
      if(!this.expanded&&!(event.relatedTarget&&this.sidebar.contains(event.relatedTarget)))this.prevFocus=event.relatedTarget&&event.relatedTarget.focus?event.relatedTarget:null;
      this.expand();
    });
    this.sidebar.addEventListener('focusout',event=>{
      if(event.relatedTarget&&this.sidebar.contains(event.relatedTarget))return;
      if(this.expanded&&!this.hover)this.collapse();
    });
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&this.expanded&&!this.drawerOpen()&&!document.querySelector('.modal-back')){
        const inside=this.sidebar.contains(document.activeElement);this.collapse({restore:inside});this.suppress=this.hover;if(inside)event.preventDefault();return;
      }
      if(!this.drawerOpen()||document.querySelector('.modal-back'))return;
      if(event.key==='Escape'){event.preventDefault();this.closeDrawer();return;}
      if(event.key!=='Tab')return;
      const buttons=[...this.sidebar.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden&&b.offsetParent!==null);
      const first=buttons[0],last=buttons[buttons.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    });
    // A dialog collapses an open menu and keeps it from opening (the content behind a dialog is inert).
    if(typeof MutationObserver==='function')new MutationObserver(()=>{if(this.dialogOpen()&&this.expanded)this.collapse();}).observe(document.body,{childList:true});
    this.sync();this.loadVersion();
  }
};
function navigationRender(key,available){NavigationApp.render(key,available);}
function navigationSync(){NavigationApp.sync();}
document.addEventListener('DOMContentLoaded',()=>NavigationApp.init());
