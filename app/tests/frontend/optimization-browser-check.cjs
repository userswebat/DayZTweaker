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
    const presetPanels=await evaluate(`(()=>{
      const presets=document.querySelector('.opt-presets-panel'),summary=document.getElementById('optPanel');
      const a=presets.getBoundingClientRect(),b=summary.getBoundingClientRect();
      return {separate:!summary.contains(presets),width:a.width,summaryWidth:b.width,above:a.bottom<=b.top,keys:[...presets.querySelectorAll('button')].map(x=>x.dataset.preset)};
    })()`);
    assert.equal(presetPanels.separate,true);assert.equal(presetPanels.above,true);assert.ok(Math.abs(presetPanels.width-presetPanels.summaryWidth)<1);assert.deepEqual(presetPanels.keys,['standard','optimal','max']);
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
    const colors=await evaluate(`(()=>{
      const sw=[...document.querySelectorAll('#winTweaks .sw:not(.disabled)')].find(el=>el.offsetParent),original=sw.dataset.applied,restore=sw.dataset.canRestore,on=sw.classList.contains('on'),checks=[];
      const probe=document.createElement('span');document.body.appendChild(probe);sw.dataset.canRestore='true';
      for(const [actual,want,color] of [['NotApplied',false,'crit'],['NotApplied',true,'warn'],['Applied',true,'accent'],['Applied',false,'warn']]){
        sw.dataset.applied=actual;sw.classList.toggle('on',want);setOptRowState(sw,want,actual);probe.style.color='var(--'+color+')';
        // Disable transitions for this synchronous color assertion.
        const prior=sw.style.transition;sw.style.transition='none';checks.push({actual,want,match:getComputedStyle(sw).backgroundColor===getComputedStyle(probe).color});sw.style.transition=prior;
      }
      probe.remove();sw.dataset.applied=original;sw.dataset.canRestore=restore;sw.classList.toggle('on',on);updateOptSelInfo();return checks;
    })()`);
    assert.ok(colors.every(check=>check.match),JSON.stringify(colors));
    // Exercise the real demo rows in both themes, languages and requested window sizes.
    const switches=[];
    for(const [width,height] of [[1440,900],[1000,640]]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      for(const theme of ['dark','light'])for(const lang of ['ru','en']){
        await evaluate(`applyLang('${lang}')`);
        await until("!document.getElementById('langOverlay')");
        await evaluate(`document.documentElement.dataset.theme='${theme}';window.__samples=[...document.querySelectorAll('#winTweaks .sw:not(.disabled)')].filter(el=>el.offsetParent).slice(0,4).map(sw=>({sw,actual:sw.dataset.applied,restore:sw.dataset.canRestore,on:sw.classList.contains('on')}));`);
        const checks=await evaluate(`(async()=>{
          const states=[['NotApplied',false,'off','crit'],['NotApplied',true,'draft','warn'],['Applied',true,'applied','accent'],['Applied',false,'draft','warn']];
          __samples.forEach(({sw},i)=>{const [actual,on]=states[i];sw.dataset.applied=actual;sw.dataset.canRestore='true';sw.classList.toggle('on',on);setOptRowState(sw,on,actual);});
          __samples.forEach(({sw})=>getComputedStyle(sw,'::after').transform);
          await Promise.all(__samples.flatMap(({sw})=>sw.getAnimations({subtree:true}).map(animation=>animation.finished)));
          const probe=document.createElement('span');document.body.appendChild(probe);
          const result=__samples.map(({sw},i)=>{const [actual,on,state,color]=states[i],track=getComputedStyle(sw),thumb=getComputedStyle(sw,'::after');probe.style.color='var(--'+color+')';
            return {state:sw.dataset.state,expected:state,width:track.width,height:track.height,radius:track.borderRadius,color:track.backgroundColor===getComputedStyle(probe).color,
              thumbWidth:thumb.width,thumbHeight:thumb.height,thumbRadius:thumb.borderRadius,thumbLeft:thumb.left,thumbTop:thumb.top,transform:thumb.transform,
              trackColor:track.backgroundColor,thumbContrast:thumb.backgroundColor!==track.backgroundColor,thumbOpacity:thumb.opacity,thumbBorder:thumb.borderLeftWidth,transition:thumb.transitionProperty,on};});
          probe.remove();return result;
        })()`);
        assert.equal(checks.length,4);
        for(const check of checks){
          assert.equal(check.state,check.expected);pixels(check.width,36);pixels(check.height,20);assert.equal(check.radius,'8px');assert.equal(check.color,true);
          pixels(check.thumbWidth,14);pixels(check.thumbHeight,14);assert.equal(check.thumbRadius,'5px');pixels(check.thumbLeft,2);pixels(check.thumbTop,2);
          assert.equal(check.transform,check.on?'matrix(1, 0, 0, 1, 16, 0)':'none');assert.equal(check.thumbContrast,true);assert.equal(check.thumbOpacity,'1');assert.equal(check.thumbBorder,'0px');assert.match(check.transition,/transform/);
        }
        for(let i=0;i<checks.length;i++){
          const swPoint=await evaluate(`(()=>{const b=__samples[${i}].sw.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};})()`);
          await send('Input.dispatchMouseEvent',{type:'mouseMoved',...swPoint});await pause(220);
          assert.equal(await evaluate(`__samples[${i}].sw.matches(':hover')`),true);
          assert.equal(await evaluate(`getComputedStyle(__samples[${i}].sw).backgroundColor`),checks[i].trackColor);
        }
        const name=`switches-${width}x${height}-${theme}-${lang}.png`;
        fs.writeFileSync(path.join(temp,name),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
        switches.push({width,height,theme,lang,states:checks.map(x=>x.state),screenshot:path.join(temp,name)});
        await evaluate("__samples.forEach(({sw,actual,restore,on})=>{sw.dataset.applied=actual;sw.dataset.canRestore=restore;sw.classList.toggle('on',on);setOptRowState(sw,on,actual);});updateOptSelInfo()");
      }
    }
    await evaluate("document.documentElement.dataset.theme='dark';applyLang('ru')");
    await evaluate("window.__sw=[...document.querySelectorAll('#winTweaks .sw:not(.disabled)')].find(el=>el.offsetParent);__sw.focus();window.__before=__sw.classList.contains('on')");
    for(const [key,code,windowsVirtualKeyCode] of [[' ','Space',32],['Enter','Enter',13]]){
      await send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode});
      assert.equal(await evaluate("__sw.classList.contains('on')!==__before"),true);
      await evaluate("__before=__sw.classList.contains('on')");
    }
    // Click both ways without applying the draft or calling the native bridge.
    await evaluate("__sw.click()");assert.equal(await evaluate("__sw.classList.contains('on')!==__before"),true);
    await evaluate("__sw.click()");assert.equal(await evaluate("__sw.classList.contains('on')===__before"),true);
    const busy=await evaluate(`(()=>{const sw=__sw,original=sw.classList.contains('on'),result=[];sw.setAttribute('aria-busy','true');
      for(const on of [false,true]){sw.classList.toggle('on',on);const s=getComputedStyle(sw,'::before');result.push({on,left:s.left,inside:parseFloat(s.left)+parseFloat(s.width)<36,pointer:getComputedStyle(sw).pointerEvents});}
      sw.removeAttribute('aria-busy');sw.classList.toggle('on',original);
      sw.setAttribute('aria-disabled','true');const aria=getComputedStyle(sw).pointerEvents;sw.classList.add('disabled');const disabled=getComputedStyle(sw).pointerEvents;
      sw.classList.remove('disabled');sw.setAttribute('aria-disabled','false');return {result,aria,disabled};})()`);
    assert.deepEqual(busy.result,[{on:false,left:'5px',inside:true,pointer:'none'},{on:true,left:'21px',inside:true,pointer:'none'}]);assert.equal(busy.aria,'none');assert.equal(busy.disabled,'none');
    // Actual controls from other sections still inherit the unchanged pill switch.
    await evaluate("loadStartup();loadPowerSettings();initFpsOverlayCard()");
    await until("!!document.querySelector('#startupList .sw')&&!!document.querySelector('#powerSettings .sw')&&!!document.getElementById('fpsOvSw')");
    const baseSwitches=await evaluate(`['#startupList .sw','#powerSettings .sw','#autostartSw','#fpsOvSw'].map(selector=>{const sw=document.querySelector(selector),s=getComputedStyle(sw),thumb=getComputedStyle(sw,'::after');return {selector,width:s.width,height:s.height,radius:s.borderRadius,thumbRadius:thumb.borderRadius};})`);
    for(const sw of baseSwitches){pixels(sw.width,36);pixels(sw.height,20);assert.equal(sw.radius,'999px');assert.equal(sw.thumbRadius,'50%');}
    await evaluate("document.querySelector('#optPresetSegments [data-preset=optimal]').click()");
    assert.equal(await evaluate("document.getElementById('btnApplyTweaks').disabled"),false);
    assert.equal(await evaluate("_optPreset==='optimal'&&document.querySelector('#optPresetSegments [data-preset=optimal]').getAttribute('aria-pressed')==='true'"),true);
    await evaluate("document.querySelector('#winTweaks .sw:not(.disabled)').click()");
    assert.equal(await evaluate("_optPreset===null&&[...document.querySelectorAll('#optPresetSegments button')].every(b=>b.getAttribute('aria-pressed')==='false')"),true);
    await evaluate("[...document.querySelectorAll('#winTweaks .opt-info')].find(el=>el.offsetParent&&!el.hidden).focus()");
    assert.ok(await evaluate("document.querySelector('[role=tooltip]')?.textContent.length>0"),JSON.stringify({errors,state:await evaluate("({active:document.activeElement.outerHTML,tips:[...document.querySelectorAll('.opt-tooltip')].map(x=>x.outerHTML),inert:document.querySelector('.app').inert})")}));
    await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.activeElement.blur()");
    assert.equal(await evaluate("document.querySelectorAll('[role=tooltip]').length"),0);
    await evaluate("document.querySelectorAll('.toast').forEach(x=>x.remove())");
    const screenshot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(temp,'optimization.png'),Buffer.from(screenshot.data,'base64'));
    // Mock every operation before opening the dialog. These are memory-only calls.
    await evaluate(`window.__calls=[];window.__release=null;window.__realCall=call;call=async(method,...args)=>{
      __calls.push(method);if(method==='ensureRestorePoint')return {created:true};if(method==='applyOptimization')return new Promise(resolve=>__release=()=>resolve({success:true}));
      if(method==='restoreOptimization')return {success:true};if(method==='getWindowsTweaks')return _tweakSource;throw new Error('Unexpected mock operation: '+method);
    };window.__dialogResult=runOptApplyDialog([{id:'test-a',name:'Test A',apply:true},{id:'test-b',name:'Test B',apply:true}]);void 0;`);
    await until("!!document.querySelector('.opt-apply-modal')");
    assert.equal(await evaluate("document.querySelector('.opt-apply-modal').dataset.stage"),'review');
    assert.deepEqual(await evaluate('__calls'),[]);
    fs.writeFileSync(path.join(temp,'review.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    assert.equal(await evaluate("document.querySelector('.app').inert"),true);
    await evaluate("document.querySelector('.opt-apply-modal [data-act=apply]').click()");
    await until("typeof __release==='function'");
    assert.equal(await evaluate("document.querySelector('.opt-apply-modal').dataset.stage"),'running');
    fs.writeFileSync(path.join(temp,'running.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await evaluate("document.querySelector('.opt-apply-modal [data-act=cancel]').click();__release()");
    await until("document.querySelector('.opt-apply-modal')?.dataset.stage==='done'");
    assert.deepEqual(await evaluate("__calls.filter(x=>x==='applyOptimization')"),['applyOptimization']);
    assert.equal(await evaluate("document.querySelector('.opt-apply-reboot').hidden"),false);
    assert.equal(await evaluate("document.querySelector('.opt-apply-modal [data-act=apply]').textContent"),'Перезагрузить ПК');
    assert.equal(await evaluate("document.querySelectorAll('.opt-apply-modal').length"),1);
    fs.writeFileSync(path.join(temp,'done.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await evaluate("document.querySelector('.opt-apply-modal').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));__dialogResult");
    await until("!document.querySelector('.app').inert");
    // Every viewport/language combination keeps the toolbar removed and avoids horizontal overflow.
    const layouts=[];
    for(const width of [1400,1000,760]){
      await send('Emulation.setDeviceMetricsOverride',{width,height:760,deviceScaleFactor:1,mobile:false});
      for(const lang of ['ru','en']){
        await evaluate(`applyLang('${lang}')`);
        await evaluate("optChoosePreset('max')");
        const layout=await evaluate(`(()=>{const page=document.getElementById('optim');return {language:I18N.lang,removedToolbar:!document.querySelector('#optListHead,#optPresetHost,#optSearchBox,#suiteOptSearch'),overflow:page.scrollWidth>page.clientWidth+1,segments:document.querySelectorAll('#optPresetSegments button').length};})()`);
        assert.equal(layout.language,lang);assert.equal(layout.removedToolbar,true);assert.equal(layout.overflow,false);assert.equal(layout.segments,3);layouts.push({width,...layout});
      }
    }
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    assert.equal(await evaluate("getComputedStyle(document.querySelector('#winTweaks .sw'),'::after').transitionProperty"),'background');
    await evaluate("window.__zero=runOptApplyDialog([{id:'z',name:'Failure',apply:true}]);call=async method=>method==='ensureRestorePoint'?{created:false}:{success:false,message:'Test failure'};document.querySelector('.opt-apply-modal [data-act=apply]').click()");
    await until("document.querySelector('.opt-apply-modal')?.dataset.stage==='done'");
    assert.equal(await evaluate("document.querySelector('.opt-apply-reboot').hidden"),true);
    assert.equal(await evaluate("document.querySelector('.opt-apply-modal [data-act=apply]').hidden"),true);
    assert.equal(await evaluate("document.querySelector('.opt-apply-cancel').getAnimations().length"),0);
    await evaluate("document.querySelector('.opt-apply-cancel').click();call=__realCall");
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({ok:true,baseline,presetPanels,colors,switches,busy,baseSwitches,layouts,screenshot:path.join(temp,'optimization.png'),pageErrors:errors.length}));
  }finally{
    if(socket)socket.close();if(chrome)chrome.kill();server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
