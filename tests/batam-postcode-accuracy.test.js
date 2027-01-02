const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const xlsx = require('../assets/vendor/sheetjs/xlsx.full.min.js');
const zones = require('../assets/js/postcode-zones.js');
const data = JSON.parse(fs.readFileSync('assets/data/postcodes-indonesia.json', 'utf8'));

// Complete official PT Pos Indonesia / MileApp Batam mapping (all 64 kelurahan across 12 kecamatan)
const ALL_64_BATAM = [
  ['BATAM KOTA', 'TELUK TERING', '29411', '29461'],
  ['BATAM KOTA', 'SUNGAI PANAS', '29412', '29433'],
  ['BATAM KOTA', 'BALOI PERMAI', '29413', '29431'],
  ['BATAM KOTA', 'TAMAN BALOI', '29413', '29432'],
  ['BATAM KOTA', 'BELIAN', '29414', '29464'],
  ['BATAM KOTA', 'SUKAJADI', '29415', '29432'],
  ['NONGSA', 'BATU BESAR', '29416', '29466'],
  ['NONGSA', 'KABIL', '29417', '29467'],
  ['NONGSA', 'NGENANG', '29418', '29468'],
  ['NONGSA', 'SAMBAU', '29419', '29465'],
  ['BATU AMPAR', 'TANJUNG SENGKUANG', '29421', '29453'],
  ['BATU AMPAR', 'BATU MERAH', '29422', '29452'],
  ['BATU AMPAR', 'SUNGAI JODOH', '29423', '29453'],
  ['BATU AMPAR', 'KAMPUNG SERAYA', '29424', '29454'],
  ['BENGKONG', 'SADAI', '29426', '29432'],
  ['BENGKONG', 'BENGKONG INDAH', '29427', '29458'],
  ['BENGKONG', 'BENGKONG LAUT', '29428', '29458'],
  ['BENGKONG', 'TANJUNG BUNTUNG', '29429', '29432'],
  ['LUBUK BAJA', 'BATU SELICIN', '29431', '29441'],
  ['LUBUK BAJA', 'KAMPUNG PELITA', '29433', '29443'],
  ['LUBUK BAJA', 'LUBUK BAJA KOTA', '29434', '29444'],
  ['LUBUK BAJA', 'TANJUNG UMA', '29435', '29445'],
  ['LUBUK BAJA', 'BALOI INDAH', '29436', '29432'],
  ['BATU AJI', 'BULIANG', '29441', '29438'],
  ['BATU AJI', 'KIBING', '29442', '29422'],
  ['BATU AJI', 'BUKIT TEMPAYAN', '29443', '29438'],
  ['BATU AJI', 'TANJUNG UNCANG', '29444', '29424'],
  ['SEKUPANG', 'TANJUNG RIAU', '29445', '29425'],
  ['SEKUPANG', 'TIBAN LAMA', '29445', '29425'],
  ['SEKUPANG', 'TIBAN INDAH', '29446', '29426'],
  ['SEKUPANG', 'PATAM LESTARI', '29447', '29427'],
  ['SEKUPANG', 'SUNGAI HARAPAN', '29448', '29428'],
  ['SEKUPANG', 'TANJUNG PINGGIR', '29448', '29428'],
  ['SEKUPANG', 'TIBAN BARU', '29449', '29426'],
  ['SAGULUNG', 'SAGULUNG KOTA', '29451', '29439'],
  ['SAGULUNG', 'TEMBESI', '29452', '29439'],
  ['SAGULUNG', 'SUNGAI BINTI', '29453', '29439'],
  ['SAGULUNG', 'SUNGAI LEKOP', '29454', '29439'],
  ['SAGULUNG', 'SUNGAI LANGKAI', '29455', '29439'],
  ['SAGULUNG', 'SUNGAI PELUNGGUT', '29456', '29439'],
  ['SEI BEDUK', 'DURIANGKANG', '29461', '29437'],
  ['SEI BEDUK', 'MANGSANG', '29462', '29437'],
  ['SEI BEDUK', 'MUKA KUNING', '29463', '29433'],
  ['SEI BEDUK', 'TANJUNG PIAYU', '29464', '29437'],
  ['BULANG', 'BULANG LINTANG', '29471', '29471'],
  ['BULANG', 'PULAU BULUH', '29472', '29472'],
  ['BULANG', 'PANTAI GELAM', '29473', '29473'],
  ['BULANG', 'BATU LEGONG', '29474', '29474'],
  ['BULANG', 'TEMOYONG', '29475', '29475'],
  ['BULANG', 'PULAU SETOKOK', '29476', '29476'],
  ['GALANG', 'SEMBULANG', '29481', '29481'],
  ['GALANG', 'REMPANG CATE', '29482', '29482'],
  ['GALANG', 'SUBANG MAS', '29483', '29483'],
  ['GALANG', 'GALANG BARU', '29484', '29484'],
  ['GALANG', 'SIJANTUNG', '29485', '29485'],
  ['GALANG', 'KARAS', '29486', '29486'],
  ['GALANG', 'PULAU ABANG', '29487', '29487'],
  ['GALANG', 'AIR RAJA', '29488', '29483'],
  ['BELAKANG PADANG', 'TANJUNG SARI', '29491', '29416'],
  ['BELAKANG PADANG', 'PEMPING', '29492', '29412'],
  ['BELAKANG PADANG', 'KASU', '29493', '29413'],
  ['BELAKANG PADANG', 'PECONG', '29494', '29414'],
  ['BELAKANG PADANG', 'SEKANAK RAYA', '29495', '29416'],
  ['BELAKANG PADANG', 'PULAU TERONG', '29496', '29416']
];

