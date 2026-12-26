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
