// Launch flag is deliberate and fail-closed. Use only in the rollout HTML.
const prefix = 'wrapplay:c22:earned-star:v1:';
function countFrom(response) {
 if (Array.isArray(response.photos)) return new Set(response.photos.map(p=>p?.photoId||p?.id).filter(x=>typeof x==='string'&&x)).size;
 return null; // No authoritative photo IDs: do not grant a visual milestone from a bare count.
}
function save(storage,key,value) {
 try { if(value)storage?.setItem(key,value); else storage?.removeItem(key); } catch {}
}
function read(storage,key) { try {return storage?.getItem(key);} catch {return null;} }

export function createLightingPolicy({storage,enabled=false,onChange=()=>{}}={}) {
 const none=Object.freeze({treeId:'',count:0,permanent:false,earned:false,starAllowed:false,starEnabled:false,meteorAllowed:false,meteorEnabled:false});
 const memory=new Set(), optOut=new Set();
 let state=none;
 const publish=(next=null)=>{
  state=next?Object.freeze(next):none;onChange(state);return state;
 };
 const change=({treeId,count,permanent,earned,meteorEnabled})=>{
  const starAllowed=earned||permanent;
  return publish({treeId,count,permanent,earned,starAllowed,starEnabled:starAllowed&&!optOut.has(treeId)&&read(storage,prefix+'off:'+treeId)!=='1',meteorAllowed:permanent,meteorEnabled:permanent&&meteorEnabled});
 };
 return {
  get state(){return state;},
  clear(){return publish();},
  // Only call from the paired car's authenticated server applyState path.
  // Do not use UI state, child postMessage, optimistic counts or payment URLs.
  applyAuthority(o,{treeId,first=false}={}){
   if(!enabled||!o||typeof treeId!=='string'||!treeId|| (o.treeId!==undefined&&o.treeId!==treeId))return publish();
   const same=state.treeId===treeId&&!first;
   const n=countFrom(o);
   const count=n??(same?state.count:0);
   const permanent=typeof o.permanent==='boolean'?o.permanent:(same?state.permanent:false);
   if((n!==null&&n>=5)||o.starMilestoneEarned===true){
    memory.add(treeId);save(storage,prefix+treeId,'1');
   }
   const earned=memory.has(treeId)||read(storage,prefix+treeId)==='1';
   return change({treeId,count,permanent,earned,meteorEnabled:same&&state.meteorEnabled});
  },
  setStar(next){
   if(!enabled||!state.starAllowed)return false;
   if(next){optOut.delete(state.treeId);save(storage,prefix+'off:'+state.treeId,'');}
   else{optOut.add(state.treeId);save(storage,prefix+'off:'+state.treeId,'1');}
   change(state);return true;
  },
  setMeteor(next){
   if(!enabled||!state.meteorAllowed)return false;
   change({...state,meteorEnabled:next===true});return true;
  }
 };
}

export function safeUploadUrl(raw,origin) {
 try {
   if(typeof raw!=='string'||!raw)return '';
   const u=new URL(raw,origin);
   if(u.origin!==origin||!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash||u.pathname!=="/c22-pay/")return '';
   const e=[...u.searchParams];
   if(e.length!==1)return '';
   const [[k,v]]=e;
   if(!['token','t'].includes(k)||!/^[A-Za-z0-9._~-]{1,256}$/.test(v))return '';
   return new URL("/c22-pay/"+'?'+k+'='+encodeURIComponent(v),origin).href;
 }catch{return '';}
}
export function createInlineQr({origin,readUrl,prepareUrl,render,clear,loading=()=>{},failure=()=>{},timeoutMs=10000}){
 let generation=0,previous='',opened=false,inflight,activeTimer;
 function clearTimer(){
  if(activeTimer){clearTimeout(activeTimer);activeTimer=undefined;}
 }
 function paint() {
  if(!opened)return false;
  const url=safeUploadUrl(readUrl(),origin);
  if(!url){if(previous){previous='';clear();failure('error');}return false;}
  if(url!==previous){render(url);previous=url;}
  return true;
 }
 async function show(opts={}){
  if(!opened){opened=true;++generation;}
  if(paint())return true;
  if(inflight && !opts?.force)return inflight;
  loading();
  const at=generation;
  clearTimer();
  let timedOut=false;
  const prep=Promise.resolve().then(()=>prepareUrl(opts));
  const race=timeoutMs>0
   ? Promise.race([
      prep,
      new Promise((_,reject)=>{
       activeTimer=setTimeout(()=>{timedOut=true;reject(new Error('inline_qr_timeout'));},timeoutMs);
      })
     ])
   : prep;
  let work;
  work=race.then(()=>{
   clearTimer();
   if(!opened||at!==generation)return false;
   if(paint())return true;
   failure('error');return false;
  },()=>{
   clearTimer();
   if(opened&&at===generation&&!paint())failure(timedOut?'timeout':'error');
   return false;
  }).finally(()=>{clearTimer();if(inflight===work)inflight=undefined;});
  inflight=work;
  return work;
 }
 return {show,refresh:paint,close(){++generation;opened=false;clearTimer();inflight=undefined;previous='';clear();}};
}
// The pending user action lives only in this document. Never persist it or infer payment from it.
export function makeMeteorIntent(now=Date.now) {
 let pending;
 return {
   request(treeId){pending=treeId?{treeId,deadline:now()+10*60000}:undefined;},
   clear(){pending=undefined;},
   get active(){return !!pending;},
   consume({treeId,permanent,open,mode}) {
    if(!pending)return false;
    if(!open||mode!=='buy'||pending.treeId!==treeId||now()>pending.deadline){pending=undefined;return false}
    if(permanent!==true)return false;
    pending=undefined;return true;
   }
 };
}

