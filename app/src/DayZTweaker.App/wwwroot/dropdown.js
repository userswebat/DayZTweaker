/* Выпадающий список (ui-spec.md 12.5.1).
   Dropdown.enhance(select, {search:'auto'|true|false, width, placeholder?, emptyText?}) -> {refresh, open, close, destroy, setBusy, setError}
   Dropdown.create(host, {label, options:[{value,label,sub?,disabled?}], value, placeholder, onChange(value), search:'auto', width,
     variant:'field'|'button', emptyText?, popWidth?, renderValue?(option), note?:string|()=>string (сноска внизу слоя)}) -> {setOptions, setValue, setBusy, setError, destroy}
   Нативный select остаётся источником значения: при выборе ставится select.value и шлётся change. */
(function(root){
  'use strict';
  const SEARCH_MIN=10,PAGE=8,GAP=4,MARGIN=8,MAX_H=320;

  /* ---------- чистые функции (проверяются в node) ---------- */
  const isOn=o=>!!o&&!o.disabled;
  function shouldSearch(mode,count){return mode===true||(mode!==false&&count>SEARCH_MIN);}
  function filterOptions(options,query){
    const q=String(query||'').trim().toLocaleLowerCase(),out=[];
    options.forEach((o,i)=>{if(!q||`${o.label||''} ${o.sub||''}`.toLocaleLowerCase().includes(q))out.push(i);});
    return out;
  }
  /* Следующая доступная опция из списка индексов `list`; позиция pos - индекс внутри list (-1 = нет). Без зацикливания. */
  function step(options,list,pos,dir){
    for(let i=pos+dir;i>=0&&i<list.length;i+=dir)if(isOn(options[list[i]]))return i;
    return pos;
  }
  function edge(options,list,end){
    if(end){for(let i=list.length-1;i>=0;i--)if(isOn(options[list[i]]))return i;}
    else for(let i=0;i<list.length;i++)if(isOn(options[list[i]]))return i;
    return -1;
  }
  function page(options,list,pos,dir){
    let target=Math.max(0,Math.min(list.length-1,(pos<0?(dir>0?-1:list.length):pos)+dir*PAGE));
    if(isOn(options[list[target]]))return target;
    for(let i=target;i>=0&&i<list.length;i-=dir)if(isOn(options[list[i]]))return i;
    return pos;
  }
  /* Переход по первым буквам: повтор одной буквы листает опции с этой буквой. Возвращает позицию в list или -1. */
  function typeahead(options,list,pos,buffer){
    const b=String(buffer||'').toLocaleLowerCase();if(!b)return -1;
    const cycle=[...b].every(c=>c===b[0]),needle=cycle?b[0]:b,from=cycle?pos+1:Math.max(pos,0);
    for(let n=0;n<list.length;n++){
      const i=(from+n)%list.length,o=options[list[i]];
      if(isOn(o)&&String(o.label||'').toLocaleLowerCase().startsWith(needle))return i;
    }
    return -1;
  }
  /* Размещение слоя: всё в px окна. Вниз; вверх - если снизу не помещается и сверху больше места. */
  function place({anchor,vw,vh,height,width,cap=MAX_H,gap=GAP,margin=MARGIN}){
    const below=Math.max(0,vh-anchor.bottom-gap-margin),above=Math.max(0,anchor.top-gap-margin);
    const dir=height<=below||above<=below?'down':'up';
    const room=dir==='down'?below:above,maxHeight=Math.max(Math.min(cap,room),Math.min(cap,96));
    const h=Math.min(height,maxHeight);
    const left=width>vw-2*margin?margin:Math.min(Math.max(anchor.left,margin),vw-margin-width);
    return {dir,left,top:dir==='down'?anchor.bottom+gap:anchor.top-gap-h,maxHeight};
  }
  const util={shouldSearch,filterOptions,step,edge,page,typeahead,place};

  /* ---------- DOM ---------- */
  const doc=()=>root.document;
  const tx=(key,ru,en)=>{try{const v=root.I18N&&root.I18N.t&&root.I18N.t(key);if(v&&v!==key)return v;}catch(e){}return root.I18N&&root.I18N.lang==='en'?en:ru;};
  const svg=(d,w)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CHEV=svg('<path d="m6 9 6 6 6-6"/>',2),CHECK=svg('<path d="M20 6 9 17l-5-5"/>',2.4);
  let uid=0;
  const mk=(tag,cls,attrs)=>{const el=doc().createElement(tag);if(cls)el.className=cls;if(attrs)for(const k in attrs)el.setAttribute(k,attrs[k]);return el;};

  function core(cfg){
    const id='dd'+(++uid),doc_=doc(),mountHost=()=>doc_.querySelector('.app')||doc_.body;
    const st={options:[],value:'',disabled:false,busy:false,error:null,name:cfg.name||'',placeholder:cfg.placeholder||'',emptyText:cfg.emptyText||'',
      open:false,query:'',list:[],pos:-1,buffer:'',bufferTimer:0,search:false};
    const wrap=mk('div','dd'+(cfg.variant==='button'?' dd--button':'')),
      trigger=mk('button','dd-trigger',{type:'button',role:'combobox','aria-haspopup':'listbox','aria-expanded':'false'}),
      nameEl=mk('span','dd-name',{id:id+'-name'}),valueEl=mk('span','dd-value',{id:id+'-value'}),icon=mk('span','dd-chev',{'aria-hidden':'true'}),
      errEl=mk('div','field-error dd-error',{id:id+'-err',hidden:''});
    icon.innerHTML=CHEV;trigger.append(nameEl,valueEl,icon);wrap.append(trigger,errEl);
    if(cfg.width)wrap.style.width=cfg.width;
    const pop=mk('div','dd-pop',{hidden:''}),input=mk('input','dd-search',{type:'search',autocomplete:'off',spellcheck:'false'}),
      listEl=mk('div','dd-list',{role:'listbox',id:id+'-list','aria-labelledby':id+'-name'}),emptyEl=mk('div','dd-empty',{role:'status',hidden:''}),noteEl=mk('div','dd-note');
    input.hidden=true;pop.append(input,listEl,emptyEl,noteEl);

    const opt=i=>st.options[i];
    const selectedIndex=()=>st.options.findIndex(o=>String(o.value)===String(st.value));
    const realOptions=()=>st.options.filter(o=>o.value!==''&&o.value!==null&&o.value!==undefined);
    const isEmpty=()=>!realOptions().length;
    function valueText(){
      if(st.busy)return tx('dd.loading','Загрузка…','Loading…');
      if(isEmpty())return st.emptyText||st.placeholder||(st.options[0]&&st.options[0].label)||'';
      const o=opt(selectedIndex());
      if(!o||o.value==='')return o&&o.label?o.label:st.placeholder;
      return cfg.renderValue?cfg.renderValue(o):o.label;
    }
    const interactive=()=>!st.disabled&&!st.busy&&!isEmpty();
    function paintTrigger(){
      const text=valueText(),o=opt(selectedIndex()),isPh=st.busy||isEmpty()||!o||o.value==='';
      nameEl.textContent=st.name;valueEl.textContent=text;
      wrap.classList.toggle('is-placeholder',isPh);wrap.classList.toggle('is-open',st.open);wrap.classList.toggle('is-busy',st.busy);
      trigger.disabled=st.disabled||(isEmpty()&&!st.busy);
      trigger.setAttribute('aria-labelledby',st.name?`${id}-name ${id}-value`:`${id}-value`);
      trigger.setAttribute('aria-busy',String(st.busy));
      if(st.error){trigger.setAttribute('aria-invalid','true');trigger.setAttribute('aria-describedby',id+'-err');}
      else{trigger.removeAttribute('aria-invalid');trigger.removeAttribute('aria-describedby');}
      errEl.hidden=!st.error;errEl.textContent=st.error||'';
      icon.innerHTML=st.busy?'<span class="dd-spin"></span>':CHEV;
      // Полный текст - в title, только если он обрезан
      trigger.removeAttribute('title');
      if(valueEl.scrollWidth>valueEl.clientWidth+1)trigger.title=text;
    }
    function optEl(i){return listEl.querySelector(`[data-i="${i}"]`);}
    function paintList(){
      st.search=shouldSearch(cfg.search,st.options.length);
      input.hidden=!st.search;pop.classList.toggle('has-search',st.search);
      st.list=filterOptions(st.options,st.search?st.query:'');
      listEl.textContent='';
      const sel=selectedIndex();
      st.list.forEach((i,p)=>{
        const o=opt(i),el=mk('div','dd-opt',{role:'option',id:`${id}-o${i}`,'data-i':String(i),'aria-selected':String(i===sel)});
        if(o.disabled)el.setAttribute('aria-disabled','true');
        const chk=mk('span','dd-check',{'aria-hidden':'true'});chk.innerHTML=i===sel?CHECK:'';
        const label=mk('span','dd-label');label.textContent=o.label;el.append(chk,label);
        if(o.sub){const sub=mk('span','dd-sub');sub.textContent=o.sub;el.append(sub);}
        listEl.append(el);
      });
      const none=st.search&&!st.list.length;
      emptyEl.hidden=!none;emptyEl.textContent=none?tx('dd.noResults','Ничего не найдено','No results'):'';
      const note=typeof cfg.note==='function'?cfg.note():cfg.note;noteEl.textContent=note||'';noteEl.hidden=!note;
      input.placeholder=tx('dd.search','Поиск','Search');input.setAttribute('aria-label',tx('dd.search','Поиск','Search'));
    }
    function paintActive(scroll){
      listEl.querySelectorAll('.dd-opt.is-active').forEach(e=>e.classList.remove('is-active'));
      const target=st.search?input:trigger;
      if(st.pos<0||!st.list.length){target.removeAttribute('aria-activedescendant');return;}
      const el=optEl(st.list[st.pos]);if(!el)return;
      el.classList.add('is-active');target.setAttribute('aria-activedescendant',el.id);
      if(scroll!==false){
        const top=el.offsetTop,bottom=top+el.offsetHeight;
        if(top<listEl.scrollTop)listEl.scrollTop=top;else if(bottom>listEl.scrollTop+listEl.clientHeight)listEl.scrollTop=bottom-listEl.clientHeight;
      }
    }
    // Подбор масштаба: слой лежит в .app с CSS zoom, координаты окна пересчитываются через пробную точку
    function scale(){
      pop.style.left='100px';pop.style.top='100px';
      const k=pop.getBoundingClientRect().left/100;return k>0.2&&k<8?k:1;
    }
    function reposition(){
      if(!st.open)return;
      const a=trigger.getBoundingClientRect();
      if(a.bottom<0||a.top>root.innerHeight||a.right<0||a.left>root.innerWidth){close(false);return;}
      pop.style.maxHeight='none';pop.style.visibility='hidden';
      const k=scale(),minW=cfg.popWidth||(cfg.variant==='button'?320:200),maxW=cfg.variant==='button'?360:420;
      const wCss=Math.min(maxW,Math.max(a.width/k,minW));
      pop.style.width=wCss+'px';
      const natural=pop.getBoundingClientRect().height;
      const p=place({anchor:a,vw:root.innerWidth,vh:root.innerHeight,height:natural,width:wCss*k,cap:MAX_H*k});
      pop.style.maxHeight=p.maxHeight/k+'px';
      pop.style.left=p.left/k+'px';pop.style.top=p.top/k+'px';
      pop.dataset.dir=p.dir;pop.style.visibility='';
      // длинные подписи: полный текст в title, только если обрезаны
      listEl.querySelectorAll('.dd-opt').forEach(el=>{
        const cut=[...el.children].some(c=>c.scrollHeight>c.clientHeight+1||c.scrollWidth>c.clientWidth+1);
        if(cut)el.title=[...el.querySelectorAll('.dd-label,.dd-sub')].map(c=>c.textContent).join(' - ');else el.removeAttribute('title');
      });
    }
    function open(seed){
      if(st.open||!interactive())return;
      st.open=true;st.query=typeof seed==='string'?seed:'';
      mountHost().append(pop);pop.hidden=false;
      trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',id+'-list');input.setAttribute('aria-controls',id+'-list');
      paintList();input.value=st.query;
      const sel=selectedIndex(),selPos=st.list.indexOf(sel);
      st.pos=st.query?edge(st.options,st.list,false):(selPos>=0&&isOn(opt(sel))?selPos:edge(st.options,st.list,false));
      paintTrigger();reposition();paintActive();
      pop.classList.remove('is-open');void pop.offsetWidth;pop.classList.add('is-open');
      if(st.search){input.focus({preventScroll:true});}
      doc_.addEventListener('pointerdown',onOutside,true);
      root.addEventListener('resize',reposition);doc_.addEventListener('scroll',onScroll,true);root.addEventListener('blur',onWinBlur);
    }
    function close(refocus){
      if(!st.open)return;
      st.open=false;pop.hidden=true;pop.classList.remove('is-open');
      trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-controls');trigger.removeAttribute('aria-activedescendant');
      doc_.removeEventListener('pointerdown',onOutside,true);
      root.removeEventListener('resize',reposition);doc_.removeEventListener('scroll',onScroll,true);root.removeEventListener('blur',onWinBlur);
      paintTrigger();
      if(refocus!==false)trigger.focus({preventScroll:true});
    }
    const onOutside=e=>{if(!pop.contains(e.target)&&!wrap.contains(e.target))close(false);};
    const onScroll=e=>{if(!pop.contains(e.target))reposition();};
    const onWinBlur=()=>close(false);
    function choose(i){
      const o=opt(i);if(!isOn(o))return;
      const changed=String(o.value)!==String(st.value);
      close(true);
      if(changed&&cfg.onSelect)cfg.onSelect(o.value,o);
    }
    function move(pos){if(pos>=0&&pos<st.list.length){st.pos=pos;paintActive();}}
    function typeAheadKey(ch){
      st.buffer+=ch;clearTimeout(st.bufferTimer);st.bufferTimer=setTimeout(()=>{st.buffer='';},700);
      const p=typeahead(st.options,st.list,st.pos,st.buffer);if(p>=0)move(p);
    }
    // Общая обработка навигации; возвращает true, если клавиша обработана
    function nav(e,fromInput){
      const k=e.key;
      if(k==='ArrowDown'){move(step(st.options,st.list,st.pos,1));return true;}
      if(k==='ArrowUp'){move(step(st.options,st.list,st.pos,-1));return true;}
      if(k==='PageDown'){move(page(st.options,st.list,st.pos,1));return true;}
      if(k==='PageUp'){move(page(st.options,st.list,st.pos,-1));return true;}
      if(!fromInput&&k==='Home'){move(edge(st.options,st.list,false));return true;}
      if(!fromInput&&k==='End'){move(edge(st.options,st.list,true));return true;}
      if(k==='Enter'||(!fromInput&&k===' ')){if(st.pos>=0)choose(st.list[st.pos]);else close(true);return true;}
      return false;
    }
    trigger.addEventListener('keydown',e=>{
      const k=e.key;
      if(e.ctrlKey||e.metaKey)return;
      if(!st.open){
        if(k==='Enter'||k===' '||k==='ArrowDown'||k==='ArrowUp'||(k==='ArrowDown'&&e.altKey)){e.preventDefault();open();return;}
        if(k.length===1&&!e.altKey){
          e.preventDefault();
          if(!interactive())return;
          if(shouldSearch(cfg.search,st.options.length))open(k);
          else{open();typeAheadKey(k);}
        }
        return;
      }
      if(k==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(k==='Tab'){close(false);return;}
      if(nav(e,false)){e.preventDefault();return;}
      if(k.length===1&&!e.altKey){e.preventDefault();typeAheadKey(k);}
    });
    trigger.addEventListener('click',()=>{st.open?close(true):open();});
    input.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(e.key==='Tab'){close(true);return;}   // фокус возвращается на триггер до действия Tab по умолчанию: переход идёт дальше
      if(nav(e,true))e.preventDefault();
    });
    input.addEventListener('input',()=>{
      st.query=input.value;paintList();
      st.pos=edge(st.options,st.list,false);reposition();paintActive();
    });
    // Фокус остаётся в поле/на триггере; выбор - по клику
    pop.addEventListener('mousedown',e=>{if(e.target!==input)e.preventDefault();});
    listEl.addEventListener('click',e=>{const el=e.target.closest('.dd-opt');if(el)choose(Number(el.dataset.i));});
    listEl.addEventListener('mousemove',e=>{
      const el=e.target.closest('.dd-opt');if(!el||el.getAttribute('aria-disabled')==='true')return;
      const p=st.list.indexOf(Number(el.dataset.i));if(p>=0&&p!==st.pos){st.pos=p;paintActive(false);}
    });
    valueEl.addEventListener('mouseenter',()=>paintTrigger());

    function update(next){
      Object.assign(st,next);
      paintTrigger();
      if(st.open){
        if(!interactive()){close(false);return;}
        paintList();st.pos=Math.min(st.pos,st.list.length-1);if(st.pos<0||!isOn(opt(st.list[st.pos])))st.pos=edge(st.options,st.list,false);
        reposition();paintActive();
      }
    }
    function destroy(){close(false);clearTimeout(st.bufferTimer);pop.remove();wrap.remove();}
    return {wrap,trigger,state:st,update,open,close,destroy,paint:paintTrigger};
  }

  function accessibleName(select){
    const own=select.getAttribute('aria-label');if(own)return own;
    const by=select.getAttribute('aria-labelledby');
    if(by){const t=by.split(/\s+/).map(i=>doc().getElementById(i)).filter(Boolean).map(e=>e.textContent.trim()).join(' ');if(t)return t;}
    return [...(select.labels||[])].map(l=>l.textContent.trim()).join(' ');
  }
  function enhance(select,opts={}){
    if(select._dd)return select._dd;
    const mode=opts.search===undefined?'auto':opts.search;
    const c=core({search:mode,width:opts.width,variant:'field',placeholder:opts.placeholder||select.dataset.placeholder||'',emptyText:opts.emptyText||select.dataset.empty||'',
      onSelect(value){
        nativeValue.set.call(select,value);
        select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));
        refresh();
      }});
    const nativeValue=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'),nativeIndex=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'selectedIndex');
    function refresh(){
      c.update({
        options:[...select.options].map(o=>({value:o.value,label:o.textContent.trim(),sub:o.dataset.sub||'',disabled:o.disabled})),
        value:select.value,disabled:select.disabled,name:accessibleName(select),
        placeholder:opts.placeholder||select.dataset.placeholder||c.state.placeholder,emptyText:opts.emptyText||select.dataset.empty||''
      });
    }
    select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.dataset.ddEnhanced='';
    select.insertAdjacentElement('afterend',c.wrap);
    // Программная установка value/selectedIndex не шлёт событий - перерисовываем триггер сами
    Object.defineProperty(select,'value',{configurable:true,get(){return nativeValue.get.call(this);},set(v){nativeValue.set.call(this,v);refresh();}});
    Object.defineProperty(select,'selectedIndex',{configurable:true,get(){return nativeIndex.get.call(this);},set(v){nativeIndex.set.call(this,v);refresh();}});
    const mo=new MutationObserver(refresh);
    mo.observe(select,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','label','data-sub','value','selected','aria-label']});
    const onLabel=e=>{if(e.target.closest&&e.target.closest('a,button,input,select'))return;e.preventDefault();c.trigger.focus();};
    const labels=[...(select.labels||[])];labels.forEach(l=>l.addEventListener('click',onLabel));
    refresh();
    const handle={refresh,open:()=>c.open(),close:()=>c.close(true),setBusy:b=>c.update({busy:!!b}),setError:t=>c.update({error:t||null}),
      destroy(){
        mo.disconnect();labels.forEach(l=>l.removeEventListener('click',onLabel));
        delete select.value;delete select.selectedIndex;
        select.hidden=false;select.removeAttribute('tabindex');select.removeAttribute('aria-hidden');delete select.dataset.ddEnhanced;
        c.destroy();delete select._dd;
      }};
    select._dd=handle;return handle;
  }

  function create(host,o={}){
    const options=()=>(Array.isArray(o.options)?o.options:[]).map(x=>({value:String(x.value),label:String(x.label),sub:x.sub||'',disabled:!!x.disabled}));
    let value=o.value===undefined||o.value===null?'':String(o.value);
    const c=core({search:o.search===undefined?'auto':o.search,width:o.width,variant:o.variant==='button'?'button':'field',name:o.label||'',placeholder:o.placeholder||'',
      emptyText:o.emptyText||'',popWidth:o.popWidth,note:o.note,renderValue:o.renderValue,
      onSelect(v){value=String(v);c.update({value});if(o.onChange)o.onChange(value);}});
    c.update({options:options(),value});host.append(c.wrap);
    return {
      setOptions(list){o.options=list;c.update({options:options()});},
      setValue(v){value=v===undefined||v===null?'':String(v);c.update({value});},
      setBusy(b){c.update({busy:!!b});},setError(t){c.update({error:t||null});},
      destroy(){c.destroy();}
    };
  }

  const api={enhance,create,util};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.Dropdown=api;
})(typeof window==='object'?window:globalThis);
