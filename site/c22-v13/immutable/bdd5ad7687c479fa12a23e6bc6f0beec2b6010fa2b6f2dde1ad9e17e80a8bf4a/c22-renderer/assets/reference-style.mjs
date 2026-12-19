// WrapPlay原创 | 放映室 01 粉金星盘、03 绿金星河。
// 来自自绘 pure/effects.mjs 视觉研究；参考 IMG_0464 / IMG_0469，
// 绿金灵感致谢 zwxll/galaxy-christmas-tree。未引入仓库代码、素材或音乐。
// Shared with the host: geometry upload, tree motion, audio, scatter, heart, and camera.
const turn=2*Math.PI;
const rose=['#ffdaed','#ff9dcf','#fff7fe','#ffddcc','#ff99b8','#ffdbef'];
const gold=['#ffab37','#ffcb56','#ffe4ac','#ffffbd','#fffada','#ffce79'];
const pine=['#37cf82','#3adf88','#f86532','#7ade70','#a1ee51','#ffd95a'];
const sand=['#ffc983','#d09f67','#ffd5ae','#fff3cb','#d7a684','#f0bfbf'];
export function reference(id,Color,rng,target){
 const pink=id==='rose-disc';
 const colors=list=>list.map(c=>new Color(c));
 const ribbon=colors(pink?rose:gold),fill=colors(pink?rose:['#11ac6e','#008b4a','#0bcd5e','#26bd61','#20ec88','#7cce44']),floor=colors(pink?sand:pine);
 function points(count){
   const r=rng(12252026),drift=rng(28749);
   return Array.from({length:count},(_,i)=>{
     if(pink){
       // Preserve the v1.0 silhouette and 4.56 turns. Use its actual geometric depth,
       // threading a pale tight filament through a wider, dusty gold-edged veil.
       const q=Math.sqrt((i+.5)/count), strand=i%11, core=strand<3, veil=strand<8;
       const scatter=r()+r()+r()-1.5, depth=(r()+r()+r()-1.5);
       const t=(core||veil)?q:Math.pow(r(),.81);
       const axis=t*turn*4.56-1.71;
       // Pink reference 01: an almost continuous white thread sits on two pink edge strands.
       const lane=core?(strand-1)*.029:(strand-5)*(.059+.036*t);
       const angle=core?axis+lane+scatter*.035:veil?axis+lane+scatter*.243:r()*turn;
       const radius=t*5.20*(core?1+depth*.035:veil?.94+depth*.102:.93*Math.sqrt(r()));
       const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
       const y=7.53-t*12.53-depth*(core?.18:veil?.82:.55)+(core?(strand-1)*.067*Math.sqrt(t):0);
       const light=r()**3,seed=r();
       const brightness=core?(strand===1?1.36:1.02)+light*.74:veil?.62+light*.75:.38+light*.53;
       const tint=(core?ribbon[strand===1?2:strand===0?0:1]:veil?ribbon[i%6]:floor[i%6]).clone();
       tint.multiplyScalar(brightness*Math.min(1,.52+t*2.2));
       const goal=target(drift);
       return {position:[x,y,z],drift:[goal.x-x,goal.y-y,goal.z-z],color:tint.toArray(),seed,
         size:(core?2.8:veil?1.55:1.03)+light*(core?4.12:veil?3.8:2.9)+(i%37===0?3.7:0),kind:i%27===0?.95:.04};
     }
     // Study 03: solid green silhouette, bright gold articulated ribbon, and an airy fill.
     const strand=i%15, filament=strand<4, veil=strand<9;
     const q=(filament||veil)?Math.sqrt((i+.5)/count):Math.pow(r(),.87);
     const n=r()+r()+r()-1.5,j=r()+r()+r()-1.5;
     const pitch=(i%3-1)*(.035+.035*q);
     const a=filament||veil?q*turn*4.6-1.05+pitch+n*(filament?.061:.234):r()*turn;
     const rad=5.47*q*(filament?1+j*.039:veil?.925+j*.10:(.28+.65*Math.sqrt(r())));
     const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
     const y=7.53-12.53*q+n*(filament?.13:veil?.53:.47);
     const sparkle=r(),light=r()**3,seed=r(),t=target(drift);
     const tint=(filament?ribbon[sparkle>.77?5:3]:veil?(strand===8?fill[i%6]:ribbon[i%6]):fill[i%6]).clone();
     const energy=filament?1.01+.76*light:veil?.61+.58*light:.61+.62*light;
     tint.multiplyScalar(energy*Math.min(1,.42+q*2.65));
     return {position:[x,y,z],drift:[t.x-x,t.y-y,t.z-z],color:tint.toArray(),seed,
       size:(filament?2.95:veil?1.95:1.82)+light*(filament?4.41:veil?3.95:3.16)+(sparkle>.974?4.6:0),kind:sparkle>.981?.95:.04};
   });
 }
 function sky({Group,PlaneGeometry,ShaderMaterial,Mesh,Points,BufferGeometry,BufferAttribute,AdditiveBlending},{lite}){
  const object=new Group(),rnd=rng(pink?7792:7794),clock={value:0},golden=pink?colors(gold):null;
  const bg=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`varying vec2 p;
     void main(){
       vec2 d=p-vec2(.55,.46);
       gl_FragColor=vec4(vec3(.0006,.0003,.0014)+${pink?'vec3(.0021,.00065,.00163)':'vec3(.00170,.0011,.00054)'}*exp(-10.*dot(d,d)),1.);
       #include <colorspace_fragment>
     }`}));
  bg.frustumCulled=false;bg.renderOrder=-2200;object.add(bg);
  // One draw for the distant stars, flecks in the disc and central glint.
  const stars=lite?1550:3100,n=stars+(lite?8400:18700);
  const pos=new Float32Array(n*3),attr=new Float32Array(n*4),inks=new Float32Array(n*3);
  for(let i=0;i<n;i++){
   const star=i<stars,flake=!pink&&star&&i%193===0,glint=i===stars,size=rnd()**3;
   const q=rnd(),arm=i%13<9,d=.08+(pink?.62:.74)*(arm?q:rnd()),a=arm?turn*(i%5)/5+5.5*q+(rnd()+rnd()-1)*(.12+q*.82):rnd()*turn;
   const color=star?ribbon[i%6]:(pink?golden:(i%5<3?ribbon:floor))[i%6];
   const radius=d*(1+(rnd()+rnd()-1)*.20);
   pos.set(star?[rnd()*2-1,rnd()*2-1,0]:[radius,a,(rnd()+rnd()-1)*(.016+.049*d)],i*3);
   attr.set([glint?2:flake?-1:star?0:1,rnd(),glint?(pink?110:118):flake?13+rnd()*12:(star?1.55:1.2)+size*(star?3.65:2.93)+(i%35===0?6:0),
    glint?1:flake?.84:star?.21+rnd()*.64:(pink?.78:.91)*(.14+.8*rnd())*Math.min(1,(.91-d)*5)],i*4);
   inks.set(glint?(pink?[1,.74,.29]:[1,.67,.16]):star?[.98,.93,pink?.90:.83]:color.toArray(),i*3);
  }
  const geometry=new BufferGeometry();
  for(const [key,data,stride] of [['position',pos,3],['tone',inks,3],['params',attr,4]])geometry.setAttribute(key,new BufferAttribute(data,stride));
  const material=new ShaderMaterial({depthWrite:false,depthTest:false,transparent:true,toneMapped:false,blending:AdditiveBlending,
    uniforms:{t:clock},vertexShader:`
    uniform float t;attribute vec3 tone;attribute vec4 params;varying vec4 tint;varying float kind;
    void main(){
      kind=params.x;float seed=params.y;float angle=position.y+t*(.028+.012*seed);
      float radius=position.x;
      if(kind<.5){
        gl_Position=vec4(position.xy,1.,1.);
        if(kind<-.5)gl_Position.y=mod(gl_Position.y+1.-t*.029,2.)-1.;
      }else{
        vec4 base=projectionMatrix*modelViewMatrix*vec4(0.,-5.77,0.,1.);
        vec2 disk=vec2(radius*cos(angle),radius*sin(angle)*${pink?'.46':'.40'}+position.z${pink?'+.035*sin(angle*3.+radius*12.)':''});
        if(kind<1.5)base.xy+=disk*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*20.;
        // Parallax under the same camera: distant dust is finer, front specks broader.
        if(kind<1.5)base.xy+=vec2(position.z*.18,position.z*.22);
        gl_Position=base;
      }
      float depthSec=kind>.5&&kind<1.5?mix(.66,1.27,smoothstep(-.62,.66,sin(angle))):1.;
      gl_PointSize=params.z*depthSec;
      float twinkle=.75+.25*sin(t*(.84+seed*1.72)+seed*68.);
      float fade=1.;
      if(kind>.5&&kind<1.5)fade=1.-.56*smoothstep(-.15,.39,sin(angle))*(1.-smoothstep(.18,.40,abs(radius*cos(angle))));
      tint=vec4(tone,params.w*twinkle*fade);
    }`,fragmentShader:`
    varying vec4 tint;varying float kind;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;float rr=dot(p,p);
      float l=kind>1.5?${pink?'exp(-rr*16.)*.53+exp(-rr*105.)*1.24+.8*exp(-4.*p.x*p.x-530.*p.y*p.y)':'exp(-rr*20.)+.7*exp(-5.*p.x*p.x-470.*p.y*p.y)'}:exp(-rr*7.)*.69+exp(-rr*34.)*.86;
      if(kind<-.5){
        float a=mod(atan(p.y,p.x)+.523599,1.047198)-.523599;
        vec2 uv=vec2(cos(a),abs(sin(a)))*sqrt(rr);
        float twig=abs(uv.x-uv.y-.44)+max(0.,uv.y-.21);
        l=(1.-smoothstep(.012,.082,min(twig,uv.y)))*(1.-smoothstep(.77,.97,uv.x));
      }
      if(l<.006)discard;
      gl_FragColor=vec4(tint.rgb,tint.a*l);
      #include <colorspace_fragment>
    }`});
  const field=new Points(geometry,material);field.frustumCulled=false;field.renderOrder=-2150;object.add(field);
  return {object,update(dt,time){clock.value=time},dispose(){for(const m of [bg,field]){m.geometry.dispose();m.material.dispose()}}};
 }
 return {points,sky};
}