const ALL_12_DISTRICTS = [
  ['BATAM KOTA', '29411'],
  ['NONGSA', '29416'],
  ['BATU AMPAR', '29421'],
  ['BENGKONG', '29426'],
  ['LUBUK BAJA', '29431'],
  ['BATU AJI', '29441'],
  ['SEKUPANG', '29445'],
  ['SAGULUNG', '29451'],
  ['SEI BEDUK', '29461'],
  ['BULANG', '29471'],
  ['GALANG', '29481'],
  ['BELAKANG PADANG', '29491']
];

// All 20 reported Batam shipments from Resi_MileApp.xlsx (rows 4–23)
const REPORTED_MILEAPP_BATAM_ROWS = [
  ['HERMAN', 'JL. KOMPLEK PERMATA BALO D3 NOMOR 07 KEL. BALOI INDAH KECAMATAN LUBUK BAJA KOTA BATAM BALOI INDAH LUBUK BAJA KOTA BATAM KEPULAUAN RIAU', '29436', 'BALOI INDAH'],
  ['YOHANES PERIANUS NONG ONCI BIN PAULUS', 'RUTAN BATAM JL. RAYA TRANS BARELANG KOTA BATAM-PROVINSI KEPULAUAN RIAU.', '29452', 'TEMBESI'],
  ['SUYONO', 'KOMPLEK PERGUDANGAN TANJUNG TRI SAKTI (BENGKEL MOBIL SS TWO GARAGE) BLOK G NOMOR 3 RT.003 RW.015 SUNGAI PANAS BATAM KOTA KOTA BATAM KEPULAUAN RIAU', '29412', 'SUNGAI PANAS'],
  ['PT. BANK RAKYAT INDONESIA (PERSERO) TBK. CQ.KANTOR CABANG BATAM NAGOYA.', 'JALAN IMAM BONJOL NO 1 KOMPLEK NAGOYA HILL KELURAHAN LUBUK BAJA KOTA KECAMATAN LUBUK BAJA KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29434', 'LUBUK BAJA KOTA'],
  ['BADAN PENGUSAHAAN KAWASAN PERDAGANGAN BEBAS DAN PELABUHAN BEBAS BATAM (BP BATAM).', 'GEDUNG BIDA UTAMA JALAN JENDERAL SUDIRMAN NO.1 BATAM CENTRE KELURAHAN TELUK TERING KECAMATAN BATAM KOTA KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29411', 'TELUK TERING'],
  ['NOTARIS / PPAT ANLY CENGGANA S.H.', 'JALAN BUNGA RAYA KOMPLEK PENUIN CENTRE BLOK OC NO.7 KELURAHAN BATU SELICIN KECAMATAN LUBUK BAJA KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29431', 'BATU SELICIN'],
  ['EDI', 'PERUMAHAN PANTAI GADING BLOK B1 NO. 16 BENGKONG LAUT - TANJUNG BUNTUNG RT 004 RW 016 KELURAHAN TANJUNG BUNTUNG KECAMATAN BENGKONG KOTA BATAM PROVINSI KEPULAUAN RIAU', '29429', 'TANJUNG BUNTUNG'],
  ['SIMON PAGO', 'PERUM MARBELLA RESIDENCE BLOK E3 NO. 07 BATAM CENTER BELIAN BATAM KOTA KOTA BATAM KEPULAUAN RIAU', '29414', 'BELIAN'],
  ['BILTER SIHOTANG', 'JLN. PEMBANGUNAN KOMPLEK WINDSOR BLOK C NO. 15 RT RW 005 009 KELURAHAN LUBUK BAJA KOTA KECAMATAN LUBUK BAJA - KOTA BATAM', '29434', 'LUBUK BAJA KOTA'],
  ['EDY SUBIYANTORO', 'PERUMAHAN PONDOK PERMATA BLOK I NO.23 RT RW 03 26 KELURAHAN TEMBESI KECAMATAN SAGULUNG KOTA BATAM PROVINSI KEPULAUAN RIAU', '29452', 'TEMBESI'],
  ['PT MEGA TRIJAYA INDONESIA', 'KOMPLEK MEGA CIPTA SELATI FACTORY I 01-05 BALOI PERMAI BATAM KOTA KOTA BATAM KEPULAUAN RIAU', '29413', 'BALOI PERMAI'],
  ['KANTOR PELAYANAN KEKAYAAN NEGARA DAN LELANG (KPKNL) BATAM.', 'GEDUNG KEUANGAN NEGARA (GKN) BATAM LANTAI 2 JALAN ENGKU PUTRI NO.2 BATAM CENTRE KELURAHAN BELIAN KECAMATAN BATAM KOTA KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29414', 'BELIAN'],
  ['ISNAWATI', 'BENGKONG SEI NAYON GG. PERMATA BLOK D NO.3 RT RW 001 012 KELURAHAN SADAI KECAMATAN BENGKONG KOTA BATAM PROVINSI KEPULAUAN RIAU', '29426', 'SADAI'],
  ['KANTOR PERTANAHAN (BPN) KOTA BATAM.', 'JALAN JAKSA AGUNG R. SOEPRAPTO KELURAHAN SUNGAI HARAPAN KECAMATAN SEKUPANG KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29448', 'SUNGAI HARAPAN'],
  ['BURIARI BIN MADI', 'RUMAH TAHANAN NEGARA KELAS II A BATAM JALAN TRANS BARELANG KM.2 KELURAHAN TEMBESI KECAMATAN SAGULUNG KOTA BATAM PROVINSI KEPULAUAN RIAU', '29452', 'TEMBESI'],
  ['HERNIK PUJIASTUTI', 'KAV HARAPAN JAYA BLOK A3 NO.36 RT RW 007 013 KEL.SADAI KEC.BENGKONG KOTA BATAM PROVINSI KEPULAUAN RIAU', '29426', 'SADAI'],
  ['YUKHI KHESSTY', 'PERUMAHAN PALM REGENCY II BLOK C1 NOMOR 11 RT 001 RW 023 KELURAHAN TAMAN BALOI KECAMATAN BATAM KOTA KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29413', 'TAMAN BALOI'],
  ['PT ADIRA DINAMIKA MULTI FINANCE TBK CABANG BATAM', 'JL. LAKSAMANA BINTAN KOMPLEK RUKO BINTANG MAS NO.3A KEL. SUNGAI PANAS KEC. BATAM KOTA KOTA BATAM KEPULAUAN RIAU.', '29412', 'SUNGAI PANAS'],
  ['ADITYA SYAUMMIL PATRIA S.H. M.H DAN GUSTIRIO KURNIAWAN S.H.', 'PENUNTUT UMUM PADA KEJAKSAAN NEGERI BATAM JALAN ENGKU PUTRI NOMOR 1 KELURAHAN TELUK TERING KECAMATAN BATAM KOTA KOTA BATAM PROVINSI KEPULAUAN RIAU.', '29411', 'TELUK TERING'],
  ['ROSMERI SIAHAAN', 'KSB KOMPLEK MANGSANG BLOK A NO 166 167 168 KEL.MANGSANG KEC.SEI BEDUK KOTAMADYA BATAM. PROVINSI KEPULAUAN RIAU.', '29462', 'MANGSANG (MANGSA)']
];

