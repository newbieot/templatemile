(() => {
  'use strict';

  const COSMOS_ENDPOINT = 'https://api.cosmosin.io/v1/chat/completions';
  const STORAGE_KEY = 'mile_mitigasi_cosmos_key_v1';
  const TRANSPORT_LABEL = 'mitigasi-direct-cosmos';
  let memoryApiKey = '';

  function readStoredApiKey() {
    try {
      const stored = String(window.localStorage.getItem(STORAGE_KEY) || '').trim();
      if (stored) {
        memoryApiKey = stored;
        return stored;
      }
    } catch (_) {}
    return memoryApiKey;
  }

  function writeStoredApiKey(value) {
    const cleaned = String(value || '').trim();
    memoryApiKey = cleaned;
    try {
      if (cleaned) window.localStorage.setItem(STORAGE_KEY, cleaned);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return cleaned;
  }

  function jsonResponse(data, status = 200, extraHeaders = {}) {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        ...extraHeaders
      }
    });
  }

  function resolvePathname(input) {
    try {
      const raw = typeof input === 'string'
        ? input
        : (input && typeof input === 'object' && 'url' in input ? input.url : String(input || ''));
      const base = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null')
        ? window.location.origin
        : 'https://mile.posnew.com';
      const parsed = new URL(raw, base);
      if (parsed.origin !== base) return '';
      return parsed.pathname;
    } catch (_) {
      return '';
    }
  }

  function unwrapProxyPayload(rawBody) {
    let parsed = {};
    if (typeof rawBody === 'string') {
      parsed = JSON.parse(rawBody || '{}');
    } else if (rawBody && typeof rawBody === 'object') {
      parsed = rawBody;
    }
    const inner = parsed && typeof parsed.body === 'object' && !Array.isArray(parsed.body)
      ? { ...parsed.body }
      : null;
    if (!inner) return null;
    delete inner.requestProfile;
    return JSON.stringify(inner);
  }

  function missingKeyPayload() {
    return {
      error: {
        message: 'Masukkan CosmosHub API Key pada panel Mode Mitigasi di bagian atas halaman terlebih dahulu untuk memproses PDF/AI.',
        source: 'mitigasi-local',
        code: 'MISSING_API_KEY'
      }
    };
  }

  function authRejectedPayload(status) {
    return {
      error: {
        message: `API Key CosmosHub ditolak (HTTP ${status}). Periksa kembali kunci pada panel Mode Mitigasi.`,
        source: 'cosmos',
        code: 'UPSTREAM_AUTH_ERROR',
        upstreamStatus: status
      }
    };
  }

  function focusApiKeyInput(message) {
    const input = document.getElementById('mitigasiApiKey');
    const feedback = document.getElementById('mitigasiKeyFeedback');
    if (feedback && message) {
      feedback.hidden = false;
      feedback.classList.add('is-error');
      feedback.textContent = message;
    }
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      try { input.focus(); } catch (_) {}
    }
  }

  function buildHealthData() {
    const hasKey = Boolean(readStoredApiKey());
    return {
      ok: true,
      service: 'mile-mitigasi-direct',
      version: 'mitigasi-direct-20261214',
      cosmosConfigured: hasKey,
      firebaseConfigured: true,
      sessionConfigured: true,
      metricsConfigured: false,
      betaImagesConfigured: false,
      serverSideGate: true,
      mitigationMode: true
    };
  }

  const nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;

  if (nativeFetch) {
    window.fetch = async function mitigasiFetch(input, init = undefined) {
      const pathname = resolvePathname(input);
      if (!pathname || !pathname.startsWith('/api/')) {
        return nativeFetch(input, init);
      }

      if (pathname === '/api/health') {
        return jsonResponse(buildHealthData(), 200);
      }

      if (pathname === '/api/auth/me') {
        return jsonResponse({
          authenticated: true,
          mitigationMode: true,
          user: { email: 'Mode Mitigasi (Tanpa Login)' }
        }, 200);
      }

      if (pathname === '/api/metrics/ai') {
        return jsonResponse({ ok: true, logged: false, mitigationMode: true }, 200);
      }

      if (pathname === '/api/beta/images/cleanup') {
        return jsonResponse({ ok: true, deleted: 0, mitigationMode: true }, 200);
      }

      if (pathname === '/api/camera/batches') {
        return jsonResponse({ ok: true, batches: [], mitigationMode: true }, 200);
      }

      if (pathname.startsWith('/api/camera/batch/')) {
        return jsonResponse({ ok: true, mitigationMode: true }, 200);
      }

      if (pathname === '/api/ai-proxy') {
        const apiKey = readStoredApiKey();
        if (!apiKey) {
          const payload = missingKeyPayload();
          focusApiKeyInput(payload.error.message);
          return jsonResponse(payload, 503, { 'x-mile-transport': TRANSPORT_LABEL });
        }

        let unwrappedBody;
        try {
          const rawBody = init && 'body' in init
            ? init.body
            : (input && typeof input === 'object' && typeof input.text === 'function' ? await input.text() : '{}');
          unwrappedBody = unwrapProxyPayload(rawBody);
        } catch (_) {
          return jsonResponse({ error: { message: 'Body permintaan AI tidak valid.' } }, 400, { 'x-mile-transport': TRANSPORT_LABEL });
        }

        if (!unwrappedBody) {
          return jsonResponse({ error: { message: 'Payload AI tidak valid.' } }, 400, { 'x-mile-transport': TRANSPORT_LABEL });
        }

        const startedAt = Date.now();
        const upstream = await nativeFetch(COSMOS_ENDPOINT, {
          method: 'POST',
          credentials: 'omit',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json',
            authorization: `Bearer ${apiKey}`
          },
          body: unwrappedBody,
          signal: init?.signal
        });

        const elapsedMs = Math.max(0, Date.now() - startedAt);
        const extraHeaders = {
          'x-mile-transport': TRANSPORT_LABEL,
          'x-mile-upstream-ms': String(elapsedMs)
        };
        const requestId = upstream.headers?.get?.('x-request-id') || upstream.headers?.get?.('request-id') || '';
        if (requestId) extraHeaders['x-mile-request-id'] = requestId;

        if (upstream.status === 401 || upstream.status === 403) {
          const payload = authRejectedPayload(upstream.status);
          focusApiKeyInput(payload.error.message);
          return jsonResponse(payload, 502, extraHeaders);
        }

        const text = await upstream.text();
        return new Response(text, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: {
            'content-type': upstream.headers?.get?.('content-type') || 'application/json; charset=utf-8',
            ...extraHeaders
          }
        });
      }

      return jsonResponse({ error: { message: 'Endpoint server tidak aktif pada Mode Mitigasi.' } }, 503);
    };
  }

  function installXhrBridge(XHR) {
    if (!XHR || !XHR.prototype || XHR.prototype.__mileMitigasiInstalled) return;
    const proto = XHR.prototype;
    const origOpen = proto.open;
    const origSend = proto.send;
    const origSetRequestHeader = proto.setRequestHeader;
    const origGetResponseHeader = proto.getResponseHeader;
    const withCredDesc = Object.getOwnPropertyDescriptor(proto, 'withCredentials');
    const statusDesc = Object.getOwnPropertyDescriptor(proto, 'status');
    const responseTextDesc = Object.getOwnPropertyDescriptor(proto, 'responseText');

    proto.open = function mitigasiOpen(method, url, ...rest) {
      const pathname = resolvePathname(url);
      if (pathname === '/api/ai-proxy') {
        this._mileMitigasiProxy = true;
        this._mileMitigasiStartedAt = Date.now();
        this._mileMitigasiSynthetic = null;
        return origOpen.call(this, method, COSMOS_ENDPOINT, ...rest);
      }
      this._mileMitigasiProxy = false;
      this._mileMitigasiSynthetic = null;
      return origOpen.call(this, method, url, ...rest);
    };

    if (withCredDesc && withCredDesc.set) {
      Object.defineProperty(proto, 'withCredentials', {
        configurable: true,
        enumerable: true,
        get() {
          if (this._mileMitigasiProxy) return false;
          return withCredDesc.get ? withCredDesc.get.call(this) : false;
        },
        set(value) {
          if (this._mileMitigasiProxy) {
            withCredDesc.set.call(this, false);
            return;
          }
          withCredDesc.set.call(this, value);
        }
      });
    }

    proto.setRequestHeader = function mitigasiSetHeader(name, value) {
      if (this._mileMitigasiProxy) {
        const lower = String(name || '').toLowerCase();
        if (lower !== 'content-type' && lower !== 'accept') return;
      }
      return origSetRequestHeader.call(this, name, value);
    };

    proto.getResponseHeader = function mitigasiGetHeader(name) {
      if (this._mileMitigasiProxy) {
        const lower = String(name || '').toLowerCase();
        if (lower === 'x-mile-transport') return TRANSPORT_LABEL;
        if (lower === 'x-mile-upstream-ms') return String(Math.max(0, Date.now() - (this._mileMitigasiStartedAt || Date.now())));
        if (this._mileMitigasiSynthetic) {
          return this._mileMitigasiSynthetic.headers[lower] || null;
        }
        if (lower === 'x-mile-request-id') {
          return origGetResponseHeader.call(this, 'x-request-id') || origGetResponseHeader.call(this, 'request-id') || null;
        }
      }
      return origGetResponseHeader.call(this, name);
    };

    if (statusDesc && statusDesc.get) {
      Object.defineProperty(proto, 'status', {
        configurable: true,
        enumerable: true,
        get() {
          if (this._mileMitigasiSynthetic) return this._mileMitigasiSynthetic.status;
          const nativeStatus = statusDesc.get.call(this);
          if (this._mileMitigasiProxy && (nativeStatus === 401 || nativeStatus === 403)) return 502;
          return nativeStatus;
        }
      });
    }

    if (responseTextDesc && responseTextDesc.get) {
      Object.defineProperty(proto, 'responseText', {
        configurable: true,
        enumerable: true,
        get() {
          if (this._mileMitigasiSynthetic) return this._mileMitigasiSynthetic.body;
          if (this._mileMitigasiProxy && statusDesc && statusDesc.get) {
            const nativeStatus = statusDesc.get.call(this);
            if (nativeStatus === 401 || nativeStatus === 403) {
              const payload = authRejectedPayload(nativeStatus);
              focusApiKeyInput(payload.error.message);
              return JSON.stringify(payload);
            }
          }
          return responseTextDesc.get.call(this);
        }
      });
    }

    proto.send = function mitigasiSend(body) {
      if (!this._mileMitigasiProxy) {
        return origSend.call(this, body);
      }

      this._mileMitigasiStartedAt = Date.now();
      const apiKey = readStoredApiKey();
      if (!apiKey) {
        const payload = missingKeyPayload();
        focusApiKeyInput(payload.error.message);
        this._mileMitigasiSynthetic = {
          status: 503,
          body: JSON.stringify(payload),
          headers: { 'content-type': 'application/json; charset=utf-8' }
        };
        window.setTimeout(() => {
          if (typeof this.onreadystatechange === 'function') this.onreadystatechange();
          if (typeof this.onload === 'function') this.onload();
        }, 0);
        return;
      }

      let unwrappedBody;
      try {
        unwrappedBody = unwrapProxyPayload(body);
      } catch (_) {
        unwrappedBody = null;
      }
      if (!unwrappedBody) {
        this._mileMitigasiSynthetic = {
          status: 400,
          body: JSON.stringify({ error: { message: 'Payload permintaan AI tidak valid.' } }),
          headers: { 'content-type': 'application/json; charset=utf-8' }
        };
        window.setTimeout(() => {
          if (typeof this.onreadystatechange === 'function') this.onreadystatechange();
          if (typeof this.onload === 'function') this.onload();
        }, 0);
        return;
      }

      if (withCredDesc && withCredDesc.set) {
        try { withCredDesc.set.call(this, false); } catch (_) {}
      }
      origSetRequestHeader.call(this, 'authorization', `Bearer ${apiKey}`);
      return origSend.call(this, unwrappedBody);
    };

    proto.__mileMitigasiInstalled = true;
  }

  installXhrBridge(window.XMLHttpRequest);

  function syncMitigasiUi(feedbackText = '', isError = false) {
    const key = readStoredApiKey();
    const hasKey = Boolean(key);
    const badge = document.getElementById('mitigasiStatusBadge');
    const clearBtn = document.getElementById('mitigasiClearKey');
    const feedback = document.getElementById('mitigasiKeyFeedback');
    const input = document.getElementById('mitigasiApiKey');
    const aiConfigStatus = document.getElementById('aiConfigStatus');

    if (badge) {
      badge.classList.toggle('is-ready', hasKey);
      badge.textContent = hasKey
        ? '✓ Excel/CSV & AI PDF siap (langsung ke CosmosHub)'
        : 'Excel/CSV siap · AI PDF menunggu API Key';
    }
    if (clearBtn) {
      clearBtn.disabled = !hasKey;
    }
    if (input && !input.value && hasKey) {
      input.value = key;
    }
    if (aiConfigStatus) {
      aiConfigStatus.dataset.healthChecked = 'true';
      aiConfigStatus.classList.toggle('is-ready', hasKey);
      aiConfigStatus.textContent = hasKey
        ? 'AI siap · Jalur langsung CosmosHub (Mitigasi)'
        : 'Masukkan API Key pada panel Mode Mitigasi';
    }
    if (feedback) {
      if (feedbackText) {
        feedback.hidden = false;
        feedback.classList.toggle('is-error', Boolean(isError));
        feedback.textContent = feedbackText;
      } else {
        feedback.hidden = true;
        feedback.textContent = '';
      }
    }
  }

  function initUi() {
    const form = document.getElementById('mitigasiKeyForm');
    const input = document.getElementById('mitigasiApiKey');
    const toggle = document.getElementById('mitigasiToggleKey');
    const clearBtn = document.getElementById('mitigasiClearKey');

    if (input) {
      input.value = readStoredApiKey();
      input.addEventListener('input', () => {
        input.removeAttribute('aria-invalid');
      });
    }

    toggle?.addEventListener('click', () => {
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      toggle.setAttribute('aria-pressed', showing ? 'false' : 'true');
      toggle.textContent = showing ? 'Lihat' : 'Sembunyikan';
      input.focus();
    });

    form?.addEventListener('submit', event => {
      event.preventDefault();
      const value = String(input?.value || '').trim();
      if (!value) {
        input?.setAttribute('aria-invalid', 'true');
        syncMitigasiUi('Isi CosmosHub API Key terlebih dahulu sebelum menyimpan.', true);
        input?.focus();
        return;
      }
      input?.removeAttribute('aria-invalid');
      writeStoredApiKey(value);
      syncMitigasiUi('API Key tersimpan di browser perangkat ini. Anda sudah bisa memproses PDF via AI atau klik "Tes layanan AI".', false);
    });

    clearBtn?.addEventListener('click', () => {
      writeStoredApiKey('');
      if (input) {
        input.value = '';
        input.type = 'password';
        input.removeAttribute('aria-invalid');
      }
      if (toggle) {
        toggle.setAttribute('aria-pressed', 'false');
        toggle.textContent = 'Lihat';
      }
      syncMitigasiUi('API Key dihapus dari browser perangkat ini. Pemrosesan Excel & CSV tetap dapat digunakan.', false);
    });

    syncMitigasiUi();
  }

  window.__mileMitigasi = Object.freeze({
    COSMOS_ENDPOINT,
    STORAGE_KEY,
    readStoredApiKey,
    writeStoredApiKey,
    unwrapProxyPayload,
    buildHealthData,
    installXhrBridge
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUi, { once: true });
  } else {
    initUi();
  }
})();
