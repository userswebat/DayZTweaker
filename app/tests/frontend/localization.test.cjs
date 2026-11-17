const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {test}=require('node:test');const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const source=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
function setup(lang='en',elements=[]){const document={documentElement:{},querySelectorAll:selector=>elements.filter(e=>Object.hasOwn(e.attrs,selector.slice(1,-1)))};const context=vm.createContext({window:{},document,localStorage:{getItem:()=>lang,setItem(){}}});vm.runInContext(source,context);return {i18n:context.window.I18N,document};}
function element(attrs){return {attrs,textContent:'',disabled:true,onclick:()=>42,getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},hasAttribute(k){return Object.hasOwn(this.attrs,k)}};}

test('maintenance and shared unknown text resolves in both languages and backend additions use English metadata',()=>{
  const {i18n}=setup();
  for(const lang of ['ru','en']){i18n.setLang(lang);for(const key of ['nav.maintenance','suite.memory','suite.apps','common.unknown']){assert.notEqual(i18n.t(key),key);if(lang==='en')assert.doesNotMatch(i18n.t(key),/[А-Яа-яЁё]/);}}
  i18n.setLang('en');assert.equal(i18n.tweak({id:'NewPolicy',englishName:'Policy',englishDescription:'Description',name:'Имя'}).name,'Policy');
});
test('every real tweak has an English name, description and impact',()=>{const {i18n}=setup();const catalog=fs.readFileSync(path.resolve(root,'../../DayZTweaker.Optimization/WindowsTweakCatalog.cs'),'utf8');const ids=[...catalog.matchAll(/nameof\(OptimizationId\.([^)]+)\)/g)].map(m=>m[1]);assert.equal(ids.length,55);for(const id of ids){const translated=i18n.tweak({id,name:'Русское имя',description:'Русское описание',impact:'Русский эффект'});for(const field of ['name','description','impact'])assert.doesNotMatch(translated[field],/[А-Яа-яЁё]/,id+':'+field);}});
test('mouse labels and input events translate without changing binding data',()=>{const {i18n}=setup();const input={code:'mBLeft',device:'Mouse',label:'ЛКМ',event:'hold',eventNote:'удержание'};const result=i18n.bindChip(input);assert.equal(result.label,'LMB');assert.equal(result.eventNote,'hold');assert.equal(result.code,input.code);assert.equal(result.event,input.event);assert.equal(input.label,'ЛКМ');i18n.setLang('ru');assert.equal(i18n.bindChip(input).label,'ЛКМ');});
test('own backup names translate while user names remain untouched',()=>{const {i18n}=setup();assert.equal(i18n.restorePointName('DayZ Tweaker: ручной снимок'),'DayZ Tweaker: manual snapshot');assert.equal(i18n.restorePointName('DayZTweaker: перед оптимизацией'),'DayZTweaker: before optimization');assert.equal(i18n.restorePointName('Мой снимок перед работой'),'Мой снимок перед работой');});
test('new rollback and Steam messages translate in logs and notifications',()=>{const {i18n}=setup();for(const text of ['Параметры TCP применены и проверены.','Исходные параметры TCP восстановлены.','Исходная строка параметров Steam восстановлена.','Исходные записи автозагрузки восстановлены.','Не удалось восстановить AC/DC; снимок сохранён.'])assert.doesNotMatch(i18n.logText(text),/[А-Яа-яЁё]/,text);});
test('service and Defender diagnostics translate including codes and snapshot details',()=>{
  const {i18n}=setup();
  for(const text of ['Папка игры DayZ не найдена.','Защитник Windows остановлен. Исключения недоступны.',
    'Get-MpPreference: некорректный ответ; не удалось прочитать исключения.',
    'Службы отключены. Пропущены отсутствующие службы: Fax.',
    'Службы не установлены: Fax.','Служба Present: состояние ещё не стабилизировалось (3).',
    'sc config DoSvc (код 5): Access is denied; снимок сохранён.',
    'Get-MpPreference (код 5): Команда не вернула описание ошибки.',
    'Исключения применены не полностью; снимок сохранён. Защитник Windows остановлен. Исключения недоступны.',
    'Исключения не восстановлены полностью; снимок сохранён. Get-MpPreference: некорректный ответ; не удалось прочитать исключения.'])
    assert.doesNotMatch(i18n.logText(text),/[А-Яа-яЁё]/,text);
  assert.equal(i18n.t('opt.unavailable'),'unavailable');i18n.setLang('ru');assert.equal(i18n.t('opt.unavailable'),'недоступно');
});
test('restore availability survives translation and missing-original explanation has both languages',()=>{
  const {i18n}=setup();const row={id:'DisableHags',state:'Applied',canRestore:false};
  assert.equal(i18n.tweak(row).canRestore,false);assert.equal(i18n.tweak(row).state,'Applied');
  assert.doesNotMatch(i18n.t('opt.noRestore'),/[А-Яа-яЁё]/);assert.doesNotMatch(i18n.t('opt.keptExisting'),/[А-Яа-яЁё]/);
  i18n.setLang('ru');assert.match(i18n.t('opt.noRestore'),/исходного состояния/);
});
test('loaded startup, power and cleanup labels change in place in both directions',()=>{const data=element({'data-i18n-data':'Реестр'}),button=element({'data-i18n':'common.delete'}),clean=element({'data-i18n-clean':'temp','data-i18n-field':'name','data-i18n-source':'Временные файлы'});const {i18n,document}=setup('ru',[data,button,clean]);const handler=button.onclick;i18n.setLang('en');i18n.applyStatic(document);assert.equal(data.textContent,'Registry');assert.equal(button.textContent,'Delete');assert.equal(clean.textContent,'Temporary files');assert.equal(button.onclick,handler);assert.equal(button.disabled,true);i18n.setLang('ru');i18n.applyStatic(document);assert.equal(data.textContent,'Реестр');assert.equal(clean.textContent,'Временные файлы');});
test('actual RAM and disk warnings translate with either dash',()=>{const {i18n}=setup();const code=fs.readFileSync(path.join(root,'app.js'),'utf8');const context=vm.createContext({I18N:i18n});const start=code.indexOf('const MON_PHRASES=');vm.runInContext(code.slice(start,code.indexOf('async function refreshStats(){',start)),context);for(const text of ['ОЗУ работает ниже заявленной частоты — включите XMP/EXPO в BIOS','Одноканальный режим — поставьте вторую планку для +FPS','DayZ установлена на HDD — долгие загрузки и фризы','Система на HDD — медленная работа ОС'])assert.doesNotMatch(context.tMon(text),/[А-Яа-яЁё]/,text);});

