// Original bounded atmosphere for WrapPlay's rose-gold galaxy holiday tree.
// No third-party pixels, code, assets, fonts or media. Uses the host's THREE.
const TAU = Math.PI * 2;
const noHit = () => {};
function seeded(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

const SKY_VERTEX = /* glsl */ `
varying vec3 vRay;
void main() {
  vRay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
}`;
const SKY_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec3 vRay;
void main() {
  vec3 d = normalize(vRay);
  float ringAngle = atan(d.z,d.x);
  float bandCenter = -.04 + .075*sin(ringAngle*2.0+.55);
  float lat = abs(d.y-bandCenter);
  float horizon = exp(-lat*lat*25.0);
  float curl = .55+.45*sin(ringAngle*3.0+.8);
  float textureVeil = .58+.24*cos(ringAngle*5.0+d.y*16.0)+.18*cos(ringAngle*11.0-d.y*29.0);
  float faintBreathing = .98+.02*sin(uTime*.16);
  vec3 dark = vec3(.0029,.00155,.0059);
  vec3 violet = vec3(.012,.0046,.027);
  vec3 mauve = mix(vec3(.028,.009,.019),vec3(.054,.018,.026),curl);
  vec3 rgb = dark + violet*exp(-abs(d.y-.32)*2.5)
      + mauve*horizon*textureVeil*faintBreathing;
  gl_FragColor = vec4(rgb,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const DISK_VERTEX = /* glsl */ `
varying vec2 vGround;
void main() {
  vGround = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
}`;
const DISK_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vGround;
void main() {
  float r = length(vGround);
  float angular = atan(vGround.y,vGround.x);
  float envelope = 1.0-smoothstep(13.0,48.0,r);
  float centralRest = mix(.35,1.0,smoothstep(2.0,8.2,r));
  float spiral = .5+.5*cos(2.0*angular-.32*r+.62);
  float filaments = .55+.17*sin(.92*r+2.0*angular)+.09*cos(1.78*r-3.0*angular);
  vec3 amber = vec3(.32,.123,.046);
  vec3 rose = vec3(.31,.079,.146);
  vec3 rgb = mix(amber,rose,spiral*.75+.12) * (.64+.36*filaments);
  float alpha = envelope*centralRest*(.12+.21*spiral)*filaments;
  alpha *= .985+.015*sin(uTime*.24);
  gl_FragColor = vec4(rgb,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Analytic petal with offset crease and a shallow notch at its rounded end.
export const C22_PETAL_SHAPE = /* glsl */ `
float c22Petal(vec2 uv,float roll,float tilt){
  vec2 q=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*(uv-.5);
  q.y = (q.y+.30*q.x*q.x)*(1.40+.85*tilt);
  float tip=smoothstep(.13,.39,q.x)*(1.-smoothstep(0.,.084,abs(q.y)));
  float trim=length(vec2(q.x, q.y*(1.18-.64*q.x)))+tip*.20;
  float edge=1.-smoothstep(.365,.438,trim);
  float fold=.73+.27*(1.-smoothstep(.012,.16,abs(q.y-.065*smoothstep(-.37,.36,q.x))));
  return edge*fold;
}`;
const PARTICLE_VERTEX = /* glsl */ `
uniform float uTime;
attribute vec3 aTint;
attribute float aSize;
attribute float aKind;
attribute float aSeed;
attribute float aBrightness;
varying vec3 vTint;
varying vec3 vParameters;
varying vec2 vPetalPose;
void main() {
  vec3 p = position;
  float phase = aSeed*6.2831853;
  float ageWeight = 1.0;
  float shimmer = .77+.23*sin(phase+uTime*(.55+aSeed*.96));
  if (aKind > 2.5) {
    float span = 27.0;
    float age = mod(p.y+6.40-uTime*(.33+.47*aSeed),span);
    p.y = age-6.40;
    ageWeight = smoothstep(0.0,2.0,age)*(1.0-smoothstep(24.0,27.0,age));
    p.x += .38*sin(uTime*.41+phase+p.y*.16);
    p.z += .28*cos(uTime*.53-phase+p.y*.24);
  } else if (aKind > 1.5) {
    p.y += .21*sin(uTime*.46+phase);
  } else if (aKind > .5) {
    p.y += .10*sin(uTime*.42+phase);
  }
  vec4 mv = modelViewMatrix * vec4(p,1.0);
  float depth = -mv.z;
  ageWeight *= smoothstep(1.7,4.0,depth);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(aSize*34.0/max(4.0,depth),1.0,aKind>3.5?18.0:28.0);
  vPetalPose = aKind>3.5 ? vec2(phase+(.19+.24*aSeed)*uTime,.5+.5*sin(phase+uTime*.51)) : vec2(0.);
  vTint = aTint;
  vParameters = vec3(aBrightness*shimmer*ageWeight,aKind,aSeed);
}`;
const PARTICLE_FRAGMENT = /* glsl */ `
varying vec3 vTint;
varying vec3 vParameters;
varying vec2 vPetalPose;
${C22_PETAL_SHAPE}
void main() {
  vec2 v = gl_PointCoord-.5;
  float r = length(v);
  float roundPoint = 1.0-smoothstep(.04,.5,r);
  if (vParameters.y > 3.5) {
    roundPoint = c22Petal(gl_PointCoord,vPetalPose.x,vPetalPose.y);
  } else if (vParameters.y > 1.5 && vParameters.y < 2.5) {
    roundPoint = exp(-r*r*18.0)*(1.0-smoothstep(.34,.5,r));
  } else if (vParameters.y < .5 && vParameters.z > .955) {
    float crossLight = max(
      (1.0-smoothstep(.018,.071,abs(v.x)))*(1.0-smoothstep(.13,.48,abs(v.y))),
      (1.0-smoothstep(.018,.071,abs(v.y)))*(1.0-smoothstep(.13,.48,abs(v.x))));
    roundPoint = max(roundPoint,crossLight*.56);
  } else {
    roundPoint *= roundPoint;
  }
  float brightness = roundPoint*vParameters.x;
  if (brightness<.006) discard;
  gl_FragColor = vec4(vTint,brightness);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makePinkBackdrop(THREE, {lite=false}={}) {
  const object = new THREE.Group();
  object.name = 'WrapPlay rose-gold galaxy atmosphere';
  const resources = [];
  const uTime = {value:0};
  const uniforms = {uTime};
  const material = options => {
    const m = new THREE.ShaderMaterial({...options, uniforms, depthWrite:false, fog:false, toneMapped:true});
    resources.push(m);
    return m;
  };
  const mesh = (geo,m,order,name) => {
    resources.push(geo);
    const node = new THREE.Mesh(geo,m);
    node.name=name;
    node.renderOrder=order;
    node.raycast=noHit;
    object.add(node);
    return node;
  };

  const sky = mesh(new THREE.SphereGeometry(93,32,lite?12:18),
    material({vertexShader:SKY_VERTEX,fragmentShader:SKY_FRAGMENT,
      side:THREE.BackSide,depthTest:false}),-1200,'Deep berry space, warm horizon');
  sky.frustumCulled=false;
  const disc = mesh(new THREE.PlaneGeometry(98,98),
    material({vertexShader:DISK_VERTEX,fragmentShader:DISK_FRAGMENT,
      side:THREE.DoubleSide,transparent:true,depthTest:true,blending:THREE.AdditiveBlending}),
    -1190,'Feathered rose/champagne galaxy disc');
  disc.rotation.x=-Math.PI/2;
  disc.position.y=-5.985;

  const originalFall=lite?135:255;
  const counts = lite ? [560,1220,26,Math.round(originalFall*1.5),24] : [1150,4210,66,Math.round(originalFall*1.5),42];
  const fall={original:originalFall,current:counts[3],petals:counts[4],time:0,draws:1};
  object.userData.wpFall=fall;
  const count = counts.reduce((a,b)=>a+b,0);
  const pos=new Float32Array(count*3), tint=new Float32Array(count*3);
  const size=new Float32Array(count), kind=new Float32Array(count);
  const seed=new Float32Array(count), brightness=new Float32Array(count);
  const rand=seeded(0x5a49f1c3);
  let i=0;
  const add = (x,y,z,rgb,diameter,layer,strength) => {
    const k=i*3;
    pos[k]=x;pos[k+1]=y;pos[k+2]=z;
    tint[k]=rgb[0];tint[k+1]=rgb[1];tint[k+2]=rgb[2];
    size[i]=diameter;kind[i]=layer;seed[i]=rand();brightness[i]=strength;
    i++;
  };
  const cold=[.35,.42,.75], lilac=[.69,.36,.61], ivory=[1.0,.88,.75];
  const amber=[.95,.51,.19], pink=[.94,.36,.50], pearl=[.73,.62,.82];
  for(let n=0;n<counts[0];n++) {
    const angle=rand()*TAU, s=-.22+rand()*1.20, h=Math.sqrt(1-s*s);
    const r=60+rand()*20, glint=rand();
    add(r*h*Math.cos(angle), r*s, r*h*Math.sin(angle), rand()<.22?ivory:rand()<.54?cold:lilac,
      glint>.96?6.8:1.9+rand()*1.9,0,.15+.34*Math.pow(glint,.77));
  }
  for(let n=0;n<counts[1];n++) {
    // Continuous soft spiral families with diffuse, interrupted outer dust.
    const orbit=4.8+Math.pow(rand(),.90)*40.0;
    const angle=rand()*TAU;
    const twist=angle*2.0-orbit*.31;
    const arm=.5+.5*Math.cos(twist);
    const r=orbit + (rand()-.5)*(1.4+orbit*.055);
    const floorFade=Math.max(0,1-Math.pow(r/49,1.6));
    const grain=rand();
    const deep=rand();
    const y=-5.89 +(deep<.67?Math.pow(rand(),3)*.54:Math.pow(rand(),2.2)*(1.3+r*.11));
    const color=arm>.56 ? (rand()<.82?amber:ivory) : (rand()<.89?pink:pearl);
    add(Math.cos(angle)*r,y,Math.sin(angle)*r,color,
       (grain>.95?4.1:1.45+rand()*1.8),
       1, floorFade*(.11+.26*arm)*(.64+.36*grain));
  }
  for(let n=0;n<counts[2];n++) {
    const angle=rand()*TAU, r=12+rand()*32;
    add(Math.cos(angle)*r,-3.9+rand()*20,Math.sin(angle)*r,rand()<.47?amber:pink,
      9+Math.pow(rand(),1.7)*25,2,.07+rand()*.10);
  }
  for(let n=0;n<counts[3];n++) {
    const angle=rand()*TAU, r=6+Math.sqrt(rand())*30;
    add(Math.cos(angle)*r,-6.4+rand()*27,Math.sin(angle)*r,rand()<.72?ivory:pearl,
      1.8+Math.pow(rand(),2.0)*4.4,3,.27+rand()*.44);
  }

  const petalColors=[[.98,.39,.52],[.77,.23,.44],[1.0,.72,.69],[.80,.37,.63]];
  for(let n=0;n<counts[4];n++) {
    const angle=rand()*TAU,r=4.6+Math.sqrt(rand())*19.4;
    add(Math.cos(angle)*r, -6.4+rand()*27, Math.sin(angle)*r,
        petalColors[n%petalColors.length], 7.7+rand()*4.1,4,.45+rand()*.22);
  }

  const geo=new THREE.BufferGeometry();
  resources.push(geo);
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('aTint',new THREE.BufferAttribute(tint,3));
  geo.setAttribute('aSize',new THREE.BufferAttribute(size,1));
  geo.setAttribute('aKind',new THREE.BufferAttribute(kind,1));
  geo.setAttribute('aSeed',new THREE.BufferAttribute(seed,1));
  geo.setAttribute('aBrightness',new THREE.BufferAttribute(brightness,1));
  const particles=new THREE.Points(geo,material({vertexShader:PARTICLE_VERTEX,
    fragmentShader:PARTICLE_FRAGMENT,transparent:true,
    depthTest:true,blending:THREE.AdditiveBlending}));
  particles.name='Far stars / stardust / bokeh / snow';
  particles.frustumCulled=false;
  particles.renderOrder=-1180;
  particles.raycast=noHit;
  object.add(particles);
  let disposed=false;
  return {
    object,
    update(dt,time) {
      if(disposed) return;
      if(Number.isFinite(time)) uTime.value=Math.max(0,time);
      else if(Number.isFinite(dt)) uTime.value+=Math.max(0,Math.min(dt,.12));
      fall.time=uTime.value;
    },
    dispose() {
      if(disposed) return;
      disposed=true;
      object.removeFromParent();
      object.clear();
      for(const resource of resources) resource.dispose();
      resources.length=0;
    }
  };
}
