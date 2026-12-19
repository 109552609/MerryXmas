import{mediaWords}from"./v13-car-album-recovery.mjs?v=20261219-v12e";
const STORAGE='wrapplay-aurora-car-hidden-v1'
const LEGACY_DEFAULTS="ct_removed_defaults"
const MAX_RECORDS=1024
const syncMaxAge=7*24*60*60*1000
const storagePattern=/^(?:sync|local|sample):[a-z0-9._-]{1,115}$/i
const dict={
 zh:['管理照片','扫码连接','手机同步照片','本机照片','默认相框','还没有同步照片。可在「扫码连接」添加。','从车机移除','隐藏','恢复','已移除','已隐藏','更改仅影响这台车机。手机里的照片不会被删除。','照片相册操作','照片','连接与上传'],
 en:['Manage photos','Scan to connect','Synced from phone','On this device','Default frames','No synced photos yet. Open “Scan to connect” to add some.','Remove from car','Hide','Restore','Removed','Hidden','Changes only affect this car screen. Photos on your phone are not deleted.','Album controls','Photo','Connect and upload'],
 ja:['写真を管理','QRで接続','スマホから同期','この端末の写真','サンプルフレーム','同期された写真はありません。「QRで接続」から追加できます。','車載画面から外す','非表示','元に戻す','取り外し済み','非表示中','変更はこの車載画面にのみ反映されます。スマホの写真は削除されません。','アルバムの操作','写真','接続とアップロード'],
 ko:['사진 관리','QR로 연결','휴대폰에서 동기화','이 기기의 사진','기본 액자','동기화한 사진이 없습니다. ‘QR로 연결’에서 추가할 수 있습니다.','차량 화면에서 제거','숨기기','복원','제거됨','숨김','이 차량 화면에만 적용됩니다. 휴대폰의 사진은 삭제되지 않습니다.','앨범 관리','사진','연결 및 업로드'],
 fr:['Gérer les photos','Scanner pour connecter','Photos synchronisées','Photos sur cet appareil','Cadres par défaut','Aucune photo synchronisée. Utilisez « Scanner pour connecter » pour en ajouter.','Retirer de la voiture','Masquer','Rétablir','Retirée','Masqué','Ces changements ne concernent que cet écran. Les photos du téléphone ne sont pas supprimées.','Commandes de l’album','Photo','Connexion et ajout de photos'],
}
export const carAlbumWords=lang=>dict[lang]||dict.en
function clean(input,now){
 if(!Array.isArray(input))return []
 const seen=new Set()
 return input.filter(row=>{
   if(!Array.isArray(row)||row.length!==2)return false
   const [key,at]=row
   if(typeof key!=='string'||!storagePattern.test(key)||!Number.isFinite(at)||at<0||at>now||seen.has(key)||key.startsWith('sync:')&&now-at>syncMaxAge)return false
   seen.add(key);return true
 }).slice(0,MAX_RECORDS)
}
export function readCarAlbumHidden(){
 try{
   const now=Date.now(), raw=localStorage.getItem(STORAGE)
   if(raw!==null)return clean(JSON.parse(raw),now)
   const old=JSON.parse(localStorage.getItem(LEGACY_DEFAULTS))
   const migrated=Array.isArray(old)?old.filter(id=>typeof id==='string'&&/^default-[1-9][0-9]*$/.test(id)).map(id=>['sample:'+id,now]):[]
   return clean(migrated,now)
 }catch{return []}
}
export function writeCarAlbumHidden(rows){
 try{localStorage.setItem(STORAGE,JSON.stringify(clean(rows,Date.now())))}catch{}
}
export function toggleCarAlbumHidden(rows,key,now=Date.now()){
 if(!storagePattern.test(key))return rows
 if(rows.some(([k])=>k===key))return clean(rows.filter(([k])=>k!==key),now)
 return clean([[key,now],...rows],now)
}
export function carAlbumGroups(synced,local,sample,hidden){
 const hiddenKeys=new Set(hidden.map(([key])=>key))
 function group(kind,items){
   return {kind,rows:items.map((item,i)=>{
     const key=kind+':'+item.id
     return {key,item,number:i+1,hidden:hiddenKeys.has(key)}
   })}
 }
 return [group('sync',synced),group('local',local),group('sample',sample)]
}
export function visibleCarAlbumPhotos(synced,local,sample,hidden){
 return carAlbumGroups(synced,local,sample,hidden).flatMap(g=>g.rows.filter(row=>!row.hidden&&(g.kind!=="sync"||row.item.mediaState==="ready")).map(row=>row.item))
}
export function CarAlbumManagement({react,jsx,language,paired,synced,local,samples,hidden,onToggle,connect}){
 const [intent,setIntent]=react.useState(null)
 const screen=intent||(paired?'manage':'connect')
 const strings=carAlbumWords(language)
 const e=jsx.jsx,m=jsx.jsxs
 const rows=carAlbumGroups(synced,local,samples,hidden)
 function group({kind,rows}){
   const demo=kind==='sample',label=strings[{sync:2,local:3,sample:4}[kind]]
   if(!rows.length&&kind!=='sync')return null
   return m('section',{className:'wp-car-album-group','aria-label':label,children:[
      m('h3',{children:[label,' ',e('span',{className:'wp-car-album-tally',children:rows.length})]}),
      rows.length?e('ul',{className:'wp-car-album-rows',children:rows.map(({key,item,number,hidden})=>{
         const name=kind==='sync'?strings[13]+' '+number:item.name
         const action=hidden?strings[8]:demo?strings[7]:strings[6]
         return m('li',{className:'wp-car-album-row','data-kind':kind,'data-hidden':String(hidden),children:[
            (hidden&&!demo||kind==='sync'&&item.mediaState!=='ready')?e('span',{className:'wp-car-album-thumb','aria-hidden':true}):e('img',{className:'wp-car-album-thumb',src:item.url,alt:'',loading:'lazy',decoding:'async',width:64,height:64}),
            m('span',{className:'wp-car-album-label',children:[e('span',{children:name}),!hidden&&kind==='sync'&&item.mediaState!=='ready'&&(item.mediaState==='error'?m('small',{role:'status',children:[mediaWords(language)[1],' ',e('button',{type:'button',className:'secondary',onClick:item.retry,children:mediaWords(language)[2]})]}):e('small',{role:'status',children:mediaWords(language)[0]})),hidden&&e('small',{role:'status',children:demo?strings[10]:strings[9]})]}),
            e('button',{type:'button',className:'secondary wp-car-album-action','aria-label':action+' · '+name,onClick:()=>onToggle(key),children:action})
         ]},key)
      })}):e('p',{className:'notice',children:strings[5]})
   ]},kind)
 }
 return m('div',{className:'wp-car-album',children:[
    e('div',{className:'wp-car-album-tabs',role:'group','aria-label':strings[12],children:[
      e('button',{type:'button',className:'secondary','data-car-album-view':'manage','aria-pressed':screen==='manage',onClick:()=>setIntent('manage'),children:strings[0]},'manage'),
      e('button',{type:'button',className:'secondary','data-car-album-view':'connect','aria-pressed':screen==='connect',onClick:()=>setIntent('connect'),children:strings[1]},'connect')
    ]}),
    e('section',{hidden:screen!=='connect','aria-label':strings[14],className:'wp-car-album-connect',children:connect}),
    screen==='manage'&&m('div',{className:'wp-car-album-lists',children:[
      e('p',{className:'notice wp-car-album-scope',children:strings[11]}),
      ...rows.map(group)
    ]})
 ]})
}
