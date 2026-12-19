// Only the coverage target is rasterized: every visible C streak uses the original analytic shader.
import {meteorVertex,meteorFragment} from './c22-meteor-c.mjs?v=20261219-v12e';

export function createPurpleMeteorPass(gl,pointVertex) {
 const size=64*6;
 const quads=new Float32Array(size*8),corners=[0,0,0,1,1,0,1,0,0,1,1,1];
 const factor=(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision||0)>0?'highp':'mediump';
 const derivatives=!!gl.getExtension('OES_standard_derivatives');
 const withMask=pointVertex.replace('varying vec3 tint;','varying vec3 tint; varying float wpCWeight; uniform float wpCPixel;')
  .replace('gl_PointSize=min(170.,sz);','gl_PointSize=max(1.,min(170.,sz)*wpCPixel*1.14+1.35);')
  .replace('  gl_Position=vec4','  wpCWeight=mode>=4.99?dissolve*startMask:0.;\n  gl_Position=vec4');
 if(!withMask.includes('wpCWeight=mode>='))throw new Error('紫树粒子着色器签名不匹配');
 function shader(kind,src){
  const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
 }
 function pair(v,f){
  const vs=shader(gl.VERTEX_SHADER,v),fs=shader(gl.FRAGMENT_SHADER,f),p=gl.createProgram();
  gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
 }
 const mask=pair(withMask,'precision '+factor+' float; varying float wpCWeight; void main(){float r=length(gl_PointCoord*2.-1.);if(r>=1.||wpCWeight<.004)discard;gl_FragColor=vec4((1.-smoothstep(.04,1.,r))*.73*wpCWeight,0.,0.,0.);}');
 let frag=meteorFragment.replace('#include <colorspace_fragment>','').replace('gl_FragColor=vec4(color,a);','gl_FragColor=vec4(color*a,a);');
 if(!derivatives)frag=frag.replace('fwidth(lp.y)','0.69');
 const streak=pair('attribute vec3 position;\n'+meteorVertex,(derivatives?'#extension GL_OES_standard_derivatives : enable\n':'')+'precision '+factor+' float;\n'+frag);
 const buffer=gl.createBuffer(), texture=gl.createTexture(), target=gl.createFramebuffer();
 const at=(p,n)=>gl.getAttribLocation(p,n), uni=(p,n)=>gl.getUniformLocation(p,n);
 const pointAt=['position','color','attrs','burstTarget'].map(n=>at(mask,n));
 const pointUni=['view','frame','floorPalette','burstSpread','burstWidth','wpReveal','wpPan','wpModelYaw','wpCPixel'].map(n=>uni(mask,n));
 const attrs=['position','streakLocal','streakSpec'].map(n=>at(streak,n)), view=uni(streak,'viewSize'), cover=uni(streak,'coverage'),behind=uni(streak,'behind');
 let mw=0,mh=0,pass=0,prev=-Infinity,count=0,pointCount=0,configured=false;
 function resize(W,H){
  const scale=Math.min(.54,Math.sqrt(105000/(W*H))), w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
  if(w===mw&&h===mh)return configured;mw=w;mh=h;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,mw,mh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  configured=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);return configured;
 }
 function pointer(id,n,stride,offset){if(id<0)return;gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,stride,offset);}
 function unpin(ids){for(const id of ids)if(id>=0)gl.disableVertexAttribArray(id);}
 function paint({packet,W,H,active,basePoint,baseBurst,viewArgs,frameArgs,settings}){
  if(!packet?.rows.length||!resize(W,H)){count=0;return;}
  const items=packet.rows;
  if(prev!==packet.version){
   prev=packet.version;count=Math.min(64,items.length/8);
   for(let i=0;i<count;i++){
    const j=i*8,x=items[j],y=items[j+1],ux=items[j+2],uy=items[j+3],len=items[j+4],width=items[j+5],a=items[j+6],accent=items[j+7];
    const edge=accent?width*7:2,front=accent?width*7:1;
    for(let k=0;k<6;k++){
     const q=(i*6+k)*8,s=corners[k*2]?front:-len,t=corners[k*2+1]?edge:-edge;
     quads.set([x+ux*s-uy*t,y+uy*s+ux*t,s,t,len,width,a,accent],q);
    }
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,quads,gl.DYNAMIC_DRAW);
  }
  if(!count)return;
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,mw,mh);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(mask);gl.bindBuffer(gl.ARRAY_BUFFER,active.gpu?.point||basePoint);
  pointer(pointAt[0],3,40,0);pointer(pointAt[1],3,40,12);pointer(pointAt[2],4,40,24);
  gl.bindBuffer(gl.ARRAY_BUFFER,active.gpu?.burst||baseBurst);pointer(pointAt[3],3,12,0);
  gl.uniform4fv(pointUni[0],viewArgs);gl.uniform4fv(pointUni[1],frameArgs);
  for(let i=0;i<settings.length;i++)gl.uniform1f(pointUni[i+2],settings[i]);
  gl.uniform1f(pointUni[8],mh/gl.drawingBufferHeight);
  gl.drawArrays(gl.POINTS,0,active.count);unpin(pointAt);pointCount=active.count;pass++;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(streak);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  pointer(attrs[0],2,32,0);pointer(attrs[1],2,32,8);pointer(attrs[2],4,32,16);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.uniform1i(cover,0);gl.uniform1f(behind,1);gl.uniform3f(view,W,H,0);
  gl.drawArrays(gl.TRIANGLES,0,count*6);unpin(attrs);gl.blendFunc(gl.ONE,gl.ONE);
 }
 return {paint,info(probe=false){
  const state={coverage:'native-purple-point-optical',mask:[mw,mh],passes:pass,draws:count?1:0,points:pointCount};
  if(probe&&configured){
   const data=new Uint8Array(mw*mh*4);gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.readPixels(0,0,mw,mh,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   let ink=0,dark=0;for(let i=0;i<data.length;i+=4){if(data[i]>8)ink++;if(data[i]>180)dark++;}state.ink=ink;state.dark=dark;
  }
  return state;
 },dispose(){gl.deleteBuffer(buffer);gl.deleteTexture(texture);gl.deleteFramebuffer(target);gl.deleteProgram(mask);gl.deleteProgram(streak);}};
}
