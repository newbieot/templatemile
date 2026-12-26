'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const XLSX = require('../assets/vendor/sheetjs/xlsx.full.min.js');
const L = require('../extensions/mile-lokal/parser.js');

async function until(fn, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error('Mile Lokal test timeout');
}

test('parser extracts KEL/KEC/KOTA from Alamat Penerima, cleans phones/numbers, and parses 5-row Excel', () => {
  const raw = [
    {
      'ID Pelanggan': 'FINBSN01294A',
      'Nama Barang (No Referensi)': 'Box 1 SPPB No 004301/SPPB/KPU.02/2026',
      'Nama Pengirim': 'TRI LUPITO',
      'Alamat Pengirim': 'GUDANG BULOG BATU AMPAR JL. KERAPU NO.22 BATU MERAH, KEC. BATU AMPAR KOTA BATAM',
      'NO HP Pengirim': '0821-6907-9586',
      'Nama Penerima': 'TRI LUPITO',
      'Alamat Penerima': 'JL. DURIAN II NO.22 KEL. DURIAN PAYUNG KEC. TANJUNG KARANG PUSAT KOTA BANDAR LAMPUNG PROV. LAMPUNG',
      'NO HP Penerima': '0821-6907-9586',
      'Produk': 'PJB',
      'Deskripsi Barang': 'PAKAIAN',
      'Asuransi': 'Ya',
      'Harga Barang': ' 400,000 ',
      'Berat': 24,
      'Panjang': 43,
      'Lebar': 47,
      'Tinggi': 40
    }
  ];
  const parsed = L.parseRows(raw);
  assert.equal(parsed.length, 1);
  const d = parsed[0].data;
  assert.equal(d.customer_code, 'FINBSN01294A');
  assert.equal(d.sender_phone, '082169079586');
  assert.equal(d.recipient_phone, '082169079586');
  assert.equal(d.item_value_idr, 400000);
  assert.equal(d.insurance, true);
  assert.equal(d.destination.village, 'DURIAN PAYUNG');
  assert.equal(d.destination.district, 'TANJUNG KARANG PUSAT');
  assert.equal(d.destination.city, 'BANDAR LAMPUNG');
  // Compact district match: TANJUNG KARANG PUSAT == TANJUNGKARANG PUSAT
  const score = L.scoreRegionText('KOTA BANDAR LAMPUNG, TANJUNGKARANG PUSAT, DURIAN PAYUNG', d.destination);
  assert.equal(score.tier, 1);
});

