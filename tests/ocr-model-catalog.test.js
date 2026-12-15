const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

const snapshot = JSON.parse(fs.readFileSync('docs/cosmosin-models-20261115.json', 'utf8'));
const visionModels = snapshot.models.filter(model => model.vision && model.priceUnit === 'million_tokens')
  .sort((a, b) => a.priceIdr - b.priceIdr || a.id.localeCompare(b.id));
const m4 = JSON.parse(fs.readFileSync('docs/minimax-m4-20261210.json', 'utf8'));
const defaultModel = 'deepseek-v4.1-flash-1214';
const abliteratedModel = 'deepseek-v4.1-flash-abliterated';
const fenrirModel = 'deepseek-v4.1-flash:fenrir';
const fallbackModel = 'deepseek-v4.1-flash';
const catalog = [defaultModel, m4.id, abliteratedModel, fenrirModel, ...visionModels.map(model => model.id)];
const removed = [...new Set([...snapshot.models.filter(model => !catalog.includes(model.id)).map(model => model.id),
  'claude-haiku-5.5', 'claude-sonnet-5', 'claude-opus-4.8', 'claude-fable-5.1', 'claude-opus-5', 'claude-opus-5.5', 'claude-sonnet-5.5', 'qwen-3.8-flash',
  'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.1-pro',
  'deepseek-v4-pro', 'qwen-3.7-plus', 'glm-5.3', 'claude-sonnet-4.5', 'deepseek-v3.2', 'deepseek-v3.2-free', 'deepseek-v4-flash', 'deepseek-v4-flash-0731', 'deepseek-v4-pro-0813', 'glm-5.2', 'hy3', 'hy3-free', 'hy4-preview', 'hy4-preview-free', 'minimax-m2.7', 'qwen-3.7-max'])];
const imageUrl = 'data:image/jpeg;base64,/9j/2Q==';

