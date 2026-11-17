// Optional real Chromium regression check. No packages, user profile or native bridge required.
// node app/tests/frontend/power-draft-browser-check.cjs [path-to-chrome.exe]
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

    await evaluate("showPage('maintenance');selectMaintenance(OPT_POWER_KEY);true");
    await until("document.querySelectorAll('#powerSchemes .pw-use').length>0&&!_powerSettingsLoading&&!_powerLoading");
    await evaluate("window.__powerCalls=[];window.__powerCall=call;call=async(method,...args)=>{if(method==='setPowerSetting'||method==='setPowerScheme'){__powerCalls.push([method,...args]);return {ok:true};}return __powerCall(method,...args);};true");
    assert.equal(await evaluate("document.getElementById('powerApply').disabled"),true);
    await evaluate("document.querySelector('#powerSchemes .pw-use:not(:disabled)').click();document.querySelector('#powerSettings .sw').click()");
    assert.equal(await evaluate("__powerCalls.length"),0);
    assert.equal(await evaluate("document.getElementById('powerApply').disabled"),false);
    const layout=await evaluate("(()=>{const a=document.querySelector('.power-actions').getBoundingClientRect(),b=document.getElementById('powerSchemes').getBoundingClientRect();return {below:a.top>=b.bottom,refresh:document.getElementById('powerRefresh').closest('.power-actions')!==null,settings:!!document.querySelector('#optim .opt-center #powerSettings')&&!document.querySelector('#optPowerView #powerSettings')};})()");
    assert.equal(layout.below,true);assert.equal(layout.refresh,true);assert.equal(layout.settings,true);
    await evaluate("document.getElementById('powerApply').click()");
    await until("!_powerBusy&&document.getElementById('powerApply').disabled");
    assert.equal(await evaluate("_powerDraft.size"),1);
    assert.deepEqual(await evaluate("__powerCalls.map(c=>c[0])"),['setPowerScheme']);
    await evaluate("showPage('optim');selectOptSection('Система и питание');document.getElementById('powerSettingsApply').click()");
    await until("!_powerSettingsBusy&&document.getElementById('powerSettingsApply').disabled");
    const writes=await evaluate("__powerCalls");assert.equal(writes.length,2);assert.equal(writes[0][0],'setPowerScheme');assert.equal(writes[1][0],'setPowerSetting');
    assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,layout,writes,pageErrors:errors.length}));
  }finally{if(socket)socket.close();if(chrome)chrome.kill();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
