'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {fixture}=require('./helpers/cn23-form-fixture.cjs');
async function until(fn){const start=Date.now();while(Date.now()-start<8000){if(fn())return;await new Promise(resolve=>setTimeout(resolve,30));}throw new Error('Fixture timeout');}
test('retail automatically chooses Cash and submits once after durable intent',async()=>{
  const f=fixture();try{f.start();await until(()=>f.messages.some(m=>m.type==='FILLED'));
    assert.equal(f.d.querySelector('[placeholder="Pilih HSCODE"]').value.startsWith('49011000'),true);
    assert.equal(f.d.querySelector('#koli_weight').value,'0.2');assert.equal(f.d.querySelector('[placeholder="Rupiah"]').value,'20000');await until(()=>f.submits===1);assert.equal(f.d.querySelector('.el-dialog .el-select input').value,'Cash');
    const button=[...f.d.querySelectorAll('button')].find(el=>el.textContent==='Selesai');button.click();button.click();
    await until(()=>f.submits===1);assert.equal(f.messages.filter(m=>m.type==='SUBMIT_INTENT').length,1);
  }finally{f.close();}
});
test('long CN23 recipient name/address are truncated automatically for retail and corporate',async()=>{
  for(const corporate of [false,true]) {
    const f=fixture({corporate,legacyChrome:88});
    const row={recipient_name:'BPK/IBU KEPALA SEKOLAH NEGERI '.repeat(5),recipient_address:'JL. PENDIDIKAN RT 01 RW 02 PENGALIHAN KERITANG INHIL RIAU '.repeat(6)};
    const original={...row};
    try {
      f.start(row);await until(()=>f.submits===1);
      assert.equal(f.d.querySelector('#namapenerima').value,row.recipient_name.trim().slice(0,30).trim());
      assert.equal(f.d.querySelector('#alamatPenerima').value,row.recipient_address.trim().slice(0,80).trim());
      assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'29274');
      assert.equal(f.d.querySelector('#phonePenerima').value,'0');
      assert.equal(f.d.querySelector('#namapengirim').value,'PENGIRIM');
      assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
      assert.deepEqual(row,original);
    } finally { f.close(); }
  }
});
test('corporate Belakang Padang district and Kasu village match Batam options and use Mile locked codes',async()=>{
  for(const village of ['', 'KASU']) {
    const f=fixture({corporate:true,postal:'29416',zone:'29400',regionOptions:[
      'KOTA BATAM, SEKUPANG, TANJUNG RIAU (29426)',
      'KOTA BATAM, BELAKANG PADANG, KASU (29416)'
    ]});
    try {
      f.start({recipient_city:'BATAM',recipient_province:'KEPULAUAN RIAU',recipient_district:'BELAKANG PADANG',
        recipient_village:village,recipient_region_scope:village?'VILLAGE':'DISTRICT POSTCODE',
        recipient_postcode:village?'29413':'29416',destination_code:'',recipient_address:'BELAKANG PADANG BATAM'});
      await until(()=>f.submits===1);
      assert.match(f.d.querySelector('#addressDetail').value,/BELAKANG PADANG, KASU/);
      assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'29416');
      assert.equal(f.d.querySelector('[placeholder="KODE ZONA"]').value,'29400');
      assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
    } finally {f.close();}
  }
});