require('node:test')('OCR catalog, compatible requests and image-only probe', { timeout: 15000 }, async () => {
  assert.equal(catalog.length, 34);
  assert.equal(new Set(catalog).size, catalog.length);
  assert.ok(m4.inputModalities.includes('image'));
  assert.deepEqual(m4.outputModalities, ['text']);
  assert.equal(visionModels[0].id, 'minimax-m3.1-flash');
  assert.equal(visionModels[0].priceIdr, 300);
  for (const file of ['assets/js/ai-pdf-beta-r2.js', 'assets/js/ai-pdf-v16-19.js']) {
    const runtime = fs.readFileSync(file, 'utf8');
    assert.match(runtime, /const COSMOS_BASE_URL = 'https:\/\/api\.cosmosin\.io\/v1'/);
    const modelSet = runtime.match(/const COSMOS_MODELS = new Set\(\[([\s\S]*?)\]\);/)[1];
    assert.deepEqual([...modelSet.matchAll(/'([^']+)'/g)].map(match => match[1]), catalog, file);
  }
  const source = fs.readFileSync('_worker.js', 'utf8');
  const worker = await import(`data:text/javascript;base64,${Buffer.from(`${source}\nexport { ALLOWED_MODELS, createSessionToken, aiUpstreamTimeoutMs };`).toString('base64')}`);
  assert.deepEqual([...worker.ALLOWED_MODELS], catalog, 'Gateway accepts exactly the OCR catalog');
  const secret = 'ocr-catalog-test-secret-123456789012345';
  const token = await worker.createSessionToken({ v: 1, uid: 'ocr-test', email: 'ikhsan@posnew.com', exp: Math.floor(Date.now() / 1000) + 600 }, secret);
  const originalFetch = globalThis.fetch;
  const upstreamModels = [];
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.cosmosin.io/v1/chat/completions');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.authorization, 'Bearer test-only-key');
    assert.equal(options.headers['content-type'], 'application/json');
    const body = JSON.parse(options.body);
    upstreamModels.push(body.model);
    assert.equal(body.messages[0].content[0].image_url.url, imageUrl);
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"rows":[]}' } }] }), { headers: { 'content-type': 'application/json' } });
  };
  try {
    for (const model of [...catalog, ...removed]) {
      const before = upstreamModels.length;
      const response = await worker.default.fetch(new Request('https://mile.posnew.com/api/ai-proxy', {
        method: 'POST', headers: { cookie: `__Host-mile_session=${token}`, origin: 'https://mile.posnew.com', 'content-type': 'application/json' },
        body: JSON.stringify({ requestProfile: 'camera', body: { model, messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: imageUrl } }] }] } })
      }), { MILE_SESSION_SECRET: secret, COSMOS_API_KEY: 'test-only-key' });
      assert.equal(response.status, catalog.includes(model) ? 200 : 400, model);
      assert.deepEqual(upstreamModels.slice(before), catalog.includes(model) ? [model] : [], model);
    }
  } finally { globalThis.fetch = originalFetch; }

  for (const page of ['app.html', 'beta.html', 'review.html', 'mitigasi.html']) {
    const dom = new JSDOM(fs.readFileSync(page, 'utf8'), { url: 'https://fixture.test/review', runScripts: 'outside-only' });
    const w = dom.window, d = w.document;
    try {
      w.fetch = async () => ({ ok: true, json: async () => ({ ok: true, cosmosConfigured: true, firebaseConfigured: true, sessionConfigured: true, serverSideGate: true, betaImagesConfigured: true }) });
      w.alert = () => {};
      w.Response = Response;
      w.Headers = Headers;
      assert.deepEqual([...d.querySelectorAll('#aiModel option[selected]')].map(option => option.value), [defaultModel], page);
      d.getElementById('aiModel').value = m4.id;
      w.sessionStorage.setItem('mile-ai-config-beta-r2-v10', JSON.stringify({ model: m4.id }));
      w.eval(fs.readFileSync('assets/js/ai-pdf-beta-r2.js', 'utf8'));
      await new Promise(resolve => w.setTimeout(resolve, 10));
      const ai = w.MileAI._test;
      const options = [...d.querySelectorAll('#aiModel option')];
      assert.deepEqual(options.map(option => option.value), catalog, page);
      assert.equal(options[0].value, defaultModel);
      assert.equal(options[0].hasAttribute('data-price-idr'), false, 'DeepSeek V4.1 Flash 1214 uses separate USD rates, not a combined IDR price');
      assert.equal(Number(options[0].dataset.inputUsdPerMillion), 0.065);
      assert.equal(Number(options[0].dataset.cachedInputUsdPerMillion), 0.005);
      assert.equal(Number(options[0].dataset.outputUsdPerMillion), 0.35);
      assert.equal(options[1].value, m4.id);
      assert.equal(options[1].hasAttribute('data-price-idr'), false, 'M4 uses separate USD rates, not a combined IDR price');
      assert.equal(Number(options[1].dataset.inputUsdPerMillion), m4.pricing.input);
      assert.equal(Number(options[1].dataset.cachedInputUsdPerMillion), m4.pricing.cachedInput);
      assert.equal(Number(options[1].dataset.outputUsdPerMillion), m4.pricing.output);
      const fallbackOptions = options.filter(option => option.textContent.includes('Fallback otomatis'));
      assert.deepEqual(fallbackOptions.map(option => option.value), [fallbackModel], page);
      const pricedOptions = options.filter(option => option.hasAttribute('data-price-idr'));
      assert.deepEqual(pricedOptions.map(option => Number(option.dataset.priceIdr)), visionModels.map(model => model.priceIdr), page);
      for (const [index, option] of pricedOptions.entries()) {
        assert.ok(option.textContent.includes(`Rp${visionModels[index].priceIdr.toLocaleString('id-ID')}/1 jt token`));
        if (index) assert.ok(Number(option.dataset.priceIdr) >= Number(pricedOptions[index - 1].dataset.priceIdr));
      }
      assert.match(d.querySelector('script[src*="ai-pdf-beta-r2.js"]').src, /\?v=20261215-deepseek-1214$/);
      assert.equal(ai.getConfig().model, defaultModel);
      assert.equal(ai.getConfig().concurrency, page === 'review.html' ? 7 : 5);
      for (const model of catalog) {
        d.getElementById('aiModel').value = model;
        assert.equal(ai.getConfig().model, model, `${page}: ${model}`);
        const body = ai.buildApiBody({ model, cameraDirect: true }, 'Baca gambar', [{ page: 1, label: 'FOTO', url: imageUrl }], 1200);
        assert.equal(body.messages[1].content.find(part => part.type === 'image_url').image_url.url, imageUrl);
        if (model.startsWith('gpt-')) {
          assert.equal(body.response_format.type, 'json_object');
          assert.equal(body.reasoning_effort, 'low');
          assert.ok(body.max_completion_tokens >= 4096);
          for (const key of ['max_tokens', 'temperature', 'top_p']) assert.equal(key in body, false, `${model}: ${key}`);
        } else if (model === defaultModel || model === fallbackModel || model === fenrirModel || model === abliteratedModel) {
          assert.equal(body.response_format.type, 'json_object');
          assert.equal('reasoning_effort' in body, false);
          assert.equal(body.temperature, 0);
          assert.equal(body.top_p, 0.1);
        } else if (model.startsWith('gemini-')) {
          assert.equal(body.response_format.type, 'json_schema');
        } else {
          for (const key of ['response_format', 'reasoning_effort', 'temperature', 'top_p']) assert.equal(key in body, false, `${model}: ${key}`);
        }
      }
      for (const model of removed) {
        d.getElementById('aiModel').value = model;
        assert.equal(ai.getConfig().model, defaultModel, 'Stale page/camera models return to DeepSeek V4.1 Flash 1214');
      }
      const probe = ai.createOcrProbe();
      assert.match(probe.code, /^[A-HJ-NP-Z2-9]{6}$/);
      assert.equal(probe.prompt.includes(probe.code), false, 'The OCR answer is never supplied as text');
      assert.equal(ai.verifyOcrProbe(JSON.stringify({ code: probe.code }), probe.code), true);
      assert.equal(ai.verifyOcrProbe(JSON.stringify({ code: 'MILE38' }), probe.code), false);
      assert.equal(ai.verifyOcrProbe(`I can see ${probe.code}`, probe.code), false);
      assert.equal(ai.verifyOcrProbe(JSON.stringify({ code: `extra ${probe.code}` }), probe.code), false);
      assert.equal(ai.verifyOcrProbe('{"rows":[]}', probe.code), false);

      // Exercise the actual test button: a text-only response must fail, while
      // the correct image-only challenge passes. No provider traffic is made.
      let paintedCode, reply, request;
      w.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, fillText(code) { paintedCode = code; } });
      w.HTMLCanvasElement.prototype.toBlob = function (callback) { callback(new w.Blob(['fixture'], { type: 'image/jpeg' })); };
      w.XMLHttpRequest = class {
        constructor() { this.upload = {}; }
        open() {} setRequestHeader() {} getResponseHeader() { return 'application/json'; }
        send(raw) {
          request = JSON.parse(raw).body;
          assert.equal(JSON.stringify(request.messages).includes(paintedCode), false);
          assert.equal('response_format' in request, false);
          w.setTimeout(() => { this.status = 200; this.responseText = JSON.stringify({ choices: [{ message: { content: JSON.stringify({ code: reply === 'correct' ? paintedCode : 'MILE38' }) } }] }); this.onload(); }, 0);
        }
      };
      d.getElementById('aiModel').value = defaultModel;
      d.getElementById('aiNetworkMode').value = 'normal';
      reply = 'text-only';
      await w.MileAI.testConnection();
      assert.match(d.getElementById('aiConfigFeedback').textContent, /gagal|belum berhasil membaca gambar/i);
      reply = 'correct';
      await w.MileAI.testConnection();
      assert.match(d.getElementById('aiConfigFeedback').textContent, /Gambar berhasil dibaca/);
      d.getElementById('aiModel').value = 'gpt-6.1-sol';
      await w.MileAI.testConnection();
      assert.match(d.getElementById('aiConfigFeedback').textContent, /Gambar berhasil dibaca/);
      assert.equal(request.max_completion_tokens, 4096);
      assert.equal(request.reasoning_effort, 'low');
      assert.equal('max_tokens' in request, false);
    } finally { w.close(); }
  }
  console.log('PASS OCR catalog: DeepSeek 1214 default, DeepSeek Flash fallback, sorted snapshot prices, stale defaults reset, compatible image requests and image-only probe');
});
