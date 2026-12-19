import {createMeteorC} from './c22-meteor-c.mjs?v=20261219-v12e';
import {atlasSource,trimIds,counts,cropAddons,wpSpreadWide,wpSpreadTall} from './c22-candidate-visual-assets.mjs?v=20261219-v12e';
import {mountC22VisualSlots} from './c22-visual-slots.mjs?v=20261219-v12e';
const q=(s)=>document.querySelector(s), max=Math.max,min=Math.min;
const wpLightingEnabled=true;
let wpLights={starAllowed:false,starEnabled:false,meteorAllowed:false,meteorEnabled:false};
function wpLightingIntent(effect,enabled){
 if(parent!==window)parent.postMessage({type:'wp-c22-lighting-intent',effect,enabled},location.origin);
}
function wpRefreshLightingControls(){
 if(!wpLightingEnabled)return;
 const meteor=q('[data-wp-meteor]');
 if(meteor){
  if(!meteor.dataset.wpLightHook){meteor.dataset.wpLightHook='1';meteor.onclick=()=>{wpLightingIntent('meteor',!wpLights.meteorEnabled);};}
  const locked=!wpLights.meteorAllowed;
  meteor.dataset.locked=String(locked);
  if(meteor.textContent!=='特效流星雨')meteor.textContent='特效流星雨';
  meteor.setAttribute('aria-label',locked?'特效流星雨，付费解锁':'特效流星雨');
  meteor.setAttribute('aria-pressed',String(wpLights.meteorEnabled));
 }
 const host=meteor?.parentElement;
 let star=host?.querySelector('[data-wp-lighting-star]');
 if(host&&!star){
  star=document.createElement('button');star.type='button';star.dataset.wpLightingStar='1';
  star.className=meteor.className;meteor.after(star);
  star.addEventListener('click',()=>{wpLightingIntent('star',!wpLights.starEnabled);});
 }
 if(star){
  star.dataset.locked=String(!wpLights.starAllowed);
  star.setAttribute('aria-label',wpLights.starAllowed?'圣诞星光':'圣诞星光，上传5张解锁');
  star.setAttribute('aria-pressed',String(wpLights.starEnabled));
  if(star.textContent!=='圣诞星光')star.textContent='圣诞星光';
 }
}
const cap=(n,lo,hi)=>min(hi,max(lo,n)),ease=t=>{t=cap(t,0,1);return t*t*(3-2*t)};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const THEME_STORAGE_KEY='aurora-noel:tree-form';
const VALID_THEMES=['classic','galaxy','crystal','purple'];
function readSavedTheme(){
 try{
  let raw=localStorage.getItem(THEME_STORAGE_KEY);
  if(typeof raw==='string'){
   raw=raw.trim();
   if(raw.startsWith('"')&&raw.endsWith('"')){try{raw=JSON.parse(raw)}catch{}}
   if(VALID_THEMES.includes(raw))return raw;
  }
 }catch{}
 return 'classic';
}
const FRAME_STORAGE_KEY='aurora-noel:photo-frame';
const ALBUM_STORAGE_KEY='aurora-noel:album-mode';
function readSavedFrame(){
 try{const raw=(localStorage.getItem(FRAME_STORAGE_KEY)||'').trim();if(raw==='paper'||raw==='classic')return raw;}catch{}
 return 'paper';
}
function saveFrame(mode){
 if(mode!=='paper'&&mode!=='classic')return;
 try{localStorage.setItem(FRAME_STORAGE_KEY,mode)}catch{}
}
function readSavedAlbum(){
 try{const raw=(localStorage.getItem(ALBUM_STORAGE_KEY)||'').trim();if(raw==='orbit'||raw==='ring')return raw;}catch{}
 return 'orbit';
}
function saveAlbum(mode){
 if(mode!=='orbit'&&mode!=='ring')return;
 try{localStorage.setItem(ALBUM_STORAGE_KEY,mode)}catch{}
}
function saveTheme(theme){
 if(!VALID_THEMES.includes(theme))return;
 try{localStorage.setItem(THEME_STORAGE_KEY,theme)}catch{}
}
const state={theme:readSavedTheme(),album:readSavedAlbum(),photoFrame:readSavedFrame(),displayMode:'tree',santa:'sleigh',meteor:false,particles:6000,music:{playing:false},
 decor:Object.fromEntries(Object.keys(trimIds).map((k,i)=>[k,{enabled:i<2,value:50}]))};
let scene=null,purple=null,purpleLoaded=false,purpleVisible=false,purpleShownOnce=false,purpleEpoch=0,purpleStart=null,purpleRaf=0,purpleFade=0,purplePeekOpen=false,lastInnerOverlayOpen=false,busy=false,revision=0,addonCache=null,key='',samples=[],visualFrames=[],purpleFrames=[],cards=[],dragAnchors=null,heldPose=null;
let cardState='none',activePhoto=-1,purpleFrame=0,wpAlbumMotion=null,wpLastAlbumSpread=0;
let frameState={hideOriginalAlbum:false,decorReady:true,decorVersion:0},paused=false;
let countdownPhotos=[],countdownRows=[],albumPhotoCount=0,santaPlayer=null,countdownSequence=0,santaTheme=null;
let firstFrameReported=false;
function trackScene(event,extra){
 try{
  if(typeof window!=='undefined'&&typeof window.__wpTrack==='function'){
   window.__wpTrack(event,extra);
   return;
  }
  const payload=JSON.stringify({event,source:'car',...(extra||{})});
  if(typeof navigator!=='undefined'&&typeof navigator.sendBeacon==='function'){
   const body=typeof Blob==='function'?new Blob([payload],{type:'application/json'}):payload;
   if(navigator.sendBeacon('/api/c22-pay/telemetry',body))return;
  }
  if(typeof fetch==='function'){
   fetch('/api/c22-pay/telemetry',{method:'POST',headers:{'Content-Type':'application/json'},body:payload,keepalive:true}).catch(()=>{});
  }
 }catch{}
}
function reportWebglFirstFrame(){
 if(firstFrameReported)return;
 firstFrameReported=true;
 trackScene('webgl_first_frame',{dwellMs:Math.round(performance.now()),theme:state.theme});
}
function currentSanta(){
 if(!santaPlayer&&scene&&typeof window.mountC27Santa==='function'){
  santaPlayer=window.mountC27Santa({host:scene.host,theme:()=>state.theme,anchor:()=>{
   if(purpleVisible){
    const pos=purple?.contentWindow?.WPC22Purple?.floorAnchor?.();
    if(pos)return {x:pos.x+Math.min(18,pos.width*.12),y:pos.y+Math.min(11,pos.width*.07),width:cap(pos.width*.082,10,32)};
   }
   const a=window.c22StageAnchor?.();return a?{x:a.x+Math.min(18,a.width*.10),y:a.bottom+Math.min(11,a.width*.07),width:cap(a.width*.102,10,32)}:null;
  }});
 }
 return santaPlayer;
}
let c27EffectNotice=null,c27EffectNoticeTimer=0;
function effectNotice(message,ms=3600){
 if(!c27EffectNotice){
  c27EffectNotice=document.createElement('div');
  c27EffectNotice.setAttribute('role','status');c27EffectNotice.className='wp-purple-stage-status';
  c27EffectNotice.style.cssText='position:fixed;z-index:100020;left:50%;transform:translateX(-50%);bottom:max(76px,11vh);border-radius:999px;padding:8px 16px;box-shadow:0 8px 26px rgba(0,0,0,.45);backdrop-filter:blur(8px);white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;pointer-events:none';document.body.append(c27EffectNotice);
 }
 clearTimeout(c27EffectNoticeTimer);
 c27EffectNotice.textContent=message||'';c27EffectNotice.hidden=!message;
 if(message)c27EffectNoticeTimer=setTimeout(()=>effectNotice(''),ms);
}
// One pending wake. Cancel or pause instead of accumulating missed repetitions.
function createSantaRepeat({start,stop,running,blocked,hidden,changed,now=()=>performance.now(),later=setTimeout,clear=clearTimeout}){
 const gap=90000,poll=180;
 let choice=null,timer=null,stamp=0,left=0,deadline=null,playing=false;
 function cancel(){if(timer!==null)clear(timer);timer=null;stamp++;}
 function schedule(delay){const id=stamp;timer=later(()=>{if(id===stamp){timer=null;tick();}},delay);}
 function tick(){
  cancel();
  if(!choice)return;
  const t=now();
  if(blocked()){
   if(playing){stop();playing=false;left=gap;}
   else if(deadline!==null)left=Math.max(0,deadline-t);
   deadline=null;
   if(!hidden())schedule(poll);
   return;
  }
  if(playing){
   if(running()){schedule(poll);return;}
   playing=false;left=gap;
  }
  if(deadline===null)deadline=t+left;
  if(deadline<=t){
   deadline=null;
   playing=!!start(choice);
   if(!playing){left=gap;deadline=t+gap;}
  }
  schedule(playing?poll:Math.max(1,Math.min(poll,deadline-now())));
 }
 function select(next){
  cancel();if(playing||running())stop();
  choice=next===choice?null:next;left=0;deadline=null;playing=false;
  changed(choice);tick();
 }
 return {select,tick};
}

