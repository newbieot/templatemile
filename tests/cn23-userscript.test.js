'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM, VirtualConsole } = require('jsdom');
const XLSX = require('../assets/vendor/sheetjs/xlsx.full.min.js');
const Q = require('../extensions/mile-cn23/queue.js');

async function until(fn, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error('Userscript test timeout');
}

function mountMileForm(w, d, { regionOptions, onSubmit } = {}) {
  d.body.replaceChildren();
  const add = html => {
    const t = d.createElement('template');
    t.innerHTML = html;
    d.body.append(t.content);
  };
  for (const id of ['namapengirim', 'phonePengirim', 'namapenerima', 'phonePenerima', 'ref_no', 'instruksi_pengiriman', 'koli_description', 'koli_length', 'koli_width', 'koli_height', 'koli_weight', 'harga_barang']) {
    add(`<input id="${id}">`);
  }
  for (const id of ['alamatPengirim', 'alamatPenerima']) add(`<textarea id="${id}"></textarea>`);
  add('<input name="pelanggan"><input id="addressDetail" aria-controls="id"><input placeholder="KODE POS" disabled><input placeholder="KODE ZONA" disabled><input id="service">');
  for (const placeholder of ['NPWP', 'Pilih HSCODE', 'Nama Barang', 'Jumlah Barang', 'Rupiah', 'Berat', 'Negara Asal', 'Imei 1', 'Imei 2']) {
    add(`<input placeholder="${placeholder}">`);
  }
  d.querySelector('[placeholder="Negara Asal"]').value = 'ID';
  d.querySelector('input[name="pelanggan"]').addEventListener('keyup', e => {
    if (e.key === 'Enter') {
      w.setTimeout(() => {
        d.querySelector('#namapengirim').value = 'PELANGGAN RESMI';
        d.querySelector('#phonePengirim').value = '08111111111';
        d.querySelector('#alamatPengirim').value = 'ALAMAT PELANGGAN BATAM';
      }, 60);
    }
  });
  function select(id, options, parent = d.body, multi = false) {
    const el = d.createElement('div');
    el.className = 'el-select';
    el.innerHTML = `<input ${id ? `id="${id}"` : ''} readonly placeholder="Select"><ul class="el-select-dropdown" hidden></ul>`;
    parent.append(el);
    const input = el.querySelector('input');
    const list = el.querySelector('ul');
    el.addEventListener('click', event => {
      if (event.target.closest('.el-select-dropdown__item')) return;
      list.hidden = false;
    });
    for (const text of options) {
      const item = d.createElement('li');
      item.className = 'el-select-dropdown__item';
      item.textContent = text;
      list.append(item);
      item.addEventListener('click', () => {
        input.value = text;
        list.hidden = true;
        if (multi) {
          const tag = d.createElement('span');
          tag.className = 'el-tag';
          tag.textContent = text;
          el.append(tag);
        }
      });
    }
    return input;
  }
  select('COD', ['NON-COD', 'COD']);
  select('Jenis_Barang', ['Paket', 'Dokumen']);
  select('', ['Insurance', 'Total PDRI'], d.body, true);
  select('', ['Dokumen / Documents', 'Hadiah / Gift']);
  select('', ['Ecommerce/Biasa', 'IKM Batam']);
  select('', ['BX - Box', 'EN - Envelope']);

  const alamatBox = d.createElement('div');
  alamatBox.className = 'el-autocomplete-suggestion el-popper alamat';
  alamatBox.hidden = true;
  const alamatList = d.createElement('ul');
  alamatBox.append(alamatList);
  d.body.append(alamatBox);

  const genericBox = d.createElement('div');
  genericBox.className = 'el-autocomplete-suggestion';
  genericBox.hidden = true;
  d.body.append(genericBox);

  function suggest(input, list) {
    input.addEventListener('input', () => {
      genericBox.hidden = false;
      genericBox.replaceChildren();
      for (const label of list) {
        const item = d.createElement('li');
        item.textContent = label;
        genericBox.append(item);
        item.addEventListener('click', () => {
          input.value = label;
          genericBox.hidden = true;
        });
      }
    });
  }
  suggest(d.querySelector('#service'), ['PE-POS NEXTDAY\nSLA : 1', 'PKH-POS REGULER\nSLA : 3']);
  suggest(d.querySelector('[placeholder="Pilih HSCODE"]'), ['49011000 BROSUR BAHAN IKLAN DAGANG']);

  const addressInput = d.querySelector('#addressDetail');
  addressInput.addEventListener('input', () => {
    const query = addressInput.value;
    const items = regionOptions(query) || [];
    alamatList.replaceChildren();
    alamatBox.hidden = !items.length;
    for (const entry of items) {
      const li = d.createElement('li');
      li.textContent = entry.label;
      alamatList.append(li);
      li.addEventListener('click', () => {
        addressInput.value = entry.label;
        alamatBox.hidden = true;
        d.querySelector('[placeholder="KODE POS"]').value = entry.postal;
        d.querySelector('[placeholder="KODE ZONA"]').value = entry.zone;
      });
    }
  });

  d.querySelector('[placeholder="Berat"]').addEventListener('input', e => { d.querySelector('#koli_weight').value = e.target.value; });
  d.querySelector('[placeholder="Rupiah"]').addEventListener('input', e => { d.querySelector('#harga_barang').value = e.target.value; });
  add('<button id="calculate">Proses Hitung PDRI</button><button id="pay" disabled>Pembayaran</button>');
  d.querySelector('#calculate').addEventListener('click', () => {
    d.querySelector('#calculate').textContent = 'Ubah Data';
    d.querySelector('#pay').disabled = false;
  });
  d.querySelector('#pay').addEventListener('click', () => {
    const dialog = d.createElement('div');
    dialog.className = 'el-dialog';
    d.body.append(dialog);
    select('', ['Invoice', 'CREDIT'], dialog).closest('.el-select').classList.add('select-payment');
    const amount = d.createElement('div');
    amount.className = 'el-form-item';
    amount.innerHTML = '<label>Total Tagihan</label><input value="25.000">';
    dialog.append(amount);
    const button = d.createElement('button');
    button.textContent = 'Selesai';
    button.addEventListener('click', () => onSubmit?.(d));
    dialog.append(button);
  });
}

