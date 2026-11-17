(function(root){
  'use strict';
  const finite=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
  const percent=value=>{const n=finite(value);return n!==null&&n>=0&&n<=100?n:null;};
  const nonnegative=value=>{const n=finite(value);return n!==null&&n>=0?n:null;};
  const knownTweak=x=>x?.implemented===true&&['Applied','NotApplied','PartiallyApplied'].includes(x.state);
  function summarize(tweaks,monitoring,categoryOf,sourceOf){
    const applicable=(Array.isArray(tweaks)?tweaks:[]).filter(knownTweak);
    const sections=(Array.isArray(monitoring?.sections)?monitoring.sections:[]).filter(s=>['Good','Middle','Bad'].includes(s.level));
    const categories=Array.from({length:5},()=>({applied:0,total:0,ratio:null,sources:[]}));
    for(const x of applicable){const i=categoryOf(x);if(!Number.isInteger(i)||i<0||i>=5)continue;
      const c=categories[i];c.total++;if(x.state==='Applied')c.applied++;
      if(typeof sourceOf==='function'){const key=sourceOf(x);if(key!==undefined&&key!==null){let s=c.sources.find(e=>e.key===key);if(!s)c.sources.push(s={key,applied:0,total:0});s.total++;if(x.state==='Applied')s.applied++;}}}
    for(const c of categories)if(c.total)c.ratio=c.applied/c.total;
    const applied=applicable.filter(x=>x.state==='Applied').length;
    const score=applicable.length&&sections.length?Math.round(70*applied/applicable.length+30*sections.filter(x=>x.level==='Good').length/sections.length):null;
    return {score,categories,applicable,sections};
  }
  function metrics(report){
    const s=report?.sensors?.available===false?{}:(report?.sensors||{}),ram=report?.ram,disk=report?.disk;
    const total=nonnegative(ram?.totalGb),used=nonnegative(ram?.usedGb),validRam=total!==null&&total>0&&used!==null&&used<=total;
    const diskTotal=nonnegative(disk?.totalGb),diskFree=nonnegative(disk?.freeGb);
    return {cpuLoad:percent(s.cpuLoad)??percent(report?.cpu?.loadPercent),gpuLoad:percent(s.gpuLoad),
      cpuTemp:nonnegative(s.cpuTempC),gpuTemp:nonnegative(s.gpuTempC),
      ramLoad:validRam?100*used/total:null,ramFree:validRam?Math.round((total-used)*10)/10:null,ramTotal:validRam?total:null,
      diskFree:diskTotal!==null&&diskTotal>0&&diskFree!==null&&diskFree<=diskTotal?diskFree:null,
      diskTotal:diskTotal!==null&&diskTotal>0?diskTotal:null,drive:typeof disk?.drive==='string'?disk.drive:''};
  }
  function lastSession(rows){
    return (Array.isArray(rows)?rows:[]).filter(x=>x&&typeof x.endUtc==='string'&&Number.isFinite(Date.parse(x.endUtc))&&
      finite(x.durationMinutes)!==null&&x.durationMinutes>=0).sort((a,b)=>Date.parse(b.endUtc)-Date.parse(a.endUtc))[0]||null;
  }
  function summaryTitle(score,count){return score===null?'home.unavailable':count>0?'dash.beforeGame':'home.noRecos';}
  function recommendationForm(count,language){
    if(language!=='ru')return count===1?'one':'many';
    const n=Math.abs(count)%100,last=n%10;
    return n>=11&&n<=14?'many':last===1?'one':last>=2&&last<=4?'few':'many';
  }
  function sparkline(history,key){
    const samples=history.slice(-40),segments=[];let current=[];
    samples.forEach((sample,i)=>{
      const value=percent(sample?.[key]);
      if(value===null){if(current.length)segments.push(current);current=[];return;}
      current.push([samples.length>1?i/(samples.length-1)*240:240,54-value/100*50]);
    });
    if(current.length)segments.push(current);
    return segments;
  }
  // Общие углы вершин и подписей; CSS добавляет отступ от полного радиуса.
  function radarAxes(){
    return Array.from({length:5},(_,i)=>{
      const angle=-Math.PI/2+i*2*Math.PI/5,x=Math.cos(angle),y=Math.sin(angle);
      return {x,y,align:Math.abs(x)<.01?'center':x<0?'right':'left',vertical:y<-.5?'above':y>.5?'below':'middle'};
    });
  }
  // Столбики шкалы оценки: высота i-го = 30% + 70%*i/(n-1); закрашен, если (i+1)*100/n <= score. Нет оценки - все не закрашены.
  function scoreBars(score,count=40){
    const n=Number.isInteger(count)&&count>0?count:40,value=percent(score);
    return Array.from({length:n},(_,i)=>({index:i,height:n>1?Math.round((12+88*(i/(n-1))**2)*10)/10:100,filled:value!==null&&(i+1)*100<=value*n}));
  }
  // Строка железа: только реальные поля getMonitoring; нет поля - элемент не выводится. ОЗУ - число ГБ (единицу подписывает UI).
  function hardwareLine(report){
    const result=[],name=v=>typeof v==='string'&&v.trim()?v.trim():null;
    const cpu=name(report?.cpu?.name),gpu=name(report?.gpu?.name),ram=finite(report?.ram?.totalGb);
    if(cpu)result.push({kind:'cpu',text:cpu});
    if(gpu)result.push({kind:'gpu',text:gpu});
    if(ram!==null&&ram>0){const value=Math.round(ram*10)/10;result.push({kind:'ram',text:String(value),value});}
    return result;
  }
  function createPoller({load,visible,schedule=setTimeout,cancel=clearTimeout,interval=15000}){
    let active=false,running=false,timer=null;
    function tick(){timer=null;if(!active||!visible()||running)return;running=true;
      let request;try{request=load();}catch{request=Promise.resolve();}
      Promise.resolve(request).catch(()=>{}).finally(()=>{running=false;if(active&&visible())timer=schedule(tick,interval);});
    }
    return {start(){if(active)return;active=true;tick();},stop(){active=false;if(timer!==null)cancel(timer);timer=null;}};
  }
  const api={summarize,metrics,lastSession,createPoller,summaryTitle,recommendationForm,sparkline,radarAxes,scoreBars,hardwareLine};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.HomeDashboard=api;
})(typeof window==='undefined'?globalThis:window);
