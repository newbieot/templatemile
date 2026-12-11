const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const xlsx = require('../assets/vendor/sheetjs/xlsx.full.min.js');
const queue = require('../extensions/mile-cn23/queue.js');
const data = JSON.parse(fs.readFileSync('assets/data/postcodes-indonesia.json', 'utf8'));

// Recipient text transcribed from the 21 pages of the supplied scanned PDF.
// Sender text is deliberately excluded from destination matching.
const labels = [
  ['Kepala SMP Negeri 48 Satu Atap Batam', 'Pecong RT 02/RW 01 Batam'],
  ['Kepala SDN 002 Belakang Padang', 'Jl. Irian - Kampung Jawa Batam'],
  ['Kepala SDN 008 Belakang Padang', 'Pulau Sarang Batam'],
  ['Kepala SDN 005 Belakang Padang', 'Pulau Lengkang Batam'],
  ['Kepala SDN 004 Belakang Padang', 'Belakang Padang Batam'],
  ['Kepala SDN 003 Belakang Padang', 'Jln. Kampung Tanjung Batam'],
  ['Kepala SDN 006 Belakang Padang', 'Jl Olah Raga Kel. Kasu Batam'],
  ['Kepala SDN 011 Belakang Padang', 'Pulau Pecong Rt 02 / Rw 01 Batam'],
  ['Kepala SDN 009 Belakang Padang', 'Kam. Tengah Rt/rw. 003/001 Batam'],
  ['Kepala SDN 014 Belakang Padang', 'Teluk Bakau RT 008/rw 004 Batam'],
  ['Kepala SDN 015 Belakang Padang', 'Teluk Sunti Batam'],
  ['Kepala MTsN 2 Kota Batam', 'Jl. Hang Lekiu No.2 Tjg Sari Belakang Padang Batam'],
  ['Kepala SDN 016 Belakang Padang', 'Jl. Lingkar Sekanak No-1 Batam'],
  ['Kepala SMPN 33 Satu Atap Batam', 'Jl. Panglima Rahim Komp. Sekolah Geranting Batam'],
  ['Kepala SMA Negeri 22 Batam', 'Jl. Abdullah Rt. 04 Rw. 02 Belakang Padang Batam'],
  ['Kepala SDN 012 Belakang Padang', 'Pulau Terong Jl Darat Batam'],
  ['Kepala SDN 013 Belakang Padang', 'Pulau Geranting Rt.012/rw 005 Batam'],
  ['Kepala SMAN 7 Batam', 'Jl. Kasu Barat, Pulau Kasu Batam'],
  ['Kepala SMAN 2 Batam', 'Jl. Raya Sekanak Kota Batam'],
  ['Kepala SMP Negeri 55 Batam', 'Jl. Darat No. 10 Pulau Terong Batam'],
  ['Kepala SMP Negeri 7 Batam', 'Jl. Kasu Barat Batam']
];

(async () => {
  for (const file of ['app.html', 'beta.html', 'review.html']) {
    const dom = new JSDOM(fs.readFileSync(file, 'utf8'), { url: 'https://fixture.test/review', runScripts: 'outside-only' });
    const w = dom.window, d = w.document;
    try {
      const downloads = [], alerts = [];
      w.fetch = async () => ({ ok: true, json: async () => data });
      w.alert = message => alerts.push(message);
      w.showToast = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.XLSX = { ...xlsx, writeFile(book, filename) {
        const reread = xlsx.read(xlsx.write(book, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
        downloads.push({ filename, rows: xlsx.utils.sheet_to_json(reread.Sheets[reread.SheetNames[0]]) });
      } };
      for (const source of ['postcode-zones', 'postcode-national', 'app-core']) w.eval(fs.readFileSync(`assets/js/${source}.js`, 'utf8'));
      await new Promise(resolve => w.setTimeout(resolve, 10));
      d.getElementById('clientMode').value = 'RITEL'; w.handleModeChange();
      for (const [id, value] of Object.entries({ destinationMode: 'mixed', senderName: 'SUROYO CENTRE INDONESIA',
        senderAddress: 'BILAH BARAT LABUHAN BATU SUMUT', serviceCode: 'PKH' })) d.getElementById(id).value = value;
      const core = w.__mileCore;
      await core.refreshNationalPostcodes();
      const rows = labels.map(([name, address]) => ({ name, address, phone: '0', cw: '0.20' }));
      core.uploadedFilesManager.push({ id: 'supplied-labels', name: 'Belakang Padang', rows });
      core.updateInterface();
      rows.forEach((row, i) => {
        assert.equal(core.getShipmentRoute(row), 'cn23', `${file} page ${i + 1}: ${row.address}`);
        assert.equal(core.getNationalPostcodeMatch(row).selected.district, 'BELAKANG PADANG');
      });
      await w.downloadFinalExcel();
      assert.deepEqual(alerts, []);
      assert.equal(downloads.length, 1, 'All labels belong in a single CN23 workbook');
      assert.equal(downloads[0].filename, 'CN23 gabungan.xlsx');
      assert.equal(downloads[0].rows.length, 21);
      assert.ok(queue.validateRows(downloads[0].rows).every(row => row.status === 'ready'), 'The actual exported workbook must be accepted by the helper');
      assert.deepEqual(rows.map(row => row.address), labels.map(label => label[1]), 'Preserve source addresses');

      const row = { name: 'Kepala SDN 002 Belakang Padang', address: 'Kampung Jawa Batam' };
      assert.equal(core.getShipmentRoute(row), 'cn23');
      row.name = 'Penerima lain';
      assert.equal(core.getShipmentRoute(row), 'batam', 'Name edits invalidate the destination cache');
      for (const address of ['KEL. BELIAN KEC. BATAM KOTA BATAM', 'SEMBULANG KEC. GALANG BATAM', 'JAKARTA PUSAT']) {
        assert.notEqual(core.getNationalPostcodeMatch({ name: labels[1][0], address }).selected?.district, 'BELAKANG PADANG', 'A school name cannot override a precise address');
      }
    } finally { w.close(); }
  }
  console.log('PASS 21 supplied Belakang Padang labels: app/beta/review routing, XLSX export, CN23 helper import and name edits');
})().catch(error => { console.error(error); process.exitCode = 1; });
