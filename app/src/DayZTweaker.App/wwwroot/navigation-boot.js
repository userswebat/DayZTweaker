// Primary controls must exist before app.js connects profile/language data.
window.NavigationViews={};
for(const [key,mount] of Object.entries(MenuConfig.mounts).filter(([,mount])=>mount.variant==='primary')){
  NavigationViews[key]=new NavigationMenu(document.getElementById(mount.host),{
    ...mount,items:MenuConfig.menus[key].map(item=>({...item,loading:true})),translate:k=>window.I18N.t(k),icon:MenuConfig.svg,
    onSelect:item=>typeof NavigationApp!=='undefined'?NavigationApp.activate(item):undefined
  });
}
NavigationViews.primary.update(undefined,item=>item.id==='home');
