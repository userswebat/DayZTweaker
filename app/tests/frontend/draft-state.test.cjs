const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {test}=require('node:test');
const source = fs.readFileSync(path.join(__dirname, '../../src/DayZTweaker.App/wwwroot/app.js'), 'utf8');
const between = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));

async function languageDiscardsGraphics() {
  const elements = new Map();
  class Element {
    constructor() { this.style = { setProperty() {} }; this.classList = { toggle() {} }; }
    appendChild() {}
    setAttribute() {}
    set innerHTML(value) {
      this.html = value;
      const id = [...value.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
      id.forEach(key => { if (!elements.has(key)) elements.set(key, new Element()); });
      this.input = id.find(key => key.startsWith('gr'));
      if (this.input) elements.get(this.input).value = value.match(/<input[^>]*\svalue="([^"]*)"/)[1];
    }
    querySelector() { return elements.get(this.input); }
  }
  const get = id => { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); };
  const noop = () => {};
  const context = vm.createContext({
    bridge:null, refreshTranslatedControls:()=>{}, GFX: [], _gfxSource: [], GFXCATS: ['test'], INFO_SVG: '', _langBusy: false, _statsSection: 'monitor',
    I18N: { lang: 'ru', gfx: x => ({ ...x }), setLang(l) { this.lang = l; }, applyStatic: noop },
    document: { getElementById: get, createElement: () => new Element() },
    call: async () => ({ items: [{ key: 'test', value: 1, min: 0, max: 10, step: 1, label: 'test' }] }),
    gfxCat: () => 'test', gfxCatLabel: x => x, gfxValText: (_, value) => String(value),
    valToStep: (_, value) => value, stepToVal: (_, value) => value,
    t: k => k, escAttr: String, gfxUpdateDirty: noop, showLangOverlay: noop, setLangOverlayLabel: noop,
    syncLangButton: noop, hideLangOverlay: noop, requestAnimationFrame: callback => callback(),
    ...Object.fromEntries(['loadWinTweaks', 'loadBinds', 'loadProfile', 'loadHome', 'loadLog', 'loadBackups',
      'buildStatsSide', 'selectStatsSection', 'buildMaintenanceSide',  'refreshSuiteLanguage'].map(key => [key, noop]))
  });
  vm.runInContext(between('// ===== UI states', '// ===== /UI states'), context);
  vm.runInContext(between('async function loadGraphics(', 'function valToStep('), context);
  vm.runInContext(between('async function applyLang(l){', 'function refreshTranslatedControls(){'), context);
  await context.loadGraphics();
  if (!get('gr0').oninput) throw new Error(get('gfxList').html);
  get('gr0').value = 7;
  get('gr0').oninput();
  assert.equal(context.GFX[0].value, 7);
  assert.equal(context.GFX[0]._orig, 1);
  await context.applyLang('en');
  assert.equal(context.GFX[0].value, 7);
  assert.equal(context.GFX[0]._orig, 1);
  return { beforeLanguageSwitch: 7, afterLanguageSwitch: context.GFX[0].value, changedWithoutConfirmation: true };
}

