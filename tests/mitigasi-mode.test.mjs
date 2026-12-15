import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const mitigasiHtml = await fs.readFile(new URL('mitigasi.html', root), 'utf8');
const bridgeSource = await fs.readFile(new URL('assets/js/mitigasi-bridge.js', root), 'utf8');
const workerSource = await fs.readFile(new URL('_worker.js', root), 'utf8');

assert.doesNotMatch(mitigasiHtml, /session-v16\.js/, 'mitigasi.html must not load session-v16.js');
assert.doesNotMatch(mitigasiHtml, /\bsk-[A-Za-z0-9_-]{10,}/, 'mitigasi.html must never embed API secrets');
assert.match(mitigasiHtml, /data-pdf-default-model="deepseek-v4\.1-flash-1214"/);
assert.match(mitigasiHtml, /<option value="deepseek-v4\.1-flash-1214"[^>]* selected>DeepSeek V4\.1 Flash 1214 · Default OCR<\/option>/);
assert.match(mitigasiHtml, /<option value="deepseek-v4\.1-flash" data-price-idr="450">DeepSeek V4\.1 Flash · Rp450\/1 jt token · Fallback otomatis<\/option>/);
assert.match(mitigasiHtml, /id="mitigasiKeyForm"/);
assert.match(mitigasiHtml, /id="mitigasiApiKey"[^>]*type="password"[^>]*autocomplete="off"/);
assert.match(mitigasiHtml, /id="mitigasiToggleKey"[^>]*aria-pressed="false"/);
assert.match(mitigasiHtml, /id="mitigasiClearKey"/);
assert.ok(
  mitigasiHtml.indexOf('mitigasi-bridge.js') > 0 &&
  mitigasiHtml.indexOf('mitigasi-bridge.js') < mitigasiHtml.indexOf('ai-pdf-beta-r2.js'),
  'mitigasi-bridge.js must load before ai-pdf-beta-r2.js'
);

