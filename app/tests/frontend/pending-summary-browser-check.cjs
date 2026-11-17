// Optional real Chromium regression check. No packages, user profile or native bridge required.
// node app/tests/frontend/optimization-browser-check.cjs [path-to-chrome.exe]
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
    const help=await evaluate(`(()=>[...document.querySelectorAll('#winTweaks .opt-info:not(.opt-why)')].map(button=>({text:button.dataset.tip,mask:button.querySelector('.opt-info-mark')?getComputedStyle(button.querySelector('.opt-info-mark')).maskImage:'none'})))()`);
    assert.ok(help.length>0);
    assert.equal(await evaluate("document.querySelectorAll('#winTweaks .opt-why').length"),0);
    assert.ok(help.every(item=>!/Нет сохранённого исходного состояния|No saved original state/i.test(item.text)));
    assert.ok(help.every(item=>item.text&&!/ожидаемый эффект|прирост.*fps|expected effect|fps benefit/i.test(item.text)));
    assert.ok(help.every(item=>item.mask.includes('tweak-info.png')));
    const baseline=await evaluate(`(()=>{
      const active=document.querySelector('#optSide [aria-current="page"]'),sw=document.querySelector('#winTweaks .sw');
      return {rows:document.querySelectorAll('#winTweaks .sw').length,removed:document.querySelectorAll('#optTitle,#optCategoryHead,#optSelInfo,#optChanges,#optRestorePoints,.opt-tweak-icon,.opt-more,.opt-row-status').length,
        bar:getComputedStyle(active,'::before').width,border:getComputedStyle(active).borderTopWidth,progress:!!active.querySelector('.navigation-progress'),switchRadius:getComputedStyle(sw).borderRadius,
        presetBeforeSummary:document.getElementById('optPresetSegments').getBoundingClientRect().top<document.getElementById('optSummary').getBoundingClientRect().top,
        removedToolbar:!document.querySelector('#optListHead,#optPresetHost,#optSearchBox,#suiteOptSearch'),
        label:document.getElementById('btnApplyTweaks').textContent,disabled:document.getElementById('btnApplyTweaks').disabled,demo:!document.getElementById('optimDemo').hidden};})()`);
    assert.ok(baseline.rows>0);assert.equal(baseline.removed,0);assert.ok(Math.abs(parseFloat(baseline.bar)-3)<.02);assert.equal(baseline.border,'0px');assert.equal(baseline.switchRadius,'8px');assert.equal(baseline.progress,true);assert.equal(baseline.presetBeforeSummary,true);assert.equal(baseline.removedToolbar,true);assert.equal(baseline.label,'Применить');assert.equal(baseline.disabled,true);assert.equal(baseline.demo,true);
    const pendingCounts=await evaluate(`(()=>{
      window.__pendingSamples=[...document.querySelectorAll('#winTweaks .sw:not(.disabled)')].slice(0,8).map((sw,i)=>{
        const item=_tweakSource.find(x=>x.id===sw.dataset.id),saved={sw,item,state:item.state,restore:item.canRestore,on:sw.classList.contains('on'),actual:sw.dataset.applied,canRestore:sw.dataset.canRestore};
        item.state=i<5?'NotApplied':'Applied';item.canRestore=true;sw.dataset.applied=item.state;sw.dataset.canRestore='true';sw.classList.toggle('on',i<5);return saved;
      });updateOptSelInfo();return {apply:document.getElementById('optWillApplyText').textContent,revert:document.getElementById('optWillRevertText').textContent,hidden:document.getElementById('optPendingCounts').hidden};
    })()`);
    assert.equal(pendingCounts.apply,'Будет применено: 5');assert.equal(pendingCounts.revert,'Будет отменено: 3');assert.equal(pendingCounts.hidden,false);
    fs.writeFileSync(path.join(temp,'pending-summary.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await evaluate("__pendingSamples.forEach(s=>{s.item.state=s.state;s.item.canRestore=s.restore;s.sw.dataset.applied=s.actual;s.sw.dataset.canRestore=s.canRestore;s.sw.classList.toggle('on',s.on);});updateOptSelInfo()");
    assert.equal(await evaluate("document.getElementById('optPendingCounts').hidden"),true);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({ok:true,pendingCounts,screenshot:path.join(temp,'pending-summary.png'),pageErrors:errors.length}));
  }finally{if(socket)socket.close();if(chrome)chrome.kill();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
