// Classic script loaded before app.js; handlers run after its shared bridge/localization setup.
let suiteResource=null,suiteResourceBusy=false,suiteResourceError='',suiteMemoryHistory=[],_memSetsExpanded=false;
let suiteNetworkShown='adapters',suiteNetwork=[],suiteDns=[],suiteNetworkBusy=false,suiteNetworkError='',suiteAdapter='',suiteNetworkSection='adapters',suiteDiagnosis=null,suiteNetworkTask='';
let suiteCleanScanned=false,suiteCleanup=null,suiteCleanupBusy=false,suiteCleanupError='',suiteCleanSelected=new Set();
let suiteApps=null,suiteAppsBusy=false,suiteAppsError='',suiteAppQuery='';
let suiteSettingsSection='general';

// Общие компоненты состояний (спека 2.9, 2.13-2.17). Новые тексты берутся из i18n, до их добавления - из запасных RU/EN строк.
const tx=(key,ru,en)=>{const v=t(key);return v!==key?v:(I18N.lang==='en'?en:ru);};
const SUITE_SVG=(d,w=2.2)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SUITE_IC={
  applied:SUITE_SVG('<path d="M20 6 9 17l-5-5"/>',2.4),
  error:SUITE_SVG('<path d="M18 6 6 18M6 6l12 12"/>',2.4),
  attention:SUITE_SVG('<path d="M12 6v8"/><path d="M12 18h.01"/>',2.6),
  unknown:SUITE_SVG('<path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7"/><path d="M12 18h.01"/>',2.4),
  unavailable:SUITE_SVG('<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>'),
  info:SUITE_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',2),
  empty:SUITE_SVG('<path d="M4 13 6 6h12l2 7v5H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',1.7),
  flask:SUITE_SVG('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',1.8),
  arrow:SUITE_SVG('<path d="M5 12h14M13 6l6 6-6 6"/>',2)
};
SUITE_IC['not-applied']=SUITE_IC.info;
// Бейдж статуса: иконка + слово, цвет не единственный носитель смысла
const suiteStatus=(kind,text,icon)=>`<span class="status" data-status="${kind}">${kind==='running'?'<span class="status-spin" aria-hidden="true"></span>':(SUITE_IC[icon||kind]||'')}<span>${esc(text)}</span></span>`;
const suiteDemoText=()=>tx('state.demoNote','Демонстрационные данные — не результаты вашей системы','Demo data — not measured on your system');
const suiteDemo=text=>`<p class="note demo">${SUITE_IC.flask.replace('<svg','<svg class="note-ic"')}${esc(text||suiteDemoText())}</p>`;
const suiteSkeleton=(rows=4)=>`<div class="suite-skeleton" role="status"><span class="sr-only">${esc(t('common.loading'))}</span>${'<div class="suite-skel-row" aria-hidden="true"><span class="skeleton"></span><span class="skeleton skeleton--sm"></span></div>'.repeat(rows)}</div>`;
const suiteEmpty=(title,text,action)=>`<div class="empty">${SUITE_IC.empty}<div class="empty-title">${esc(title)}</div>${text?`<div class="empty-text">${esc(text)}</div>`:''}${action||''}</div>`;
const suiteError=(what,reason)=>`<div class="state-error" role="alert"><span class="state-error-ic">${SUITE_IC.error}</span><div class="state-error-title">${esc(what)}</div>${reason?`<div class="state-error-text">${esc(I18N.logText(reason))}</div>`:''}<button class="bbtn" type="button" data-suite-retry>${esc(tx('state.retry','Повторить','Retry'))}</button></div>`;
const suiteNoMatch=query=>suiteEmpty(tx('state.noMatch','Ничего не найдено','No results')+(query?` «${query}»`:''),'',`<button class="bbtn" type="button" data-suite-reset-search>${esc(tx('state.resetSearch','Сбросить поиск','Reset search'))}</button>`);
const suiteBusyAttr=(el,on)=>{if(el)el.setAttribute('aria-busy',String(!!on));};
function suiteBind(host,selector,handler){host.querySelectorAll(selector).forEach(b=>b.onclick=handler);}
// scroll: вложенная прокрутка таблицы (процессы, приложения) с липкой шапкой, 12.4
const suiteTable=(head,rows,scroll,cls='')=>`<div class="suite-table-wrap${scroll?' is-scroll':''}"><table class="suite-table${cls?' '+cls:''}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;

const suiteScrollTop=id=>{const page=document.getElementById(id);if(page)page.scrollTop=0;};
const suiteNum=(n,d=1)=>Number(n).toLocaleString(I18N.lang,{maximumFractionDigits:d});
const suiteFileCount=n=>`${n} ${t('suite.files.'+HomeDashboard.recommendationForm(n,I18N.lang))}`;
const suiteIsMonitor=()=>!['frametime','sessions'].includes(_statsSection);
async function loadSuiteAppInfo(){try{const info=await call('getApplicationInfo');document.getElementById('suiteAppVersion').textContent=`${t('suite.version')}: ${info.version} · ${info.runtime} · ${info.architecture}`;}catch(e){document.getElementById('suiteAppVersion').textContent=e.message;}}

async function loadSuiteResources(){
  if(suiteResourceBusy){renderSuiteResources();return;}suiteResourceBusy=true;renderSuiteResources();
  try{
    suiteResource=await call('getResourceInspection');suiteResourceError='';
    const m=SuiteModel.memory(suiteResource);suiteMemoryHistory.push({ram:m.percent});if(suiteMemoryHistory.length>60)suiteMemoryHistory.shift();
  }catch(e){suiteResource=null;suiteResourceError=e.message;suiteMemoryHistory.push({ram:null});if(suiteMemoryHistory.length>60)suiteMemoryHistory.shift();}
  finally{suiteResourceBusy=false;renderSuiteResources();}
}
function suiteRenderProcessList(host,html){
  // Hidden DOM reports zero offsets; retain it until the next visible render.
  if(host.getClientRects?.().length===0)return;
  // Snapshot immediately before each replacement, including the busy render.
  const scroll=host.querySelector('.suite-table-wrap'),top=scroll?.scrollTop,left=scroll?.scrollLeft;
  const active=document.activeElement,inside=host.contains(active);
  const action=inside?['loc','low','end'].find(key=>active?.getAttribute?.('data-proc-'+key)!=null):null;
  const pid=action?active.getAttribute('data-proc-'+action):null;
  host.innerHTML=html;
  if(inside){
    const target=action?host.querySelector(`[data-proc-${action}="${Number(pid)}"]`):null;
    (target&&!target.disabled?target:host).focus({preventScroll:true});
  }
  const next=host.querySelector('.suite-table-wrap');
  if(scroll&&next){next.scrollTop=top;next.scrollLeft=left;}
}
function renderSuiteResources(){
  const memory=document.getElementById('suiteMemoryContent'),processes=document.getElementById('suiteProcessList');if(!memory)return;
  const refresh=document.getElementById('suiteResourceRefresh');
  if(refresh){refresh.disabled=suiteResourceBusy;suiteBusyAttr(refresh,suiteResourceBusy);}
  suiteBusyAttr(memory,suiteResourceBusy&&!suiteResource);suiteBusyAttr(processes,suiteResourceBusy&&!suiteResource);
  if(!suiteResource){
    const failed=suiteResourceError&&!suiteResourceBusy;
    const state=failed?suiteError(tx('state.loadFail.resources','Не удалось получить данные о памяти и процессах','Couldn’t load memory and process data'),suiteResourceError):suiteSkeleton(5);
    memory.innerHTML=state;suiteRenderProcessList(processes,state);
    suiteBind(memory,'[data-suite-retry]',loadSuiteResources);suiteBind(processes,'[data-suite-retry]',loadSuiteResources);return;
  }
  const m=SuiteModel.memory(suiteResource),fmt=x=>x===null?t('common.unknown'):fmtBytes(x);
  const sets=SuiteModel.processes(suiteResource);
  memory.innerHTML=(!bridge?suiteDemo():'')
    +`<p class="muted suite-memory-note">${esc(t('suite.memoryNote'))}</p>`
    +`<section class="suite-memory-summary"><div class="suite-dial${m.percent===null?' empty':''}" style="--percent:${m.percent||0}" role="img" aria-label="${escAttr(t('suite.used')+': '+(m.percent===null?t('common.unknown'):m.percent+'%'))}"><b class="num">${m.percent===null?'-':m.percent}<small>%</small></b></div><div class="suite-memory-copy"><div class="suite-metrics"><div>${esc(t('suite.available'))}<b class="num">${esc(fmt(m.available))}</b></div><div>${esc(t('suite.total'))}<b class="num">${esc(fmt(m.total))}</b></div></div><div class="suite-toolbar suite-memory-actions"><button type="button" class="bbtn primary" id="suiteMemoryFree">${esc(t('memory.free'))}</button><button type="button" class="bbtn" id="suiteResourceRefresh"${suiteResourceBusy?' disabled':''}>${esc(t('common.refresh'))}</button></div></div></section>`
    +`<div class="suite-sets${_memSetsExpanded?' is-expanded':''}"><div class="suite-sets-head"><h2>${esc(t('suite.topMemory'))}</h2><button type="button" class="bbtn suite-sets-toggle" id="suiteSetsToggle" aria-expanded="${_memSetsExpanded}">${esc(_memSetsExpanded?t('suite.collapseSets'):t('suite.expandSets'))}</button></div>${resourceTable(sets.slice(0,_memSetsExpanded?Math.min(sets.length,60):12),false)}</div>`;
  // Кнопки и переключатель рендерятся внутри контента: привязываем обработчики после перерисовки.
  const free=document.getElementById('suiteMemoryFree');
  if(free)free.onclick=async()=>{const r=await runQuickActionDialog('memory');if(r)await loadSuiteResources();};
  const refreshBtn=document.getElementById('suiteResourceRefresh');
  if(refreshBtn){refreshBtn.onclick=loadSuiteResources;suiteBusyAttr(refreshBtn,suiteResourceBusy);}
  const toggle=document.getElementById('suiteSetsToggle');
  if(toggle)toggle.onclick=()=>{_memSetsExpanded=!_memSetsExpanded;renderSuiteResources();};
  suiteRenderProcessList(processes,(!bridge?suiteDemo():'')+resourceTable(SuiteModel.processes(suiteResource),true));
  bindProcessActions(processes);
}
function resourceTable(rows,details){
  if(!rows.length)return suiteEmpty(tx('state.noProcesses','Процессы не найдены','No processes found'));
  const clip=v=>`<td class="suite-clip" title="${escAttr(v)}">${esc(v)}</td>`;
  return suiteTable(`<th>${esc(t('suite.process'))}</th><th class="num">PID</th><th class="num" title="${escAttr(t('suite.workingSet'))}">${esc(t('suite.workingSet'))}</th><th class="num">CPU</th>${details?`<th class="num" title="${escAttr(t('suite.privateCommit'))}">${esc(t('suite.privateCommit'))}</th><th class="proc-act-col"><span class="sr-only">${esc(t('proc.actions'))}</span></th>`:''}`,
    rows.map(p=>`<tr${p.isGame?' class="is-game"':''}>${clip(p.name)}<td class="num">${esc(p.id)}</td><td class="num">${esc(fmtBytes(p.workingSetBytes))}</td><td class="num">${typeof p.cpuPercent==='number'?suiteNum(p.cpuPercent)+'%':'-'}</td>${details?`<td class="num">${esc(fmtBytes(p.privateBytes))}</td><td class="proc-actions"><span class="proc-action-group">${procRowActions(p)}</span></td>`:''}</tr>`).join(''),details,details?'is-proc':'');
}
// ---- Управление процессами: действия по строке ----
const PROC_IC={
  loc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  low:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  end:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
function procRowActions(p){
  if(!p.canControl)return '';
  const b=(attr,icon,label,tip,danger)=>`<button type="button" class="proc-iconbtn${danger?' danger':''}" ${attr} data-tip="${escAttr(tip)}" aria-label="${escAttr(label+': '+p.name)}">${icon}</button>`;
  return b(`data-proc-loc="${p.id}"`,PROC_IC.loc,t('proc.location'),t('proc.location.tip'))+b(`data-proc-low="${p.id}"`,PROC_IC.low,t('proc.lower'),t('proc.lower.tip'))+b(`data-proc-end="${p.id}" data-proc-name="${escAttr(p.name)}"`,PROC_IC.end,t('proc.end'),t('proc.end.tip'),true);
}
// Стилизованная подсказка кнопок процессов — как у описаний твиков.
function procTooltip(button){
  const tip=document.createElement('div');tip.className='opt-tooltip';tip._proc=true;tip.setAttribute('role','tooltip');
  const show=()=>{
    tip.textContent=button.dataset.tip;document.body.appendChild(tip);
    const box=button.getBoundingClientRect(),bounds=tip.getBoundingClientRect();
    tip.style.left=Math.max(8,Math.min(box.right-bounds.width,window.innerWidth-bounds.width-8))+'px';
    tip.style.top=(box.bottom+bounds.height+12<window.innerHeight?box.bottom+6:Math.max(8,box.top-bounds.height-6))+'px';
  };
  const hide=()=>tip.remove();
  button.addEventListener('mouseenter',show);
  button.addEventListener('mouseleave',hide);
  button.addEventListener('focus',show);
  button.addEventListener('blur',hide);
  button.addEventListener('click',hide);
}
function bindProcessActions(host){
  document.querySelectorAll('.opt-tooltip').forEach(tip=>{if(tip._proc)tip.remove();});
  host.querySelectorAll('.proc-iconbtn[data-tip]').forEach(procTooltip);
  host.querySelectorAll('[data-proc-loc]').forEach(b=>b.onclick=()=>procOpenLocation(+b.dataset.procLoc));
  host.querySelectorAll('[data-proc-low]').forEach(b=>b.onclick=()=>procSetPriority(+b.dataset.procLow,'BelowNormal'));
  host.querySelectorAll('[data-proc-end]').forEach(b=>b.onclick=()=>procEnd(+b.dataset.procEnd,b.dataset.procName));
}
async function procSetPriority(pid,priority){ try{ await call('setProcessPriority',pid,priority); toast(t('proc.prioritySet'),'success'); await loadSuiteResources(); }catch(e){ toast(I18N.logText(e.message),'error'); } }
async function procOpenLocation(pid){ try{ await call('openProcessLocation',pid); }catch(e){ toast(I18N.logText(e.message),'error'); } }
function procEnd(pid,name){ confirmModal(esc(t('proc.endTitle')),esc(t('proc.endBody').replace('{name}',name)),t('proc.endConfirm'),async()=>{ try{ await call('endProcess',pid); toast(t('proc.ended'),'success'); await loadSuiteResources(); }catch(e){ toast(I18N.logText(e.message),'error'); } },{danger:true}); }
async function loadSuiteNetwork(){
  if(suiteNetworkBusy)return;suiteNetworkBusy=true;suiteNetworkTask='';renderSuiteNetwork();
  try{suiteNetwork=await call('getNetworkAdapters');suiteNetworkError='';if(!suiteNetwork.some(x=>x.id===suiteAdapter))suiteAdapter=suiteNetwork[0]?.id||'';}
  catch(e){suiteNetwork=[];suiteNetworkError=e.message;}
  finally{suiteNetworkBusy=false;renderSuiteNetwork();}
}
function suiteAdapterState(adapter){
  const raw=String(adapter.status||'');
  if(raw==='Up')return ['applied',tx('net.up','Подключён','Connected')];
  if(raw==='Down'||raw==='NotPresent'||raw==='Disabled')return ['unavailable',tx('net.down','Отключён','Disconnected')];
  return ['unknown',raw||t('common.unknown')];
}
function suiteAdapterStatus(adapter){
  const [state,label]=suiteAdapterState(adapter);
  return `<span class="suite-adapter-dot" data-status="${state}" role="img" aria-label="${escAttr(label)}"></span>`;
}
function renderSuiteNetwork(){
  const host=document.getElementById('suiteNetworkContent');if(!host)return;
  const refresh=document.getElementById('suiteNetworkRefresh');refresh.disabled=suiteNetworkBusy;suiteBusyAttr(refresh,suiteNetworkBusy);
  const demo=document.getElementById('suiteNetworkDemo');demo.textContent=bridge?'':suiteDemoText();demo.className=bridge?'':'note demo';
  const select=document.getElementById('suiteAdapter');
  // Подпись - имя адаптера, вторая строка (data-sub) - статус и описание; список приходит уже отфильтрованным из C#, пустой - штатный случай (12.10)
  const adapterFailed=!!suiteNetworkError&&!suiteNetworkBusy&&!suiteNetwork.length;   // ошибка загрузки - не «нет подключений» (12.10)
  select.dataset.empty=adapterFailed?tx('net.loadFailShort','Не удалось загрузить','Couldn’t load'):tx('net.noActive','Нет активных подключений','No active connections');
  select.innerHTML=SuiteModel.adapterOptions(suiteNetwork,a=>suiteAdapterState(a)[1]).map(o=>`<option value="${escAttr(o.value)}" data-sub="${escAttr(o.sub)}">${esc(o.label)}</option>`).join('');select.value=suiteAdapter;select.disabled=suiteNetworkBusy||!suiteNetwork.length;
  if(select._dd){select._dd.setBusy(suiteNetworkBusy&&!suiteNetwork.length);select._dd.setError(adapterFailed?suiteNetworkError:null);}
  if(suiteNetworkSection!==suiteNetworkShown){suiteNetworkShown=suiteNetworkSection;suiteScrollTop('network');}
  if(typeof navigationRender==='function')navigationRender('network');
  suiteBusyAttr(host,suiteNetworkBusy);
  if(suiteNetworkBusy){host.innerHTML=(suiteNetworkTask?`<p class="suite-task" role="status">${suiteStatus('running',suiteNetworkTask)}</p>`:'')+suiteSkeleton(suiteNetworkTask?2:4);return;}
  const adapter=suiteNetwork.find(x=>x.id===suiteAdapter);
  if(!adapter){
    host.innerHTML=suiteNetworkError?suiteError(tx('state.loadFail.network','Не удалось получить сетевые адаптеры','Couldn’t load network adapters'),suiteNetworkError):suiteEmpty(tx('net.noActiveTitle','Активные сетевые подключения не найдены','No active network connections found'),tx('net.noActiveHint','Проверьте кабель или Wi‑Fi и нажмите «Обновить».','Check the cable or Wi‑Fi and select Refresh.'),`<button class="bbtn" type="button" data-suite-empty-refresh>${esc(t('common.refresh'))}</button>`);
    suiteBind(host,'[data-suite-retry]',loadSuiteNetwork);suiteBind(host,'[data-suite-empty-refresh]',loadSuiteNetwork);return;
  }
  const config=adapter.ipv4Configuration;
  if(suiteNetworkSection==='adapters'){
    host.innerHTML=`<article class="suite-card"><div class="suite-card-head"><h2 class="suite-adapter-name">${suiteAdapterStatus(adapter)}${esc(adapter.name)}</h2></div><p class="muted">${esc(adapter.description)}</p><dl class="suite-definition"><dt>IP</dt><dd class="num">${esc(adapter.addresses.join(', ')||'-')}</dd><dt>${esc(t('suite.gateway'))}</dt><dd class="num">${esc(adapter.gateways.join(', ')||'-')}</dd><dt>DNS</dt><dd class="num">${esc(adapter.dnsServers.join(', ')||'-')}</dd><dt>IPv4 DNS</dt><dd>${esc(config?t(config.automatic?'suite.automatic':'suite.static'):(adapter.error||t('common.unknown')))}</dd></dl></article><p class="note">${esc(t('suite.dnsScope'))}</p><button class="bbtn ghost suite-link" id="suiteTcpLink">${esc(t('suite.tcpTweaks'))}${SUITE_IC.arrow}</button>`;
    document.getElementById('suiteTcpLink').onclick=()=>{showPage('optim');selectOptSection('Сеть');};
  }else if(suiteNetworkSection==='dns'){
    const ranked=SuiteModel.rankDns(suiteDns),measured=ranked.filter(r=>r.medianMs!==null).length;
    const restoreReason=adapter.canRestore?'':tx('net.noOriginalDns','Исходный DNS не сохранён - восстанавливать нечего.','Original DNS is not saved - nothing to restore.');
    const applyReason=config?'':tx('net.noIpv4','Применение недоступно: не удалось прочитать IPv4-настройки адаптера.','Applying is unavailable: the adapter IPv4 settings could not be read.');
    const rows=ranked.map(r=>`<article class="suite-card suite-dns-row"><div class="suite-dns-name"><h3>${esc(r.name)}${r.medianMs!==null&&measured>1&&r===ranked[0]?' '+suiteStatus('not-applied',tx('net.fastest','Быстрее всех','Fastest'),'info'):''}</h3><p class="muted num">${esc(r.servers.join(' / '))}</p></div><div class="suite-dns-ms">${r.medianMs===null?suiteStatus('error',t('suite.noPing')):`<b class="num">${suiteNum(r.medianMs)} ms</b>`}<small class="num">${r.successful}/${r.attempted} ${esc(tx('net.replies','ответов','replies'))}</small></div><button class="bbtn" data-dns-provider="${escAttr(r.id)}" ${config?'':'disabled'}>${esc(t('common.apply'))}</button></article>`).join('');
    host.innerHTML=`<p class="note">${esc(t('suite.dnsMethod'))}</p><div class="suite-toolbar"><button class="bbtn primary" id="suiteDnsTest">${esc(t('suite.testDns'))}</button><button class="bbtn" id="suiteDnsRestore" ${adapter.canRestore?'':'disabled aria-describedby="suiteDnsReason"'}>${esc(t('suite.restoreDns'))}</button></div>${(restoreReason||applyReason)?`<p class="suite-reason" id="suiteDnsReason">${esc(applyReason||restoreReason)}</p>`:''}<div class="suite-stack">${rows||suiteEmpty(t('suite.testDns'),t('suite.testPrompt'))}</div>`;
    document.getElementById('suiteDnsTest').onclick=async()=>{if(suiteNetworkBusy)return;suiteNetworkBusy=true;suiteNetworkTask=tx('net.testing','Проверка DNS…','Testing DNS…');suiteDns=[];renderSuiteNetwork();try{suiteDns=await call('benchmarkDns');}catch(e){toast(e.message,'error');}finally{suiteNetworkBusy=false;suiteNetworkTask='';renderSuiteNetwork();}};
    document.getElementById('suiteDnsRestore').onclick=()=>suiteConfirmDns(adapter,null);
    host.querySelectorAll('[data-dns-provider]').forEach(b=>b.onclick=()=>suiteConfirmDns(adapter,b.dataset.dnsProvider));
  }else{
    const diagnosis=suiteDiagnosis?.adapterId===adapter.id?suiteDiagnosis:null;
    const result=diagnosis?`<article class="suite-card suite-diagnosis"><div class="suite-card-head"><h3>${esc(t('suite.gateway'))}: <span class="num">${esc(diagnosis.gateway||'-')}</span></h3>${diagnosis.gatewayMs===null?suiteStatus('error',t('suite.noPing')):suiteStatus('not-applied',tx('net.reply','Отвечает','Responding'),'info')}</div>${diagnosis.gatewayMs===null?'':`<b class="suite-big num">${suiteNum(diagnosis.gatewayMs)} ms</b>`}${diagnosis.error?`<p class="muted">${esc(diagnosis.error)}</p>`:''}</article>`:'';
    host.innerHTML=`<p class="note">${esc(t('suite.diagnosisNote'))}</p><div class="suite-toolbar"><button class="bbtn primary" id="suiteDiagnose">${esc(t('suite.diagnose'))}</button></div>${result}`;
    document.getElementById('suiteDiagnose').onclick=async()=>{if(suiteNetworkBusy)return;suiteNetworkBusy=true;suiteNetworkTask=tx('net.diagnosing','Проверка шлюза…','Checking the gateway…');renderSuiteNetwork();try{suiteDiagnosis=await call('diagnoseNetwork',adapter.id);}catch(e){toast(e.message,'error');}finally{suiteNetworkBusy=false;suiteNetworkTask='';renderSuiteNetwork();}};
  }
}
function suiteConfirmDns(adapter,provider){
  const row=suiteDns.find(x=>x.id===provider);
  const description=`${adapter.name}\n${provider?(row?.name||provider)+' - '+(row?.servers.join(', ')||''):t('suite.restoreDns')}\n${t('suite.dnsScope')}\n${t('suite.dnsWarning')}`;
  confirmModal(t('suite.dnsConfirm'),esc(description).replace(/\n/g,'<br>'),t('common.apply'),async()=>{
    if(!bridge){toast(t('dash.demo'),'warning');return;}
    if(suiteNetworkBusy)return;suiteNetworkBusy=true;renderSuiteNetwork();
    try{await call(provider?'applyNetworkDns':'restoreNetworkDns',adapter.id,...(provider?[provider]:[]));toast(t('suite.done'),'success');}
    catch(e){toast(e.message,'error');}finally{suiteNetworkBusy=false;loadSuiteNetwork();}
  });
}

async function loadReviewedCleanup(){
  if(suiteCleanupBusy)return;suiteCleanupBusy=true;renderReviewedCleanup();
  try{suiteCleanup=await call('previewCleanup');suiteCleanupError='';suiteCleanSelected.clear();}
  catch(e){suiteCleanup=null;suiteCleanupError=e.message;}
  finally{suiteCleanupBusy=false;renderReviewedCleanup();}
}
function renderReviewedCleanup(){
  const list=document.getElementById('cleanList');if(!list)return;
  const scan=document.getElementById('suiteCleanScan'),run=document.getElementById('suiteCleanRun'),status=document.getElementById('suiteCleanSelection');
  scan.classList.toggle('primary',!suiteCleanScanned);   // основное действие, пока просмотра ещё не было; потом secondary
  scan.disabled=suiteCleanupBusy;suiteBusyAttr(scan,suiteCleanupBusy);suiteBusyAttr(list,suiteCleanupBusy);
  if(suiteCleanupBusy){list.innerHTML=suiteSkeleton(5);run.disabled=true;suiteBusyAttr(run,false);status.textContent=tx('clean.scanningStatus','Идёт сканирование…','Scanning…');return;}
  if(!suiteCleanup){
    run.disabled=true;status.textContent=suiteCleanupError?'':tx('clean.notScanned','Сначала выполните сканирование','Run a scan first');
    list.innerHTML=suiteCleanupError?suiteError(tx('state.loadFail.clean','Не удалось просмотреть файлы для очистки','Couldn’t scan files for cleanup'),suiteCleanupError):suiteEmpty(tx('clean.notScannedTitle','Просмотр не выполнен','Not scanned yet'),t('suite.scanPrompt'));
    suiteBind(list,'[data-suite-retry]',loadReviewedCleanup);return;
  }
  const selection=SuiteModel.cleanupSelection(suiteCleanup,suiteCleanSelected);
  status.textContent=selection.files?`${tx('clean.willDelete','Будет удалено','Will be deleted')}: ${fmtBytes(selection.bytes)} / ${suiteFileCount(selection.files)}`:tx('clean.noSelection','Ничего не выбрано - отметьте категории','Nothing selected - tick categories');
  run.disabled=!selection.files;
  list.innerHTML=(!bridge?suiteDemo():'')+(suiteCleanup.truncated?`<p class="note warn">${esc(t('suite.truncated'))}</p>`:'')+`<div class="suite-clean-grid">${suiteCleanup.items.map(x=>`<article class="suite-card"><label class="suite-check"><input type="checkbox" data-clean-category="${escAttr(x.id)}" ${suiteCleanSelected.has(x.id)?'checked':''} ${x.fileCount?'':'disabled'}><b>${esc(t('suite.clean.'+x.id))}</b></label><p class="muted">${esc(t('suite.cleanHint.'+x.id))}</p><b class="suite-big num">${esc(fmtBytes(x.bytes))}</b><p class="muted num">${x.fileCount?`${esc(suiteFileCount(x.fileCount))} · ${esc(t('suite.recent'))}: ${esc(fmtBytes(x.recentBytes))} · ${esc(t('suite.unreadable'))}: ${x.unreadablePaths}`:esc(t('clean.nothing'))}</p><details><summary>${esc(t('suite.previewFiles'))}</summary><ul class="suite-file-list">${x.samples.map(p=>`<li>${esc(p)}</li>`).join('')}</ul></details></article>`).join('')}</div>`;
  list.querySelectorAll('[data-clean-category]').forEach(box=>box.onchange=()=>{box.checked?suiteCleanSelected.add(box.dataset.cleanCategory):suiteCleanSelected.delete(box.dataset.cleanCategory);renderReviewedCleanup();});
}
function executeSuiteCleanup(){
  const selection=SuiteModel.cleanupSelection(suiteCleanup,suiteCleanSelected);if(!selection.files)return;
  const token=suiteCleanup.token,ids=selection.items.map(x=>x.id);
  confirmModal(t('suite.cleanConfirm'),(selection.items.map(x=>t('suite.clean.'+x.id)).join(', ')+`\n${fmtBytes(selection.bytes)} / ${suiteFileCount(selection.files)}\n`+t('suite.permanent')).replace(/\n/g,'<br>'),t('clean.item'),async()=>{
    if(!bridge){toast(t('dash.demo'),'warning');return;}if(suiteCleanupBusy)return;suiteCleanupBusy=true;renderReviewedCleanup();
    try{const r=await call('executeReviewedCleanup',token,JSON.stringify(ids));toast(`${t('suite.deletedBytes')} ${fmtBytes(r.deletedBytes)}; ${t('suite.skipped')}: ${r.skippedFiles}`,'success');}
    catch(e){toast(e.message,'error');}finally{suiteCleanupBusy=false;loadReviewedCleanup();}
  },{danger:true});
}

async function loadInstalledApps(){
  if(suiteAppsBusy)return;suiteAppsBusy=true;renderInstalledApps();
  try{suiteApps=await call('getInstalledApps');suiteAppsError='';}catch(e){suiteApps=null;suiteAppsError=e.message;}
  finally{suiteAppsBusy=false;renderInstalledApps();}
}
function renderInstalledApps(){
  const host=document.getElementById('suiteAppsList');if(!host)return;
  const refresh=document.getElementById('suiteAppsRefresh');refresh.disabled=suiteAppsBusy;suiteBusyAttr(refresh,suiteAppsBusy);suiteBusyAttr(host,suiteAppsBusy);
  if(suiteAppsBusy){host.innerHTML=suiteSkeleton(6);return;}
  if(!suiteApps){
    host.innerHTML=suiteAppsError?suiteError(tx('state.loadFail.apps','Не удалось получить список приложений','Couldn’t load the application list'),suiteAppsError):suiteSkeleton(6);
    suiteBind(host,'[data-suite-retry]',loadInstalledApps);return;
  }
  const term=suiteAppQuery.trim().toLocaleLowerCase(),rows=suiteApps.items.filter(x=>(x.name+' '+(x.publisher||'')).toLocaleLowerCase().includes(term));
  const clip=v=>`<td class="suite-clip" title="${escAttr(v)}">${esc(v)}</td>`;
  const body=!suiteApps.items.length?suiteEmpty(tx('state.noApps','Приложения не найдены','No applications found')):!rows.length?suiteNoMatch(suiteAppQuery.trim()):
    suiteTable(`<th>${esc(t('suite.app'))}</th><th>${esc(t('suite.publisher'))}</th><th class="num">${esc(t('suite.version'))}</th><th class="num">${esc(t('suite.estimatedSize'))}</th>`,rows.map(x=>`<tr>${clip(x.name)}${clip(x.publisher||'-')}<td class="num">${esc(x.version||'-')}</td><td class="num">${x.estimatedBytes===null?'-':esc(fmtBytes(x.estimatedBytes))}</td></tr>`).join(''),true);
  host.innerHTML=(!bridge?suiteDemo():'')+`<p class="note">${esc(t('suite.appsNote'))} ${esc(t('suite.unreadable'))}: ${suiteApps.unreadableSources}</p>${body}`;
  suiteBind(host,'[data-suite-reset-search]',()=>{suiteAppQuery='';document.getElementById('suiteAppsSearch').value='';renderInstalledApps();});
}

// suiteFilterTweaks определяет app.js (window.suiteFilterTweaks=optApplyFilter, выбор категории); здесь только вызовы.
function applySuiteAppearance(value){
  const chosen=['dark','light','system'].includes(value)?value:'dark';
  document.documentElement.dataset.theme=chosen==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):chosen;
  document.querySelectorAll('[data-suite-theme]').forEach(b=>{const on=b.dataset.suiteTheme===chosen;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
}
function syncSuiteLanguage(){
  [['suiteLanguageRu','ru'],['suiteLanguageEn','en']].forEach(([id,code])=>{const b=document.getElementById(id);if(!b)return;const on=I18N.lang===code;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
}
function suiteSettingsTab(key){
  if(key!==suiteSettingsSection)suiteScrollTop('settings');
  suiteSettingsSection=key;if(typeof navigationRender==='function')navigationRender('settings');
  document.querySelectorAll('[data-settings-pane]').forEach(p=>p.hidden=p.dataset.settingsPane!==key);
}
function refreshSuiteLanguage(){renderSuiteResources();renderSuiteNetwork();renderReviewedCleanup();renderInstalledApps();suiteSettingsTab(suiteSettingsSection);window.suiteFilterTweaks?.();syncSuiteLanguage();}

document.addEventListener('DOMContentLoaded',()=>{
  // Выпадающие списки (12.5.1). Вызов идемпотентен: если app.js/index.html уже подключили Dropdown.enhance, повтор ничего не меняет.
  if(window.Dropdown)Dropdown.enhance(document.getElementById('suiteAdapter'),{width:'max-content'});
  // Кнопки «Освободить память» и «Обновить» рендерятся в renderSuiteResources и привязываются там же.
  document.getElementById('suiteNetworkRefresh').onclick=loadSuiteNetwork;
  document.getElementById('suiteAdapter').onchange=e=>{suiteAdapter=e.target.value;renderSuiteNetwork();};
  document.getElementById('suiteCleanScan').onclick=()=>{suiteCleanScanned=true;loadReviewedCleanup();};document.getElementById('suiteCleanRun').onclick=executeSuiteCleanup;
  // Очистка необратима: danger-кнопка, заметка danger, причина недоступности - в строке состояния
  const cleanRun=document.getElementById('suiteCleanRun'),cleanStatus=document.getElementById('suiteCleanSelection');
  cleanRun.classList.remove('primary');cleanRun.classList.add('danger');cleanRun.setAttribute('aria-describedby','suiteCleanSelection');
  cleanStatus.setAttribute('role','status');cleanStatus.setAttribute('aria-live','polite');
  document.querySelector('#optCleanView>.note')?.classList.add('danger');
  document.getElementById('suiteAppsRefresh').onclick=loadInstalledApps;document.getElementById('suiteAppsSearch').oninput=e=>{suiteAppQuery=e.target.value;renderInstalledApps();};
  document.getElementById('suiteOpenApps').onclick=()=>call('openDiagnosticSettings','apps').catch(e=>toast(e.message,'error'));
  document.querySelectorAll('[data-suite-theme]').forEach(b=>b.onclick=()=>{try{localStorage.setItem('dztAppearance',b.dataset.suiteTheme);applySuiteAppearance(b.dataset.suiteTheme);}catch(e){toast(e.message,'error');}});
  document.getElementById('suiteLanguageRu').onclick=()=>applyLang('ru');document.getElementById('suiteLanguageEn').onclick=()=>applyLang('en');
  const media=matchMedia('(prefers-color-scheme: dark)');media.addEventListener('change',()=>{try{applySuiteAppearance(localStorage.getItem('dztAppearance'));}catch{}});
  try{applySuiteAppearance(localStorage.getItem('dztAppearance'));}catch{applySuiteAppearance('dark');}
  syncSuiteLanguage();
  suiteSettingsTab('general');

});
