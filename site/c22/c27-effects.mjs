// Approved trial-room v9: same three anchors, radius and fine open lines.
const TAU=2*Math.PI, palette=['#ffdb91','#ef9cee','#6bdff1','#b6aeef','#ffbfac'];
const seed=i=>{const q=Math.sin(i*91.317+7)*24921.682;return q-Math.floor(q)}
const FIRE_VISUAL_MS=2402;
function classicFireGap(r=Math.random){return 2000+r()*2000}
function fireAnchor(j){return [.22+j*.28,.26+seed(j+932)*.14]}
function shuffle(a,r){for(let i=a.length-1;i>0;i--){const k=Math.floor(r()*(i+1));[a[i],a[k]]=[a[k],a[i]]}return a}
function buildClassicVolley(last='',r=Math.random){
 const styles=shuffle([0,1,2],r), colors=shuffle([...palette],r);
 if(styles.join('')===last)styles.push(styles.shift());
 return {key:styles.join(''),bursts:styles.map((style,j)=>({style,color:colors[j],
  wait:j===0?0:r()*102,rotation:(r()-.5)*Math.PI/8,
  rays:Array.from({length:34},()=>[(r()-.5)*.052,r()<.15,.96+r()*.08])}))};
}
function drawClassicVolley(g,w,h,treeH,ms,shot){
 const bearing=(x,y,a,r,from,to,col,width)=>{
  const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
  g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.moveTo(x+dx*from,y+dy*from);g.lineTo(x+dx*to,y+dy*to);g.stroke();
 };
 const opacity=g.globalAlpha;
 for(let j=0;j<3;j++){
  const b=shot.bursts[j],age=(ms-b.wait)*.001;
  if(age<0||age>=2.3)continue;
  const [px,py]=fireAnchor(j),x=px*w,y=py*h,alpha=opacity*Math.max(0,1-age/2.3);
  g.globalAlpha=alpha;
  for(let i=0;i<34;i++){
   const [scatter,fork,length]=b.rays[i],a=i/34*TAU+b.rotation+scatter,r=treeH*(.075+seed(i+j*60)*.16)*age;
   if(b.style===1&&i%3===0){
    bearing(x,y,a,r,.83,.899,b.color,1.6);
    g.globalAlpha=alpha*.83;bearing(x,y,a,r,.939,1,b.color,1.35);g.globalAlpha=alpha;
   }else bearing(x,y,a,r,1-.17*length,1,b.color,1.6);
   if(b.style===2&&fork){g.globalAlpha=alpha*.57;bearing(x,y,a+(i%2?.057:-.057),r,.853,.976,b.color,1);g.globalAlpha=alpha}
  }
 }
 g.globalAlpha=opacity;
}