test('CN23 entry respects shorter name/address maxlength from Mile without changing sender fields',async()=>{
  const f=fixture();
  try {
    f.d.querySelector('#namapenerima').maxLength=20;
    f.d.querySelector('#alamatPenerima').maxLength=60;
    const sender='PENGIRIM '.repeat(10).trim(),address='ALAMAT PENGIRIM '.repeat(10).trim();
    f.start({recipient_name:'N'.repeat(80),recipient_address:'A'.repeat(180),sender_name:sender,sender_address:address});
    await until(()=>f.submits===1);
    assert.equal(f.d.querySelector('#namapenerima').value,'N'.repeat(20));
    assert.equal(f.d.querySelector('#alamatPenerima').value,'A'.repeat(60));
    assert.equal(f.d.querySelector('#namapengirim').value,sender);
    assert.equal(f.d.querySelector('#alamatPengirim').value,address);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally { f.close(); }
});

test('nonempty user draft stops before payment',async()=>{
  const f=fixture({filled:true});try{f.start();await until(()=>f.messages.some(m=>m.type==='FORM_ERROR'));assert.equal(f.submits,0);assert.equal(f.messages.some(m=>m.type==='FILLED'),false);assert.equal(f.d.querySelector('#namapenerima').value,'EXISTING DRAFT');}finally{f.close();}
});

test('city routing searches city/code automatically and retains edited weight above 1 kg',async()=>{
  const f=fixture({postal:'40111',zone:'40100',regionOptions:[
    'KOTA BANDUNG, SUMUR BANDUNG, BRAGA (40111)',
    'KOTA BANDUNG, BANDUNG WETAN, CITARUM (40115)'
  ]});
  try {
    f.start({recipient_city:'BANDUNG',recipient_province:'JAWA BARAT',recipient_district:'',recipient_village:'',
      recipient_postcode:'40111',recipient_region_scope:'CITY_POSTCODE',weight_kg:1.5});
    await until(()=>f.submits===1);
    assert.equal(Number(f.d.querySelector('#koli_weight').value),1.5);
    assert.match(f.d.querySelector('#addressDetail').value,/BRAGA/);
    assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'40111');
    assert.equal(f.messages.some(message=>message.type==='FORM_ERROR'),false);
  } finally { f.close(); }
});

test('retail and corporate keep Mile postcode/zone despite Excel differences and submit automatically',async()=>{
  for(const corporate of [false,true]) for(const codes of [
    {excel:'29274',mile:'29276',excelZone:'29275',mileZone:'29274'},
    {excel:'11111',mile:'22222',excelZone:'OLD-A',mileZone:'MILE-A'},
    {excel:'99999',mile:'12345',excelZone:'OLD-B',mileZone:'MILE-B'}
  ]) {
    const f=fixture({postal:codes.mile,zone:codes.mileZone,corporate});
    try {
      f.start({recipient_postcode:codes.excel,destination_code:codes.excelZone});await until(()=>f.submits===1);
      assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,codes.mile);
      assert.equal(f.d.querySelector('[placeholder="KODE ZONA"]').value,codes.mileZone);
      assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
      assert.equal(f.messages.filter(m=>m.type==='SUBMIT_INTENT').length,1);
    } finally {f.close();}
  }
});

test('matching Mile regions sharing another postcode continue without an Excel postcode match',async()=>{
  const f=fixture({postal:'29276',regionOptions:[
    'KAB. INDRAGIRI HILIR, KERITANG, PENGALIHAN (29276)',
    'KAB. INDRAGIRI HILIR, KERITANG, PENGALIHAN / KEMUNING (29276)'
  ]});
  try {
    f.start();await until(()=>f.submits===1);
    assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'29276');
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});
test('corporate Mile choice preserves lookup sender and selects CREDIT',async()=>{
  const f=fixture({corporate:true,senderSource:'mile'});try{f.start();await until(()=>f.submits===1);
    assert.equal(f.enters,1);assert.equal(f.d.querySelector('#namapengirim').value,'PELANGGAN RESMI');
    assert.equal(f.d.querySelector('#phonePengirim').value,'08111111111');assert.equal(f.d.querySelector('#alamatPengirim').value,'ALAMAT PELANGGAN BATAM');
    assert.equal(f.d.querySelector('#namapenerima').value,'PENERIMA');assert.equal(f.d.querySelector('.el-dialog .el-select input').value,'CREDIT');
    assert.equal(f.messages.find(m=>m.customerResolved)?.customerResolved.sender_name,'PELANGGAN RESMI');
    assert.equal([...f.d.querySelectorAll('button')].some(el=>el.textContent==='Pelanggan benar, lanjutkan'),false);
  }finally{f.close();}
});
test('corporate Excel choice clears all three lookup values, emits input/change and restores a late autofill before submit',async()=>{
  const f=fixture({corporate:true,senderSource:'excel',legacyChrome:88});
  const values={namapengirim:'PENGIRIM EXCEL',phonePengirim:'089876543210',alamatPengirim:'ALAMAT KHUSUS EXCEL'};
  const events={};
  try {
    for(const id of Object.keys(values)) {
      events[id]={input:[],change:[]};
      for(const type of ['input','change'])f.d.querySelector('#'+id).addEventListener(type,event=>events[id][type].push(event.target.value));
    }
    f.start({sender_name:values.namapengirim,sender_phone:values.phonePengirim,sender_address:values.alamatPengirim});
    await until(()=>f.d.querySelector('#namapengirim').value===values.namapengirim);
    for(const id of Object.keys(values))f.d.querySelector('#'+id).value='AUTOFILL TERLAMBAT';
    await until(()=>f.submits===1);
    for(const [id,value] of Object.entries(values)) {
      assert.equal(f.d.querySelector('#'+id).value,value);
      for(const type of ['input','change'])assert.deepEqual(events[id][type].slice(-2),['',value]);
    }
    assert.equal(f.enters,1);
    assert.equal(f.messages.some(message=>message.type==='FORM_ERROR'),false);
  }finally{f.close();}
});

