(function(root){
  'use strict';
  // Constructing/rendering a flow never calls the bridge. Only explicit user actions do.
  function create({action,call,onChange=()=>{}}){
    const state={action,stage:'review',preview:null,selected:new Set(),result:null,error:''};
    const emit=()=>onChange(state);
    const selection=()=>state.preview?.items.filter(x=>state.selected.has(x.id)&&x.fileCount>0)||[];
    async function run(){
      if(state.stage!=='review')return;
      if(action==='clean'&&!state.preview){
        state.stage='running';state.error='';emit();
        try{state.preview=await call('previewCleanup');}
        catch(e){state.error=e.message;}
        finally{state.stage='review';emit();}
        return;
      }
      // Clean execution is a separate click, after a preview and an explicit category selection.
      if(action==='clean'&&!selection().length)return;
      state.stage='running';state.error='';emit();
      try{
        if(action==='memory')state.result=await call('freeMemory',true);
        else if(action==='clean')state.result=await call('executeReviewedCleanup',state.preview.token,JSON.stringify(selection().map(x=>x.id)));
        else if(action==='network'){
          const adapters=await call('getNetworkAdapters');
          const adapter=adapters.find(x=>x.status==='Up'&&x.gateways?.length);
          if(!adapter)throw new Error('quick.noAdapter');
          state.result={...await call('diagnoseNetwork',adapter.id),adapterName:adapter.name};
        }else if(action==='diagnostics')state.result=await call('getHardwareAnalysis');
      }catch(e){state.error=e.message;}
      finally{state.stage='done';emit();}
    }
    return {state,run,selection,
      select(id,on){if(state.stage!=='review')return;on?state.selected.add(id):state.selected.delete(id);emit();}};
  }
  const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.QuickActions=api;
})(typeof window==='object'?window:globalThis);
