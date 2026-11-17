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

    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await until("document.querySelector('#mainSidebar .navigation-active-indicator:not([hidden])')!==null");
    const movement=await evaluate(`(async()=>{
      const marker=document.querySelector('#mainSidebar .navigation-active-indicator');
      showPage('home');navigationSync();await new Promise(r=>setTimeout(r,220));
      const before=marker.getBoundingClientRect().y;
      document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));showPage('network');navigationSync();
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const moving=marker.getAnimations().some(a=>a.playState==='running');
      showPage('settings');navigationSync();await new Promise(r=>setTimeout(r,230));
      const active=document.querySelector('#mainSidebar .navigation-item[aria-current="page"]'),a=active.getBoundingClientRect(),b=marker.getBoundingClientRect();
      return {moving,before,after:b.y,error:Math.abs(a.y-b.y),count:document.querySelectorAll('#mainSidebar .navigation-active-indicator').length};
    })()`);
    assert.equal(movement.moving,true);assert.equal(movement.count,1);assert.ok(movement.error<2,JSON.stringify(movement));assert.notEqual(movement.before,movement.after);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const reduced=await evaluate(`(async()=>{showPage('optim');navigationSync();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return document.querySelector('#mainSidebar .navigation-active-indicator').getAnimations().length;})()`);
    assert.equal(reduced,0);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({ok:true,movement,reduced,pageErrors:errors.length}));
  }finally{if(socket)socket.close();if(chrome)chrome.kill();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
