(function(root){
  'use strict';
  const number=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
  function memory(report){
    const total=number(report?.totalBytes),available=number(report?.availableBytes);
    if(total===null||total<=0||available===null||available>total)return {total:null,available:null,used:null,percent:null};
    return {total,available,used:total-available,percent:Math.round((total-available)/total*100)};
  }
  function processes(report,query='',sort='memory'){
    const term=query.trim().toLocaleLowerCase();
    return (Array.isArray(report?.processes)?report.processes:[]).filter(x=>!term||String(x.name).toLocaleLowerCase().includes(term)||String(x.id).includes(term)).slice().sort((a,b)=>sort==='cpu'?(number(b.cpuPercent)??-1)-(number(a.cpuPercent)??-1):(number(b.workingSetBytes)??0)-(number(a.workingSetBytes)??0));
  }
  function cleanupSelection(preview,selected){
    const items=(preview?.items||[]).filter(x=>selected.has(x.id));
    return {items,bytes:items.reduce((n,x)=>n+(number(x.bytes)||0),0),files:items.reduce((n,x)=>n+(number(x.fileCount)||0),0)};
  }
  function rankDns(rows){return [...rows].sort((a,b)=>(number(a.medianMs)??Infinity)-(number(b.medianMs)??Infinity));}
  // Опции выпадающего списка адаптеров: подпись - имя, sub - статус и описание (статус первым: вторая строка может обрезаться)
  function adapterOptions(adapters,statusText){
    return (Array.isArray(adapters)?adapters:[]).filter(a=>a&&typeof a.id==='string'&&a.id!=='').map(a=>{
      const name=String(a.name||a.id),status=typeof statusText==='function'?statusText(a):String(a.status||'');
      const description=a.description&&String(a.description)!==name?String(a.description):'';
      return {value:a.id,label:name,sub:[status,description].filter(Boolean).join(' · ')};
    });
  }
  const api={memory,processes,cleanupSelection,rankDns,adapterOptions};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.SuiteModel=api;
})(typeof window==='object'?window:globalThis);
