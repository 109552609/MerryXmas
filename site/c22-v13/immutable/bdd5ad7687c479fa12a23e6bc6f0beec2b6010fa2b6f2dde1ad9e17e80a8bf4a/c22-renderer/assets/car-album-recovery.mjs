// Client-only, same-origin reads. Never persist filenames, cookies, or photo bytes.
const MAX=1024*1024
const WORDS={
 zh:['正在载入…','暂时无法显示','重试','正在检查相册连接…'],
 en:['Loading…','Can’t display this photo','Retry','Checking album connection…'],
 ja:['読み込み中…','この写真を表示できません','再試行','接続を確認中…'],
 ko:['불러오는 중…','사진을 표시할 수 없습니다','다시 시도','연결 확인 중…'],
 fr:['Chargement…','Photo indisponible','Réessayer','Vérification de la connexion…']
}
export const mediaWords=language=>WORDS[language]||WORDS.en
const jpegrevision=/^[a-f0-9]{24}$/
async function readImage(path,controller){
 const request=new AbortController()
 const superseded=()=>request.abort()
 if(controller.signal.aborted)throw new Error('cancelled')
 controller.signal.addEventListener('abort',superseded,{once:true})
 const limit=setTimeout(superseded,6500)
 let object=''
 try{
   const response=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:request.signal})
   if(!response.ok)throw Object.assign(Error('photo unavailable'),{status:response.status})
   if(response.headers.get('content-type')?.split(';')[0]?.trim()!=='image/jpeg')throw Error('not jpeg')
   if(Number(response.headers.get('content-length'))>MAX)throw Error('oversize')
   const blob=await response.blob()
   if(!blob.size||blob.size>MAX)throw Error('invalid size')
   object=URL.createObjectURL(blob)
   const probe=new Image()
   await new Promise((yes,no)=>{
     const clear=()=>{probe.onload=probe.onerror=null;request.signal.removeEventListener('abort',abort)}
     const abort=()=>{clear();probe.removeAttribute('src');no(Error('image cancelled'))}
     request.signal.addEventListener('abort',abort,{once:true})
     if(request.signal.aborted)return abort()
     probe.onload=()=>{clear();probe.naturalWidth&&probe.naturalHeight?yes():no(Error('invalid image'))}
     probe.onerror=()=>{clear();no(Error('decode failed'))}
     probe.src=object
   })
   return object
 }catch(e){if(object)URL.revokeObjectURL(object);throw e}
 finally{clearTimeout(limit);controller.signal.removeEventListener('abort',superseded)}
}
export function useCarAlbumMedia(react,paired,revisions,makeUrl,refresh){
 const ids=[...new Set((Array.isArray(revisions)?revisions:[]).filter(x=>typeof x==='string'&&jpegrevision.test(x)))].slice(0,10)
 const key=paired?ids.join(','):''
 const [version,repaint]=react.useReducer(n=>n+1,0)
 const model=react.useRef({rows:new Map(),queue:[],running:0})
 const drop=row=>{row.abort.abort();clearTimeout(row.timer);if(row.url)URL.revokeObjectURL(row.url)}
 react.useEffect(()=>()=>{const m=model.current;for(const r of m.rows.values())drop(r);m.rows.clear();m.queue=[]},[])
 const enqueue=react.useCallback(function enqueue(row,reset=false){
   const m=model.current
   if(m.rows.get(row.id)!==row||row.abort.signal.aborted||row.queued||row.loading)return
   if(reset)row.attempt=0
   row.state='loading';row.queued=true;m.queue.push(row)
   repaint()
   function pump(){
     while(m.running<3&&m.queue.length){
       const next=m.queue.shift()
       next.queued=false
       if(m.rows.get(next.id)!==next||next.abort.signal.aborted)continue
       m.running++;next.attempt++;next.loading=true
       readImage(makeUrl(next.id,'car')+'&load='+next.bust+'-'+next.attempt,next.abort).then(url=>{
         if(m.rows.get(next.id)!==next||next.abort.signal.aborted){URL.revokeObjectURL(url);return}
         next.url=url;next.state='ready';repaint()
       }).catch(error=>{
         if(m.rows.get(next.id)!==next||next.abort.signal.aborted)return
         if((error.status===401||error.status===403)&&next.attempt===1)void refresh()
         if(next.attempt<3){
           next.timer=setTimeout(()=>enqueue(next),next.attempt===1?300:1200)
         }else{next.state='error';repaint()}
       }).finally(()=>{m.running--;next.loading=false;pump()})
     }
   }
   pump()
 },[makeUrl,refresh])
 react.useEffect(()=>{
   const m=model.current, valid=new Set(key?key.split(','):[])
   for(const [id,row] of m.rows)if(!valid.has(id)){drop(row);m.rows.delete(id)}
   for(const id of valid)if(!m.rows.has(id)){
     const row={id,state:'loading',attempt:0,bust:Math.random().toString(36).slice(2,12),abort:new AbortController()}
     m.rows.set(id,row);enqueue(row)
   }
 },[key,enqueue])
 return react.useMemo(()=>paired?ids.map(id=>{
   const m=model.current,row=m.rows.get(id)
   return {id:'aurora-synced-'+id,url:row?.url,mediaState:row?.state||'loading',retry:()=>{const r=m.rows.get(id);if(r?.state==='error')enqueue(r,true)}}
 }):[],[key,paired,version,enqueue])
}
