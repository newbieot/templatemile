const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const xlsx = require('../assets/vendor/sheetjs/xlsx.full.min.js');
const postcodes = require('../assets/data/postcodes-indonesia.json');

(async () => {
  for (const file of ['app.html', 'beta.html', 'review.html']) {
    const dom = new JSDOM(fs.readFileSync(file, 'utf8'), { url: 'https://fixture.test/app', runScripts: 'outside-only' });
    const w = dom.window, d = w.document;
    try {
      const OriginalDate = w.Date;
      w.Date = class extends OriginalDate {
        constructor(...args) { super(...(args.length ? args : ['2026-10-19T03:00:00Z'])); }
      };
      w.alert = message => { throw new Error(message); };
      w.showToast = (message, type) => { if (type === 'error') throw new Error(message); };
      w.HTMLElement.prototype.scrollIntoView = () => {};
      const downloads = [];
      w.XLSX = { ...xlsx, writeFile(book) {
        const sheet = book.SheetNames[0];
        downloads.push({ sheet, rows: xlsx.utils.sheet_to_json(book.Sheets[sheet]) });
      } };
      const batch = {
        form: { destinationMode: 'mixed', clientMode: 'KORPORAT', corporateTemplate: 'PN_BATAM',
          customerId: 'LNMAPN01294A', serviceCode: 'PE', tariffCode: '897924', itemType: 'DOKUMEN' },
        rows: [
          { name: 'PENERIMA BATAM', address: 'BELIAN BATAM KOTA', noSurat: 'PN-REF-001', cw: '0.20' },
          { name: 'PENERIMA JAKARTA', address: 'KARET TENGSIN TANAH ABANG JAKARTA PUSAT 10220', noSurat: 'PN-REF-002', cw: '0.20' }
        ]
      };
      w.fetch = async url => ({
        ok: true,
        json: async () => url.includes('postcodes-indonesia') ? postcodes : { ok: true, batch: structuredClone(batch), batches: [] }
      });
      for (const source of ['postcode-zones', 'postcode-national', 'app-core', 'events-v16', 'camera-sync']) {
        if (d.querySelector(`script[src*="/${source}.js?"]`)) w.eval(fs.readFileSync(`assets/js/${source}.js`, 'utf8'));
      }
      await new Promise(resolve => w.setTimeout(resolve, 10));

      const change = (id, value) => {
        d.getElementById(id).value = value;
        d.getElementById(id).dispatchEvent(new w.Event('change', { bubbles: true }));
      };
      const service = d.getElementById('serviceCode');
      const tariff = d.getElementById('tariffCode');
      const express = service.querySelector('option[value="PE"]');
      const hint = d.getElementById('serviceCodeHint');
      const core = w.__mileCore;

      change('clientMode', 'KORPORAT');
      change('serviceCode', 'PE');
      change('corporateTemplate', 'PN_BATAM');
      assert.equal(service.value, 'PKH', `${file}: PKH is selected even on a Monday`);
      assert.equal(service.disabled, true);
      assert.equal(express.hidden, true);
      assert.equal(express.disabled, true);
      assert.equal(tariff.value, '898845');
      assert.equal(tariff.readOnly, true);
      assert.equal(hint.hidden, false);
      assert.match(hint.textContent, /Pos Reguler/);
      const template = d.querySelector('option[value="PN_BATAM"]');
      assert.equal(template.dataset.service, 'PKH');
      assert.equal(template.dataset.tariff, '898845');

      if (w.MileCameraSync) {
        await w.MileCameraSync.loadBatchToDesktop('CAM-PN-BATAM');
      } else {
        change('destinationMode', 'mixed');
        core.uploadedFilesManager.push({ id: 'pn-batam', name: 'Batch lama', rows: structuredClone(batch.rows) });
        change('serviceCode', batch.form.serviceCode);
        tariff.value = batch.form.tariffCode;
        core.updateInterface();
      }
      assert.equal(service.value, 'PKH', 'A legacy PE selection is replaced');
      assert.equal(tariff.value, '898845', 'The old tariff is replaced');

      // Bypass change events so both exporters must enforce the preset themselves.
      service.value = 'PE';
      tariff.value = '897924';
      d.getElementById('customerId').value = 'STALE-CUSTOMER';
      await w.downloadFinalExcel();
      assert.equal(downloads.length, 2, `${file}: mixed export creates both workbooks`);
      const local = downloads[0].rows[0];
      const cn23 = downloads[1].rows[0];
      assert.equal(downloads[1].sheet, 'CN23_ANTREAN');
      assert.equal(local.customer_code, 'LNMAPN01294A');
      assert.equal(local.service_code, 'PKH');
      assert.equal(local.connote_sub_service_code, '898845');
      assert.equal(local.origin_data_customer_name, 'PN-REF-001');
      assert.equal(cn23.customer_code, 'LNMAPN01294A');
      assert.equal(cn23.service_code, 'PKH');
      assert.equal(cn23.sender_name, 'PN-REF-002');

      change('corporateTemplate', 'MENSA');
      assert.equal(service.disabled, false);
      assert.equal(express.hidden, false);
      assert.equal(express.disabled, false);
      assert.equal(hint.hidden, true);
      change('serviceCode', 'PE');
      await w.downloadLocalExcel();
      assert.equal(downloads.length, 3);
      assert.equal(downloads[2].rows[0].service_code, 'PE');
      assert.equal(downloads[2].rows[0].connote_sub_service_code, '914556');

      assert.ok(d.querySelector('script[src*="/app-core.js?"]').src.endsWith('v=20261211-cn23-ai-region'));
    } finally { w.close(); }
  }
  console.log('PASS PN Batam: PKH only, old batches, mixed Excel export, other corporate services, and cache versions on app/beta/review');
})().catch(error => { console.error(error); process.exitCode = 1; });