test('automatic submit observes cost cap; pausing a review releases unsubmitted row',async()=>{
  for(const limit of [20000,50000]){const f=fixture({autoSubmit:true,maxCost:limit});try{f.start();await until(()=>f.messages.some(m=>m.type==='FILLED'));if(limit>25000){await until(()=>f.submits===1);}else{assert.equal(f.submits,0);f.pause();await until(()=>f.messages.some(m=>m.type==='FORM_ERROR'));}}finally{f.close();}}
});

test('corporate automatically selects Invoice when the queue requests Invoice',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE'});try{f.start();await until(()=>f.submits===1);assert.equal(f.d.querySelector('.el-dialog .el-select input').value,'Invoice');}finally{f.close();}
});

test('payment retries an ignored opening click and selects portaled Cash/CREDIT/Invoice without user input',async()=>{
  for(const options of [{}, {corporate:true,payment:'CREDIT'}, {corporate:true,payment:'INVOICE'}]) {
    const f=fixture({...options,transitionPayment:true});
    try {
      f.start();await until(()=>f.submits===1);
      assert.equal(f.paymentOpens,2);
      assert.equal(f.d.querySelector('.select-payment input').value,options.payment==='INVOICE'?'Invoice':options.payment==='CREDIT'?'CREDIT':'Cash');
      assert.equal(f.messages.filter(m=>m.type==='SUBMIT_INTENT').length,1);
      assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
    } finally { f.close(); }
  }
});

