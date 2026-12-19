// Optional visuals. No image files, new loaders, timers, camera or account I/O.
// C22 photo arrangements: x right, y up, x physical scale = aspect * y scale.
const TAU = 2*Math.PI;
function trace(fn,steps) {
  return Array.from({length:steps+1}, (_,i)=>fn(i/steps));
}
function sample(line,n,aspect,tilt) {
  const cumulative=[0];
  for(let i=1;i<line.length;i++) {
    const a=line[i-1],b=line[i];
    cumulative.push(cumulative[i-1]+Math.hypot((b[0]-a[0])*aspect,b[1]-a[1]));
  }
  let j=1;
  return Array.from({length:n}, (_,i)=>{
    const q=cumulative.at(-1)*(i+.5)/n;
    while(q>cumulative[j]) j++;
    const a=line[j-1],b=line[j],s=(q-cumulative[j-1])/(cumulative[j]-cumulative[j-1]);
    return [a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1]),tilt(i)];
  });
}
const swing=i=>.112*Math.sin(i*2.399963+.48);
const spiral=()=>trace(t=>{
  const a=t*TAU*2.15+.35;
  return [(.90-.755*t)*Math.sin(a),-.80+1.60*t-.083*Math.cos(a)];
},112);
const star=()=>Array.from({length:11},(_,i)=>{
  const a=i===10?0:i*TAU/10,r=i%2===0?.92:.92*109/215;
  return [r*Math.sin(a),r*Math.cos(a)];
});
const nebula=k=>trace(u=>{
  const a=k*Math.PI+4.4*u,r=.045+.89*u;
  return [r*Math.cos(a),r*Math.sin(a)];
},72);
// Single-stroke alphabet, exception for crossbars and branches. Outer margins and
// letter gaps are deliberate; center stays unobscured even with 20 photo cards.
const glyphs=[
  [[[0,0],[0,1],[.50,.43],[1,1],[1,0]]],
  [[[1,1],[0,1],[0,0],[1,0]],[[0,.51],[.77,.51]]],
  [[[0,0],[0,1],[.73,1],[1,.83],[1,.68],[.73,.50],[0,.50]],[[.48,.50],[1,0]]],
  [[[0,0],[0,1],[.73,1],[1,.83],[1,.68],[.73,.50],[0,.50]],[[.48,.50],[1,0]]],
  [[[0,1],[.50,.51],[1,1]],[[.50,.51],[.50,0]]]
];
function merry(n) {
  const lines = glyphs.flatMap((glyph,i)=>glyph.map(stroke=>stroke.map(([x,y])=>[-.94+i*.39+x*.32,(y-.5)*.65])));
  const points=Array.from({length:n},(_,i)=>{
    const above=i%2===0,total=above?Math.ceil(n/2):Math.floor(n/2);
    const fraction=(Math.floor(i/2)+.5)/total;
    const x=(fraction-.5)*1.86;
    const y=(above?1:-1)*(.68+.045*Math.cos(Math.PI*x));
    return [x,y,swing(i)];
  });
  return {points,lines,aspect:2.75};
}
export function arrangement(kind,count) {
  if(!Number.isSafeInteger(count)||count<0) throw new RangeError('Invalid photo count');
  switch(kind) {
    case 'spiral': {const aspect=.96,lines=[spiral()];return {aspect,lines,points:sample(lines[0],count,aspect,swing)};}
    case 'star': {const aspect=1,lines=[star()];return {aspect,lines,points:sample(lines[0],count,aspect,swing)};}
    case 'nebula': {
      const aspect=1.38,lines=[nebula(0),nebula(1)];
      const a=sample(lines[0],Math.ceil(count/2),aspect,i=>swing(i*2));
      const b=sample(lines[1],Math.floor(count/2),aspect,i=>swing(i*2+1));
      const points=Array.from({length:count},(_,i)=>(i%2?b:a)[Math.floor(i/2)]);
      return {aspect,lines,points};
    }
    case 'merry': return merry(count);
    default: throw new RangeError('Unknown photo arrangement');
  }
}

