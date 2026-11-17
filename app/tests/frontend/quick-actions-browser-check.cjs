// Quick-action DOM regression check. Chrome with an isolated temporary profile and mock calls only.
// deviceScaleFactor 1/1.5 covers pixel density, not real Windows scaling or browser zoom.
// node app/tests/frontend/quick-actions-browser-check.cjs [path-to-chrome.exe]
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
// Chromium rounds computed lengths under the app's CSS zoom to layout units.
const pixels=(actual,expected)=>assert.ok(Math.abs(parseFloat(actual)-expected)<.02,`${actual} != ${expected}px`);
const root=path.resolve(__dirname,'../../src/DayZTweaker.App/wwwroot');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dt-quick-'));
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
    await evaluate("if(bridge)throw Error('Native bridge forbidden'); hideSplash(); homePoller.stop();");
    await until("!document.getElementById('splash')||getComputedStyle(document.getElementById('splash')).display==='none'");
    const screenshots=[],matrix=[];
    const titles={ru:{memory:'Освободить память',clean:'Очистка',network:'Проверить шлюз',diagnostics:'Диагностика'},en:{memory:'Free memory',clean:'Cleanup',network:'Check gateway',diagnostics:'Diagnostics'}};
    const notes={ru:'Очищает кэш Windows и освобождает память процессов. Во время очистки возможен кратковременный лаг. Для очистки кэша нужны права администратора. Эффект временный: память снова заполняется. Прирост FPS не гарантируется.',en:'Clears Windows caches and frees process memory. Cleanup may cause a brief lag. Clearing caches requires administrator rights. The effect is temporary: memory fills up again. FPS gains are not guaranteed.'};
    // Every action is deferred and resolved with demo data. Nothing calls the native bridge.
    await evaluate(`window.__calls=[];window.__pending=null;window.__pendingMethod=null;window.__originalCall=call;
      call=async(method,...args)=>{
        if(['freeMemory','previewCleanup','executeReviewedCleanup','getNetworkAdapters','diagnoseNetwork','getHardwareAnalysis'].includes(method)){
          __calls.push([method,...args]);__pendingMethod=method;
          return new Promise(resolve=>__pending=()=>{__pending=null;__pendingMethod=null;resolve(offline(method,args))});
        }
        return offline(method,args);
      };`);
    const screenshot=async name=>{const shot=await send('Page.captureScreenshot',{format:'png'});const file=path.join(temp,name+'.png');fs.writeFileSync(file,Buffer.from(shot.data,'base64'));screenshots.push(file);};
    const key=async(key,code,id)=>send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:id});
    const close=async()=>{await evaluate("document.querySelector('.quick-action-modal [data-act=cancel]').click()");await until("!document.querySelector('.quick-action-modal')&&!document.querySelector('.app').inert");};
    const checkLayout=async(selector,label)=>{
      const result=await evaluate(`(()=>{
        const host=document.querySelector(${JSON.stringify(selector)}),issues=[];
        const inside=r=>r.width>0&&r.height>0&&r.top>=-1&&r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
        const modal=host.classList.contains('quick-action-modal'),bounds=host.getBoundingClientRect();
        if(modal?!inside(bounds):bounds.left<-1||bounds.right>innerWidth+1)issues.push('host outside viewport');
        // Maintenance is a scrolling page; dialog actions must stay visible without scrolling.
        if(!modal&&bounds.bottom>innerHeight){
          const page=host.closest('.page');
          if(!page||!['auto','scroll'].includes(getComputedStyle(page).overflowY))issues.push('page cannot scroll');
        }
        if(document.documentElement.scrollWidth>innerWidth+1)issues.push('document horizontal overflow');
        for(const el of [host,...host.querySelectorAll('.opt-apply-content,.opt-apply-actions,.suite-toolbar,.suite-memory-summary')]){
          if(el.scrollWidth>el.clientWidth+1)issues.push(el.className+' horizontal overflow');
        }
        for(const button of host.querySelectorAll('button')){
          if(button.hidden||button.disabled||!button.getClientRects().length)continue;
          if(!modal)button.scrollIntoView({block:'nearest'});
          const r=button.getBoundingClientRect();
          if(!inside(r)){issues.push(button.textContent+' outside viewport');continue;}
          if(button.scrollWidth>button.clientWidth+1)issues.push(button.textContent+' clipped');
          const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          if(!button.contains(hit))issues.push(button.textContent+' covered');
          button.focus();if(document.activeElement!==button)issues.push(button.textContent+' not focusable');
        }
        return issues;
      })()`);
      assert.deepEqual(result,[],label);
    };
    const checkStage=async(action,stage,lang,label)=>{
      await until(`document.querySelector('.quick-action-modal')?.dataset.stage==='${stage}'`);
      await until("getComputedStyle(document.querySelector('.modal-back')).opacity==='1'&&!document.querySelector('.quick-action-modal').getAnimations().some(a=>a.playState==='running')");
      assert.equal(await evaluate("document.querySelector('.quick-action-modal h3').textContent"),titles[lang][action],label);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal').getAttribute('role')"),action==='clean'?'alertdialog':'dialog');
      assert.equal(await evaluate("(()=>{const m=document.querySelector('.quick-action-modal');return document.getElementById(m.getAttribute('aria-labelledby'))===m.querySelector('h3')&&!!document.getElementById(m.getAttribute('aria-describedby'))?.textContent})()"),true);
      assert.equal(await evaluate("document.querySelectorAll('[data-quick-trim],#suiteMemoryTrim').length"),0);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal [data-act=cancel]').disabled"),stage==='running');
      assert.equal(await evaluate("document.querySelector('.quick-action-modal [data-act=run]').hidden"),stage!=='review');
      if(stage==='review')assert.equal(await evaluate("document.querySelector('.quick-action-modal>p').textContent"),await evaluate("t('quick.reviewHint')"));
      await checkLayout('.quick-action-modal',label);
    };
    const run=async(action,lang,label)=>{await evaluate("document.querySelector('.quick-action-modal [data-act=run]').click()");await checkStage(action,'running',lang,label);};
    const resolve=async(method)=>{await until(`__pendingMethod==='${method}'`);await evaluate('__pending()');};
    for(const [width,height] of [[900,560],[1280,720]])for(const deviceScaleFactor of [1,1.5])for(const lang of ['ru','en']){
      const label=`${lang}-${width}x${height}-dsf${deviceScaleFactor}`;matrix.push({lang,width,height,deviceScaleFactor});
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false});
      await evaluate(`applyLang('${lang}')`);await until("!_langBusy&&!document.getElementById('langOverlay')");
      await evaluate("showPage('home');homePoller.stop();__calls=[];document.querySelector('[data-home-action=memory]').focus();document.querySelector('[data-home-action=memory]').click()");
      await checkStage('memory','review',lang,label);
      assert.equal(await evaluate("document.querySelector('.page.active').id"),'home');assert.deepEqual(await evaluate('__calls'),[]);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal .note:not(.demo)').textContent"),notes[lang]);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal input[type=checkbox]')"),null);
      await screenshot(label+'-memory-review');
      await run('memory',lang,label);assert.deepEqual(await evaluate('__calls'),[['freeMemory',true]]);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal').contains(document.activeElement)"),true);
      await key('Escape','Escape',27);assert.equal(await evaluate("document.querySelector('.quick-action-modal').dataset.stage"),'running');
      await resolve('freeMemory');
      await until("document.querySelector('.quick-action-modal')?.dataset.stage==='done'");
      assert.equal(await evaluate("document.activeElement.dataset.act"),'cancel');
      await checkStage('memory','done',lang,label);
      assert.ok(await evaluate("document.querySelector('.quick-action-modal').textContent.includes('→')"));
      assert.equal(await evaluate("document.querySelector('.quick-action-modal .note:not(.demo)').textContent"),notes[lang]);
      await screenshot(label+'-memory-done');
      await key('Escape','Escape',27);await until("!document.querySelector('.quick-action-modal')&&!document.querySelector('.app').inert");
      assert.equal(await evaluate("document.activeElement.dataset.homeAction"),'memory');
      await evaluate("homePoller.stop();__calls=[];document.querySelector('[data-home-action=clean]').click()");
      await checkStage('clean','review',lang,label);assert.deepEqual(await evaluate('__calls'),[]);
      await run('clean',lang,label);await resolve('previewCleanup');await checkStage('clean','review',lang,label);
      assert.deepEqual(await evaluate('__calls'),[['previewCleanup']]);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal [data-act=run]').disabled"),true);
      await evaluate("document.querySelector('[data-quick-category=temp]').click()");
      assert.equal(await evaluate("document.activeElement.dataset.quickCategory"),'temp');
      assert.equal(await evaluate("document.querySelector('.quick-action-modal [data-act=run]').disabled"),false);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal [data-act=run]').textContent"),await evaluate("t('quick.confirmClean')"));
      assert.deepEqual(await evaluate('__calls'),[['previewCleanup']]);
      await checkStage('clean','review',lang,label);await screenshot(label+'-clean-confirmation');
      await evaluate("document.querySelector('.quick-action-modal [data-act=run]').focus()");await key('Tab','Tab',9);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal').contains(document.activeElement)"),true);
      await run('clean',lang,label);assert.deepEqual(await evaluate('__calls'),[['previewCleanup'],['executeReviewedCleanup','demo','["temp"]']]);
      await resolve('executeReviewedCleanup');await checkStage('clean','done',lang,label);
      assert.equal(await evaluate("document.querySelector('.page.active').id"),'home');await close();
      for(const action of ['network','diagnostics']){
        await evaluate(`homePoller.stop();__calls=[];document.querySelector('[data-home-action=${action}]').click()`);
        await checkStage(action,'review',lang,label);assert.deepEqual(await evaluate('__calls'),[]);
        await run(action,lang,label);
        if(action==='network'){await resolve('getNetworkAdapters');await until("__pendingMethod==='diagnoseNetwork'");await checkStage(action,'running',lang,label);await resolve('diagnoseNetwork');}
        else await resolve('getHardwareAnalysis');
        await checkStage(action,'done',lang,label);
        assert.deepEqual(await evaluate('__calls.map(x=>x[0])'),action==='network'?['getNetworkAdapters','diagnoseNetwork']:['getHardwareAnalysis']);await close();
      }
      await evaluate("homePoller.stop();__calls=[];showPage('maintenance');selectMaintenance('memory')");
      await until("document.getElementById('suiteMemoryContent').textContent.length>0&&!suiteResourceBusy");
      assert.equal(await evaluate("document.getElementById('statsMemoryView').closest('.page').id"),'maintenance');
      assert.equal(await evaluate("getComputedStyle(document.getElementById('statsMemoryView')).display!=='none'"),true);
      assert.equal(await evaluate("document.querySelector('#maintenanceSide [data-section=memory]')!==null||MenuConfig.menus.maintenance.some(x=>x.id==='memory')"),true);
      assert.equal(await evaluate("document.querySelector('#statsMemoryView input[type=checkbox]')"),null);
      assert.equal(await evaluate("document.querySelector('#suiteMemoryContent>.suite-memory-note').textContent"),notes[lang]);
      assert.deepEqual(await evaluate('__calls'),[]);
      await checkLayout('#statsMemoryView',label+'-maintenance');
      await evaluate("document.getElementById('suiteMemoryFree').scrollIntoView({block:'nearest'})");await screenshot(label+'-maintenance');
      await evaluate("document.getElementById('suiteMemoryFree').focus();document.getElementById('suiteMemoryFree').click()");
      await checkStage('memory','review',lang,label);assert.deepEqual(await evaluate('__calls'),[]);
      assert.equal(await evaluate("document.querySelector('.quick-action-modal .note:not(.demo)').textContent"),notes[lang]);
      await run('memory',lang,label);assert.deepEqual(await evaluate('__calls'),[['freeMemory',true]]);
      await resolve('freeMemory');await checkStage('memory','done',lang,label);await close();
      await until('!suiteResourceBusy');assert.equal(await evaluate('document.activeElement.id'),'suiteMemoryFree');
      assert.deepEqual(await evaluate('__calls'),[['freeMemory',true]]);
      await evaluate("showPage('stats');selectStatsSection('processes')");
      assert.equal(await evaluate("getComputedStyle(document.getElementById('statsProcessesView')).display!=='none'"),true);
    }
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Emulation.setDeviceMetricsOverride',{width:800,height:600,deviceScaleFactor:1.5,mobile:false});
    await evaluate("applyLang('en')");await until("!_langBusy&&!document.getElementById('langOverlay')");
    await evaluate("showPage('home');homePoller.stop();call=async()=>new Promise(resolve=>__pending=resolve);document.querySelector('[data-home-action=memory]').click();document.querySelector('.quick-action-modal [data-act=run]').click()");
    await checkStage('memory','running','en','reduced-motion');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.quick-action-modal .spinner')).animationName"),'none');
    await evaluate("__pending({freedBytes:0,availableBeforeBytes:2097152,availableAfterBytes:2097152,trimmedProcesses:0,skipped:[],errors:['administrator required']})");
    await checkStage('memory','done','en','partial-error');
    assert.equal(await evaluate("document.querySelector('.quick-action-modal').textContent.includes('administrator required')"),true);await close();
    await evaluate("call=async()=>{throw Error('Memory cleanup requires administrator rights.')};document.querySelector('[data-home-action=memory]').click();document.querySelector('.quick-action-modal [data-act=run]').click()");
    await checkStage('memory','done','en','failed');
    assert.equal(await evaluate("document.querySelector('.quick-action-modal [role=alert]').textContent"),'Memory cleanup requires administrator rights.');
    assert.equal(await evaluate("document.querySelector('.quick-action-modal .opt-apply-summary')"),null);await close();
    await evaluate('call=__originalCall');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({ok:true,browser:'Chrome',matrix,scaleLimit:'deviceScaleFactor only; not Windows DPI or browser zoom',screenshots,pageErrors:errors.length,reducedMotion:true}));
  }finally{
    if(socket)socket.close();if(chrome)chrome.kill();server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