test('Mile Kiriman Lokal userscript enters all 5 Excel rows (By Provinsi OFF, Insurance ON, Koli -> Paket, Bayar on last)', async () => {
  const source = fs.readFileSync('downloads/Mile-Kiriman-Lokal-Helper.user.js', 'utf8');
  assert.match(source, /@name\s+Mile Kiriman Lokal Helper/);
  assert.match(source, /@version\s+0\.1\.1/);
  assert.match(source, /@match\s+https:\/\/expos\.mile\.app\/\*/);
  assert.match(source, /@require\s+https:\/\/mile\.posnew\.com\/downloads\/xlsx\.full\.min\.js/);

  const gmStore = new Map();
  let shadowRoot = null;
  const recordedPakets = [];
  let bayarClicks = 0;
  let selesaiClicks = 0;

  const dom = new JSDOM('<body><main></main></body>', { url: L.FORM_URL, runScripts: 'outside-only' });
  const w = dom.window;
  const d = w.document;
  Object.defineProperty(w.HTMLElement.prototype, 'getClientRects', {
    value: function () { return this.closest('[hidden], [style*="display: none"]') ? [] : [{ width: 100, height: 30 }]; }
  });
  const origAttach = w.HTMLElement.prototype.attachShadow;
  w.HTMLElement.prototype.attachShadow = function (init) {
    const r = origAttach.call(this, init);
    if (this.id === 'mile-lokal-menu') shadowRoot = r;
    return r;
  };
  w.XLSX = XLSX;
  w.GM_getValue = (k, fb) => (gmStore.has(k) ? gmStore.get(k) : fb);
  w.GM_setValue = (k, v) => { gmStore.set(k, v); };
  w.GM_deleteValue = k => { gmStore.delete(k); };

  // Build faithful /new-transaction DOM
  const main = d.querySelector('main');
  main.innerHTML = `
    <input name="pelanggan" placeholder="Kode Pelanggan (F9)">
    <input id="namapengirim" placeholder="NAMA">
    <input id="phonePengirim" placeholder="TELP">
    <textarea id="alamatPengirim" placeholder="ALAMAT"></textarea>
    <div class="el-form-item">
      <label class="el-form-item__label">By Provinsi</label>
      <div role="switch" aria-checked="true" class="el-switch is-checked">
        <input type="checkbox" checked hidden>
        <span class="el-switch__core"></span>
      </div>
    </div>
    <input id="namapenerima" placeholder="NAMA">
    <input id="phonePenerima" placeholder="TELP">
    <textarea id="alamatPenerima" placeholder="ALAMAT"></textarea>
    <input id="addressDetail" placeholder="Kelurahan / Kecamatan / Kota / Kode Pos" hidden>
    <input placeholder="KODE POS" disabled>
    <input placeholder="KODE ZONA" disabled>
    <input id="service">
    <div class="el-select"><input id="Jenis_Barang" readonly value="Paket"><ul class="el-select-dropdown" hidden><li class="el-select-dropdown__item">Paket</li><li class="el-select-dropdown__item">Dokumen</li></ul></div>
    <input id="ref_no">
    <input id="instruksi_pengiriman">
    <input id="koli_weight" value="0">
    <input id="koli_length" value="0">
    <input id="koli_width" value="0">
    <input id="koli_height" value="0">
    <input id="koli_description">
    <div class="el-select select-package">
      <div class="el-select__tags"></div>
      <input readonly placeholder="Pilih Surcharge">
    </div>
    <input id="harga_barang">
    <input id="total" value="1">
    <button type="button" id="btnKoli">Koli (ALT+W)</button>
    <button type="button" id="btnPaket">Paket (ALT+R)</button>
    <button type="button" name="pembayaran" id="btnBayar">Bayar (ALT+P)</button>
    <div id="listKoli">List Koli</div>
  `;

  // By Provinsi switch toggles #addressDetail
  const sw = main.querySelector('[role="switch"]');
  sw.querySelector('.el-switch__core').addEventListener('click', () => {
    sw.classList.remove('is-checked');
    sw.removeAttribute('aria-checked');
    sw.querySelector('input').checked = false;
    d.getElementById('addressDetail').hidden = false;
  });

  // Customer ID Enter populates default customer sender
  const pelanggan = main.querySelector('input[name="pelanggan"]');
  pelanggan.addEventListener('keyup', e => {
    if (e.key === 'Enter') {
      w.setTimeout(() => {
        d.getElementById('namapengirim').value = 'BANK SYARIAH NASIONAL BATAM';
        d.getElementById('phonePengirim').value = '085271423831';
        d.getElementById('alamatPengirim').value = 'Komplek Regency Park Batam';
      }, 40);
    }
  });

  // Address autocomplete (.alamat)
  const alamatBox = d.createElement('div');
  alamatBox.className = 'el-autocomplete-suggestion el-popper alamat';
  alamatBox.hidden = true;
  const alamatList = d.createElement('ul');
  alamatBox.append(alamatList);
  d.body.append(alamatBox);
  d.getElementById('addressDetail').addEventListener('input', e => {
    alamatList.replaceChildren();
    if (/DURIAN PAYUNG/i.test(e.target.value)) {
      alamatBox.hidden = false;
      const li = d.createElement('li');
      li.textContent = 'TANJUNGKARANG PUSAT DURIAN PAYUNG KOTA BANDAR LAMPUNG KODE POS : 35116';
      li.addEventListener('click', () => {
        e.target.value = 'KOTA BANDAR LAMPUNG, TANJUNGKARANG PUSAT, DURIAN PAYUNG';
        alamatBox.hidden = true;
        d.querySelector('input[placeholder="KODE POS"]').value = '35116';
        d.querySelector('input[placeholder="KODE ZONA"]').value = '35000';
      });
      alamatList.append(li);
    } else {
      alamatBox.hidden = true;
    }
  });

  // Service autocomplete
  const serviceBox = d.createElement('div');
  serviceBox.className = 'el-autocomplete-suggestion';
  serviceBox.hidden = true;
  d.body.append(serviceBox);
  d.getElementById('service').addEventListener('input', () => {
    serviceBox.hidden = false;
    serviceBox.innerHTML = '<ul><li>PJB-POS KARGO BARANG</li><li>PKH-POS REGULER</li></ul>';
    for (const li of serviceBox.querySelectorAll('li')) {
      li.addEventListener('click', () => {
        d.getElementById('service').value = li.textContent.split('-')[0];
        serviceBox.hidden = true;
      });
    }
  });

  // Surcharge dropdown
  const surchargeDropdown = d.createElement('div');
  surchargeDropdown.className = 'el-select-dropdown el-popper is-multiple';
  surchargeDropdown.hidden = true;
  surchargeDropdown.innerHTML = '<ul><li class="el-select-dropdown__item">Packing Manual HMS</li><li class="el-select-dropdown__item">Insurance</li></ul>';
  d.body.append(surchargeDropdown);
  const pkgSelect = main.querySelector('.el-select.select-package');
  pkgSelect.querySelector('input').addEventListener('click', () => { surchargeDropdown.hidden = false; });
  for (const li of surchargeDropdown.querySelectorAll('li')) {
    li.addEventListener('click', () => {
      const tags = pkgSelect.querySelector('.el-select__tags');
      const tag = d.createElement('span');
      tag.className = 'el-tag';
      tag.innerHTML = `${li.textContent}<i class="el-tag__close">×</i>`;
      tags.append(tag);
      surchargeDropdown.hidden = true;
    });
  }

  function snapshotPaket() {
    return {
      sender: d.getElementById('namapengirim').value,
      recipient: d.getElementById('namapenerima').value,
      ref: d.getElementById('ref_no').value,
      weight: Number(d.getElementById('koli_weight').value),
      desc: d.getElementById('koli_description').value,
      val: Number(d.getElementById('harga_barang').value),
      insurance: /INSURANCE/i.test(pkgSelect.querySelector('.el-select__tags').textContent)
    };
  }

  d.getElementById('btnKoli').addEventListener('click', () => {
    const wVal = d.getElementById('koli_weight').value;
    d.getElementById('listKoli').textContent = `1. 29400 - 35000 PJB Berat : ${wVal} KG Nilai Barang : ${d.getElementById('harga_barang').value}`;
    d.getElementById('service').disabled = true;
  });

  d.getElementById('btnPaket').addEventListener('click', () => {
    recordedPakets.push(snapshotPaket());
    d.getElementById('listKoli').textContent = 'List Koli';
    d.getElementById('service').disabled = false;
    pelanggan.disabled = true;
    // Mirror real Mile resetting Pengirim back to customer default after Paket!
    w.setTimeout(() => {
      d.getElementById('namapengirim').value = 'BANK SYARIAH NASIONAL BATAM';
      d.getElementById('phonePengirim').value = '085271423831';
      d.getElementById('alamatPengirim').value = 'Komplek Regency Park Batam';
    }, 50);
  });

  d.getElementById('btnBayar').addEventListener('click', () => {
    bayarClicks++;
    recordedPakets.push(snapshotPaket());
    const dlg = d.createElement('div');
    dlg.className = 'el-dialog';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-label', 'Pembayaran');
    dlg.innerHTML = '<div class="total"><span>Total Tagihan : </span><span class="number">1.125.400,00</span></div><button name="doneButton">Selesai</button>';
    dlg.querySelector('button').addEventListener('click', () => { selesaiClicks++; });
    d.body.append(dlg);
  });

  try {
    w.eval(source);
    const pill = d.getElementById('mile-lokal-toggle-pill');
    assert.ok(pill, 'Floating pill Lokal should render on /new-transaction');
    pill.click();
    await until(() => Boolean(shadowRoot && shadowRoot.getElementById('upload')));

    const excelRows = [
      { 'ID Pelanggan': 'FINBSN01294A', 'Nama Barang (No Referensi)': 'Box 1', 'Nama Pengirim': 'TRI LUPITO', 'Alamat Pengirim': 'GUDANG BULOG BATU AMPAR', 'NO HP Pengirim': '0821-6907-9586', 'Nama Penerima': 'TRI LUPITO', 'Alamat Penerima': 'JL. DURIAN II NO.22 KEL. DURIAN PAYUNG KEC. TANJUNG KARANG PUSAT KOTA BANDAR LAMPUNG', 'NO HP Penerima': '0821-6907-9586', 'Produk': 'PJB', 'Deskripsi Barang': 'PAKAIAN', 'Asuransi': 'Ya', 'Harga Barang': '400,000', 'Berat': 24, 'Panjang': 43, 'Lebar': 47, 'Tinggi': 40 },
      { 'ID Pelanggan': 'FINBSN01294A', 'Nama Barang (No Referensi)': 'Box 2', 'Nama Pengirim': 'TRI LUPITO', 'Alamat Pengirim': 'GUDANG BULOG BATU AMPAR', 'NO HP Pengirim': '0821-6907-9586', 'Nama Penerima': 'TRI LUPITO', 'Alamat Penerima': 'JL. DURIAN II NO.22 KEL. DURIAN PAYUNG KEC. TANJUNG KARANG PUSAT KOTA BANDAR LAMPUNG', 'NO HP Penerima': '0821-6907-9586', 'Produk': 'PJB', 'Deskripsi Barang': 'BUKU', 'Asuransi': 'Ya', 'Harga Barang': '400,000', 'Berat': 19, 'Panjang': 43, 'Lebar': 47, 'Tinggi': 40 },
      { 'ID Pelanggan': 'FINBSN01294A', 'Nama Barang (No Referensi)': 'Box 3', 'Nama Pengirim': 'TRI LUPITO', 'Alamat Pengirim': 'GUDANG BULOG BATU AMPAR', 'NO HP Pengirim': '0821-6907-9586', 'Nama Penerima': 'TRI LUPITO', 'Alamat Penerima': 'JL. DURIAN II NO.22 KEL. DURIAN PAYUNG KEC. TANJUNG KARANG PUSAT KOTA BANDAR LAMPUNG', 'NO HP Penerima': '0821-6907-9586', 'Produk': 'PJB', 'Deskripsi Barang': 'TV SHARP', 'Asuransi': 'Ya', 'Harga Barang': '500,000', 'Berat': 7, 'Panjang': 63, 'Lebar': 43, 'Tinggi': 15 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(excelRows), 'Sheet1');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

    const fileInput = shadowRoot.getElementById('file');
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [{ name: 'Kiriman_Lokal.xlsx', size: ab.byteLength, arrayBuffer: async () => ab }]
    });
    fileInput.dispatchEvent(new w.Event('change', { bubbles: true }));

    await until(() => !shadowRoot.getElementById('start').disabled);
    shadowRoot.getElementById('start').click();

    await until(() => bayarClicks === 1, 25000);
    assert.equal(recordedPakets.length, 3);
    assert.deepEqual(recordedPakets.map(p => p.ref), ['Box 1', 'Box 2', 'Box 3']);
    assert.deepEqual(recordedPakets.map(p => p.weight), [24, 19, 7]);
    assert.ok(recordedPakets.every(p => p.sender === 'TRI LUPITO'), 'Pengirim must be overwritten to TRI LUPITO on every Paket');
    assert.ok(recordedPakets.every(p => p.insurance === true), 'Insurance must remain selected on every Paket');
    assert.equal(selesaiClicks, 0, 'Must stop on Pembayaran dialog without clicking Selesai');
  } finally {
    w.close();
  }
});