export function makeStyle({Group,Mesh,Plane,Material,Shader,Geometry,Attribute,Vec,Color,random,target,photo,reduce,light}) {
 const TAU=2*Math.PI;
 let sheet,mat,lines,stroke,shade,key="",points=[],scale=.87,aspect=1;
 function sky({Group,PlaneGeometry,ShaderMaterial,Mesh}) {
   // One static full-screen pass replaces the classic sky only while selected.
   const clock={value:0}, geometry=new PlaneGeometry(2,2), material=new ShaderMaterial({
     uniforms:{clock},
     depthWrite:false,depthTest:false,toneMapped:false,
     vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}`,
     fragmentShader:`varying vec2 p;uniform float clock;
      float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      void main(){
       float glow=1.-smoothstep(.02,.72,length((p-vec2(.54,.48))*vec2(1.,1.04)));
       vec3 night=mix(vec3(.0016,.0030,.0072),vec3(.0041,.0102,.0225),glow);
       vec2 cells=gl_FragCoord.xy/37.;vec2 id=floor(cells);
       float seed=hash(id),radius=.020+.030*hash(id+2.);
       float dist=length(fract(cells)-vec2(.1+.8*hash(id+3.),.1+.8*hash(id+4.)));
       float light=(1.-smoothstep(0.,radius,dist))*step(.57,seed);
       vec2 snowCell=gl_FragCoord.xy/91.+vec2(0.,-clock*.14);
       vec2 j=floor(snowCell);float speck=hash(j+8.),white=length(fract(snowCell)-vec2(.14+.7*hash(j+5.),.14+.7*hash(j+41.)));
       float snow=(1.-smoothstep(.002,.023,white))*step(.57,speck);
       gl_FragColor=vec4(night+vec3(.53,.65,.83)*(light*seed*.72+snow*.44),1.);
       #include <colorspace_fragment>
      }`});
   const object=new Group(),bg=new Mesh(geometry,material);
   bg.frustumCulled=false;bg.renderOrder=-2000;object.add(bg);
   // Ground rings physically sit below the tree. No assets or additional effect loop.
   const rings=new PlaneGeometry(20,20), ringMaterial=new ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:2,
    vertexShader:"varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`varying vec2 p;void main(){
      float r=length((p-.5)*2.);float air=exp(-r*r*11.)*.26;
      float line=exp(-pow((r-.466)*325.,2.))*.43+exp(-pow((r-.540)*300.,2.))*.30+
        exp(-pow((r-.614)*300.,2.))*.22+exp(-pow((r-.684)*290.,2.))*.145;
      gl_FragColor=vec4(mix(vec3(.25,.14,.062),vec3(.49,.29,.117),min(1.,line*2.)),air+line);
      #include <colorspace_fragment>
    }`});
   const floor=new Mesh(rings,ringMaterial);floor.rotation.x=-Math.PI/2;floor.position.y=-5.71;floor.renderOrder=-1;object.add(floor);
   return {object,update(dt,time){clock.value=time},dispose(){geometry.dispose();material.dispose();rings.dispose();ringMaterial.dispose()}};
 }
 const fit=(a,enabled)=>{
   const parent=a.pivot;
   if(enabled&&!a.paper){
      sheet??=new Plane(1,1);mat??=new Material({color:"#ffffff",toneMapped:false,fog:false});
      const paper=a.paper=new Mesh(sheet,mat);
      paper.position.set(0,0,.03);paper.scale.set(1.355,1.563,1);parent.add(paper);
   }
   if(a.paper){
      for(const mesh of parent.children)mesh.visible=mesh===a.art||(mesh===a.paper?enabled:!enabled);
      a.pivot.rotation.z=enabled?Math.sin((a.index+1)*2.399)*.087:0;
      const tex=a.art.material.map;
      if(!tex)return;
      const ratio=tex.image.width/tex.image.height;
      tex.repeat.set(1,1);tex.offset.set(0,0);
      if(enabled){
        // A single edge measurement in world units, within the old paper envelope.
        const edge=0.044, safeRatio=Number.isFinite(ratio)&&ratio>0?ratio:1;
        const height=Math.min(1.563-2*edge,(1.355-2*edge)/safeRatio),width=height*safeRatio;
        a.paper.scale.set(width+2*edge,height+2*edge,1);
        const plane=a.art.geometry.parameters;
        a.art.scale.set(width/plane.width,height/plane.height,1);
      }else{
        a.art.scale.set(1,1,1);
        if(ratio>1){tex.repeat.x=1/ratio;tex.offset.x=(1-tex.repeat.x)/2}
        else if(ratio>0){tex.repeat.y=ratio;tex.offset.y=(1-ratio)/2}
      }
      tex.updateMatrix();
   }
 };
 function gold(count){
   // Follow the original lab's 4.6-turn taper and warm-cyan palette, using
   // C22's live shader for gesture dispersion, lights and random drift.
   const palette=["#ffd680","#ffd0a4","#ff9a75","#fff2bf","#87d9cd"].map(v=>new Color(v)),
     r=random(12033),tr=random(28749);
   return Array.from({length:count},(_,i)=>{
     const lineCount=Math.max(1,Math.floor(count*.304));
     const strand=i<lineCount,lane=i%11;
     const q=strand?i/lineCount:Math.sqrt(r()),a=strand?q*TAU*4.6+((lane%3)-1)*.037:r()*TAU;
     const rad=(.985*q+.048)*5.15*(strand?.97+r()*.06:.19+.78*Math.sqrt(r()));
     const x=rad*Math.sin(a)+(r()-.5)*(strand?.10:.37),y=7.28-12.67*q+(r()-.5)*(strand?.18:.49),z=rad*Math.cos(a);
     const p=target(tr),seed=r(),lightSource=r();
     const c=(strand?palette[lane<2?3:0]:palette[lane===0?4:lane<3?2:lane<6?1:0]).clone();
     c.multiplyScalar(strand?.65+lightSource*.91:.18+lightSource*.44);
     return {position:[x,y,z],drift:[p.x-x,p.y-y,p.z-z],color:c.toArray(),seed,
       size:(strand?2.45:1.48)+lightSource*(strand?2.52:3.28)+(seed>.982?5.8:0),kind:seed>.982?.68:0};
   });
 }
 function reset(){
  if(shade){shade.geometry.dispose();shade.material.dispose();shade=null}
  if(lines){lines.parent?.remove(lines);lines.geometry.dispose();lines=null}
  key="";points=[];
 }
 function arrange(kind,list,camera,canvas,root,inv){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const signature=kind+":"+width+"x"+height+":"+list.length;
  const projection=camera.projectionMatrix.elements,depth=10.2;
  const u=2*depth/(height*projection[5]);
  const phone=width<760;
  if(key!==signature){
    reset();key=signature;
    if(!kind||!list.length)return;
    const model=arrangement(kind,list.length);aspect=kind==="merry"?1.68:model.aspect;
    if(kind==="star"){
      const line=model.lines[0];
      for(let i=0;i<list.length;i++){
       const j=10*i/list.length,k=Math.floor(j),t=j-k;
       model.points[i]=line[k].map((s,d)=>s+(line[k+1][d]-s)*t);
      }
    }
    let w=Math.min(width*(phone?.86:.52),height*(phone?.475:.67)*aspect);
    const h=w/aspect;
    const centerX=width*(phone?.50:.583),centerY=height*(phone?.414:.496);
    const project=([x,y])=>[(centerX-width/2+x*w*.5)*u+depth*projection[8]/projection[0],
      (height/2-centerY+y*h*.5)*u+depth*projection[9]/projection[5],-depth];
    let min=Infinity;
    points=model.points.map((position,index)=>{
      const [x,y,z]=project(position);
      for(let i=0;i<index;i++){
        const a=project(model.points[i]);min=Math.min(min,Math.hypot(a[0]-x,a[1]-y)/u);
      }
      return new Vec(x,y,z);
    });
    scale=Math.min(phone?53:77,Math.max(21,Math.min(height*(phone?.075:.109),min*.81)))*u/1.355;
    const segments=[];
    for(const line of model.lines)for(let i=1;i<line.length;i++){
       // Batched ribbon geometry: WebGL line width is one physical pixel on most vehicles.
       const a=project(line[i-1]),b=project(line[i]);
       const x=b[0]-a[0],y=b[1]-a[1],d=.5*u*(kind==="merry"?2.60:1.28)/Math.hypot(x,y);
       if(!Number.isFinite(d))continue;
       const left=[a[0]-x*d-y*d,a[1]-y*d+x*d,a[2]-.085],right=[a[0]-x*d+y*d,a[1]-y*d-x*d,a[2]-.085];
       const endL=[b[0]+x*d-y*d,b[1]+y*d+x*d,b[2]-.085],endR=[b[0]+x*d+y*d,b[1]+y*d-x*d,b[2]-.085];
       segments.push(...left,...right,...endL,...endL,...right,...endR);
    }
    if(segments.length){
      const geometry=new Geometry();geometry.setAttribute("position",new Attribute(segments,3));
      stroke??=new Material({color:"#ffdf97",transparent:true,opacity:.97,depthWrite:false,toneMapped:false,fog:false});
      lines=new Mesh(geometry,stroke);lines.frustumCulled=false;lines.renderOrder=13;root.add(lines);
      if(kind==="merry"){
        // Soft local contrast behind the letters, never over a photo.
        const m=new Shader({transparent:true,depthWrite:false,toneMapped:false,
         vertexShader:`varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
         fragmentShader:`varying vec2 uv0;void main(){vec2 edge=min(uv0,1.-uv0);
            float v=smoothstep(0.,.11,edge.x)*smoothstep(0.,.21,edge.y);
            gl_FragColor=vec4(.001,.003,.011,.92*v);
            #include <colorspace_fragment>
         }`});
        shade=new Mesh(new Plane(w*u*1.23,h*u*.55),m);
        shade.position.set(...project([0,0]));shade.position.z-=.12;shade.renderOrder=12;lines.add(shade);
      }
    }
  }
  if(!points.length)return;
  if(lines){
    lines.position.copy(camera.position);root.worldToLocal(lines.position);lines.quaternion.copy(inv);
  }
  for(let i=0;i<list.length;i++){
    const a=list[i];a.wpHome??=new Vec();
    a.wpHome.copy(points[i]);camera.localToWorld(a.wpHome);root.worldToLocal(a.wpHome);a.wpScale=scale;
  }
 }
 return {sky,fit,gold,arrange,reset,dispose(){reset();sheet?.dispose();mat?.dispose();stroke?.dispose()}};
}
