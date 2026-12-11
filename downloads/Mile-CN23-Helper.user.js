// ==UserScript==
// @name         Mile CN23 Helper
// @namespace    https://mile.posnew.com/
// @version      0.2.18
// @description  Upload Excel dokumen luar Batam dan proses antrean CN23 otomatis (Firefox / Violentmonkey).
// @author       mile.posnew.com
// @match        https://expos.mile.app/*
// @require      https://mile.posnew.com/downloads/xlsx.full.min.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @run-at       document-idle
// @downloadURL  https://mile.posnew.com/downloads/Mile-CN23-Helper.user.js
// @updateURL    https://mile.posnew.com/downloads/Mile-CN23-Helper.user.js
// ==/UserScript==

(() => {
  'use strict';
  if (document.documentElement.dataset.mileCn23UserscriptLoaded === '0.2.18') return;
  document.documentElement.dataset.mileCn23UserscriptLoaded = '0.2.18';

  const EXTENSION_ID = 'mile-cn23-userscript';
  const TAB_ID = 1;
  const STORAGE_PREFIX = 'mile_cn23_us_';
  const hasGMGet = typeof GM_getValue === 'function';
  const hasGMSet = typeof GM_setValue === 'function';

  async function storageReadKey(key) {
    let raw;
    if (hasGMGet) {
      raw = await Promise.resolve(GM_getValue(key, null));
    } else {
      raw = localStorage.getItem(STORAGE_PREFIX + key);
    }
    if (raw === null || raw === undefined) return undefined;
    if (typeof raw === 'string') {
      try { return JSON.parse(raw); } catch (_) { return raw; }
    }
    return JSON.parse(JSON.stringify(raw));
  }

  async function storageWriteKey(key, value) {
    const serialized = JSON.stringify(value);
    if (hasGMSet) {
      await Promise.resolve(GM_setValue(key, serialized));
    } else {
      localStorage.setItem(STORAGE_PREFIX + key, serialized);
    }
  }

  const bgListeners = [];
  const contentListeners = [];
  const actionListeners = [];
  const tabUpdatedListeners = [];
  const alarmListeners = [];
  const installedListeners = [];
  const alarmTimers = new Map();

  function cloneMsg(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  const storageLocal = {
    get(keys, cb) {
      const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : keys && typeof keys === 'object' ? Object.keys(keys) : [];
      Promise.all(list.map(async key => [key, await storageReadKey(key)])).then(entries => {
        const out = {};
        for (const [key, val] of entries) {
          if (val !== undefined) out[key] = val;
          else if (keys && typeof keys === 'object' && !Array.isArray(keys) && Object.prototype.hasOwnProperty.call(keys, key)) out[key] = keys[key];
        }
        cb?.(out);
      }).catch(() => cb?.({}));
    },
    set(items, cb) {
      const entries = Object.entries(items || {});
      Promise.all(entries.map(([key, value]) => storageWriteKey(key, value))).then(() => cb?.()).catch(() => cb?.());
    }
  };

  const bgChrome = {
    runtime: {
      id: EXTENSION_ID,
      lastError: null,
      onMessage: { addListener(fn) { bgListeners.push(fn); } },
      onInstalled: { addListener(fn) { installedListeners.push(fn); } },
      onStartup: { addListener() {} }
    },
    storage: { local: storageLocal },
    action: {
      onClicked: { addListener(fn) { actionListeners.push(fn); } },
      setBadgeText(_opts, cb) { cb?.(); },
      setTitle(_opts, cb) { cb?.(); }
    },
    alarms: {
      onAlarm: { addListener(fn) { alarmListeners.push(fn); } },
      create(name, info) {
        if (alarmTimers.has(name)) clearInterval(alarmTimers.get(name));
        const ms = Math.max(15000, Number(info?.periodInMinutes || 1) * 60000);
        alarmTimers.set(name, setInterval(() => {
          for (const fn of alarmListeners) {
            try { fn({ name }); } catch (_) {}
          }
        }, ms));
      }
    },
    tabs: {
      onUpdated: { addListener(fn) { tabUpdatedListeners.push(fn); } },
      get(_tabId, cb) {
        cb?.({ id: TAB_ID, url: location.href, active: true });
      },
      update(_tabId, props, cb) {
        const nextUrl = props?.url || location.href;
        cb?.({ id: TAB_ID, url: nextUrl, active: true });
        if (props?.url) {
          setTimeout(() => {
            try { location.assign(props.url); } catch (_) { location.href = props.url; }
          }, 0);
        }
      },
      sendMessage(_tabId, message, cb) {
        const payload = cloneMsg(message);
        let settled = false;
        let pendingAsync = false;
        const respond = value => {
          if (settled) return;
          settled = true;
          cb?.(cloneMsg(value));
        };
        for (const fn of contentListeners) {
          try {
            const keepOpen = fn(payload, { id: EXTENSION_ID }, respond);
            if (keepOpen === true) pendingAsync = true;
          } catch (_) {}
          if (settled) return;
        }
        if (!pendingAsync && !settled) {
          setTimeout(() => { if (!settled) { settled = true; cb?.(undefined); } }, 0);
        }
      }
    }
  };

  const contentChrome = {
    runtime: {
      id: EXTENSION_ID,
      lastError: null,
      onMessage: { addListener(fn) { contentListeners.push(fn); } },
      sendMessage(message, cb) {
        const payload = cloneMsg(message);
        const sender = { id: EXTENSION_ID, tab: { id: TAB_ID, url: location.href }, url: location.href };
        let settled = false;
        const respond = value => {
          if (settled) return;
          settled = true;
          cb?.(cloneMsg(value));
        };
        for (const fn of bgListeners) {
          try { fn(payload, sender, respond); } catch (error) { respond({ ok: false, error: error?.message || String(error) }); }
          if (settled) return;
        }
      }
    }
  };

  const __scope = {
    chrome: bgChrome,
    crypto: typeof crypto !== 'undefined' ? crypto : window.crypto
  };

  // 1. compat.js
  (function(globalThis) {
/* Chrome 88+ supports Manifest V3, but several APIs gained Promises later. */
(function(root) {
  'use strict';
  function call(owner, method, ...args) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        if (error) reject(new Error(error.message || String(error)));
        else resolve(value);
      };
      const callback = value => {
        // lastError only exists while Chrome is invoking this callback.
        const error = root.chrome.runtime.lastError;
        finish(error, value);
      };
      try {
        // Invoke once, with a callback accepted by both older and newer Chrome.
        const result = owner[method](...args, callback);
        if (result && typeof result.then === 'function') {
          result.then(value => finish(null, value), error => finish(error));
        }
      } catch (error) { finish(error); }
    });
  }
  function uuid() {
    if (typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    const bytes = root.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  }
  root.MileCN23Compat = Object.freeze({call, uuid});
})(typeof globalThis !== 'undefined' ? globalThis : this);

  })(__scope);

  // 2. queue.js
  (function(globalThis, module) {
(function(root) {
  'use strict';
  const FORM_URL = 'https://expos.mile.app/new-transaction-custom';
  const defaults = Object.freeze({ workflow:'CN23 DOKUMEN LUAR KOTA',queue_status:'SIAP',cod:'NON-COD',item_type:'DOKUMEN',nature_of_goods:'Documents',shipment_category:'Ecommerce/Biasa',npwp:'000000000000000',hs_code:'49011000',item_name:'DOKUMEN',quantity:1,item_value_idr:20000,weight_kg:0.2,length_cm:0,width_cm:0,height_cm:0,koli_count:1,country_of_origin:'ID',packaging_code:'EN',packaging_name:'Envelope',imei_1:'0',imei_2:'0',insurance:'N' });
  const required = ['queue_id','recipient_name','recipient_address','recipient_postcode','recipient_city','recipient_province','sender_name','sender_address','customer_mode','payment_method','service_code'];
  const norm = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').replace(/\s+/g,' ').trim();
  function isBelakangPadang(row) {
    // Match the web routing policy using destination fields, not sender data or
    // an address substring that could be the name of a street/complex in Batam.
    return norm(row.recipient_district).replace(/\s/g,'') === 'BELAKANGPADANG' ||
      /^2949[1-6]$/.test(String(row.recipient_postcode || '').trim());
  }
  // Conservative CN23 entry limits, not a claim about Mile's undocumented API limits.
  const recipientLimits = Object.freeze({recipient_name:30,recipient_address:80});
  function recipientText(value,key,fieldMaxLength) {
    const maximum=recipientLimits[key];
    if (!maximum) throw new Error('Kolom penerima tidak dikenali: '+key);
    const limit=Number.isInteger(fieldMaxLength)&&fieldMaxLength>0?Math.min(maximum,fieldMaxLength):maximum;
    const text=String(value??'').replace(/\s+/g,' ').trim();
    // HTML maxlength counts UTF-16 units. Avoid leaving half of a surrogate pair.
    return text.length>limit?text.slice(0,limit).replace(/[\uD800-\uDBFF]$/,'').trim():text;
  }
  function validateRows(input) {
    if (!Array.isArray(input) || !input.length || input.length > 2000) throw new Error('Antrean harus berisi 1–2.000 kiriman.');
    const ids = new Set();
    const rows = input.map((original,index) => {
      const fail = message => { throw new Error(`Baris ${index + 2}: ${message}`); };
      const row = {...defaults,...original};
      Object.keys(row).forEach(key => {
        if (typeof row[key] === 'string') row[key] = row[key].trim();
        if (typeof row[key] === 'string' && row[key].length > 3000 && !recipientLimits[key]) fail(`Kolom ${key} terlalu panjang.`);
      });
      required.forEach(key => { if (!String(row[key] ?? '').trim()) fail(`Kolom ${key} belum diisi.`); });
      const cityScope = norm(row.recipient_region_scope) === 'CITY POSTCODE';
      if (cityScope && /\bJAKARTA\b/.test(norm(row.recipient_city))) fail('Jakarta membutuhkan kode pos wilayah rinci, bukan kode pos kota default.');
      if (!cityScope && !String(row.recipient_district || '').trim()) fail('Kecamatan kosong tanpa hasil pencocokan kode pos kota.');
      if (!String(row.recipient_village || '').trim() && !['DISTRICT POSTCODE','CITY POSTCODE'].includes(norm(row.recipient_region_scope))) fail('Kelurahan kosong tanpa hasil pencocokan kecamatan/kode pos atau kota.');
      if (/PERLU[\s._-]*(?:DI[\s._-]*)?CEK/i.test(String(row.recipient_village || ''))) fail('Kelurahan belum terbaca.');
      if (required.some(key => /PERLU[\s._-]*(?:DI[\s._-]*)?CEK/i.test(String(row[key])))) fail('Selesaikan pemeriksaan data sebelum impor.');
      if (norm(row.workflow) !== norm(defaults.workflow) || norm(row.queue_status) !== 'SIAP') fail('Gunakan Excel Antrean CN23 yang berstatus SIAP.');
      if (/^(?:KOTA )?BATAM$/.test(norm(row.recipient_city)) && !isBelakangPadang(row)) fail('Tujuan Batam harus masuk Excel lokal tersendiri.');
      if (!/^\d{5}$/.test(String(row.recipient_postcode))) fail('Kode pos tujuan harus 5 digit.');
      if (!['RITEL','KORPORAT'].includes(row.customer_mode)) fail('Pelanggan harus RITEL atau KORPORAT.');
      if (row.customer_mode === 'KORPORAT' && !String(row.customer_code || '').trim()) fail('Kode Pelanggan korporat wajib diisi.');
      if (row.customer_mode === 'RITEL' ? row.payment_method !== 'CASH' : !['INVOICE','CREDIT'].includes(row.payment_method)) fail('Metode pembayaran tidak sesuai jenis pelanggan.');
      for (const [key,value] of Object.entries(defaults)) {
        if (['workflow','queue_status','insurance','weight_kg'].includes(key)) continue;
        if (typeof value === 'number' ? Number(row[key]) !== value : norm(row[key]) !== norm(value)) fail(`Preset dokumen ${key} harus ${value}.`);
        row[key] = value;
      }
      const weightText = String(row.weight_kg).replace(',', '.');
      row.weight_kg = /^\d+(?:\.\d+)?$/.test(weightText) ? Number(weightText) : NaN;
      if (!Number.isFinite(row.weight_kg) || row.weight_kg <= 0) fail('Berat harus berupa angka lebih dari 0 kg.');
      if (!['N','Y'].includes(row.insurance)) fail('Asuransi harus N atau Y.');
      for (const key of ['sender_phone','recipient_phone']) {
        row[key] = String(row[key] || '0');
        if (!/^\+?\d{1,20}$/.test(row[key])) fail(`Periksa nomor telepon ${key}.`);
      }
      row.queue_id = String(row.queue_id);
      if (ids.has(row.queue_id)) fail('ID kiriman berulang dalam file.');
      ids.add(row.queue_id);
      return {id:row.queue_id,data:row,status:'ready',error:'',confirmation:null};
    });
    if (JSON.stringify(rows).length > 5 * 1024 * 1024) throw new Error('Data antrean terlalu besar. Pisahkan menjadi beberapa file.');
    return rows;
  }
  function recoverInterrupted(state,now=Date.now()) {
    if (state.active?.phase === 'payment_ready' || state.active?.phase === 'customer_review') return false;
    if (!state.active || now-state.active.startedAt < 180000) return false;
    const row=state.rows.find(r=>r.id===state.active.id);
    if (row && row.status !== 'done') { row.status=state.active.submittedAt ? 'unknown':'error'; row.error=state.active.submittedAt ? 'Selesai sudah ditekan tetapi Mile belum kembali ke daftar transaksi. Periksa Mile.' : 'Pengisian terputus. Bersihkan form Mile sebelum mencoba isi ulang.'; }
    state.running=false; state.error=row?.error || 'Proses terputus.';
    if (!state.active.submittedAt) state.active=null;
    return true;
  }
  const VERSION='0.2.18';
  const api={VERSION,FORM_URL,defaults,required,norm,recipientLimits,recipientText,validateRows,recoverInterrupted};
  root.MileCN23=api;
  if (typeof module !== 'undefined') module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

  })(__scope, undefined);

  const MileCN23Compat = __scope.MileCN23Compat;
  const MileCN23 = __scope.MileCN23;

  // 3. background.js (in-page queue controller)
  (function(chrome, importScripts, MileCN23, MileCN23Compat) {
'use strict';
importScripts('compat.js','queue.js');
const Q=MileCN23, C=MileCN23Compat, KEY='mileCn23Queue';
let chain=Promise.resolve();
const serial=fn=>{const p=chain.then(fn);chain=p.catch(()=>{});return p;};
const blank=()=>({version:5,helperVersion:Q.VERSION,rows:[],running:false,active:null,error:'',options:{autoAdvance:true,autoSubmit:true,maxCost:0,senderSource:'excel'}});
function senderSource(value,fallback='excel') {
  const source=value??fallback;
  if(!['excel','mile'].includes(source))throw new Error('Pilih sumber data pengirim: Excel atau Mile.');
  return source;
}
async function save(s){await C.call(chrome.storage.local,'set',{[KEY]:s});return s;}
async function read(){
  const old=(await C.call(chrome.storage.local,'get',KEY))[KEY];
  // User requested removal of the previous Excel cache and receipt records.
  if(!old||old.version!==5)return save({...blank(),tabId:old?.tabId,panelOpen:true});
  return old;
}
function checkPanel(sender){if(sender.id!==chrome.runtime.id||!sender.tab?.id||!sender.url?.startsWith('https://expos.mile.app/'))throw new Error('Gunakan menu ekstensi pada tab Mile.');}
function checkActive(s,m,sender){if(!s.active||s.active.token!==m.token||sender.tab?.id!==s.tabId)throw new Error('Pesan bukan dari kiriman aktif.');}
async function start(s){
  if(s.active)throw new Error('Masih ada kiriman aktif.');
  const tab=await C.call(chrome.tabs,'get',s.tabId).catch(()=>null);
  if(tab?.url!==Q.FORM_URL)throw new Error('Buka form Transaksi CN23 pada tab Mile.');
  const row=s.rows.find(r=>r.status==='ready');if(!row)return finishBatch(s);
  row.status='filling';row.error='';
  s.active={id:row.id,token:C.uuid(),startedAt:Date.now(),phase:'filling'};
  s.running=true;s.error='';s.panelOpen=true;s.formReady=false;delete s.completedAt;delete s.completionDismissedAt;delete s.waitingNewForm;delete s.formWait;
  await save(s);
  try{
    const ack=await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_FILL',token:s.active.token,row:row.data,options:s.options});
    if(!ack?.accepted)throw new Error(ack?.error||'Form belum siap menerima antrean.');
    s.active.formId=ack.formId;s.active.pageId=ack.pageId;await save(s);
  }catch(error){row.status='error';row.error=error.message;s.error=error.message;s.running=false;s.active=null;await save(s);}
  return s;
}
async function finishBatch(s){
  s.running=false;s.active=null;s.completedAt=s.completedAt||Date.now();delete s.waitingNewForm;delete s.formWait;
  await save(s);
  await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_BATCH_DONE',total:s.rows.length,completedAt:s.completedAt}).catch(()=>{});
  if(chrome.action.setBadgeText)await C.call(chrome.action,'setBadgeText',{tabId:s.tabId,text:'OK'});
  return s;
}
function freshForm(s,probe){
  if(probe?.version!==Q.VERSION||!probe.ready||!probe.blank||probe.path!=='/new-transaction-custom')return false;
  if(probe.busy&&!(probe.submitted&&probe.token===s.active?.token))return false;
  return !s.active||Boolean(probe.formId&&probe.formId!==s.active.formId);
}
async function resumeWaiting(s){
  if(!s.running||!s.waitingNewForm||s.active)return s;
  const tab=await C.call(chrome.tabs,'get',s.tabId).catch(()=>null);if(tab?.url!==Q.FORM_URL)return s;
  const probe=await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_PROBE'}).catch(()=>null);
  if(freshForm(s,probe)){s.formReady=true;return start(s);}
  s.formWait=probe?.missing?.length?'Menunggu kolom '+probe.missing.join(', '):'Menunggu form CN23 kosong siap';return save(s);
}
async function advance(s,via,formAlreadyReady=false){
  if(!s.active?.submittedAt)return s;
  const row=s.rows.find(r=>r.id===s.active.id);
  row.status='done';row.error='';row.confirmation={via,at:Date.now()};
  s.active=null;s.error='';s.formReady=formAlreadyReady;
  s.waitingNewForm=Boolean(s.running&&s.rows.some(r=>r.status==='ready'));
  await save(s); // Persist the next cursor BEFORE navigation destroys this document.
  await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_FINISHED'}).catch(()=>{});
  if(!s.running)return s;
  if(!s.waitingNewForm)await finishBatch(s);
  const tab=await C.call(chrome.tabs,'get',s.tabId).catch(()=>null);
  if(tab?.url!==Q.FORM_URL)await C.call(chrome.tabs,'update',s.tabId,{url:Q.FORM_URL,active:true});
  else if(s.waitingNewForm)await resumeWaiting(s);
  return s;
}
async function inspectNavigation(s,url){
  if(url==='https://expos.mile.app/transaction-list'&&s.active?.submittedAt)return advance(s,'MILE_TRANSACTION_LIST');
  if(url===Q.FORM_URL&&s.active?.submittedAt){
    const probe=await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_PROBE'}).catch(()=>null);
    if(freshForm(s,probe))return advance(s,'NEW_CN23_FORM',true);
  }
  return resumeWaiting(s);
}
async function command(m,sender){
  let s=await read();
  if(['GET','IMPORT','RUN','PAUSE','RESET','PANEL_VISIBILITY','DISMISS_COMPLETION'].includes(m.type))checkPanel(sender);
  if(m.type==='RECEIPT'||m.type==='RECEIPT_STATUS')return {ignored:true}; // Ignore stale scripts; never inspect print tabs.
  if(m.type==='PAGE_READY'){
    if(sender.tab?.id!==s.tabId)return {ignored:true};
    s=await inspectNavigation(s,sender.tab.url);
    const openPanel=Boolean(s.resetPanel||s.panelOpen||s.running||s.active||s.waitingNewForm);s.resetPanel=false;await save(s);
    return {openPanel,tabId:s.tabId,running:s.running,completedAt:s.completedAt,completionDismissedAt:s.completionDismissedAt,total:s.rows.length,done:s.rows.filter(r=>r.status==='done').length};
  }
  if(m.type==='DISMISS_COMPLETION'){
    if(sender.tab.id!==s.tabId||!s.completedAt||m.completedAt!==s.completedAt)return {ignored:true};
    s.completionDismissedAt=Date.now();return save(s);
  }
  if(m.type==='PANEL_VISIBILITY'){s.panelOpen=Boolean(m.open);return save(s);}
  if(m.type==='GET'){
    const tab=await C.call(chrome.tabs,'get',s.tabId).catch(()=>null);s=await inspectNavigation(s,tab?.url);
    if(Q.recoverInterrupted(s))await save(s);return s;
  }
  if(m.type==='IMPORT'){
    if(s.active||s.running||s.rows.some(r=>!['ready','done'].includes(r.status))||(s.rows.some(r=>r.status==='done')&&s.rows.some(r=>r.status!=='done')))throw new Error('Klik Reset untuk mengganti antrean lama.');
    const next=blank();next.options.senderSource=senderSource(m.senderSource);
    return save({...next,panelOpen:true,tabId:sender.tab.id,batchId:String(m.batchId),fileName:String(m.fileName),rows:Q.validateRows(m.rows)});
  }
  if(m.type==='RESET'){
    const next={...blank(),tabId:s.tabId||sender.tab.id,resetPanel:Boolean(s.active),panelOpen:true};
    await save(next); // Revokes the old token and clears ALL Excel and legacy records.
    await C.call(chrome.tabs,'sendMessage',next.tabId,{type:'CN23_RESET',token:s.active?.token}).catch(()=>{});
    if(s.active)await C.call(chrome.tabs,'update',next.tabId,{url:Q.FORM_URL,active:true});return next;
  }
  if(m.type==='RUN'){
    s.tabId=sender.tab.id;s.options={autoAdvance:true,autoSubmit:true,maxCost:0,senderSource:senderSource(m.senderSource,s.options?.senderSource||'excel')};
    if(s.active?.submittedAt){s.running=true;s.error='';await save(s);return inspectNavigation(s,(await C.call(chrome.tabs,'get',s.tabId)).url);}
    if(s.active)throw new Error('Masih ada kiriman aktif.');
    s.rows.filter(r=>r.status==='error').forEach(r=>{r.status='ready';r.error='';});
    if(s.rows.some(r=>r.status==='unknown'))throw new Error('Klik Reset; periksa transaksi yang belum pasti di daftar transaksi Mile.');
    if(!s.rows.some(r=>r.status==='ready'))throw new Error('Tidak ada kiriman baru untuk diproses.');
    s.running=true;s.panelOpen=true;s.error='';s.waitingNewForm=true;await save(s);
    const probe=await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_PROBE'}).catch(()=>null);
    if(freshForm(s,probe))return start(s);
    const tab=await C.call(chrome.tabs,'get',s.tabId);
    if(tab.url!==Q.FORM_URL||(probe?.ready&&probe.blank===false))await C.call(chrome.tabs,'update',s.tabId,{url:Q.FORM_URL,active:true});
    return resumeWaiting(s);
  }
  if(m.type==='PAUSE'){s.running=false;await save(s);if(s.active)await C.call(chrome.tabs,'sendMessage',s.tabId,{type:'CN23_PAUSE',token:s.active.token}).catch(()=>{});return s;}
  if(m.type==='PROGRESS'){
    checkActive(s,m,sender);
    if(m.customerResolved){
      const row=s.rows.find(r=>r.id===s.active.id);
      if(row.data.customer_mode!=='KORPORAT'||s.active.phase!=='customer_loading')throw new Error('Pelanggan belum dimuat.');
      const resolved={};
      for(const key of ['sender_name','sender_phone','sender_address']){const value=String(m.customerResolved[key]||'').trim();if(!value||value.length>1000)throw new Error('Data pengirim pelanggan belum lengkap.');resolved[key]=value;}
      // Keep the imported Excel source intact for retry and a later source choice.
      row.customerResolved=resolved;
    }
    s.active.phase=String(m.phase);if(sender.documentId)s.active.documentId=sender.documentId;return save(s);
  }
  if(m.type==='FILLED'){checkActive(s,m,sender);s.rows.find(r=>r.id===s.active.id).status='review';s.active.phase='payment_ready';s.active.startedAt=Date.now();if(sender.documentId)s.active.documentId=sender.documentId;return save(s);}
  if(m.type==='SUBMIT_INTENT'){
    checkActive(s,m,sender);if(s.active.submittedAt)throw new Error('Selesai sudah ditekan; jangan kirim ulang.');
    const row=s.rows.find(r=>r.id===s.active.id);if(row.status!=='review')throw new Error('Pengisian belum selesai.');
    row.status='awaiting_navigation';s.active.phase='awaiting_navigation';s.active.submittedAt=Date.now();s.active.startedAt=Date.now();return save(s);
  }
  if(m.type==='FORM_ERROR'){checkActive(s,m,sender);const row=s.rows.find(r=>r.id===s.active.id);row.status=s.active.submittedAt?'unknown':'error';row.error=String(m.error).slice(0,1000);s.error=row.error;s.running=false;if(!s.active.submittedAt)s.active=null;return save(s);}
  if(m.type==='FORM_READY'){
    if(sender.tab?.id!==s.tabId||!freshForm(s,m))return {ignored:true};
    if(s.active?.submittedAt)return advance(s,'NEW_CN23_FORM',true);
    if(s.active)return {ignored:true};
    s.formReady=true;if(s.running&&s.waitingNewForm)return start(s);return save(s);
  }
  throw new Error('Perintah tidak dikenal.');
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{if(!m||typeof m.type!=='string')return false;serial(()=>command(m,sender)).then(data=>respond({ok:true,data}),error=>respond({ok:false,error:error.message}));return true;});
chrome.action.onClicked.addListener(tab=>{void serial(async()=>{
  if(!tab?.url?.startsWith('https://expos.mile.app/')){await C.call(chrome.action,'setBadgeText',{text:'MILE'});await C.call(chrome.action,'setTitle',{title:'Buka tab Mile yang sudah login.'});return;}
  const ack=await C.call(chrome.tabs,'sendMessage',tab.id,{type:'CN23_PANEL_TOGGLE',tabId:tab.id}).catch(()=>null);
  if(!ack?.accepted){await C.call(chrome.action,'setBadgeText',{tabId:tab.id,text:'↻'});await C.call(chrome.action,'setTitle',{tabId:tab.id,title:'Muat ulang tab Mile untuk memakai ekstensi terbaru.'});}
  else await C.call(chrome.action,'setBadgeText',{tabId:tab.id,text:''});
});});
chrome.tabs.onUpdated?.addListener((id,change,tab)=>{if(!change.url&&change.status!=='complete')return;void serial(async()=>{const s=await read();if(id===s.tabId)await inspectNavigation(s,change.url||tab.url);});});
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='cn23-watch')void serial(async()=>{let s=await read();const tab=await C.call(chrome.tabs,'get',s.tabId).catch(()=>null);s=await inspectNavigation(s,tab?.url);if(Q.recoverInterrupted(s))await save(s);});});
chrome.runtime.onInstalled.addListener(()=>{if(typeof chrome.storage.local.setAccessLevel==='function')void C.call(chrome.storage.local,'setAccessLevel',{accessLevel:'TRUSTED_CONTEXTS'}).catch(()=>{});void chrome.alarms.create('cn23-watch',{periodInMinutes:1});void serial(read);});
chrome.runtime.onStartup.addListener(()=>{void chrome.alarms.create('cn23-watch',{periodInMinutes:1});});

  })(bgChrome, () => {}, MileCN23, MileCN23Compat);

  // 4. ui.js (panel & workbook importer)
  (function(chrome, MileCN23, MileCN23Compat) {
(() => {
  'use strict';
  let menu = null, noticeTimer = null, dismissedCompletion = null;
  const NOTICE_DURATION = 5000;
  async function request(type, extra = {}) {
    const reply = await MileCN23Compat.call(chrome.runtime,'sendMessage',{ type, ...extra });
    if (!reply?.ok) throw new Error(reply?.error || 'Ekstensi belum siap.');
    return reply.data;
  }
  function hideNotice() {
    clearTimeout(noticeTimer);noticeTimer=null;
    document.getElementById('mile-cn23-complete')?.remove();
  }
  function done(total, completedAt = Date.now()) {
    const remaining=completedAt+NOTICE_DURATION-Date.now();
    if(remaining<=0||dismissedCompletion===completedAt){hideNotice();return;}
    clearTimeout(noticeTimer);
    let notice = document.getElementById('mile-cn23-complete');
    if (!notice) { notice = document.createElement('div'); notice.id='mile-cn23-complete'; document.body.append(notice); }
    const text=document.createElement('span');
    text.textContent = `Selesai: seluruh ${total} kiriman dalam antrean sudah diproses. Cek dan cetak melalui Daftar Transaksi Mile.`;
    const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Tutup pemberitahuan selesai');
    close.style.cssText='border:0;background:transparent;color:white;font:24px Arial;cursor:pointer;padding:0 4px;flex:none';
    close.addEventListener('click',()=>{dismissedCompletion=completedAt;hideNotice();void request('DISMISS_COMPLETION',{completedAt}).catch(()=>{});});
    notice.replaceChildren(text,close);
    notice.setAttribute('role','status');
    notice.style.cssText='position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:90vw;padding:16px 24px;background:#166534;color:white;border-radius:12px;box-shadow:0 6px 28px #0004;font:15px Arial;display:flex;align-items:center;gap:16px';
    noticeTimer=setTimeout(hideNotice,remaining);
  }
  function show(tabId, toggle = false) {
    if (menu) { if (toggle) {menu.cancelChoice?.();clearInterval(menu.timer);menu.host.remove();menu=null;void request('PANEL_VISIBILITY',{open:false}).catch(()=>{});} return; }
    const host = document.createElement('aside');host.id='mile-cn23-menu';
    host.style.cssText='position:fixed;right:16px;bottom:16px;width:360px;max-width:calc(100vw - 32px);z-index:2147483647';
    const root = host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>:host{font:14px Arial;color:#112b46}.box{background:white;border:1px solid #cbd5e1;border-radius:14px;padding:18px;box-shadow:0 8px 36px #0005}h3{margin:0 0 12px;font-size:18px}.actions{display:flex;gap:8px;flex-wrap:wrap}button{border:0;border-radius:9px;padding:12px 16px;cursor:pointer;background:#e2e8f0;color:#112b46;font:bold 14px Arial}#start{background:#2563eb;color:white}button:disabled{opacity:.5;cursor:default}p{margin:12px 0 0;line-height:1.45;overflow-wrap:anywhere}small{display:block;margin-top:6px;color:#64748b}#error{color:#b91c1c}input{display:none}</style><div class="box"><h3>Mile CN23 · ${MileCN23.VERSION}</h3><div class="actions"><button id="upload">Upload Excel</button><button id="start" disabled>Start</button><button id="reset" disabled>Reset</button></div><input id="file" type="file" accept=".xlsx"><p id="status" role="status">Pilih Excel Antrean CN23.</p><small id="fileName"></small><p id="error" role="alert"></p></div>`;
    document.body.append(host);
    root.querySelector('.box').style.cssText='max-height:80vh;overflow-y:auto';
    const get=id=>root.getElementById(id);
    let state={rows:[]},busy=false,localError='';
    const sourceLabel=document.createElement('small');sourceLabel.id='senderSource';get('fileName').after(sourceLabel);
    async function chooseSender(rows,stage) {
      if(!rows.some(row=>(row.data||row).customer_mode==='KORPORAT'))return 'excel';
      const choice=document.createElement('section');choice.id='sender-choice';choice.setAttribute('role','dialog');choice.setAttribute('aria-labelledby','sender-title');
      choice.style.cssText='margin-top:14px;border-top:1px solid #cbd5e1;padding-top:12px';
      const title=document.createElement('p');title.id='sender-title';title.textContent=`${stage}: ikuti data pengirim di Excel?`;
      const detail=document.createElement('p');detail.textContent='Pilihan berlaku untuk nama, nomor telepon, dan alamat pengirim korporat. Data pengirim ritel selalu mengikuti Excel.';
      const actions=document.createElement('div');actions.className='actions';actions.style.marginTop='12px';
      choice.append(title,detail,actions);root.querySelector('.box').append(choice);
      return new Promise(resolve=>{
        const finish=value=>{choice.remove();if(menu?.host===host)menu.cancelChoice=null;resolve(value);};
        for(const [id,label,value] of [['sender-excel','Ikuti Excel','excel'],['sender-mile','Ikuti Mile','mile'],['sender-cancel','Batal',null]]) {
          const button=document.createElement('button');button.id=id;button.type='button';button.textContent=label;
          button.addEventListener('click',()=>finish(value),{once:true});actions.append(button);
        }
        choice.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();finish(null);}});
        menu.cancelChoice=()=>finish(null);
        get(state.options?.senderSource==='mile'?'sender-mile':'sender-excel').focus();
      });
    }
    async function task(fn){if(busy)return;busy=true;localError='';get('error').textContent='';render();try{await fn();}catch(error){localError=error.message;get('error').textContent=localError;render();}finally{busy=false;render();}}
    function render(){
      const doneCount=state.rows.filter(row=>row.status==='done').length;
      get('fileName').textContent=state.fileName||'';
      sourceLabel.textContent=state.rows.length ? (state.rows.some(row=>row.data?.customer_mode==='KORPORAT')
        ? `Pengirim korporat: ${state.options?.senderSource==='mile'?'data pelanggan Mile':'data Excel'} · Ritel: data Excel`
        : 'Pengirim: data Excel') : '';
      const active=state.rows.find(row=>row.id===state.active?.id);
      const phase=state.active?.submittedAt?'Menunggu Mile membuka daftar transaksi':state.active?.phase==='customer_loading'?'Memuat pelanggan':state.active?'Mengisi':state.waitingNewForm?'Menunggu form berikutnya':state.running?'Melanjutkan':'Siap';
      get('status').textContent=state.completedAt&&doneCount===state.rows.length
        ? `Selesai: ${doneCount}/${state.rows.length} kiriman.`
        : state.rows.length ? `${doneCount}/${state.rows.length} selesai · ${phase}${active?' · '+active.data.recipient_name:''}` : state.fileName ? `Tidak ada kiriman baru untuk diproses.` : 'Pilih Excel Antrean CN23.';
      get('error').textContent=state.error||localError;
      if(state.waitingNewForm&&state.formWait)get('status').textContent+=' - '+state.formWait;
      get('start').textContent=state.running?'Jeda':'Start';
      get('start').disabled=!state.running&&(Boolean(state.active)||!state.rows.some(row=>['ready','error'].includes(row.status))||state.rows.some(row=>row.status==='unknown'));
      get('upload').disabled=Boolean(state.active)||state.running;
      get('reset').disabled=!state.rows.length&&!state.fileName&&!localError;
      if(localError&&!state.running)get('start').disabled=true;
      if(busy){get('upload').disabled=true;get('start').disabled=true;get('reset').disabled=true;}
      if (!state.completedAt||state.completionDismissedAt) hideNotice();
    }
    async function refresh(){state=await request('GET');render();}
    get('upload').addEventListener('click',()=>get('file').click());
    get('file').addEventListener('change',()=>task(async()=>{
      const file=get('file').files[0];if(!file)return;
      get('file').value='';
      if(!/\.xlsx$/i.test(file.name)||file.size>10*1024*1024)throw new Error('Gunakan Excel Antrean CN23 .xlsx, maksimal 10 MB.');
      const buffer=await file.arrayBuffer();const workbook=XLSX.read(buffer,{type:'array',cellFormula:true});
      if(!workbook.SheetNames.includes('CN23_ANTREAN'))throw new Error('Pilih Antrean CN23, bukan Excel lokal Batam.');
      const sheet=workbook.Sheets.CN23_ANTREAN;
      if(Object.values(sheet).some(cell=>cell?.f))throw new Error('Gunakan hasil ekspor tanpa formula.');
      const rows=XLSX.utils.sheet_to_json(sheet,{defval:'',raw:true});MileCN23.validateRows(rows);
      const senderSource=await chooseSender(rows,'Upload Excel');if(senderSource===null)return;
      const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
      state=await request('IMPORT',{rows,batchId:digest,fileName:file.name,senderSource});render();
    }));
    get('start').addEventListener('click',()=>task(async()=>{
      if(state.running){state=await request('PAUSE',{tabId});render();return;}
      const senderSource=await chooseSender(state.rows.filter(row=>row.status!=='done'),'Start');if(senderSource===null)return;
      state=await request('RUN',{tabId,senderSource});render();
    }));
    get('reset').addEventListener('click',()=>task(async()=>{
      state=await request('RESET');get('file').value='';localError='';render();
    }));
    void request('PANEL_VISIBILITY',{open:true}).catch(()=>{});
    menu={host,timer:setInterval(()=>{if(!host.isConnected)document.body.append(host);if(!busy)void refresh().catch(()=>{});},1000)};
    void task(refresh);
  }
  chrome.runtime.onMessage.addListener((message,_sender,reply)=>{
    if(message.type==='CN23_PANEL_TOGGLE'){show(message.tabId,true);reply({accepted:true});}
    else if(message.type==='CN23_BATCH_DONE'){done(message.total,message.completedAt);reply({accepted:true});}
    return false;
  });
  request('PAGE_READY').then(state=>{if(state?.openPanel)show(state.tabId);if(state?.completedAt&&!state.completionDismissedAt&&state.done===state.total&&state.total)done(state.total,state.completedAt);}).catch(()=>{});
})();

  })(contentChrome, MileCN23, MileCN23Compat);

  // 5. form.js (Mile form automation)
  (function(chrome, MileCN23, MileCN23Compat) {
/* Operates visible Mile fields. Never calls Mile's transaction API. */
(() => {
  'use strict';
  const Q = MileCN23, C = MileCN23Compat;
  let current = null;
  const pageId=C.uuid();
  const visible = el => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const one = (selector, root = document) => {
    const list = all(selector, root).filter(visible);
    if (list.length !== 1) throw new Error(`Kolom tidak ditemukan atau ganda: ${selector}. Periksa tampilan Mile.`);
    return list[0];
  };
  const formSelectors = ['#namapengirim', '#phonePengirim', '#alamatPengirim', '#namapenerima', '#phonePenerima', '#alamatPenerima', '#ref_no', '#addressDetail', '#service', '#COD', '#Jenis_Barang', '#instruksi_pengiriman', '#koli_description', '#koli_length', '#koli_width', '#koli_height', '#koli_weight', '#harga_barang', 'input[name="pelanggan"]', 'input[placeholder="KODE POS"]', 'input[placeholder="KODE ZONA"]'];
  let probeNodes=[],probeSince=0,formId='';
  function formState() {
    const onForm=location.pathname==='/new-transaction-custom';
    const controls=onForm?formSelectors.map(selector=>all(selector).filter(visible)):[];
    const missing=onForm?formSelectors.filter((_selector,i)=>controls[i].length!==1):[];
    const nodes=controls.map(list=>list[0]);
    const mounted=onForm&&!missing.length&&!all('.el-loading-mask').some(visible);
    if (!mounted || !nodes.every((node,i)=>node===probeNodes[i])) {probeSince=Date.now();probeNodes=mounted?nodes:[];formId=mounted?C.uuid():'';}
    const ready=mounted&&Date.now()-probeSince>=150;
    const blank=ready&&['namapenerima','ref_no','alamatPenerima'].every(id=>!one('#'+id).value.trim())&&!exactButton('Ubah Data');
    return {version:Q.VERSION,pageId,formId,path:location.pathname,ready,blank,busy:Boolean(current),token:current?.token,submitted:Boolean(current?.submitted),missing};
  }
  async function announceForm() {
    const state=formState();
    if(state.ready&&state.blank&&(!state.busy||state.submitted)) {
      try {await C.call(chrome.runtime,'sendMessage',{type:'FORM_READY',...state});} catch (_) { /* The next heartbeat retries a waking/reloaded worker. */ }
    }
  }
  async function readyForm() {
    // Vue mounts the sections separately after the CN23 navigation. A recipient field alone
    // does not establish that reference/service/item controls belong to a complete new form.
    let previous = [];
    return wait(() => {
      if (all('.el-loading-mask').some(visible)) { previous = []; return false; }
      const controls = formSelectors.map(selector => all(selector).filter(visible));
      if (controls.some(list => list.length !== 1)) { previous = []; return false; }
      const nodes = controls.map(list => list[0]);
      const stable = nodes.every((node, i) => previous[i] === node);
      previous = nodes;
      return stable;
    }, 'seluruh kolom form CN23 baru', 45000);
  }
  async function send(type, extra = {}) {
    const reply = await C.call(chrome.runtime,'sendMessage',{ type, token: current?.token, ...extra });
    if (!reply?.ok) throw new Error(reply?.error || 'Status antrean belum dapat disimpan.');
    return reply.data;
  }
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function wait(fn, description, timeout = 20000, owner=current) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if (owner && (owner.cancelled || owner!==current) && !owner.submitted) throw new Error('Antrean dijeda atau direset.');
      const result = fn();
      if (result) return result;
      await sleep(150);
    }
    throw new Error(`Mile belum siap: ${description}. Periksa form sebelum melanjutkan.`);
  }
  function status(message, action) {
    let bar = document.getElementById('mile-cn23-helper');
    if (!bar) {
      bar = document.createElement('aside'); bar.id = 'mile-cn23-helper';
      Object.assign(bar.style, { position:'fixed', bottom:'12px', left:'12px', right:'12px', zIndex:'2147483647', background:'#112b46', color:'white', padding:'14px', borderRadius:'12px', boxShadow:'0 4px 24px #0005', font:'14px Arial' });
      document.body.append(bar);
    }
    bar.replaceChildren();
    const label = document.createElement('span'); label.textContent = `Mile CN23 Helper · ${message}`; bar.append(label);
    if (action) {
      const button = document.createElement('button'); button.textContent = action.label;
      button.style.cssText = 'margin-left:16px;padding:8px 12px;cursor:pointer';
      button.addEventListener('click', action.run, { once:true }); bar.append(button);
    }
  }
  function fill(el, value, keepFocus = false) {
    if (el.disabled || el.readOnly) throw new Error('Kolom belum dapat diisi: ' + (el.id || el.placeholder));
    el.focus();
    const prototype = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, String(value ?? ''));
    el.dispatchEvent(new Event('input', { bubbles:true })); el.dispatchEvent(new Event('change', { bubbles:true }));
    if (!keepFocus) {
      try { if (typeof el.setSelectionRange === 'function') el.setSelectionRange(0, 0); } catch (_) {}
      el.scrollLeft = 0;
      el.blur();
      el.scrollLeft = 0;
    }
  }
  const byId = (id, value) => fill(one('#' + id), value);
  const byPlaceholder = (placeholder, value) => fill(one(`input[placeholder="${placeholder}"]`), value);
  const senderFields = {namapengirim:'sender_name',phonePengirim:'sender_phone',alamatPengirim:'sender_address'};
  const recipientFields = {namapenerima:'recipient_name',phonePenerima:'recipient_phone',alamatPenerima:'recipient_address'};
  function dismissAutocomplete(el) {
    for (const type of ['keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key:'Escape', code:'Escape', keyCode:27, which:27, bubbles:true }));
    el.blur();
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles:true }));
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles:true }));
  }
  function applyExcelSender() {
    if (!current?.excelSender) return;
    for (const [id,key] of Object.entries(senderFields)) {
      const field=one('#'+id),value=current.excelSender[key];
      if (field.value !== value) { fill(field,'');fill(field,value); }
      if (field.value !== value) throw new Error('Data pengirim Excel belum terisi: '+id);
    }
  }
  function applyExcelRecipient() {
    if (!current?.excelRecipient) return;
    for (const [id,value] of Object.entries(current.excelRecipient)) {
      const field=one('#'+id);
      if (field.value !== value) {
        fill(field,value);
        if (id === 'namapenerima') dismissAutocomplete(field);
      }
      if (field.value !== value) throw new Error('Data penerima Excel belum terisi: '+id);
    }
  }
  function exactButton(text, root = document) {
    return all('button', root).filter(visible).find(el => Q.norm(el.textContent) === Q.norm(text) && !el.disabled);
  }
  async function select(input, labels) {
    const labelList = labels.map(Q.norm);
    const container = input.closest('.el-select');
    // Element UI moves the same dropdown node to body. Retain that node rather than
    // assuming options remain inside the dialog, or clicking a stale autocomplete list.
    let dropdown = container?.querySelector('.el-select-dropdown');
    let lastOpen = 0;
    const option = await wait(() => {
      if (!input.isConnected || !visible(input) || input.disabled || container?.classList.contains('is-disabled')) return false;
      const controlled = input.getAttribute('aria-controls');
      if (!dropdown?.isConnected && controlled) dropdown = document.getElementById(controlled);
      const candidates = all('.el-select-dropdown__item', dropdown?.isConnected ? dropdown : document)
        .filter(visible).filter(el => labelList.includes(Q.norm(el.textContent)) && !el.classList.contains('is-disabled'));
      if (candidates.length === 1) return candidates[0];
      if (candidates.length > 1) throw new Error('Pilihan pembayaran/menu ganda: ' + labels.join('/'));
      // An early click during the payment transition can be ignored. Retry only while
      // its list is closed; never toggle an already opened list closed again.
      if (Date.now() - lastOpen >= 750 && !(dropdown && visible(dropdown))) {
        lastOpen = Date.now();
        input.focus();
        const target = container || input;
        target.dispatchEvent(new MouseEvent('mousedown', { bubbles:true, button:0 }));
        target.dispatchEvent(new MouseEvent('mouseup', { bubbles:true, button:0 }));
        target.click();
      }
      return false;
    }, 'pilihan ' + labels.join('/'));
    option.click();
    await wait(() => labelList.includes(Q.norm(input.value)), 'pilihan terkunci ' + labels.join('/'));
  }
  function selectContaining(label) {
    const containers = all('.el-select').filter(visible).filter(el => all('.el-select-dropdown__item', el).some(item => Q.norm(item.textContent) === Q.norm(label)));
    if (containers.length !== 1) throw new Error('Menu belum dikenali: ' + label);
    return one('input', containers[0]);
  }
  const emptySuggestion = /^(?:NO DATA|TIDAK ADA DATA|DATA TIDAK DITEMUKAN|LOADING|MEMUAT)$/;
  function controlledSuggestionId(input) {
    const host = input.closest('.el-autocomplete, [role="combobox"]');
    return input.getAttribute('aria-controls') || input.getAttribute('aria-owns') ||
      host?.getAttribute('aria-controls') || host?.getAttribute('aria-owns') || '';
  }
  function otherSuggestionBoxes(input) {
    const ownId = controlledSuggestionId(input);
    const ownHost = input.closest('.el-autocomplete, [role="combobox"]');
    const boxes = new Set();
    for (const el of all('[aria-controls], [aria-owns]')) {
      if (el === input || el === ownHost) continue;
      const id = el.getAttribute('aria-controls') || el.getAttribute('aria-owns');
      if (!id || id === ownId) continue;
      const target = document.getElementById(id);
      const box = target?.closest('.el-autocomplete-suggestion') || target;
      if (box) boxes.add(box);
    }
    return boxes;
  }
  function suggestionRoots(input, excludedBoxes = new Set()) {
    if (input.id === 'addressDetail') {
      const alamatBoxes = all('.el-autocomplete-suggestion.alamat');
      if (alamatBoxes.length) return alamatBoxes.filter(visible);
      const activeDesc = input.getAttribute('aria-activedescendant') || '';
      const activeListId = activeDesc.replace(/-item--?\d+$/, '');
      if (activeListId) {
        const list = document.getElementById(activeListId);
        if (list) return visible(list) ? [list] : [];
      }
    }
    const id = controlledSuggestionId(input);
    const controlled = id && id !== 'id' ? document.getElementById(id) : null;
    if (controlled) return visible(controlled) ? [controlled] : [];
    const others = otherSuggestionBoxes(input);
    return all('.el-autocomplete-suggestion').filter(box => visible(box) && !others.has(box) && !excludedBoxes.has(box));
  }
  function suggestionLoading(input, excludedBoxes = new Set()) {
    return suggestionRoots(input, excludedBoxes).some(root => Boolean(root.closest('.el-autocomplete-suggestion')?.classList.contains('is-loading') || all('.el-icon-loading', root).some(visible)));
  }
  function optionText(el) {
    const parts = [...el.childNodes].map(node => node.textContent).filter(Boolean);
    return Q.norm(parts.length > 1 ? parts.join(' ') : el.textContent);
  }
  function looksLikeContactSuggestion(text) {
    return /(?:^|[^0-9])(?:0|62)\d{7,14}(?:$|[^0-9])/.test(text) && !/\bKODE (?:POS|TUJUAN)\b/.test(text);
  }
  function suggestionOptions(input, { excludedBoxes = new Set(), regionOnly = false } = {}) {
    const items = [];
    for (const root of suggestionRoots(input, excludedBoxes)) {
      const box = root.closest('.el-autocomplete-suggestion');
      if (box?.classList.contains('is-loading')) continue;
      for (const el of all('li', root)) {
        if (!visible(el) || el.classList.contains('is-disabled') || el.querySelector('.el-icon-loading')) continue;
        const text = optionText(el);
        if (!text || emptySuggestion.test(text)) continue;
        if (regionOnly && looksLikeContactSuggestion(text)) continue;
        items.push(el);
      }
    }
    return items;
  }
  async function autocomplete(input, query, accept) {
    fill(input, query); input.focus();
    const option = await wait(() => all('.el-autocomplete-suggestion li').filter(visible).find(el => accept(Q.norm(el.textContent)) || accept(optionText(el))), 'hasil pencarian ' + query);
    option.click(); await sleep(250);
  }
  const cleanArea = value => String(value || '').split(/[\/;]/)[0].replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanCity = value => cleanArea(value).replace(/^(?:KABUPATEN|KAB\.?|KOTA)\s+/i, '').trim();
  const normRegion = value => Q.norm(value).replace(/\bKEP\b/g, 'KEPULAUAN').replace(/\bSEI\b/g, 'SUNGAI');
  const DISTRICT_PARENT_ALIASES = Object.freeze({
    'PEKANBARU|TUAH MADANI': ['TAMPAN'],
    'PEKANBARU|BINAWIDYA': ['TAMPAN'],
    'PEKANBARU|KULIM': ['TENAYAN RAYA'],
    'PEKANBARU|RUMBAI BARAT': ['RUMBAI'],
    'PEKANBARU|RUMBAI TIMUR': ['RUMBAI PESISIR', 'RUMBAI'],
    'BENGKALIS|BATHIN SOLAPAN': ['MANDAU'],
    'BENGKALIS|BANDAR LAKSAMANA': ['BUKIT BATU'],
    'BENGKALIS|TALANG MUANDAU': ['PINGGIR']
  });
  function districtAliasList(row) {
    const district = normRegion(cleanArea(row.recipient_district));
    if (!district) return [];
    const city = normRegion(cleanCity(row.recipient_city));
    const parents = DISTRICT_PARENT_ALIASES[`${city}|${district}`] || [];
    return [...new Set([district, ...parents])];
  }
  function hasBoundaryAfter(after, city) {
    const tail = after.trim();
    return !tail || /^(?:KAB|KOTA|KODE|KEC|KEL|\d{5})\b/.test(tail) || Boolean(city && tail.startsWith(city));
  }
  function scoreRegionText(rawText, row) {
    const text = normRegion(rawText);
    if (!text) return null;
    const compact = text.replace(/ /g, '');
    const padded = ` ${text} `;
    const city = normRegion(cleanCity(row.recipient_city));
    const cityCompact = city.replace(/ /g, '');
    const cityOk = !city || padded.includes(` ${city} `) || compact.includes(cityCompact);

    const districts = districtAliasList(row);
    const primaryDistrict = districts[0] || '';
    const primaryDistrictCompact = primaryDistrict.replace(/ /g, '');
    const primaryDistrictOk = Boolean(primaryDistrict && (padded.includes(` ${primaryDistrict} `) || compact.includes(primaryDistrictCompact)));
    const parentDistrictOk = districts.slice(1).some(d => padded.includes(` ${d} `) || compact.includes(d.replace(/ /g, '')));
    const districtOk = !districts.length || primaryDistrictOk || parentDistrictOk;

    const village = normRegion(cleanArea(row.recipient_village));
    const villageCompact = village.replace(/ /g, '');
    // When district and village share the exact same name (e.g., TEBING / TEBING or KUOK / KUOK),
    // consume the district occurrence first so "TEBING PAMAK" is not mistaken for village "TEBING".
    let villagePadded = padded;
    let villageSearchCompact = compact;
    if (village && primaryDistrictOk && primaryDistrict === village) {
      villagePadded = villagePadded.replace(` ${primaryDistrict} `, ' ');
      villageSearchCompact = villageSearchCompact.replace(primaryDistrictCompact, '');
    }
    const villageWordMatch = Boolean(village && villagePadded.includes(` ${village} `));
    const villageCompactMatch = Boolean(village && villageSearchCompact.includes(villageCompact));
    const villageMatched = villageWordMatch || villageCompactMatch;

    // Reject options from another city/regency unless both exact village and primary district match
    // (rescues rare Excel rows where the source city column had a typo).
    if (!cityOk && !(villageMatched && primaryDistrictOk)) return null;

    let villageExactBoundary = false;
    if (villageWordMatch) {
      const idx = villagePadded.lastIndexOf(` ${village} `);
      villageExactBoundary = hasBoundaryAfter(villagePadded.slice(idx + village.length + 2), city);
    } else if (villageCompactMatch) {
      const idx = villageSearchCompact.lastIndexOf(villageCompact);
      const afterCompact = villageSearchCompact.slice(idx + villageCompact.length);
      villageExactBoundary = !afterCompact || /^(?:KAB|KOTA|KODE|KEC|KEL|\d{5})/.test(afterCompact) || Boolean(cityCompact && afterCompact.startsWith(cityCompact));
    }
    const postcode = String(row.recipient_postcode || '').trim();
    const postcodeOk = /^\d{5}$/.test(postcode) && text.split(' ').includes(postcode);
    const villageWords = village ? village.split(' ').filter(word => word.length >= 3) : [];
    const villageWordHits = villageWords.filter(word => villagePadded.includes(` ${word} `) || villageSearchCompact.includes(word)).length;

    let tier = 3;
    if (cityOk && villageMatched && districtOk) tier = 1;
    else if (cityOk && districtOk && districts.length) tier = 2;
    else if (!cityOk && villageMatched && primaryDistrictOk) tier = 2;
    else if (cityOk && villageMatched && !districts.length) tier = 1;
    else if (cityOk && postcodeOk && !village && !districts.length) tier = 2;

    const score =
      (tier === 1 ? 10000 : tier === 2 ? 5000 : 1000) +
      (cityOk ? 2000 : 0) +
      (primaryDistrictOk ? 1500 : (parentDistrictOk ? 1000 : 0)) +
      (villageExactBoundary ? 600 : (villageMatched ? 300 : 0)) +
      (postcodeOk ? 200 : 0) +
      (villageWordHits * 80);
    return { tier, score, cityOk, districtOk, villageMatched, postcodeOk };
  }
  function bestRegionOption(options, row, maxTier = 3) {
    let best = null;
    for (let index = 0; index < options.length; index++) {
      const el = options[index];
      const info = scoreRegionText(optionText(el), row);
      if (!info || info.tier > maxTier) continue;
      if (!best || info.score > best.info.score) best = { el, info, index };
    }
    return best;
  }
  function destinationQueries(row) {
    const village = cleanArea(row.recipient_village);
    const district = cleanArea(row.recipient_district);
    const city = cleanCity(row.recipient_city);
    const postcode = String(row.recipient_postcode || '').trim();
    const parents = districtAliasList(row).slice(1);
    const join = (...parts) => {
      const unique = [];
      for (const part of parts) {
        if (part && !unique.some(item => Q.norm(item) === Q.norm(part))) unique.push(part);
      }
      return unique.join(' ').trim();
    };
    const raw = [
      // Tier 1: exact village + city first
      ...(village && city ? [{ query: join(village, city), maxTier: 1 }] : []),
      // Tier 2: same district + city (picks exact village if Mile spells it differently e.g. TANJUNGBATU BARAT,
      // otherwise stays inside the exact same district!)
      ...(district && city ? [{ query: join(district, city), maxTier: 2 }] : []),
      // Parent district aliases for newer kecamatan splits (e.g. TUAH MADANI -> TAMPAN PEKANBARU)
      ...parents.map(parent => ({ query: join(parent, city), maxTier: 2 })),
      // Village alone (only accepted if city/district matches)
      ...(village ? [{ query: village, maxTier: 2 }] : []),
      // Postcode (only accepted if same district + city, or city-only row matching postcode)
      ...(/^\d{5}$/.test(postcode) ? [{ query: postcode, maxTier: 2 }] : []),
      // Last-resort city-level fallback so the queue never stalls
      ...(city && postcode ? [{ query: join(city, postcode), maxTier: 3 }] : []),
      ...(city ? [{ query: city, maxTier: 3 }] : [])
    ];
    const queries = [];
    for (const entry of raw) {
      if (!entry.query) continue;
      const existing = queries.find(item => Q.norm(item.query) === Q.norm(entry.query));
      if (existing) existing.maxTier = Math.max(existing.maxTier, entry.maxTier);
      else queries.push(entry);
    }
    return queries;
  }
  function destinationLocked() {
    return /^\d{5}$/.test(one('input[placeholder="KODE POS"]').value.trim()) &&
      Boolean(one('input[placeholder="KODE ZONA"]').value.trim());
  }
  async function destination(row) {
    const owner = current;
    const input = one('#addressDetail');
    const queries = destinationQueries(row);
    if (!queries.length) throw new Error('Wilayah tujuan kosong pada Excel.');
    dismissAutocomplete(one('#namapenerima'));
    const hasScopedList = Boolean(all('.el-autocomplete-suggestion.alamat').length ||
      (controlledSuggestionId(input) && controlledSuggestionId(input) !== 'id' && document.getElementById(controlledSuggestionId(input))));
    const excludedBoxes = hasScopedList ? new Set() : new Set(all('.el-autocomplete-suggestion').filter(visible));
    let deferredCandidate = null;

    for (let index = 0; index < queries.length; index++) {
      const { query, maxTier } = queries[index];
      const baseTimeout = queries.length === 1 ? 20000 : index === 0 ? 4500 : 3500;
      const maxTimeout = queries.length === 1 ? 20000 : 12000;
      const beforeValue = input.value;
      fill(input, query, true);
      let picked = false;
      let pickedText = '';
      const started = Date.now();
      while (Date.now() - started < maxTimeout) {
        if (owner && (owner.cancelled || owner !== current) && !owner.submitted) throw new Error('Antrean dijeda atau direset.');
        // Mile auto-selects when the API returns exactly 1 result (no dropdown <li> shown).
        const currentValue = input.value.trim();
        if (destinationLocked() && currentValue && Q.norm(currentValue) !== Q.norm(query) && currentValue !== beforeValue) {
          const autoScore = scoreRegionText(currentValue, row);
          if (autoScore && autoScore.tier <= maxTier) return;
          if (autoScore && (!deferredCandidate || autoScore.score > deferredCandidate.score)) {
            deferredCandidate = { query, score: autoScore.score };
          }
          break;
        }
        const options = suggestionOptions(input, { excludedBoxes, regionOnly: true });
        if (options.length) {
          const best = bestRegionOption(options, row, maxTier);
          if (best) {
            pickedText = optionText(best.el);
            best.el.click();
            picked = true;
            break;
          }
          // Record any city-compatible fallback in case all stricter queries fail.
          const fallback = bestRegionOption(options, row, 3);
          if (fallback && (!deferredCandidate || fallback.info.score > deferredCandidate.score)) {
            deferredCandidate = { query, score: fallback.info.score };
          }
          // Dropdown already loaded with no acceptable match for this query's tier; move to next query.
          if (Date.now() - started >= 600 && !suggestionLoading(input, excludedBoxes)) break;
        }
        if (Date.now() - started >= baseTimeout && !suggestionLoading(input, excludedBoxes)) break;
        await sleep(150);
      }
      if (picked) {
        let lastClick = Date.now();
        await wait(() => {
          if (destinationLocked() && Boolean(input.value.trim())) return true;
          if (Date.now() - lastClick >= 750) {
            const retryOptions = suggestionOptions(input, { excludedBoxes, regionOnly: true });
            const retryBest = bestRegionOption(retryOptions, row, maxTier) || (retryOptions.length ? { el: retryOptions[0] } : null);
            if (retryBest?.el) {
              lastClick = Date.now();
              retryBest.el.click();
            }
          }
          return false;
        }, 'kode pos dan kode zona Mile terkunci', 10000, owner);
        return;
      }
    }
    // If a deferred city-level candidate was seen earlier, use it now rather than stalling.
    if (deferredCandidate) {
      fill(input, deferredCandidate.query, true);
      const started = Date.now();
      while (Date.now() - started < 5000) {
        if (owner && (owner.cancelled || owner !== current) && !owner.submitted) throw new Error('Antrean dijeda atau direset.');
        const currentValue = input.value.trim();
        if (destinationLocked() && currentValue && Q.norm(currentValue) !== Q.norm(deferredCandidate.query)) return;
        const options = suggestionOptions(input, { excludedBoxes, regionOnly: true });
        const best = bestRegionOption(options, row, 3);
        if (best) {
          best.el.click();
          await wait(() => destinationLocked() && Boolean(input.value.trim()), 'kode pos dan kode zona Mile terkunci', 10000, owner);
          return;
        }
        await sleep(150);
      }
    }
    throw new Error('Pilihan wilayah tujuan Mile tidak muncul untuk: ' + queries[0].query);
  }
  function totalCost(dialog) {
    // Label is deliberately required: unrelated amounts must never become the cost limit.
    const labels = all('label, .el-form-item__label, .total span', dialog).filter(visible).filter(el => /^(TOTAL TAGIHAN|TOTAL PEMBAYARAN|TOTAL BAYAR|GRAND TOTAL)$/.test(Q.norm(el.textContent).replace(/\s*:$/, '')));
    if (labels.length !== 1) return NaN;
    const parent = labels[0].closest('.el-form-item') || labels[0].parentElement;
    const value = parent.querySelector('input')?.value || parent.textContent.replace(labels[0].textContent, '');
    const cleaned = String(value).replace(/Rp\.?|\s/gi, '').replace(/\./g, '').replace(',', '.');
    return /^\d+(?:\.\d+)?$/.test(cleaned) ? Number(cleaned) : NaN;
  }
  async function submit(button) {
    if (!current || current.submitting || current.submitted || current.cancelled) return;
    if (button.disabled || !visible(button)) throw new Error('Tombol Selesai belum siap.');
    applyExcelSender();
    applyExcelRecipient();
    current.submitting = true;
    await send('SUBMIT_INTENT'); // Durable status must precede the irreversible click.
    current.submitted = true; current.permitClick = true;
    status('Menunggu Mile membuka daftar transaksi.');
    button.click(); current.permitClick = false;
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (!current || Q.norm(button?.textContent) !== 'SELESAI') return;
    if (current.permitClick) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (current.paymentReady && !current.submitted) submit(button).catch(fail);
  }, true);
  async function fail(error) {
    status(error.message || String(error));
    try { await send('FORM_ERROR', { error:error.message || String(error) }); } catch (_) { /* Retain local guard when storage is unavailable. */ }
    if (!current?.submitted) current = null;
  }
  async function run(row, options) {
    const owner=current;
    const step=async promise=>{const value=await promise;if(current!==owner||owner.cancelled)throw new Error('Antrean direset atau dijeda.');return value;};
    await step(readyForm());
    if (one('#namapenerima').value.trim() || one('#ref_no').value.trim() || exactButton('Ubah Data')) throw new Error('Form Mile sudah berisi transaksi. Buka form CN23 baru yang kosong dahulu.');
    status(`Mengisi ${row.queue_id} · ${row.recipient_name}`);
    if (row.customer_mode === 'KORPORAT') {
      for (const id of ['namapengirim', 'phonePengirim', 'alamatPengirim']) byId(id, '');
      const field = one('input[name="pelanggan"]'); fill(field, row.customer_code);
      await step(send('PROGRESS', { phase:'customer_loading' }));
      field.focus();
      for (const type of ['keydown', 'keypress', 'keyup']) field.dispatchEvent(new KeyboardEvent(type, { key:'Enter', code:'Enter', keyCode:13, which:13, bubbles:true }));
      status(`Memuat pelanggan ${row.customer_code}…`);
      await step(wait(() => Q.norm(field.value).includes(Q.norm(row.customer_code)) &&
        one('#namapengirim').value.trim() && one('#phonePengirim').value.trim() && one('#alamatPengirim').value.trim() &&
        !all('.el-loading-mask').some(visible), 'nama dan alamat pelanggan setelah Enter', 45000));
      await step(send('PROGRESS', { phase:'filling', customerResolved:{sender_name:one('#namapengirim').value.trim(),sender_phone:one('#phonePengirim').value.trim(),sender_address:one('#alamatPengirim').value.trim()} }));
      status(`Mengisi ${row.queue_id} · ${row.recipient_name}`);
    }
    if (row.customer_mode !== 'KORPORAT' || options.senderSource !== 'mile') {
      current.excelSender=Object.fromEntries(Object.values(senderFields).map(key=>[key,String(row[key]??'')]));
      applyExcelSender();
    }
    current.excelRecipient = {};
    for (const [id, key] of Object.entries(recipientFields)) {
      const field = one('#' + id);
      const value = Q.recipientLimits[key] ? Q.recipientText(row[key], key, field.maxLength) : String(row[key] ?? '');
      current.excelRecipient[id] = value;
      fill(field, value);
      if (id === 'namapenerima') dismissAutocomplete(field);
    }
    await step(destination(row));
    applyExcelRecipient();
    await step(autocomplete(one('#service'), row.service_code, text => text === Q.norm(row.service_code) || text.startsWith(Q.norm(row.service_code) + ' ')));
    await step(select(one('#COD'), ['NON-COD'])); await step(select(one('#Jenis_Barang'), ['Dokumen']));
    for (const [id, key] of Object.entries({ ref_no:'ref_no', instruksi_pengiriman:'shipping_instruction', koli_description:'description', koli_length:'length_cm', koli_width:'width_cm', koli_height:'height_cm' })) byId(id, row[key]);
    await step(select(selectContaining('Dokumen / Documents'), ['Dokumen / Documents']));
    await step(select(selectContaining('Ecommerce/Biasa'), ['Ecommerce/Biasa']));
    await step(wait(() => !one('input[placeholder="Pilih HSCODE"]').disabled, 'detail item'));
    byPlaceholder('NPWP', row.npwp);
    await step(autocomplete(one('input[placeholder="Pilih HSCODE"]'), row.hs_code, text => text.startsWith(row.hs_code)));
    for (const [placeholder, key] of Object.entries({ 'Nama Barang':'item_name', 'Jumlah Barang':'quantity', Rupiah:'item_value_idr', Berat:'weight_kg', 'Imei 1':'imei_1', 'Imei 2':'imei_2' })) byPlaceholder(placeholder, row[key]);
    const country = one('input[placeholder="Negara Asal"]');
    if (country.value !== 'ID') await step(autocomplete(country, 'ID', text => text === 'ID' || text.startsWith('ID ')));
    await step(select(selectContaining('EN - Envelope'), ['EN-Envelope', 'EN - Envelope', 'Envelope']));
    const pdriSelect = selectContaining('Insurance');
    const pdriContainer = pdriSelect.closest('.el-select');
    if (row.insurance === 'Y') {
      pdriSelect.click(); const option = await step(wait(() => all('.el-select-dropdown__item').filter(visible).find(el => /^(INSURANCE|ASURANSI)$/.test(Q.norm(el.textContent))), 'Insurance')); option.click();
      if (!/INSURANCE|ASURANSI/i.test(pdriContainer.textContent)) throw new Error('Asuransi belum terkunci.');
    } else if (/INSURANCE|ASURANSI/i.test(all('.el-tag', pdriContainer).map(el => el.textContent).join(' '))) throw new Error('Asuransi sudah terpilih pada form tanpa asuransi. Buka form baru.');
    await step(wait(() => Number(one('#koli_weight').value) === Number(row.weight_kg) && Number(one('#harga_barang').value) === 20000, 'berat/nilai barang dari detail item'));
    applyExcelSender();
    applyExcelRecipient();
    const calculate = exactButton('Proses Hitung PDRI'); if (!calculate) throw new Error('Proses Hitung PDRI belum aktif.'); calculate.click();
    await step(wait(() => exactButton('Ubah Data') && exactButton('Pembayaran'), 'hasil hitung PDRI', 45000));
    exactButton('Pembayaran').click();
    const dialog = await step(wait(() => all('.el-dialog').filter(visible).find(el => exactButton('Selesai', el)), 'jendela pembayaran'));
    const payment = await step(wait(() => {
      const fields = all('.select-payment input, .el-select input', dialog).filter(visible);
      return fields.length === 1 && !fields[0].disabled && fields[0];
    }, 'kolom metode pembayaran'));
    status(`Memilih ${row.payment_method} · ${row.recipient_name}`);
    await step(select(payment, row.payment_method === 'CASH' ? ['Cash'] : row.payment_method === 'CREDIT' ? ['CREDIT'] : ['Invoice']));
    await step(send('FILLED')); current.paymentReady = true;
    const button = exactButton('Selesai', dialog);
    if (options.autoSubmit !== false) {
      const amount = totalCost(dialog);
      if (options.maxCost > 0 && (!Number.isFinite(amount) || amount > options.maxCost)) throw new Error('Tagihan melampaui batas biaya yang ditetapkan.');
      await step(submit(button));
    } else status(`${row.recipient_name} siap. Periksa data dan biaya, lalu klik Selesai di Mile.`);
  }
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type === 'CN23_FILL') {
      if (current) { reply({ accepted:false, error:'Form masih memiliki kiriman aktif. Muat ulang form kosong dahulu.' }); return; }
      current = { token:message.token, cancelled:false, submitted:false, paymentReady:false };
      const owner=current;
      reply({ accepted:true,version:Q.VERSION,pageId,formId:formState().formId }); run(message.row, message.options || {}).catch(error=>{if(current===owner)void fail(error);});
    } else if (message.type === 'CN23_PROBE') {
      reply({accepted:true,...formState()});
    } else if (message.type === 'CN23_RESET') {
      if(current)current.cancelled=true;
      current=null;reply({accepted:true,version:Q.VERSION});
    } else if (message.type === 'CN23_PAUSE') {
      if (current?.token === message.token) {
        current.cancelled = true; status('Dijeda. Transaksi yang sudah ditekan Selesai dapat diperiksa di Mile.');
        if (!current.submitted && current.paymentReady) void fail(new Error('Dijeda sebelum Selesai. Buka form kosong untuk melanjutkan.'));
        current?.cancelResolve?.();
      }
      reply({ accepted:true });
    } else if (message.type === 'CN23_FINISHED') {
      current = null; status('Transaksi selesai. Melanjutkan antrean…'); reply({ accepted:true });
    }
    return false;
  });
  // Mile can navigate with Vue Router without injecting content scripts again. Keep
  // the responder alive on every Mile route and retry readiness until acknowledged.
  setInterval(()=>void announceForm(),1000);
  setTimeout(()=>void announceForm(),200);
  readyForm().then(announceForm).catch(() => {});
})();

  })(contentChrome, MileCN23, MileCN23Compat);

  // Initialize background controller hooks
  for (const fn of installedListeners) {
    try { fn({ reason: 'userscript' }); } catch (_) {}
  }

  // Watch SPA route changes (Vue Router on expos.mile.app)
  let lastHref = location.href;
  function checkHrefChange() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    for (const fn of tabUpdatedListeners) {
      try { fn(TAB_ID, { url: lastHref, status: 'complete' }, { id: TAB_ID, url: lastHref }); } catch (_) {}
    }
  }
  window.addEventListener('popstate', checkHrefChange);
  window.addEventListener('hashchange', checkHrefChange);
  setInterval(checkHrefChange, 400);

  // Floating pill button for Firefox / Violentmonkey (replaces Chrome toolbar icon)
  function ensureTogglePill() {
    if (!document.body) return;
    if (document.getElementById('mile-cn23-userscript-toggle')) return;
    const btn = document.createElement('button');
    btn.id = 'mile-cn23-userscript-toggle';
    btn.type = 'button';
    btn.textContent = 'CN23 · ' + MileCN23.VERSION;
    btn.title = 'Buka atau tutup panel Mile CN23 Helper';
    btn.style.cssText = 'position:fixed;top:10px;right:16px;z-index:2147483647;border:1px solid #1d4ed8;border-radius:999px;background:#112b46;color:#fff;padding:7px 13px;font:700 12px/1.2 Arial,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.28)';
    btn.addEventListener('click', () => {
      const tab = { id: TAB_ID, url: location.href };
      for (const fn of actionListeners) {
        try { fn(tab); } catch (_) {}
      }
    });
    document.body.append(btn);
  }
  ensureTogglePill();
  setInterval(ensureTogglePill, 1500);
})();