export async function fetchWithTimeout(fetchImpl, url, { timeoutMs = 0, signal, ...fetchOpts } = {}) {
  let ctrl = null;
  let timer = null;
  let timedOut = false;
  let effectiveSignal = signal;
  let onExternalAbort = null;
  if (timeoutMs > 0 && typeof AbortController === 'function') {
    ctrl = new AbortController();
    effectiveSignal = ctrl.signal;
    if (signal) {
      if (signal.aborted) {
        ctrl.abort(signal.reason);
      } else {
        onExternalAbort = () => ctrl.abort(signal.reason);
        signal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
    timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, timeoutMs);
  }
  try {
    const res = await fetchImpl(url, {
      ...fetchOpts,
      ...(effectiveSignal ? { signal: effectiveSignal } : {}),
    });
    const data = await res.json().catch((jsonErr) => {
      if (timedOut) throw jsonErr;
      return {};
    });
    if (timedOut) {
      const timeoutErr = new Error('网络请求超时，请点击重试');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    return { res, data };
  } catch (err) {
    if (timedOut) {
      const timeoutErr = new Error('网络请求超时，请点击重试');
      timeoutErr.code = 'TIMEOUT';
      timeoutErr.cause = err;
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer !== null) clearTimeout(timer);
    if (signal && onExternalAbort) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function createCarInitGuard({
  readToken = () => '',
  loadInitialToken,
  onInitialToken,
  initRequest,
  isExpiredError = () => false,
  resetBeforeRebuild,
  applyState = () => {},
  timeoutMs = 10000,
} = {}) {
  let initInflight = null;
  let stateEpoch = 0;

  function nextEpoch() {
    stateEpoch += 1;
    return stateEpoch;
  }

  function isStaleEpoch(epoch) {
    return Number.isInteger(epoch) && epoch < stateEpoch;
  }

  async function invokeInitRequest(token) {
    if (!(timeoutMs > 0)) {
      return initRequest(token, { timeoutMs: 0 });
    }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = null;
    let timedOut = false;
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        if (ctrl) ctrl.abort();
        const err = new Error('网络请求超时，请点击重试');
        err.code = 'TIMEOUT';
        reject(err);
      }, timeoutMs);
    });
    let reqPromise;
    try {
      reqPromise = Promise.resolve(
        initRequest(token, { timeoutMs, signal: ctrl ? ctrl.signal : undefined })
      );
    } catch (syncErr) {
      reqPromise = Promise.reject(syncErr);
    }
    reqPromise.catch(() => {});
    try {
      return await Promise.race([reqPromise, timeoutPromise]);
    } catch (err) {
      if (timedOut && (!err || err.code !== 'TIMEOUT')) {
        const timeoutErr = new Error('网络请求超时，请点击重试');
        timeoutErr.code = 'TIMEOUT';
        timeoutErr.cause = err;
        throw timeoutErr;
      }
      throw err;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  function runCarInit({ forceNew = false } = {}) {
    if (initInflight && !forceNew) return initInflight;
    const reqEpoch = forceNew ? nextEpoch() : stateEpoch;
    let task;
    task = (async () => {
      if (forceNew) {
        if (typeof resetBeforeRebuild === 'function') await resetBeforeRebuild();
        if (isStaleEpoch(reqEpoch)) return null;
        const fresh = await invokeInitRequest('');
        if (isStaleEpoch(reqEpoch)) return null;
        applyState(fresh, { epoch: reqEpoch });
        return fresh;
      }

      let token = readToken() || '';
      if (!token && typeof loadInitialToken === 'function') {
        token = (await loadInitialToken()) || '';
        if (isStaleEpoch(reqEpoch)) return null;
        if (token && typeof onInitialToken === 'function') onInitialToken(token);
      }

      try {
        const res = await invokeInitRequest(token);
        if (isStaleEpoch(reqEpoch)) return null;
        applyState(res, { epoch: reqEpoch });
        return res;
      } catch (err) {
        if (isStaleEpoch(reqEpoch)) return null;
        if (token && isExpiredError(err)) {
          const freshEpoch = nextEpoch();
          if (typeof resetBeforeRebuild === 'function') await resetBeforeRebuild();
          if (isStaleEpoch(freshEpoch)) return null;
          const fresh = await invokeInitRequest('');
          if (isStaleEpoch(freshEpoch)) return null;
          applyState(fresh, { epoch: freshEpoch });
          return fresh;
        }
        throw err;
      }
    })().finally(() => {
      if (initInflight === task) initInflight = null;
    });
    initInflight = task;
    return task;
  }

  return {
    runCarInit,
    nextEpoch,
    isStaleEpoch,
    get epoch() { return stateEpoch; },
    get inflight() { return initInflight; },
  };
}

export function decidePlanDirectAction({ count = 0, permanent = false, fromSettings = false, hasPlanIntro = true } = {}) {
  if (permanent === true) return 'album';
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if ((n === 0 || fromSettings === true) && hasPlanIntro) {
    return 'plan_intro';
  }
  return 'buy_quote';
}

export function formatCarAlbumCopy({ count = 0, permanent = false, isCarDesktop = true } = {}) {
  void count;
  if (permanent === true) {
    return {
      heading: '已永久保存，可继续扫码传图（最多 35 张）',
    };
  }
  const heading = isCarDesktop
    ? '点＋号从本机上传，把相册挂到圣诞树上'
    : '点＋号上传照片，把相册挂到圣诞树上';
  return {
    heading,
  };
}

export const CAR_TOKEN_LS_KEY = 'wp_c22_pay_car_token';
export const CAR_SESSION_TOKEN_KEY = 'wp_c22_pay_session_car_token';
export const CAR_IDB_NAME = 'wp_c22_pay_idb';
export const CAR_IDB_STORE = 'kv';
export const CAR_POLL_MS = 2500;
export const FREE_PHOTO_LIMIT = 5;

export function detectClientEnv(
  ua = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  width = typeof window !== 'undefined' ? window.innerWidth : 1280
) {
  const u = String(ua || '');
  if (/MicroMessenger/i.test(u)) return 'wechat';
  if (!/Tesla/i.test(u) && /iPhone|iPad|iPod|Android|Mobile/i.test(u) && Number(width) < 1024) {
    return 'mobile_browser';
  }
  return 'car_desktop';
}

function extractPhoneTokenFromUrl(urlStr) {
  if (!urlStr) return '';
  try {
    const parsed = new URL(urlStr, typeof window !== 'undefined' ? window.location.origin : 'https://wrapplay.com');
    return (parsed.searchParams.get('token') || parsed.searchParams.get('t') || '').trim();
  } catch {
    return '';
  }
}

export function buildCarDualPayUrl(uploadUrl) {
  const raw = String(uploadUrl || '').trim();
  if (!raw) return '';
  try {
    const base =
      typeof window !== 'undefined' && window.location && window.location.origin
        ? window.location.origin
        : 'https://wrapplay.com';
    const parsed = new URL(raw, base);
    parsed.searchParams.set('autopay', '1');
    return parsed.toString();
  } catch {
    if (/[?&]autopay=1(?:&|$)/.test(raw)) return raw;
    return raw.includes('?') ? `${raw}&autopay=1` : `${raw}?autopay=1`;
  }
}

function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(CAR_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CAR_IDB_STORE)) {
        db.createObjectStore(CAR_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readIdbToken() {
  try {
    const db = await openIdb();
    if (!db) return '';
    return await new Promise((resolve) => {
      const tx = db.transaction(CAR_IDB_STORE, 'readonly');
      const getReq = tx.objectStore(CAR_IDB_STORE).get('car_token');
      getReq.onsuccess = () => resolve(typeof getReq.result === 'string' ? getReq.result : '');
      getReq.onerror = () => resolve('');
    });
  } catch {
    return '';
  }
}

async function writeIdbToken(token) {
  if (!token) return;
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(CAR_IDB_STORE, 'readwrite');
      tx.objectStore(CAR_IDB_STORE).put(token, 'car_token');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB quota/private-mode errors
  }
}

async function clearIdbToken() {
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(CAR_IDB_STORE, 'readwrite');
      tx.objectStore(CAR_IDB_STORE).delete('car_token');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB errors
  }
}

function loadSessionCarToken() {
  try {
    const ss = sessionStorage.getItem(CAR_SESSION_TOKEN_KEY);
    return ss ? ss.trim() : '';
  } catch {
    return '';
  }
}

function saveSessionCarToken(token) {
  if (!token) return;
  try {
    sessionStorage.setItem(CAR_SESSION_TOKEN_KEY, token);
  } catch {
    // Ignore sessionStorage errors
  }
}

function clearSessionCarToken() {
  try {
    sessionStorage.removeItem(CAR_SESSION_TOKEN_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

async function loadPersistedCarToken() {
  try {
    const ls = localStorage.getItem(CAR_TOKEN_LS_KEY);
    if (ls && ls.trim()) return ls.trim();
  } catch {
    // Ignore localStorage errors
  }
  const idb = await readIdbToken();
  return idb ? idb.trim() : '';
}

async function loadInitialCarToken() {
  const permanentToken = await loadPersistedCarToken();
  if (permanentToken) return permanentToken;
  return loadSessionCarToken();
}

async function savePersistedCarToken(token) {
  if (!token) return;
  try {
    localStorage.setItem(CAR_TOKEN_LS_KEY, token);
  } catch {
    // Ignore localStorage errors
  }
  await writeIdbToken(token);
}

async function clearPersistedCarToken() {
  try {
    localStorage.removeItem(CAR_TOKEN_LS_KEY);
  } catch {
    // Ignore localStorage errors
  }
  await clearIdbToken();
}

function getPhotoId(photo) {
  return String((photo && (photo.photoId || photo.id)) || '');
}

function renderLocalQr(container, text) {
  container.replaceChildren();
  if (!text) return false;
  const draw = () => {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    container.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true });
  };
  if (typeof window.qrcode === 'function') {
    draw();
    return true;
  }
  const start = Date.now();
  const waitTimer = setInterval(() => {
    if (!container.isConnected) {
      clearInterval(waitTimer);
      return;
    }
    if (typeof window.qrcode === 'function') {
      clearInterval(waitTimer);
      draw();
    } else if (Date.now() - start >= 2000) {
      clearInterval(waitTimer);
    }
  }, 50);
  return true;
}

function initCarPage() {
  const $ = (id) => document.getElementById(id);
  const frame = $('treeWorld');
  const carOpen = $('carOpen');
  const carSaveDirect = $('carSaveDirect');
  const templateUploadGuide = $('templateUploadGuide');
  const carDialog = $('carDialog');
  const carPhotoHeading = $('carPhotoHeading');
  const wpCarToast = $('wpCarToast');
  const carCount = $('carCount');
  const carPhotos = $('carPhotos');
  const carUpload = $('carUpload');
  const carPlan = $('carPlan');
  const planCopy = $('planCopy');
  const carPreviewActions = $('carPreviewActions');
  const carUpgrade = $('carUpgrade');
  const carStatus = $('carStatus');

  let carContinueUpload = $('carContinueUpload');
  if (carPreviewActions && !carContinueUpload) {
    carContinueUpload = document.createElement('button');
    carContinueUpload.id = 'carContinueUpload';
    carContinueUpload.type = 'button';
    carContinueUpload.className = 'c26-perm-primary';
    carContinueUpload.textContent = '继续传图';
    carContinueUpload.hidden = true;
    carPreviewActions.appendChild(carContinueUpload);
  }

  const quoteDialog = $('quoteDialog');
  const quoteTitle = $('quoteTitle');
  const quoteDesc = $('quoteDesc');
  const wpCarPayBenefits = $('wpCarPayBenefits');
  const ticket = $('ticket');
  const quoteStatus = $('quoteStatus');
  const spendBtn = $('spend');

  const planIntroDialog = $('planIntroDialog');
  const planIntroUploadBtn = $('planIntroUploadBtn');
  const planIntroBuyBtn = $('planIntroBuyBtn');
  const inlineEnabled = planIntroDialog?.dataset.lightingInline === '1';
  const inlineSlot = $('planInlineQr'), inlineStatus = $('planInlineQrStatus');
  const inlineActive = inlineEnabled && inlineSlot && inlineStatus;
  let bootReady, lightingPreparePromise;
  const meteorIntent=makeMeteorIntent();
  let revealFromSettings=false;
  const mobileIntro=inlineActive && detectClientEnv()!=='car_desktop';
  if(mobileIntro){planIntroDialog.dataset.mobile='1';if(planIntroUploadBtn)planIntroUploadBtn.hidden=false;inlineStatus.textContent='手机可一次选五张照片';}
  const retryPlanCode=$('planInlineRetry');

  const c26WechatPaySheet = $('c26WechatPaySheet');
  const c26WechatPaySheetClose = $('c26WechatPaySheetClose');

  const recoverDialog = $('recoverDialog');
  const carRecoverInput = $('carRecoverInput');
  const carRecoverSubmit = $('carRecoverSubmit');
  const recoverStatus = $('recoverStatus');

  const trustDialog = $('trustDialog');
  const trustSupportToggle = $('trustSupportToggle');
  const trustSupportCard = $('trustSupportCard');
  const quoteEveCountdown = quoteDialog ? quoteDialog.querySelector('[data-eve-countdown="quote"]') : null;
  const quoteTrustFooter = $('quoteTrustFooter');
  const quoteJoinedPill = $('quoteJoinedPill');
  const joinedPillNodes = Array.from(document.querySelectorAll('[data-joined-pill]'));
  const joinedNumNodes = Array.from(document.querySelectorAll('[data-joined-num]'));
  const eveCountdownNodes = Array.from(document.querySelectorAll('[data-eve-countdown]'));

  const state = {
    treeId: '',
    carToken: '',
    permanent: false,
    promotionPending: 0,
    photoLimit: FREE_PHOTO_LIMIT,
    count: 0,
    joinedCount: 0,
    recoveryCode: '',
    uploadUrl: '',
    pairUrl: '',
    photos: [],
  };

  let pollTimer = null;
  let eveCountdownTimer = null;
  let igniteTimer = null;
  let carToastTimer = null;
  let prevPhotoCount = null;

  function showCarToast(message, durationMs = 2800) {
    if (!wpCarToast || !message) return;
    wpCarToast.textContent = message;
    wpCarToast.hidden = false;
    if (carToastTimer) clearTimeout(carToastTimer);
    carToastTimer = setTimeout(() => {
      wpCarToast.hidden = true;
      carToastTimer = null;
    }, durationMs);
  }
  let sceneEntered = false;
  let innerOverlayOpen = false;
  let lastIntent = null;
  let initialPhotoIds = new Set();
  let lastTreePhotoSig = null;
  let lastGridSig = null;
  let syncEpoch = 0;
  let activeEntry = '';
  let quoteDialogGen = 0;
  const dialogOpenTimes = new WeakMap();

  function fitTreeWorldVisualViewport() {
    const v = window.visualViewport;
    if (!frame || !v) return;
    let raf = 0, delay = 0, w = -1, h = -1, left = 0, top = 0, last = 0;
    const update = (timed = false) => {
      const d = document.documentElement;
      const nw = Math.floor(v.width);
      const nh = Math.floor(v.height);
      if (!Number.isFinite(nw) || !Number.isFinite(nh) || nw < 1 || nh < 1) return;
      const docW = d.clientWidth;
      const docH = d.clientHeight;
      const fits = Math.abs(nw - docW) <= 1 && Math.abs(nh - docH) <= 1 && Math.abs(v.scale - 1) < 0.02;
      const pos = (key, val) => {
        if (frame.style.getPropertyValue(key) !== val) frame.style.setProperty(key, val);
      };
      left = Math.max(0, v.offsetLeft);
      top = Math.max(0, v.offsetTop);
      pos('--wp-c27-vx', `${left.toFixed(2)}px`);
      pos('--wp-c27-vy', `${top.toFixed(2)}px`);
      if (nw === w && nh === h) return;
      const now = performance.now();
      if (!timed && last && now - last < 84) {
        if (!delay) delay = setTimeout(() => { delay = 0; update(true); }, 84 - (now - last));
        return;
      }
      clearTimeout(delay);
      delay = 0;
      last = now;
      w = nw;
      h = nh;
      if (fits) {
        frame.style.removeProperty('--wp-c27-vw');
        frame.style.removeProperty('--wp-c27-vh');
      } else {
        pos('--wp-c27-vw', `${nw}px`);
        pos('--wp-c27-vh', `${nh}px`);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); });
    };
    v.addEventListener('resize', schedule, { passive: true });
    v.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('pageshow', schedule, { passive: true });
    document.addEventListener('fullscreenchange', schedule);
    update(true);
  }

  function syncSceneBusyState() {
    try {
      const anyOpen = Boolean(
        (carDialog && carDialog.open) ||
        (quoteDialog && quoteDialog.open) ||
        (recoverDialog && recoverDialog.open) ||
        (planIntroDialog && planIntroDialog.open) ||
        (trustDialog && trustDialog.open) ||
        (c26WechatPaySheet && !c26WechatPaySheet.hidden)
      );
      frame?.contentWindow?.WPC22Visual?.setBusy?.(anyOpen);
    } catch {
      // Ignore cross-frame error
    }
  }

  fitTreeWorldVisualViewport();

  function trackCarUi(event, entry, dwellMs) {
    try {
      const payload = JSON.stringify({
        treeId: state.treeId || undefined,
        source: 'car',
        event,
        entry,
        ...(typeof dwellMs === 'number' && Number.isFinite(dwellMs)
          ? { dwellMs: Math.max(0, Math.round(dwellMs)) }
          : {}),
      });
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const ok = navigator.sendBeacon(
          '/api/c22-pay/telemetry',
          new Blob([payload], { type: 'application/json' })
        );
        if (ok) return;
      }
      fetch('/api/c22-pay/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Never throw from telemetry
    }
  }

  function markDialogOpen(dlg, entry) {
    if (!dlg) return;
    const e = entry || activeEntry || 'unknown';
    activeEntry = e;
    dialogOpenTimes.set(dlg, { entry: e, openedAt: Date.now() });
    trackCarUi('entry_open', e);
  }

  function markDialogClose(dlg) {
    if (!dlg) return;
    const rec = dialogOpenTimes.get(dlg);
    if (!rec) return;
    dialogOpenTimes.delete(dlg);
    trackCarUi('entry_close', rec.entry, Date.now() - rec.openedAt);
  }

  // photoId -> blobUrl (fetched once per photoId, never re-downloaded)
  const photoBlobMap = new Map();
  // photoId -> pending Promise<string>
  const photoBlobPending = new Map();
  // photoId -> DOM element in #carPhotos
  const photoNodeMap = new Map();
  const removingPhotoIds = new Map();

  async function apiFetch(path, { method = 'GET', body, extraHeaders, timeoutMs = 0, signal } = {}) {
    const headers = { ...(extraHeaders || {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (state.carToken) {
      headers['x-c22-car-token'] = state.carToken;
      headers['Authorization'] = `Bearer ${state.carToken}`;
    }
    const { res, data } = await fetchWithTimeout(fetch, `/api/c22-pay${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      timeoutMs,
      signal,
    });
    if (!res.ok) {
      const err = new Error(data.message || data.error || `请求失败 (${res.status})`);
      err.status = res.status;
      err.code = data.error || '';
      throw err;
    }
    return data;
  }

  function pruneDeletedPhotos(activeIds) {
    for (const [pid, blobUrl] of photoBlobMap.entries()) {
      if (!activeIds.has(pid)) {
        if (blobUrl && blobUrl.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(blobUrl);
          } catch {
            // Ignore revoke errors
          }
        }
        photoBlobMap.delete(pid);
      }
    }
    for (const [pid, node] of photoNodeMap.entries()) {
      if (!activeIds.has(pid)) {
        node.remove();
        photoNodeMap.delete(pid);
      }
    }
  }

  async function getOrFetchPhotoBlobUrl(photo) {
    const pid = getPhotoId(photo);
    const src = (photo && (photo.signedUrl || photo.url || photo.src)) || '';
    if (!pid) return src;
    if (photoBlobMap.has(pid)) {
      return photoBlobMap.get(pid);
    }
    if (photoBlobPending.has(pid)) {
      return photoBlobPending.get(pid);
    }
    if (!src) return '';

    const task = (async () => {
      try {
        const resp = await fetch(src, { mode: 'cors' });
        if (!resp.ok) throw new Error('cors_fetch_failed');
        const blob = await resp.blob();
        const blobUrl = URL.createObjectURL(blob);
        photoBlobMap.set(pid, blobUrl);
        return blobUrl;
      } catch {
        return src;
      } finally {
        photoBlobPending.delete(pid);
      }
    })();

    photoBlobPending.set(pid, task);
    return task;
  }

  async function syncPhotosToTree(photos, { force = false } = {}) {
    const list = Array.isArray(photos) ? photos : [];
    const photoSig = list.map((p) => getPhotoId(p)).join('|');
    if (!force && photoSig === lastTreePhotoSig) {
      return;
    }

    const epoch = ++syncEpoch;
    const cards = [];
    for (const p of list) {
      const pid = getPhotoId(p);
      const url = await getOrFetchPhotoBlobUrl(p);
      if (epoch !== syncEpoch) return;
      if (!url) continue;
      cards.push({
        id: pid,
        photoId: pid,
        src: url,
        url,
        placement: p.placement || 'auto',
      });
    }

    if (epoch !== syncEpoch) return;
    try {
      if (
        frame &&
        frame.contentWindow &&
        frame.contentWindow.wpFresh &&
        typeof frame.contentWindow.wpFresh.photos === 'function'
      ) {
        if (typeof frame.contentWindow.wpFresh.albumInventory === 'function') {
          frame.contentWindow.wpFresh.albumInventory(cards.length);
        }
        frame.contentWindow.wpFresh.photos(cards);
        lastTreePhotoSig = photoSig;
      }
    } catch {
      // Scene iframe may still be booting; next poll or load will retry
    }
  }

  async function removeCarPhoto(pid, btn) {
    if (String(pid || '').startsWith(LOCAL_PHOTO_PREFIX)) {
      state.photos = (Array.isArray(state.photos) ? state.photos : []).filter(
        (p) => getPhotoId(p) !== pid
      );
      state.count = state.photos.length;
      writeLocalPhotoStore(state.photos);
      renderAlbumUI();
      void syncPhotosToTree(state.photos, { force: true });
      return;
    }
    const now = Date.now();
    const existingUntil = removingPhotoIds.get(pid) || 0;
    if (!pid || existingUntil > now) return;
    removingPhotoIds.set(pid, now + 60000);
    if (btn) btn.disabled = true;
    carStatus.textContent = '';
    try {
      const phoneToken = extractPhoneTokenFromUrl(state.uploadUrl || state.pairUrl || '');
      await apiFetch('/photo/remove', {
        method: 'POST',
        extraHeaders: phoneToken ? { 'x-c22-phone-token': phoneToken } : undefined,
        body: {
          photoId: pid,
          ...(state.carToken ? { carToken: state.carToken } : {}),
          ...(phoneToken ? { phoneToken } : {}),
        },
      });
      removingPhotoIds.set(pid, Date.now() + 5000);
      state.photos = (Array.isArray(state.photos) ? state.photos : []).filter(
        (p) => getPhotoId(p) !== pid
      );
      state.count = state.photos.length;
      renderAlbumUI();
      void syncPhotosToTree(state.photos, { force: true });
    } catch (err) {
      removingPhotoIds.delete(pid);
      if (btn) btn.disabled = false;
      carStatus.textContent = (err && err.message) || '删除照片失败，请稍后重试';
    }
  }

  function renderPhotoGrid(photos, canUpload) {
    const list = Array.isArray(photos) ? photos : [];
    const photoSig = list.map((p) => getPhotoId(p)).join('|');
    const gridSig = `${photoSig}:${state.permanent ? 1 : 0}:${canUpload ? 1 : 0}`;
    if (gridSig === lastGridSig) {
      return;
    }
    lastGridSig = gridSig;

    const activeIds = new Set(list.map((p) => getPhotoId(p)).filter(Boolean));
    pruneDeletedPhotos(activeIds);

    for (const p of list) {
      const pid = getPhotoId(p);
      if (!pid) continue;
      let item = photoNodeMap.get(pid);
      if (!item) {
        item = document.createElement('div');
        item.className = 'album-item';
        item.dataset.photoId = pid;

        const tile = document.createElement('div');
        tile.className = 'v14-tile';

        const img = document.createElement('img');
        img.alt = '树上的照片';
        img.loading = 'lazy';
        const cachedUrl = photoBlobMap.get(pid);
        if (cachedUrl) {
          img.src = cachedUrl;
        } else {
          void getOrFetchPhotoBlobUrl(p).then((url) => {
            if (url && img.src !== url) img.src = url;
          });
        }

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'remove-mark';
        delBtn.setAttribute('aria-label', '删除照片');
        delBtn.innerHTML =
          '<span class="c26-rm-badge" aria-hidden="true">' +
          '<svg width="13" height="13" viewBox="0 0 16 16" fill="none">' +
          '<path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
          '</svg></span>';
        delBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          void removeCarPhoto(pid, delBtn);
        });

        tile.appendChild(img);
        item.appendChild(tile);
        item.appendChild(delBtn);
        photoNodeMap.set(pid, item);
      }
      if (item.parentNode !== carPhotos) {
        carPhotos.insertBefore(item, carUpload);
      }
    }

    // Ensure carUpload is always the last child and visibility matches state
    if (carUpload.parentNode !== carPhotos || carPhotos.lastElementChild !== carUpload) {
      carPhotos.appendChild(carUpload);
    }
    const soldOut = !state.permanent && !canUpload;
    const hideUpload = state.permanent && !canUpload;
    carUpload.hidden = hideUpload;
    if (!hideUpload) {
      const tileLabel = soldOut ? '升级扩容' : state.permanent ? '继续上传' : '本机上传';
      let plusEl = carUpload.querySelector('.c26-add-plus');
      let labelEl = carUpload.querySelector('.c26-add-label');
      if (!plusEl || !labelEl) {
        plusEl = document.createElement('span');
        plusEl.className = 'c26-add-plus';
        plusEl.setAttribute('aria-hidden', 'true');
        plusEl.textContent = '＋';
        labelEl = document.createElement('span');
        labelEl.className = 'c26-add-label';
        carUpload.replaceChildren(plusEl, labelEl);
      }
      if (labelEl.textContent !== tileLabel) {
        labelEl.textContent = tileLabel;
      }
      carUpload.setAttribute('aria-label', soldOut ? '升级相册（免费已满）' : state.permanent ? '继续上传照片' : '本机上传照片');
    }
  }

  function getUploadDrawerLabelText() {
    return state.permanent ? '上传照片' : '免费上传照片';
  }

  function updateInjectedUploadButton(doc) {
    if (!doc) return;
    const labelEl = doc.querySelector('[data-c26-upload-label="1"]');
    const next = getUploadDrawerLabelText();
    if (labelEl && labelEl.textContent !== next) {
      labelEl.textContent = next;
    }
  }

  function setTemplateGuideVisible(visible) {
    if (!templateUploadGuide) return;
    const sheetOpen = Boolean(c26WechatPaySheet && !c26WechatPaySheet.hidden);
    const planOpen = Boolean(planIntroDialog && planIntroDialog.open);
    const trustOpen = Boolean(trustDialog && trustDialog.open);
    const show = Boolean(visible) && !carDialog.open && !quoteDialog.open && !recoverDialog.open && !planOpen && !trustOpen && !sheetOpen;
    templateUploadGuide.classList.toggle('is-visible', show);
    templateUploadGuide.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function clearSceneFocusAndHideGuide() {
    setTemplateGuideVisible(false);
    try {
      if (frame && frame.contentWindow && typeof frame.contentWindow.__c26ClearFocus === 'function') {
        frame.contentWindow.__c26ClearFocus();
      }
    } catch {
      // Ignore cross-frame error
    }
  }

  function computeEveCountdown(nowMs = Date.now()) {
    const bjOffsetMs = 8 * 3600 * 1000;
    const bjNow = new Date(nowMs + bjOffsetMs);
    const year = bjNow.getUTCFullYear();
    const eveStart = Date.UTC(year, 11, 24, 0, 0, 0) - bjOffsetMs;
    const xmasEnd = Date.UTC(year, 11, 26, 0, 0, 0) - bjOffsetMs;
    if (nowMs >= eveStart && nowMs < xmasEnd) {
      return {
        arrived: true,
        label: '平安夜已至 · 此刻点亮永久回忆',
        timer: '',
      };
    }
    const targetMs = nowMs < eveStart ? eveStart : Date.UTC(year + 1, 11, 24, 0, 0, 0) - bjOffsetMs;
    const totalSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad2 = (n) => String(n).padStart(2, '0');
    return {
      arrived: false,
      label: '距平安夜亮起还剩',
      timer: `${pad2(days)}天 ${pad2(hours)}时 ${pad2(mins)}分 ${pad2(secs)}秒`,
    };
  }

  function renderEveCountdown() {
    if (!eveCountdownNodes.length) return;
    const info = computeEveCountdown();
    for (const box of eveCountdownNodes) {
      const labelEl = box.querySelector('[data-eve-label]');
      const timerEl = box.querySelector('[data-eve-timer]');
      if (labelEl && labelEl.textContent !== info.label) labelEl.textContent = info.label;
      if (timerEl && timerEl.textContent !== info.timer) timerEl.textContent = info.timer;
    }
  }

  function syncEveCountdownTimer() {
    const active = Boolean(
      (planIntroDialog && planIntroDialog.open) ||
      (quoteDialog && quoteDialog.open)
    );
    if (active) {
      renderEveCountdown();
      if (!eveCountdownTimer) {
        eveCountdownTimer = setInterval(renderEveCountdown, 1000);
      }
    } else if (eveCountdownTimer) {
      clearInterval(eveCountdownTimer);
      eveCountdownTimer = null;
    }
  }

  function setTrustSupportExpanded(expanded) {
    if (!trustSupportCard || !trustSupportToggle) return;
    const open = Boolean(expanded);
    trustSupportCard.classList.toggle('is-open', open);
    trustSupportCard.setAttribute('aria-hidden', open ? 'false' : 'true');
    trustSupportToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    trustSupportToggle.textContent = open ? '收起客服二维码' : '联系专属客服';
    if (open) {
      requestAnimationFrame(() => {
        trustSupportCard.scrollIntoView({ behavior: 'smooth', block: 'end' });
      });
    }
  }

  function openTrustDialog() {
    if (!trustDialog) return;
    setTemplateGuideVisible(false);
    setTrustSupportExpanded(false);
    if (!trustDialog.open) trustDialog.showModal();
    syncSceneBusyState();
  }

  function updateCarSaveDirectLitState(count) {
    if (!carSaveDirect) return;
    const shouldLit = count >= 1 && !state.permanent;
    const crossedFromZero = prevPhotoCount === 0 && count >= 1;
    carSaveDirect.classList.toggle('is-lit', shouldLit);
    if (shouldLit && crossedFromZero) {
      carSaveDirect.classList.remove('is-igniting');
      void carSaveDirect.offsetWidth;
      carSaveDirect.classList.add('is-igniting');
      if (igniteTimer) clearTimeout(igniteTimer);
      igniteTimer = setTimeout(() => {
        carSaveDirect.classList.remove('is-igniting');
        igniteTimer = null;
      }, 1500);
    } else if (!shouldLit) {
      carSaveDirect.classList.remove('is-igniting');
      if (igniteTimer) {
        clearTimeout(igniteTimer);
        igniteTimer = null;
      }
    }
    prevPhotoCount = count;
  }

  function renderAlbumUI() {
    const limit = state.photoLimit || (state.permanent ? 35 : FREE_PHOTO_LIMIT);
    const list = Array.isArray(state.photos) ? state.photos : [];
    const count = list.length;
    const canUpload = count < limit;

    carSaveDirect.hidden = Boolean(state.permanent) || !sceneEntered || innerOverlayOpen;
    updateCarSaveDirectLitState(count);
    carCount.textContent = state.permanent
      ? `${count}/${limit}，已永久保存`
      : `${count}/${limit}，试看中`;
    const isCarDesktop = detectClientEnv() === 'car_desktop';
    const albumCopy = formatCarAlbumCopy({
      count,
      permanent: Boolean(state.permanent),
      isCarDesktop,
    });
    carPhotoHeading.textContent = albumCopy.heading;

    const strong = document.createElement('strong');
    const note = document.createElement('p');
    if (carPlan) {
      carPlan.classList.toggle('is-permanent', Boolean(state.permanent));
    }
    if (state.permanent) {
      strong.className = 'c26-perm-title';
      strong.textContent =
        state.promotionPending > 0
          ? '✓ 付款成功 · 照片正在转入永久保存…'
          : '✓ 已升级永久相册';
      note.className = 'c26-perm-desc';
      note.textContent = '已自动绑定这台车，平安夜打开 wrapplay.com 自动亮起，无需重复上传。';
      carUpgrade.hidden = true;
      if (carPreviewActions) carPreviewActions.hidden = !canUpload;
      if (carContinueUpload) {
        carContinueUpload.hidden = !canUpload;
        carContinueUpload.textContent = '扫码继续传图';
      }
    } else {
      strong.textContent = '平安夜点亮计划';
      note.textContent =
        '永久留住所有照片，平安夜打开网页自动亮起。并可上传35张照片，网页永久打开即看，无需重复上传。';
      carUpgrade.hidden = false;
      if (carPreviewActions) carPreviewActions.hidden = false;
      if (carContinueUpload) carContinueUpload.hidden = true;
    }
    planCopy.replaceChildren(strong, note);
    carUpgrade.textContent = '升级相册';

    renderPhotoGrid(list, canUpload);
    try {
      if (frame && frame.contentDocument) {
        updateInjectedUploadButton(frame.contentDocument);
      }
    } catch {
      // Ignore cross-frame error
    }
  }

  const LOCAL_PHOTO_KEY = 'wrapplay.c22.local-photos.v1';
  const LOCAL_PHOTO_PREFIX = 'local-';
  const localPhotoInput = document.createElement('input');
  localPhotoInput.type = 'file';
  localPhotoInput.accept = 'image/*';
  localPhotoInput.multiple = true;
  localPhotoInput.hidden = true;
  localPhotoInput.id = 'wpLocalPhotoInput';
  document.body.appendChild(localPhotoInput);

  const isLocalPhoto = (p) => String(getPhotoId(p) || '').startsWith(LOCAL_PHOTO_PREFIX);

  function readLocalPhotoStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_PHOTO_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((p) => p && p.url) : [];
    } catch {
      return [];
    }
  }

  function writeLocalPhotoStore(list) {
    try {
      localStorage.setItem(LOCAL_PHOTO_KEY, JSON.stringify((list || []).filter(isLocalPhoto)));
    } catch {
      // Quota or privacy mode: photos still work for this session.
    }
  }

  function mergeLocalPhotos(list) {
    const seen = new Set();
    return [...(Array.isArray(list) ? list : []), ...readLocalPhotoStore()].filter((p) => {
      const id = getPhotoId(p);
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  function compressPhoto(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const max = 1200;
          const w = img.naturalWidth || 1;
          const h = img.naturalHeight || 1;
          const scale = Math.min(1, max / Math.max(w, h));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('image_decode_failed'));
      };
      img.src = url;
    });
  }

  async function addLocalPhotos(files) {
    const limit = state.photoLimit || (state.permanent ? 35 : FREE_PHOTO_LIMIT);
    const current = Array.isArray(state.photos) ? state.photos : [];
    const room = Math.max(0, limit - current.length);
    if (!room) {
      showCarToast('本机试看最多 5 张照片');
      return;
    }
    const picked = Array.from(files || []).slice(0, room);
    if (!picked.length) return;
    carStatus.textContent = '正在处理照片…';
    const added = [];
    for (let i = 0; i < picked.length; i++) {
      try {
        const url = await compressPhoto(picked[i]);
        const id = LOCAL_PHOTO_PREFIX + Date.now() + '-' + i;
        added.push({
          id,
          photoId: id,
          url,
          src: url,
          placement: 'auto',
          local: true,
          name: picked[i].name || '',
        });
      } catch {
        // Unsupported format (for example HEIC in some browsers): skip it.
      }
    }
    if (!added.length) {
      carStatus.textContent = '照片读取失败，请换一张试试';
      return;
    }
    state.photos = [...current, ...added];
    state.count = state.photos.length;
    writeLocalPhotoStore(state.photos);
    carStatus.textContent = '';
    renderAlbumUI();
    void syncPhotosToTree(state.photos, { force: true });
    showCarToast(`已从本机添加 ${added.length} 张照片`);
  }

  function restoreLocalPhotos() {
    const local = readLocalPhotoStore();
    if (!local.length) return;
    const current = Array.isArray(state.photos) ? state.photos : [];
    const ids = new Set(current.map(getPhotoId));
    const missing = local.filter((p) => !ids.has(getPhotoId(p)));
    if (!missing.length) return;
    state.photos = [...current, ...missing];
    state.count = state.photos.length;
    renderAlbumUI();
    void syncPhotosToTree(state.photos, { force: true });
  }

  function openLocalPicker() {
    localPhotoInput.click();
  }

  localPhotoInput.addEventListener('change', () => {
    const files = Array.from(localPhotoInput.files || []);
    localPhotoInput.value = '';
    if (files.length) void addLocalPhotos(files);
  });

  window.wpLocalAlbum = {
    add: addLocalPhotos,
    restore: restoreLocalPhotos,
    read: readLocalPhotoStore,
  };

  function updateJoinedCount(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num <= 0) return;
    const count = Math.floor(num);
    state.joinedCount = count;
    const formatted = count.toLocaleString('zh-CN');
    for (const el of joinedNumNodes) {
      if (el.textContent !== formatted) el.textContent = formatted;
    }
    for (const pill of joinedPillNodes) {
      if (pill === quoteJoinedPill) {
        pill.hidden = lastIntent !== 'buy';
      } else {
        pill.hidden = false;
      }
    }
  }

  async function fetchJoinedCountFallback() {
    if (state.joinedCount > 0) return;
    try {
      const res = await apiFetch('/stats/joined', { method: 'GET' });
      if (res && typeof res === 'object') {
        updateJoinedCount(res.joinedCount ?? res.count);
      }
    } catch {
      // Ignore stats fallback errors
    }
  }

  let lightStorage;
  try { lightStorage = window.localStorage; } catch {}
  function syncLighting(rights) {
    if (!inlineActive) return;
    try { frame?.contentWindow?.WPC22Visual?.applyLightingRights?.(rights); } catch {}
  }
  const lights = createLightingPolicy({enabled:!!inlineActive,storage:lightStorage,onChange:syncLighting});
  function readInlineUploadUrl(){
    if(state.permanent || !state.treeId || !state.carToken)return '';
    return safeUploadUrl(state.uploadUrl,location.origin)||safeUploadUrl(state.pairUrl,location.origin);
  }
  function prepareInlineUpload({ force = false } = {}){
    if(lightingPreparePromise && !force)return lightingPreparePromise;
    const startedTree=state.treeId;
    const gate = force ? Promise.resolve() : Promise.resolve(bootReady);
    const task=gate.then(async ()=>{
      if(startedTree&&state.treeId!==startedTree)return '';
      const cached=readInlineUploadUrl();
      if((cached&&!force)||state.permanent)return cached;
      try{
        const joinedInflight = Boolean(carInitGuard.inflight);
        try{
          await runCarInit();
        }catch(err){
          if(force && joinedInflight && err && err.code === 'TIMEOUT'){
            await runCarInit();
          }else{
            throw err;
          }
        }
        if(startedTree&&state.treeId!==startedTree)return '';
        return readInlineUploadUrl();
      }catch{
        return '';
      }
    }).finally(()=>{if(lightingPreparePromise===task)lightingPreparePromise=undefined;});
    lightingPreparePromise=task;
    return task;
  }
  const inlineQr = inlineActive ? createInlineQr({
    origin:window.location.origin,
    readUrl:readInlineUploadUrl,
    prepareUrl:prepareInlineUpload,
    timeoutMs:10000,
    clear:()=>inlineSlot.replaceChildren(),
    render:(url)=>{
      const mount=document.createElement('div');
      mount.className='wp-plan-inline-qr-code';
      inlineSlot.replaceChildren(mount);
      // Its built-in timer stops if this dedicated child is detached.
      renderLocalQr(mount,url);
      retryPlanCode.hidden=true;
      inlineStatus.textContent='微信 / 相机扫码 · 一次可选 5 张';
      setTimeout(()=>{if(mount.isConnected&&!mount.querySelector('svg')){inlineStatus.textContent='二维码尚未加载';retryPlanCode.hidden=false;}},2200);
    },
    loading:()=>{retryPlanCode.hidden=true;inlineStatus.textContent='正在准备二维码…';},
    failure:(reason)=>{inlineStatus.textContent=reason==='timeout'?'二维码准备超时，请点击重试':'二维码暂未就绪，请点击重试';retryPlanCode.hidden=false;}
  }) : null;

  retryPlanCode?.addEventListener('click',()=>{retryPlanCode.hidden=true;lightingPreparePromise=undefined;inlineQr.close();void inlineQr.show({force:true});});
  const carInitGuard = createCarInitGuard({
    readToken: () => state.carToken,
    loadInitialToken: loadInitialCarToken,
    onInitialToken: (token) => {
      if (token && !state.carToken) state.carToken = token;
    },
    timeoutMs: 10000,
    initRequest: (token, { timeoutMs = 10000, signal } = {}) =>
      apiFetch('/car/init', {
        method: 'POST',
        body: token ? { carToken: token } : {},
        timeoutMs,
        signal,
      }),
    isExpiredError: isRevokedOrExpiredError,
    resetBeforeRebuild: clearLocalTreeState,
    applyState: (data, opts) => applyState(data, opts),
  });
  const runCarInit = carInitGuard.runCarInit;
  const nextEpoch = carInitGuard.nextEpoch;
  const isStaleEpoch = carInitGuard.isStaleEpoch;

  function applyState(data, opts = {}) {
    if (!data || typeof data !== 'object') return false;
    if (isStaleEpoch(opts?.epoch)) return false;
    const wasPermanent = state.permanent;
    const wasPromotionPending = state.promotionPending;
    if (data.joinedCount !== undefined) updateJoinedCount(data.joinedCount);
    if (data.treeId) {
      if (state.treeId && data.treeId !== state.treeId) {
        nextEpoch();
        if (inlineActive) {
          inlineQr.close();
          if(planIntroDialog.open)planIntroDialog.close();
          state.uploadUrl = '';
          state.pairUrl = '';
          meteorIntent.clear();
          lights.clear();
        }
      }
      state.treeId = data.treeId;
    }
    if (typeof data.permanent === 'boolean') state.permanent = data.permanent;
    if (Number.isFinite(Number(data.promotionPending))) {
      state.promotionPending = Math.max(0, Number(data.promotionPending));
    } else if (!state.permanent) {
      state.promotionPending = 0;
    }
    if (data.carToken) state.carToken = data.carToken;
    if (state.carToken) {
      if (state.permanent) {
        clearSessionCarToken();
        void savePersistedCarToken(state.carToken);
      } else {
        saveSessionCarToken(state.carToken);
      }
    }
    if (Number.isFinite(Number(data.photoLimit))) state.photoLimit = Number(data.photoLimit);
    if (data.recoveryCode) state.recoveryCode = data.recoveryCode;
    if (data.uploadUrl) state.uploadUrl = data.uploadUrl;
    if (data.pairUrl) state.pairUrl = data.pairUrl;
    if (Array.isArray(data.photos)) {
      if (removingPhotoIds.size) {
        const now = Date.now();
        for (const [id, until] of removingPhotoIds.entries()) {
          if (until <= now) removingPhotoIds.delete(id);
        }
      }
      state.photos = removingPhotoIds.size
        ? data.photos.filter((p) => !removingPhotoIds.has(getPhotoId(p)))
        : data.photos;
      state.photos = mergeLocalPhotos(state.photos);
      state.count = state.photos.length;
    } else if (Number.isFinite(Number(data.count))) {
      state.count = Number(data.count);
    }

    if (inlineActive && state.treeId && state.carToken) {

      lights.applyAuthority(data,{treeId:state.treeId});
      if(meteorIntent.consume({treeId:data.treeId,permanent:data.permanent,open:quoteDialog.open,mode:lastIntent})){
        // Opening this DOM payment dialog never unmounts the underlying decor drawer.
        lights.setMeteor(true);
        quoteDialog.close();
        requestAnimationFrame(()=>{try{frame.contentDocument.querySelector('[data-wp-meteor]')?.focus({preventScroll:true});}catch{}});
      }
      if (planIntroDialog.open && (state.permanent || lights.state.earned)) {
        planIntroDialog.close();
        if(revealFromSettings){try{frame.contentWindow.WPC22Visual?.revealLitStar?.();}catch{}revealFromSettings=false;}
        // Return directly to the live tree; do not cover the reward with another dialog.
      } else if (planIntroDialog.open && detectClientEnv()==='car_desktop') inlineQr.refresh();
    }
    renderAlbumUI();
    void syncPhotosToTree(state.photos);

    if (quoteDialog.open) {
      if (
        lastIntent === 'upload' &&
        state.photos.some((p) => !initialPhotoIds.has(getPhotoId(p)))
      ) {
        quoteDialog.close();
      } else if (lastIntent === 'buy' && state.permanent) {
        quoteDialog.close();
      }
    }

    if (state.permanent && state.promotionPending > 0) {
      if (quoteDialog.open) quoteDialog.close();
      carStatus.textContent = '';
    } else if ((!wasPermanent || wasPromotionPending > 0) && state.permanent) {
      if (quoteDialog.open) quoteDialog.close();
      carStatus.textContent = '';
    }
  }

  function openAlbumDialog(entry) {
    setTemplateGuideVisible(false);
    carStatus.textContent = '';
    if (!carDialog.open) {
      carDialog.showModal();
      markDialogOpen(carDialog, entry || 'album_btn');
    }
    syncSceneBusyState();
  }

  async function ensureUploadUrl() {
    let targetUrl = state.uploadUrl || state.pairUrl;
    if (targetUrl && state.carToken) return targetUrl;
    try {
      await runCarInit();
    } catch {
      // Ignore retry error; caller handles empty URL
    }
    return state.uploadUrl || state.pairUrl || '';
  }

  async function refreshCarStatus() {
    if (carInitGuard.inflight) {
      try {
        await carInitGuard.inflight;
      } catch {
        // Fall through
      }
      if ((state.uploadUrl || state.pairUrl || state.permanent) && state.carToken) {
        return null;
      }
    }
    if (state.carToken) {
      const reqEpoch = carInitGuard.epoch;
      try {
        const res = await apiFetch('/car/status', { method: 'GET', timeoutMs: 10000 });
        if (isStaleEpoch(reqEpoch)) return null;
        applyState(res, { epoch: reqEpoch });
        if (state.uploadUrl || state.pairUrl || state.permanent) {
          return res;
        }
      } catch {
        // Fall through to ensureUploadUrl()
      }
    }
    await ensureUploadUrl();
    return null;
  }

  async function handleUploadIntent() {
    setTemplateGuideVisible(false);
    const env = detectClientEnv();
    if (env === 'mobile_browser' || env === 'wechat') {
      const targetUrl = await ensureUploadUrl();
      if (targetUrl) {
        window.location.href = targetUrl;
      } else {
        carStatus.textContent = '正在准备相册链接，请稍候重试。';
      }
      return;
    }
    await openUploadQuoteDialog();
  }

  async function openUploadQuoteDialog(entry) {
    const myGen = ++quoteDialogGen;
    setTemplateGuideVisible(false);
    lastIntent = 'upload';
    initialPhotoIds = new Set(state.photos.map((p) => getPhotoId(p)));
    if (quoteEveCountdown) quoteEveCountdown.hidden = true;
    if (quoteTrustFooter) quoteTrustFooter.hidden = true;
    if (quoteJoinedPill) quoteJoinedPill.hidden = true;
    quoteTitle.textContent = '手机扫码上传照片';
    quoteDesc.hidden = false;
    if (wpCarPayBenefits) wpCarPayBenefits.hidden = true;
    quoteDesc.textContent = '扫码直达这棵树，可继续添加照片。';
    spendBtn.textContent = '重新生成二维码';
    spendBtn.hidden = true;
    ticket.replaceChildren();

    let targetUrl = (state.carToken && (state.uploadUrl || state.pairUrl)) || '';
    if (!targetUrl) {
      quoteStatus.textContent = '正在准备二维码…';
      if (!quoteDialog.open) {
        quoteDialog.showModal();
        markDialogOpen(quoteDialog, entry || activeEntry || 'album_plus');
      }
      syncSceneBusyState();
      syncEveCountdownTimer();
      await refreshCarStatus();
      if (myGen !== quoteDialogGen || !quoteDialog.open || lastIntent !== 'upload') return;
      targetUrl = state.uploadUrl || state.pairUrl || '';
    }

    ticket.replaceChildren();
    if (!targetUrl) {
      quoteStatus.textContent = '二维码暂未就绪，请重试。';
      spendBtn.hidden = false;
    } else {
      renderLocalQr(ticket, targetUrl);
      quoteStatus.textContent = '请使用手机扫一扫。';
      spendBtn.hidden = true;
    }
    if (!quoteDialog.open) {
      quoteDialog.showModal();
      markDialogOpen(quoteDialog, entry || activeEntry || 'album_plus');
    }
    syncSceneBusyState();
    syncEveCountdownTimer();
  }

  async function openWechatPayGuide() {
    setTemplateGuideVisible(false);
    if (carDialog.open) carDialog.close();
    if (planIntroDialog && planIntroDialog.open) planIntroDialog.close();
    if (quoteDialog.open) quoteDialog.close();

    try {
      if (!state.carToken) {
        await ensureUploadUrl();
      }
      const targetUrl = state.uploadUrl || state.pairUrl || '';
      const phoneToken = extractPhoneTokenFromUrl(targetUrl);
      const res = await apiFetch('/handoff/create', {
        method: 'POST',
        body: {
          ...(state.carToken ? { carToken: state.carToken } : {}),
          ...(phoneToken ? { phoneToken } : {}),
        },
      });
      const handoff = (res && (res.handoff || res.handoffToken || res.ticket)) || '';
      if (handoff) {
        window.location.href = '/c22-pay/?handoff=' + encodeURIComponent(handoff) + '&autopay=1';
        return;
      }
    } catch {
      // Fallback to showing in-page WeChat guide sheet
    }
    if (c26WechatPaySheet) {
      c26WechatPaySheet.hidden = false;
      syncSceneBusyState();
    }
  }

  function renderBuyQuoteStatus() {
    const mainLine = document.createElement('span');
    mainLine.className = 'c26-quote-pay-main';
    mainLine.textContent = '微信 / 支付宝扫码支付 ¥9.90';
    const subLine = document.createElement('span');
    subLine.className = 'c26-quote-pay-sub';
    subLine.textContent = '扫码后确认付款 · 付完车机同步解锁';
    quoteStatus.replaceChildren(mainLine, subLine);
  }

  async function openBuyQuoteDialog(entry) {
    const myGen = ++quoteDialogGen;
    if(entry && entry!=='decor_meteor_locked')meteorIntent.clear();
    const scopedMeteor=entry==='decor_meteor_locked';
    setTemplateGuideVisible(false);
    const env = detectClientEnv();

    if (state.permanent) {
      if (quoteDialog.open) quoteDialog.close();
      openAlbumDialog();
      return;
    }

    if (env === 'wechat' || env === 'mobile_browser') {
      let targetUrl = state.uploadUrl || state.pairUrl || '';
      if (!targetUrl) {
        await refreshCarStatus();
        if (myGen !== quoteDialogGen) return;
        if (state.permanent) {
          openAlbumDialog();
          return;
        }
        targetUrl = state.uploadUrl || state.pairUrl || '';
      }
      const dualPayUrl = buildCarDualPayUrl(targetUrl);
      if (dualPayUrl) {
        window.location.href = dualPayUrl;
        return;
      }
      if (env === 'wechat') {
        await openWechatPayGuide();
        return;
      }
    }

    lastIntent = 'buy';
    initialPhotoIds = new Set(state.photos.map((p) => getPhotoId(p)));
    if (quoteEveCountdown) quoteEveCountdown.hidden = false;
    if (quoteTrustFooter) quoteTrustFooter.hidden = false;
    if (quoteJoinedPill) quoteJoinedPill.hidden = !(state.joinedCount > 0);
    quoteTitle.textContent = '平安夜点亮计划';
    quoteDesc.hidden = Boolean(wpCarPayBenefits);
    if (wpCarPayBenefits) wpCarPayBenefits.hidden = false;
    quoteDesc.textContent = '永久留住树上全部照片并扩容至 35 张，平安夜打开自动亮起。';
    spendBtn.textContent = '重新生成二维码';
    spendBtn.hidden = true;
    ticket.replaceChildren();

    let targetUrl = state.uploadUrl || state.pairUrl || '';
    if (!targetUrl) {
      quoteStatus.textContent = '正在准备付款码…';
      if (!quoteDialog.open) {
        quoteDialog.showModal();
        markDialogOpen(quoteDialog, entry || activeEntry || 'bottom_left_plan');
      }
      syncSceneBusyState();
      syncEveCountdownTimer();
      await refreshCarStatus();
      if (myGen !== quoteDialogGen || !quoteDialog.open) return;
      if(scopedMeteor&&!meteorIntent.active)return;
      if (state.permanent) {
        if (quoteDialog.open) quoteDialog.close();
        openAlbumDialog();
        return;
      }
      targetUrl = state.uploadUrl || state.pairUrl || '';
    }

    const dualPayUrl = buildCarDualPayUrl(targetUrl);
    ticket.replaceChildren();
    if (dualPayUrl) {
      renderLocalQr(ticket, dualPayUrl);
      renderBuyQuoteStatus();
      spendBtn.hidden = true;
    } else {
      quoteStatus.textContent = '二维码暂不可用，请重试。';
      spendBtn.hidden = false;
    }

    if (!quoteDialog.open) {
      quoteDialog.showModal();
      markDialogOpen(quoteDialog, entry || activeEntry || 'bottom_left_plan');
    }
    syncSceneBusyState();
    syncEveCountdownTimer();
  }

  function handlePlanDirectClick(opts = {}) {
    setTemplateGuideVisible(false);
    const fromSettings = Boolean(revealFromSettings || (opts && opts.fromSettings === true));
    activeEntry = fromSettings ? 'decor_star_locked' : 'bottom_left_plan';
    const count = Array.isArray(state.photos) ? state.photos.length : state.count;
    const action = decidePlanDirectAction({
      count,
      permanent: Boolean(state.permanent),
      fromSettings,
      hasPlanIntro: Boolean(planIntroDialog),
    });
    if (action === 'album') {
      openAlbumDialog(activeEntry);
      return;
    }
    if (action === 'plan_intro' && planIntroDialog) {
      if (!planIntroDialog.open) {
        planIntroDialog.showModal();
        markDialogOpen(planIntroDialog, activeEntry);
        if (inlineActive && detectClientEnv() === 'car_desktop') void inlineQr.show();
      }
      syncSceneBusyState();
      syncEveCountdownTimer();
      return;
    }
    revealFromSettings = false;
    void openBuyQuoteDialog(activeEntry);
  }

  function openRecoverDialog() {
    setTemplateGuideVisible(false);
    recoverStatus.textContent = '';
    carRecoverInput.value = '';
    if (!recoverDialog.open) recoverDialog.showModal();
    syncSceneBusyState();
    setTimeout(() => carRecoverInput.focus(), 50);
  }

  async function submitRecover() {
    const raw = (carRecoverInput.value || '').trim();
    if (!raw) {
      recoverStatus.textContent = '请输入 8 位车机码、微信 / 支付宝商户单号或交易号';
      return;
    }
    carRecoverSubmit.disabled = true;
    recoverStatus.textContent = '正在找回永久相册…';
    try {
      const res = await apiFetch('/car/recover', {
        method: 'POST',
        body: { recoveryCode: raw, code: raw },
      });
      const epoch = nextEpoch();
      lastTreePhotoSig = null;
      lastGridSig = null;
      applyState(res, { epoch });
      recoverDialog.close();
      openAlbumDialog();
      carStatus.textContent = `已恢复永久相册 · 车机码 ${state.recoveryCode || ''}`;
    } catch (err) {
      recoverStatus.textContent = err.message || '未找到对应相册，请检查车机码或订单号';
    } finally {
      carRecoverSubmit.disabled = false;
    }
  }

  async function clearLocalTreeState() {
    syncEpoch += 1;
    removingPhotoIds.clear();
    clearSessionCarToken();
    await clearPersistedCarToken();
    pruneDeletedPhotos(new Set());
    photoBlobPending.clear();
    state.carToken = '';
    state.treeId = '';
    if (inlineActive) { meteorIntent.clear();lights.clear();inlineQr.close(); }
    state.permanent = false;
    state.promotionPending = 0;
    state.photoLimit = FREE_PHOTO_LIMIT;
    state.recoveryCode = '';
    state.uploadUrl = '';
    state.pairUrl = '';
    state.photos = [];
    state.count = 0;
    lastTreePhotoSig = null;
    lastGridSig = null;
    try {
      frame?.contentWindow?.wpFresh?.albumInventory?.(0);
      frame?.contentWindow?.wpFresh?.photos?.([]);
    } catch {
      // Ignore cross-frame error
    }
    renderAlbumUI();
  }

  async function rebuildFreeTree() {
    await runCarInit({ forceNew: true });
  }

  function isRevokedOrExpiredError(err) {
    return Boolean(
      err &&
        (err.status === 401 ||
          err.status === 403 ||
          err.status === 410 ||
          err.code === 'free_tree_expired')
    );
  }

  async function pollStatus() {
    if (document.hidden || !state.carToken || carInitGuard.inflight) return;
    const polledToken = state.carToken, polledTree = state.treeId, reqEpoch = carInitGuard.epoch;
    try {
      const res = await apiFetch('/car/status', { method: 'GET' });
      if (isStaleEpoch(reqEpoch)) return;
      if (inlineActive && (state.carToken !== polledToken || state.treeId !== polledTree)) return;
      applyState(res, { epoch: reqEpoch });
    } catch (err) {
      if (isStaleEpoch(reqEpoch)) return;
      if (inlineActive && (state.carToken !== polledToken || state.treeId !== polledTree)) return;
      if (isRevokedOrExpiredError(err)) {
        try {
          await rebuildFreeTree();
        } catch {
          // Next poll will retry
        }
      }
      // Keep polling resilient
    }
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(pollStatus, CAR_POLL_MS);
  }

  async function boot() {
    try {
      await runCarInit();
      await pollStatus();
    } catch (err) {
      carStatus.textContent = err.message || '初始化失败，请刷新重试';
    }
    if (state.joinedCount <= 0) {
      void fetchJoinedCountFallback();
    }
    startPolling();
  }

  // Event listeners
  if (carOpen) carOpen.addEventListener('click', () => openAlbumDialog('album_btn'));
  if (templateUploadGuide) {
    templateUploadGuide.addEventListener('click', () => {
      clearSceneFocusAndHideGuide();
      openAlbumDialog('template_frame_tap');
    });
  }
  carSaveDirect.addEventListener('click', () => handlePlanDirectClick());
  carUpgrade.addEventListener('click', () => {
    void openBuyQuoteDialog('album_upgrade');
  });
  if (carContinueUpload) {
    carContinueUpload.addEventListener('click', () => {
      activeEntry = 'album_perm_continue';
      openLocalPicker();
    });
  }
  if (planIntroUploadBtn) {
    planIntroUploadBtn.addEventListener('click', () => {
      activeEntry = 'plan_intro_start';
      if (inlineActive) {
        if (detectClientEnv() === 'car_desktop') {void inlineQr.show();return;}
        void prepareInlineUpload().then(raw=>{
          const link=safeUploadUrl(raw,window.location.origin);
          if(link&&planIntroDialog.open)window.location.href=link;
          else inlineStatus.textContent='暂未取得上传链接，请重试。';
        });
        return;
      }
      if (planIntroDialog && planIntroDialog.open) planIntroDialog.close();
      void handleUploadIntent();
    });
  }
  if (planIntroBuyBtn) {
    planIntroBuyBtn.addEventListener('click', () => {
      activeEntry = 'plan_intro_buy';
      if (planIntroDialog && planIntroDialog.open) planIntroDialog.close();
      void openBuyQuoteDialog('plan_intro_buy');
    });
  }
  if (c26WechatPaySheetClose) {
    c26WechatPaySheetClose.addEventListener('click', () => {
      if (c26WechatPaySheet) c26WechatPaySheet.hidden = true;
      syncSceneBusyState();
    });
  }
  if (c26WechatPaySheet) {
    c26WechatPaySheet.addEventListener('click', (ev) => {
      if (ev.target === c26WechatPaySheet) {
        c26WechatPaySheet.hidden = true;
        syncSceneBusyState();
      }
    });
  }
  carUpload.addEventListener('click', () => {
    const limit = state.photoLimit || (state.permanent ? 35 : FREE_PHOTO_LIMIT);
    const count = Array.isArray(state.photos) ? state.photos.length : state.count;
    if (!state.permanent && count >= limit) {
      void openBuyQuoteDialog();
    } else {
      openLocalPicker();
    }
  });
  spendBtn.addEventListener('click', async () => {
    if (spendBtn.disabled) return;
    spendBtn.disabled = true;
    try {
      if (lastIntent === 'buy') {
        await openBuyQuoteDialog('quote_retry');
      } else if (lastIntent === 'upload') {
        await openUploadQuoteDialog('quote_retry');
      }
    } finally {
      spendBtn.disabled = false;
    }
  });
  carRecoverSubmit.addEventListener('click', submitRecover);
  carRecoverInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitRecover();
  });

  for (const dlg of [carDialog, quoteDialog, recoverDialog, planIntroDialog, trustDialog].filter(Boolean)) {
    const closeBtn = dlg.querySelector('.x');
    if (closeBtn) closeBtn.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', syncSceneBusyState);
  }
  carDialog.addEventListener('close', () => {
    markDialogClose(carDialog);
  });
  quoteDialog.addEventListener('close', () => {
    ++quoteDialogGen;
    meteorIntent.clear();
    markDialogClose(quoteDialog);
    lastIntent = null;
    ticket.replaceChildren();
    spendBtn.hidden = true;
    syncEveCountdownTimer();
  });
  if (planIntroDialog) {
    planIntroDialog.addEventListener('close', () => {
      revealFromSettings=false;inlineQr?.close();
      markDialogClose(planIntroDialog);
      syncEveCountdownTimer();
    });
  }
  if (trustDialog) {
    trustDialog.addEventListener('close', () => {
      setTrustSupportExpanded(false);
    });
  }
  if (trustSupportToggle) {
    trustSupportToggle.addEventListener('click', () => {
      const next = !(trustSupportCard && trustSupportCard.classList.contains('is-open'));
      setTrustSupportExpanded(next);
    });
  }
  for (const trigger of document.querySelectorAll('[data-open-trust="1"]')) {
    trigger.addEventListener('click', () => {
      openTrustDialog();
    });
  }

  const boundFrameDocs = new WeakSet();
  const observedFrameDocs = new WeakSet();

  function closeTreeDrawer(doc) {
    if (!doc) return;
    try {
      const closeBtn = doc.querySelector(
        '.panel-close, .drawer-close, [data-panel-close], button[aria-label*="关闭"], button[aria-label*="Close"]'
      );
      if (closeBtn && typeof closeBtn.click === 'function') {
        closeBtn.click();
      } else if (frame && frame.contentWindow) {
        const esc = new frame.contentWindow.KeyboardEvent('keydown', {
          key: 'Escape',
          code: 'Escape',
          bubbles: true,
        });
        doc.dispatchEvent(esc);
        frame.contentWindow.dispatchEvent(esc);
      }
    } catch {
      // Ignore drawer close error
    }
  }

  function ensureTreeDrawerUploadSection(doc) {
    if (!doc) return;
    const panelContent = doc.querySelector('.panel-content');
    if (!panelContent) return;

    const existing = panelContent.querySelector('[data-c26-upload-section="1"]');
    if (existing) {
      updateInjectedUploadButton(doc);
      return;
    }

    const sections = Array.from(panelContent.querySelectorAll('.panel-section'));
    let treeFormsSection = panelContent.querySelector('.wp-tree-forms');
    if (!treeFormsSection) {
      treeFormsSection =
        sections.find((sec) => {
          const h3 = sec.querySelector('h3');
          return h3 && /树的造型/.test(h3.textContent || '');
        }) || null;
    }
    const frameSection =
      sections.find((sec) => {
        const h3 = sec.querySelector('h3');
        return h3 && /相框/.test(h3.textContent || '');
      }) || null;

    if (!treeFormsSection && !frameSection) return;

    const section = doc.createElement('section');
    section.className = 'panel-section wp-view';
    section.setAttribute('data-c26-upload-section', '1');

    const heading = doc.createElement('h3');
    heading.textContent = '上传照片';

    const tracks = doc.createElement('div');
    tracks.className = 'fresh-tracks';

    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-c26-upload-btn', '1');
    btn.style.gridColumn = '1 / -1';
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.justifyContent = 'center';
    btn.style.padding = '10px 14px';
    btn.style.borderColor = 'rgba(228,184,106,.55)';
    btn.style.background =
      'linear-gradient(110deg, rgba(212,175,87,.18), rgba(255,255,255,.04))';
    btn.style.color = '#fff1d7';

    const label = doc.createElement('span');
    label.setAttribute('data-c26-upload-label', '1');
    label.textContent = getUploadDrawerLabelText();

    btn.appendChild(label);
    btn.addEventListener('click', () => {
      closeTreeDrawer(doc);
      clearSceneFocusAndHideGuide();
      openAlbumDialog('top_upload_btn');
    });

    tracks.appendChild(btn);
    section.appendChild(heading);
    section.appendChild(tracks);

    if (treeFormsSection && treeFormsSection.parentNode) {
      treeFormsSection.parentNode.insertBefore(section, treeFormsSection.nextSibling);
    } else if (frameSection && frameSection.parentNode) {
      frameSection.parentNode.insertBefore(section, frameSection);
    }
  }

  function ensureHelpDrawerRecoverFooter(doc) {
    if (!doc) return;
    if (doc.querySelector('[data-c26-help-footer="1"]')) return;
    const privacyLink = doc.querySelector('a[href="/privacy/"]');
    if (!privacyLink || !privacyLink.parentNode) return;

    const parent = privacyLink.parentNode;
    const footer = doc.createElement('div');
    footer.setAttribute('data-c26-help-footer', '1');
    footer.style.cssText =
      'display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;margin:auto auto 0px;';

    privacyLink.style.margin = '0';

    const recoverBtn = doc.createElement('button');
    recoverBtn.type = 'button';
    recoverBtn.setAttribute('data-c26-help-recover', '1');
    recoverBtn.textContent = '没有显示照片？一步找回';
    recoverBtn.style.cssText =
      'display:flex;align-items:center;justify-content:center;min-height:36px;margin:0;width:fit-content;padding:0 14px;background:transparent;border:0;cursor:pointer;font:inherit;font-size:12px;font-weight:400;color:rgb(161,173,179);line-height:18px;text-decoration:underline rgba(135,153,164,0.467);text-underline-offset:3px;';
    recoverBtn.addEventListener('click', () => {
      closeTreeDrawer(doc);
      clearSceneFocusAndHideGuide();
      openRecoverDialog();
    });

    const trustBtn = doc.createElement('button');
    trustBtn.type = 'button';
    trustBtn.setAttribute('data-c26-help-trust', '1');
    trustBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true" style="flex-shrink:0;opacity:0.88;">' +
      '<circle cx="8" cy="8" r="6.75" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M6.25 6.15C6.25 5.18 7.03 4.45 8 4.45C8.97 4.45 9.75 5.18 9.75 6.15C9.75 6.95 9.2 7.42 8.58 7.82C8.16 8.1 8 8.38 8 8.85V9.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/>' +
      '<circle cx="8" cy="11.45" r="0.75" fill="currentColor"/>' +
      '</svg><span>我们如何保障？</span>';
    trustBtn.style.cssText =
      'display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:36px;margin:0;width:fit-content;padding:0 14px;background:transparent;border:0;cursor:pointer;font:inherit;font-size:12px;font-weight:400;color:rgb(161,173,179);line-height:18px;text-decoration:underline rgba(135,153,164,0.467);text-underline-offset:3px;';
    trustBtn.addEventListener('click', () => {
      closeTreeDrawer(doc);
      clearSceneFocusAndHideGuide();
      openTrustDialog();
    });

    parent.appendChild(footer);
    footer.appendChild(privacyLink);
    footer.appendChild(recoverBtn);
    footer.appendChild(trustBtn);
  }

  function syncSceneEnteredState(doc) {
    if (sceneEntered) return;
    try {
      const entered = Boolean(
        frame &&
        frame.contentWindow &&
        frame.contentWindow.wpEntered === true &&
        (!doc || !doc.querySelector('[aria-label="圣诞开场动画"]'))
      );
      if (entered) {
        sceneEntered = true;
        carSaveDirect.hidden = Boolean(state.permanent) || innerOverlayOpen;
      }
    } catch {
      // Ignore cross-frame error
    }
  }

  function observeFrameDrawer(doc) {
    if (!doc || !doc.body || observedFrameDocs.has(doc)) return;
    observedFrameDocs.add(doc);
    syncSceneEnteredState(doc);
    ensureTreeDrawerUploadSection(doc);
    ensureHelpDrawerRecoverFooter(doc);
    if (typeof MutationObserver === 'function') {
      const obs = new MutationObserver(() => {
        syncSceneEnteredState(doc);
        ensureTreeDrawerUploadSection(doc);
        ensureHelpDrawerRecoverFooter(doc);
      });
      obs.observe(doc.body, { childList: true, subtree: true });
    }
    const enterCheckTimer = setInterval(() => {
      syncSceneEnteredState(doc);
      if (sceneEntered) clearInterval(enterCheckTimer);
    }, 250);
  }

  // Listen to scene iframe toolbar "回忆相册" & photo focus events (both CustomEvent and postMessage)
  function attachFrameAlbumListener() {
    try {
      const win = frame && frame.contentWindow;
      const doc = frame && frame.contentDocument;
      if (!win || !doc || !doc.URL || doc.URL === 'about:blank') return;
      if (!boundFrameDocs.has(doc)) {
        boundFrameDocs.add(doc);
        win.addEventListener('fresh:album', () => {
          setTemplateGuideVisible(false);
          openAlbumDialog();
        });
        win.addEventListener('fresh:entered', () => {
          syncSceneEnteredState(win.document);
          void syncPhotosToTree(state.photos, { force: true });
        });
        win.addEventListener('c26:photo-focus', (ev) => {
          const detail = (ev && ev.detail) || {};
          setTemplateGuideVisible(Boolean(detail.open && detail.sample));
        });
        win.addEventListener('c26:photo-focus-pos', (ev) => {
          const detail = (ev && ev.detail) || {};
          if (!templateUploadGuide || !Number.isFinite(detail.xPct) || !Number.isFinite(detail.yPct)) return;
          templateUploadGuide.style.left = `${detail.xPct.toFixed(1)}%`;
          templateUploadGuide.style.top = `${detail.yPct.toFixed(1)}%`;
        });
      }
      observeFrameDrawer(doc);
    } catch {
      // Ignore cross-frame error
    }
  }

  attachFrameAlbumListener();
  frame.addEventListener('load', () => {
    attachFrameAlbumListener();
    syncLighting(lights.state);
    if (state.photos.length) {
      void syncPhotosToTree(state.photos, { force: true });
    }
  });

  window.addEventListener('message', (ev) => {
    if (ev.origin !== window.location.origin) return;
    const d = ev.data;
    if (inlineActive && ev.source === frame?.contentWindow && d?.type === 'wp-c22-lighting-intent') {
      if (d.effect === 'ready') syncLighting(lights.state);
      if (d.effect === 'star' && !lights.setStar(d.enabled === true)) {
        revealFromSettings = true;
        handlePlanDirectClick({ fromSettings: true });
      }
      if (d.effect === 'meteor' && !lights.setMeteor(d.enabled === true)) {
        if (!state.treeId || !state.carToken) {
          showCarToast('正在同步车机状态，请稍候…');
          void refreshCarStatus().then(() => {
            if (!state.treeId || !state.carToken) {
              showCarToast('车机状态暂未同步，请稍后重试');
            }
          });
          return;
        }
        meteorIntent.request(state.treeId);
        void openBuyQuoteDialog('decor_meteor_locked');
      }
      return;
    }
    if (d && d.type === 'c26:inner-overlay') {
      innerOverlayOpen = Boolean(d.open);
      carSaveDirect.hidden = Boolean(state.permanent) || !sceneEntered || innerOverlayOpen;
      return;
    }
    if (d === 'fresh:album' || (d && (d.type === 'fresh:album' || d.action === 'openAlbum'))) {
      openAlbumDialog();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void pollStatus();
  });

  bootReady = boot().then(() => {
    restoreLocalPhotos();
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCarPage);
  } else {
    initCarPage();
  }
}

