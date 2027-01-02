const { modelPolicySource } = require('./ocr-clock.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

const snapshot = JSON.parse(fs.readFileSync('docs/cosmosin-models-20261223.json', 'utf8'));
const visionModels = snapshot.models
  .filter(model => model.vision && model.pricing?.unit === 'million_tokens')
  .sort((a, b) => (a.pricing.input - b.pricing.input) || ((a.pricing.output ?? 0) - (b.pricing.output ?? 0)) || a.id.localeCompare(b.id));
const defaultModel = 'gpt-6-luna-fast';
const fallbackModel = 'gpt-6-luna';
const catalog = visionModels.map(model => model.id);
const removed = [...new Set([
  ...snapshot.models.filter(model => !catalog.includes(model.id)).map(model => model.id),
  'minimax-m4', 'minimax-m3.1-flash', 'minimax-m3',
  'kimi-k2.5', 'kimi-k2.6', 'kimi-k2.7-code', 'kimi-k3', 'kimi-k3-mod', 'kimi-k3.1-pro',
  'mimo-v2.6-pro', 'mimo-v2.6-pro-mod', 'step-5-preview',
  'glm-5.3-flash-mod', 'glm-5v-turbo', 'glm-5.3-flashx', 'glm-5.3-flashx-mod',
  'deepseek-v4.1-flash-mod', 'deepseek-v4.1-flash-uncensored',
  'qwen-3.8-max', 'qwen-3.8-max-0902',
  'gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-5.6-sol', 'gpt-6-sol', 'gpt-6.1-sol', 'gpt-6-astra',
  'claude-haiku-5.5', 'claude-sonnet-5', 'claude-opus-4.8', 'claude-fable-5.1', 'claude-opus-5', 'claude-opus-5.5', 'claude-sonnet-5.5',
  'qwen-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.1-pro',
  'deepseek-v3.2', 'deepseek-v3.2-free', 'glm-5.2', 'hy3', 'hy4-preview', 'minimax-m2.7', 'qwen-3.7-max'
])];
const imageUrl = 'data:image/jpeg;base64,/9j/2Q==';

require('node:test')('OCR catalog, compatible requests and image-only probe', { timeout: 15000 }, async () => {
  assert.equal(snapshot.models.length, 42);
  assert.equal(catalog.length, 35);
  assert.equal(new Set(catalog).size, catalog.length);
  assert.equal(visionModels[0].id, 'subq-savant-1.4');
  assert.equal(visionModels[0].pricing.input, 0);
  assert.ok(catalog.includes(defaultModel));
  assert.ok(catalog.includes(fallbackModel));
  for (const excluded of ['deepseek-v4-flash', 'deepseek-v4-pro', 'glm-5.3', 'glm-5.3-abliterated', 'gpt-image-2.6-flare', 'gpt-image-2.6-sunburst', 'qwen3-embedding-8b']) {
    assert.equal(catalog.includes(excluded), false, `Non-OCR model must be excluded: ${excluded}`);
    assert.ok(removed.includes(excluded), `Non-OCR model must be tested for rejection: ${excluded}`);
  }
  for (const file of ['assets/js/ai-pdf-beta-r2.js', 'assets/js/ai-pdf-v16-19.js']) {
    const runtime = fs.readFileSync(file, 'utf8');
    assert.match(runtime, /const COSMOS_BASE_URL = 'https:\/\/api\.cosmosin\.io\/v1'/);
    const modelSet = runtime.match(/const COSMOS_MODELS = new Set\(\[([\s\S]*?)\]\);/)[1];
    assert.deepEqual([...modelSet.matchAll(/'([^']+)'/g)].map(match => match[1]), catalog, file);
  }
  const source = fs.readFileSync('_worker.js', 'utf8');
  const worker = await import(`data:text/javascript;base64,${Buffer.from(`${source}\nexport { ALLOWED_MODELS, createSessionToken, aiUpstreamTimeoutMs };`).toString('base64')}`);
  assert.deepEqual([...worker.ALLOWED_MODELS], catalog, 'Gateway accepts exactly the 35-model OCR catalog');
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

  for (const page of ['app.html', 'beta.html', 'mitigasi.html', 'review.html']) {
    const dom = new JSDOM(fs.readFileSync(page, 'utf8'), { url: 'https://fixture.test/review', runScripts: 'outside-only' });
    const w = dom.window, d = w.document;
    try {
      w.fetch = async () => ({ ok: true, json: async () => ({ ok: true, cosmosConfigured: true, firebaseConfigured: true, sessionConfigured: true, serverSideGate: true, betaImagesConfigured: true }) });
      w.alert = () => {};
      w.Response = Response;
      w.Headers = Headers;
      const cutoverAt = Date.parse('2027-01-14T17:00:00Z');
      let now = cutoverAt - 1387;
      let cutoverCallback;
      w.Date = class extends Date { static now() { return now; } };
      const originalSetTimeout = w.setTimeout.bind(w);
      w.setTimeout = (callback, delay, ...args) => {
        if (delay === 1387) {
          cutoverCallback = callback;
          return 1;
        }
        return originalSetTimeout(callback, delay, ...args);
      };
      w.eval(modelPolicySource);
      assert.deepEqual([...d.querySelectorAll('#aiModel option[selected]')].map(option => option.value), [defaultModel], page);
      d.getElementById('aiModel').value = 'minimax-m4:eco';
      w.sessionStorage.setItem('mile-ai-config-beta-r2-v10', JSON.stringify({ model: 'minimax-m4:eco' }));
      w.eval(fs.readFileSync('assets/js/ai-pdf-beta-r2.js', 'utf8'));
      await new Promise(resolve => w.setTimeout(resolve, 10));
      const ai = w.MileAI._test;
      const options = [...d.querySelectorAll('#aiModel option')];
      assert.deepEqual(options.map(option => option.value), catalog, page);
      assert.equal(options[0].value, 'subq-savant-1.4');
      assert.ok(options[0].textContent.includes('Gratis'));
      const fallbackOptions = options.filter(option => option.label.includes('Fallback otomatis'));
      assert.deepEqual(fallbackOptions.map(option => option.value), [fallbackModel], page);
      for (const [index, option] of options.entries()) {
        const modelMeta = visionModels[index];
        assert.equal(option.hasAttribute('data-price-idr'), false, `${page}: ${modelMeta.id} uses USD rates`);
        assert.equal(Number(option.dataset.inputUsdPerMillion), modelMeta.pricing.input, `${page}: ${modelMeta.id} input USD`);
        assert.equal(Number(option.dataset.cachedInputUsdPerMillion), modelMeta.pricing.cachedInput, `${page}: ${modelMeta.id} cache USD`);
        assert.equal(Number(option.dataset.outputUsdPerMillion), modelMeta.pricing.output, `${page}: ${modelMeta.id} output USD`);
        if (index) assert.ok(Number(option.dataset.inputUsdPerMillion) >= Number(options[index - 1].dataset.inputUsdPerMillion), `${page}: ascending USD input price`);
      }
      assert.match(d.querySelector('script[src*="ai-pdf-beta-r2.js"]').src, /\?v=20270102-ocr-cutover-1$/);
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
        } else if (model.startsWith('deepseek-')) {
          assert.equal(body.response_format.type, 'json_object');
          assert.equal('reasoning_effort' in body, false);
          assert.equal(body.temperature, 0);
          assert.equal(body.top_p, 0.1);
        } else if (model.startsWith('gemini-')) {
          assert.equal(body.response_format.type, 'json_schema');
          assert.equal(body.reasoning_effort, 'medium');
        } else {
          for (const key of ['response_format', 'reasoning_effort', 'temperature', 'top_p']) assert.equal(key in body, false, `${model}: ${key}`);
        }
      }
      for (const model of removed) {
        d.getElementById('aiModel').value = model;
        assert.equal(ai.getConfig().model, defaultModel, 'Stale or non-OCR models return to GPT-6 Luna Fast');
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
      assert.equal(request.max_completion_tokens, 4096);
      assert.equal(request.reasoning_effort, 'low');
      assert.equal('max_tokens' in request, false);
      d.getElementById('aiModel').value = 'subq-savant-1.4';
      await w.MileAI.testConnection();
      assert.match(d.getElementById('aiConfigFeedback').textContent, /Gambar berhasil dibaca/);
      assert.equal(request.max_tokens, 2048);
      d.getElementById('aiModel').value = fallbackModel;
      await w.MileAI.testConnection();
      assert.match(d.getElementById('aiConfigFeedback').textContent, /Gambar berhasil dibaca/);
      assert.equal(request.max_completion_tokens, 4096);
      assert.equal(request.reasoning_effort, 'low');
      assert.equal('max_tokens' in request, false);

      const select = d.getElementById('aiModel');
      const config = ai.getConfig();
      const lunaBody = ai.buildApiBody(config, 'Baca gambar', [{ page: 1, url: imageUrl }], 2400);
      const policy = w.MileOcrModelPolicy;
      now = cutoverAt - 1;
      assert.equal(policy.ocrModelChain()[0], defaultModel);
      assert.equal(policy.nextFallbackModel(defaultModel), fallbackModel);
      now = cutoverAt;
      assert.equal(typeof cutoverCallback, 'function');
      cutoverCallback();
      assert.equal(select.value, 'deepseek-v4.1-flash', `${page}: open tab switches without reload`);
      assert.equal(select.querySelector(`option[value="${defaultModel}"]`).disabled, true);
      assert.equal(select.querySelector(`option[value="${fallbackModel}"]`).disabled, true);
      assert.match(select.selectedOptions[0].label, /Default OCR/);
      assert.match(select.querySelector('option[value="glm-5.3-flash"]').label, /Fallback otomatis/);
      assert.equal(ai.getConfig().model, 'deepseek-v4.1-flash');
      select.value = 'gemini-3.8-flash';
      assert.equal(ai.getConfig().model, 'gemini-3.8-flash', `${page}: available manual models are preserved`);

      const sent = [];
      w.XMLHttpRequest = class {
        constructor() { this.upload = {}; }
        open() {} setRequestHeader() {} getResponseHeader() { return 'application/json'; }
        send(raw) {
          const payload = JSON.parse(raw).body;
          sent.push(payload);
          w.setTimeout(() => {
            this.status = sent.length === 1 ? 408 : 200;
            this.responseText = sent.length === 1 ? '{"error":{"message":"model timed out"}}'
              : '{"choices":[{"message":{"content":"{\\"rows\\":[{\\"page\\":1}]}"}}]}';
            this.onload();
          }, 0);
        }
      };
      const result = await ai.callProxyWithRetry(config, lunaBody);
      assert.deepEqual(sent.map(body => body.model), ['deepseek-v4.1-flash', 'glm-5.3-flash']);
      assert.equal(sent[0].response_format.type, 'json_object');
      for (const body of sent) {
        assert.equal(body.max_tokens, 2400);
        assert.equal('max_completion_tokens' in body, false);
        assert.equal('reasoning_effort' in body, false);
      }
      assert.equal(result._mileEffectiveModel, 'glm-5.3-flash');
    } finally { w.close(); }
  }
  console.log('PASS OCR catalog: pricing, image-only probe, scheduled Luna-to-DeepSeek cutover, and GLM fallback');
});