test('next form waits for reference section and ignores hidden old reference before advertising readiness',async()=>{
  const f=fixture({lateReference:true});
  try {
    f.start();await new Promise(resolve=>setTimeout(resolve,250));
    assert.equal(f.messages.some(m=>m.type==='FORM_READY'),false);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
    await until(()=>f.submits===1);
    assert.equal([...f.d.querySelectorAll('#ref_no')].find(el=>!el.closest('[hidden]')).value,'TEST-1');
    assert.equal(f.receive({type:'CN23_PROBE'}).ready,true);
    assert.equal(f.receive({type:'CN23_PROBE'}).busy,true);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally { f.close(); }
});

test('Reset during an asynchronous fill cannot submit or poison the replacement Excel row',async()=>{
  const f=fixture();
  try {
    f.start();await until(()=>f.d.querySelector('#namapenerima').value==='PENERIMA');
    assert.equal(f.receive({type:'CN23_RESET'}).accepted,true);
    f.remount();f.start({recipient_name:'PENERIMA BARU',ref_no:'BARU'},'NEW-TOKEN');
    await until(()=>f.submits===1);
    assert.equal(f.d.querySelector('#namapenerima').value,'PENERIMA BARU');assert.equal(f.d.querySelector('#ref_no').value,'BARU');
    assert.equal(f.messages.filter(m=>m.type==='SUBMIT_INTENT').length,1);
    assert.equal(f.messages.find(m=>m.type==='SUBMIT_INTENT').token,'NEW-TOKEN');
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination types village + city (TEBING KARIMUN), selects top Mile option across differing postcodes, and continues',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'29621',zone:'29664',regionOptions:[
    'TEBING TEBING KAB. KARIMUN KODE POS : 29621 - KODE TUJUAN : 29664',
    'TEBING TELUK UMA KAB. KARIMUN KODE POS : 29623 - KODE TUJUAN : 29664',
    'TEBING KAPLING KAB. KARIMUN KODE POS : 29624 - KODE TUJUAN : 29664',
    'TEBING PAMAK KAB. KARIMUN KODE POS : 29663 - KODE TUJUAN : 29664'
  ]});
  try {
    f.start({
      recipient_name:'KEPALA SEKOLAH-MAJELIS GURU MAN KARIMUN',
      recipient_address:'JL. PAYA CINCIN SEI BATI PAMAK TEBING KARIMUN KEPRI',
      recipient_village:'TEBING',
      recipient_district:'TEBING',
      recipient_city:'KARIMUN',
      recipient_province:'KEPULAUAN RIAU',
      recipient_postcode:'29663',
      recipient_region_scope:'VILLAGE'
    });
    await until(()=>f.submits===1);
    assert.deepEqual(f.regionQueries,['TEBING KARIMUN']);
    assert.equal(f.d.querySelector('#addressDetail').value,'TEBING TEBING KAB. KARIMUN KODE POS : 29621 - KODE TUJUAN : 29664');
    assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'29621');
    assert.equal(f.d.querySelector('[placeholder="KODE ZONA"]').value,'29664');
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('CITY POSTCODE row with village still queries village + city, waits for loading spinner, and picks top option',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'29124',zone:'29100',regionLoadingMs:250,regionOptions:[
    'BUKIT BESTARI TANJUNG AYUN SAKTI KOTA TANJUNG PINANG KODE POS : 29124',
    'BUKIT BESTARI SEI JANG KOTA TANJUNG PINANG KODE POS : 29122'
  ]});
  try {
    f.start({
      recipient_village:'TANJUNG AYUN SAKTI',
      recipient_district:'BUKIT BESTARI',
      recipient_city:'TANJUNG PINANG',
      recipient_province:'KEPULAUAN RIAU',
      recipient_postcode:'29111',
      recipient_region_scope:'CITY POSTCODE'
    });
    await until(()=>f.submits===1);
    assert.deepEqual(f.regionQueries,['TANJUNG AYUN SAKTI TANJUNG PINANG']);
    assert.match(f.d.querySelector('#addressDetail').value,/TANJUNG AYUN SAKTI/);
    assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'29124');
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination falls back automatically when village + city returns no Mile option so automation never stalls',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'28983',zone:'28900',regionOptions:query=>{
    if(query==='SUNGAI MANASIB')return ['BANGKO PUSAKO SUNGAI MANASIB KAB. ROKAN HILIR KODE POS : 28983'];
    return [];
  }});
  try {
    f.start({
      recipient_village:'SUNGAI MANASIB',
      recipient_district:'BANGKO PUSAKO',
      recipient_city:'SIAK',
      recipient_province:'RIAU',
      recipient_postcode:'28763',
      recipient_region_scope:'DISTRICT POSTCODE'
    });
    const started=Date.now();
    while(Date.now()-started<15000){if(f.submits===1)break;await new Promise(resolve=>setTimeout(resolve,50));}
    assert.equal(f.submits,1);
    assert.deepEqual(f.regionQueries,['SUNGAI MANASIB SIAK','BANGKO PUSAKO SIAK','SUNGAI MANASIB']);
    assert.match(f.d.querySelector('#addressDetail').value,/SUNGAI MANASIB KAB\. ROKAN HILIR/);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination ignores recipient name autocomplete suggestions (Element UI aria-owns and late contact popper) so recipient name never changes',async()=>{
  for(const withAriaOwns of [true,false]) {
    const f=fixture({corporate:true,payment:'INVOICE',postal:'29124',zone:'29100',regionLoadingMs:250,regionOptions:[
      'BUKIT BESTARI TANJUNG AYUN SAKTI KOTA TANJUNG PINANG KODE POS : 29124'
    ]});
    let recipientSuggestionClicks=0;
    try {
      const nameInput=f.d.querySelector('#namapenerima');
      const addrInput=f.d.querySelector('#addressDetail');
      const nameBox=f.d.createElement('div');
      nameBox.className='el-autocomplete-suggestion';
      nameBox.hidden=true;
      const nameList=f.d.createElement('ul');
      nameBox.append(nameList);
      f.d.body.prepend(nameBox);
      if(withAriaOwns) {
        const nameHost=f.d.createElement('div');nameHost.className='el-autocomplete';nameHost.setAttribute('role','combobox');nameHost.setAttribute('aria-owns','el-autocomplete-nama');
        nameInput.replaceWith(nameHost);nameHost.append(nameInput);nameList.id='el-autocomplete-nama';
        const addrHost=f.d.createElement('div');addrHost.className='el-autocomplete';addrHost.setAttribute('role','combobox');addrHost.setAttribute('aria-owns','el-autocomplete-wilayah');
        addrInput.replaceWith(addrHost);addrHost.append(addrInput);
        // Mirror real Element UI where #addressDetail owns its own suggestion popper separate from #service.
        const addrOwnBox=f.d.createElement('div');addrOwnBox.className='el-autocomplete-suggestion';addrOwnBox.hidden=true;
        const addrOwnList=f.d.createElement('ul');addrOwnList.id='el-autocomplete-wilayah';addrOwnBox.append(addrOwnList);
        f.d.body.append(addrOwnBox);
        addrInput.addEventListener('input',()=>{
          addrOwnBox.hidden=false;addrOwnBox.classList.add('is-loading');
          addrOwnList.innerHTML='<li><i class="el-icon-loading"></i></li>';
          f.w.setTimeout(()=>{
            addrOwnBox.classList.remove('is-loading');
            addrOwnList.replaceChildren();
            const item=f.d.createElement('li');
            item.textContent='BUKIT BESTARI TANJUNG AYUN SAKTI KOTA TANJUNG PINANG KODE POS : 29124';
            item.addEventListener('click',()=>{
              addrInput.value=item.textContent;addrOwnBox.hidden=true;
              f.d.querySelector('[placeholder="KODE POS"]').value='29124';
              f.d.querySelector('[placeholder="KODE ZONA"]').value='29100';
            });
            addrOwnList.append(item);
          },250);
        });
      }
      nameInput.addEventListener('input',()=>{
        // Simulate a slow recipient address-book suggestion arriving right as #addressDetail starts searching.
        f.w.setTimeout(()=>{
          nameList.replaceChildren();
          const item=f.d.createElement('li');
          item.innerHTML='<div>SAMSAT TANJUNGPINANG</div><div>08117040880</div>';
          item.addEventListener('click',()=>{
            recipientSuggestionClicks++;
            nameInput.value='SAMSAT TANJUNGPINANG';
            f.d.querySelector('#phonePenerima').value='08117040880';
            f.d.querySelector('#alamatPenerima').value='ALAMAT SAMSAT SALAH';
            f.d.querySelector('[placeholder="KODE POS"]').value='29111';
            f.d.querySelector('[placeholder="KODE ZONA"]').value='29100';
            nameBox.hidden=true;
          });
          nameList.append(item);
          nameBox.hidden=false;
        },40);
      });
      f.start({
        recipient_name:'MTSN TANJUNGPINANG',
        recipient_phone:'0',
        recipient_address:'JL. RAJA ALI HAJI TANJUNG AYUN SAKTI TANJUNG PINANG',
        recipient_village:'TANJUNG AYUN SAKTI',
        recipient_district:'BUKIT BESTARI',
        recipient_city:'TANJUNG PINANG',
        recipient_province:'KEPULAUAN RIAU',
        recipient_postcode:'29124',
        recipient_region_scope:'VILLAGE'
      });
      await until(()=>f.submits===1);
      assert.equal(recipientSuggestionClicks,0,'Must never click #namapenerima suggestion');
      assert.equal(f.d.querySelector('#namapenerima').value,'MTSN TANJUNGPINANG');
      assert.equal(f.d.querySelector('#phonePenerima').value,'0');
      assert.equal(f.d.querySelector('#alamatPenerima').value,'JL. RAJA ALI HAJI TANJUNG AYUN SAKTI TANJUNG PINANG');
      assert.match(f.d.querySelector('#addressDetail').value,/TANJUNG AYUN SAKTI/);
      assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'29124');
      assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
    } finally {f.close();}
  }
});