(async () => {
  const dom = new JSDOM(fs.readFileSync('review.html', 'utf8'), { url: 'https://fixture.test/review', runScripts: 'outside-only' });
  const w = dom.window, d = w.document;
  try {
    const downloads = [];
    const alerts = [];
    w.alert = msg => alerts.push(msg);
    w.showToast = () => {};
    w.HTMLElement.prototype.scrollIntoView = () => {};
    w.XLSX = {
      ...xlsx,
      writeFile(book, filename) {
        const reread = xlsx.read(xlsx.write(book, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
        downloads.push({ filename, rows: xlsx.utils.sheet_to_json(reread.Sheets[reread.SheetNames[0]]) });
      }
    };
    let mockAiRegions = null;
    w.fetch = async (url) => {
      if (String(url).includes('postcodes-indonesia')) return { ok: true, json: async () => data };
      if (String(url).includes('/api/ai-proxy') && mockAiRegions) {
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: JSON.stringify({ regions: mockAiRegions }) } }] })
        };
      }
      return { ok: true, json: async () => ({ ok: true, batches: [] }) };
    };

    for (const source of ['postcode-zones', 'postcode-national', 'app-core', 'ocr-model-policy', 'ai-pdf-beta-r2', 'camera-sync']) {
      w.eval(fs.readFileSync(`assets/js/${source}.js`, 'utf8'));
    }
    await new Promise(resolve => w.setTimeout(resolve, 15));
    const core = w.__mileCore;
    await core.refreshNationalPostcodes();
    const national = w.MilePostalNational;

    // 1. Every single one of the 64 Batam kelurahan must match the official Pos Indonesia / MileApp code
    //    across national mode, Batam local mode, conflicting old Kemendagri printed codes, and zone lookup.
    assert.equal(ALL_64_BATAM.length, 64);
    for (const [district, village, expectedZip, oldConflictingZip] of ALL_64_BATAM) {
      assert.equal(Object.prototype.hasOwnProperty.call(zones.zones, expectedZip), true, `${village} ${expectedZip} must exist in Pos Indonesia zone reference`);
      assert.equal(zones.resolve(expectedZip), district === 'GALANG' ? '29664' : '29400', `${district}/${village}`);

      const standardAddr = `PERUM CONTOH BLOK A NO 1 KEL. ${village} KEC. ${district} KOTA BATAM PROVINSI KEPULAUAN RIAU`;
      const bareAddr = `KOMPLEK CONTOH ${village} ${district} BATAM`;
      const withOldZip = `${standardAddr} ${oldConflictingZip}`;

      for (const addr of [standardAddr, bareAddr, withOldZip]) {
        const nat = national.match(addr);
        assert.equal(nat.status, 'matched', `national: ${addr}`);
        assert.equal(nat.postcode, expectedZip, `national postcode mismatch for ${addr}`);
        assert.equal(nat.selected.city, 'BATAM', `national city mismatch for ${addr}`);

        const loc = core.resolveZipCode(addr, 'MANUAL', '', { destinationMode: 'batam' });
        assert.equal(loc, expectedZip, `batam local postcode mismatch for ${addr}`);
      }
    }

    // 2. All 12 Batam districts (without kelurahan) must resolve to their official district defaults.
    for (const [district, expectedZip] of ALL_12_DISTRICTS) {
      const addr = `JL. CONTOH NO. 10 KEC. ${district} KOTA BATAM`;
      assert.equal(national.match(addr).postcode, expectedZip, `national district: ${district}`);
      assert.equal(core.resolveZipCode(addr, 'MANUAL', '', { destinationMode: 'batam' }), expectedZip, `local district: ${district}`);
    }
    // District + valid printed kelurahan code in same district retains the more specific printed code.
    assert.equal(core.resolveZipCode('JL. CONTOH KEC. BATU AJI KOTA BATAM 29444', 'MANUAL', '', { destinationMode: 'batam' }), '29444');
    // District + outdated/wrong printed code outside district overrides to official district code.
    assert.equal(core.resolveZipCode('JL. CONTOH KEC. BATU AJI KOTA BATAM 29438', 'MANUAL', '', { destinationMode: 'batam' }), '29441');
    assert.equal(core.resolveZipCode('JL. CONTOH KEC. LUBUK BAJA KOTA BATAM 29444', 'MANUAL', '', { destinationMode: 'batam' }), '29431');

    // 3. Abbreviations, SEI/SUNGAI, TJ/TG/TJG, KP, punctuation, and KOTA BATAM collision edge cases.
    for (const [addr, expectedZip] of [
      ['KOMPLEK RUKO DC MALL NOMOR 12.A SEI JODOH KOTA BATAM 29432', '29423'],
      ['JL. RAYA SEI PANAS KEC. BATAM KOTA KOTA BATAM', '29412'],
      ['PERUM GRIYA SEI HARAPAN SEKUPANG BATAM', '29448'],
      ['KOMP. SEI BINTI SAGULUNG KOTA BATAM', '29453'],
      ['PERUM SEI LEKOP KEC. SAGULUNG KOTA BATAM', '29454'],
      ['PERUM SEI LANGKAI KEC. SAGULUNG KOTA BATAM', '29455'],
      ['PERUM SEI PELENGGUT KEC. SAGULUNG KOTA BATAM', '29456'],
      ['PERUM SEI PELUNGGUT KEC. SAGULUNG KOTA BATAM', '29456'],
      ['PERUM DURIANGKANG KEC. SUNGAI BEDUK KOTA BATAM', '29461'],
      ['PERUM DURIANGKA KEC. SEI BEDUK KOTA BATAM', '29461'],
      ['PERUM TJ. UMA KEC. LUBUK BAJA KOTA BATAM', '29435'],
      ['PERUM TG. PIAYU KEC. SEI BEDUK KOTA BATAM', '29464'],
      ['PERUM TJG. UNCANG KEC. BATU AJI KOTA BATAM', '29444'],
      ['PERUM KP. PELITA KEC. LUBUK BAJA KOTA BATAM', '29433'],
      ['PERUM KP. SERAYA KEC. BATU AMPAR KOTA BATAM', '29424'],
      ['KAWASAN INDUSTRI MUKAKUNING SEI BEDUK BATAM', '29463'],
      ['PULAU TERUNG BELAKANG PADANG BATAM', '29496'],
      ['LAPAS KELAS IIA BATAM JL. RAYA TRANS BARELANG KOTA BATAM', '29452'],
      ['JL. PEMBANGUNAN, LUBUK BAJA KOTA, BATAM', '29434'],
      ['JL. PEMBANGUNAN, LUBUK BAJA, KOTA BATAM', '29431'],
      ['KEL. SAGULUNG KOTA KEC. SAGULUNG KOTA BATAM', '29451'],
      ['KEL. TEMBESI KEC. SAGULUNG KOTA BATAM', '29452'],
      ['KEL. TEMBESI KEC. SAGULUNG KOTA BATAM 29451', '29452'],
      ['KEL. SUNGAI PANAS KEC. BATAM KOTA KOTA BATAM 29411', '29412'],
      ['KEC. BATAM KOTA KOTA BATAM 29414', '29414']
    ]) {
      assert.equal(national.match(addr).postcode, expectedZip, `national edge case: ${addr}`);
      assert.equal(core.resolveZipCode(addr, 'MANUAL', '', { destinationMode: 'batam' }), expectedZip, `local edge case: ${addr}`);
    }

    // 4. End-to-end PN Batam mixed export of ALL 20 reported Resi_MileApp Batam rows + 1 outside-Batam row.
    d.getElementById('clientMode').value = 'KORPORAT';
    w.handleModeChange();
    d.getElementById('corporateTemplate').value = 'PN_BATAM';
    d.getElementById('corporateTemplate').dispatchEvent(new w.Event('change', { bubbles: true }));
    d.getElementById('destinationMode').value = 'mixed';
    await core.handleDestinationModeChange();

    const batchRows = REPORTED_MILEAPP_BATAM_ROWS.map(([name, address], idx) => ({
      noSurat: `6400/PAN.01.W32-U2/HK2.4/XII/2026-${idx + 1}`,
      name,
      address,
      phone: '0',
      cw: '0.20',
      // Simulate stale cache from old matcher version with wrong Kemendagri codes
      _nationalPostcodeMatch: {
        status: 'matched',
        matcherVersion: '20261211-cn23-ai-region',
        lookupKey: `${address}\n\n`,
        postcode: '29444',
        selected: { city: 'BATAM', district: 'LUBUK BAJA', village: 'LUBUK BAJA KOTA', postcode: '29444' }
      }
    }));
    batchRows.push({
      noSurat: '385/SEK.PN.W32-U2/KPHM2.1.4/XII/2026',
      name: 'DEKAN FAKULTAS HUKUM UNIV NEGERI SEMARANG',
      address: 'GEDUNG K KEL. SEKARAN KEC. GUNUNGPATI KOTA SEMARANG JAWA TENGAH',
      phone: '0',
      cw: '0.30'
    });

    core.uploadedFilesManager.push({ id: 'resi-mileapp-report', name: 'camera-PN-Batam.pdf', rows: batchRows });
    core.updateInterface();

    // Verify all 20 Batam rows recompute past stale cache to exact official Pos Indonesia codes
    REPORTED_MILEAPP_BATAM_ROWS.forEach(([name, address, expectedZip, expectedVillage], idx) => {
      const match = core.getNationalPostcodeMatch(batchRows[idx]);
      assert.equal(match.status, 'matched', name);
      assert.equal(match.postcode, expectedZip, `mixed match row ${idx + 1} (${name})`);
      assert.equal(match.selected.village, expectedVillage, `mixed village row ${idx + 1} (${name})`);
      assert.equal(core.getShipmentRoute(batchRows[idx]), 'batam', `route row ${idx + 1}`);
      assert.equal(core.resolveZipCode(address, 'PN_BATAM', '', { destinationMode: 'batam' }), expectedZip, `batam mode row ${idx + 1} (${name})`);
    });

    await w.downloadFinalExcel();
    assert.deepEqual(alerts, []);
    assert.equal(downloads.length, 2, 'Exports both local Batam XLSX and CN23 XLSX');
    const localBook = downloads.find(item => item.filename.startsWith('Upload_'));
    assert.equal(localBook.rows.length, 20);
    REPORTED_MILEAPP_BATAM_ROWS.forEach(([name, _addr, expectedZip], idx) => {
      assert.equal(localBook.rows[idx].destination_data_customer_zip_code, expectedZip, `exported XLSX row ${idx + 1} (${name})`);
      assert.equal(localBook.rows[idx].destination_data_zone_code, '29400', `exported zone row ${idx + 1}`);
    });

    // 5. AI region verifier resolves city-only Batam landmark and snaps old AI postcode (29432) to official (29436),
    //    while rejecting AI hallucination that attempts to move a Batam address to another city.
    mockAiRegions = [
      { idx: 0, village: 'BALOI INDAH', district: 'LUBUK BAJA', city: 'BATAM', province: 'KEPULAUAN RIAU', postcode: '29432' },
      { idx: 1, village: 'MENTENG', district: 'MENTENG', city: 'JAKARTA PUSAT', province: 'DKI JAKARTA', postcode: '10310' }
    ];
    const landmarkRows = [
      { _rowId: 'lm-1', name: 'RS AWAL BROS BATAM', address: 'JL. GAJAH MADA KAV. 1 KOTA BATAM', phone: '0', cw: '0.20' },
      { _rowId: 'lm-2', name: 'KANTOR BATAM', address: 'JL. CONTOH KOTA BATAM', phone: '0', cw: '0.20' }
    ];
    const aiRes = await w.MileAI.verifyNationalRegionsWithAI(landmarkRows, { destinationMode: 'mixed', verifyAllOutside: true });
    assert.equal(aiRes.attempted, 2);
    assert.equal(aiRes.resolved, 1, 'Accepts verified Batam village and rejects cross-city hallucination');
    assert.equal(landmarkRows[0].zip, '29436', 'Snaps AI Baloi Indah to official Pos Indonesia code 29436');
    assert.equal(core.getNationalPostcodeMatch(landmarkRows[0]).postcode, '29436');
    assert.equal(core.getNationalPostcodeMatch(landmarkRows[1]).postcode, '29411', 'Rejected hallucination keeps Batam default');

    console.log('PASS batam-postcode-accuracy: all 64 Batam kelurahan, 12 districts, all 20 Resi_MileApp rows (mixed + local + XLSX), collision guards, aliases, stale cache reload, and AI Batam snap');
  } finally {
    w.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
