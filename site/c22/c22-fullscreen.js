(()=>{
 const root=document.documentElement;

 const back=document.getElementById('wp-fs-return'), hint=document.getElementById('wp-fs-hint');
 const bound=new WeakSet();
 let mode='normal',serial=0,hold=null,hintTimer=0,returnTimer=0,requestTimer=0,tipShown=false,lastFocus=null;
 let canceledPending=false;
 const asFullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement||document.webkitCurrentFullScreenElement||document.msFullscreenElement||document.webkitIsFullScreen||false;
 const closeFullscreen=()=>document.exitFullscreen||document.webkitExitFullscreen||document.webkitCancelFullScreen||document.msExitFullscreen;
 const opt={passive:true,capture:true};
 function all(d,fn){
  if(!d)return;fn(d);
  for(const f of d.querySelectorAll('#treeWorld,iframe.wp-purple-scene')){
   try{if(f.contentDocument)all(f.contentDocument,fn);}catch{}
  }
 }
 function showHint(text){
  clearTimeout(hintTimer);hint.textContent=text;hint.hidden=false;
  hintTimer=setTimeout(()=>{hint.hidden=true;hint.textContent='';},2700);
 }
 function reveal(){
  if(mode==='normal')return;
  back.dataset.revealed='1';clearTimeout(returnTimer);
  returnTimer=setTimeout(()=>{delete back.dataset.revealed;},1850);
 }
 function clearHold(){if(hold)clearTimeout(hold.timer);hold=null;}
 function bind(d){
  if(bound.has(d))return;
  bound.add(d);const w=d.defaultView;if(!w)return;
  const matches=e=>e.clientX>=d.documentElement.clientWidth-54&&e.clientY>=d.documentElement.clientHeight-52;
  d.addEventListener('pointerdown',e=>{
   if(mode==='normal'||e.isPrimary===false||e.button!==0||!matches(e)||e.target.closest?.('button,a,input,select,textarea,[role=button]'))return;
   clearHold();
   const h={doc:d,id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),timer:0};hold=h;
   h.timer=setTimeout(()=>{if(hold===h){hold=null;exit();}},620);
  },opt);
  d.addEventListener('pointermove',e=>{
   if(mode==='normal')return;
   if(e.pointerType==='mouse'&&e.buttons===0&&matches(e))reveal();
   if(hold?.doc===d&&hold.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)clearHold();
  },opt);
  d.addEventListener('pointerup',e=>{
   if(hold?.doc!==d||hold.id!==e.pointerId)return;
   const clicked=matches(e)&&performance.now()-hold.at<400;
   clearHold();
   if(clicked)reveal();
  },opt);
  d.addEventListener('pointercancel',e=>{if(hold?.doc===d&&hold.id===e.pointerId)clearHold();},opt);
  d.addEventListener('pointerleave',e=>{if(!e.relatedTarget&&hold?.doc===d&&hold.id===e.pointerId)clearHold();},opt);
  w.addEventListener('blur',()=>{if(hold?.doc===d)clearHold();});
  d.addEventListener('keydown',e=>{
   if(mode==='normal'||e.key!=='Escape'||e.repeat||e.defaultPrevented)return;
   // In CSS fallback, Esc first dismisses an open photo in its own scene.
   if(!asFullscreen()&&(d.getElementById('peek')?.open||d.querySelector('#wp-c27-music-panel:not([hidden])')))return;
   exit();
  },true);
  const layer=d===document?'host':w.parent===window?'scene':'purple';
  d.documentElement.dataset.wpFsLayer=layer;
  if(layer!=='purple'){
   // Iframes may finish loading after the user entered; no polling, no re-mounting.
   d.addEventListener('load',e=>{
    const f=e.target;
    if(!f?.matches?.('#treeWorld,iframe.wp-purple-scene'))return;
    try{if(f.contentDocument)all(f.contentDocument,c=>{bind(c);update(c);});}catch{}
   },true);
  }
  if(layer==='purple'){
   // This iframe's CSP permits inline styles but not a new external stylesheet.
   const css=d.createElement('style');
   css.textContent='html[data-wp-immersive] :is(header,.sharebar,.hud,#offline-toolbar,#wp-inline-notice,#wp-camera-panel,#music-panel,#trim-panel,#info,button:not(.card),a,select,input,textarea,label,[role=button]){display:none!important} html[data-wp-immersive] video{opacity:0!important;pointer-events:none!important} ';(d.head||d.documentElement).appendChild(css);
   // The standard close control is hidden while immersive: tap the enlarged photo to close.
   d.addEventListener('click',e=>{
    const p=e.target.closest?.('#peek[open]');
    if(mode!=='normal'&&p&&!e.target.closest?.('button,a'))p.close();
   },false);
  }
  update(d);
 }
 function update(d){
  const immersive=mode!=='normal';
  d.documentElement?.toggleAttribute('data-wp-immersive',immersive);
  if(d.documentElement?.dataset.wpFsLayer!=='scene')return;
  const heading=d.querySelector('.hero-copy h1');
  if(immersive&&heading&&!heading.querySelector('.wp-fs-inline-return')){
   const button=d.createElement('button');
   button.type='button';button.className='wp-fs-inline-return';
   button.title='退出全屏';button.setAttribute('aria-label','退出全屏');
   // Two opposing corners, with a full-size invisible touch target.
   button.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5v6h6m-17 5h6v6"/></svg>';
   button.addEventListener('click',e=>{e.stopPropagation();exit();});
   heading.appendChild(button);
  }
  // Retain the old corner exit only as a fallback if the title is absent.
  back.hidden=immersive&&Boolean(heading?.querySelector('.wp-fs-inline-return'));
 }
 function setMode(next){
  mode=next;root.dataset.wpFullscreen=next;all(document,d=>{bind(d);update(d);});
  if(mode==='normal'){
   clearHold();clearTimeout(hintTimer);clearTimeout(returnTimer);
   hint.hidden=true;hint.textContent='';delete back.dataset.revealed;
   if(lastFocus?.isConnected){try{lastFocus.focus({preventScroll:true});}catch{}}
   lastFocus=null;
  }
 }
 function fallback(id){
  if(id!==serial||mode==='normal'||asFullscreen())return;
  setMode('fallback');
  if(!tipShown){tipShown=true;showHint('沉浸显示 · 点标题旁的图标退出');}
 }
 function enter(evt){
  if(!evt?.isTrusted||mode!=='normal')return false;
  canceledPending=false;
  const id=++serial;
  lastFocus=evt.target?.closest?.('.wp-scene-fullscreen-entry')||null;
  setMode('request');
  // The browser API is called here, in the original synchronous user click.
  const request=root.requestFullscreen||root.webkitRequestFullscreen||root.webkitRequestFullScreen||root.msRequestFullscreen;
  if(!request){fallback(id);return true;}
  try{
   const result=request.call(root);
   if(result&&typeof result.then==='function')result.then(()=>{if(!asFullscreen())fallback(id);},()=>fallback(id));
   clearTimeout(requestTimer);
   requestTimer=setTimeout(()=>fallback(id),650);
  }catch{fallback(id);}
  return true;
 }
 function exit(){
  if(mode==='normal')return;
  ++serial;clearTimeout(requestTimer);clearHold();
  const exists=asFullscreen();
  if(!exists){canceledPending=true;setMode('normal');return;}
  try{
   const done=closeFullscreen()?.call(document);
   if(done&&typeof done.then==='function')done.catch(()=>showHint('按返回键退出全屏'));
  }catch{showHint('按返回键退出全屏');}
 }
 function changed(){
  if(asFullscreen()){
   if(canceledPending&&mode==='normal'){canceledPending=false;closeFullscreen()?.call(document);return;}
   if(mode==='normal')return;
   clearTimeout(requestTimer);setMode('native');
   if(!tipShown){tipShown=true;showHint('点标题旁的图标退出全屏');}
  }else if(mode==='native'){++serial;clearTimeout(requestTimer);setMode('normal');}
 }
 for(const evt of ['fullscreenchange','webkitfullscreenchange','MSFullscreenChange'])document.addEventListener(evt,changed);
 for(const evt of ['fullscreenerror','webkitfullscreenerror','MSFullscreenError'])document.addEventListener(evt,()=>fallback(serial));
 back.addEventListener('click',exit);
 back.addEventListener('focus',reveal);
 // A real business dialog must never remain open but invisible behind immersive CSS.
 const dialogs=new MutationObserver(records=>{
  if(mode==='normal')return;
  if(records.some(r=>r.target.matches('dialog[open],#c26WechatPaySheet:not([hidden])')))exit();
 });
 for(const node of document.querySelectorAll('dialog,#c26WechatPaySheet'))
  dialogs.observe(node,{attributes:true,attributeFilter:['open','hidden']});
 window.WPC22Fullscreen=Object.freeze({enter,get mode(){return mode;}});
 setMode('normal');
})();
