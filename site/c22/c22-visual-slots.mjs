/* WrapPlay private C22 candidate. Add only appearance controls inside the existing UI.
 * This module requires no network, does not change the photo/album data or payment wiring,
 * and never changes the real production stylesheet or renderer bundle. */
const THEME_NAMES={classic:'极光松树',galaxy:'粉金星河',crystal:'冰晶层塔',purple:'紫樱星河'};
const DECOR={ball:'彩球',gift:'礼盒',stocking:'圣诞袜',candy:'拐杖糖',cookie:'姜饼人',snowflake:'雪花挂片'};
export const C22_VISUAL_EVENT='wp-c22-style';
const CSS=`
.wp-c22-visual-old[hidden]{display:none!important}
.wp-c22-visual-slot{color:inherit}
.wp-c22-visual-slot label,.wp-c22-visual-row{color:inherit}
.wp-c22-visual-options{display:flex;gap:8px;flex-wrap:wrap;width:100%}
.wp-c22-visual-options>button{max-width:100%;padding:8px 10px;border:1px solid #e8d5ba3d;border-radius:8px;background:#e8d5ba0a;color:inherit;font:inherit;cursor:pointer}
.wp-c22-visual-options>button[aria-pressed=true]{background:#e8d5ba2b;border-color:#e8d5ba96}
.wp-c22-visual-options button:focus-visible,.wp-c22-visual-slot input:focus-visible{outline:2px solid #f5d2a5;outline-offset:2px}
.wp-c22-visual-section{margin:0 0 11px}
.wp-c22-visual-row{display:grid;gap:5px;margin-block:7px}
.wp-c22-visual-row-top{display:flex;justify-content:space-between;align-items:center;gap:12px}
.wp-c22-visual-row input[type=range]{width:100%;margin:0;accent-color:#e9c493}
.wp-c22-visual-row-top label{display:flex;align-items:center;gap:7px}
.wp-c22-visual-row output{font-size:12px;color:inherit;opacity:.74}
.wp-c22-visual-row[data-on=false]>input[type=range]{opacity:.58}
.wp-c22-visual-title{font-size:.93em;margin:0 0 5px}
.fresh-tracks>[data-wp-c27-play],.fresh-tracks>[data-wp-meteor]{min-height:42px;line-height:1.45;padding-inline:.34em}
.wp-tree-switch button[data-wp-visual-theme]{gap:5px!important;padding-inline:7px!important;white-space:nowrap}
.wp-tree-switch [data-tree-style=purple]::before{background:#b482ff!important;box-shadow:0 0 8px #b482ffaa!important}
.wp-c22-direct-label{margin:11px 0 5px;color:#bac8d1;display:block;font-size:.80rem}
`;
function add(d,tag,attrs={},text){
 const x=d.createElement(tag);
 for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));
 if(text!=null)x.textContent=text;
 return x;
}
function ensureStyle(d){
 if(d.getElementById('wp-c22-visual-slots-css'))return;
 (d.head||d.body).append(add(d,'style',{id:'wp-c22-visual-slots-css'},CSS));
}
function newButton(d,text,attrs={}){
 return add(d,'button',{type:'button',...attrs},text);
}
function lighterParts(d,title,css=''){
 const el=add(d,'section',{class:'panel-section wp-c22-visual-slot wp-c22-visual-section '+css});
 el.append(add(d,'h3',{class:'wp-c22-visual-title'},title));
 return el;
}
function watch(d,check){
 if(!d)return ()=>{};
 let queued=false,closed=false;
 const scan=()=>{queued=false;if(!closed)check(d);};
 const enqueue=()=>{if(!queued&&!closed){queued=true;queueMicrotask(scan);}};
 const ob=new d.defaultView.MutationObserver(enqueue);
 ob.observe(d.documentElement,{subtree:true,childList:true});scan();
 return ()=>{closed=true;ob.disconnect()};
}
function int(n,low,high,def){return Number.isInteger(n)?Math.max(low,Math.min(high,n)):def}
export function mountC22VisualSlots({settingsDocument=document,albumDocument=document,dispatchWindow=window,initial={},emit}={}){
 if(!emit&&dispatchWindow.location.origin!==window.location.origin)throw new TypeError('expect same-origin visual event receiver');
 const chosen=Object.prototype.hasOwnProperty.call(THEME_NAMES,initial.theme)?initial.theme:'classic';
 const state={theme:chosen,decor:Object.fromEntries(Object.keys(DECOR).map(k=>[k,{enabled:initial.decor?.[k]?.enabled??['ball','gift'].includes(k),value:int(initial.decor?.[k]?.value,0,100,50)}])),
  album:initial.album==='ring'?'ring':'orbit',meteor:!!initial.meteor};
 function getState(){return {theme:state.theme,decor:Object.fromEntries(Object.entries(state.decor).map(([k,v])=>[k,{...v}])),album:state.album,meteor:state.meteor}}
 function send(change,extra={}){const detail={change,...getState(),...extra};if(emit)emit(detail);else dispatchWindow.dispatchEvent(new dispatchWindow.CustomEvent(C22_VISUAL_EVENT,{detail}));}
 const hidden=new Set();const themeHooks=new Map();
 function hide(node){
  if(!node||node.hidden)return;
  hidden.add(node);node.hidden=true;node.classList.add('wp-c22-visual-old');
 }
 function scanSettings(d){
  for(const panel of d.querySelectorAll('dialog[data-v3-menu="settings"] .panel-content')){
   ensureStyle(d);
   const themeBox=panel.querySelector('.wp-tree-forms .wp-tree-switch');
   if(themeBox){
    [...themeBox.querySelectorAll('button[data-tree-style]')].filter(x=>!Object.prototype.hasOwnProperty.call(THEME_NAMES,x.dataset.treeStyle)).forEach(hide);
    if(!themeBox.querySelector('[data-tree-style="purple"]')){
     const purple=newButton(d,THEME_NAMES.purple,{'data-tree-style':'purple','data-wp-visual-theme':'purple','aria-pressed':state.theme==='purple'});
     themeBox.append(purple);
    }
    themeBox.querySelectorAll('button[data-tree-style]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.treeStyle===state.theme)));
    if(!themeHooks.has(themeBox)){
     const click=ev=>{
      const b=ev.target?.closest?.('[data-tree-style]'),value=b?.dataset.treeStyle;
      if(!Object.prototype.hasOwnProperty.call(THEME_NAMES,value))return;
      state.theme=value;
      themeBox.querySelectorAll('button[data-tree-style]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.treeStyle===value)));
      send('theme');
     };
     themeHooks.set(themeBox,click);themeBox.addEventListener('click',click,true);
    }
   }
   if(!panel.querySelector('[data-wp-visual-slot="decor"]')){
    const existing=panel.querySelector('[data-v3-choice="boxes"]')?.closest('section.panel-section');
    const section=existing||lighterParts(d,'挂饰');
    const wrap=add(d,'div',{'data-wp-visual-slot':'decor',class:'wp-c22-visual-slot'});
    for(const [k,n] of Object.entries(DECOR)){
     const row=add(d,'div',{class:'wp-c22-visual-row','data-on':state.decor[k].enabled});
     const top=add(d,'div',{class:'wp-c22-visual-row-top'}),label=add(d,'label');
     const box=add(d,'input',{type:'checkbox','data-wp-decor-on':k});
     box.checked=!!state.decor[k].enabled; label.append(box,n);
     const slider=add(d,'input',{type:'range',min:0,max:100,step:1,'aria-label':n+'疏密','data-wp-decor-value':k});
     slider.value=String(state.decor[k].value);
     const out=add(d,'output',{},slider.value+'%');
     box.onchange=()=>{state.decor[k].enabled=box.checked;row.dataset.on=String(box.checked);send('decor')};
     slider.oninput=()=>{state.decor[k].value=slider.valueAsNumber;out.value=slider.value+'%';send('decor')};
     top.append(label,out);row.append(top,slider);wrap.append(row);
    }
    if(existing){
     for(const i of existing.querySelectorAll('input[data-v3-choice=boxes],input[data-v3-choice=bells]'))hide(i.closest('label')||i);
     const h=existing.querySelector('h3');if(h)h.after(wrap);else section.prepend(wrap);
    }else{section.append(wrap);(themeBox?.closest('section')||panel.lastElementChild)?.after(section);if(!section.parentElement)panel.append(section);}
   }

   const frameSection=panel.querySelector('button[data-c22-control="frame"]')?.closest('section.panel-section');
   if(frameSection&&!panel.querySelector('[data-wp-visual-slot="album-layout"]')){
    const langKey=String(d.documentElement?.lang||'zh').slice(0,2).toLowerCase();
    const [albumHeading,coneLabel,ringLabel]=({en:['Photo Hanging','Tree Surface','Floating Orbit'],ja:['写真の飾り方','ツリー密着','漂う周回'],ko:['사진 걸기 방식','트리 밀착','플로팅 궤도'],fr:['Disposition photos','Sur le sapin','Orbite flottante']})[langKey]||['相片挂法','绕树贴挂','漂浮环绕'];
    const albumSec=add(d,'section',{class:'panel-section wp-view','data-wp-visual-slot':'album-layout'});
    albumSec.append(add(d,'h3',{},albumHeading));
    const grid=add(d,'div',{class:'fresh-tracks',role:'group','aria-label':albumHeading});
    for(const [mode,label] of [['orbit',coneLabel],['ring',ringLabel]]){
     const btn=newButton(d,label,{'data-wp-album-mode':mode,'aria-pressed':state.album===mode});
     btn.onclick=()=>{
      if(state.album===mode)return;
      state.album=mode;
      grid.querySelectorAll('[data-wp-album-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.wpAlbumMode===mode)));
      send('album');
     };
     grid.append(btn);
    }
    albumSec.append(grid);
    frameSection.before(albumSec);
   }
   panel.querySelectorAll('[data-wp-album-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.wpAlbumMode===state.album)));

   // The original festive section is the solitary playback entry.
   const fireworks=panel.querySelector('button[data-c22-control="play"][data-choice="fireworks"]');
   const effectGrid=fireworks?.parentElement, section=effectGrid?.closest('section.panel-section');
   if(effectGrid&&!effectGrid.querySelector('[data-wp-meteor]')){
    const button=newButton(d,'流星雨',{'data-wp-meteor':'true','aria-pressed':state.meteor});
    button.onclick=()=>{state.meteor=!state.meteor;button.setAttribute('aria-pressed',String(state.meteor));send('meteor')};
    fireworks.after(button);
   }
   if(section&&!section.querySelector('[data-wp-c27-play]')){
    function activate(kind,variant){
     panel.closest('dialog')?.querySelector('.panel-heading button')?.click();
     send(kind,{variant});
    }
    for(const [id,name] of [['sleigh','雪橇送礼'],['sack','翻袋送礼']]){
     const button=newButton(d,name,{'data-wp-c27-play':'santa','data-wp-santa':id,class:'wp-c22-direct-play'});
     const armed=d.defaultView?.WPC22Visual?.state?.santaRepeat===id;
     button.setAttribute('aria-pressed',String(armed));
     if(armed){const status=d.createElement('span');status.textContent=' · 已开启';button.append(status);}
     button.title=armed?'再次点按关闭':'播放一次，随后约每90秒重复';
     button.onclick=()=>activate('santaPlay',id);effectGrid.append(button);
    }
    const heading=add(d,'small',{class:'wp-c22-direct-label'},'倒计时预演');
    const grid=add(d,'div',{class:'fresh-tracks',role:'group','aria-label':'倒计时预演'});
    const button=newButton(d,'回忆来信',{'data-wp-c27-play':'countdown','data-wp-cd-mode':1,class:'wp-c22-direct-play'});
    button.onclick=()=>activate('countdownPlay',1);grid.append(button);
    section.append(heading,grid);
   }
  }
 }
 const stopSettings=watch(settingsDocument,scanSettings);
 const onStateSync=ev=>{
  const d=ev?.detail;if(!d)return;
  if(typeof d.meteor==='boolean'){
   state.meteor=d.meteor;
   settingsDocument?.querySelectorAll('[data-wp-meteor]').forEach(b=>b.setAttribute('aria-pressed',String(state.meteor)));
  }
  if(d.album==='orbit'||d.album==='ring'){
   state.album=d.album;
   settingsDocument?.querySelectorAll('[data-wp-album-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wpAlbumMode===state.album)));
  }
  if(d.theme&&Object.prototype.hasOwnProperty.call(THEME_NAMES,d.theme)){
   state.theme=d.theme;
   settingsDocument?.querySelectorAll('.wp-tree-switch button[data-tree-style]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.treeStyle===state.theme)));
  }
 };
 dispatchWindow?.addEventListener?.('wp-c22-state-sync',onStateSync);
 return {getState,
 dispose(){dispatchWindow?.removeEventListener?.('wp-c22-state-sync',onStateSync);stopSettings();for(const [box,click] of themeHooks)box.removeEventListener('click',click,true);themeHooks.clear();for(const d of new Set([settingsDocument,albumDocument]))d?.querySelectorAll('[data-wp-visual-slot],[data-wp-visual-theme]').forEach(n=>n.remove());for(const n of hidden){n.hidden=false;n.classList.remove('wp-c22-visual-old');}hidden.clear();}};
}