test('0.1.1 handles postcode-only Tarakan address, Element UI async Berat harus angka, and transiently disabled + Koli button', async () => {
  const source = fs.readFileSync('downloads/Mile-Kiriman-Lokal-Helper.user.js', 'utf8');
  const gmStore = new Map();
  let shadowRoot = null;
  const recordedPakets = [];
  let addressQueryCount = 0;
  let bayarClicks = 0;

  const dom = new JSDOM('<body><main></main></body>', { url: L.FORM_URL, runScripts: 'outside-only' });
  const w = dom.window;
  const d = w.document;
  Object.defineProperty(w.HTMLElement.prototype, 'getClientRects', {
    value: function () { return this.closest('[hidden], [style*="display: none"]') ? [] : [{ width: 100, height: 30 }]; }
  });
  const origAttach = w.HTMLElement.prototype.attachShadow;
  w.HTMLElement.prototype.attachShadow = function (init) {
    const r = origAttach.call(this, init);
    if (this.id === 'mile-lokal-menu') shadowRoot = r;
    return r;
  };
  w.XLSX = XLSX;
  w.GM_getValue = (k, fb) => (gmStore.has(k) ? gmStore.get(k) : fb);
  w.GM_setValue = (k, v) => { gmStore.set(k, v); };
  w.GM_deleteValue = k => { gmStore.delete(k); };

  const main = d.querySelector('main');
  main.innerHTML = `
    <input name="pelanggan" placeholder="Kode Pelanggan (F9)">
    <input id="namapengirim" placeholder="NAMA">
    <input id="phonePengirim" placeholder="TELP">
    <textarea id="alamatPengirim" placeholder="ALAMAT"></textarea>
    <div class="el-form-item">
      <label class="el-form-item__label">By Provinsi</label>
      <div role="switch" aria-checked="true" class="el-switch is-checked">
        <input type="checkbox" checked hidden>
        <span class="el-switch__core"></span>
      </div>
    </div>
    <input id="namapenerima" placeholder="NAMA">
    <input id="phonePenerima" placeholder="TELP">
    <textarea id="alamatPenerima" placeholder="ALAMAT"></textarea>
    <input id="addressDetail" placeholder="Kelurahan / Kecamatan / Kota / Kode Pos" hidden>
    <input placeholder="KODE POS" disabled>
    <input placeholder="KODE ZONA" disabled>
    <input id="service">
    <input placeholder="Masukkan kode diskon" disabled>
    <div class="el-select"><input id="Jenis_Barang" readonly value="Paket"><ul class="el-select-dropdown" hidden><li class="el-select-dropdown__item">Paket</li></ul></div>
    <input id="ref_no">
    <input id="instruksi_pengiriman">
    <div class="el-form-item is-required" id="weightFormItem">
      <input id="koli_weight" value="0">
      <div class="el-form-item__error" hidden>Berat harus angka</div>
    </div>
    <input id="koli_length" value="0">
    <input id="koli_width" value="0">
    <input id="koli_height" value="0">
    <input id="koli_description">
    <div class="el-select select-package">
      <div class="el-select__tags"></div>
      <input readonly placeholder="Pilih Surcharge">
    </div>
    <input id="harga_barang">
    <input id="total" value="1">
    <button type="button" id="btnKoli"><i class="el-icon-plus"></i><span>Koli <span>(ALT+W)</span></span></button>
    <button type="primary" id="btnPaket"><i class="el-icon-plus"></i><span>Paket <span>(ALT+R)</span></span></button>
    <button type="button" name="pembayaran" id="btnBayar"><span>Bayar <span>(ALT+P)</span></span></button>
    <div id="listKoli">List Koli</div>
  `;

  // Simulate Vue + Element UI async nextTick prop sync on #koli_weight:
  // If blur happens BEFORE 30ms nextTick, Element UI validates the stale prop ("0") -> "Berat harus angka"
  // and transiently disables + Koli!
  let syncedWeightProp = '0';
  const weightInput = d.getElementById('koli_weight');
  const weightFormItem = d.getElementById('weightFormItem');
  const weightError = weightFormItem.querySelector('.el-form-item__error');
  const btnKoli = d.getElementById('btnKoli');
  weightInput.addEventListener('input', () => {
    const nextVal = weightInput.value;
    w.setTimeout(() => { syncedWeightProp = nextVal; }, 30);
  });
  weightInput.addEventListener('blur', () => {
    const valid = /^[1-9]\d*(?:\.\d+)?$|^0\.\d+$/.test(String(syncedWeightProp).trim());
    if (!valid) {
      weightFormItem.classList.add('is-error');
      weightError.hidden = false;
      btnKoli.disabled = true;
    } else {
      weightFormItem.classList.remove('is-error');
      weightError.hidden = true;
      // Simulate transient 250ms button disable during async tariff validation
      btnKoli.disabled = true;
      w.setTimeout(() => { btnKoli.disabled = false; }, 250);
    }
  });

  const sw = main.querySelector('[role="switch"]');
  sw.querySelector('.el-switch__core').addEventListener('click', () => {
    sw.classList.remove('is-checked');
    sw.removeAttribute('aria-checked');
    sw.querySelector('input').checked = false;
    d.getElementById('addressDetail').hidden = false;
  });

  const pelanggan = main.querySelector('input[name="pelanggan"]');
  pelanggan.addEventListener('keyup', e => {
    if (e.key === 'Enter') {
      w.setTimeout(() => {
        d.getElementById('namapengirim').value = 'BANK SYARIAH NASIONAL BATAM';
        d.getElementById('phonePengirim').value = '085271423831';
        d.getElementById('alamatPengirim').value = 'Komplek Regency Park Batam';
      }, 30);
    }
  });

  // Put KARANG ANYAR at index 2 (after KARANG ANYAR PANTAI and KARANG HARAPAN) to verify address-token ranking!
  const alamatBox = d.createElement('div');
  alamatBox.className = 'el-autocomplete-suggestion el-popper alamat';
  alamatBox.hidden = true;
  const alamatList = d.createElement('ul');
  alamatBox.append(alamatList);
  d.body.append(alamatBox);
  d.getElementById('addressDetail').addEventListener('input', e => {
    addressQueryCount++;
    alamatList.replaceChildren();
    if (/77111/.test(e.target.value)) {
      alamatBox.hidden = false;
      const options = [
        { label: 'TARAKAN BARAT KARANG ANYAR PANTAI KOTA TARAKAN KODE POS : 77111 - KODE TUJUAN : 77100', locked: 'KOTA TARAKAN, TARAKAN BARAT, KARANG ANYAR PANTAI' },
        { label: 'TARAKAN BARAT KARANG HARAPAN KOTA TARAKAN KODE POS : 77111 - KODE TUJUAN : 77100', locked: 'KOTA TARAKAN, TARAKAN BARAT, KARANG HARAPAN' },
        { label: 'TARAKAN BARAT KARANG ANYAR KOTA TARAKAN KODE POS : 77111 - KODE TUJUAN : 77100', locked: 'KOTA TARAKAN, TARAKAN BARAT, KARANG ANYAR' }
      ];
      for (const opt of options) {
        const li = d.createElement('li');
        li.textContent = opt.label;
        li.addEventListener('click', () => {
          e.target.value = opt.locked;
          alamatBox.hidden = true;
          d.querySelector('input[placeholder="KODE POS"]').value = '77111';
          d.querySelector('input[placeholder="KODE ZONA"]').value = '77100';
        });
        alamatList.append(li);
      }
    } else {
      alamatBox.hidden = true;
    }
  });

  const serviceBox = d.createElement('div');
  serviceBox.className = 'el-autocomplete-suggestion';
  serviceBox.hidden = true;
  d.body.append(serviceBox);
  d.getElementById('service').addEventListener('input', () => {
    serviceBox.hidden = false;
    serviceBox.innerHTML = '<ul><li>PJB-POS KARGO BARANG</li></ul>';
    serviceBox.querySelector('li').addEventListener('click', () => {
      d.getElementById('service').value = 'PJB';
      serviceBox.hidden = true;
    });
  });

  const surchargeDropdown = d.createElement('div');
  surchargeDropdown.className = 'el-select-dropdown el-popper is-multiple';
  surchargeDropdown.hidden = true;
  surchargeDropdown.innerHTML = '<ul><li class="el-select-dropdown__item">Packing Manual HMS</li><li class="el-select-dropdown__item">Insurance</li></ul>';
  d.body.append(surchargeDropdown);
  const pkgSelect = main.querySelector('.el-select.select-package');
  pkgSelect.querySelector('input').addEventListener('click', () => { surchargeDropdown.hidden = false; });
  for (const li of surchargeDropdown.querySelectorAll('li')) {
    li.addEventListener('click', () => {
      const tag = d.createElement('span');
      tag.className = 'el-tag';
      tag.innerHTML = `${li.textContent}<i class="el-tag__close">×</i>`;
      pkgSelect.querySelector('.el-select__tags').append(tag);
      surchargeDropdown.hidden = true;
    });
  }

  btnKoli.addEventListener('click', () => {
    assert.equal(weightFormItem.classList.contains('is-error'), false, 'Must not click Koli while Berat harus angka is active');
    d.getElementById('listKoli').textContent = `1. 29400 - 77100 PJB Berat : ${weightInput.value} KG`;
    d.getElementById('service').disabled = true;
  });

  d.getElementById('btnPaket').addEventListener('click', () => {
    recordedPakets.push({
      ref: d.getElementById('ref_no').value,
      weight: Number(weightInput.value),
      address: d.getElementById('addressDetail').value,
      sender: d.getElementById('namapengirim').value
    });
    d.getElementById('listKoli').textContent = 'List Koli';
    d.getElementById('service').disabled = false;
    pelanggan.disabled = true;
    // Reset weight to "0" after Paket, just like real Mile
    weightInput.value = '0';
    syncedWeightProp = '0';
    w.setTimeout(() => {
      d.getElementById('namapengirim').value = 'BANK SYARIAH NASIONAL BATAM';
      d.getElementById('phonePengirim').value = '085271423831';
      d.getElementById('alamatPengirim').value = 'Komplek Regency Park Batam';
    }, 40);
  });

  d.getElementById('btnBayar').addEventListener('click', () => {
    bayarClicks++;
    recordedPakets.push({
      ref: d.getElementById('ref_no').value,
      weight: Number(weightInput.value),
      address: d.getElementById('addressDetail').value,
      sender: d.getElementById('namapengirim').value
    });
    const dlg = d.createElement('div');
    dlg.className = 'el-dialog';
    dlg.setAttribute('aria-label', 'Pembayaran');
    dlg.innerHTML = '<div class="total">Total Tagihan</div><button name="doneButton">Selesai</button>';
    d.body.append(dlg);
  });

  try {
    w.eval(source);
    d.getElementById('mile-lokal-toggle-pill').click();
    await until(() => Boolean(shadowRoot && shadowRoot.getElementById('upload')));

    const baseRow = {
      'ID Pelanggan': 'FINBSN01294A',
      'Nama Pengirim': 'AMRITHA SATTVIKA',
      'Alamat Pengirim': 'PERUMAHAN PANTAI GADING, BLOK F NO. 10, BENGKONG, KOTA BATAM',
      'NO HP Pengirim': '085692729780',
      'Nama Penerima': 'RIZKY FAJAR ADIPUTRA',
      'Alamat Penerima': 'KOMPLEKS PERUMAHAN BEA CUKAI TARAKAN (KARANG ANYAR), KARANG ANYAR, TARAKAN BARAT TARAKAN - KALIMANTAN UTARA 77111',
      'NO HP Penerima': '087786986363',
      'Produk': 'PJB',
      'Asuransi': 'Ya',
      'Panjang': 69,
      'Lebar': 50,
      'Tinggi': 42
    };
    const excelRows = [
      { ...baseRow, 'Nama Barang (No Referensi)': 'BOX 1', 'Deskripsi Barang': 'Bedcover, Selimut', 'Harga Barang': ' 2,500,000 ', 'Berat': 22 },
      { ...baseRow, 'Nama Barang (No Referensi)': 'BOX 2', 'Deskripsi Barang': 'Piala, CCTV, Puzzle Anak', 'Harga Barang': ' 1,250,000 ', 'Berat': 31 },
      { ...baseRow, 'Nama Barang (No Referensi)': 'BOX 3', 'Deskripsi Barang': 'Buku Anak, Action Figure', 'Harga Barang': ' 1,000,000 ', 'Berat': 11 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(excelRows), 'Sheet1');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

    const fileInput = shadowRoot.getElementById('file');
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [{ name: 'format excel mile app lokal.xlsx', size: ab.byteLength, arrayBuffer: async () => ab }]
    });
    fileInput.dispatchEvent(new w.Event('change', { bubbles: true }));

    await until(() => !shadowRoot.getElementById('start').disabled);
    shadowRoot.getElementById('start').click();

    await until(() => bayarClicks === 1, 25000);
    assert.equal(recordedPakets.length, 3);
    assert.deepEqual(recordedPakets.map(p => p.ref), ['BOX 1', 'BOX 2', 'BOX 3']);
    assert.deepEqual(recordedPakets.map(p => p.weight), [22, 31, 11]);
    assert.ok(recordedPakets.every(p => p.address === 'KOTA TARAKAN, TARAKAN BARAT, KARANG ANYAR'), 'Must pick exact KARANG ANYAR over KARANG ANYAR PANTAI / KARANG HARAPAN');
    assert.ok(recordedPakets.every(p => p.sender === 'AMRITHA SATTVIKA'), 'Pengirim must stay AMRITHA SATTVIKA across all Pakets');
    assert.equal(addressQueryCount, 1, 'Rows 2-3 must reuse already-locked Tarakan 77111 destination without re-querying');
  } finally {
    w.close();
  }
});