test('service autocomplete selects PKH-POS REGULER even when Element UI aria-owns has no matching DOM id',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',serviceOptions:[
    'PE-POS NEXTDAY\nSLA : 1',
    'PKH-POS REGULER\nSLA : 3',
    'PPB_PKT-PPB PAKET\nSLA : 30'
  ]});
  try {
    const serviceInput=f.d.querySelector('#service');
    const host=f.d.createElement('div');
    host.className='el-autocomplete';
    host.setAttribute('role','combobox');
    host.setAttribute('aria-owns','el-autocomplete-missing-service-id');
    serviceInput.replaceWith(host);
    host.append(serviceInput);
    f.start({service_code:'PKH'});
    await until(()=>f.submits===1);
    assert.match(f.d.querySelector('#service').value,/PKH-POS REGULER/);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination picks exact village boundary and Excel postcode tie-breaker over index 0',async()=>{
  // Case 1: PEMATANG DUKU TIMUR at index 0, exact PEMATANG DUKU at index 1
  const f1=fixture({corporate:true,payment:'INVOICE',postal:'28751',zone:'28700',regionOptions:()=>[
    'BENGKALIS PEMATANG DUKU TIMUR KAB. BENGKALIS KODE POS : 28751 - KODE TUJUAN : 28700',
    'BENGKALIS PEMATANG DUKU KAB. BENGKALIS KODE POS : 28751 - KODE TUJUAN : 28700'
  ]});
  try {
    f1.start({
      recipient_village:'PEMATANG DUKU',
      recipient_district:'BENGKALIS',
      recipient_city:'BENGKALIS',
      recipient_province:'RIAU',
      recipient_postcode:'28751'
    });
    await until(()=>f1.submits===1);
    assert.equal(f1.d.querySelector('#addressDetail').value,'BENGKALIS PEMATANG DUKU KAB. BENGKALIS KODE POS : 28751 - KODE TUJUAN : 28700');
  } finally {f1.close();}

  // Case 2: LANGKAI SIAK has two entries with different postcodes; matching Excel postcode 28671 wins
  const f2=fixture({corporate:true,payment:'INVOICE',postal:'28671',zone:'28600',regionOptions:()=>[
    'SIAK LANGKAI KAB. SIAK KODE POS : 28623 - KODE TUJUAN : 28600',
    'SIAK LANGKAI KAB. SIAK KODE POS : 28671 - KODE TUJUAN : 28600'
  ]});
  try {
    f2.start({
      recipient_village:'LANGKAI',
      recipient_district:'SIAK',
      recipient_city:'SIAK',
      recipient_province:'RIAU',
      recipient_postcode:'28671'
    });
    await until(()=>f2.submits===1);
    assert.equal(f2.d.querySelector('#addressDetail').value,'SIAK LANGKAI KAB. SIAK KODE POS : 28671 - KODE TUJUAN : 28600');
  } finally {f2.close();}
});