/* WrapPlay C22 • on-demand, transparent stage effects. No storage, network or camera access. */
(function(scope){
  'use strict';
  scope.createC22Effects = function(canvas){
    const ctx=canvas.getContext('2d',{alpha:true});
    const motion=scope.matchMedia?.('(prefers-reduced-motion: reduce)');
    let zone=null,drawnStill=false,id=0,dead=false,started=0,kind='',W=0,H=0,dpr=0;
    const durations={climb:4000,gifts:7000,fireworks:FIRE_VISUAL_MS};
    let volley=null,lastVolley="",routed=false;
    const min=Math.min,max=Math.max,clamp=(v,a=0,b=1)=>min(b,max(a,v));
    function fit(){
      const rect=canvas.getBoundingClientRect();
      const w=Math.round(rect.width||scope.innerWidth),h=Math.round(rect.height||scope.innerHeight);
      const ratio=clamp(scope.devicePixelRatio||1,1,min(2,max(1,Math.sqrt(1800000/(w*h)))));
      if(W!==w||H!==h||ratio!==dpr){
        W=w;H=h;dpr=ratio;zone=null;
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      }
    }
    function stage(){
      const g=scope.c22StageAnchor?.();
      if(g&&[g.x,g.top,g.bottom,g.width].every(Number.isFinite)&&g.width>0&&g.bottom>g.top)return g;
      return {x:W*.5,top:H*.18,bottom:H*.83,width:2*min(W*.26,H*.65*.51)};
    }
    function clear(){
      if(!ctx)return;
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();
    }
    function stop(){
      if(id)scope.cancelAnimationFrame(id);
      id=0;kind='';drawnStill=false;volley=null;routed=false;
      if(scope.wpC22Fireworks===paintPurpleSky)scope.wpC22Fireworks=null;
      clear();
    }
    function visible(){if(document.hidden)stop()}
    // The Purple iframe sits above this transparent native canvas. Reuse its
    // actual sky layer and current volley, not a second animation or timer.
    function paintPurpleSky(g,w,h,treeH){
      if(dead||kind!=='fireworks'||!volley||document.hidden||scope.WPC27Countdown?.active)return false;
      const elapsed=max(0,scope.performance.now()-started),still=!!motion?.matches;
      if(elapsed>=(still?750:FIRE_VISUAL_MS))return false;
      const t=still?FIRE_VISUAL_MS*.36:elapsed;
      g.save();
      try {
        g.globalAlpha*=still ? .78:clamp((FIRE_VISUAL_MS-t)/520);
        drawClassicVolley(g,w,h,treeH,t,volley);
      }finally{g.restore()}
      return true;
    }
    function frame(now){
      id=0;
      if(dead||!kind||document.hidden||!canvas.isConnected){stop();return}
      const elapsed=max(0,now-started),duration=durations[kind],still=!!motion?.matches;
      if(elapsed>=(still?750:duration)){stop();return}
      if(kind==='fireworks'&&scope.WPC22Visual?.isPurple()){
        if(!routed){clear();routed=true;drawnStill=false}
        id=scope.requestAnimationFrame(frame);return;
      }
      routed=false;
      if(still&&drawnStill){id=scope.requestAnimationFrame(frame);return}
      drawnStill=still;
      fit();clear();ctx.save();
      try {
        const t=still?duration*.36:elapsed;
        ctx.globalAlpha=still ? .78:clamp((duration-t)/520);
        drawFrame(kind,t,stage());
      }finally{ctx.restore()}
      id=scope.requestAnimationFrame(frame);
    }
    function play(name){
      if(dead||!ctx||!Object.prototype.hasOwnProperty.call(durations,name)||document.hidden)return false;
      stop();fit();zone=null;kind=name;if(name==='fireworks'){volley=buildClassicVolley(lastVolley);lastVolley=volley.key;scope.wpC22Fireworks=paintPurpleSky;}started=scope.performance.now();id=scope.requestAnimationFrame(frame);return true;
    }
    function destroy(){if(dead)return;dead=true;stop();document.removeEventListener('visibilitychange',visible)}
    document.addEventListener('visibilitychange',visible);
        // Only the selected effects from our local effects-lab. No sample stage,
    // sample imagery, controls, network activity or continuous preview loop.
    const g=ctx;
    function dot(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}
    function line(x,y,u,v,col,th=1){g.strokeStyle=col;g.lineWidth=th;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
    function star(x,y,size,alpha){
      g.save();g.globalAlpha*=alpha;g.fillStyle='#ffedb6';g.shadowColor='#ffcc62';g.shadowBlur=size*1.7;
      g.beginPath();for(let i=0;i<10;i++){let a=i/5*Math.PI-Math.PI/2,r=size*(i%2?.40:1);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}
      g.closePath();g.fill();g.restore();
    }
    function rand(i){const n=Math.sin(i*91.317+7)*24921.682;return n-Math.floor(n)}
    function bounds(){
      let right=0,bottom=0;
      const rect=canvas.getBoundingClientRect();
      for(const node of document.querySelectorAll('.hero-copy h1,.hero-wish,.countdown,.hero-actions button')){
        const r=document.createRange();r.selectNodeContents(node);
        const b=node.matches('h1,p')?r.getBoundingClientRect():node.getBoundingClientRect();
        if(b.width>0&&b.height>0){right=max(right,b.right-rect.left);bottom=max(bottom,b.bottom-rect.top)}
      }
      const dock=document.querySelector('.dock')?.getBoundingClientRect();
      return {right,bottom,end:dock&&dock.left>rect.left+W*.65?dock.left-rect.left:W};
    }
    function gifts(ms,anchor){
      // The owner retained the exact original sky, sled and gift primitives from the preview.
      const w=W,h=H,t=ms/1000;
      for(let i=0;i<86;i++)dot((rand(i+22)*w+t*(i%3+4))%w,(rand(i+99)*h+t*(22+i%24))%h,1.1+rand(i+40)*1.05,'#fcf5e4b8');
      let phase=(t%7)/7,x=(w+150)*phase-65,y=h*.27-Math.sin(phase*Math.PI)*h*.09;
      // Keep the original artwork and duration. The HUD is never covered.
      zone??=bounds();
      if(zone.bottom){
        const {right,bottom,end}=zone;
        if(w>=760&&h<550&&end-right>245){
          // Short head unit: fly between the greeting and its tools, below
          // the star and above the album. Fade into/out of the safe span.
          x=right+43+(end-right-100)*phase;
          y=max(y,anchor.top+55)+9*Math.sin(phase*2*Math.PI);
        }else{
          // A gently rising arc stays clear of the caption and countdown.
          const u=clamp((x-right-40)/max(95,w*.13));
          const floor=bottom+39+7*Math.sin(phase*2*Math.PI);
          y+=max(0,floor-y)*(1-u*u*(3-2*u));
        }
      }
      g.save();g.translate(x,y);
      if(w>=760&&h<550&&zone.bottom&&zone.end-zone.right>245)
        g.globalAlpha*=clamp(min(phase,1-phase)*14);
      line(-26,13,34,13,'#ffce83',3);g.fillStyle='#c14254';g.fillRect(-21,-1,40,12);
      dot(2,-9,10,'#dd4c60');dot(6,-16,7,'#ffd5ba');dot(10,-19,5,'#fff8e5');
      star(31,2,6,.94);g.restore();
      for(let i=0;i<14;i++){
        let p=(t*.28+i*.078)%1,px=rand(i+503)*w+Math.sin(p*3+i)*11,py=h*(.27+p*.66),s=7+i%5;
        g.fillStyle=['#e56379','#79cfac','#f3af68','#bd92ed'][i%4];g.fillRect(px,py,s,s);
        line(px+s/2,py,px+s/2,py+s,'#fff0b7',1.5);line(px,py+s/2,px+s,py+s/2,'#fff0b7',1.5);
      }
    }

    function drawFrame(name,ms,anchor){
      if(name==='gifts'){gifts(ms,anchor);return}
      const w=W,h=H,t=ms/1000,cx=anchor.x,top=anchor.top,b=anchor.bottom,treeH=b-top,R=anchor.width/2;
      if(name==='climb'){
        const p=Math.min(1,t/2.5);g.save();g.shadowColor='#ffd56d';g.shadowBlur=16;
        for(let i=14;i>=0;i--){
          const q=Math.max(0,p-i*.012);
          dot(cx+Math.cos(q*28)*R*(1-q),b-treeH*q,i===0?4:2,'rgba(255,216,118,'+(1-i/16)+')');
        }
        g.restore();star(cx,top-5,Math.max(8,treeH*.038),t<2.5 ? .42 : .94);
        return;
      }
      if(name==='fireworks'){
        // When composited above the opaque 3D view, preserve the tree silhouette.
        // A real background pass can set data-c22-behind="1" to skip the mask.
        g.save();
        if(canvas.dataset?.c22Behind!=='1'){
          g.beginPath();g.rect(0,0,w,h);
          g.moveTo(cx,top-12);g.lineTo(cx+R,b);g.lineTo(cx-R,b);g.closePath();g.clip('evenodd');
        }
        if(volley)drawClassicVolley(g,w,h,treeH,ms,volley);
        g.restore();
      }
    }
    return {play,stop,destroy};
  };
})(window);
