// ==UserScript==
// @name         Mile Kiriman Lokal Helper
// @namespace    https://mile.posnew.com/
// @version      0.1.1
// @description  Upload Excel khusus kiriman lokal / multi-paket dan entri otomatis di Mile (/new-transaction) hingga tombol Bayar.
// @author       mile.posnew.com
// @match        https://expos.mile.app/*
// @require      https://mile.posnew.com/downloads/xlsx.full.min.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @run-at       document-idle
// @downloadURL  https://mile.posnew.com/downloads/Mile-Kiriman-Lokal-Helper.user.js
// @updateURL    https://mile.posnew.com/downloads/Mile-Kiriman-Lokal-Helper.user.js
// ==/UserScript==

(() => {
  'use strict';
  const __scope = {};

  // 1. parser.js
  (function(globalThis, module) {
(function (root) {
  'use strict';
  const VERSION = '0.1.1';
  const FORM_PATH = '/new-transaction';
  const FORM_URL = 'https://expos.mile.app/new-transaction';

  const norm = value => String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const normRegion = value => norm(value)
    .replace(/\bKEP\b/g, 'KEPULAUAN')
    .replace(/\bSEI\b/g, 'SUNGAI');

  const cleanArea = value => String(value || '')
    .split(/[\/;]/)[0]
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanCity = value => cleanArea(value)
    .replace(/^(?:KABUPATEN|KAB\.?|KOTA)\s+/i, '')
    .trim();

  const cleanPhone = value => {
    const digits = String(value ?? '').replace(/[^\d+]/g, '');
    if (!digits) return '0';
    return digits.slice(0, 20);
  };

  function parseNumber(value, fallback = 0) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const raw = String(value ?? '').replace(/Rp\.?|\s/gi, '').trim();
    if (!raw) return fallback;
    // Handle "400,000" or "400.000" (thousands) vs "2.5" / "2,5" (decimal)
    let normalized = raw;
    if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw)) {
      normalized = raw.replace(/,/g, '');
    } else if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw)) {
      normalized = raw.replace(/\./g, '').replace(',', '.');
    } else if (/^\d+,\d{1,2}$/.test(raw)) {
      normalized = raw.replace(',', '.');
    } else {
      normalized = raw.replace(/,/g, '');
    }
    const num = Number(normalized);
    return Number.isFinite(num) ? num : fallback;
  }

  function parseBoolean(value) {
    const token = norm(value);
    return ['YA', 'Y', 'YES', 'TRUE', '1', 'ASURANSI', 'INSURANCE', 'CENTANG', 'AKTIF'].includes(token);
  }

  const HEADER_ALIASES = Object.freeze({
    customer_code: ['ID PELANGGAN', 'KODE PELANGGAN', 'CUSTOMER CODE', 'CUSTOMER ID', 'PELANGGAN'],
    ref_no: ['NAMA BARANG NO REFERENSI', 'NO REFERENSI', 'NOMOR REFERENSI', 'REFERENSI', 'REF NO', 'REF', 'NO REF'],
    sender_name: ['NAMA PENGIRIM', 'PENGIRIM', 'SENDER NAME'],
    sender_address: ['ALAMAT PENGIRIM', 'SENDER ADDRESS'],
    sender_phone: ['NO HP PENGIRIM', 'TELP PENGIRIM', 'TELEPON PENGIRIM', 'HP PENGIRIM', 'SENDER PHONE'],
    recipient_name: ['NAMA PENERIMA', 'PENERIMA', 'RECIPIENT NAME'],
    recipient_address: ['ALAMAT PENERIMA', 'RECIPIENT ADDRESS'],
    recipient_phone: ['NO HP PENERIMA', 'TELP PENERIMA', 'TELEPON PENERIMA', 'HP PENERIMA', 'RECIPIENT PHONE'],
    recipient_village: ['KELURAHAN', 'DESA', 'KELURAHAN DESA', 'SUB DISTRIK', 'RECIPIENT VILLAGE'],
    recipient_district: ['KECAMATAN', 'DISTRIK', 'RECIPIENT DISTRICT'],
    recipient_city: ['KOTA', 'KABUPATEN', 'KOTA KABUPATEN', 'KAB KOTA', 'RECIPIENT CITY'],
    recipient_postcode: ['KODE POS', 'POSTCODE', 'ZIP CODE', 'RECIPIENT POSTCODE'],
    service_code: ['PRODUK', 'SERVICE', 'LAYANAN', 'KODE LAYANAN', 'SERVICE CODE'],
    item_type: ['JENIS BARANG', 'ITEM TYPE'],
    cod: ['COD'],
    shipping_instruction: ['INSTRUKSI PENGIRIMAN', 'INSTRUKSI', 'SHIPPING INSTRUCTION'],
    description: ['DESKRIPSI BARANG', 'DESKRIPSI', 'ISI BARANG', 'DESCRIPTION'],
    insurance: ['ASURANSI', 'INSURANCE', 'SURCHARGE'],
    item_value_idr: ['HARGA BARANG', 'NILAI BARANG', 'ITEM VALUE IDR', 'ITEM VALUE', 'HARGA', 'NILAI'],
    weight_kg: ['BERAT', 'BERAT KG', 'WEIGHT', 'WEIGHT KG'],
    length_cm: ['PANJANG', 'PANJANG CM', 'LENGTH', 'LENGTH CM'],
    width_cm: ['LEBAR', 'LEBAR CM', 'WIDTH', 'WIDTH CM'],
    height_cm: ['TINGGI', 'TINGGI CM', 'HEIGHT', 'HEIGHT CM'],
    quantity: ['JUMLAH', 'QTY', 'QUANTITY', 'JUMLAH KOLI']
  });

  function mapRowHeaders(rawRow) {
    const byNorm = {};
    for (const [key, value] of Object.entries(rawRow || {})) {
      const k = norm(key);
      if (k && !(k in byNorm)) byNorm[k] = value;
    }
    const mapped = {};
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      for (const alias of aliases) {
        if (alias in byNorm && String(byNorm[alias] ?? '').trim() !== '') {
          mapped[field] = byNorm[alias];
          break;
        }
      }
    }
    return mapped;
  }

  function extractDestinationHints(row) {
    const addr = String(row.recipient_address || '').replace(/\s+/g, ' ').trim();
    let village = cleanArea(row.recipient_village);
    let district = cleanArea(row.recipient_district);
    let city = cleanCity(row.recipient_city);
    let postcode = String(row.recipient_postcode || '').trim();

    if (!postcode) {
      const zipMatch = addr.match(/\b(\d{5})\b/);
      if (zipMatch) postcode = zipMatch[1];
    }
    if (!village) {
      const m = addr.match(/\b(?:KEL(?:URAHAN)?\.?|DESA)\s+([A-Z0-9 .'-]+?)(?=\s*(?:,|;|\bKEC(?:AMATAN)?\.?|\bKOTA\b|\bKAB(?:UPATEN)?\.?|\bPROV(?:INSI)?\.?|\b\d{5}\b|$))/i);
      if (m) village = cleanArea(m[1]);
    }
    if (!district) {
      const m = addr.match(/\bKEC(?:AMATAN)?\.?\s+([A-Z0-9 .'-]+?)(?=\s*(?:,|;|\bKOTA\b|\bKAB(?:UPATEN)?\.?|\bPROV(?:INSI)?\.?|\b\d{5}\b|$))/i);
      if (m) district = cleanArea(m[1]);
    }
    if (!city) {
      const m = addr.match(/\b(?:KOTA|KAB(?:UPATEN)?\.?)\s+([A-Z0-9 .'-]+?)(?=\s*(?:,|;|\bPROV(?:INSI)?\.?|\b\d{5}\b|$))/i);
      if (m) city = cleanCity(m[1]);
    }
    return { village, district, city, postcode, address: addr };
  }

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

  function districtAliasList(hints) {
    const district = normRegion(hints.district);
    if (!district) return [];
    const city = normRegion(hints.city);
    const parents = DISTRICT_PARENT_ALIASES[`${city}|${district}`] || [];
    return [...new Set([district, ...parents])];
  }

  function hasBoundaryAfter(after, city) {
    const tail = after.trim();
    return !tail || /^(?:KAB|KOTA|KODE|KEC|KEL|\d{5})\b/.test(tail) || Boolean(city && tail.startsWith(city));
  }

  function scoreRegionText(rawText, hints) {
    const text = normRegion(rawText);
    if (!text) return null;
    const compact = text.replace(/ /g, '');
    const padded = ` ${text} `;
    const city = normRegion(hints.city);
    const cityCompact = city.replace(/ /g, '');
    const cityOk = !city || padded.includes(` ${city} `) || compact.includes(cityCompact);

    const districts = districtAliasList(hints);
    const primaryDistrict = districts[0] || '';
    const primaryDistrictCompact = primaryDistrict.replace(/ /g, '');
    const primaryDistrictOk = Boolean(primaryDistrict && (padded.includes(` ${primaryDistrict} `) || compact.includes(primaryDistrictCompact)));
    const parentDistrictOk = districts.slice(1).some(d => padded.includes(` ${d} `) || compact.includes(d.replace(/ /g, '')));
    const districtOk = !districts.length || primaryDistrictOk || parentDistrictOk;

    const village = normRegion(hints.village);
    const villageCompact = village.replace(/ /g, '');
    let villagePadded = padded;
    let villageSearchCompact = compact;
    if (village && primaryDistrictOk && primaryDistrict === village) {
      villagePadded = villagePadded.replace(` ${primaryDistrict} `, ' ');
      villageSearchCompact = villageSearchCompact.replace(primaryDistrictCompact, '');
    }
    const villageWordMatch = Boolean(village && villagePadded.includes(` ${village} `));
    const villageCompactMatch = Boolean(village && villageSearchCompact.includes(villageCompact));
    const villageMatched = villageWordMatch || villageCompactMatch;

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

    const postcode = String(hints.postcode || '').trim();
    const postcodeOk = /^\d{5}$/.test(postcode) && text.split(' ').includes(postcode);
    const villageWords = village ? village.split(' ').filter(w => w.length >= 3) : [];
    const villageWordHits = villageWords.filter(w => villagePadded.includes(` ${w} `) || villageSearchCompact.includes(w)).length;

    // When Excel provides a full address without explicit KEL./KEC./KOTA prefixes (e.g. postcode-only),
    // rank Mile options by how cleanly their locality words match hints.address.
    let addressBonus = 0;
    const addrNorm = normRegion(hints.address || '');
    if (addrNorm) {
      const addrPadded = ` ${addrNorm} `;
      const addrCompact = addrNorm.replace(/ /g, '');
      const stopWords = new Set(['KOTA', 'KAB', 'KABUPATEN', 'KODE', 'POS', 'TUJUAN', 'KEC', 'KECAMATAN', 'KEL', 'KELURAHAN', 'DESA', 'PROV', 'PROVINSI']);
      const localityPart = text.split(/\bKODE POS\b/)[0];
      const optionWords = [...new Set(localityPart.split(' ').filter(w => w.length >= 3 && !/^\d+$/.test(w) && !stopWords.has(w)))];
      let matchedCount = 0;
      let unmatchedCount = 0;
      for (const word of optionWords) {
        if (addrPadded.includes(` ${word} `) || addrCompact.includes(word)) matchedCount++;
        else unmatchedCount++;
      }
      addressBonus = (matchedCount * 60) - (unmatchedCount * 45);
    }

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
      (villageWordHits * 80) +
      addressBonus;
    return { tier, score, cityOk, districtOk, villageMatched, postcodeOk };
  }

  function destinationQueries(hints) {
    const { village, district, city, postcode } = hints;
    const parents = districtAliasList(hints).slice(1);
    const join = (...parts) => {
      const unique = [];
      for (const part of parts) {
        if (part && !unique.some(item => norm(item) === norm(part))) unique.push(part);
      }
      return unique.join(' ').trim();
    };
    const raw = [
      ...(village && city ? [{ query: join(village, city), maxTier: 1 }] : []),
      ...(district && city ? [{ query: join(district, city), maxTier: 2 }] : []),
      ...parents.map(parent => ({ query: join(parent, city), maxTier: 2 })),
      ...(village ? [{ query: village, maxTier: 2 }] : []),
      ...(/^\d{5}$/.test(postcode) ? [{ query: postcode, maxTier: 2 }] : []),
      ...(city && postcode ? [{ query: join(city, postcode), maxTier: 3 }] : []),
      ...(city ? [{ query: city, maxTier: 3 }] : [])
    ];
    const queries = [];
    for (const entry of raw) {
      if (!entry.query) continue;
      const existing = queries.find(item => norm(item.query) === norm(entry.query));
      if (existing) existing.maxTier = Math.max(existing.maxTier, entry.maxTier);
      else queries.push(entry);
    }
    return queries;
  }

  function parseRows(rawRows) {
    if (!Array.isArray(rawRows) || !rawRows.length) {
      throw new Error('File Excel kosong. Pastikan ada minimal 1 baris data kiriman.');
    }
    const nonEmpty = rawRows.filter(row => Object.values(row || {}).some(v => String(v ?? '').trim() !== ''));
    if (!nonEmpty.length || nonEmpty.length > 500) {
      throw new Error('Jumlah kiriman harus antara 1 sampai 500 baris.');
    }
    return nonEmpty.map((raw, idx) => {
      const rowNum = idx + 2;
      const m = mapRowHeaders(raw);
      const sender_name = String(m.sender_name || '').replace(/\s+/g, ' ').trim();
      const sender_address = String(m.sender_address || '').replace(/\s+/g, ' ').trim();
      const recipient_name = String(m.recipient_name || '').replace(/\s+/g, ' ').trim();
      const recipient_address = String(m.recipient_address || '').replace(/\s+/g, ' ').trim();
      if (!sender_name) throw new Error(`Baris ${rowNum}: Nama Pengirim belum diisi.`);
      if (!sender_address) throw new Error(`Baris ${rowNum}: Alamat Pengirim belum diisi.`);
      if (!recipient_name) throw new Error(`Baris ${rowNum}: Nama Penerima belum diisi.`);
      if (!recipient_address) throw new Error(`Baris ${rowNum}: Alamat Penerima belum diisi.`);

      const hints = extractDestinationHints({
        recipient_address,
        recipient_village: m.recipient_village,
        recipient_district: m.recipient_district,
        recipient_city: m.recipient_city,
        recipient_postcode: m.recipient_postcode
      });
      if (!hints.village && !hints.district && !hints.city && !hints.postcode) {
        throw new Error(`Baris ${rowNum}: Wilayah tujuan tidak terbaca dari Alamat Penerima maupun kolom wilayah.`);
      }

      const weight_kg = parseNumber(m.weight_kg, 0);
      if (!Number.isFinite(weight_kg) || weight_kg <= 0) {
        throw new Error(`Baris ${rowNum}: Berat harus berupa angka lebih dari 0.`);
      }

      const item_value_idr = Math.max(0, Math.round(parseNumber(m.item_value_idr, 0)));
      const length_cm = Math.max(0, parseNumber(m.length_cm, 0));
      const width_cm = Math.max(0, parseNumber(m.width_cm, 0));
      const height_cm = Math.max(0, parseNumber(m.height_cm, 0));
      const quantity = Math.max(1, Math.round(parseNumber(m.quantity, 1)));
      const service_code = String(m.service_code || 'PKH').trim().toUpperCase().split(/[\s-]/)[0];
      const insurance = parseBoolean(m.insurance);
      const item_type = /^DOK/i.test(String(m.item_type || '')) ? 'Dokumen' : 'Paket';
      const cod = /^COD$/i.test(String(m.cod || '').trim()) ? 'COD' : 'NON-COD';

      return {
        id: `LOKAL-${idx + 1}`,
        status: 'ready',
        error: '',
        data: {
          customer_code: String(m.customer_code || '').trim(),
          ref_no: String(m.ref_no || '').replace(/\s+/g, ' ').trim(),
          sender_name,
          sender_phone: cleanPhone(m.sender_phone),
          sender_address,
          recipient_name,
          recipient_phone: cleanPhone(m.recipient_phone),
          recipient_address,
          destination: hints,
          service_code,
          item_type,
          cod,
          shipping_instruction: String(m.shipping_instruction || '').replace(/\s+/g, ' ').trim(),
          description: String(m.description || '').replace(/\s+/g, ' ').trim(),
          insurance,
          item_value_idr,
          weight_kg,
          length_cm,
          width_cm,
          height_cm,
          quantity
        }
      };
    });
  }

  const api = {
    VERSION,
    FORM_PATH,
    FORM_URL,
    norm,
    normRegion,
    cleanPhone,
    parseNumber,
    parseBoolean,
    extractDestinationHints,
    scoreRegionText,
    destinationQueries,
    parseRows
  };
  root.MileLokal = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

  })(__scope, undefined);

  const MileLokal = __scope.MileLokal;

  // 2. lokal.js
  (function(MileLokal) {
/* Mile Lokal Helper — otomatisasi entri kiriman lokal / multi-paket pada https://expos.mile.app/new-transaction */
(() => {
  'use strict';
  const L = MileLokal;
  if (document.documentElement.dataset.mileLokalLoaded === L.VERSION) return;
  document.documentElement.dataset.mileLokalLoaded = L.VERSION;

  const STORAGE_KEY = 'mileLokalQueue_v1';
  const hasGMGet = typeof GM_getValue === 'function';
  const hasGMSet = typeof GM_setValue === 'function';

  function isLocalFormPage() {
    return location.pathname === L.FORM_PATH || location.pathname === L.FORM_PATH + '/';
  }

  async function saveState(state) {
    const serialized = JSON.stringify(state);
    try {
      if (hasGMSet) await Promise.resolve(GM_setValue(STORAGE_KEY, serialized));
      else localStorage.setItem(STORAGE_KEY, serialized);
    } catch (_) {}
  }

  async function loadState() {
    try {
      let raw;
      if (hasGMGet) raw = await Promise.resolve(GM_getValue(STORAGE_KEY, null));
      else raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { fileName: '', rows: [], completed: false };
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed && Array.isArray(parsed.rows)) return parsed;
    } catch (_) {}
    return { fileName: '', rows: [], completed: false };
  }

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = el => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const one = (selector, root = document) => {
    const list = all(selector, root).filter(visible);
    if (list.length !== 1) throw new Error(`Kolom tidak ditemukan atau ganda: ${selector}`);
    return list[0];
  };

  let state = { fileName: '', rows: [], completed: false };
  let running = false;
  let cancelFlag = false;
  let panel = null;
  let statusMessage = '';
  let errorMessage = '';

  function setStatus(msg) {
    statusMessage = msg;
    let bar = document.getElementById('mile-lokal-status');
    if (!bar && document.body) {
      bar = document.createElement('aside');
      bar.id = 'mile-lokal-status';
      Object.assign(bar.style, {
        position: 'fixed', bottom: '12px', left: '12px', right: '390px', zIndex: '2147483646',
        background: '#0f2942', color: '#fff', padding: '12px 16px', borderRadius: '10px',
        boxShadow: '0 4px 20px rgba(0,0,0,.3)', font: '13px/1.4 Arial,sans-serif'
      });
      document.body.append(bar);
    }
    if (bar) bar.textContent = `Mile Lokal Helper · ${msg}`;
    panel?.render();
  }

  function clearStatusBar() {
    document.getElementById('mile-lokal-status')?.remove();
  }

  function showCompletionBanner(total) {
    let notice = document.getElementById('mile-lokal-complete');
    if (!notice && document.body) {
      notice = document.createElement('div');
      notice.id = 'mile-lokal-complete';
      document.body.append(notice);
    }
    if (!notice) return;
    const text = document.createElement('span');
    text.textContent = `Selesai: ${total} kiriman masuk ke jendela Pembayaran. Periksa Total Tagihan, pilih metode pembayaran, lalu klik Selesai di Mile.`;
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Tutup pemberitahuan');
    close.style.cssText = 'border:0;background:transparent;color:#fff;font:22px Arial;cursor:pointer;padding:0 4px;flex:none';
    close.addEventListener('click', () => notice.remove());
    notice.replaceChildren(text, close);
    notice.setAttribute('role', 'status');
    notice.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:90vw;padding:14px 22px;background:#166534;color:#fff;border-radius:12px;box-shadow:0 6px 28px rgba(0,0,0,.3);font:14px Arial,sans-serif;display:flex;align-items:center;gap:14px';
  }

  async function wait(fn, description, timeout = 20000) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if (cancelFlag) throw new Error('Proses dijeda oleh operator.');
      const res = fn();
      if (res) return res;
      await sleep(150);
    }
    throw new Error(`Mile belum siap: ${description}.`);
  }

  function resetScroll(el) {
    if (!el) return;
    try { if (typeof el.setSelectionRange === 'function') el.setSelectionRange(0, 0); } catch (_) {}
    el.scrollLeft = 0;
  }

  function setInputValue(el, value) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value ?? ''));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function fill(el, value, keepFocus = false) {
    if (el.disabled || el.readOnly) throw new Error('Kolom belum dapat diisi: ' + (el.id || el.placeholder || el.name));
    el.focus();
    setInputValue(el, value);
    if (!keepFocus) {
      resetScroll(el);
      el.blur();
      el.scrollLeft = 0;
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => { if (document.activeElement !== el) resetScroll(el); });
      }
      setTimeout(() => { if (document.activeElement !== el) resetScroll(el); }, 80);
    }
  }

  async function fillSettled(el, value) {
    if (el.disabled || el.readOnly) throw new Error('Kolom belum dapat diisi: ' + (el.id || el.placeholder || el.name));
    el.focus();
    setInputValue(el, value);
    // Allow Vue nextTick to sync the new :value prop into Element UI <el-input> BEFORE blur()
    // triggers Element UI's el.form.blur validation (prevents stale "0" -> "Berat harus angka").
    await sleep(80);
    resetScroll(el);
    el.blur();
    el.scrollLeft = 0;
    await sleep(40);
    if (document.activeElement !== el) resetScroll(el);
  }

  async function fillWeight(value) {
    const el = one('#koli_weight');
    const strVal = String(value ?? '');
    for (let attempt = 0; attempt < 4; attempt++) {
      await fillSettled(el, strVal);
      const formItem = el.closest('.el-form-item');
      const hasError = Boolean(formItem && (formItem.classList.contains('is-error') || all('.el-form-item__error', formItem).some(visible)));
      if (!hasError && L.parseNumber(el.value, 0) === L.parseNumber(strVal, 0)) return;
      // Clear & re-enter to force Vue + Element UI re-validation on blur
      el.focus();
      setInputValue(el, '');
      await sleep(60);
      setInputValue(el, strVal);
      await sleep(120);
      el.blur();
      await sleep(120);
    }
    const formItem = el.closest('.el-form-item');
    const errEl = formItem && all('.el-form-item__error', formItem).find(visible);
    if (errEl) throw new Error(`Validasi Berat gagal (${el.value}): ${errEl.textContent.trim()}`);
  }

  function dismissAutocomplete(el) {
    if (!el) return;
    for (const type of ['keydown', 'keyup']) {
      el.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
    }
    resetScroll(el);
    el.blur();
    el.scrollLeft = 0;
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    setTimeout(() => { if (document.activeElement !== el) resetScroll(el); }, 80);
  }

  function isButtonEnabled(el) {
    return Boolean(el && visible(el) && !el.disabled && !el.classList.contains('is-disabled') && !el.classList.contains('is-loading'));
  }

  function findActionButton(kind) {
    const buttons = all('button').filter(isButtonEnabled);
    if (kind === 'Bayar') {
      const byName = buttons.find(el => el.name === 'pembayaran');
      if (byName) return byName;
    }
    const target = L.norm(kind);
    const altHint = kind === 'Koli' ? 'ALT W' : kind === 'Paket' ? 'ALT R' : kind === 'Bayar' ? 'ALT P' : '';
    return buttons.find(el => {
      if (el.id === 'deleteKoli' || el.name === 'editkoli' || /^deleteKoli/i.test(el.name || '')) return false;
      const t = L.norm(el.textContent);
      if (t === target || t.startsWith(target + ' ')) return true;
      if (altHint && t.includes(target) && t.includes(altHint)) return true;
      return false;
    });
  }

  async function waitActionButton(kind, label) {
    try {
      return await wait(() => !loadingActive() && findActionButton(kind), `tombol ${label} aktif`, 15000);
    } catch (err) {
      const formErr = all('.el-form-item__error').filter(visible).map(el => el.textContent.trim()).filter(Boolean);
      if (formErr.length) throw new Error(`Tombol ${label} belum aktif (${formErr.join('; ')}).`);
      throw err;
    }
  }

  function visibleWarningBoxText() {
    const boxes = all('.el-message-box__wrapper .el-message-box, .el-message-box').filter(visible);
    if (!boxes.length) return '';
    return (boxes[0].querySelector('.el-message-box__message')?.textContent || boxes[0].textContent || '').replace(/\s+/g, ' ').trim();
  }

  function loadingActive() {
    return all('.el-loading-mask').some(visible);
  }

  async function ensureByProvinsiOff() {
    const switches = all('[role="switch"]').filter(visible);
    const byProv = switches.find(sw => {
      const item = sw.closest('.el-form-item');
      return item && /BY PROVINSI/i.test(item.textContent || '');
    }) || switches[0];
    if (!byProv) return;
    const isChecked = byProv.classList.contains('is-checked') ||
      byProv.getAttribute('aria-checked') === 'true' ||
      Boolean(byProv.querySelector('input[type="checkbox"]')?.checked);
    if (isChecked) {
      const target = byProv.querySelector('.el-switch__core') || byProv;
      target.click();
      await wait(() => all('#addressDetail').some(visible), 'kolom alamat (#addressDetail) setelah mematikan By Provinsi', 10000);
      await sleep(250);
    }
  }

  async function ensureCustomer(row) {
    if (!row.customer_code) return;
    const input = all('input[name="pelanggan"]').filter(visible)[0];
    if (!input) return;
    if (input.disabled) return; // Already locked from an earlier Paket in the same transaction
    if (L.norm(input.value) === L.norm(row.customer_code) && all('#namapengirim').filter(visible)[0]?.value.trim()) return;
    fill(input, row.customer_code, true);
    input.focus();
    for (const type of ['keydown', 'keypress', 'keyup']) {
      input.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    }
    setStatus(`Memuat ID Pelanggan ${row.customer_code}…`);
    await wait(() => !loadingActive() && Boolean(all('#namapengirim').filter(visible)[0]?.value.trim()), 'hasil lookup ID Pelanggan', 30000);
    await sleep(400);
  }

  function applySender(row) {
    const pairs = [
      ['#namapengirim', row.sender_name],
      ['#phonePengirim', row.sender_phone],
      ['#alamatPengirim', row.sender_address]
    ];
    for (const [sel, val] of pairs) {
      const field = one(sel);
      if (field.value !== val) {
        fill(field, '');
        fill(field, val);
        if (sel === '#namapengirim') dismissAutocomplete(field);
      }
      if (field.value !== val) throw new Error('Kolom pengirim belum terisi: ' + sel);
    }
  }

  function applyRecipient(row) {
    const nameField = one('#namapenerima');
    dismissAutocomplete(nameField);
    const pairs = [
      ['#namapenerima', row.recipient_name],
      ['#phonePenerima', row.recipient_phone],
      ['#alamatPenerima', row.recipient_address]
    ];
    for (const [sel, val] of pairs) {
      const field = one(sel);
      if (field.value !== val) {
        fill(field, val);
        if (sel === '#namapenerima') dismissAutocomplete(field);
      }
      if (field.value !== val) throw new Error('Kolom penerima belum terisi: ' + sel);
    }
  }

  const emptySuggestion = /^(?:NO DATA|TIDAK ADA DATA|DATA TIDAK DITEMUKAN|LOADING|MEMUAT)$/;
  function optionText(el) {
    const parts = [...el.childNodes].map(n => n.textContent).filter(Boolean);
    return L.norm(parts.length > 1 ? parts.join(' ') : el.textContent);
  }
  function looksLikeContactSuggestion(text) {
    return /(?:^|[^0-9])(?:0|62)\d{7,14}(?:$|[^0-9])/.test(text) && !/\bKODE (?:POS|TUJUAN)\b/.test(text);
  }
  function addressSuggestionRoots(input, excludedBoxes) {
    const alamatBoxes = all('.el-autocomplete-suggestion.alamat');
    if (alamatBoxes.length) return alamatBoxes.filter(visible);
    const activeDesc = input.getAttribute('aria-activedescendant') || '';
    const activeListId = activeDesc.replace(/-item--?\d+$/, '');
    if (activeListId) {
      const list = document.getElementById(activeListId);
      if (list) return visible(list) ? [list] : [];
    }
    return all('.el-autocomplete-suggestion').filter(box => visible(box) && !excludedBoxes.has(box));
  }
  function addressOptions(input, excludedBoxes) {
    const items = [];
    for (const root of addressSuggestionRoots(input, excludedBoxes)) {
      const box = root.closest('.el-autocomplete-suggestion');
      if (box?.classList.contains('is-loading')) continue;
      for (const el of all('li', root)) {
        if (!visible(el) || el.classList.contains('is-disabled') || el.querySelector('.el-icon-loading')) continue;
        const text = optionText(el);
        if (!text || emptySuggestion.test(text) || looksLikeContactSuggestion(text)) continue;
        items.push(el);
      }
    }
    return items;
  }
  function addressLoading(input, excludedBoxes) {
    return addressSuggestionRoots(input, excludedBoxes).some(root =>
      Boolean(root.closest('.el-autocomplete-suggestion')?.classList.contains('is-loading') || all('.el-icon-loading', root).some(visible))
    );
  }
  function bestAddressOption(options, hints, maxTier) {
    let best = null;
    for (const el of options) {
      const info = L.scoreRegionText(optionText(el), hints);
      if (!info || info.tier > maxTier) continue;
      if (!best || info.score > best.info.score) best = { el, info };
    }
    return best;
  }
  function destinationLocked() {
    const pos = all('input[placeholder="KODE POS"]').filter(visible)[0];
    const zone = all('input[placeholder="KODE ZONA"]').filter(visible)[0];
    return Boolean(pos && /^\d{5}$/.test(pos.value.trim()) && zone && zone.value.trim());
  }

  async function ensureDestination(row) {
    const input = one('#addressDetail');
    // Reuse already-locked destination when subsequent Paket rows share the same destination
    if (destinationLocked() && input.value.trim()) {
      const lockedPostcode = all('input[placeholder="KODE POS"]').filter(visible)[0]?.value.trim() || '';
      const existingScore = L.scoreRegionText(`${input.value} ${lockedPostcode}`, row.destination);
      if (existingScore && existingScore.tier <= 2) return;
    }
    dismissAutocomplete(one('#namapenerima'));
    const hasAlamat = all('.el-autocomplete-suggestion.alamat').length > 0;
    const excludedBoxes = hasAlamat ? new Set() : new Set(all('.el-autocomplete-suggestion').filter(visible));
    const queries = L.destinationQueries(row.destination);
    if (!queries.length) throw new Error('Wilayah tujuan kosong.');

    let deferred = null;
    for (let idx = 0; idx < queries.length; idx++) {
      const { query, maxTier } = queries[idx];
      const baseTimeout = idx === 0 ? 4500 : 3500;
      const beforeVal = input.value;
      fill(input, query, true);
      let picked = false;
      const started = Date.now();
      while (Date.now() - started < 12000) {
        if (cancelFlag) throw new Error('Proses dijeda oleh operator.');
        const cur = input.value.trim();
        if (destinationLocked() && cur && L.norm(cur) !== L.norm(query) && cur !== beforeVal) {
          const autoScore = L.scoreRegionText(cur, row.destination);
          if (autoScore && autoScore.tier <= maxTier) return;
          if (autoScore && (!deferred || autoScore.score > deferred.score)) deferred = { query, score: autoScore.score };
          break;
        }
        const opts = addressOptions(input, excludedBoxes);
        if (opts.length) {
          const best = bestAddressOption(opts, row.destination, maxTier);
          if (best) {
            best.el.click();
            picked = true;
            break;
          }
          const fb = bestAddressOption(opts, row.destination, 3);
          if (fb && (!deferred || fb.info.score > deferred.score)) deferred = { query, score: fb.info.score };
          if (Date.now() - started >= 600 && !addressLoading(input, excludedBoxes)) break;
        }
        if (Date.now() - started >= baseTimeout && !addressLoading(input, excludedBoxes)) break;
        await sleep(150);
      }
      if (picked) {
        await wait(() => destinationLocked() && Boolean(input.value.trim()), 'kode pos dan kode zona Mile terkunci', 10000);
        return;
      }
    }
    if (deferred) {
      fill(input, deferred.query, true);
      const started = Date.now();
      while (Date.now() - started < 5000) {
        if (cancelFlag) throw new Error('Proses dijeda oleh operator.');
        const opts = addressOptions(input, excludedBoxes);
        const best = bestAddressOption(opts, row.destination, 3);
        if (best) {
          best.el.click();
          await wait(() => destinationLocked() && Boolean(input.value.trim()), 'kode pos dan kode zona Mile terkunci', 10000);
          return;
        }
        await sleep(150);
      }
    }
    throw new Error('Pilihan wilayah tujuan tidak ditemukan di Mile untuk: ' + queries[0].query);
  }

  async function ensureService(row) {
    const input = one('#service');
    if (input.disabled) return;
    const code = L.norm(row.service_code);
    if (L.norm(input.value) === code || L.norm(input.value).startsWith(code + ' ')) return;
    fill(input, row.service_code, true);
    input.focus();
    const opt = await wait(() => {
      const list = all('.el-autocomplete-suggestion li').filter(visible);
      return list.find(el => {
        const t = L.norm(el.textContent);
        const ot = optionText(el);
        return t === code || t.startsWith(code + ' ') || ot === code || ot.startsWith(code + ' ');
      });
    }, `pilihan produk ${row.service_code}`, 15000);
    opt.click();
    await sleep(300);
  }

  async function selectDropdownOption(input, label) {
    if (input.disabled) return;
    const target = L.norm(label);
    if (L.norm(input.value) === target) return;
    const container = input.closest('.el-select');
    let lastOpen = 0;
    const opt = await wait(() => {
      const items = all('.el-select-dropdown__item').filter(visible).filter(el => L.norm(el.textContent) === target && !el.classList.contains('is-disabled'));
      if (items.length) return items[0];
      if (Date.now() - lastOpen >= 700) {
        lastOpen = Date.now();
        input.focus();
        (container || input).click();
      }
      return false;
    }, `pilihan ${label}`, 10000);
    opt.click();
    await wait(() => L.norm(input.value) === target, `pilihan ${label} terkunci`, 8000);
  }

  async function ensureInsurance(row) {
    const container = all('.el-select.select-package').filter(visible)[0] ||
      all('input[placeholder="Pilih Surcharge"]').filter(visible)[0]?.closest('.el-select');
    if (!container) throw new Error('Kolom Pilih Surcharge tidak ditemukan.');
    const findInsuranceTag = () => all('.el-tag', container).find(tag => /^(?:INSURANCE|ASURANSI)$/.test(L.norm(tag.textContent.replace(/×/g, ''))));

    if (row.insurance) {
      if (findInsuranceTag()) return;
      const input = container.querySelector('input');
      let lastOpen = 0;
      const opt = await wait(() => {
        const items = all('.el-select-dropdown__item').filter(visible).filter(el => /^(?:INSURANCE|ASURANSI)$/.test(L.norm(el.textContent)) && !el.classList.contains('is-disabled'));
        if (items.length) return items[0];
        if (Date.now() - lastOpen >= 700) {
          lastOpen = Date.now();
          input?.focus();
          (input || container).click();
        }
        return false;
      }, 'pilihan Surcharge Insurance', 10000);
      opt.click();
      await wait(() => Boolean(findInsuranceTag()), 'tag Insurance terpilih di Surcharge', 8000);
      if (input) dismissAutocomplete(input);
    } else {
      const tag = findInsuranceTag();
      if (tag) {
        const closeBtn = tag.querySelector('.el-tag__close, i');
        if (closeBtn) closeBtn.click();
        await wait(() => !findInsuranceTag(), 'menghapus tag Insurance', 5000);
      }
    }
  }

  function listKoliHasEntry() {
    const text = document.body?.textContent || '';
    // On /new-transaction, List Koli renders "Berat : X KG" and "Nilai Barang :" when a koli is added
    return /\bBerat\s*:\s*\d+(?:[.,]\d+)?\s*KG\b/i.test(text);
  }

  function paymentDialogOpen() {
    return all('.el-dialog').filter(visible).find(dlg => {
      const label = dlg.getAttribute('aria-label') || '';
      const text = dlg.textContent || '';
      return /PEMBAYARAN/i.test(label) || (/TOTAL TAGIHAN/i.test(text) && Boolean(all('button', dlg).filter(visible).find(b => L.norm(b.textContent) === 'SELESAI')));
    });
  }

  async function processRow(item, index, totalRows) {
    const row = item.data;
    const isLast = index === totalRows - 1;
    setStatus(`Baris ${index + 1}/${totalRows}: ${row.ref_no || row.recipient_name}`);

    await ensureByProvinsiOff();
    await ensureCustomer(row);
    applySender(row);
    applyRecipient(row);
    await ensureDestination(row);
    await ensureService(row);

    const jenisInput = all('#Jenis_Barang').filter(visible)[0];
    if (jenisInput && !jenisInput.disabled) await selectDropdownOption(jenisInput, row.item_type);

    await fillSettled(one('#ref_no'), row.ref_no);
    if (row.shipping_instruction) {
      const instr = all('#instruksi_pengiriman').filter(visible)[0];
      if (instr && !instr.disabled) await fillSettled(instr, row.shipping_instruction);
    }

    await fillWeight(row.weight_kg);
    await fillSettled(one('#koli_length'), row.length_cm);
    await fillSettled(one('#koli_width'), row.width_cm);
    await fillSettled(one('#koli_height'), row.height_cm);
    await fillSettled(one('#koli_description'), row.description);
    await fillSettled(one('#harga_barang'), row.item_value_idr);
    const totalInput = all('#total').filter(visible)[0];
    if (totalInput && !totalInput.disabled) await fillSettled(totalInput, row.quantity);

    await ensureInsurance(row);
    // Final guard against late customer autofill or contact popup
    applySender(row);
    applyRecipient(row);
    await sleep(200);

    // Re-verify weight has no lingering Element UI error before clicking Koli
    const weightFormItem = one('#koli_weight').closest('.el-form-item');
    if (weightFormItem?.classList.contains('is-error')) await fillWeight(row.weight_kg);

    setStatus(`Baris ${index + 1}/${totalRows}: Menambahkan Koli…`);
    const koliBtn = await waitActionButton('Koli', 'Koli (ALT+W)');
    try { koliBtn.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    koliBtn.click();
    await wait(() => {
      const warn = visibleWarningBoxText();
      if (warn) throw new Error('Peringatan Mile: ' + warn);
      return !loadingActive() && (listKoliHasEntry() || Boolean(all('#service').filter(visible)[0]?.disabled));
    }, 'Koli masuk ke List Koli', 20000);
    await sleep(900);

    if (!isLast) {
      setStatus(`Baris ${index + 1}/${totalRows}: Menyimpan Paket lalu lanjut baris ${index + 2}…`);
      const paketBtn = await waitActionButton('Paket', 'Paket (ALT+R)');
      try { paketBtn.scrollIntoView({ block: 'nearest' }); } catch (_) {}
      paketBtn.click();
      await wait(() => {
        const warn = visibleWarningBoxText();
        if (warn) throw new Error('Peringatan Mile: ' + warn);
        return !loadingActive() && !listKoliHasEntry() && !all('#service').filter(visible)[0]?.disabled;
      }, 'form siap untuk Paket berikutnya', 25000);
      // Give Mile time to finish its post-Paket customer lookup before next row overwrites Pengirim
      await sleep(1200);
    } else {
      setStatus(`Baris ${index + 1}/${totalRows}: Membuka jendela Bayar…`);
      const bayarBtn = await waitActionButton('Bayar', 'Bayar (ALT+P)');
      try { bayarBtn.scrollIntoView({ block: 'nearest' }); } catch (_) {}
      bayarBtn.click();
      await wait(() => {
        const warn = visibleWarningBoxText();
        if (warn) throw new Error('Peringatan Mile: ' + warn);
        return !loadingActive() && Boolean(paymentDialogOpen());
      }, 'jendela Pembayaran terbuka', 25000);
    }
  }

  async function runQueue() {
    if (running) return;
    if (!isLocalFormPage()) {
      errorMessage = 'Buka halaman Transaksi Lokal Mile (/new-transaction) terlebih dahulu.';
      panel?.render();
      return;
    }
    if (!state.rows.some(r => r.status !== 'done')) {
      errorMessage = 'Tidak ada kiriman yang perlu diproses.';
      panel?.render();
      return;
    }
    running = true;
    cancelFlag = false;
    errorMessage = '';
    panel?.render();
    try {
      for (let i = 0; i < state.rows.length; i++) {
        const item = state.rows[i];
        if (item.status === 'done') continue;
        if (cancelFlag) break;
        item.status = 'running';
        item.error = '';
        await saveState(state);
        panel?.render();
        try {
          await processRow(item, i, state.rows.length);
          item.status = 'done';
          item.error = '';
          await saveState(state);
          panel?.render();
        } catch (err) {
          item.status = cancelFlag ? 'ready' : 'error';
          item.error = err?.message || String(err);
          errorMessage = item.error;
          await saveState(state);
          throw err;
        }
      }
      if (!cancelFlag && state.rows.every(r => r.status === 'done')) {
        state.completed = true;
        await saveState(state);
        setStatus(`Selesai: ${state.rows.length}/${state.rows.length} kiriman masuk ke Pembayaran.`);
        showCompletionBanner(state.rows.length);
      }
    } catch (err) {
      errorMessage = err?.message || String(err);
      setStatus(errorMessage);
    } finally {
      running = false;
      panel?.render();
    }
  }

  function togglePanel(forceOpen = null) {
    if (panel) {
      if (forceOpen === true) return;
      panel.host.remove();
      panel = null;
      return;
    }
    if (forceOpen === false) return;
    if (!document.body) return;

    const host = document.createElement('aside');
    host.id = 'mile-lokal-menu';
    host.style.cssText = 'position:fixed;right:16px;bottom:16px;width:360px;max-width:calc(100vw - 32px);z-index:2147483647';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>:host{font:14px Arial,sans-serif;color:#112b46}.box{background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:18px;box-shadow:0 8px 36px rgba(0,0,0,.28);max-height:80vh;overflow-y:auto}.head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}h3{margin:0;font-size:17px}.badge{font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:#fff7ed;color:#9a3412;border:1px solid #fed7aa}.actions{display:flex;gap:8px;flex-wrap:wrap}button{border:0;border-radius:9px;padding:11px 15px;cursor:pointer;background:#e2e8f0;color:#112b46;font:700 13px Arial}#start{background:#c2410c;color:#fff}button:disabled{opacity:.5;cursor:default}p{margin:11px 0 0;line-height:1.45;overflow-wrap:anywhere}small{display:block;margin-top:6px;color:#64748b}#error{color:#b91c1c;font-weight:600}input{display:none}</style><div class="box"><div class="head"><h3>Mile Lokal · ${L.VERSION}</h3><span class="badge">Khusus Lokal</span></div><div class="actions"><button id="upload" type="button">Upload Excel</button><button id="start" type="button" disabled>Start</button><button id="reset" type="button" disabled>Reset</button></div><input id="file" type="file" accept=".xlsx,.xls,.csv"><p id="status" role="status">Pilih Excel kiriman lokal.</p><small id="fileName"></small><small id="summary"></small><p id="error" role="alert"></p></div>`;
    document.body.append(host);

    const get = id => root.getElementById(id);
    function render() {
      const total = state.rows.length;
      const done = state.rows.filter(r => r.status === 'done').length;
      const insCount = state.rows.filter(r => r.data.insurance).length;
      get('fileName').textContent = state.fileName || '';
      if (total) {
        const first = state.rows[0].data;
        get('summary').textContent = `${first.customer_code ? first.customer_code + ' · ' : ''}${first.service_code} · Insurance: ${insCount}/${total} · By Provinsi: OFF`;
      } else {
        get('summary').textContent = '';
      }
      if (running) {
        get('status').textContent = `${done}/${total} selesai · ${statusMessage || 'Memproses…'}`;
      } else if (state.completed && total && done === total) {
        get('status').textContent = `Selesai: ${done}/${total} kiriman masuk ke jendela Bayar.`;
      } else if (total) {
        get('status').textContent = `${done}/${total} selesai · Siap (${total - done} menunggu).`;
      } else {
        get('status').textContent = 'Pilih Excel kiriman lokal (kolom ID Pelanggan, Pengirim, Penerima, Produk, Asuransi, Berat/Dimensi).';
      }
      get('error').textContent = errorMessage || '';
      get('start').textContent = running ? 'Jeda' : 'Start';
      get('start').disabled = !running && (!total || done === total);
      get('upload').disabled = running;
      get('reset').disabled = running || (!total && !state.fileName && !errorMessage);
    }

    get('upload').addEventListener('click', () => get('file').click());
    get('file').addEventListener('change', async () => {
      const file = get('file').files[0];
      get('file').value = '';
      if (!file) return;
      errorMessage = '';
      try {
        if (!/\.(?:xlsx|xls|csv)$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
          throw new Error('Gunakan file Excel (.xlsx/.xls/.csv) maksimal 10 MB.');
        }
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheetName = workbook.SheetNames.find(name => name !== 'CN23_ANTREAN') || workbook.SheetNames[0];
        if (!sheetName) throw new Error('Sheet Excel tidak ditemukan.');
        if (workbook.SheetNames.length === 1 && sheetName === 'CN23_ANTREAN') {
          throw new Error('File ini adalah Antrean CN23. Gunakan Mile CN23 Helper untuk kiriman CN23.');
        }
        const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '', raw: true });
        const rows = L.parseRows(rawRows);
        state = { fileName: file.name, rows, completed: false };
        await saveState(state);
        render();
      } catch (err) {
        errorMessage = err?.message || String(err);
        render();
      }
    });

    get('start').addEventListener('click', () => {
      if (running) {
        cancelFlag = true;
        setStatus('Menjeda setelah langkah ini…');
      } else {
        void runQueue();
      }
    });

    get('reset').addEventListener('click', async () => {
      state = { fileName: '', rows: [], completed: false };
      errorMessage = '';
      statusMessage = '';
      clearStatusBar();
      document.getElementById('mile-lokal-complete')?.remove();
      await saveState(state);
      render();
    });

    panel = { host, render };
    render();
  }

  function syncTogglePill() {
    const existing = document.getElementById('mile-lokal-toggle-pill');
    if (!isLocalFormPage()) {
      existing?.remove();
      return;
    }
    const rightPos = document.getElementById('mile-cn23-userscript-toggle') ? '142px' : '16px';
    if (existing) {
      if (existing.style.right !== rightPos) existing.style.right = rightPos;
      return;
    }
    if (!document.body) return;
    const btn = document.createElement('button');
    btn.id = 'mile-lokal-toggle-pill';
    btn.type = 'button';
    btn.textContent = 'Lokal · ' + L.VERSION;
    btn.title = 'Buka atau tutup panel Mile Kiriman Lokal Helper';
    btn.style.cssText = `position:fixed;top:10px;right:${rightPos};z-index:2147483647;border:1px solid #fb923c;border-radius:999px;background:#9a3412;color:#fff;padding:7px 13px;font:700 12px/1.2 Arial,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.28)`;
    btn.addEventListener('click', () => togglePanel());
    document.body.append(btn);
  }

  if (typeof chrome !== 'undefined' && chrome?.runtime?.onMessage?.addListener) {
    chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (msg?.type === 'LOKAL_PANEL_TOGGLE') {
        togglePanel();
        reply?.({ accepted: true });
      }
      return false;
    });
  }

  syncTogglePill();
  setInterval(syncTogglePill, 1500);
  loadState().then(loaded => {
    state = loaded;
    panel?.render();
  });
})();

  })(MileLokal);
})();
