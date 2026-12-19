// WrapPlay original visual studies: one renderer, distinct geometric forms.
const U=Math.PI*2;
const rng=(seed)=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
export const themes={
  classic:{palette:['#83b19f','#f4bc70','#fcdfaa','#b4d7d2'],label:'极光松树'},
  galaxy:{palette:['#ff449b','#ffc5de','#ffd396','#fff0d6'],label:'粉金星河'},
  crystal:{palette:['#349fc8','#76edff','#c7fbff','#f7fbff'],label:'冰晶层塔'}
};

export function formPoints(kind,count=4000){
  const random=rng(kind==='galaxy'?80732:kind==='crystal'?51982:21608);
  const pick=()=>random();
  return Array.from({length:count},(_,index)=>{
    let a, radius, y, shade, power, size, sparkle;
    const strand = index/count;
    const sp=pick(),g=pick(),j=pick();
    if(kind==='galaxy'){
      if(strand<.38){
        const p=pick()*.98;
        a=p*U*(index%5===0?6.25:5.65)+(index%5===0?1.15:0)+(g-.5)*.36;
        radius=(5.2*Math.pow(1-p,.95))+(j-.5)*(.30+.35*(1-p));
        y=-5.2+p*12.75+(pick()-.5)*(.28+.4*(1-p));
        shade=index%5===0?2:(sp>.53?1:0);power=.45+.51*sp;size=1.4+2.0*sp; sparkle=sp>.98;
      } else if(strand<.51){
        a=pick()*U;const belt=index%3;radius=5.8+belt*.68+(g-.5)*.44;
        y=-4.8+belt*.46+.60*Math.sin(a+.38*belt)+(j-.5)*.35;
        shade=sp>.73?2:(sp>.39?1:0);power=.34+.43*sp;size=1.65+1.9*sp;sparkle=sp>.985;
      } else {
        const p=Math.pow(pick(),1.23);a=pick()*U;
        radius=(5.05*Math.pow(1-p,1.08))*(.23+.69*Math.sqrt(g));y=-5.3+12.6*p+(j-.5)*.52;
        shade=sp>.91?3:sp>.71?2:sp>.31?1:0;power=.16+.46*sp;size=1.2+sp*2.7;sparkle=sp>.987;
      }
    } else if(kind==='crystal'){
      const level=Math.min(5,Math.floor(Math.pow(g,1.45)*6));
      const center=[-4.72,-2.71,-.69,1.42,3.48,5.53][level];
      const outer=[5.35,4.54,3.73,2.81,1.97,1.13][level];
      const shape=index%5;
      a=pick()*U;const turn=a+.31*level;
      const polygon=.866/Math.cos(((turn+U)% (U/6))-U/12);
      const up=shape<2?pick():Math.pow(pick(),2.2)*.36;
      radius=outer*polygon*(1-up*.64)*(.91+pick()*.11);
      y=center+1.65*up+(.11+outer*.025)*Math.cos(turn*6)+(j-.5)*.32;
      if(shape===4&&sp>.49){y-=.48+.88*j;radius*=.91;}
      shade=sp>.93?3:sp>.60?2:sp>.28?1:0;
      power=.23+.52*sp;size=1.2+3.0*sp;sparkle=sp>.978;
    } else {
      const p=Math.pow(pick(),1.5),tier=(Math.floor(p*8)+1)/8;
      a=pick()*U;radius=5.35*Math.pow(1-p,.80)*(.51+.54*g)*(.91+.15*Math.max(0,(tier-p)*8));
      y=-5.25+p*12.72+(j-.5)*.51;size=1.0+2.6*sp;
      shade=sp>.961?2:sp>.924?1:sp>.885?3:0;power=shade===0?.18+.22*sp:.31+.44*sp;sparkle=shade!==0&&sp>.967;
    }
    return {x:Math.cos(a)*radius,y,z:Math.sin(a)*radius,shade,power,size,sparkle,seed:pick()};
  });
}