test('Violentmonkey userscript runs without window.chrome, imports workbook, fills accurately, and advances on SPA navigation', async () => {
  const source = fs.readFileSync('downloads/Mile-CN23-Helper.user.js', 'utf8');
  assert.match(source, /@name\s+Mile CN23 Helper/);
  assert.match(source, new RegExp(`@version\\s+${Q.VERSION.replace(/\./g, '\\.')}`));
  assert.match(source, /@match\s+https:\/\/expos\.mile\.app\/\*/);
  assert.match(source, /@require\s+https:\/\/mile\.posnew\.com\/downloads\/xlsx\.full\.min\.js/);
  assert.match(source, /@grant\s+GM_getValue/);
  assert.match(source, /@grant\s+GM_setValue/);

  const gmStore = new Map();
  let shadowRoot = null;
  let submits = 0;
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', err => {
    if (/Not implemented: navigation/.test(err?.message || '')) return;
    console.error(err);
  });
  const dom = new JSDOM('<body></body>', { url: Q.FORM_URL, runScripts: 'outside-only', virtualConsole });
  const w = dom.window;
  const d = w.document;
  Object.defineProperty(w, 'crypto', { value: require('node:crypto').webcrypto });
  Object.defineProperty(w.HTMLElement.prototype, 'getClientRects', {
    value: function () { return this.closest('[hidden], [style*="display: none"]') ? [] : [{ width: 100, height: 30 }]; }
  });
  const origAttachShadow = w.HTMLElement.prototype.attachShadow;
  w.HTMLElement.prototype.attachShadow = function (init) {
    const r = origAttachShadow.call(this, init);
    if (this.id === 'mile-cn23-menu') shadowRoot = r;
    return r;
  };
  // Pure Violentmonkey environment: NO window.chrome, only GM_getValue/GM_setValue and XLSX
  assert.equal(w.chrome, undefined);
  w.XLSX = XLSX;
  w.GM_getValue = (key, fallback) => (gmStore.has(key) ? gmStore.get(key) : fallback);
  w.GM_setValue = (key, value) => { gmStore.set(key, value); };
  w.GM_deleteValue = key => { gmStore.delete(key); };

  mountMileForm(w, d, {
    regionOptions: query => {
      if (query === 'KUNDUR KARIMUN') {
        return [
          { label: 'KUNDUR TANJUNG BATU KOTA KAB. KARIMUN KODE POS : 29662 - KODE TUJUAN : 29664', postal: '29662', zone: '29664' },
          { label: 'KUNDUR TANJUNGBATU BARAT KAB. KARIMUN KODE POS : 29662 - KODE TUJUAN : 29664', postal: '29662', zone: '29664' }
        ];
      }
      return [];
    },
    onSubmit: () => { submits++; }
  });

  try {
    w.eval(source);
    assert.equal(w.chrome, undefined, 'Userscript must not pollute window.chrome');
    const pill = d.getElementById('mile-cn23-userscript-toggle');
    assert.ok(pill, 'Floating toggle pill should exist for Firefox/Violentmonkey');
    assert.match(pill.textContent, new RegExp(Q.VERSION.replace(/\./g, '\\.')));

    // Click pill to open panel
    pill.click();
    await until(() => Boolean(shadowRoot && shadowRoot.getElementById('upload')));

    // Build a real CN23_ANTREAN Excel file
    const rows = [
      {
        ...Q.defaults,
        queue_id: 'US-1',
        sender_name: 'PENGIRIM TEST',
        sender_phone: '08123456789',
        sender_address: 'BATAM CENTRE',
        recipient_name: 'MTSN KARIMUN',
        recipient_phone: '0',
        recipient_address: 'JL. SEKOLAH TANJUNG BATU BARAT KUNDUR',
        recipient_village: 'TANJUNG BATU BARAT',
        recipient_district: 'KUNDUR',
        recipient_city: 'KARIMUN',
        recipient_province: 'KEPULAUAN RIAU',
        recipient_postcode: '29662',
        service_code: 'PKH',
        customer_mode: 'KORPORAT',
        customer_code: 'ACME',
        payment_method: 'INVOICE',
        ref_no: 'US-REF-1',
        description: 'DOKUMEN',
        shipping_instruction: 'ANTAR'
      }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'CN23_ANTREAN');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

    const fileInput = shadowRoot.getElementById('file');
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [{ name: 'Antrean_CN23_Test.xlsx', size: ab.byteLength, arrayBuffer: async () => ab }]
    });
    fileInput.dispatchEvent(new w.Event('change', { bubbles: true }));

    // Choose "Ikuti Excel" during upload
    await until(() => Boolean(shadowRoot.getElementById('sender-excel')));
    shadowRoot.getElementById('sender-excel').click();

    await until(() => !shadowRoot.getElementById('start').disabled);
    shadowRoot.getElementById('start').click();

    // Choose "Ikuti Excel" during Start
    await until(() => Boolean(shadowRoot.getElementById('sender-excel')));
    shadowRoot.getElementById('sender-excel').click();

    await until(() => submits === 1, 15000);
    assert.match(d.querySelector('#addressDetail').value, /KUNDUR TANJUNGBATU BARAT KAB\. KARIMUN/);
    assert.equal(d.querySelector('#namapenerima').value, 'MTSN KARIMUN');
    assert.equal(d.querySelector('#namapengirim').value, 'PENGIRIM TEST');
    assert.equal(d.querySelector('#namapengirim').selectionStart, 0);
    assert.equal(d.querySelector('#namapengirim').scrollLeft, 0);
    assert.equal(d.querySelector('#namapenerima').selectionStart, 0);
    assert.equal(d.querySelector('#namapenerima').scrollLeft, 0);

    // Simulate Mile SPA navigating to /transaction-list after Selesai
    w.history.pushState({}, '', '/transaction-list');
    await until(() => {
      const saved = gmStore.get('mileCn23Queue');
      if (!saved) return false;
      const parsed = JSON.parse(saved);
      return parsed.rows[0]?.status === 'done';
    }, 5000);
    const savedState = JSON.parse(gmStore.get('mileCn23Queue'));
    assert.equal(savedState.rows[0].status, 'done');
    assert.equal(savedState.rows[0].confirmation.via, 'MILE_TRANSACTION_LIST');
  } finally {
    w.close();
  }
});