test('switching language sends the preference to native shell and rolls back on failure',async()=>{
  const {i18n,document}=setup('ru');const code=fs.readFileSync(path.join(root,'app.js'),'utf8');const start=code.indexOf('async function applyLang(l){');
  const calls=[];let fail=false;const noop=()=>{};
  const context=vm.createContext({I18N:i18n,document,bridge:{},_langBusy:false,_statsSection:'monitor',
    t:k=>i18n.t(k),requestAnimationFrame:f=>f(),call:async(m,l)=>{calls.push([m,l]);if(fail)throw new Error('write failed')},
    ...Object.fromEntries(['showLangOverlay','setLangOverlayLabel','syncLangButton','hideLangOverlay','refreshTranslatedControls','loadGraphics','loadWinTweaks','loadBinds','loadProfile','loadHome','loadLog','loadBackups','buildStatsSide','selectStatsSection','buildMaintenanceSide','refreshSuiteLanguage','toast'].map(k=>[k,noop]))});
  vm.runInContext(code.slice(start,code.indexOf('function refreshTranslatedControls(){',start)),context);
  await context.applyLang('en');assert.equal(i18n.lang,'en');assert.deepEqual(calls[0],['setLanguage','en']);
  fail=true;await context.applyLang('ru');assert.equal(i18n.lang,'en');assert.equal(context._langBusy,false);
});

test('real loaded panel controls translate in place without actions or state changes',()=>{
  class Node{
    constructor(){this.attrs={};this.children=[];this.textContent='';this.dataset={};this.className='';this.disabled=false;this.classList={contains:c=>this.className.split(' ').includes(c)};}
    setAttribute(k,v){this.attrs[k]=v;if(k==='class')this.className=v;}
    getAttribute(k){return this.attrs[k]??null}hasAttribute(k){return Object.hasOwn(this.attrs,k)}
    set innerHTML(html){this.children=[];for(const m of html.matchAll(/<(div|span|button)\b([^>]*)>([^<]*)/g)){const n=new Node();for(const a of m[2].matchAll(/([\w-]+)="([^"]*)"/g))n.setAttribute(a[1],a[2]);n.disabled=/\sdisabled(?:\s|$)/.test(m[2]);n.textContent=m[3];n.closest=()=>this;this.children.push(n)}}
    querySelectorAll(sel){return this.children.filter(n=>sel[0]==='['?n.hasAttribute(sel.slice(1,-1)):sel[0]==='.'?n.classList.contains(sel.slice(1)):false)}
    querySelector(sel){return this.querySelectorAll(sel)[0]||null}
  }
  const {i18n}=setup('ru');const code=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const context=vm.createContext({document:{createElement:()=>new Node()},I18N:i18n,t:k=>i18n.t(k),
    esc:String,escAttr:String,fmtBytes:x=>x+' B',setSwitchLabel(){},call(){throw new Error('Translation must never apply a system setting')}});
  for(const [a,b] of [['function startupRow(it){',"document.getElementById('startupRefresh')"],['function cleanRow(it){',"document.getElementById('cleanRefresh')"]]){const start=code.indexOf(a);vm.runInContext(code.slice(start,code.indexOf(b,start)),context)}
  const rows=[context.startupRow({name:'Test app',scope:'Пользователь',command:'test.exe',enabled:true}),context.cleanRow({id:'temp',name:'Временные файлы',hint:'Папки TEMP пользователя и Windows',bytes:50})];
  const startupSwitch=rows[0].querySelector('.sw'),cleanButton=rows[1].querySelector('.cl-clean');const handler=cleanButton.onclick;
  i18n.setLang('en');rows.forEach(r=>i18n.applyStatic(r));
  assert.equal(rows[0].querySelector('.su-del').textContent,'Delete');assert.equal(rows[1].querySelector('.name').textContent,'Temporary files');assert.equal(cleanButton.onclick,handler);
  assert.equal(startupSwitch.classList.contains('on'),true);
  i18n.setLang('ru');rows.forEach(r=>i18n.applyStatic(r));assert.equal(rows[1].querySelector('.name').textContent,'Временные файлы');assert.equal(rows[0].querySelector('.su-del').textContent,'Удалить');
});
