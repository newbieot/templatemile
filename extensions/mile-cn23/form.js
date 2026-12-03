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
    if (!keepFocus) el.blur();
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
    const id = controlledSuggestionId(input);
    const controlled = id ? document.getElementById(id) : null;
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
  function destinationQueries(row) {
    const village = cleanArea(row.recipient_village);
    const district = cleanArea(row.recipient_district);
    const city = cleanCity(row.recipient_city);
    const postcode = String(row.recipient_postcode || '').trim();
    const join = (...parts) => {
      const unique = [];
      for (const part of parts) {
        if (part && !unique.some(item => Q.norm(item) === Q.norm(part))) unique.push(part);
      }
      return unique.join(' ').trim();
    };
    const raw = [
      village && city ? join(village, city) : '',
      district && city ? join(district, city) : '',
      village,
      city && postcode ? join(city, postcode) : '',
      /^\d{5}$/.test(postcode) ? postcode : '',
      district,
      city
    ];
    const queries = [];
    for (const item of raw) {
      if (item && !queries.some(existing => Q.norm(existing) === Q.norm(item))) queries.push(item);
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
    const ownId = controlledSuggestionId(input);
    const excludedBoxes = ownId ? new Set() : new Set(all('.el-autocomplete-suggestion').filter(visible));
    for (let index = 0; index < queries.length; index++) {
      const query = queries[index];
      const baseTimeout = queries.length === 1 ? 20000 : index === 0 ? 5000 : 3500;
      const maxTimeout = queries.length === 1 ? 20000 : 12000;
      fill(input, query, true);
      let picked = false;
      const started = Date.now();
      while (Date.now() - started < maxTimeout) {
        if (owner && (owner.cancelled || owner !== current) && !owner.submitted) throw new Error('Antrean dijeda atau direset.');
        if (destinationLocked() && input.value.trim()) { picked = true; break; }
        const options = suggestionOptions(input, { excludedBoxes, regionOnly: true });
        if (options.length) {
          options[0].click();
          picked = true;
          break;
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
            if (retryOptions.length) {
              lastClick = Date.now();
              retryOptions[0].click();
            }
          }
          return false;
        }, 'kode pos dan kode zona Mile terkunci', 10000, owner);
        return;
      }
    }
    throw new Error('Pilihan wilayah tujuan Mile tidak muncul untuk: ' + queries[0]);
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