test('destination falls back to same kecamatan and matches compact village spelling (TANJUNGBATU BARAT)',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'29662',zone:'29664',regionOptions:query=>{
    if(query==='KUNDUR KARIMUN')return [
      'KUNDUR TANJUNG BATU KOTA KAB. KARIMUN KODE POS : 29662 - KODE TUJUAN : 29664',
      'KUNDUR TANJUNGBATU BARAT KAB. KARIMUN KODE POS : 29662 - KODE TUJUAN : 29664',
      'KUNDUR LUBUK KAB. KARIMUN KODE POS : 29662 - KODE TUJUAN : 29664'
    ];
    return [];
  }});
  try {
    f.start({
      recipient_village:'TANJUNG BATU BARAT',
      recipient_district:'KUNDUR',
      recipient_city:'KARIMUN',
      recipient_province:'KEPULAUAN RIAU',
      recipient_postcode:'29662'
    });
    const started=Date.now();
    while(Date.now()-started<12000){if(f.submits===1)break;await new Promise(resolve=>setTimeout(resolve,50));}
    assert.equal(f.submits,1);
    assert.deepEqual(f.regionQueries,['TANJUNG BATU BARAT KARIMUN','KUNDUR KARIMUN']);
    assert.match(f.d.querySelector('#addressDetail').value,/KUNDUR TANJUNGBATU BARAT KAB\. KARIMUN/);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination stays inside same kecamatan when exact village is missing and rejects wrong-city index 0',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'29124',zone:'29100',regionOptions:query=>{
    if(query==='DESA BARU TANJUNG PINANG')return [
      'TANJUNG PINANG BARAT DESA BARU KAB. LAIN KODE POS : 99999 - KODE TUJUAN : 99900'
    ];
    if(query==='BUKIT BESTARI TANJUNG PINANG')return [
      'TANJUNG PINANG TIMUR PINANG KENCANA KOTA TANJUNG PINANG KODE POS : 29125 - KODE TUJUAN : 29100',
      'BUKIT BESTARI TANJUNG AYUN SAKTI KOTA TANJUNG PINANG KODE POS : 29124 - KODE TUJUAN : 29100'
    ];
    return [];
  }});
  try {
    f.start({
      recipient_village:'DESA BARU',
      recipient_district:'BUKIT BESTARI',
      recipient_city:'TANJUNG PINANG',
      recipient_province:'KEPULAUAN RIAU',
      recipient_postcode:'29124'
    });
    const started=Date.now();
    while(Date.now()-started<12000){if(f.submits===1)break;await new Promise(resolve=>setTimeout(resolve,50));}
    assert.equal(f.submits,1);
    assert.match(f.d.querySelector('#addressDetail').value,/BUKIT BESTARI TANJUNG AYUN SAKTI/);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination maps post-2020 split kecamatan (TUAH MADANI -> TAMPAN PEKANBARU) to same parent district',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'28295',zone:'28200',regionOptions:query=>{
    if(query==='TAMPAN PEKANBARU')return [
      'TAMPAN SIMPANG BARU KOTA PEKANBARU KODE POS : 28293 - KODE TUJUAN : 28200',
      'TAMPAN SIDOMULYO BARAT KOTA PEKANBARU KODE POS : 28294 - KODE TUJUAN : 28200',
      'KEC. TAMPAN Kel. Tuah Karya KOTA PEKANBARU KODE POS : 28295 - KODE TUJUAN : 28200'
    ];
    return [];
  }});
  try {
    f.start({
      recipient_village:'TUAH MADANI',
      recipient_district:'TUAH MADANI',
      recipient_city:'PEKANBARU',
      recipient_province:'RIAU',
      recipient_postcode:'28298'
    });
    const started=Date.now();
    while(Date.now()-started<12000){if(f.submits===1)break;await new Promise(resolve=>setTimeout(resolve,50));}
    assert.equal(f.submits,1);
    assert.deepEqual(f.regionQueries,['TUAH MADANI PEKANBARU','TAMPAN PEKANBARU']);
    assert.match(f.d.querySelector('#addressDetail').value,/Tuah Karya KOTA PEKANBARU/);
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});

