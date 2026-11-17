// Optional real Chromium regression check. No packages, user profile or native bridge required.
// node app/tests/frontend/popup-glass-browser-check.cjs [path-to-chrome.exe]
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

    const materials=[];
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'no-preference'},{name:'forced-colors',value:'none'}]});
    for(const theme of ['dark','light']){
      await evaluate(`document.documentElement.dataset.theme='${theme}'`);
      await evaluate(`window.__glassDialog=runOptApplyDialog(Array.from({length:20},(_,i)=>({id:'glass-'+i,name:'Проверка длинного названия настройки Windows '+(i+1),apply:true})));true`);
      await until("document.querySelector('.modal-back.show .modal')!==null");
      const result=await evaluate(`(()=>{
        const classes=['modal','dd-pop','opt-tooltip','toast','card','panel','suite-card','settings-card','bpanel','mcard','home-hero','home-metric','home-categories','home-shortcut','home-session','tile','lo-box','suite-memory-summary','opt-apply-panel','opt-presets-panel','kbtip'];
        return classes.map(className=>{
          const sample=className==='modal'?document.querySelector('.modal'):document.createElement('div');
          if(className!=='modal'){sample.className=className;document.body.appendChild(sample);}
          const s=getComputedStyle(sample),data={className,background:s.backgroundColor,blur:s.backdropFilter,shadow:s.boxShadow};
          if(className!=='modal')sample.remove();return data;
        });
      })()`);
      const reference=result.find(sample=>sample.className==='dd-pop');
      for(const sample of result){assert.match(sample.blur,/blur\(12px\)/,JSON.stringify(sample));assert.equal(sample.background,reference.background);assert.equal(sample.blur,reference.blur);if(['modal','dd-pop','opt-tooltip','toast'].includes(sample.className))assert.notEqual(sample.shadow,'none');assert.ok(parseFloat(sample.background.split(',').at(-1))<=.56);}
      const actualPanels=await evaluate(`(()=>[...document.querySelectorAll('.card,.panel,.suite-card,.settings-card,.bpanel,.mcard,.home-hero,.home-metric,.home-categories,.home-shortcut,.home-session,.tile,.lo-box,.suite-memory-summary,.opt-apply-panel,.opt-presets-panel,#maintenanceContent')].map(el=>({name:el.id||el.className,background:getComputedStyle(el).backgroundColor,blur:getComputedStyle(el).backdropFilter})))()`);
      assert.ok(actualPanels.length>0);
      assert.deepEqual(actualPanels.filter(panel=>panel.background!==reference.background||panel.blur!==reference.blur),[]);
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      const legacyTip=await evaluate(`(()=>{const button=document.createElement('button');button.className='info';button.dataset.tip='Проверка подсказки';document.querySelector('.modal').appendChild(button);button.focus();const style=getComputedStyle(button,'::after'),result={background:style.backgroundColor,blur:style.backdropFilter};button.remove();return result;})()`);
      assert.equal(legacyTip.background,reference.background);assert.equal(legacyTip.blur,reference.blur);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
      assert.match(await evaluate("getComputedStyle(document.querySelector('.modal')).backdropFilter"),/blur\(12px\)/);
      await evaluate("document.documentElement.removeAttribute('data-popup-glass')");
      const reduced=await evaluate("(()=>{const s=getComputedStyle(document.querySelector('.modal'));return {blur:s.backdropFilter,bg:s.backgroundColor};})()");
      assert.equal(reduced.blur,'none');assert.match(reduced.bg,/^rgb\(/);
      await evaluate("document.documentElement.dataset.popupGlass='true'");
      await send('Emulation.setEmulatedMedia',{features:[{name:'forced-colors',value:'active'}]});
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.modal')).backdropFilter"),'none');
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'no-preference'},{name:'forced-colors',value:'none'}]});
      await evaluate(`window.__glassCall=call;call=async(method,...args)=>method==='ensureRestorePoint'?{created:false,message:'Точка восстановления уже существует. Используются сохранённые данные.'}:method==='applyOptimization'?{success:args[0]!=='glass-8'&&args[0]!=='glass-9',state:args[0]==='glass-9'?'Unsupported':undefined,message:'Тестовый результат операции, без изменения Windows'}:__glassCall(method,...args);document.querySelector('.opt-apply-modal [data-act=apply]').click();true`);
      await until("document.querySelector('.opt-apply-modal')?.dataset.stage==='done'");
      await evaluate("document.querySelector('.opt-apply-content').scrollTop=0");
      const geometry=await evaluate(`(()=>[...document.querySelectorAll('.opt-apply-step')].map(row=>({width:row.getBoundingClientRect().width,textWidth:row.querySelector('div').getBoundingClientRect().width,oldInfo:row.classList.contains('info')})))()`);
      assert.equal(geometry.length,21);assert.ok(geometry.every(row=>row.width>200&&row.textWidth>150&&!row.oldInfo),JSON.stringify(geometry));
      fs.writeFileSync(path.join(temp,'glass-'+theme+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
      await evaluate("document.querySelector('.opt-apply-modal [data-act=cancel]').click();call=__glassCall;__glassDialog");
      materials.push({theme,result,reduced});
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({ok:true,materials,dark:path.join(temp,'glass-dark.png'),light:path.join(temp,'glass-light.png'),pageErrors:errors.length}));
  }finally{
    if(socket)socket.close();if(chrome)chrome.kill();server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