function busyModalTabEscapes() {
  const listeners = {};
  const modal = { hasAttribute: () => false, setAttribute() {}, focus() {} };
  const back = { dataset: {}, querySelector: () => modal, querySelectorAll: () => [],
    addEventListener: (name, callback) => { listeners[name] = callback; } };
  const context = vm.createContext({ document: { getElementById: () => null, querySelector: () => null, activeElement: modal, body: { contains: () => true } },
    MutationObserver: class { observe() {} }, setTimeout: callback => callback() });
  vm.runInContext(between('function enhanceModal(back){', 'new MutationObserver(ms=>'), context);
  context.enhanceModal(back);
  let prevented = false;
  listeners.keydown({ key: 'Tab', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  return { busyDialogWithNoControls: true, tabDefaultPrevented: prevented };
}


test('language switch keeps unsaved graphics and original value', languageDiscardsGraphics);
test('Tab stays inside busy dialog without controls', busyModalTabEscapes);
test('failed Home data never claims an optimization score or healthy state', async () => {
  const elements = new Map();
  const get = id => { if(!elements.has(id)) elements.set(id, {style:{}, classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){},getAttribute:()=>null,toggleAttribute(){},textContent:'',innerHTML:''}); return elements.get(id); };
  const context = vm.createContext({HomeDashboard:require('../../src/DayZTweaker.App/wwwroot/home-dashboard.js'),H_CHECK:'',H_GO:'',H_BOLT:'',H_WARN:'',bridge:null,setButtonBusy(){},statusBadge:()=>'',MenuConfig:{svg:()=>''},
    document:{getElementById:get,createElement:()=>({}),querySelectorAll:()=>[],addEventListener(){},querySelector:()=>null},
    call:async()=>{throw new Error('unavailable')},t:x=>x,I18N:{tweak:x=>x,locale:()=> 'en-US'},esc:String,
    requestAnimationFrame:f=>f(),setTimeout,clearTimeout,tMon:x=>x});
  vm.runInContext(between('let homeLoading=','async function openRecommendation(reco){'),context);
  await context.loadHome();
  assert.equal(get('scoreVal').textContent,'—');
  assert.equal(get('homeScoreUnit').hidden,true);
  assert.equal(get('scoreSub').textContent,'home.unavailable');
  assert.equal(get('homeDescription').textContent,'home.monUnavail');
  assert.equal(get('homeReview').disabled,true);
  for(const key of ['cpu','gpu','ram','disk'])assert.equal(get('homeValue-'+key).textContent,'—');
  assert.equal(vm.runInContext('homeLoading',context),false);
});

test('imported bindings become saveable, preserving untouched actions and events', () => {
  const elements=new Map(); const get=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id)};
  const original=[{id:'A',label:'Action',chips:[{code:'kW',device:'Keyboard',label:'W',event:null}]},
    {id:'B',label:'Other',chips:[{code:'kS',device:'Keyboard',label:'S',event:null}]}];
  const context=vm.createContext({BINDS:structuredClone(original),dirty:new Set(),_bindOriginal:new Map(),
    pcChips:b=>b.chips,t:x=>x,cancelAssign(){},document:{getElementById:get}});
  vm.runInContext(between('function bindSignature(', "document.getElementById('bFile').onchange"),context);
  vm.runInContext('_bindOriginal=new Map(BINDS.map(b=>[b.id,bindSignature(b)]))',context);
  context.useBindProfile([{id:'A',chips:[{code:'kE',device:'Keyboard',label:'E',event:'hold'}]}]);
  assert.deepEqual([...context.dirty],['A']);
  assert.equal(context.BINDS[0].chips[0].event,'hold');
  assert.equal(context.BINDS[1].chips[0].code,'kS');
  assert.throws(()=>context.useBindProfile([{id:'A',chips:[]},{id:'unknown',chips:[]}]))
  assert.equal(context.BINDS[0].chips[0].code,'kE','invalid import is atomic');
  context.useBindProfile(original);
  assert.equal(context.dirty.size,0);
});
test('keyboard actions support Enter and Space and stop duplicate capture', () => {
  const listeners={}; let clicks=0, prevented=0, stopped=0;
  const el={setAttribute(k,v){this[k]=v},addEventListener(k,v){listeners[k]=v},click(){clicks++}};
  const context=vm.createContext({});vm.runInContext(between('function keyboardButton(', 'function mkKey('),context);
  context.keyboardButton(el);
  assert.equal(el.role,'button');assert.equal(el.tabIndex,0);
  for(const key of ['Enter',' ','Tab']) listeners.keydown({key,preventDefault(){prevented++},stopPropagation(){stopped++}});
  assert.equal(clicks,2);assert.equal(prevented,2);assert.equal(stopped,2);
});
test('recommendation selects its category and focuses its exact switch', async () => {
  const seen=[];const sw={dataset:{id:'TcpOptimization'},scrollIntoView(){seen.push('scroll')},focus(){seen.push('focus')}};
  const context=vm.createContext({document:{querySelectorAll:()=>[sw]},showPage:x=>seen.push(x),
    selectOptSection:x=>seen.push(x),optCat:()=> 'network',requestAnimationFrame:f=>f()});
  vm.runInContext(between('async function openRecommendation(', 'let GFX='),context);
  await context.openRecommendation({go:'optim',tweakId:'TcpOptimization'});
  assert.deepEqual(seen,['optim','network','scroll','focus']);
});

test('stacked dialogs keep the background inert until the last dialog closes', () => {
  const app={dataset:{},inert:false};const observers=[];const present=new Set();
  const context=vm.createContext({document:{querySelector:()=>app,activeElement:null,body:{contains:b=>present.has(b)}},
    MutationObserver:class{constructor(cb){this.cb=cb;observers.push(this)}observe(){}disconnect(){}},setTimeout(){}});
  vm.runInContext(between('function enhanceModal(back){','new MutationObserver(ms=>'),context);
  const back=()=>({dataset:{},querySelector:()=>({hasAttribute:()=>true}),querySelectorAll:()=>[],addEventListener(){}});
  const a=back(),b=back();present.add(a);present.add(b);
  context.enhanceModal(a);context.enhanceModal(b);assert.equal(app.inert,true);
  present.delete(a);observers[0].cb();assert.equal(app.inert,true);
  present.delete(b);observers[1].cb();assert.equal(app.inert,false);
});
