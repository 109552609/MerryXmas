// Input policy for one scene surface. Safe to run without camera or DOM.
export function createSceneInput({holdMs=170,travel=10,quietMs=750,selectMs=1800}={}) {
  let press=null, quietUntil=0;
  return {
    arm({pointerId,x,y,now}) {press={pointerId,x,y,at:now+holdMs};},
    motion({pointerId,x,y}) {
      if(press?.pointerId===pointerId && Math.hypot(x-press.x,y-press.y)>travel)press=null;
    },
    stop(pointerId) {if(pointerId===undefined||press?.pointerId===pointerId)press=null;},
    pause(now,select=false){press=null;quietUntil=Math.max(quietUntil,now+(select?selectMs:quietMs));},
    blocked(now,modal=false){return modal||now<quietUntil;},
    burst(now,pointerId){return press!==null&&press.pointerId===pointerId&&now>=press.at;},
  };
}