let santaCountdownPreparing=false,santaLegacyFocus=false;
const santaRepeater=createSantaRepeat({
 start(mode){
  santaTheme=state.theme;
  const duration=currentSanta()?.start(mode);
  if(!duration)effectNotice('圣诞老人暂时没打开，再点一次试试。');
  return duration;
 },
 stop:()=>santaPlayer?.stop(),
 running:()=>!!santaPlayer?.snapshot().running,
 blocked:()=>document.hidden||santaCountdownPreparing||window.WPC27Countdown?.active===true||
   busy||detail.open||(!purpleVisible&&santaLegacyFocus)||document.querySelector('.app')?.dataset.uiOpen==='true'||
   (purpleVisible&&!!purple?.contentDocument?.querySelector('#peek[open]')),
 hidden:()=>document.hidden,
 changed:choice=>{
  state.santaRepeat=choice;
  window.dispatchEvent(new CustomEvent('wp-c27-santa-armed',{detail:choice}));
 }
});
state.santaRepeat=null;
document.addEventListener('visibilitychange',santaRepeater.tick);
window.addEventListener('pagehide',()=>santaPlayer?.stop());
window.addEventListener('pageshow',santaRepeater.tick);
async function playCountdown(i){
 if(i!==1)return;
 trackScene('play_countdown',{count:countdownPhotos.length});
 hidePhotoInvitation();
 const api=window.WPC27Countdown;
 if(!api){effectNotice('倒计时预演暂时没打开，请再试一次。');return;}
 const seq=++countdownSequence;santaCountdownPreparing=true;santaRepeater.tick();santaPlayer?.stop();api.stop();
 let timer=0;
 try{
  const genuinelyEmpty=albumPhotoCount===0&&!(Number(window.c22AlbumCount)>0);
  const originals=i===1&&genuinelyEmpty?(window.wpFresh?.presetFallback?.()||[]):[];
  const fallback=originals.filter(r=>r?.default===true&&/^default-[1-8]$/.test(r.id)&&/^data:image\/(webp|png);base64,/i.test(r.url)).slice(0,8).map(r=>r.url);
  const prepare=(photos,presets)=>Promise.all([api.setPhotos(photos),api.setPresetPhotos(presets)]);
  const clear=await Promise.race([prepare(countdownPhotos,fallback).then(()=>true,()=>false),new Promise(done=>{timer=setTimeout(()=>done(false),1800)})]);
  if(seq!==countdownSequence||document.hidden)return;
  if(!clear)await prepare([],[]);
  if(seq===countdownSequence&&!document.hidden)api.play(i);
 }catch{if(seq===countdownSequence)effectNotice('倒计时预演暂时没打开，请再试一次。')}
 finally{clearTimeout(timer);if(seq===countdownSequence){santaCountdownPreparing=false;santaRepeater.tick();}}
}
const style=document.createElement('style');
style.textContent=`
 .wp-c22-layer{position:absolute;inset:0;pointer-events:none}
 .wp-c22-layer[hidden],.wp-purple-scene[hidden]{display:none!important}
 .wp-purple-scene{position:absolute;inset:0;width:100%;height:100%;border:0;z-index:1;opacity:0;visibility:hidden;pointer-events:none;transition:opacity 150ms ease}
 .wp-purple-scene.wp-purple-ready{opacity:1;visibility:visible;pointer-events:auto}
 .wp-purple-stage-status{position:absolute;z-index:2;left:50%;bottom:12%;transform:translateX(-50%);max-width:92%;border:1px solid #e3d1ab3d;
  border-radius:10px;background:#101b2bdc;color:#fff0d2;padding:7px 13px;font:13px/1.25 system-ui,sans-serif;pointer-events:none}
 .wp-purple-stage-status[hidden]{display:none!important}
 @media(prefers-reduced-motion:reduce){.wp-purple-scene{transition:none}}
 .wp-card-frame{position:absolute;box-sizing:border-box;border:1px solid #e0b478;border-radius:3px;cursor:pointer;
   background:linear-gradient(140deg,#ffedc2,#ab7747 27%,#f4cc92 56%,#98613c 84%,#fcd89e);padding:5px;box-shadow:0 3px 11px #0008;transform:translate(-50%,-50%) rotate(var(--angle,0deg));pointer-events:auto}
 .wp-card-frame[data-frame=paper]{background:#faf2dc;border-color:#cab486;padding:5px 5px 16px}
 .wp-card-frame img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
 .wp-card-frame[data-frame=classic] img{outline:1px solid #96643c;box-shadow:0 0 0 1px #ffe0a6}
 .wp-c22-viewer{position:fixed;inset:0;width:max-content;max-width:94vw;border:1px solid #e0b47855;border-radius:14px;background:#101825;color:#ffedce;padding:12px}
 .wp-c22-viewer::backdrop{background:#030810ba}
 .wp-c22-viewer img{max-width:82vw;max-height:74vh;max-height:74dvh;object-fit:contain;display:block}
 .music-toggle[data-wp-playing=true]{background:#ebc47d26;border-color:#f8d18e95;color:#ffd79b}
 .wp-music-popover{position:fixed;z-index:31;width:min(298px,calc(100vw - 24px));max-height:calc(100vh - 82px);max-height:calc(100dvh - 82px);margin:0;
   box-sizing:border-box;border:1px solid #d5b97565;border-radius:17px;background:#102134;
   color:#f9e7c8;padding:15px 16px 17px;box-shadow:0 16px 52px #010715a6;font:14px/1.4 system-ui,sans-serif}
 .wp-music-popover[hidden]{display:none!important}
 .wp-music-head,.wp-music-controls{display:flex;justify-content:space-between;align-items:center;gap:8px}
 .wp-music-heading{font-size:15px;margin:0;color:#f7dca6;letter-spacing:.02em}
 .wp-music-close{width:42px;height:42px;border-radius:10px;background:none;border:1px solid #f8d59738;color:#f9e5c8;font-size:22px;cursor:pointer}
 .wp-music-song{font-size:19px;margin:8px 0 13px;line-height:1.36;color:#fff0d6;letter-spacing:.01em}
 .wp-music-play{min-height:44px;padding:8px 14px;border-radius:11px;border:1px solid #f7d09998;background:#f0cb8d;color:#1d2532;font:600 14px system-ui;cursor:pointer}
 .wp-music-play[aria-pressed=true]{background:#bfa26b35;color:#ffdfa6}
 .wp-music-status{display:block;min-height:1.2em;padding-top:9px;font-size:12px;color:#bec7cd;text-align:right}
 .wp-music-library{width:min(345px,calc(100vw - 24px))}
 .wp-track-list{max-height:min(420px,calc(100vh - 185px));max-height:min(420px,calc(100dvh - 185px));overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;margin-top:8px}
 .wp-track-row{display:flex;width:100%;gap:10px;align-items:center;text-align:left;margin:0;padding:8px 6px;border:0;border-radius:8px;background:transparent;color:#f9e7c8;cursor:pointer;font:inherit}
 .wp-track-row+ .wp-track-row{box-shadow:inset 0 1px #edce8d1f}
 .wp-track-row[aria-pressed=true]{background:#d6b5741d}
 .wp-track-sign{display:grid;place-items:center;min-width:32px;height:32px;border:1px solid #dcbc8273;border-radius:50%;color:#ffddaa;font-weight:700}
 .wp-track-copy{display:grid;gap:2px;min-width:0}
 .wp-track-name{font-size:13px;line-height:1.25;font-weight:620}
 .wp-track-sub{font-size:10px;color:#bbc8d2;line-height:1.28}
 @media(max-height:470px){.wp-track-list{max-height:calc(100vh - 129px);max-height:calc(100dvh - 129px)}}
 .wp-music-popover button:focus-visible{outline:2px solid #fbd998;outline-offset:2px}
 .wp-particle-marks{display:flex;justify-content:space-between;gap:5px;margin-top:3px;color:#bbcad4;font-size:11px}
 .wp-particle-amount{font-variant-numeric:tabular-nums}
 .wp-c22-viewer button{display:block;margin:9px auto 0;padding:5px 13px;border-radius:8px}
 .wp-photo-invitation{position:fixed;box-sizing:border-box;z-index:30;left:50%;transform:translateX(-50%);bottom:max(60px,12vh);bottom:max(60px,12dvh);
   width:max-content;max-width:calc(100% - 28px);display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:7px;
   border:1px solid #d3b4804d;border-radius:14px;background:#171c28ee;color:#f7e8ce;padding:5px 6px 5px 12px;
   box-shadow:0 6px 30px #0708196b;font:500 13px/1.4 system-ui,sans-serif}
 .wp-photo-invitation[hidden]{display:none!important}
 .wp-photo-invitation button{font:600 12px/1.2 system-ui,sans-serif;min-height:40px;white-space:nowrap;
   border:0;border-radius:9px;cursor:pointer}
 .wp-photo-invitation button:focus-visible{outline:2px solid #fad69a;outline-offset:2px}
 .wp-photo-invitation .wp-photo-invitation-upload{color:#3b281b;background:#f0ce98;padding:7px 10px}
 .wp-photo-invitation .wp-photo-invitation-dismiss{min-width:36px;background:#fff1cc0f;color:#e8dbbf;font-size:20px;padding:0 7px}
 @media (max-width:400px){.wp-photo-invitation{font-size:12px;gap:4px;padding-left:9px}.wp-photo-invitation .wp-photo-invitation-upload{padding-inline:7px}}
 @keyframes wp-gc-s2-idx{0%,15%{transform:rotate(0deg)}45%,60%{transform:rotate(-28deg)}88%,100%{transform:rotate(0deg)}}
 @keyframes wp-gc-s2-thm{0%,15%{transform:rotate(0deg)}45%,60%{transform:rotate(28deg)}88%,100%{transform:rotate(0deg)}}
 @keyframes wp-gc-s2-star{0%,38%{opacity:0;transform:scale(.2) rotate(0deg)}52%{opacity:1;transform:scale(1.15) rotate(45deg)}78%,100%{opacity:0;transform:scale(.6) rotate(90deg)}}
 @keyframes wp-gc-s2-pulse-dot{0%,35%{opacity:.3;transform:translateX(0)}55%,72%{opacity:1;transform:translateX(6px)}92%,100%{opacity:.3;transform:translateX(0)}}
 @keyframes wp-gc-s2-spread{0%,18%{transform:scale(.62);opacity:.55}52%,70%{transform:scale(1.06);opacity:1}94%,100%{transform:scale(.62);opacity:.55}}
 @keyframes wp-gc-s2-up{0%,20%{transform:translateY(2px);opacity:.78}55%,72%{transform:translateY(-2px);opacity:1}94%,100%{transform:translateY(2px);opacity:.78}}
 #wp-gesture-coach{position:fixed;left:50%;top:auto;bottom:max(156px,env(safe-area-inset-bottom,0px) + 150px);z-index:100018;
   display:inline-flex;align-items:center;gap:8px;height:40px;box-sizing:border-box;padding:0 14px 0 9px;border-radius:999px;
   background:rgba(9,16,30,0.68);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
   border:1px solid rgba(244,218,168,0.30);box-shadow:0 6px 22px rgba(0,0,0,0.32);
   color:#f9eed9;font:500 13px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;
   letter-spacing:0.03em;white-space:nowrap;max-width:calc(100vw - 24px);pointer-events:none;
   opacity:0;transform:translateX(-50%) translateY(6px);
   transition:opacity 240ms ease,transform 240ms cubic-bezier(.2,.8,.2,1)}
 #wp-gesture-coach.is-visible{opacity:1;transform:translateX(-50%) translateY(0)}
 #wp-gesture-coach[hidden]{display:none!important}
 #wp-gesture-coach[data-step="empty"]{padding-right:7px}
 #wp-gesture-coach .wp-gc-ico{width:30px;height:30px;flex-shrink:0;color:#ffe3a3;overflow:visible}
 #wp-gesture-coach .wp-gc-text{display:inline-flex;align-items:center;line-height:1}
 #wp-gesture-coach .wp-gc-upload-btn{pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
   height:26px;padding:0 11px;margin-left:4px;border-radius:999px;border:1px solid rgba(255,227,163,0.52);
   background:rgba(244,212,150,0.22);color:#fff2d0;
   font:600 12px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;
   letter-spacing:0.02em;white-space:nowrap;touch-action:manipulation;
   transition:background 160ms ease,border-color 160ms ease}
 #wp-gesture-coach .wp-gc-upload-btn:hover,#wp-gesture-coach .wp-gc-upload-btn:focus-visible{background:rgba(244,212,150,0.34);border-color:rgba(255,233,182,0.85);outline:none}
 #wp-gesture-coach .s2-i{transform-origin:22px 26px;animation:wp-gc-s2-idx 1.75s cubic-bezier(.4,0,.2,1) infinite}
 #wp-gesture-coach .s2-t{transform-origin:16px 28px;animation:wp-gc-s2-thm 1.75s cubic-bezier(.4,0,.2,1) infinite}
 #wp-gesture-coach .s2-st{transform-origin:11px 13px;animation:wp-gc-s2-star 1.75s ease-out infinite}
 #wp-gesture-coach .s2-pd{animation:wp-gc-s2-pulse-dot 1.9s ease-in-out infinite}
 #wp-gesture-coach .s2-sp{transform-origin:18px 27px;animation:wp-gc-s2-spread 1.95s cubic-bezier(.34,1.3,.64,1) infinite}
 #wp-gesture-coach .s2-up{animation:wp-gc-s2-up 1.9s ease-in-out infinite}
 @media(prefers-reduced-motion:reduce){#wp-gesture-coach,#wp-gesture-coach *{animation:none!important;transition:none!important}}
`;
document.head.append(style);
const invitation=Object.assign(document.createElement('aside'),{className:'wp-photo-invitation',hidden:true});
const invitationMessage=Object.assign(document.createElement('span'),{id:'wp-photo-invitation-copy'});
invitationMessage.setAttribute('role','status');
const uploadPhoto=Object.assign(document.createElement('button'),{type:'button',textContent:'上传照片',className:'wp-photo-invitation-upload'});
const dismissPhoto=Object.assign(document.createElement('button'),{type:'button',textContent:'×',className:'wp-photo-invitation-dismiss'});
dismissPhoto.setAttribute('aria-label','关闭上传照片提示');
invitation.append(invitationMessage,uploadPhoto,dismissPhoto);document.body.append(invitation);
function hidePhotoInvitation(){invitation.hidden=true;invitationMessage.textContent='';}
dismissPhoto.onclick=hidePhotoInvitation;
uploadPhoto.onclick=()=>{hidePhotoInvitation();window.dispatchEvent(new CustomEvent('fresh:album',{detail:{from:'countdown-upload'}}));};
addEventListener('keydown',e=>{if(e.key==='Escape')hidePhotoInvitation()});
addEventListener('wp-c27-countdown-ended',e=>{
 const {mode,photos}=e.detail??{};
 if(albumPhotoCount!==0||(Number(window.c22AlbumCount)>0)||photos!==0||mode!==1||document.hidden)return;
 invitation.hidden=false;
 invitationMessage.textContent='放一张你的照片，让它出现在圣诞祝福里';
});
const GC_SVGS={
 empty:'<svg class="wp-gc-ico" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="13" width="23" height="16.5" rx="3" opacity="0.72"/><path d="M10.5 25.5L15 20.8L18.5 24L22 20.5L25.5 25.5" stroke-width="1.4" opacity="0.65"/><g class="s2-up"><path d="M18 19V7.5M13.5 11.8L18 7.3L22.5 11.8" stroke="#fff3c8" stroke-width="1.8"/><circle cx="18" cy="7.3" r="1.8" fill="#fff3c8" stroke="none"/></g></svg>',
 pinch1:'<svg class="wp-gc-ico" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="s2-st" d="M11 7.5v7M7.5 11h7" stroke="#fff6d6" stroke-width="1.6"/><path d="M16 28L22 26L27 29" opacity="0.45"/><circle cx="19" cy="28" r="1.7" fill="currentColor" stroke="none" opacity="0.5"/><g class="s2-i"><path d="M22 26L25 16L19 9"/><circle cx="25" cy="16" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="9" r="2.2" fill="#fff3c8" stroke="none"/></g><g class="s2-t"><path d="M16 28L9.5 23L8 16"/><circle cx="9.5" cy="23" r="1.5" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="2.2" fill="#fff3c8" stroke="none"/></g></svg>',
 pinch2:'<svg class="wp-gc-ico" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="s2-i"><path d="M20 26L22 17L17 11"/><circle cx="17" cy="11" r="2" fill="#fff3c8" stroke="none"/></g><g class="s2-t"><path d="M14 28L8.5 23L7.5 17"/><circle cx="7.5" cy="17" r="2" fill="#fff3c8" stroke="none"/></g><g class="s2-pd"><circle cx="25" cy="14" r="2" fill="#fff3c8" stroke="none"/><path d="M22 14h8M27.5 11.5L30 14l-2.5 2.5" stroke="#fff3c8" stroke-width="1.5"/></g></svg>',
 return:'<svg class="wp-gc-ico" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9.5" y="13.5" width="17" height="13.5" rx="6.2"/><path d="M13 13.5v4M17.5 13v4.5M22 13.5v4" opacity="0.72"/><path d="M11 21h9.5" stroke="#fff3c8" stroke-width="1.65"/><circle cx="18" cy="21" r="1.8" fill="#fff3c8" stroke="none"/></svg>'
};
const GC_LABELS={empty:'上传照片后 · 捏合可翻看',pinch1:'选一张照片',pinch2:'换下一张',return:'握拳 · 回到圣诞树'};
function createGestureCoach(hostDoc=document,dispatchWin=window){
 const el=hostDoc.createElement('aside');
 el.id='wp-gesture-coach';
 el.setAttribute('role','status');
 el.setAttribute('aria-live','polite');
 el.hidden=true;
 hostDoc.body.append(el);
 let step=null,pendingStep=null,visible=false,previewMode=false,photoOpen=false,lastPaused=false,lastOpening=false,lastCount=0;
 let seenEmpty=false,seenPinch1=false,seenPinch2=false,seenReturn=false;
 let delayTimer=0,autoTimer=0,fadeTimer=0;
 function clearTimers(){
  if(delayTimer){clearTimeout(delayTimer);delayTimer=0;}
  if(autoTimer){clearTimeout(autoTimer);autoTimer=0;}
  pendingStep=null;
 }
 function renderStep(next){
  if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=0;}
  step=next;visible=true;
  el.dataset.step=next;
  el.innerHTML=GC_SVGS[next]+'<span class="wp-gc-text">'+GC_LABELS[next]+'</span>'+(next==='empty'?'<button type="button" class="wp-gc-upload-btn">去上传</button>':'');
  if(next==='empty'){
   const btn=el.querySelector('.wp-gc-upload-btn');
   if(btn)btn.onclick=e=>{
    e.stopPropagation();
    hide(true);
    dispatchWin.dispatchEvent(new Event('fresh:album'));
   };
  }
  el.hidden=false;
  if(typeof requestAnimationFrame==='function'){
   requestAnimationFrame(()=>{if(visible&&step===next)el.classList.add('is-visible');});
  }else{
   el.classList.add('is-visible');
  }
 }
 function hide(immediate=false){
  clearTimers();
  if(!visible&&el.hidden&&!step){step=null;return;}
  step=null;visible=false;
  el.classList.remove('is-visible');
  if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=0;}
  if(immediate){el.hidden=true;return;}
  fadeTimer=setTimeout(()=>{fadeTimer=0;if(!visible)el.hidden=true;},260);
 }
 function sync({hand,opening=false,gesturePhotoOpen=false,paused=false,albumPhotoCount:count=lastCount}={}){
  lastCount=count;lastPaused=Boolean(paused);lastOpening=Boolean(opening);
  if(previewMode)return;
  if(lastPaused){if(visible||pendingStep)hide();return;}
  if(photoOpen&&!gesturePhotoOpen){
   photoOpen=false;
   if(step==='pinch2'||step==='return'||pendingStep==='pinch2'||pendingStep==='return')hide();
  }else if(gesturePhotoOpen){
   photoOpen=true;
  }
  const realHand=Boolean(hand&&hand.present&&hand.fresh!==false);
  const isRealOpen=realHand&&hand.gesture==='open';
  if(isRealOpen&&!photoOpen){
   if(count===0){
    if(!seenEmpty&&step!=='empty'){
     clearTimers();
     seenEmpty=true;
     renderStep('empty');
     autoTimer=setTimeout(()=>{autoTimer=0;if(!previewMode&&step==='empty')hide();},3000);
    }
   }else if(!seenPinch1&&step!=='pinch1'&&pendingStep!=='pinch1'){
    clearTimers();
    pendingStep='pinch1';
    delayTimer=setTimeout(()=>{
     delayTimer=0;
     if(previewMode||pendingStep!=='pinch1')return;
     pendingStep=null;
     if(lastPaused||photoOpen||seenPinch1||lastCount<1||!lastOpening)return;
     renderStep('pinch1');
     autoTimer=setTimeout(()=>{autoTimer=0;if(!previewMode&&step==='pinch1')hide();},8000);
    },350);
   }
  }
 }
 function onGestureEvent(type){
  if(previewMode)return;
  if(type==='pinch_photo'){
   photoOpen=true;
   if(!seenPinch1){
    seenPinch1=true;
    clearTimers();
    if(lastCount>=2&&!seenPinch2){
     pendingStep='pinch2';
     delayTimer=setTimeout(()=>{
      delayTimer=0;
      if(previewMode||pendingStep!=='pinch2')return;
      pendingStep=null;
      if(lastPaused||!photoOpen||seenPinch2)return;
      renderStep('pinch2');
      autoTimer=setTimeout(()=>{
       autoTimer=0;
       if(!previewMode&&step==='pinch2'&&photoOpen&&!seenReturn){
        renderStep('return');
        autoTimer=setTimeout(()=>{autoTimer=0;if(!previewMode&&step==='return'){seenReturn=true;hide();}},6000);
       }
      },3500);
     },300);
    }else if(!seenReturn){
     renderStep('return');
     autoTimer=setTimeout(()=>{autoTimer=0;if(!previewMode&&step==='return'){seenReturn=true;hide();}},6000);
    }else{
     hide();
    }
   }else{
    seenPinch2=true;
    clearTimers();
    if(!seenReturn){
     renderStep('return');
     autoTimer=setTimeout(()=>{autoTimer=0;if(!previewMode&&step==='return'){seenReturn=true;hide();}},6000);
    }else hide();
   }
  }else if(type==='fist'){
   const wasReturn=step==='return'||pendingStep==='return';
   photoOpen=false;
   if(wasReturn)seenReturn=true;
   hide();
  }else if(type==='photo_closed'){
   photoOpen=false;
   if(step==='pinch2'||step==='return'||pendingStep==='pinch2'||pendingStep==='return')hide();
  }
 }
 function onPhotoCountChange(count){
  lastCount=count;
  if(!previewMode&&count>0&&step==='empty')hide();
 }
 function onPause(){
  if(!previewMode&&(visible||pendingStep))hide();
 }
 function preview(next){
  clearTimers();
  if(!next||!GC_SVGS[next]){
   previewMode=false;
   hide(true);
   return null;
  }
  previewMode=true;
  renderStep(next);
  el.classList.add('is-visible');
  return next;
 }
 function state(){
  return {step,pendingStep,visible,previewMode,albumPhotoCount:lastCount,photoOpen,seen:{empty:seenEmpty,pinch1:seenPinch1,pinch2:seenPinch2,return:seenReturn}};
 }
 return {el,sync,onGestureEvent,onPhotoCountChange,onPause,preview,state};
}
const gestureCoach=createGestureCoach(document,window);
const layer=document.createElement('div');layer.className='wp-c22-layer';layer.hidden=true;layer.style.zIndex='1';
layer.setAttribute('aria-label','圣诞树上的照片');
const detail=document.createElement('dialog');detail.className='wp-c22-viewer';detail.setAttribute('aria-label','照片大图');
const large=document.createElement('img');large.alt='照片大图';
const close=Object.assign(document.createElement('button'),{type:'button',textContent:'关闭'});
function syncInnerOverlay(){
 const open=Boolean(detail.open||purplePeekOpen||window.WPC27Countdown?.active);
 if(open===lastInnerOverlayOpen)return open;
 lastInnerOverlayOpen=open;
 try{if(parent&&parent!==window)parent.postMessage({type:'c26:inner-overlay',open},location.origin)}catch{}
 return open;
}
close.onclick=()=>detail.close();detail.addEventListener('click',e=>{if(e.target===detail)detail.close()});
detail.onclose=()=>{activePhoto=-1;large.removeAttribute('src');syncInnerOverlay()};detail.append(large,close);
const audio=new Audio();
audio.crossOrigin='anonymous';
audio.preload='none';audio.loop=true;
let audioFallbackFile='';
function setAudioTrack(file){
 const base=window.__WP_C22_CDN_BASE||'';
 audioFallbackFile=base?file:'';
 audio.src=(base?base+'/audio/':'./audio/')+file;
}
audio.addEventListener('error',()=>{
 if(!audioFallbackFile)return;
 const f=audioFallbackFile;audioFallbackFile='';
 const rev=musicSeq;
 audio.src='./audio/'+f;
 audio.play().catch(()=>{if(rev===musicSeq)drawMusic('未能播放，再点一次',false)});
});
let musicSeq=0,status='未播放',particleTimer=0,selectedMusic=-1,musicManualPaused=false;
const SONGS=[
 ['平安夜 · 八音盒','经典八音盒','silent-night-music-box.mp3',false],
 ['铃儿响叮当 · 铃声','清脆钢片琴','jingle-bells-celesta.mp3',false],
 ['圣诞颂歌 · 木琴','轻快马林巴','deck-the-halls-marimba.mp3',false],
 ['圣诞快乐 · 暖琴','温暖钢琴版','we-wish-piano.mp3',false]
];
const musicPanel=document.createElement('section');
musicPanel.id='wp-c27-music-panel';musicPanel.className='wp-music-popover wp-music-library';musicPanel.hidden=true;
musicPanel.setAttribute('role','dialog');musicPanel.setAttribute('aria-label','背景音乐');
const make=(type,cls,label='')=>Object.assign(document.createElement(type),{className:cls,textContent:label});
const musicHead=make('header','wp-music-head'),musicTitle=make('h2','wp-music-heading','背景音乐'),musicClose=make('button','wp-music-close','×');
musicClose.type='button';musicClose.setAttribute('aria-label','关闭背景音乐');musicHead.append(musicTitle,musicClose);
const musicList=make('div','wp-track-list'),musicStatus=make('output','wp-music-status');
musicStatus.setAttribute('aria-live','polite');
const entries=SONGS.map(([name,caption,file],i)=>{
 const button=make('button','wp-track-row');
 button.type='button';button.dataset.wpTrack=String(i);button.setAttribute('aria-label',name);button.setAttribute('aria-pressed','false');
 const sign=make('span','wp-track-sign','▷');sign.setAttribute('aria-hidden','true');
 const copy=make('span','wp-track-copy'),heading=make('strong','wp-track-name',name),sub=make('span','wp-track-sub',caption);
 copy.append(heading,sub);button.append(sign,copy);musicList.append(button);button.onclick=()=>playTrack(i);return {button,sign};
});
musicPanel.append(musicHead,musicList,musicStatus);document.body.append(musicPanel);
let musicAnchor=null;
function drawMusic(next=status,playing=!audio.paused){
 status=next;state.music.playing=playing;musicStatus.textContent=next==='未播放'?'':next;
 entries.forEach(({button,sign},i)=>{const on=playing&&i===selectedMusic;button.setAttribute('aria-pressed',String(on));sign.textContent=on?'Ⅱ':'▷';});
 const header=q('.music-toggle');if(header)header.dataset.wpPlaying=String(playing);
}
function placeMusic(){
 if(!musicAnchor?.isConnected||musicPanel.hidden)return;
 const rect=musicAnchor.getBoundingClientRect();
 musicPanel.style.right=Math.max(10,document.documentElement.clientWidth-rect.right)+'px';
 musicPanel.style.top=Math.round(rect.bottom+8)+'px';
}
function musicClosePanel(restore){
 if(musicPanel.hidden)return;
 musicPanel.hidden=true;musicAnchor?.setAttribute('aria-expanded','false');
 if(restore)musicAnchor?.focus({preventScroll:true});
}
function toggleMusicPanel(anchor){
 if(!anchor)return;
 if(!musicPanel.hidden){musicClosePanel(true);return;}
 musicAnchor=anchor;musicPanel.hidden=false;anchor.setAttribute('aria-expanded','true');
 placeMusic();drawMusic();entries[Math.max(0,selectedMusic)]?.button.focus({preventScroll:true});
}
musicClose.onclick=()=>musicClosePanel(true);
function playTrack(i){
 const rev=++musicSeq;
 if(i===selectedMusic&&!audio.paused){musicManualPaused=true;audio.pause();drawMusic('已暂停',false);return}
 musicManualPaused=false;
 if(i!==selectedMusic){
  if(!audio.paused)audio.pause();selectedMusic=i;const file=SONGS[i][2];
  setAudioTrack(file);
 }
 drawMusic('正在打开…',false);
 audio.play().catch(()=>{if(rev===musicSeq&&!audioFallbackFile)drawMusic('未能播放，再点一次',false)});
}
function autoPlayMusic(){
 if(musicManualPaused||!audio.paused)return false;
 const rev=++musicSeq;
 if(selectedMusic<0){
  selectedMusic=0;
  setAudioTrack(SONGS[0][2]);
 }
 drawMusic('正在打开…',false);
 const p=audio.play();
 if(p&&typeof p.then==='function'){
  p.then(()=>{if(rev===musicSeq&&!audio.paused)drawMusic('正在播放',true)},()=>{if(rev===musicSeq&&!audioFallbackFile)drawMusic('未播放',false)});
 }
 return true;
}
window.addEventListener('fresh:entered',()=>drawMusic());
audio.addEventListener('playing',()=>{audioFallbackFile='';drawMusic('正在播放',true)});
audio.addEventListener('pause',()=>{if(audio.paused&&status!=='未播放'&&status!=='正在打开…')drawMusic('已暂停',false)});
document.addEventListener('pointerdown',e=>{
 if(!musicPanel.hidden&&!musicPanel.contains(e.target)&&!musicAnchor?.contains(e.target))musicClosePanel(false);
},true);
document.addEventListener('keydown',e=>{
 if(!musicPanel.hidden&&e.key==='Escape'){e.preventDefault();musicClosePanel(true);}
});
addEventListener('resize',placeMusic);
function setParticles(raw){
 const v=cap(Math.round(Number(raw)/300)*300,3000,9000);
 if(!Number.isFinite(v))return;
 clearTimeout(particleTimer);
 particleTimer=setTimeout(()=>{
  if(v===state.particles)return;state.particles=v;
  scene?.refresh();purple?.contentWindow?.WPC22Purple?.apply(state);
 },120);
}
const initialDecor=()=>Object.keys(state.decor).map(k=>state.decor[k].enabled+':'+state.decor[k].value).join('/');
function refreshDecor(){
 const sig=initialDecor();if(sig!==key){key=sig;revision++;addonCache=null;scene?.refresh()}
}
function apply(next){
 if(!next)return;
 if(VALID_THEMES.includes(next.theme)&&next.change==='theme'){
   saveTheme(next.theme);
   if(state.theme!==next.theme){
     hidePhotoInvitation();gestureCoach.onPause();++countdownSequence;santaCountdownPreparing=false;window.WPC27Countdown?.stop();santaPlayer?.stop();santaTheme=null;state.theme=next.theme;trackScene('switch_theme',{theme:state.theme});updateScene();
   }else if(next.theme==='purple'&&!purple&&!purpleLoaded){
     updateScene();
   }
 }
 if(next.change==='decor'&&next.decor){
  for(const k of Object.keys(state.decor)){
   const item=next.decor[k];
   if(item)state.decor[k]={enabled:item.enabled===true,value:cap(Math.round(Number(item.value)||0),0,100)};
  }
  refreshDecor();
 }
 if(next.change==='album'&&['orbit','ring'].includes(next.album)&&state.album!==next.album){
  state.album=next.album;saveAlbum(next.album);window.__c26ClearFocus?.();resetAlbumMotion();scene?.resumeCamera?.();
  window.dispatchEvent(new CustomEvent('wp-c22-state-sync',{detail:{album:state.album,photoFrame:state.photoFrame,meteor:state.meteor,theme:state.theme}}));
 }
 if(next.change==='santaPlay'&&(next.variant==='sack'||next.variant==='sleigh')){
  hidePhotoInvitation();++countdownSequence;santaCountdownPreparing=false;window.WPC27Countdown?.stop();state.santa=next.variant;
  santaRepeater.select(next.variant);
 }
 if(next.change==='countdownPlay'&&next.variant===1)void playCountdown(next.variant);
 if(next.change==='meteor')return window.WPC22Visual.setMeteor(next.meteor);
 purple?.contentWindow?.WPC22Purple?.apply(state);
}
const purpleStatus=document.createElement('div');
purpleStatus.className='wp-purple-stage-status';purpleStatus.hidden=true;purpleStatus.setAttribute('role','status');
function purpleNote(text){
 if(!text){purpleStatus.hidden=true;return;}
 purpleStatus.textContent=text;purpleStatus.hidden=false;
}
let purpleWarmTimer=0;
function cancelPurplePending(){clearTimeout(purpleFade);cancelAnimationFrame(purpleRaf);purpleRaf=0;}
function activatePurple(epoch){
 const api=purple?.contentWindow?.WPC22Purple;
 if(!api||epoch!==purpleEpoch||state.theme!=='purple')return;
 cancelPurplePending();
 api.apply(state);
 api.active(true);
 purpleVisible=true;purpleShownOnce=true;purpleNote('');
 reportWebglFirstFrame();
 purple.classList.add('wp-purple-ready');
 purpleFade=setTimeout(()=>{
   if(state.theme==='purple'&&epoch===purpleEpoch){
     scene.canvas.style.visibility='hidden';
     scene.setActive?.(false);
   }
 },reduced.matches?0:60);
}
const PURPLE_LOAD_TIMEOUT_MS=12000;
let purpleCleanup=null;
function createPurple(){
 if(!scene||purple)return;
 purpleCleanup?.();purpleCleanup=null;
 const wpNoCdn=new URLSearchParams(location.search).get('nocdn')==='1'||!window.__WP_C22_CDN_BASE;
 const frameEl=document.createElement('iframe');frameEl.className='wp-purple-scene';frameEl.title='紫樱星河舞台';frameEl.src='./wp-purple-stage.html?v=20261219-v12e'+(wpNoCdn?'&nocdn=1':'');
 purple=frameEl;
 let settled=false,pollTimer=0,timeoutTimer=0;
 const cleanup=()=>{
   if(pollTimer){clearInterval(pollTimer);pollTimer=0;}
   if(timeoutTimer){clearTimeout(timeoutTimer);timeoutTimer=0;}
   window.removeEventListener('message',onMessage);
   frameEl.removeEventListener('load',onLoad);
   if(purpleCleanup===cleanup)purpleCleanup=null;
 };
 purpleCleanup=cleanup;
 const onPurpleReady=()=>{
   if(settled||purple!==frameEl)return false;
   const api=frameEl.contentWindow?.WPC22Purple;
   if(!api)return false;
   settled=true;cleanup();
   purpleLoaded=true;api.active(false);
   api.apply(state);api.photos(purpleFrames);
   if(state.theme==='purple')activatePurple(purpleEpoch);
   return true;
 };
 const onMessage=e=>{
   if(e.origin!==location.origin||e.source!==frameEl.contentWindow)return;
   if(e.data?.type==='wp-c22-purple-ready')onPurpleReady();
 };
 const onLoad=()=>{
   if(settled||purple!==frameEl)return;
   if(!onPurpleReady()){
     settled=true;cleanup();
     purpleLoaded=false;
     frameEl.remove();if(purple===frameEl)purple=null;
     if(state.theme==='purple')purpleNote('紫樱星河加载异常，请再次点击「紫樱星河」重试');
   }
 };
 window.addEventListener('message',onMessage);
 frameEl.addEventListener('load',onLoad);
 pollTimer=setInterval(()=>{
   if(settled||purple!==frameEl){cleanup();return;}
   onPurpleReady();
 },120);
 timeoutTimer=setTimeout(()=>{
   if(settled||purple!==frameEl)return;
   if(onPurpleReady())return;
   settled=true;cleanup();
   purpleLoaded=false;
   frameEl.remove();if(purple===frameEl)purple=null;
   if(state.theme==='purple')purpleNote('紫樱星河加载超时，请再次点击「紫樱星河」重试');
 },PURPLE_LOAD_TIMEOUT_MS);
 scene.host.append(frameEl);
}
function schedulePurplePrewarm(){
 if(purple||purpleWarmTimer)return;
 purpleWarmTimer=setTimeout(()=>{
  purpleWarmTimer=0;
  if(purple||!scene||document.hidden)return;
  const warm=()=>{if(!purple&&scene&&!document.hidden)createPurple();};
  if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1500});else warm();
 },720);
}
function updateScene(){
 if(!scene)return;
 ++purpleEpoch;cancelPurplePending();window.__c26ClearFocus?.();resetAlbumMotion();
 if(state.theme==='purple'){
   purpleStart=performance.now();
   if(purpleLoaded)activatePurple(purpleEpoch);
   else createPurple();
 }else{
   purpleVisible=false;purpleNote('');
   if(purplePeekOpen){purplePeekOpen=false;syncInnerOverlay();}
   if(purpleLoaded){purple?.contentWindow?.WPC22Purple?.active(false);purple.classList.remove('wp-purple-ready');}
   scene.canvas.style.visibility='';
   scene.setActive?.(true);
   scene.refresh();
   schedulePurplePrewarm();
 }
}
// Purple is loaded on explicit theme selection only.
const samePictures=(a,b)=>a.length===b.length&&a.every((r,i)=>r.id===b[i].id&&r.url===b[i].url);
function photos(rows){
 // Built-in winter artwork is decorative, never an album owner upload.
 const ordered=rows.filter(x=>x&&x.id&&x.default!==true&&typeof x.url==='string');
 albumPhotoCount=ordered.filter(x=>!x.presetReopened).length;if(albumPhotoCount)hidePhotoInvitation();gestureCoach.onPhotoCountChange(albumPhotoCount);
 const seen=new Set();
 countdownRows=ordered.slice(0,35).flatMap(x=>{
    let src='';
    if(/^(data:image\/|blob:)/i.test(x.url))src=x.url;
    else try{const u=new URL(x.url,location.href);if(u.origin===location.origin||u.protocol==='https:')src=u.href;}catch{}
    if(!src||seen.has(src))return[];
    seen.add(src);return[{...x,src}];
 });
 countdownPhotos=countdownRows.map(x=>x.src);
 const own=ordered.slice(0,6);
 const preset=ordered.length?[]:rows.filter(x=>x?.default===true&&/^default-[1-8]$/.test(x.id)&&/^data:image\/(webp|png);base64,/i.test(x.url)).slice(0,8);
 const next=own.length?own:preset;
 const nextPurple=ordered.length?ordered.slice(0,35):preset;
 const purpleChanged=!samePictures(purpleFrames,nextPurple);
 const visualChanged=!samePictures(visualFrames,next)||!samePictures(samples,own);
 if(!visualChanged&&!purpleChanged)return;
 purpleFrames=nextPurple;
 if(visualChanged){
  samples=own;visualFrames=next;resetAlbumMotion();
  layer.replaceChildren();
  cards=visualFrames.map((r,i)=>{
   const isPreset=r.default===true;
   const b=document.createElement(isPreset?'div':'button');b.className='wp-card-frame';b.dataset.frame=state.photoFrame;
   b.style.zIndex=String([6,2,3,4,1,5,0,0][i]);
   if(isPreset){b.dataset.wpPreset='true';b.setAttribute('aria-hidden','true');b.style.pointerEvents='none';}
   else{b.type='button';b.setAttribute('aria-label','查看第 '+(i+1)+' 张照片');b.onclick=()=>enlarge(i);}
   const img=document.createElement('img');img.src=r.url;img.alt='';img.draggable=false;b.append(img);
   layer.append(b);return {b,img,pose:null};
  });
 }
 if(purpleLoaded)purple.contentWindow.WPC22Purple.photos(purpleFrames);
}
function enlarge(i){
 if(!cards[i]||detail.open)return;large.src=cards[i].img.src;activePhoto=i;detail.showModal();syncInnerOverlay();
}
// Camera-independent layout: wider low/front prints; smaller distant/top prints.
function wpFixedPhotoPose(i,n,w,h){
 const wide=w/h>=.88;
 const wideSlots=[[.69,.60,1.13,6],[.31,.47,.89,3],[.47,.28,.67,1],[.44,.73,1.04,5],[.68,.38,.73,2],[.29,.67,.92,4],[.62,.77,.80,0],[.44,.49,.62,0]];
 const tallSlots=[[.74,.58,1.12,6],[.24,.41,.84,3],[.55,.31,.67,1],[.44,.76,1.04,5],[.73,.43,.73,2],[.25,.67,.92,4],[.67,.76,.81,0],[.43,.55,.62,0]];
 const slots=wide?wideSlots:tallSlots;
 const [sx,sy,depth,order]=slots[i%slots.length];
 const space=Math.min(w,h*(wide?1.89:1.05));
 const size=Math.min(h*(wide?.104:.097),w*(wide?.126:.183))*depth*(n===1?1.10:1);
 return [w*.5+(sx-.5)*space,h*sy,size,order];
}
function fixed(i,W,H){
 const [x,y,size]=wpFixedPhotoPose(i,cards.length,W,H);
 return [x,y,size,0];
}
const mix=(a,b,p)=>a.map((v,i)=>v+(b[i]-v)*p);
function arrange(i,n,W,H){
 const tall=W/H<.85,m=min(H*.115,W*.208),w=min(W,H*2.18);
 const r=(tall?wpSpreadTall:wpSpreadWide)[i].map(([x,y,s,a])=>[W*.5+(x-.5)*w,y*H,m*s,a]);
 const home=state.album==='fixed'?fixed(i,W,H):dragAnchors?.[i]||fixed(i,W,H);
 if(n<.39)return mix(home,r[0],ease(n/.39));
 if(n<.66)return mix(r[0],r[1],ease((n-.39)/.27));
 return mix(r[1],r[2],ease((n-.66)/.34));
}
function resetAlbumMotion(){
 wpAlbumMotion=null;wpLastAlbumSpread=0;dragAnchors=null;heldPose=null;cardState='none';
 for(const card of cards)card.pose=null;
}
function atlasCardPose([x,y,w,a]){
 return [x,y,w,a,w*(state.photoFrame==='paper'?1.13:1)];
}
function paintCard(c,pose,z){
 const [x,y,w,a,h]=pose;
 c.pose=pose;
 c.b.style.zIndex=String(z);c.b.style.left=x+'px';c.b.style.top=y+'px';
 c.b.style.width=w+'px';c.b.style.height=h+'px';c.b.style.setProperty('--angle',a+'deg');
}
function recallMix(a,b,p){
 // At ±90 degrees a square frame can change its axis sign without spinning.
 const turn=((b[3]-a[3]+270)%180)-90;
 const result=mix(a,b,p);result[3]=a[3]+turn*p;return result;
}
function arrangeAll(value,legacyPhotoFocus,opening,now){
 if(window.WPC27Countdown?.active){layer.hidden=true;resetAlbumMotion();return true;}
 layer.hidden=true;resetAlbumMotion();return false;
 // Keep the original renderer in front for legacy sequential camera focus.
 if(legacyPhotoFocus){layer.hidden=true;resetAlbumMotion();return false;}
 // Preserve native 35-photo 3D album when >6 user photos exist on classic/galaxy/crystal trees.
 if(albumPhotoCount>6||samples.length>6){layer.hidden=true;resetAlbumMotion();return false;}
 if(!cards.length){layer.hidden=true;resetAlbumMotion();return false}
 const previous=wpLastAlbumSpread;wpLastAlbumSpread=value;
 if(opening&&wpAlbumMotion?.phase==='return'){
  wpAlbumMotion={phase:'reopen',at:now,from:cards.map(c=>c.pose)};
 }else if(!opening&&previous>0&&(cardState==='spread'||cardState==='reopen')){
  // Capture the last displayed pose once, at release, never its stale opening anchor.
  wpAlbumMotion={phase:'return',start:value,from:cards.map(c=>c.pose),value};
 }
 if(wpAlbumMotion?.phase==='return'){
  wpAlbumMotion.value=value;
  if(value>0){cardState='return';layer.hidden=false;return true}
  wpAlbumMotion=null;
 }
 const spread=!!samples.length&&value>.011;
 const reopening=!!samples.length&&opening&&wpAlbumMotion?.phase==='reopen';
 const hasOverlay=spread||reopening;
 if(!hasOverlay&&state.album!=='fixed'){layer.hidden=true;resetAlbumMotion();return false}
 layer.hidden=false;
 if(!dragAnchors&&hasOverlay)dragAnchors=samples.map(r=>scene.pose(r.id));
 const W=scene.host.clientWidth,H=scene.host.clientHeight;
 const p=reopening?ease((now-wpAlbumMotion.at)/225):1;
 cardState=reopening&&p<1?'reopen':hasOverlay?'spread':'fixed';
 cards.forEach((c,i)=>{
  const target=atlasCardPose(hasOverlay?arrange(i,value,W,H):fixed(i,W,H));
  const from=reopening?wpAlbumMotion.from[i]:null;
  paintCard(c,from?recallMix(from,target,p):target,hasOverlay?[6,2,3,4,1,5][i]:wpFixedPhotoPose(i,cards.length,W,H)[3]);
 });
 if(!reopening||p>=1)wpAlbumMotion=null;
 return true;
}
function paintRecall(){
 if(cardState!=='return'||wpAlbumMotion?.phase!=='return')return;
 const W=scene.host.clientWidth,H=scene.host.clientHeight;
 // The three.js animation already stepped in the same frame. Sample live screen
 // transforms at each tick, ensuring rotation/camera motion survives the handoff.
 const t=1-ease(wpAlbumMotion.value/max(.0007,wpAlbumMotion.start));
 cards.forEach((c,i)=>{
  const home=state.album==='fixed'?atlasCardPose(fixed(i,W,H)):
      scene.recallPose(samples[i]?.id)||atlasCardPose(scene.pose(samples[i]?.id)||fixed(i,W,H));
  const from=wpAlbumMotion.from[i]||home;
  paintCard(c,recallMix(from,home,t),[6,2,3,4,1,5][i]);
 });
}

