(function(root){
  'use strict';
  function summarize(items,categoryOf){
    const result={total:0,applied:0,available:0,restorable:0,unknown:0,unsupported:0,unimplemented:0,percent:null,categories:new Map()};
    for(const item of Array.isArray(items)?items:[]){
      const key=categoryOf(item);
      if(!result.categories.has(key))result.categories.set(key,{total:0,applied:0,available:0,unknown:0});
      const cat=result.categories.get(key);
      if(!item.implemented){result.unimplemented++;continue;}
      if(item.state==='Unsupported'){result.unsupported++;continue;}
      if(item.state==='Unknown'){result.unknown++;cat.unknown++;continue;}
      result.total++;cat.total++;
      if(item.state==='Applied'){result.applied++;cat.applied++;}
      else{result.available++;cat.available++;}
      if(item.canRestore===true&&item.state==='Applied')result.restorable++;
    }
    if(result.total)result.percent=Math.round(100*result.applied/result.total);
    return result;
  }
  // Черновик: drafts - Map или объект id -> желаемое состояние (true = включить). Правило то же, что optPending в app.js:
  // неподдерживаемое и нереализованное никогда не в списке; включить - если не применено; выключить - если применено и есть снимок.
  function pending(tweaks,drafts){
    const want=id=>drafts instanceof Map?(drafts.has(id)?drafts.get(id):undefined):(drafts&&Object.prototype.hasOwnProperty.call(drafts,id)?drafts[id]:undefined);
    const result=[];
    for(const tweak of Array.isArray(tweaks)?tweaks:[]){
      if(!tweak||tweak.implemented===false||tweak.state==='Unsupported')continue;
      const w=want(tweak.id);if(typeof w!=='boolean')continue;
      if(w?tweak.state!=='Applied':tweak.canRestore===true&&tweak.state==='Applied')result.push({id:tweak.id,tweak,want:w,kind:w?'apply':'revert'});
    }
    return result;
  }
  const api={summarize,pending};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OptimizationDashboard=api;
})(typeof window==='undefined'?globalThis:window);