test('destination handles Mile 1-result auto-select and scopes .el-autocomplete-suggestion.alamat',async()=>{
  const f=fixture({corporate:true,payment:'INVOICE',postal:'28284',zone:'28200',regionOptions:()=>[]});
  try {
    const addrInput=f.d.querySelector('#addressDetail');
    addrInput.setAttribute('aria-controls','id');
    // Unrelated visible non-alamat popup must be ignored when .alamat popper exists
    const alamatBox=f.d.createElement('div');
    alamatBox.className='el-autocomplete-suggestion el-popper alamat';
    alamatBox.hidden=true;
    f.d.body.append(alamatBox);
    const otherBox=f.d.createElement('div');
    otherBox.className='el-autocomplete-suggestion';
    otherBox.innerHTML='<ul><li>WRONG OPTION KAB. LAIN KODE POS : 99999</li></ul>';
    f.d.body.append(otherBox);
    addrInput.addEventListener('input',()=>{
      if(addrInput.value==='SIMPANG TIGA PEKANBARU') {
        f.w.setTimeout(()=>{
          // Simulate Mile 1-result auto-select: no <li> rendered, value replaced & codes locked.
          addrInput.value='KOTA PEKANBARU, BUKIT RAYA, SIMPANG TIGA';
          f.d.querySelector('[placeholder="KODE POS"]').value='28284';
          f.d.querySelector('[placeholder="KODE ZONA"]').value='28200';
        },180);
      }
    });
    f.start({
      recipient_village:'SIMPANG TIGA',
      recipient_district:'BUKIT RAYA',
      recipient_city:'PEKANBARU',
      recipient_province:'RIAU',
      recipient_postcode:'28284'
    });
    await until(()=>f.submits===1);
    assert.equal(f.d.querySelector('#addressDetail').value,'KOTA PEKANBARU, BUKIT RAYA, SIMPANG TIGA');
    assert.equal(f.d.querySelector('[placeholder="KODE POS"]').value,'28284');
    assert.equal(f.messages.some(m=>m.type==='FORM_ERROR'),false);
  } finally {f.close();}
});
