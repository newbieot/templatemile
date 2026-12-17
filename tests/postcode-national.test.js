const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/js/postcode-national.js'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/postcodes-indonesia.json'), 'utf8'));

function service(fetch) {
  const sandbox = { console, fetch };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.MilePostalNational;
}

(async () => {
  let requests = 0;
  const api = service(async () => { requests++; return { ok: true, json: async () => data }; });
  assert.equal(api.match('KERITANG PENGALIHAN').status, 'unavailable');
  await Promise.all([api.load(), api.load()]);
  assert.equal(requests, 1, 'Concurrent loads share one request.');
  assert.equal(data.recordCount, 81248, 'Preserve every source record in the shipped dataset.');
  assert.equal(api.isLoaded(), true);
  for (const [recipientName, address, expected] of [
    ['KEPALA MTSN 1 BENGKALIS', 'JL. H.R. SUBRANTAS WONOSARI KELEMANTAN BENGKALIS PROVINSI RIAU', ['WONOSARI', 'BENGKALIS', 'BENGKALIS', '28711']],
    ['KEPALA MAN 3 PEKANBARU', 'JL. HR. SOEBRANTAS TUAHMADANI PEKANBARU PROVINSI RIAU', ['TUAH MADANI', 'TUAH MADANI', 'PEKANBARU', '28298']],
    ['KEPALA MAN 1 KOTA DUMAI', 'JL. BUKIT DATU DUMAI SELATAN KOTA DUMAI PROVINSI RIAU', ['BUKIT DATUK', 'DUMAI SELATAN', 'DUMAI', '28825']],
    ['KEPALA MAN 1 SIAK', 'JL. DR. SUTOMO KP.DALAM SIAK SRI INDRAPURA SIAK PROVINSI RIAU', ['KAMPUNG DALAM', 'SIAK', 'SIAK', '28671']],
    ['KEPALA MAN 1 INHU', 'JL.GERBANG SARI PEMATANG REBA RENGAT BARAT RENGAT INHU RIAU', ['PEMATANG REBA', 'RENGAT BARAT', 'INDRAGIRI HULU', '29351']],
    ['KEPALA MTSN 1 KAMPAR', 'JL.TRANSAD NO. 07 LERENG LERENG KUOK KAMPAR PROVINSI RIAU', ['LERENG', 'KUOK', 'KAMPAR', '28463']],
    ['KEPALA MTSN 1 NATUNA', 'JL.PELAJAR SEDAMAU BUNGURAN BARAT NATUNA KEPULAUAN RIAU', ['SEDANAU', 'BUNGURAN BARAT', 'NATUNA', '29782']],
    ['KEPALA MTSN KARIMUN', 'JL.PENDIDIKAN KM.2 TJG BATU BARAT KUNDUR KARIMUN KEPULAUAN RIAU', ['TANJUNG BATU BARAT', 'KUNDUR', 'KARIMUN', '29662']],
    ['KEPALA MAN KARIMUN', 'JL.PAYA CINCIN SEI BATI PAMALAK TEBING KARIMUN KEPULAUAN RIAU', ['PAMAK', 'TEBING', 'KARIMUN', '29663']],
    ['', 'JL KERANJI KUALA TERUSAN PANGKALAN KERINCI BARAT PANGKALAN KERINCI PELALAWAN RIAU', ['PANGKALAN KERINCI BARAT', 'PANGKALAN KERINCI', 'PELALAWAN', '28381']]
  ]) {
    const result = api.match(address, '', { requireVillage: true, recipientName });
    assert.equal(result.status, 'matched', address);
    const { village, district, city, postcode } = result.selected;
    assert.deepEqual([village, district, city, postcode], expected, address);
  }
  for (const address of ['KOTA DUMAI', 'KEC. KATEMAN, INHIL 29255', 'KUOK KAMPAR', 'GEDUNG KARET TENGSIN PLAZA, JAKARTA PUSAT']) {
    const result = api.match(address, '', { requireVillage: true });
    assert.equal(result.status, 'needs_review', address);
    assert.equal(result.selected, null, address);
  }
  assert.equal(api.match('KEC. DUMAI SELATAN, KOTA DUMAI', '28825', { requireVillage: true }).status, 'needs_review', 'A shared postcode cannot pick a village');
  assert.equal(api.match('JAKARTA PUSAT 10220', '', { requireVillage: true }).selected.village, 'KARET TENGSIN');
  assert.equal(api.match('KEL. BUKIT DATUK, KEC. DUMAI TIMUR, KOTA DUMAI', '', { requireVillage: true }).status, 'needs_review');
  assert.equal(api.match('KEC. DUMAI SELATAN, KOTA DUMAI', '28826', { requireVillage: true }).selected.village, 'BUKIT TIMAH');
  for (const [address, expected] of [
    ['JL. BUKIT DATU DUMAI SELATAN KOTA DUMAI PROVINSI RIAU', ['BUKIT DATUK', 'DUMAI SELATAN', 'DUMAI', '28825']],
    ['JL. ARIFIN AHMAD KM. 22 PEINTUNG MEDANG KAMPAI DUMAI RIAU', ['PELINTUNG', 'MEDANG KAMPAI', 'DUMAI', '28825']],
    ['JL. LINTAS SUMATERA DESA SUNGAI KUMAGO TAMBUSAI ROHUL RIAU', ['SUNGAI KUMANGO', 'TAMBUSAI', 'ROKAN HULU', '28558']],
    ['JL. H. ADAM MALIK BANDARSOYAB BUNGURAN TIMUR NATUNA KEPRI', ['BANDARSYAH', 'BUNGURAN TIMUR', 'NATUNA', '29783']]
  ]) {
    const fuzzy = api.match(address, '', { requireVillage: true });
    assert.equal(fuzzy.status, 'needs_review', address);
    assert.deepEqual([fuzzy.candidates[0].village, fuzzy.candidates[0].district, fuzzy.candidates[0].city, fuzzy.candidates[0].postcode], expected, address);
  }
  const aiSnap = api.resolveAiRegion({ village: 'Kel. Bukit Datuk', district: 'Kec. Dumai Selatan', city: 'Kota Dumai', province: 'Riau', postcode: '99999' }, 'JL. BUKIT DATU DUMAI SELATAN KOTA DUMAI');
  assert.equal(aiSnap.village, 'BUKIT DATUK');
  assert.equal(aiSnap.district, 'DUMAI SELATAN');
  assert.equal(aiSnap.postcode, '28825', 'Official DB postcode wins when village matches DB');
  assert.equal(aiSnap.dbMatched, true);
  const aiNewSplit = api.resolveAiRegion({ village: 'BINAWIDYA', district: 'BINAWIDYA', city: 'PEKANBARU', province: 'RIAU', postcode: '28294' }, 'JL. HR. SOEBRANTAS BINAWIDYA PEKANBARU RIAU');
  assert.equal(aiNewSplit.village, 'BINAWIDYA');
  assert.equal(aiNewSplit.district, 'BINAWIDYA');
  assert.equal(aiNewSplit.city, 'PEKANBARU');
  assert.equal(aiNewSplit.postcode, '28294');
  assert.equal(aiNewSplit.aiVerified, true);
  const aiHallucinatedCity = api.resolveAiRegion({ village: 'MENTENG', district: 'MENTENG', city: 'JAKARTA PUSAT', province: 'DKI JAKARTA', postcode: '10310' }, 'JL. BUKIT DATU DUMAI SELATAN KOTA DUMAI');
  assert.equal(aiHallucinatedCity, null, 'AI must not move a clearly labeled Dumai address to Jakarta');
  assert.equal(api.match('DESA KELEMANTAN, KEC. BENGKALIS, KAB. BENGKALIS', '', { requireVillage: true,
    recipientName: 'KEPALA MTSN 1 BENGKALIS' }).selected.village, 'KELEMANTAN', 'The school name alone does not replace the label');
  for (const address of [
    'ARTHA INDAH BATU AJI BLOK K NO 19 DI TEMPAT',
    'ARTHA INDAH BATUAJI BLOK K NO 19',
    'Artha Indah Batu-Aji Blok K No.19',
    'Batu Aji', 'Kec. Batu Aji'
  ]) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', address);
    assert.equal(result.selected.city, 'BATAM', address);
    assert.equal(result.selected.district, 'BATU AJI', 'Retain the actual district, not just a Batam default: ' + address);
    assert.equal(result.postcode, '29441', address);
    assert.equal(result.defaulted, undefined, address);
  }
  for (const [address, city, district] of [
    ['Batu Ampar', 'BATAM', 'BATU AMPAR'],
    ['Batu Besar', 'BATAM', 'NONGSA'],
    ['Batu Licin', 'TANAH BUMBU', 'BATULICIN'],
    ['Batu Bulan Sukawati Gianyar Bali', 'GIANYAR', 'SUKAWATI'],
    ['Batu Putih Berau Kalimantan Timur', 'BERAU', 'BATU PUTIH'],
    ['Batu Raja Timur Ogan Komering Ulu Sumatera Selatan', 'OGAN KOMERING ULU', 'BATURAJA TIMUR'],
    ['Bandung Kulon', 'BANDUNG', 'BANDUNG KULON'],
    ['Padang Utara', 'PADANG', 'PADANG UTARA'],
    ['Jambi Selatan', 'JAMBI', 'JAMBI SELATAN']
  ]) {
    const result = api.match(address);
    assert.equal(result.selected.city, city, 'A partial city name cannot override the complete area: ' + address);
    assert.equal(result.selected.district, district, address);
    assert.ok(data.rows.some(row => row[0] === result.postcode && data.dictionaries.cities[row[3]] === city && data.dictionaries.districts[row[2]] === district), 'Use a postcode in the identified source district: ' + address);
  }
  for (const address of ['Batu', 'Kota Batu Jawa Timur', 'Perumahan Batu Aji, Kota Batu, Jawa Timur', 'Batu Aji, Batu, Jawa Timur']) {
    const result = api.match(address);
    assert.equal(result.selected.city, 'BATU', 'An independent final city mention remains valid: ' + address);
    assert.equal(result.selected.province, 'JAWA TIMUR', address);
    assert.equal(result.postcode, '65311', address);
  }
  // Source-wide coverage for districts containing a shorter city name.
  // Merge joined/separated source spellings before deciding uniqueness.
  const districtParents = new Map();
  data.rows.forEach(row => {
    const district = data.dictionaries.districts[row[2]].replace(/ /g, '');
    if (!districtParents.has(district)) districtParents.set(district, new Set());
    districtParents.get(district).add(data.dictionaries.cities[row[3]]);
  });
  const cityNames = data.dictionaries.cities.filter(name => /^[A-Z ]+$/.test(name));
  let compoundCases = 0;
  for (const district of data.dictionaries.districts) {
    const parents = districtParents.get(district.replace(/ /g, ''));
    if (parents.size !== 1 || !district.includes(' ') || !/^[A-Z ]+$/.test(district) ||
      cityNames.includes(district) || /^KOTA /.test(district) ||
      !cityNames.some(city => ` ${district} `.includes(` ${city} `))) continue;
    const result = api.match(`PERUMAHAN ${district} BLOK K NO 19`);
    assert.equal(result.selected.city, [...parents][0], 'Whole district parent: ' + district);
    assert.equal(result.selected.district, district, 'Do not substitute a partial city or a generic default: ' + district);
    compoundCases++;
  }
  assert.ok(compoundCases > 400, 'Exercise compound district names across the national source, not only Batam.');
  for (const address of [
    'SMA NEGERI 2 KERITANG PENGALIHAN',
    'Desa Pengalehan, Kec. Keritang',
    'Pengalihan, Keritang, Kabupaten Indragiri Hilir, Riau'
  ]) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', address);
    assert.equal(result.postcode, '29274');
    assert.equal(result.selected.city, 'INDRAGIRI HILIR');
    assert.equal(result.selected.village, 'PENGALIHAN / PENGALEHAN');
  }
  const broad = api.match('Keritang');
  const kateman=api.match('SUNGAI GUNTUNG KATEMAN INHIL RIAU');
  assert.equal(kateman.status,'matched');assert.equal(kateman.postcode,'29255');assert.equal(kateman.selected.village,'');assert.equal(kateman.regionScope,'DISTRICT_POSTCODE');
  assert.equal(api.match('SUNGAI GUNTUNG KATEMAN INHIL RIAU','29273').postcode,'29255', 'Known geography wins over a conflicting postal hint.');
  for (const address of ['JL. PENDIDIKAN PULAU KIJANG INHIL-RIAU.', 'PULAU KIJANG RIAU', 'Kel. PULAU KIJANG']) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', 'The whole village phrase must beat its shorter substring: ' + address);
    assert.equal(result.postcode, '29273');
    assert.equal(result.selected.village, 'PULAU KIJANG');
    assert.equal(result.selected.city, 'INDRAGIRI HILIR');
  }
  assert.equal(api.match('PULAU KIJANG INHIL', '28463').postcode, '29273', 'A conflicting number cannot route a known village into another city.');
  assert.equal(api.match('BELIAN BATAM KOTA BATAM KEPRI').postcode, '29414');
  for (const address of ['PULAU', 'KERITANG', 'SUKAMAJU', 'Kel. Sukamaju', 'Sekolah tidak teridentifikasi', 'Jl. Sudirman No. 86', 'Jl. Surabaya No. 12', 'Gedung Sahid Sudirman Center']) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', address);
    assert.equal(result.postcode, '29411', address);
    assert.equal(result.selected.city, 'BATAM', address);
    assert.equal(result.selected.district, '', 'Do not invent a district for the configured default.');
    assert.equal(result.selected.village, '', address);
    assert.equal(result.defaulted, true, address);
  }
  assert.equal(broad.postcode, '29411');
  const printed = api.match('Pengalihan Keritang 29274');
  assert.equal(printed.status, 'matched');
  assert.equal(printed.postcode, '29274');
  assert.equal(api.match('Pengalihan Keritang', '29276').postcode, '29274', 'Precise area evidence resolves a conflicting printed postcode automatically.');
  assert.equal(api.match('Sekolah tidak teridentifikasi 99999').postcode, '29411', 'An unknown five-digit reference must not prevent the no-region default.');
  assert.equal(api.match('Alamat tanpa kota 10220').postcode, '10220', 'Keep a valid printed postcode authoritative.');
  assert.equal(api.match('Provinsi Jawa Barat').defaulted, undefined, 'A known province must never default to Batam.');
  const local = api.match('BELIAN BATAM KOTA BATAM');
  assert.equal(local.status, 'matched');
  assert.equal(local.selected.city, 'BATAM');
  const belianSource = data.rows.find(row => row[1] === 'BELIAN' && data.dictionaries.cities[row[3]] === 'BATAM');
  assert.equal(local.postcode, belianSource[0], 'Use the supplied source postcode, even if legacy local mapping differs.');
  const photoAddress = 'PT. Dom Pizza Indonesia 27th Floor Gedung Sahid Sudirman Center Jl. Jend. Sudirman Kav. 86, Jakarta 10220, Indonesia';
  for (const address of [photoAddress, 'Jl. Jend. Sudirman Kav. 86 Jakarta 10220', 'Gedung Sahid Sudirman Center Jakarta 10220',
    'Jl. Surabaya, Jakarta 10220', 'Jl. Menteng, Jakarta Pusat 10220', 'Jl. Sudirman Jakpus 10220', 'Jakarta 10220']) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', address);
    assert.equal(result.selected.village, 'KARET TENGSIN', address);
    assert.equal(result.selected.district, 'TANAH ABANG', address);
    assert.equal(result.selected.city, 'JAKARTA PUSAT', address);
    assert.equal(result.postcode, '10220', address);
  }
  for (const address of ['Gedung Sahid Sudirman Center Jl. Jend. Sudirman Jakarta', 'Jl. Sudirman DKI Jakarta']) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', 'Incomplete Jakarta addresses route automatically inside Jakarta.');
    assert.equal(result.selected.province, 'DAERAH KHUSUS IBUKOTA JAKARTA');
    assert.equal(result.selected.village, '', 'A routing default must not fabricate a village.');
    assert.equal(result.routingDefault, true);
    assert.equal(result.postcode.endsWith('111'), false, 'Jakarta does not use the generic city suffix.');
  }
  for (const address of ['Jakarta 90553', 'Kel. Menteng Jakarta Pusat 10220', 'Kel. Sudirman Kec. Tanralili Jakarta 10220']) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', 'Resolve conflicting earlier clues automatically: ' + address);
    assert.equal(result.selected.province, 'DAERAH KHUSUS IBUKOTA JAKARTA', 'The final city/province retains authority.');
  }
  assert.equal(api.match('Kel. Sudirman Kec. Tanralili Jakarta 10220').postcode, '10220', 'Discard an earlier area outside Jakarta, then use its compatible printed postcode.');
  assert.equal(api.match('Kota Batam Kec. Batam Kota, kepada Jakarta 10220').postcode, '10220', 'An earlier sender area must not erase the last destination postcode.');
  assert.equal(api.match('Jl. Riau, Bandung 40115').selected.city, 'BANDUNG');
  assert.equal(api.match('Gedung Gambir, Karet Tengsin, Tanah Abang, Jakarta').postcode, '10220', 'Later district wins over an earlier building name.');
  assert.equal(api.match('Sudirman Tanralili Maros Sulawesi Selatan').postcode, '90553', 'The real village Sudirman remains valid in its own region.');
  assert.equal(api.match('Gedung Gumanti Tegineneng Pesawaran Lampung').postcode, '35363');
  assert.equal(api.match('Belian Batam Kota').postcode, '29414', 'KOTA is not an alias for Lima Puluh Kota.');
  const limaPuluh = api.match('Harau Lima Puluh Kota Sumatera Barat');
  assert.ok(limaPuluh.candidates.every(candidate => candidate.city === 'LIMA PULUH KOTO / KOTA'));

  // Geographic coverage uses the shipped source: one full address per province,
  // both with and without postcode, with misleading street/building names ahead.
  // This catches accidental Jakarta-only logic and cross-province collisions.
  let provinceCases = 0;
  for (const province of data.dictionaries.provinces) {
    const row = data.rows.find(entry => data.dictionaries.provinces[entry[4]] === province &&
      [entry[1], data.dictionaries.districts[entry[2]], data.dictionaries.cities[entry[3]]].every(value => /^[A-Z ]+$/.test(value)));
    assert.ok(row, province);
    const [code, village, districtId, cityId] = row;
    const district = data.dictionaries.districts[districtId], city = data.dictionaries.cities[cityId];
    for (const zip of ['', code]) {
      const address = `Gedung Sahid Sudirman, Jl. Merdeka No. 86, Kel. ${village}, Kec. ${district}, ${city}, ${province} ${zip}`;
      const result = api.match(address);
      assert.equal(result.status, 'matched', `${province}: ${address}: ${result.reason}`);
      assert.equal(result.postcode, code, address);
      assert.equal(result.selected.city, city, address);
      assert.equal(result.selected.province, province, address);
      provinceCases++;
    }
  }
  assert.equal(provinceCases, 68);
  for (const [address, expected] of [['Bandung','40111'],['Medan','20111'],['Surabaya','60111'],['Pekanbaru','28111'],['Maros','90511'],['Batam','29411'],['Jambi','36111'],['Tebo Jambi','37511']]) {
    const result = api.match(address);
    assert.equal(result.status, 'matched', address);
    assert.equal(result.postcode, expected, address);
    assert.equal(result.regionScope, 'CITY_POSTCODE', address);
    assert.equal(result.selected.village, '', 'Never fabricate a village for a city-only address.');
    assert.equal(result.selected.district, '', address);
  }
  assert.equal(api.match('Jl. Sudirman Batam').postcode, '29411');
  assert.equal(api.match('Jl. Sudirman Batam').regionScope, 'CITY_POSTCODE');
  assert.equal(api.match('Batam 29411').postcode, '29411');
  assert.equal(api.match('Batam 29411').selected.village, 'TELUK TERING', 'Official Pos Indonesia code 29411 uniquely identifies Teluk Tering, Batam Kota.');
  assert.equal(api.match('Belian Batam Kota 29411').postcode, '29414', 'A generic printed city code yields to a known village.');
  assert.equal(api.match('Belian Batam Kota').postcode, '29414', 'A known village keeps its actual code.');
  assert.equal(api.match('Kec. Tanah Abang Jakarta Pusat').status, 'matched', 'District evidence routes automatically.');
  assert.equal(api.match('Kec. Tanah Abang Jakarta Pusat').regionScope, 'DISTRICT_POSTCODE');
  assert.equal(api.match('Kel. Karet Tengsin Kec. Tanah Abang Jakarta Pusat').postcode, '10220');
  assert.equal(api.match('Jakarta Pusat').status, 'matched', 'Jakarta routes automatically using a postcode in its own city.');
  assert.equal(api.match('Jakarta Pusat').selected.village, '');
  assert.equal(api.match('Jakarta Pusat').postcode.endsWith('111'), false);
  for (const province of data.dictionaries.provinces) {
    const result = api.match(`Provinsi ${province}`);
    assert.equal(result.status, 'matched', province);
    assert.equal(result.selected.province, province, 'Province-only routing stays inside the known province.');
    assert.equal(result.selected.village, '', province);
  }
  let cityCases = 0;
  for (const city of data.dictionaries.cities) {
    if (/JAKARTA/.test(city) || city === 'KEPULAUAN SERIBU' || city === 'BANJAR') continue;
    const result = api.match(city);
    assert.equal(result.status, 'matched', 'Automatic city routing: ' + city);
    assert.equal(result.selected.city, city, 'Never route a city into another city: ' + city);
    cityCases++;
  }
  assert.ok(cityCases > 460);
  let attempts = 0;
  const retry = service(async () => { attempts++; return attempts === 1 ? { ok: false } : { ok: true, json: async () => data }; });
  await assert.rejects(retry.load(), /belum dapat dimuat/);
  assert.equal(retry.isLoaded(), false);
  await retry.load();
  assert.equal(retry.isLoaded(), true, 'A failed download can be retried.');
  const malformed = service(async () => ({ ok: true, json: async () => ({ formatVersion: 1, rows: [], recordCount: 1 }) }));
  await assert.rejects(malformed.load(), /Format database/);
  console.log('National postcode data, aliases, ambiguity, conflicts and load recovery verified.');
})().catch(error => { console.error(error); process.exitCode = 1; });