const sky=document.createElement('canvas'),ctx=sky.getContext('2d');
sky.width=384;sky.height=216;
const wpMeteorProbe=(()=>{try{return new URLSearchParams(window.top.location.search).get('meteorqa')==='1';}catch{return false;}})();
const wpMeteorRain=createMeteorC(), wpStreakViewport=[1,1,0],wpEmptyStreaks=[];
let wpStreaks=wpEmptyStreaks,wpStreakStamp=-Infinity,stamp=0,visible=false,skyVersion=0,skyTime=0,wpMeteorPaint={normal:0,accent:0,t:0};
function skyReset(){
 wpMeteorRain.set(state.meteor?'full':'off');wpStreaks=wpEmptyStreaks;wpStreakStamp=-Infinity;
 wpMeteorPaint={normal:0,accent:0,t:0};visible=false;ctx.clearRect(0,0,sky.width,sky.height);skyVersion++;
}
function meteorStreaks(w,h,axis){
 if(!state.meteor||!wpLights.meteorAllowed||reduced.matches||document.hidden)return {rows:wpEmptyStreaks,version:-Infinity};
 const rows=wpMeteorRain.frame(performance.now()*.001,w,h,axis);
 return {rows,version:wpMeteorRain.version};
}
function meteor(t,project){
 const cdSky=typeof window.wpCDSky==='function'?window.wpCDSky:null;
 const rW=scene.host.clientWidth,rH=scene.host.clientHeight;
 const axis=(project(0,.566,0)[0]*.75+project(0,-.553,0)[0]*.25);
 const pack=meteorStreaks(rW,rH,axis);
 wpStreaks=pack.rows;wpStreakStamp=pack.version;
 wpStreakViewport[0]=rW;wpStreakViewport[1]=rH;
 let normalVisible=0,accentVisible=0;
 for(let i=7;i<wpStreaks.length;i+=8)if(wpStreaks[i])accentVisible++;else normalVisible++;
 wpMeteorPaint={normal:normalVisible,accent:accentVisible,t:wpMeteorRain.age};
 if(!cdSky&&!visible)return;
 const paintClock=performance.now()*.001;
 if(paintClock-stamp<.026)return;stamp=paintClock;skyTime=paintClock;
 const W=sky.width,H=sky.height;
 ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='source-over';
 if(!cdSky){visible=false;skyVersion++;return;}
 // Draw in screen-pixel coordinates before resampling to the fixed sky texture.
 // Without this transform a round burst stretches when the portrait viewport samples 384x216.
 ctx.globalAlpha=1;let cdVisible=0;
 if(cdSky&&rW>0&&rH>0){ctx.save();ctx.scale(W/rW,H/rH);cdVisible=cdSky(ctx,rW,rH)||0;ctx.restore();}
 ctx.globalCompositeOperation='destination-out';
 // Hide far-sky light behind the actual projected tree and behind the floor horizon.
 const off=(p)=>[p[0]/rW*W,p[1]/rH*H];
 const [cx,roof]=off(project(0,.566,0)),[gx,floor]=off(project(0,-.553,0));
 const [rx]=off(project(.342,-.52,0)),rw=max(8,Math.abs(gx-rx));
 const far=ctx.createLinearGradient(0,H*.48,0,H*.72);
 far.addColorStop(0,'#0000');far.addColorStop(1,'#000');ctx.fillStyle=far;ctx.fillRect(0,H*.48,W,H*.53);
 for(let n=0;n<18;n++){
  const z=(n+.5)/18,x=cx+(gx-cx)*z,y=roof+(floor-roof)*z;
  const tw=rw*(.075+.97*z**.88),d=max(2,tw*.28),grad=ctx.createLinearGradient(x-tw-d,0,x+tw+d,0);
  grad.addColorStop(0,'#0000');grad.addColorStop(d/(2*(tw+d)),'#000');grad.addColorStop(1-d/(2*(tw+d)),'#000');grad.addColorStop(1,'#0000');
  ctx.fillStyle=grad;ctx.fillRect(x-tw-d,y-(floor-roof)/36-2,(tw+d)*2,(floor-roof)/18+5);
 }
 ctx.globalCompositeOperation='source-over';visible=!!cdVisible;skyVersion++;
}
window.WPC22Visual={
 state,atlas:atlasSource,apply,
 get lightingPaid(){return wpLights.meteorAllowed;},
 revealLitStar(){const panel=document.querySelector('dialog[data-v3-menu=settings][open]');panel?.querySelector('.panel-heading button')?.click();},
 applyLightingRights(r){
   const changed=wpLights.starEnabled!==r?.starEnabled;
   wpLights={starAllowed:r?.starAllowed===true,starEnabled:r?.starEnabled===true,meteorAllowed:r?.meteorAllowed===true,meteorEnabled:r?.meteorEnabled===true&&r?.meteorAllowed===true};
   window.WPRightsReward?.set(wpLights.starEnabled);
   if(changed)purple?.contentWindow?.WhiteBloom?.refreshReward?.();
   this.setMeteor(wpLights.meteorEnabled);wpRefreshLightingControls();
 },
 toggleMusicPanel,autoPlayMusic,syncInnerOverlay,setParticles,
 setMeteor(on){
  const next=!!on&&wpLights.meteorAllowed;
  if(state.meteor!==next){state.meteor=next;skyReset();trackScene('toggle_meteor',{detail:state.meteor?'on':'off'});}
  purple?.contentWindow?.WPC22Purple?.apply(state);
  window.dispatchEvent(new CustomEvent('wp-c22-state-sync',{detail:{meteor:state.meteor,theme:state.theme}}));
  return state.meteor;
 },
 setTheme(theme){
  if(!['classic','galaxy','crystal','purple'].includes(theme))return state.theme;
  apply({change:'theme',theme});
  window.dispatchEvent(new CustomEvent('wp-c22-state-sync',{detail:{meteor:state.meteor,theme:state.theme}}));
  return state.theme;
 },
 santa:{
  get duration(){return 8200;},
  start(){if(window.WPC27Countdown?.active)return false;santaTheme=state.theme;return currentSanta()?.start(state.santa)??false;},
  stop(){santaPlayer?.stop();}
 },
 get countdownSpread(){return Number(window.wpCDBurst)||0;},
 get countdownSamples(){return countdownPhotos.length;},
 stageCenter(){
  if(purpleVisible){const c=purple?.contentWindow?.WPC22Purple?.celebrationCenter?.();if(c)return c;}
  const a=window.c22StageAnchor?.();return a?{x:a.x,y:a.top+(a.bottom-a.top)*.54}:null;
 },


 countdownAnchors(n){
  const w=scene?.host.clientWidth,h=scene?.host.clientHeight,center=this.stageCenter();
  if(!(w>0&&h>0)||!center)return[];
  const floor=[];
  for(const [i,row] of countdownRows.slice(0,n).entries()){
   const slot=Number.isInteger(row.placement?.slot)&&row.placement.slot>=0?row.placement.slot:i;
   let pos=null;
   if(purpleVisible)pos=purple?.contentWindow?.WPC22Purple?.countdownPhotoPose?.(slot);
   else pos=scene?.pose(row.id);
   if(!pos||!pos.slice(0,3).every(Number.isFinite)){floor.push(null);continue;}
   const logo=Math.min(w,h);
   floor.push({x:cap((pos[0]-center.x)/w,-.40,.40),y:cap((pos[1]-center.y)/h,-.42,.43),depth:cap(pos[2]/(logo*.113),.78,1.20)});
  }
  return floor;
 },
 setAlbumFrame(value){
  const mode=value==='paper'?'paper':'classic';
  saveFrame(mode);
  if(mode===state.photoFrame)return;
  state.photoFrame=mode;for(const c of cards)c.b.dataset.frame=mode;
  purple?.contentWindow?.WPC22Purple?.apply(state);
  window.dispatchEvent(new CustomEvent('wp-c22-state-sync',{detail:{album:state.album,photoFrame:state.photoFrame,meteor:state.meteor,theme:state.theme}}));
 },
 setAlbumMode(mode){
  if(!['orbit','ring'].includes(mode))return state.album;
  apply({change:'album',album:mode});
  return state.album;
 },
 setDisplayMode(mode){
  state.displayMode=mode==='float'?'float':'tree';
  purple?.contentWindow?.WPC22Purple?.setDisplayMode?.(state.displayMode);
 },
 clearPurpleFocus(){
  purple?.contentWindow?.WPC22Purple?.clearFocus?.();
 },
 notifyPresetHidden(){
  const lk=String(document.documentElement?.lang||'zh').slice(0,2).toLowerCase();
  const msg=({en:'Preset frames hidden. Re-enable anytime in Decorations.',ja:'プリセット額縁を非表示にしました。「クリスマスの飾りつけ」で再表示できます',ko:'기본 액자가 숨겨졌습니다. ‘크리스마스 꾸미기’에서 다시 켤 수 있습니다',fr:'Cadres prédéfinis masqués. Réactivez-les dans Décorations.'})[lk]||'预设相框已隐藏，可在「圣诞布置」中重新开启';
  const isCovered=()=>{try{if(parent&&parent!==window&&parent.document?.querySelector('dialog[open]'))return true;}catch{}return document.querySelector('.app')?.dataset.uiOpen==='true';};
  effectNotice(msg,isCovered()?15000:4500);
  if(isCovered()){
   let checks=0;const iv=setInterval(()=>{checks++;if(!isCovered()||checks>30){clearInterval(iv);effectNotice(msg,4500);}},350);
  }
 },
 get pause(){return window.WPC27Countdown?.active===true||busy||paused||detail.open||document.querySelector('.app')?.dataset.uiOpen==='true'},
 config(n){const c=counts(state.decor);return {...n,bells:c.ball,boxes:c.gift,particles:state.particles,treeForm:state.theme==='purple'?(n.treeForm==='purple'?'classic':n.treeForm):state.theme}},
 addons(){return addonCache??=cropAddons(state.decor)},
 isPurple(){return state.theme==='purple'&&purpleVisible},
 setBusy(v){busy=!!v;if(v){gestureCoach.onPause();if(detail.open)detail.close();purple?.contentWindow?.WPC22Purple?.clearFocus?.();}},
 photos,
 onGestureEvent(type){gestureCoach.onGestureEvent(type);},
 previewGestureCoach(step){return gestureCoach.preview(step);},
 gestureCoachState(){return gestureCoach.state();},
 bind(handle){
  scene=handle;scene.host.append(layer,purpleStatus);document.body.append(detail);refreshDecor();updateScene();
 },
 get motionPaused(){return this.pause;},
 hand(s,Z){
  if(Z-purpleFrame<36)return;purpleFrame=Z;
  const pausedNow=this.pause;
  const nextHand=pausedNow?{present:false,gesture:'idle',fresh:false}:s;
  purple?.contentWindow?.WPC22Purple?.hand(nextHand);
  const ps=purple?.contentWindow?.WP4Hand?.snapshot?.();
  gestureCoach.sync({hand:nextHand,opening:Boolean(ps?.open),gesturePhotoOpen:Boolean(ps?.gesturePhotoOpen),paused:pausedNow,albumPhotoCount});
 },
 frame(f){
  reportWebglFirstFrame();
  santaLegacyFocus=!!f.legacyPhotoFocus;
  gestureCoach.sync({hand:f.hand,opening:Boolean(f.opening),gesturePhotoOpen:Boolean(f.gesturePhotoOpen??f.legacyPhotoFocus),paused:this.pause,albumPhotoCount});
  const hide=arrangeAll(f.spread,f.legacyPhotoFocus,f.opening,f.now);
  meteor(f.time,f.project);
  frameState.hideOriginalAlbum=hide;frameState.decorVersion=revision;return frameState;
 },
 paintRecall,
 meteorStreaks,
 skyFrame(){return {canvas:sky,visible,version:skyVersion,time:skyTime,streaks:wpStreaks,streakVersion:wpStreakStamp,viewport:wpStreakViewport}},
 ...(wpMeteorProbe?{meteorDiagnostics(probe=false){return purpleVisible?purple?.contentWindow?.WhiteBloom?.meteorStats?.(probe):scene?.meteorProbe?.(probe);}}:{}),
 snap(){return {theme:state.theme,album:state.album,photoFrame:state.photoFrame,view:scene?.read(),nativeAlbumVisible:scene?.albumVisible?.(),photos:albumPhotoCount,presetFrames:visualFrames.filter(x=>x.default===true).length,cardState,visible:!layer.hidden,photoId:activePhoto,decor:counts(state.decor),sky:{phase:wpMeteorRain.mode,count:wpStreaks.length/8,period:27,...wpMeteorPaint},purple:purpleVisible?purple?.contentWindow?.WPC22Purple?.snap():null,purpleStage:purple?.contentWindow?.WPC22Purple?.paintState(),purpleStart,particles:state.particles,nativeParticleCount:scene?.particleCount(),santaChoice:state.santa,santa:santaPlayer?({...santaPlayer.snapshot(),active:santaPlayer.snapshot().running}):null,countdownSamples:countdownPhotos.length,fall:scene?.fall?.(),playing:!audio.paused,musicTrack:selectedMusic,musicTime:audio.currentTime}}
};
addEventListener('wp-c22-style',e=>apply(e.detail));
addEventListener('message',e=>{
 if(e.origin!==location.origin)return;
 const d=e.data;
 if(!d||typeof d!=='object')return;
 if(d.type==='wp-lb-meteor'&&e.source===purple?.contentWindow){wpLightingIntent('meteor',d.enabled===true);return;}
 if(d.type==='c26:inner-overlay'){
  purplePeekOpen=Boolean(d.open);
  syncInnerOverlay();
  return;
 }
 if(d.type==='wp-c22-style'){
  if(d.change==='meteor')window.WPC22Visual.setMeteor(d.meteor);
  else if(d.change==='theme')window.WPC22Visual.setTheme(d.theme);
  else apply(d);
 }
});
mountC22VisualSlots({
 settingsDocument:document,
 albumDocument:document,
 dispatchWindow:window,
 initial:{theme:state.theme,album:state.album,meteor:state.meteor}
});

new MutationObserver(wpRefreshLightingControls).observe(document.body,{childList:true,subtree:true});
wpRefreshLightingControls();wpLightingIntent('ready',false);
