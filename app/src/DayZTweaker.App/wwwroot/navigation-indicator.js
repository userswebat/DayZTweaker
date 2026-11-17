// A shared, interruptible highlight for the primary and utility sidebar menus.
document.addEventListener('DOMContentLoaded',()=>{
  for(const sidebar of [document.getElementById('mainSidebar'),document.getElementById('optSide')].filter(Boolean)){
  const marker=document.createElement('span');marker.className='navigation-active-indicator';marker.hidden=true;marker.setAttribute('aria-hidden','true');
  sidebar.appendChild(marker);sidebar.dataset.activeMotion='true';
  let frame=0,keyboard=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function update(){
    frame=0;const active=sidebar.querySelector('.navigation-item[aria-current="page"]');
    if(!active||!active.getClientRects().length){marker.hidden=true;marker.classList.remove('is-ready');return;}
    const outer=sidebar.getBoundingClientRect(),rect=active.getBoundingClientRect(),zoom=outer.width/sidebar.offsetWidth;if(!zoom)return;
    const instant=marker.hidden||keyboard||reduced.matches;
    if(instant)marker.classList.remove('is-ready');
    marker.hidden=false;marker.style.width=rect.width/zoom+'px';marker.style.height=rect.height/zoom+'px';
    marker.style.transform=`translate(${(rect.left-outer.left)/zoom+sidebar.scrollLeft}px,${(rect.top-outer.top)/zoom+sidebar.scrollTop}px)`;
    if(instant)marker.getBoundingClientRect();
    marker.classList.add('is-ready');
  }
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  new MutationObserver(schedule).observe(sidebar,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current','hidden']});
  if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(sidebar);
  sidebar.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule);
  document.addEventListener('keydown',()=>{keyboard=true;},true);document.addEventListener('pointerdown',()=>{keyboard=false;},true);
  reduced.addEventListener('change',schedule);if(document.fonts)document.fonts.ready.then(schedule);schedule();
  }
});
