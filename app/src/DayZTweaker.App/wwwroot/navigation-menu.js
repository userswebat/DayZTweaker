(function(root){
  'use strict';
  class NavigationMenu{
    constructor(host,{items=[],label='nav.aria',variant='section',orientation='vertical',translate=k=>k,icon=()=>'',onSelect=()=>{},onError=error=>console.error(error)}={}){
      this.host=host;this.options={label,variant,orientation,translate,icon,onSelect,onError};this.nodes=new Map();this.pending=new Set();
      host.classList.add('navigation-menu','navigation-menu--'+variant);host.dataset.orientation=orientation;
      host.addEventListener('keydown',event=>this.keydown(event));this.update(items);
    }
    update(items=this.items,active=this.active){
      this.items=items;this.active=active;const focus=this.host.ownerDocument.activeElement;const focusId=focus?.dataset?.navId;
      const scrollTop=this.host.scrollTop,scrollLeft=this.host.scrollLeft;
      const desired=new Set(items.map(x=>x.id));for(const [id,node] of this.nodes)if(!desired.has(id)){node.remove();this.nodes.delete(id);}
      const groups=new Map();this.host.querySelectorAll('.navigation-group').forEach(g=>g.remove());
      for(const item of items){
        let parent=this.host;
        if(item.group){
          if(!groups.has(item.group)){
            const group=this.host.ownerDocument.createElement('div');group.className='navigation-group nav-group';
            const heading=this.host.ownerDocument.createElement('span');heading.className='navigation-group-label nav-label';heading.textContent=this.options.translate(item.group);
            heading.setAttribute('aria-hidden','true');group.setAttribute('role','group');group.setAttribute('aria-label',heading.textContent);group.appendChild(heading);groups.set(item.group,group);this.host.appendChild(group);
          }
          parent=groups.get(item.group);
        }
        let button=this.nodes.get(item.id);
        if(!button){button=this.create(item);this.nodes.set(item.id,button);}
        button._navigationItem=item;parent.appendChild(button);this.refresh(button,item);
      }
      this.host.setAttribute('aria-label',this.options.translate(this.options.label));
      // Reordering/translation must not lose keyboard focus or invoke page actions.
      if(focusId&&this.nodes.has(focusId)&&this.host.ownerDocument.activeElement!==focus)this.nodes.get(focusId).focus({preventScroll:true});
      this.host.scrollTop=scrollTop;this.host.scrollLeft=scrollLeft;
    }
    create(item){
      const doc=this.host.ownerDocument,button=doc.createElement('button');button.type='button';button.dataset.navId=item.id;
      button.className='navigation-item'+(this.options.variant==='primary'?' nav-item tab':' opt-side-item');
      if(item.buttonId)button.id=item.buttonId;
      if(item.route.kind==='page'){button.dataset.page=item.route.page;if(item.route.section)button.dataset.section=item.route.section;}
      if(item.route.kind==='opt'){button.classList.add('opt-category-item');button.dataset.key=item.id;}
      const icon=doc.createElement('span');icon.className='navigation-icon nav-icon'+(item.iconClass?' '+item.iconClass:'');icon.setAttribute('aria-hidden','true');
      if(item.avatarId){const avatar=doc.createElement('span');avatar.id=item.avatarId;avatar.className='pav pav--icon';avatar.innerHTML=this.options.icon('user');icon.appendChild(avatar);}
      else if(item.iconText)icon.textContent=item.iconText;else icon.innerHTML=this.options.icon(item.icon);
      const content=doc.createElement('span');content.className='navigation-content';
      const label=doc.createElement('span');label.className='navigation-label'+(this.options.variant==='primary'?' nav-label':'');
      if(item.labelId)label.id=item.labelId;label.textContent=this.options.translate(item.label);content.appendChild(label);
      if(item.route.kind==='opt'){
        const counter=doc.createElement('span');counter.className='opt-category-counter navigation-counter';content.appendChild(counter);
        const progress=doc.createElement('span');progress.className='opt-category-progress navigation-progress';progress.setAttribute('aria-hidden','true');progress.appendChild(doc.createElement('span'));content.appendChild(progress);
      }
      button.append(icon,content);
      button.addEventListener('click',()=>this.select(button).catch(this.options.onError));return button;
    }
    refresh(button,item){
      const active=typeof this.active==='function'?this.active(item):this.active===item.id;
      const busy=!!item.loading||this.pending.has(item.id),disabled=!!item.disabled||busy;
      button.hidden=!!item.hidden;button.disabled=disabled;button.classList.toggle('active',active);button.classList.toggle('on',active);
      button.setAttribute('aria-disabled',String(disabled));button.setAttribute('aria-busy',String(busy));
      if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
      const label=this.options.translate(item.label);if(!item.preserveLabel)button.querySelector('.navigation-label').textContent=label;
      button.setAttribute('aria-label',label+(item.badge?' '+item.badge:'')+(busy?' '+this.options.translate('common.loading'):''));
      if(item.route.kind==='opt'){
        button.querySelector('.navigation-counter').textContent=item.badge||'-';
        button.querySelector('.navigation-progress>span').style.width=Math.max(0,Math.min(100,Number(item.progress)||0))+'%';
      }
    }
    async select(button){
      const item=button._navigationItem;if(button.disabled||button.hidden)return;
      try{
        const result=this.options.onSelect(item);
        if(result&&typeof result.then==='function'){this.pending.add(item.id);this.refresh(button,item);await result;}
      }finally{this.pending.delete(item.id);if(this.nodes.has(item.id))this.refresh(button,button._navigationItem);}
    }
    keydown(event){
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      const buttons=[...this.host.querySelectorAll('.navigation-item')].filter(b=>!b.disabled&&!b.hidden);
      const current=buttons.indexOf(this.host.ownerDocument.activeElement);if(current<0)return;
      let next;if(event.key==='Home')next=0;else if(event.key==='End')next=buttons.length-1;
      else if(['ArrowDown','ArrowRight'].includes(event.key))next=(current+1)%buttons.length;
      else if(['ArrowUp','ArrowLeft'].includes(event.key))next=(current+buttons.length-1)%buttons.length;
      if(next!==undefined){event.preventDefault();buttons[next].focus();}
      // Native buttons already support Tab, Enter and Space; arrows move focus only.
    }
  }
  if(typeof module==='object'&&module.exports)module.exports=NavigationMenu;else root.NavigationMenu=NavigationMenu;
})(typeof window==='object'?window:globalThis);
