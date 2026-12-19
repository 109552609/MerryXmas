(()=>{'use strict';
const cv=document.createElement('canvas');cv.width=cv.height=224;
const ctx=cv.getContext('2d'),PI=Math.PI;
const flow=matchMedia('(prefers-reduced-motion: reduce)'),view={canvas:cv,revision:0};
const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
let begin=0,mode='off',last=-1,look='',finish=false;
const paints={classic:['255,155,59','255,237,165','145,243,223'],galaxy:['255,129,104','255,224,173','255,159,220'],crystal:['255,181,105','255,239,198','98,215,255'],purple:['206,172,255','246,248,255','176,153,255']};
const color=(v,a)=>'rgba('+v+','+a+')';
function ball(x,y,r,c,a){
 let f=ctx.createRadialGradient(x,y,0,x,y,r);
 for(const [s,k] of [[0,1],[.20,.73],[.46,.31],[.76,.06],[1,0]])f.addColorStop(s,color(c,a*k));
 ctx.fillStyle=f;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function spike(x,y,r,tilt,c,a,width){
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
 const line=ctx.createLinearGradient(-r,0,r,0);
 for(const [s,k] of [[0,0],[.26,.5],[.5,1],[.74,.5],[1,0]])line.addColorStop(s,color(c,k*a));
 ctx.fillStyle=line;ctx.beginPath();ctx.moveTo(-r,0);ctx.quadraticCurveTo(0,-width*.33,0,-width);ctx.quadraticCurveTo(0,-width*.33,r,0);ctx.quadraticCurveTo(0,width*.33,0,width);ctx.quadraticCurveTo(0,width*.33,-r,0);ctx.fill();ctx.restore();
}
function glint(x,y,size,c,opacity,core='255,250,240'){
 ball(x,y,size*1.3,c,.54*opacity);
 spike(x,y,size,0,core,opacity,size*.15);
 spike(x,y,size*1.4,PI/2,core,opacity,size*.15);
}
function paint(tree,t){
 const [h,l,c]=paints[tree]||paints.classic;
 const core=tree==='purple'?'255,255,255':'255,250,240';
 ctx.resetTransform();ctx.clearRect(0,0,224,224);ctx.translate(112,112);ctx.globalCompositeOperation='lighter';
 if(mode==='A'){
  const pulse=(a,d)=>Math.pow(Math.sin(PI*Math.max(0,Math.min(1,(t-a)/d))),2);
  const q=pulse(.7,1.17)+.70*pulse(1.87,1.32);
  const f=ease(t/.8),p=.55*f+.44*q;
  ball(0,0,89+19*q,h,.81*p);ball(0,0,45+20*q,l,.36*p);
  for(let j=0;j<10;j++)spike(0,0,(j%2?54:74)+24*q,PI*j/10+.16,l,p*(j%2?.25:.48),j%2?1.4:3.7);
  for(let j=0;j<14;j++){
   const a=2*PI*j/14+.18,r=(j%3===0?72:49)+14*q;
   const amp=p*(j%2===0?.99:.7);
   glint(Math.cos(a)*r,Math.sin(a)*r,2.4+3.8*amp,l,amp,core);
  }
 }
 // Let the original facets remain distinct even at peak bloom.
 ctx.globalCompositeOperation='destination-out';
 const cushion=ctx.createRadialGradient(0,0,9,0,0,42);
 cushion.addColorStop(0,'rgba(0,0,0,.72)');cushion.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=cushion;ctx.fillRect(-44,-44,88,88);
 view.revision++;
}
function render(theme){
 if(finish&&theme===look)return view;
 const end=3.2;
 const t=flow.matches?end:Math.min(end,(performance.now()-begin)*.001);
 const tick=Math.floor(t*30);
 if(theme!==look||last!==tick||t===end){
  last=tick;look=theme;finish=t===end;paint(theme,t);
 }
 return view;
}
window.WPRightsReward={set(on){const next=on?'A':'off';if(mode===next)return;
 mode=next;begin=performance.now();last=-1;finish=false;},render,
 get mode(){return mode;},ratio:.5};
flow.addEventListener?.('change',()=>{last=-1;finish=false});

})();