const moduleUrl = `data:text/javascript;base64,${Buffer.from(workerSource).toString('base64')}`;
const workerModule = await import(moduleUrl);
const env = {
  MILE_SESSION_SECRET: 'mitigasi-worker-test-secret-1234567890',
  ASSETS: {
    async fetch(request) {
      const pathname = new URL(request.url).pathname;
      if (pathname === '/mitigasi') return new Response(mitigasiHtml, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      if (pathname === '/assets/js/mitigasi-bridge.js') return new Response(bridgeSource, { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
      if (pathname === '/assets/css/mitigasi.css') return new Response('.mitigasi-card{}', { headers: { 'content-type': 'text/css; charset=utf-8' } });
      return new Response('asset', { headers: { 'content-type': 'text/plain' } });
    }
  }
};

for (const path of ['/mitigasi', '/mitigasi.html']) {
  const res = await workerModule.default.fetch(new Request(`https://mile.posnew.com${path}`), env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control') || '', /no-store/);
  assert.match(res.headers.get('content-security-policy') || '', /connect-src 'self' https:\/\/api\.cosmosin\.io/);
  assert.match(await res.text(), /Mode Mitigasi/);
}

const bridgeRes = await workerModule.default.fetch(new Request('https://mile.posnew.com/assets/js/mitigasi-bridge.js'), env);
assert.equal(bridgeRes.status, 200);
const cssRes = await workerModule.default.fetch(new Request('https://mile.posnew.com/assets/css/mitigasi.css'), env);
assert.equal(cssRes.status, 200);

assert.equal((await workerModule.default.fetch(new Request('https://mile.posnew.com/app'), env)).status, 302);
assert.equal((await workerModule.default.fetch(new Request('https://mile.posnew.com/camera'), env)).status, 302);
assert.equal((await workerModule.default.fetch(new Request('https://mile.posnew.com/assets/js/camera.js', { headers: { accept: 'text/javascript' } }), env)).status, 401);
assert.equal((await workerModule.default.fetch(new Request('https://mile.posnew.com/api/ai-proxy', { method: 'POST', body: '{}' }), env)).status, 401);

// Test client bridge fetch + XHR interception
const storage = new Map();
const fetchCalls = [];
let nextFetchResponse = { status: 200, body: JSON.stringify({ choices: [{ message: { content: 'ok' } }] }) };

class FakeXHR {
  constructor() {
    this._withCredentials = false;
    this._headers = {};
    this._status = 200;
    this._responseText = '';
    this.opened = null;
    this.sent = null;
  }
  get withCredentials() { return this._withCredentials; }
  set withCredentials(v) { this._withCredentials = Boolean(v); }
  get status() { return this._status; }
  get responseText() { return this._responseText; }
  open(method, url, asyncFlag) { this.opened = { method, url, asyncFlag }; }
  setRequestHeader(k, v) { this._headers[String(k).toLowerCase()] = v; }
  getResponseHeader(k) { return k.toLowerCase() === 'content-type' ? 'application/json' : null; }
  send(body) { this.sent = body; }
}

const sandbox = {
  URL,
  Response,
  Headers,
  console,
  setTimeout,
  clearTimeout,
  document: {
    readyState: 'complete',
    getElementById: () => null,
    addEventListener: () => {}
  },
  localStorage: {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k)
  },
  location: { origin: 'https://mile.posnew.com' },
  XMLHttpRequest: FakeXHR,
  fetch: async (url, init) => {
    fetchCalls.push({ url, init });
    return new Response(nextFetchResponse.body, {
      status: nextFetchResponse.status,
      headers: { 'content-type': 'application/json', 'x-request-id': 'req-mitigasi-1' }
    });
  }
};
sandbox.window = sandbox;
vm.runInNewContext(bridgeSource, sandbox);

const healthBefore = await (await sandbox.fetch('/api/health')).json();
assert.equal(healthBefore.ok, true);
assert.equal(healthBefore.cosmosConfigured, false);
assert.equal(healthBefore.betaImagesConfigured, false);

const missingRes = await sandbox.fetch('/api/ai-proxy', { method: 'POST', body: JSON.stringify({ body: { model: 'deepseek-v4.1-flash-1214' } }) });
assert.equal(missingRes.status, 503);
assert.equal((await missingRes.json()).error.code, 'MISSING_API_KEY');

const batchesRes = await (await sandbox.fetch('/api/camera/batches')).json();
assert.deepEqual(batchesRes.batches, []);
const metricsRes = await (await sandbox.fetch('/api/metrics/ai', { method: 'POST', body: '{}' })).json();
assert.equal(metricsRes.ok, true);

sandbox.__mileMitigasi.writeStoredApiKey('sk-test-user-key-999');
const healthAfter = await (await sandbox.fetch('/api/health')).json();
assert.equal(healthAfter.cosmosConfigured, true);

const proxyRes = await sandbox.fetch('/api/ai-proxy', {
  method: 'POST',
  credentials: 'same-origin',
  body: JSON.stringify({ body: { model: 'deepseek-v4.1-flash-1214', requestProfile: 'document', messages: [] } })
});
assert.equal(proxyRes.status, 200);
assert.equal(proxyRes.headers.get('x-mile-transport'), 'mitigasi-direct-cosmos');
assert.equal(fetchCalls.length, 1);
assert.equal(fetchCalls[0].url, 'https://api.cosmosin.io/v1/chat/completions');
assert.equal(fetchCalls[0].init.credentials, 'omit');
assert.equal(fetchCalls[0].init.headers.authorization, 'Bearer sk-test-user-key-999');
assert.equal(JSON.parse(fetchCalls[0].init.body).requestProfile, undefined);

nextFetchResponse = { status: 401, body: JSON.stringify({ error: { message: 'Invalid API key' } }) };
const rejectedRes = await sandbox.fetch('/api/ai-proxy', {
  method: 'POST',
  body: JSON.stringify({ body: { model: 'deepseek-v4.1-flash-1214', messages: [] } })
});
assert.equal(rejectedRes.status, 502);
assert.equal((await rejectedRes.json()).error.code, 'UPSTREAM_AUTH_ERROR');

const xhr = new sandbox.XMLHttpRequest();
xhr.open('POST', '/api/ai-proxy', true);
xhr.withCredentials = true;
xhr.setRequestHeader('content-type', 'application/json');
xhr.setRequestHeader('x-custom-ignored', 'nope');
xhr.send(JSON.stringify({ body: { model: 'deepseek-v4.1-flash-1214', requestProfile: 'document', messages: [] } }));
assert.equal(xhr.opened.url, 'https://api.cosmosin.io/v1/chat/completions');
assert.equal(xhr.withCredentials, false);
assert.equal(xhr._headers.authorization, 'Bearer sk-test-user-key-999');
assert.equal(xhr._headers['x-custom-ignored'], undefined);
assert.equal(JSON.parse(xhr.sent).requestProfile, undefined);
assert.equal(xhr.getResponseHeader('x-mile-transport'), 'mitigasi-direct-cosmos');
xhr._status = 401;
assert.equal(xhr.status, 502);
assert.equal(JSON.parse(xhr.responseText).error.code, 'UPSTREAM_AUTH_ERROR');

console.log('PASS mitigasi-mode: static HTML, worker routing, protected routes intact, and direct CosmosHub fetch/XHR bridge verified');
