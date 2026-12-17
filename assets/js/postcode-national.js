(function (root) {
  'use strict';
  const DATA_URL = '/assets/data/postcodes-indonesia.json?v=20261217-batam-pos-1';
  const MAX_CANDIDATES = 100;
  const MATCHER_VERSION = '20261217-batam-pos-1';
  // Official PT Pos Indonesia / MileApp postal codes for Kota Batam (all 64 kelurahan).
  // Verified against live MileApp (expos.mile.app) and Mapping Padanan Kode Pos Zona.xlsx.
  const BATAM_OFFICIAL_POSTCODES = Object.freeze({
    'BATAM KOTA|TELUK TERING': '29411',
    'BATAM KOTA|SUNGAI PANAS': '29412',
    'BATAM KOTA|BALOI PERMAI': '29413',
    'BATAM KOTA|TAMAN BALOI': '29413',
    'BATAM KOTA|BELIAN': '29414',
    'BATAM KOTA|SUKAJADI': '29415',
    'NONGSA|BATU BESAR': '29416',
    'NONGSA|KABIL': '29417',
    'NONGSA|NGENANG': '29418',
    'NONGSA|SAMBAU': '29419',
    'BATU AMPAR|TANJUNG SENGKUANG': '29421',
    'BATU AMPAR|BATU MERAH': '29422',
    'BATU AMPAR|SUNGAI JODOH': '29423',
    'BATU AMPAR|KAMPUNG SERAYA': '29424',
    'BENGKONG|SADAI': '29426',
    'BENGKONG|BENGKONG INDAH': '29427',
    'BENGKONG|BENGKONG LAUT': '29428',
    'BENGKONG|TANJUNG BUNTUNG': '29429',
    'LUBUK BAJA|BATU SELICIN': '29431',
    'LUBUK BAJA|KAMPUNG PELITA': '29433',
    'LUBUK BAJA|LUBUK BAJA KOTA': '29434',
    'LUBUK BAJA|TANJUNG UMA': '29435',
    'LUBUK BAJA|BALOI INDAH': '29436',
    'BATU AJI|BULIANG': '29441',
    'BATU AJI|KIBING': '29442',
    'BATU AJI|BUKIT TEMPAYAN': '29443',
    'BATU AJI|TANJUNG UNCANG': '29444',
    'SEKUPANG|TANJUNG RIAU': '29445',
    'SEKUPANG|TIBAN LAMA': '29445',
    'SEKUPANG|TIBAN INDAH': '29446',
    'SEKUPANG|PATAM LESTARI': '29447',
    'SEKUPANG|SUNGAI HARAPAN': '29448',
    'SEKUPANG|TANJUNG PINGGIR': '29448',
    'SEKUPANG|TIBAN BARU': '29449',
    'SAGULUNG|SAGULUNG KOTA': '29451',
    'SAGULUNG|TEMBESI': '29452',
    'SAGULUNG|SUNGAI BINTI': '29453',
    'SAGULUNG|SUNGAI LEKOP': '29454',
    'SAGULUNG|SUNGAI LANGKAI': '29455',
    'SAGULUNG|SUNGAI PELENGGUT / PELUNGGUT': '29456',
    'SEI / SUNGAI BEDUK|DURIANGKA': '29461',
    'SEI / SUNGAI BEDUK|MANGSANG (MANGSA)': '29462',
    'SEI / SUNGAI BEDUK|MUKA KUNING': '29463',
    'SEI / SUNGAI BEDUK|TANJUNG PIAYU': '29464',
    'BULANG|BULANG LINTANG': '29471',
    'BULANG|PULAU BULUH': '29472',
    'BULANG|PANTAI GELAM': '29473',
    'BULANG|BATU LEGONG': '29474',
    'BULANG|TEMOYONG': '29475',
    'BULANG|PULAU SETOKOK': '29476',
    'GALANG|SEMBULANG (PULAU REMPANG)': '29481',
    'GALANG|REMPANG CATE': '29482',
    'GALANG|SUBANG MAS': '29483',
    'GALANG|GALANG BARU (PULAU)': '29484',
    'GALANG|SIJANTUNG': '29485',
    'GALANG|KARAS (PULAU KARAS)': '29486',
    'GALANG|PULAU ABANG': '29487',
    'GALANG|AIR RAJA': '29488',
    'BELAKANG PADANG|TANJUNG SARI': '29491',
    'BELAKANG PADANG|PEMPING': '29492',
    'BELAKANG PADANG|KASU': '29493',
    'BELAKANG PADANG|PECONG': '29494',
    'BELAKANG PADANG|SEKANAK RAYA': '29495',
    'BELAKANG PADANG|PULAU TERONG': '29496'
  });
  const BATAM_DISTRICT_DEFAULTS = Object.freeze({
    'BATAM KOTA': '29411',
    'NONGSA': '29416',
    'BATU AMPAR': '29421',
    'BENGKONG': '29426',
    'LUBUK BAJA': '29431',
    'BATU AJI': '29441',
    'SEKUPANG': '29445',
    'SAGULUNG': '29451',
    'SEI / SUNGAI BEDUK': '29461',
    'BULANG': '29471',
    'GALANG': '29481',
    'BELAKANG PADANG': '29491'
  });
  // The national snapshot predates the Tampan split. Tuah Madani is 14.71.13.1004.
  // https://pos.hanifmu.com/kecamatan/14.71.13
  const REGION_ADDITIONS = [['28298', 'TUAH MADANI', 'TUAH MADANI', 'PEKANBARU', 'RIAU']];
  const VILLAGE_ALIASES = {
    'NATUNA|BUNGURAN BARAT|SEDANAU': ['SEDAMAU'],
    'KARIMUN|TEBING|PAMAK': ['PAMALAK'],
    'BATAM|SEI / SUNGAI BEDUK|DURIANGKA': ['DURIANGKANG', 'DURI ANGKANG'],
    'BATAM|SEI / SUNGAI BEDUK|MANGSANG (MANGSA)': ['MANGSANG'],
    'BATAM|SEI / SUNGAI BEDUK|MUKA KUNING': ['MUKAKUNING'],
    'BATAM|BELAKANG PADANG|PULAU TERONG': ['PULAU TERUNG'],
    'BATAM|GALANG|SEMBULANG (PULAU REMPANG)': ['SEMBULANG'],
    'BATAM|GALANG|GALANG BARU (PULAU)': ['GALANG BARU'],
    'BATAM|GALANG|KARAS (PULAU KARAS)': ['KARAS']
  };
  // Match the recipient and its street/locality together. A school name alone
  // does not establish the destination of a different label or campus.
  const VERIFIED_RECIPIENTS = [
    // https://www.mtsn1bks.sch.id/p/tentang-kami.html
    [/^MTSN 1 BENGKALIS$/, /\b(?:SUBRANTAS|SOEBRANTAS) WONOSARI\b/, 'WONOSARI', 'BENGKALIS', 'BENGKALIS'],
    // https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/69995182
    [/^MAN 3 PEKANBARU$/, /\b(?:SUBRANTAS|SOEBRANTAS) TUAH ?MADANI\b/, 'TUAH MADANI', 'TUAH MADANI', 'PEKANBARU'],
    // https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/10498803
    [/^MAN 1 (?:KOTA )?DUMAI$/, /\b(?:JL|JLN|JALAN) BUKIT DATUK?\b/, 'BUKIT DATUK', 'DUMAI SELATAN', 'DUMAI'],
    // https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/10498755
    [/^MAN 1 KAMPAR$/, /\bRAHMAN SAMAD KUOK\b/, 'KUOK', 'KUOK', 'KAMPAR']
  ];
  // Gazetteer entries require a complete place name and a verified parent
  // chain. The postcode always comes from the existing national database.
  // https://mediacenter.batam.go.id/2023/04/12/jefridin-ajak-masyarakat-terus-dukung-pembangunan-batam/
  // https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/11003106
  const VERIFIED_PLACES = [{
    names: ['TIBAN RIAU BERTUAH', 'TIBAN RIAUBERTUAH'], village: 'PATAM LESTARI', district: 'SEKUPANG',
    city: 'BATAM', province: 'KEPULAUAN RIAU'
  }, {
    // Kemendikdasmen NPSN 11000359: JL. RAYA SEKANAK, Sekanak Raya.
    names: ['JL RAYA SEKANAK', 'JLN RAYA SEKANAK', 'JALAN RAYA SEKANAK'], village: 'SEKANAK RAYA',
    district: 'BELAKANG PADANG', city: 'BATAM', province: 'KEPULAUAN RIAU'
  }, {
    // Dishub Batam Renja 2026: Geranting, Kelurahan Pulau Terong.
    names: ['GERANTING'], village: 'PULAU TERONG', district: 'BELAKANG PADANG',
    city: 'BATAM', province: 'KEPULAUAN RIAU'
  }, {
    // Kemendikdasmen NPSN 11000373: JALAN KASU BARAT, Kasu.
    names: ['JL KASU BARAT', 'JLN KASU BARAT', 'JALAN KASU BARAT'], village: 'KASU',
    district: 'BELAKANG PADANG', city: 'BATAM', province: 'KEPULAUAN RIAU'
  }, {
    // Ditjenpas / rutanbatam.id: Jl. Raya Trans Barelang Km. 2, Tembesi, Sagulung.
    names: [
      'RUTAN BATAM', 'RUTAN KELAS II A BATAM', 'RUTAN KELAS IIA BATAM',
      'RUMAH TAHANAN NEGARA BATAM', 'RUMAH TAHANAN NEGARA KELAS II A BATAM', 'RUMAH TAHANAN NEGARA KELAS IIA BATAM',
      'LAPAS BATAM', 'LAPAS KELAS II A BATAM', 'LAPAS KELAS IIA BATAM',
      'LEMBAGA PEMASYARAKATAN BATAM', 'LEMBAGA PEMASYARAKATAN KELAS II A BATAM', 'LEMBAGA PEMASYARAKATAN KELAS IIA BATAM'
    ],
    village: 'TEMBESI', district: 'SAGULUNG', city: 'BATAM', province: 'KEPULAUAN RIAU'
  }];
  let records = [];
  let tokenIndex = new Map();
  let postcodeIndex = new Map();
  let compoundLowerNames = [new Set(), new Set()];
  let loaded = false;
  let loading = null;

  function normalize(value) {
    return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function cleanDistrictName(sourceDistrict) {
    const cleaned = String(sourceDistrict || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    return cleaned || String(sourceDistrict || '').trim();
  }

  function editDistance(a, b, maxDist = 2) {
    if (a === b) return 0;
    const lenA = a.length, lenB = b.length;
    if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
    let prev = new Array(lenB + 1);
    let curr = new Array(lenB + 1);
    for (let j = 0; j <= lenB; j++) prev[j] = j;
    for (let i = 1; i <= lenA; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      const chA = a.charCodeAt(i - 1);
      for (let j = 1; j <= lenB; j++) {
        const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
        const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        curr[j] = val;
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxDist) return maxDist + 1;
      const tmp = prev; prev = curr; curr = tmp;
    }
    return prev[lenB];
  }

  const FUZZY_STOPWORDS = new Set([
    'JL', 'JLN', 'JALAN', 'NO', 'NOMOR', 'KM', 'RT', 'RW', 'BLOK', 'BLK', 'GG', 'GANG',
    'KEL', 'KELURAHAN', 'DESA', 'DS', 'KEC', 'KECAMATAN', 'KAB', 'KABUPATEN', 'KOTA',
    'PROV', 'PROVINSI', 'INDONESIA', 'KEPALA', 'SEKOLAH', 'GEDUNG', 'PERUM', 'PERUMAHAN', 'KOMP', 'KOMPLEK'
  ]);

  function fuzzyMatchVillageCandidates(queryText, candidates) {
    if (!candidates.length || candidates.length > 250) return [];
    const tokens = normalize(queryText).split(' ')
      .filter(token => token.length >= 2 && !/^\d+$/.test(token) && !FUZZY_STOPWORDS.has(token));
    if (!tokens.length) return [];
    const seen = new Set();
    const scored = [];
    for (const candidate of candidates) {
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      const names = [...new Set(aliases(candidate.village))];
      let best = null;
      for (const alias of names) {
        if (alias.length < 4 || /^\d+$/.test(alias)) continue;
        const wordCount = alias.split(' ').length;
        const ngrams = [];
        for (let i = 0; i + wordCount <= tokens.length; i++) {
          ngrams.push(tokens.slice(i, i + wordCount).join(' '));
        }
        if (wordCount >= 2) {
          const joinedAlias = alias.replace(/ /g, '');
          tokens.forEach(token => { if (token.length >= 5) ngrams.push(token); });
          for (const ngram of ngrams) {
            if (!ngram.includes(' ') && ngram[0] === joinedAlias[0]) {
              const maxDist = joinedAlias.length >= 8 ? 2 : 1;
              const d = editDistance(ngram, joinedAlias, maxDist);
              const sim = 1 - d / Math.max(ngram.length, joinedAlias.length);
              if (d <= maxDist && sim >= 0.72) {
                if (!best || d < best.d || (d === best.d && sim > best.sim)) best = { d, sim, len: joinedAlias.length };
              }
            }
          }
        }
        for (const ngram of ngrams) {
          if (wordCount >= 2 && !ngram.includes(' ')) continue;
          if (ngram[0] !== alias[0]) continue;
          const prefix4 = alias.length >= 5 && ngram.length >= 5 && ngram.slice(0, 4) === alias.slice(0, 4);
          const maxDist = alias.length >= 8 || prefix4 ? 2 : alias.length >= 5 ? 1 : 0;
          if (!maxDist) continue;
          const d = editDistance(ngram, alias, maxDist);
          const sim = 1 - d / Math.max(ngram.length, alias.length);
          const minSim = prefix4 ? 0.68 : 0.72;
          if (d <= maxDist && sim >= minSim) {
            if (!best || d < best.d || (d === best.d && sim > best.sim)) best = { d, sim, len: alias.length };
          }
        }
      }
      if (best) scored.push({ candidate, ...best });
    }
    if (!scored.length) return [];
    scored.sort((a, b) => a.d - b.d || b.sim - a.sim || b.len - a.len);
    const top = scored[0];
    const tied = scored.filter(item => item.d === top.d && Math.abs(item.sim - top.sim) < 0.03);
    const uniqueVillages = new Set(tied.map(item => `${item.candidate.village}|${item.candidate.district}|${item.candidate.city}`));
    return uniqueVillages.size === 1 ? [top.candidate] : [];
  }

  function aliases(value) {
    const parts = String(value || '').split(/[\/;]/).map(normalize).filter(Boolean);
    // Source data abbreviates shared words around a slash, e.g.
    // "LIMA PULUH KOTO / KOTA" and "GEDUNG / GEDONG GUMANTI".
    // Expanding the shared words prevents KOTA/GEDUNG becoming false regions.
    if (parts.length >= 2) {
      const words = parts.map(part => part.split(' '));
      if (words[0].length > 1 && words.slice(1).every(part => part.length === 1)) {
        parts.slice(1).forEach((part, index) => { parts[index + 1] = [...words[0].slice(0, -1), part].join(' '); });
      } else if (parts.length === 2 && words[0].length === 1 && words[1].length > 1) parts[0] = [parts[0], ...words[1].slice(1)].join(' ');
    }
    // A slash-separated ordinal (e.g. LAMBANG SARI I / II / III) cannot
    // independently identify a village from THP II, BLOK III, or NO 100.
    return [...new Set(parts)].filter(name => !/^(?:\d+|[IVX]{1,8})$/.test(name))
      .sort((a, b) => b.length - a.length);
  }

  function install(data) {
    if (data?.formatVersion !== 1 || !Array.isArray(data.rows) || data.rows.length !== data.recordCount) {
      throw new Error('Format database kode pos nasional tidak sesuai.');
    }
    const { districts, cities, provinces } = data.dictionaries || {};
    if (![districts, cities, provinces].every(Array.isArray)) throw new Error('Database wilayah tidak lengkap.');
    const nextRecords = [];
    const nextTokens = new Map();
    const nextPostcodes = new Map();
    const nextCompoundLowerNames = [new Set(), new Set()];
    const cityWords = [...new Set(cities.flatMap(aliases))].filter(name => /^[A-Z]{4,}$/.test(name));
    const cityWordsByInitial = new Map();
    cityWords.forEach(name => {
      if (!cityWordsByInitial.has(name[0])) cityWordsByInitial.set(name[0], []);
      cityWordsByInitial.get(name[0]).push(name);
    });
    function lowerAliases(value) {
      return [...new Set(aliases(value).flatMap(name => {
        // The data can join a name that labels separate: BATULICIN / BATU
        // LICIN, BATUBULAN KANGIN / BATU BULAN KANGIN. Derive variants from
        // whole source words; never interpret their city prefix separately.
        const spaced = name.split(' ').map(word => {
          const prefix = (cityWordsByInitial.get(word[0]) || [])
            .filter(city => word.startsWith(city) && word.length - city.length >= 3)
            .sort((a, b) => b.length - a.length)[0];
          return prefix ? `${prefix} ${word.slice(prefix.length)}` : word;
        }).join(' ');
        const forms = [name, name.replace(/ /g, ''), spaced];
        if (/\bSUNGAI\b/.test(name)) {
          const sei = name.replace(/\bSUNGAI\b/g, 'SEI');
          forms.push(sei, sei.replace(/ /g, ''));
        }
        if (/\bSEI\b/.test(name)) {
          const sungai = name.replace(/\bSEI\b/g, 'SUNGAI');
          forms.push(sungai, sungai.replace(/ /g, ''));
        }
        if (/^TANJUNG\s+/.test(name)) {
          const rest = name.slice('TANJUNG '.length);
          forms.push(`TJ ${rest}`, `TG ${rest}`, `TJG ${rest}`);
        }
        return forms;
      }))];
    }
    const unique = new Set();
    function addRecord([sourcePostcode, village, sourceDistrict, city, province], sourceIndex) {
      const district = cleanDistrictName(sourceDistrict);
      const postcode = (city === 'BATAM' && BATAM_OFFICIAL_POSTCODES[`${district}|${village}`]) || sourcePostcode;
      if (!/^\d{5}$/.test(postcode) || ![village, district, city, province].every(v => typeof v === 'string' && v.trim())) {
        throw new Error('Ada baris database kode pos yang tidak valid.');
      }
      const key = JSON.stringify([postcode, village, district, city, province]);
      if (unique.has(key)) return;
      unique.add(key);
      const candidate = {
        id: `postal-${sourceIndex}`, postcode, village, district, city, province,
        label: `${district} — ${village} — ${city}, ${province} (${postcode})`
      };
      const cleanedVillage = cleanDistrictName(village);
      const villageAliasList = [...lowerAliases(village)];
      if (cleanedVillage !== village) {
        villageAliasList.push(...lowerAliases(cleanedVillage));
      }
      const fields = [[...new Set(villageAliasList)], lowerAliases(district), aliases(city), aliases(province)];
      if (district !== sourceDistrict) {
        for (const hit of String(sourceDistrict || '').matchAll(/\(([^)]+)\)/g)) {
          const parenAlias = normalize(hit[1]);
          if (parenAlias.length >= 4 && !/^(?:\d+|[IVX]{1,8})$/.test(parenAlias)) fields[1].push(parenAlias);
        }
      }
      fields[0].push(...(VILLAGE_ALIASES[`${city}|${district}|${village}`] || []));
      VERIFIED_PLACES.filter(place => [village, district, city, province].every((name, field) =>
        name === [place.village, place.district, place.city, place.province][field]))
        .forEach(place => fields[0].push(...place.names.flatMap(lowerAliases)));
      fields[0] = [...new Set(fields[0])].sort((a, b) => b.length - a.length);
      // Keep joined/separated spellings tied to the same source record.
      fields.slice(0, 2).forEach((names, field) => {
        names.filter(name => name.includes(' ')).forEach(name => {
          nextCompoundLowerNames[field].add(name);
          nextCompoundLowerNames[field].add(name.replace(/ /g, ''));
        });
      });
      if (province === 'DAERAH KHUSUS IBUKOTA JAKARTA') fields[3].push('JAKARTA');
      const index = nextRecords.length;
      nextRecords.push({ candidate, fields });
      for (const token of new Set(fields.flat().flatMap(field => field.split(' ')))) {
        if (token.length < 2) continue;
        if (!nextTokens.has(token)) nextTokens.set(token, []);
        nextTokens.get(token).push(index);
      }
      if (!nextPostcodes.has(postcode)) nextPostcodes.set(postcode, []);
      nextPostcodes.get(postcode).push(index);
    }
    data.rows.forEach(([postcode, village, district, city, province], index) => {
      addRecord([postcode, village, districts[district], cities[city], provinces[province]], index);
    });
    REGION_ADDITIONS.forEach((row, index) => addRecord(row, data.rows.length + index));
    records = nextRecords;
    tokenIndex = nextTokens;
    postcodeIndex = nextPostcodes;
    compoundLowerNames = nextCompoundLowerNames;
    loaded = true;
    return api;
  }

  function load() {
    if (loaded) return Promise.resolve(api);
    if (!loading) {
      loading = root.fetch(DATA_URL, { credentials: 'same-origin' }).then(async response => {
        if (!response.ok) throw new Error('Database kode pos nasional belum dapat dimuat. Coba lagi setelah koneksi pulih.');
        return install(await response.json());
      }).catch(error => { loading = null; throw error; });
    }
    return loading;
  }

  function outcome(status, matches = [], reason = '') {
    const selected = status === 'matched' ? matches[0] : null;
    return { status, postcode: selected?.postcode || '', selected,
      candidates: matches.slice(0, MAX_CANDIDATES), candidateCount: matches.length, reason };
  }

  function cityDefault(matches) {
    const cities = new Set(matches.map(item => JSON.stringify([item.city, item.province])));
    if (cities.size !== 1) return null;
    const { city, province } = matches[0];
    if (province === 'DAERAH KHUSUS IBUKOTA JAKARTA') return null;
    const all = records.filter(item => item.candidate.city === city && item.candidate.province === province).map(item => item.candidate);
    const codes = [...new Set(all.map(item => item.postcode))].sort();
    // City defaults are coarse routing codes, not inferred villages. Prefer
    // the supplied xx111/xxx11 code; otherwise retain the city's dominant
    // three-digit routing prefix. Batam's application default is 29411.
    const prefixes = new Map();
    all.forEach(item => prefixes.set(item.postcode.slice(0, 3), (prefixes.get(item.postcode.slice(0, 3)) || 0) + 1));
    const mainPrefix = [...prefixes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
    const postcode = city === 'BATAM' ? '29411' :
      codes.find(code => code.endsWith('111')) || codes.find(code => code.startsWith(mainPrefix) && code.endsWith('11')) ||
      codes.find(code => code.endsWith('11')) || (mainPrefix ? `${mainPrefix}11` : '');
    if (!postcode) return null;
    return { id: `city-${matches[0].id}`, postcode, village: '', district: '', city, province,
      label: `${city}, ${province} (${postcode}) — kode pos kota` };
  }

  function defaultBatam() {
    const selected = { id: 'default-batam-29411', postcode: '29411', village: '', district: '',
      city: 'BATAM', province: 'KEPULAUAN RIAU', label: 'BATAM, KEPULAUAN RIAU (29411) — default tujuan' };
    return { ...outcome('matched', [selected]), regionScope: 'CITY_POSTCODE', automatic: true, defaulted: true };
  }

  function automaticRouting(matches, context = {}) {
    if (!matches.length) return defaultBatam();
    // Resolve only inside the boundary established by the address tail. An
    // incomplete address must never introduce a village from a tied record.
    const cityCounts = new Map();
    matches.forEach(item => {
      const key = JSON.stringify([item.city, item.province]);
      cityCounts.set(key, (cityCounts.get(key) || 0) + 1);
    });
    const cityKey = [...cityCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    const cityMatches = matches.filter(item => JSON.stringify([item.city, item.province]) === cityKey);
    if (!context.lowerKnown && !context.postalHint) {
      const selected = cityDefault(cityMatches);
      if (selected) return { ...outcome('matched', [selected]), regionScope: 'CITY_POSTCODE', automatic: true, routingDefault: true };
    }
    // Jakarta uses an actual postcode from the remaining candidates, never
    // the generic city suffix. A known district keeps its own postal range.
    const counts = new Map();
    cityMatches.forEach(item => counts.set(item.postcode, (counts.get(item.postcode) || 0) + 1));
    const sameDistrict = new Set(cityMatches.map(item => item.district)).size === 1;
    const { city, province } = cityMatches[0];
    const district = sameDistrict ? cityMatches[0].district : '';
    const batamDistrictCode = (city === 'BATAM' && district) ? BATAM_DISTRICT_DEFAULTS[district] : '';
    const postcode = batamDistrictCode || [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    const selected = { id: `routing-${cityMatches[0].id}`, postcode, village: '', district, city, province,
      label: `${district ? `${district} — ` : ''}${city}, ${province} (${postcode}) — kode pos otomatis` };
    return { ...outcome('matched', [selected]), regionScope: district ? 'DISTRICT_POSTCODE' : 'CITY_POSTCODE', automatic: true, routingDefault: true };
  }

  function resolveCandidates(matches, context = {}) {
    if (matches.length === 1) return outcome('matched', matches);
    // A district-level address can be complete for postal routing even when
    // its village is absent from the supplied data. Never invent a village.
    const areas = new Set(matches.map(item => JSON.stringify([item.postcode, item.district, item.city, item.province])));
    if (matches.length && areas.size === 1) {
      const { postcode, district, city, province } = matches[0];
      const selected = { id: `district-${matches[0].id}`, postcode, village: '', district, city, province,
        label: `${district} — ${city}, ${province} (${postcode})` };
      return { ...outcome('matched', matches), selected, postcode, postcodeConsensus: true, regionScope: 'DISTRICT_POSTCODE' };
    }
    if (context.cityKnown && !context.lowerKnown && !context.postalHint) {
      const selected = cityDefault(matches);
      if (selected) return { ...outcome('matched', [selected]), regionScope: 'CITY_POSTCODE', automatic: true };
    }
    // Same postcode across several villages can route without inventing a village.
    const postcodes = new Set(matches.map(item => item.postcode));
    const districts = new Set(matches.map(item => JSON.stringify([item.district, item.city, item.province])));
    if (matches.length && context.cityKnown && context.lowerKnown && districts.size === 1) {
      const counts = new Map();
      matches.forEach(item => counts.set(item.postcode, (counts.get(item.postcode) || 0) + 1));
      const { district, city, province } = matches[0];
      const batamDistrictCode = (city === 'BATAM' && postcodes.size > 1) ? BATAM_DISTRICT_DEFAULTS[district] : '';
      const postcode = batamDistrictCode || [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      const selected = { id: `district-${matches[0].id}`, postcode, village: '', district, city, province,
        label: `${district} — ${city}, ${province} (${postcode})` };
      return { ...outcome('matched', [selected]), regionScope: 'DISTRICT_POSTCODE', automatic: true,
        postcodeConsensus: postcodes.size === 1, routingDefault: postcodes.size > 1 };
    }
    return automaticRouting(matches, context);
  }

  function match(address, postcode = '', { requireVillage = false, recipientName = '' } = {}) {
    if (!loaded) return outcome('unavailable', [], 'Database kode pos nasional belum dimuat.');
    // Expand common administrative abbreviations without changing the label text.
    const expand = value => normalize(value).replace(/\bINHIL\b/g, 'INDRAGIRI HILIR')
      .replace(/\bINHU\b/g, 'INDRAGIRI HULU').replace(/\bROHIL\b/g, 'ROKAN HILIR')
      .replace(/\bROHUL\b/g, 'ROKAN HULU').replace(/\bKUANSING\b/g, 'KUANTAN SINGINGI')
      .replace(/\bKEPRI\b/g, 'KEPULAUAN RIAU')
      .replace(/\bJAKPUS\b/g, 'JAKARTA PUSAT').replace(/\bJAKSEL\b/g, 'JAKARTA SELATAN')
      .replace(/\bJAKBAR\b/g, 'JAKARTA BARAT').replace(/\bJAKTIM\b/g, 'JAKARTA TIMUR')
      .replace(/\bJAKUT\b/g, 'JAKARTA UTARA').replace(/\bTJG\b/g, 'TANJUNG').replace(/\bKP\b/g, 'KAMPUNG');
    const text = expand(address);
    const padded = ` ${text} `;
    const explicit = String(postcode || '').trim();
    const printed = String(address || '').match(/\b\d{5}\b/g) || [];
    const knownPrinted = [...new Set(printed.filter(code => postcodeIndex.has(code)))];
    const hint = explicit || (knownPrinted.length === 1 ? knownPrinted[0] : (printed.length === 1 ? printed[0] : ''));
    const pool = new Set();
    for (const token of new Set(text.split(' '))) {
      for (const index of tokenIndex.get(token) || []) pool.add(index);
    }
    const evidence = [];
    for (const index of pool) {
      const record = records[index];
      const matchedAliasSets = record.fields.map(field => field.filter(alias => padded.includes(` ${alias} `)));
      if (!matchedAliasSets.some(list => list.length > 0)) continue;
      evidence.push({ index, matchedAliasSets });
    }
    // Consider whole phrases across administrative levels. A city named
    // BATU inside the district BATU AJI is not a separate city mention.
    const namesByField = [0, 1, 2, 3].map(field => [...new Set(evidence.flatMap(item => item.matchedAliasSets[field]))]);
    const markers = [/\b(?:KEL|KELURAHAN|DESA|DS)\s*$/, /\b(?:KEC|KECAMATAN)\s*$/,
      /\b(?:KOTA|KOTAMADYA|KODYA|KAB|KABUPATEN)\s*$/, /\b(?:PROV|PROVINSI)\s*$/];
    // Keep the name of a complex/building separate from the administrative
    // suffix. RIAU in PERUM ... RIAU BERTUAH and BANDUNG in GEDUNG BANDUNG
    // INDAH are names, not destination boundaries. Lower-area phrases remain
    // usable: PERUM BATU AJI can still identify its district.
    const componentEnds = [];
    let componentCursor = 0;
    String(address || '').split(/[,;\r\n]+/).map(expand).filter(Boolean).forEach(part => {
      const start = padded.indexOf(` ${part} `, componentCursor);
      if (start < 0) return;
      componentEnds.push(start + part.length + 1);
      componentCursor = start + part.length + 1;
    });
    const spansByField = namesByField.map((names, field) => names.flatMap(name => {
      const spans = [];
      let start = padded.indexOf(` ${name} `);
      while (start >= 0) {
        spans.push({ start, end: start + name.length, field, name });
        start = padded.indexOf(` ${name} `, start + 1);
      }
      return spans;
    }));
    // Prevent "<DISTRICT> KOTA <CITY>" (e.g. "KEC. LUBUK BAJA KOTA BATAM" or
    // "KEC. SAGULUNG KOTA BATAM") from fabricating a village named "... KOTA"
    // out of the district name plus the city's "KOTA" prefix.
    function isCityPrefixCollision(name, position, field) {
      if (field !== 0 || !/\b(?:KOTA|KAB|KABUPATEN)$/.test(name)) return false;
      if (markers[0].test(padded.slice(0, position))) return false;
      const nextPos = position + name.length + 1;
      const suffixStart = position + name.length - 4;
      const componentEnd = componentEnds.find(end => end > suffixStart) ?? padded.length;
      return spansByField[2].some(span => span.start === nextPos && componentEnd >= span.end);
    }
    spansByField[0] = spansByField[0].filter(span => !isCityPrefixCollision(span.name, span.start, 0));
    const allSpans = spansByField.flat();
    const propertySpans = [...padded.matchAll(/\b(?:PERUM(?:AHAN)?|KOMP(?:LEK|LEKS)?|KOMPLEKS|CLUSTER|RESIDENCE|RUKO|GEDUNG|BUILDING|MENARA|TOWER|APARTEMEN)\s+/g)].map(hit => {
      const start = hit.index + hit[0].length;
      const rest = padded.slice(start);
      const boundary = rest.search(/\b(?:BLOK|BLK|BLOCK|NO|NOMOR|RT|RW|KAV|LANTAI|LT|TAHAP|THP|KEL|KELURAHAN|DESA|DS|KEC|KECAMATAN|KOTA|KOTAMADYA|KODYA|KAB|KABUPATEN|PROV|PROVINSI)\b/);
      const componentEnd = componentEnds.find(end => end > start) ?? padded.length;
      return { start: start - 1, end: Math.min(boundary < 0 ? padded.length : start + boundary, componentEnd) };
    });
    function administrativeSuffix(name, position, field) {
      const rest = padded.slice(position + name.length + 1).trim()
        .replace(/\b\d{5}\b/g, '').replace(/\bINDONESIA\b/g, '').trim();
      return !rest || (field === 2 && namesByField[3].includes(rest));
    }
    function areaPositions(name, field) {
      if (!name) return { position: -1, explicitPos: -1 };
      let position = padded.lastIndexOf(` ${name} `);
      let lastValid = -1;
      let lastExplicit = -1;
      while (position >= 0) {
        const before = padded.slice(0, position);
        const street = /\b(?:JL|JLN|JALAN)(?:\s+(?:JEND|JENDERAL|JENDRAL|H|HJ|KH))?\s*$/.test(before);
        const building = field < 2 && /\b(?:GEDUNG|BUILDING|MENARA|TOWER)\s*$/.test(before);
        // YOGYAKARTA inside DAERAH ISTIMEWA YOGYAKARTA is province
        // evidence, not a second mention of the city or a smaller area.
        const parent = spansByField.slice(field + 1).some((spans, offset) => spans.some(span =>
          (span.end - span.start > name.length || field + offset + 1 >= 2) &&
          span.start <= position && span.end >= position + name.length));
        const explicitlyNamed = markers[field].test(before);
        const cityPrefixCollision = isCityPrefixCollision(name, position, field);
        const propertyName = field >= 2 && !explicitlyNamed && propertySpans.some(span =>
          position >= span.start && position + name.length < span.end) && !administrativeSuffix(name, position, field);
        // Do not splice a new village out of two overlapping name fragments:
        // PERUM JAWA TIMUR INDAH must not become the village TIMUR INDAH.
        // A full lower phrase containing the city (BATU AJI) remains valid.
        const propertyOverlap = field < 2 && !explicitlyNamed && allSpans.some(span => span.field >= 2 &&
          span.start < position + name.length && span.end > position &&
          !(span.start >= position && span.end <= position + name.length) &&
          !(span.start <= position && span.end >= position + name.length) &&
          propertySpans.some(property => Math.min(position, span.start) >= property.start &&
            Math.max(position + name.length, span.end) < property.end));
        const insideLongerName = allSpans.some(span => span.end - span.start > name.length &&
          span.start <= position && span.end >= position + name.length &&
          (!explicitlyNamed || markers[span.field].test(padded.slice(0, span.start))));
        // Test each occurrence separately: a later standalone "Kota Batu"
        // remains valid even if "Batu Aji" appeared earlier in the label.
        if (!street && !building && !cityPrefixCollision && !propertyName && !propertyOverlap && !parent && !insideLongerName) {
          if (lastValid < 0) lastValid = position;
          if (explicitlyNamed && lastExplicit < 0) lastExplicit = position;
          if (lastValid >= 0 && lastExplicit >= 0) break;
        }
        if (position === 0) break;
        position = padded.lastIndexOf(` ${name} `, position - 1);
      }
      return { position: lastValid, explicitPos: lastExplicit };
    }
    let geographic = [];
    for (const item of evidence) {
      const { index } = item;
      const positions = [-1, -1, -1, -1];
      const explicitMatchPositions = [-1, -1, -1, -1];
      const matchedAliases = ['', '', '', ''];
      for (let field = 0; field < 4; field++) {
        for (const alias of item.matchedAliasSets[field]) {
          const { position, explicitPos } = areaPositions(alias, field);
          if (position < 0) continue;
          if (explicitPos > explicitMatchPositions[field]) explicitMatchPositions[field] = explicitPos;
          if (position > positions[field] || (position === positions[field] && alias.length > matchedAliases[field].length)) {
            positions[field] = position;
            matchedAliases[field] = alias;
          }
        }
      }
      const hits = matchedAliases.map(Boolean);
      if (!hits.some(Boolean)) continue;
      // A single name repeated in village/district/city is still one piece of evidence.
      const count = new Set(matchedAliases.filter(Boolean)).size;
      const score = hits.reduce((total, hit, i) => total + (hit ? [4, 3, 2, 1][i] : 0), 0);
      geographic.push({ index, count, score, matchedAliases, positions, explicitMatchPositions });
    }
    const explicitPositions = markers.map((marker, field) => geographic.reduce((last, item) => {
      const position = item.explicitMatchPositions[field];
      return position >= 0 ? Math.max(last, position) : last;
    }, -1));
    const lowerCities = [new Map(), new Map()];
    geographic.forEach(item => {
      const { city, province } = records[item.index].candidate;
      item.matchedAliases.slice(0, 2).forEach((name, field) => {
        if (!name || !compoundLowerNames[field].has(name)) return;
        if (!lowerCities[field].has(name)) lowerCities[field].set(name, new Set());
        lowerCities[field].get(name).add(JSON.stringify([city, province]));
      });
    });
    function hasStrongLower(item) {
      const lower = item.matchedAliases.slice(0, 2).filter(Boolean);
      // A complete compound area unique to one city supplies its parent
      // city from the database even when the label omits Batam/etc.
      return item.matchedAliases.slice(0, 2).some((name, field) => lowerCities[field].get(name)?.size === 1) || new Set(lower).size >= 2 || item.explicitMatchPositions.slice(0, 2).some(pos => pos >= 0);
    }
    // Read the address from its tail: the last city/province establishes the
    // outer boundary before village or district names can compete. A province
    // may contain many cities; narrow it to the last city inside that boundary.
    // This also handles "Jl. Surabaya ... Jakarta" without routing to Surabaya.
    const tail = geographic.reduce((last, item) => Math.max(last, item.positions[2], item.positions[3]), -1);
    // Without a city/province, unresolved names use the configured Batam
    // default. Keep a precise match or a valid printed postcode authoritative.
    const withAddressDefault = result => {
      const strong = geographic.filter(hasStrongLower);
      const strongCities = new Set(strong.map(item => JSON.stringify([records[item.index].candidate.city, records[item.index].candidate.province])));
      if (tail >= 0 || postcodeIndex.has(hint)) return result;
      // For an omitted parent city, a complete, unique district is stronger
      // routing evidence than villages in other cities with that same name.
      const uniqueDistricts = geographic.filter(item => lowerCities[1].get(item.matchedAliases[1])?.size === 1);
      const lastDistrict = uniqueDistricts.reduce((last, item) => Math.max(last, item.positions[1]), -1);
      const districtTail = uniqueDistricts.filter(item => item.positions[1] === lastDistrict);
      if (districtTail.length) {
        const retainsDistrict = districtTail.some(item => {
          const candidate = records[item.index].candidate;
          return result.selected?.city === candidate.city && result.selected?.province === candidate.province && result.selected?.district === candidate.district;
        });
        return retainsDistrict ? result : resolveCandidates(districtTail.map(item => records[item.index].candidate), { cityKnown: true, lowerKnown: true });
      }
      if (strongCities.size === 1) {
        const selectedCity = JSON.stringify([result.selected?.city, result.selected?.province]);
        return strongCities.has(selectedCity) ? result : resolveCandidates(strong.map(item => records[item.index].candidate), { cityKnown: true, lowerKnown: true });
      }
      // When the omitted city uses the application's Batam default, retain
      // a complete local area that the source actually recognises. Batu Aji
      // and Batu Ampar keep their district codes instead of a generic 29411.
      const local = geographic.filter(item => records[item.index].candidate.city === 'BATAM' &&
        item.matchedAliases.slice(0, 2).some(Boolean));
      return local.length ? resolveCandidates(local.map(item => records[item.index].candidate), { cityKnown: true, lowerKnown: true }) : defaultBatam();
    };
    if (tail >= 0) {
      geographic = geographic.filter(item => item.positions[2] === tail || item.positions[3] === tail);
      const cityTail = geographic.reduce((last, item) => Math.max(last, item.positions[2]), -1);
      if (cityTail >= 0) geographic = geographic.filter(item => item.positions[2] === cityTail);
      else if (!markers[3].test(padded.slice(0, tail))) {
        // A city such as JAMBI shares its name with the province. If no other
        // city was supplied and the text does not explicitly say Provinsi,
        // route the city rather than asking the operator to choose among the province.
        const sameNameCity = geographic.filter(item => records[item.index].fields[2].some(alias =>
          padded.lastIndexOf(` ${alias} `) === tail && alias === item.matchedAliases[3]));
        if (sameNameCity.length) {
          geographic = sameNameCity;
          geographic.forEach(item => { item.positions[2] = tail; });
        }
      }
    }
    const cityKnown = geographic.some(item => item.positions[2] >= 0);
    const destinationGeography = geographic;
    for (const [field, position] of explicitPositions.entries()) {
      if (position < 0) continue;
      const compatible = geographic.filter(item => item.explicitMatchPositions[field] === position || item.positions[field] === position);
      // An earlier administrative name outside the final city/province is
      // discarded. Still evaluate a compatible printed postcode afterwards.
      if (!compatible.length) continue;
      geographic = compatible;
    }
    if (requireVillage) {
      const byIndex = items => items.map(item => records[item.index].candidate);
      const review = candidates => outcome('needs_review', candidates,
        'Wilayah belum pasti. Pilih wilayah yang sesuai atau lengkapi desa/kelurahan, kecamatan, dan kabupaten/kota pada alamat.');
      const conflictingLocalities = explicitPositions.slice(0, 2).some((position, field) => position >= 0 &&
        destinationGeography.some(item => item.explicitMatchPositions[field] === position || item.positions[field] === position) &&
        !geographic.some(item => item.explicitMatchPositions[field] === position || item.positions[field] === position));
      if (conflictingLocalities) return review([]);
      const named = normalize(recipientName).replace(/^KEPALA /, '');
      const verified = VERIFIED_RECIPIENTS.find(([name, street]) => name.test(named) && street.test(text));
      const explicitlyVillage = item => item.explicitMatchPositions[0] >= 0;
      // An isolated occurrence at the same position as its district/city
      // can name either level. A second occurrence or a marker fixes its role.
      const villages = geographic.filter(item => item.positions[0] >= 0 && (
        explicitlyVillage(item) || !item.positions.slice(1).includes(item.positions[0]) ||
        padded.indexOf(` ${item.matchedAliases[0]} `) < item.positions[0]
      ));
      if (verified) {
        const [, , village, district, city] = verified;
        const trusted = records.filter(({ candidate }) => candidate.village === village && candidate.district === district && candidate.city === city)
          .map(({ candidate }) => candidate);
        const sameDestination = !cityKnown || geographic.some(item => records[item.index].candidate.city === city);
        if (trusted.length === 1 && sameDestination && explicitPositions[0] < 0 && explicitPositions[1] < 0) {
          return { ...outcome('matched', trusted), verifiedRecipient: true };
        }
      }
      const withDistrict = villages.filter(item => item.positions[1] >= 0);
      let strongest = withDistrict.length ? withDistrict : villages;
      // A label can name an earlier hamlet or road before the administrative
      // village. Within the same named district, use the village immediately
      // before that district when the label lists areas from inside out.
      const districtPosition = strongest[0]?.positions[1];
      const first = strongest.length ? records[strongest[0].index].candidate : null;
      if (strongest.length > 1 && strongest.every(item => {
        const region = records[item.index].candidate;
        return item.positions[0] < districtPosition && item.positions[1] === districtPosition &&
          region.district === first.district && region.city === first.city && region.province === first.province;
      })) {
        const lastVillage = strongest.reduce((last, item) => Math.max(last, item.positions[0]), -1);
        strongest = strongest.filter(item => item.positions[0] === lastVillage);
      }
      const postalRows = (postcodeIndex.get(hint) || []).map(index => records[index].candidate);
      const candidates = byIndex(strongest);
      const postalMatches = candidates.filter(item => item.postcode === hint);
      const possible = postalMatches.length ? postalMatches : candidates;
      if (possible.length === 1 && (cityKnown || withDistrict.length || postalMatches.length ||
        strongest.some(explicitlyVillage) || strongest.some(hasStrongLower))) return outcome('matched', possible);
      const districtRows = geographic.filter(item => item.positions[1] >= 0);
      const boundary = byIndex(districtRows.length ? districtRows : geographic);
      const withinBoundary = tail >= 0 || districtRows.length ? new Set(boundary.map(item => item.id)) : null;
      const compatiblePostal = postalRows.filter(item => !withinBoundary || withinBoundary.has(item.id));
      // A postcode can supply the full region when it identifies just one
      // record consistent with the rest of the address.
      if (!possible.length && compatiblePostal.length === 1) return outcome('matched', compatiblePostal);
      // Offer a likely spelling when the address already identifies a city or
      // district. A similar street or building name is insufficient to auto-fill.
      if (!possible.length && (districtRows.length || cityKnown)) {
        const fuzzyPool = districtRows.length ? byIndex(districtRows) : boundary;
        const cutPos = districtRows.length
          ? Math.min(...districtRows.map(item => item.positions[1]).filter(pos => pos >= 0))
          : (tail >= 0 ? tail : padded.length);
        const querySlice = cutPos > 0 ? padded.slice(0, cutPos).trim() : text;
        const fuzzyMatched = fuzzyMatchVillageCandidates(querySlice, fuzzyPool);
        if (fuzzyMatched.length === 1) return review([...fuzzyMatched, ...fuzzyPool.filter(item => item.id !== fuzzyMatched[0].id)]);
      }
      return review(possible.length ? possible : compatiblePostal.length ? compatiblePostal : boundary);
    }
    // Within the boundary, an explicit kelurahan/kecamatan or two independent
    // lower-area names are strong evidence. An isolated word in a building or
    // street name must not defeat a compatible printed postal code.
    const strongLower = geographic.filter(hasStrongLower);
    let ranked = geographic;
    if (tail >= 0) {
      // Continue inward from the administrative tail. The last district and
      // then village inside the known city beat earlier building-name matches.
      for (const field of [1, 0]) {
        const last = ranked.reduce((position, item) => Math.max(position, item.positions[field]), -1);
        if (last >= 0) ranked = ranked.filter(item => item.positions[field] === last);
      }
    }
    const lowerKnown = ranked.some(item => item.positions[0] >= 0 || item.positions[1] >= 0);
    ranked.sort((a, b) => b.count - a.count || b.score - a.score || a.index - b.index);
    const bestCount = ranked[0]?.count || 0;
    // A village and its district/city together outrank isolated name collisions.
    // Single-field matches stay together even when the same word means a village elsewhere.
    let best = bestCount >= 2 ? ranked.filter(item => item.count === bestCount) : ranked;
    if (bestCount >= 2) {
      const bestScore = best[0]?.score;
      best = best.filter(item => item.score === bestScore);
    }
    if (hint) {
      const hinted = new Set(postcodeIndex.get(hint) || []);
      // Intersect postal evidence with the geographic boundary and the known
      // lower area, so a stray number cannot erase a readable district/village.
      const bestStrong = best.filter(hasStrongLower);
      const postalPool = bestStrong.length ? bestStrong : (strongLower.length ? strongLower : (tail >= 0 ? (lowerKnown ? best : geographic) : []));
      const intersection = postalPool.filter(item => hinted.has(item.index));
      if (intersection.length) best = intersection;
      else if (postalPool.length) {
        const cityRouting = cityKnown ? cityDefault(geographic.map(item => records[item.index].candidate)) : null;
        if (cityRouting?.postcode === hint) {
          // A generic city code on an older label must not erase a known
          // village/district. Recompute the finer result instead of asking
          // the operator to choose between the city default and that area.
          if (lowerKnown) return resolveCandidates(best.map(item => records[item.index].candidate), { cityKnown, lowerKnown });
          return { ...outcome('matched', [cityRouting]), regionScope: 'CITY_POSTCODE', automatic: true };
        }
        // Explicit geographic evidence wins over a contradictory postal
        // hint. Do not send the label to a different city for a stray number.
        return withAddressDefault(resolveCandidates(best.map(item => records[item.index].candidate), { cityKnown, lowerKnown }));
      } else {
        const candidates = [...hinted].map(index => records[index].candidate);
        if (!candidates.length) return defaultBatam();
        return resolveCandidates(candidates, { postalHint: true });
      }
    }
    const candidates = best.map(item => records[item.index].candidate);
    if (!candidates.length) return defaultBatam();
    return withAddressDefault(resolveCandidates(candidates, { cityKnown, lowerKnown, postalHint: Boolean(hint) }));
  }

  function stripAdminPrefix(value, pattern) {
    return normalize(value).replace(pattern, '').replace(/\s+/g, ' ').trim();
  }

  function resolveAiRegion(aiRegion, address = '', { recipientName = '' } = {}) {
    if (!loaded || !aiRegion || typeof aiRegion !== 'object') return null;
    const village = stripAdminPrefix(aiRegion.village || aiRegion.kelurahan || aiRegion.desa, /^(?:KELURAHAN|KEL|DESA|DS)\s+/);
    const district = stripAdminPrefix(cleanDistrictName(aiRegion.district || aiRegion.kecamatan), /^(?:KECAMATAN|KEC)\s+/);
    const city = stripAdminPrefix(aiRegion.city || aiRegion.kabupaten || aiRegion.kota, /^(?:KABUPATEN|KAB|KOTA)\s+/);
    const province = stripAdminPrefix(aiRegion.province || aiRegion.provinsi, /^(?:PROVINSI|PROV)\s+/);
    const rawPostcode = String(aiRegion.postcode || aiRegion.kode_pos || '').replace(/\D/g, '');
    const postcode = /^\d{5}$/.test(rawPostcode) ? rawPostcode : '';
    if (!village || !district || !city || !province) return null;
    if (/PERLU[\s._-]*(?:DI[\s._-]*)?CEK/i.test(`${village} ${district} ${city} ${province}`)) return null;

    // Guard against AI drifting to a different city than an explicit label city.
    const baseMatch = address ? match(address, '', { recipientName }) : null;
    const labelCity = baseMatch?.selected?.city && !baseMatch.defaulted ? normalize(baseMatch.selected.city) : '';
    if (labelCity && labelCity.replace(/ /g, '') !== city.replace(/ /g, '') &&
      !labelCity.includes(city) && !city.includes(labelCity)) {
      return null;
    }

    const cityNoSpace = city.replace(/ /g, '');
    const districtNoSpace = district.replace(/ /g, '');
    const villageNoSpace = village.replace(/ /g, '');

    const cityMatches = records.filter(({ candidate, fields }) =>
      fields[2].some(alias => alias === city || alias.replace(/ /g, '') === cityNoSpace) ||
      normalize(candidate.city).replace(/ /g, '') === cityNoSpace
    );
    if (!cityMatches.length) return null;

    const districtMatches = cityMatches.filter(({ candidate, fields }) =>
      fields[1].some(alias => alias === district || alias.replace(/ /g, '') === districtNoSpace) ||
      normalize(candidate.district).replace(/ /g, '') === districtNoSpace
    );
    const exactInDistrict = districtMatches.filter(({ candidate, fields }) =>
      fields[0].some(alias => alias === village || alias.replace(/ /g, '') === villageNoSpace) ||
      normalize(candidate.village).replace(/ /g, '') === villageNoSpace
    );
    if (exactInDistrict.length) {
      const picked = (postcode && exactInDistrict.find(item => item.candidate.postcode === postcode)) || exactInDistrict[0];
      return { ...picked.candidate, aiVerified: true, dbMatched: true };
    }
    const exactInCity = cityMatches.filter(({ candidate, fields }) =>
      fields[0].some(alias => alias === village || alias.replace(/ /g, '') === villageNoSpace) ||
      normalize(candidate.village).replace(/ /g, '') === villageNoSpace
    );
    if (exactInCity.length === 1) {
      return { ...exactInCity[0].candidate, aiVerified: true, dbMatched: true };
    }
    if (districtMatches.length) {
      const fuzzy = fuzzyMatchVillageCandidates(village, districtMatches.map(item => item.candidate));
      if (fuzzy.length === 1) return { ...fuzzy[0], aiVerified: true, dbMatched: true };
    }

    // Allow verified post-snapshot administrative splits (e.g. new kecamatans/kelurahans)
    // within a real Indonesian city from the database when all 5 fields are complete.
    const canonicalCity = cityMatches[0].candidate.city;
    const canonicalProvince = cityMatches[0].candidate.province;
    const batamDistrictFallback = canonicalCity === 'BATAM'
      ? (BATAM_DISTRICT_DEFAULTS[districtMatches[0]?.candidate?.district || ''] || '29411')
      : '';
    const fallbackPostcode = batamDistrictFallback || postcode ||
      districtMatches[0]?.candidate?.postcode ||
      cityDefault(cityMatches.map(item => item.candidate))?.postcode || '';
    if (!/^\d{5}$/.test(fallbackPostcode)) return null;
    return {
      id: `ai-${normalize(canonicalCity).replace(/ /g, '-')}-${districtNoSpace}-${villageNoSpace}`,
      postcode: fallbackPostcode,
      village,
      district,
      city: canonicalCity,
      province: canonicalProvince,
      label: `${district} — ${village} — ${canonicalCity}, ${canonicalProvince} (${fallbackPostcode})`,
      aiVerified: true,
      dbMatched: false
    };
  }

  function getPromptCandidates(address, postcode = '', { recipientName = '', limit = 15 } = {}) {
    if (!loaded) return [];
    const strict = match(address, postcode, { requireVillage: true, recipientName });
    const list = [];
    const seen = new Set();
    const push = candidate => {
      if (!candidate || !candidate.village || !candidate.district || !candidate.city) return;
      const key = `${candidate.village}|${candidate.district}|${candidate.city}|${candidate.postcode}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push(key);
    };
    if (strict.selected) push(strict.selected);
    (strict.candidates || []).forEach(push);
    if (strict.selected && list.length < limit) {
      // Include sibling villages in the same district so AI can disambiguate
      // addresses that mention two villages or a street in a neighboring village.
      records.forEach(({ candidate }) => {
        if (list.length >= limit) return;
        if (candidate.city === strict.selected.city && candidate.district === strict.selected.district) push(candidate);
      });
    }
    return list.slice(0, limit);
  }

  const api = { load, match, resolveAiRegion, getPromptCandidates, isLoaded: () => loaded, normalize, dataUrl: DATA_URL, matcherVersion: MATCHER_VERSION };
  root.MilePostalNational = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
