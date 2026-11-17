// Optional real Chromium regression check. No packages, user profile or native bridge required.
// node app/tests/frontend/startup-power-layout-browser-check.cjs [path-to-chrome.exe]
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
// Chromium rounds computed lengths under the app's CSS zoom to layout units.
const pixels=(actual,expected)=>assert.ok(Math.abs(parseFloat(actual)-expected)<.02,`${actual} != ${expected}px`);
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dt-opt3-'));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return;}
    res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(data);});
});
(async()=>{
  let chrome,socket;
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    chrome=spawn(process.argv[2]||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
      '--headless=new','--disable-gpu','--in-process-gpu','--no-sandbox','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions',
      '--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+path.join(temp,'profile'),'about:blank'
    ],{windowsHide:true,stdio:['ignore','ignore','pipe']});
    let launchError;chrome.on('error',e=>launchError=e);chrome.stderr.on('data',()=>{});
    const portFile=path.join(temp,'profile','DevToolsActivePort');
    for(let n=0;!fs.existsSync(portFile)&&n<100;n++){if(launchError)throw launchError;await pause(100);}
    const port=fs.readFileSync(portFile,'utf8').split('\n')[0];
    let targets;for(let attempt=0;attempt<30;attempt++){try{targets=await(await fetch('http://127.0.0.1:'+port+'/json')).json();break;}catch(e){if(attempt===29)throw e;await pause(100);}}
    socket=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
    let serial=0;const waiting=new Map(),errors=[];
    socket.addEventListener('message',event=>{const message=JSON.parse(event.data);if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);if(message.id){const task=waiting.get(message.id);waiting.delete(message.id);if(message.error)task.reject(new Error(JSON.stringify(message.error)));else task.resolve(message.result);}});
    const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;waiting.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result?.value;};
    const until=async expression=>{for(let n=0;n<80;n++){if(await evaluate(expression))return;await pause(50);}throw new Error('Timeout: '+expression);};
    await send('Runtime.enable');await send('Page.enable');await send('Emulation.setFocusEmulationEnabled',{enabled:true});
    await send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/index.html'});
    await until("document.readyState==='complete'&&typeof NavigationApp!=='undefined'");
    await evaluate("if(bridge)throw new Error('Native bridge forbidden in this test'); hideSplash(); showPage('optim'); loadWinTweaks()");
    await until("document.querySelectorAll('#winTweaks .sw').length>0");
    await until("!document.getElementById('splash')||getComputedStyle(document.getElementById('splash')).display==='none'");


    let checks=0;
    const check=async(expression,expected=true)=>{assert.deepEqual(await evaluate(expression),expected,expression);checks++;};
    await evaluate(`window.__calls=[];window.__baseCall=call;window.__startup=[{id:'a',name:'App A',source:'Реестр',scope:'Пользователь',enabled:true,command:'C:/a.exe'},{id:'b',name:'App B',source:'Реестр',scope:'Пользователь',enabled:true,command:'C:/b.exe'},{id:'c',name:'App C',source:'Реестр',scope:'Пользователь',enabled:false,command:'C:/c.exe'}];window.__settings={hibernation:false,throttlingDisabled:false};window.__schemes=[{guid:'old',name:'Сбалансированная',active:true},{guid:'new',name:'Test plan with a very long name '.repeat(6),active:false}];window.__fail='';window.__readFail='';window.__hold='';call=async(method,...args)=>{if(bridge)throw Error('Native bridge forbidden');if(method==='getStartupItems'){if(__readFail==='startup')throw Error('Read failed');return structuredClone(__startup)}if(method==='getPowerSchemes')return structuredClone(__schemes);if(method==='getPowerSettings'){if(__readFail==='settings')throw Error('Read failed');return {...__settings}}if(['setStartupEnabled','deleteStartupItem','setPowerSetting','setPowerScheme'].includes(method)){__calls.push([method,...args]);if(__hold===args[0])await new Promise(r=>window.__release=r);if(__fail===args[0])return {success:false,message:'Mock partial failure'};if(method==='setStartupEnabled')__startup.find(it=>it.id===args[0]).enabled=args[1];if(method==='deleteStartupItem')__startup=__startup.filter(it=>it.id!==args[0]);if(method==='setPowerSetting')__settings[args[0]==='throttling'?'throttlingDisabled':'hibernation']=args[1];if(method==='setPowerScheme')__schemes.forEach(it=>it.active=it.guid===args[0]);return {ok:true}}return __baseCall(method,...args)};showPage('maintenance');selectMaintenance(OPT_STARTUP_KEY);true`);
    await until("!_startupLoading&&_startupReady&&_startupItems[0]?.id==='a'");
    await check("(()=>{const a=document.getElementById('startupList').getBoundingClientRect(),b=document.getElementById('startupApply').getBoundingClientRect();return b.top>=a.bottom&&document.getElementById('startupRefresh').parentElement===document.getElementById('startupApply').parentElement})()");
    await check("document.getElementById('startupStatus').getAttribute('role')==='status'&&document.getElementById('startupStatus').getAttribute('aria-live')==='polite'");
    await evaluate("document.querySelector('[data-startup-id=a] .sw').click();true");
    await check("__calls.length",0);await check("_startupDraft.size",1);
    await evaluate("document.querySelector('[data-startup-id=a] .sw').click();true");await check("_startupDraft.size",0);
    await evaluate("document.querySelector('[data-startup-id=b] .su-del').click();true");
    await check("document.querySelector('[data-startup-id=b]').classList.contains('startup-pending-delete')&&!document.querySelector('#maintenance .modal')");
    await evaluate("applyLang('en')");await check("document.querySelector('[data-startup-id=b] .su-del').textContent",'Undo deletion');
    await evaluate("loadStartup()");await check("_startupDraft.get('b').delete",true);
    await evaluate("applyLang('ru')");await check("document.querySelector('[data-startup-id=b] .su-del').textContent",'Отменить удаление');
    await evaluate("document.querySelector('[data-startup-id=b] .su-del').click();document.querySelector('[data-startup-id=a] .sw').click();document.querySelector('[data-startup-id=b] .sw').click();document.querySelector('[data-startup-id=c] .sw').click();true");
    await evaluate("loadStartup()");await check("_startupDraft.size",3);
    await evaluate("selectMaintenance(OPT_POWER_KEY);true");await until("!_powerLoading");await evaluate("selectMaintenance(OPT_STARTUP_KEY);true");await until("!_startupLoading");await check("_startupDraft.size",3);
    await evaluate("applyLang('en')");await check("_startupDraft.size",3);await check("document.getElementById('startupStatus').textContent.includes('Pending changes: 3')");
    await evaluate("__fail='b';__hold='a';document.getElementById('startupApply').click();true");await until("typeof __release==='function'");
    await evaluate("applyStartupDraft();loadStartup();stageStartupDelete('c');document.querySelector('[data-startup-id=c] .sw').click();true");
    await check("__calls.length",1);await check("!_startupDraft.get('c').delete&&_startupDraft.get('c').enabled===true&&document.getElementById('startupRefresh').disabled");
    await evaluate("__hold='';__release();true");await until("!_startupBusy");await check("[..._startupDraft.keys()]",['b','c']);await check("document.getElementById('startupStatus').textContent.includes('Save failed')");
    await check("document.getElementById('startupStatus').textContent.includes('Saved: 1. Remaining: 2')");
    await evaluate("__fail='';document.getElementById('startupApply').click();true");await until("!_startupBusy&&_startupDraft.size===0");await check("__calls.map(c=>c[1])",['a','b','b','c']);
    await evaluate("document.querySelector('[data-startup-id=b] .su-del').click();document.getElementById('startupApply').click();true");await until("!!document.querySelector('.modal-back.show [data-act=cancel]')");
    await check("__calls.filter(c=>c[0]==='deleteStartupItem').length",0);
    await until("document.activeElement===document.querySelector('.modal-back [data-act=cancel]')");
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await until("!_startupBusy&&!document.querySelector('.modal-back')");await check("_startupDraft.size",1);
    await evaluate("document.getElementById('startupApply').click();true");await until("!!document.querySelector('.modal-back.show')");await evaluate("document.querySelector('.modal-back [data-act=ok]').click();true");await until("!_startupBusy&&!document.querySelector('.modal-back')");await check("__calls.filter(c=>c[0]==='deleteStartupItem').length",1);
    await evaluate("window.__startupRetained=document.querySelector('[data-startup-id=a]');__startupRetained.querySelector('.sw').click();__readFail='startup';loadStartup()");await check("_startupDraft.size",1);await check("!_startupReady&&document.getElementById('startupApply').disabled&&!_startupLoading&&document.getElementById('startupList').getAttribute('aria-busy')==='false'");
    await check("document.querySelector('[data-startup-id=a]')===__startupRetained");
    await evaluate("__startupRetained.querySelector('.sw').click();true");await check("_startupDraft.size",1);
    await evaluate("__readFail='';__startup=__startup.filter(it=>it.id!=='a');loadStartup()");await check("_startupDraft.size",0);await check("document.getElementById('startupStatus').textContent.includes('Missing entries')");
    await evaluate("__startup=[];loadStartup()");await check("_startupItems.length===0&&!_startupLoading&&document.getElementById('startupApply').disabled");
    // Power settings live outside the destructive render of winTweaks and outside its presets/actions.
    await evaluate("showPage('optim');selectOptSection('Система и питание');loadWinTweaks()");await until("!_powerSettingsLoading");
    await check("!!document.querySelector('#optim .opt-center #powerSettings')&&!document.querySelector('#winTweaks #powerSettings')&&!document.querySelector('#optPowerView #powerSettings')");
    await check("getComputedStyle(document.getElementById('powerSettingsPanel')).display!=='none'");
    await evaluate("document.querySelectorAll('#powerSettings .sw').forEach(sw=>sw.click());true");await check("_powerDraft.size",2);
    await evaluate("applyOptPreset('standard');loadWinTweaks(true)");await until("!_powerSettingsLoading");await check("_powerDraft.size",2);
    await evaluate("document.getElementById('optCancel').click();true");await check("_powerDraft.size",2);
    await evaluate("selectOptSection('Игровые функции Windows');true");await check("getComputedStyle(document.getElementById('powerSettingsPanel')).display==='none'");await evaluate("selectOptSection('Система и питание');true");
    await evaluate("applyLang('ru')");await until("!_powerSettingsLoading");await check("document.getElementById('powerSettingsApply').textContent",'Применить настройки питания');await check("_powerDraft.size",2);
    await evaluate("showPage('maintenance');selectMaintenance(OPT_POWER_KEY);true");await until("!_powerLoading");await check("document.getElementById('powerApply').disabled");
    await evaluate("document.querySelector('[data-guid=new].pw-use').click();true");await check("document.querySelector('#powerSchemes .ostat').closest('.row').querySelector('.pw-use').dataset.guid",'old');
    await evaluate("document.getElementById('powerApply').click();true");await until("!_powerBusy");await check("_powerDraft.size",2);await check("__calls.filter(c=>c[0]==='setPowerSetting').length",0);
    await check("document.querySelector('#powerSchemes .ostat').closest('.main').querySelector('[data-i18n-data]').tagName",'SPAN');
    await evaluate("applyLang('en')");await check("document.querySelector('#powerSchemes .ostat').textContent",'Active');
    await check("document.querySelector('#powerSchemes .ostat').closest('.row').querySelector('.pw-use').dataset.guid",'new');
    await evaluate("__fail='throttling';__hold='hibernation';showPage('optim');selectOptSection('Система и питание');document.getElementById('powerSettingsApply').click();true");await until("_powerSettingsBusy&&_powerDraft.size===2");
    await evaluate("applyPowerSettingsDraft();loadPowerSettings();document.querySelector('#powerSettings .sw').click();true");await check("__calls.filter(c=>c[0]==='setPowerSetting').length",1);
    await evaluate("__hold='';__release();true");await until("!_powerSettingsBusy");await check("[..._powerDraft.keys()]",['throttling']);await check("document.getElementById('powerSettingsStatus').textContent.includes('Save failed')");
    await evaluate("__readFail='settings';loadPowerSettings()");await check("_powerDraft.size",1);await check("!_powerSettingsReady&&document.getElementById('powerSettingsApply').disabled");
    await evaluate("__readFail='';loadPowerSettings()");await check("_powerDraft.size",1);
    await evaluate("__fail='';document.getElementById('powerSettingsApply').click();true");await until("!_powerSettingsBusy&&_powerDraft.size===0");await check("__calls.filter(c=>c[0]==='setPowerSetting'&&c[1]==='hibernation').length",1);
    await check("__settings.hibernation&&__settings.throttlingDisabled");
    // Keyboard Space changes the local draft; repeating it returns to clean.
    await evaluate("document.querySelector('#powerSettings .sw').focus();true");await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});await check("_powerDraft.size",1);await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});await check("_powerDraft.size",0);
    await evaluate("__startup=[{id:'long',name:'Long startup application '.repeat(10),source:'Реестр',scope:'Пользователь',enabled:true,command:'C:/some-long-path/'.repeat(20)}];loadStartup()");
    await evaluate("stageStartupDelete('long');true");
    await check("document.getElementById('powerSettingsStatus').getAttribute('role')==='status'&&document.getElementById('powerSettingsStatus').getAttribute('aria-live')==='polite'");
    for(const lang of ['ru','en']){
      await evaluate(`applyLang('${lang}')`);await until("!_powerSettingsLoading");
      for(const width of [1000,800]){
        await send('Emulation.setDeviceMetricsOverride',{width,height:650,deviceScaleFactor:1,mobile:false});
        for(const section of ['settings','schemes','startup']){
          await evaluate(section==='settings'?"showPage('optim');selectOptSection('Система и питание');true":`showPage('maintenance');selectMaintenance(${section==='schemes'?'OPT_POWER_KEY':'OPT_STARTUP_KEY'});true`);await until("!_powerLoading&&!_startupLoading");
          const selector=section==='settings'?'#powerSettingsPanel':section==='schemes'?'#powerSchemes':'#startupList';
          await check(`(()=>{const el=document.querySelector('${selector}'),r=el.getBoundingClientRect();return r.width>0&&el.scrollWidth<=el.clientWidth+1&&r.right<=innerWidth+1&&document.documentElement.scrollWidth<=innerWidth+1})()`);
        }
      }
    }
    assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,checks,pageErrors:errors.length,nativeBridge:false,mockWrites:await evaluate('__calls.length')}));
  }finally{if(socket)socket.close();if(chrome)chrome.kill();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
