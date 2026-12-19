// WrapPlay C: original continuous 27 s curve, crest cap, travel, palette and warm/cool comet design.
// Rendering stays separate from the timer. No production API or theme-specific player.
const PERIOD=27, LARGE=8.5, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const keys=[[0,5],[1.9,5],[3.15,9],[4.2,8],[5.85,5],[7.5,5],[8.5,9],[10.6,14],[13.1,17],[17.8,17],[20.5,13.7],[23.5,8],[25.8,5],[27,5]];
export function meteorRate(t){
 const a=((t%PERIOD)+PERIOD)%PERIOD;
 for(let i=1;i<keys.length;i++){const [hi,rate]=keys[i];if(a>hi)continue;const [lo,floor]=keys[i-1],u=(a-lo)/(hi-lo);return floor+(rate-floor)*u*u*(3-2*u);}
 return 5;
}
export function createMeteorC(random=Math.random){
 let epoch=null,cursor=0,cycle=-1,lane=0,jump=false,nextBig=[],stars=[],mode='off',t=0,stamp=-Infinity;
 const R=(a,b)=>a+random()*(b-a), streaks=[];
 function set(next){mode=next;epoch=null;cycle=-1;lane=0;jump=next==='large';nextBig=[];stars=[];streaks.length=0;t=0;stamp=-Infinity;}
 function spawn(t,accent,crest){
  const angle=R(31,36)*Math.PI/180;
  const n=lane++%4,carried=!accent&&(!crest||n%2===0),x=n<2?R(.09,.25):R(.65,.79);
  stars.push({t,angle,accent,x:carried?x:R(-.08,.95),y:accent?R(.286,.343):carried?R(.09,.245):R(-.065,.40),
   dur:accent?R(2.76,3.10):carried?R(.86,.98):R(.66,.98),travel:carried?R(.18,.29):R(.27,.45),
   length:accent?R(.305,.397):R(.086,.173),width:accent?R(2.25,2.55):R(.92,1.24),glow:accent?1:R(.62,.88)});
 }
 function frame(time,W,H,axis){
  if(mode==='off'||W<1||H<1)return streaks;
  if(epoch===null){epoch=time-(jump?10.6:0);t=time;cursor=t-.55;}
  if(time-stamp<.026)return streaks;
  stamp=time;t=time;
  const next=Math.floor((t-epoch)/PERIOD);
  if(cycle!==next){
   cycle=next;const at=epoch+cycle*PERIOD+LARGE;
   if(mode==='small')nextBig=[];
   else if(jump&&!cycle)nextBig=[t+.14,t+4.95,t+8.05];
   else{const n=1+Math.floor(R(0,3)),cadence=10.35/n;nextBig=Array.from({length:n},(_,i)=>at+10.35-(n-i-1)*cadence-R(.04,.85));}
   jump=false;
  }
  cursor=Math.max(cursor,t-.75);
  for(let i=0;cursor<=t&&i<13;i++){const rate=meteorRate(cursor-epoch);spawn(cursor,false,rate>=10);cursor+=1/rate;}
  while(nextBig[0]<=t){const m=nextBig.shift();if(t-m<.75)spawn(m,true,true);}
  stars=stars.filter(s=>t-s.t<s.dur);
  const span=Math.min(W,H*1.18),reach=Math.min(W*1.24,H*1.4);
  streaks.length=0;
  for(const s of stars){
   const u=(t-s.t)/s.dur;if(u<0)continue;
   const vx=Math.cos(s.angle),vy=Math.sin(s.angle);
   const x=s.accent?axis+reach*(u-.408):s.x*W+vx*s.travel*u*span;
   const y=s.accent?s.y*H+(x-axis)*vy/vx:s.y*H+vy*s.travel*u*span;
   const len=(s.accent?Math.min(W,H*1.44):span)*s.length*(s.accent?.06+.94*Math.min(1,u*3.45):.46+.54*Math.min(1,u*5));
   if(x< -24||x-len>W+24||y< -24||y-len>H*.72+24)continue;
   const alpha=Math.min(1,u*8,(1-u)*7)*s.glow;
   if(alpha<.024)continue;
   const width=s.accent?s.width*clamp(Math.min(H,W*1.15)/680,.81,1.40):s.width;
   streaks.push(x,y,vx,vy,len,width,alpha,s.accent?1:0);
  }
  return streaks;
 }
 return {set,frame,get mode(){return mode;},get age(){return epoch===null?0:t-epoch;},get version(){return stamp;}};
}

// First C WebGL shader, with only the tree-silhouette factor replaced by optical depth
// of the real foreground particles. Tail/core/flare all share the same transmittance.
export const meteorVertex=`
 attribute vec2 streakLocal;attribute vec4 streakSpec;
 uniform vec3 viewSize;varying vec2 lp;varying vec2 xy;varying vec4 style;
 void main(){lp=streakLocal;xy=position.xy;style=streakSpec;
 gl_Position=vec4(position.x*2./viewSize.x-1.,1.-position.y*2./viewSize.y,.99998,1.);}
`;
export const meteorFragment=`
 uniform vec3 viewSize;uniform sampler2D coverage;uniform float behind;
 varying vec2 lp;varying vec2 xy;varying vec4 style;
 void main(){
  float accent=style.w,trail=style.x,progress=clamp(1.+lp.x/trail,0.,1.);
  vec2 mv=vec2(xy.x/viewSize.x,1.-xy.y/viewSize.y);
  float ink=texture2D(coverage,mv).r;
  float occlusion=1.-behind*smoothstep(.025,.78,ink);
  float far=clamp((viewSize.y*.72-xy.y)/(viewSize.y*.24),0.,1.);
  if(far<.001||occlusion<.001)discard;
  float aw=max(.38,fwidth(lp.y)*.55);
  float radius=style.y*.33*pow(progress,.65);
  float filament=1.-smoothstep(max(0.,radius-aw),radius+aw,abs(lp.y));
  float a=filament*(1.-smoothstep(-1.,.5,lp.x))*smoothstep(0.,.88,progress);
  vec3 color=vec3(.95,.89,.81);
  if(accent>.5){
   vec2 q=lp/style.y;
   float fade=1.-smoothstep(-.8,.05,q.x);
   float wake=(1.-progress);
   float plasma=1.-smoothstep(.11,.88+1.82*wake,abs(q.y));
   float ion=1.-smoothstep(0.,.35+aw/style.y,abs(q.y));
   float dust=1.-smoothstep(.05,.87+1.5*wake,abs(q.y-4.2*wake));
   a=fade*progress*progress*(.61*plasma+.33*ion+.41*dust);
   color=mix(vec3(.085,.52,1.),vec3(.36,.91,1.),progress*ion);
   color=mix(color,vec3(1.,.50,.13),max(0.,dust-plasma));
   float core=1.-smoothstep(.30,1.27,length(q*vec2(.63,1.)));
   float sun=1.-smoothstep(.55,2.8,length(q));
   float halo=1.-smoothstep(.9,6.8,length(q));
   float glint=(1.-smoothstep(.03,.22,abs(q.x)))*(1.-smoothstep(.1,3.2,abs(q.y)));
   float flare=max(core,max(glint*.55,.50*sun+.14*halo));
   color=mix(color,mix(vec3(1.,.56,.16),vec3(1.,1.,.88),core),max(smoothstep(.0,.38,flare),step(.0001,flare)*(1.-fade)));
   a=clamp(a+flare,0.,1.);
  }
  a*=style.z*occlusion*far;
  if(a<.003)discard;
  gl_FragColor=vec4(color,a);
  #include <colorspace_fragment>
 }
`;
