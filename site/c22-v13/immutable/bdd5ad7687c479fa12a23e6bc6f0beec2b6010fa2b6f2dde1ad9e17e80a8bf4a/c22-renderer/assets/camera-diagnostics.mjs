// Only an eligible startup failure is reported. No UA, dimensions, model state or identity.
const path="/_c22_v3/camera-diagnostics";
const stages=Object.freeze([
 [],
 ["E1_MEDIA_ERROR","E1_NOT_ALLOWED","E1_NOT_FOUND","E1_NOT_READABLE","E1_OVERCONSTRAINED","E1_TIMEOUT","E1_UNAVAILABLE"],
 ["E2_MEDIA_ERROR","E2_METADATA_TIMEOUT","E2_PLAY_FAILED","E2_VIDEO_SIZE"],
 ["E3_ASSET_FAILED","E3_MODEL_INIT","E3_MODEL_TIMEOUT"],
 ["E4_BAD_RESULT","E4_FIRST_FRAME","E4_RESULTS_TIMEOUT"]
]);
export function createCameraReporter({enabled=true,win=globalThis.window,fetchImpl}={}){
 let used=false;
 const send=fetchImpl||win?.fetch?.bind(win);
 return function reportCameraStartupFailure(raw){
  if(!enabled||used||typeof send!=="function"||!raw||Object.keys(raw).length!==3)return false;
  const {stage,code,timingsMs}=raw;
  if(!Number.isInteger(stage)||stage<1||stage>4||!stages[stage].includes(code)||
     !Array.isArray(timingsMs)||timingsMs.length!==4||
     ![0,1,2,3].every(i=>i>=stage?timingsMs[i]===null:Number.isInteger(timingsMs[i])&&timingsMs[i]>=0&&timingsMs[i]<=300000))return false;
  used=true;
  try{
   Promise.resolve(send(path,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({stage,code,timingsMs}),keepalive:true,credentials:"omit",
    referrerPolicy:"no-referrer",cache:"no-store",redirect:"error"})).catch(()=>{});
  }catch{}
  return true;
 };
}
