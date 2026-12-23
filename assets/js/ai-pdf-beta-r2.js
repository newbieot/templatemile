/* mile.posnew.com AI PDF/camera runtime — CosmosIn vision models ordered by price */
(() => {
  'use strict';

  const MAX_PDF_BYTES = 80 * 1024 * 1024;
  const MAX_PAGES = 300;
  const IMAGE_PROFILES = {
    auto: { maxSide: 2400, jpegQuality: 0.90, verify: 'smart' },
    fast: { maxSide: 1900, jpegQuality: 0.84, verify: 'none' },
    balanced: { maxSide: 2400, jpegQuality: 0.90, verify: 'smart' },
    accurate: { maxSide: 2800, jpegQuality: 0.93, verify: 'all' }
  };
  const SPEED_PRESETS = {
    medium: { pagesPerRequest: 5, concurrency: 2, verification: 'all', label: 'Sedang' },
    fast: { pagesPerRequest: 15, concurrency: 5, verification: 'none', label: 'Turbo Langsung' },
    custom: { verification: 'smart', label: 'Kustom' }
  };
  const DEFAULT_ACCURACY_MODE = 'auto';
  const DEFAULT_SPEED_PRESET = 'fast';
  const DEFAULT_NETWORK_MODE = 'normal';
  const FIRST_PASS_MAX_SIDE = 1150;
  const AUDIT_MAX_SIDE = 2600;
  const FIRST_PASS_JPEG_QUALITY = 0.72;
  const AUDIT_JPEG_QUALITY = 0.91;
  const MAX_JSON_REPAIR_CHARS = 48000;
  const SMART_CONFIDENCE_THRESHOLD = 0.82;
  const CAMERA_AUDIT_CONFIDENCE_THRESHOLD = 0.65;
  const MAX_RETRIES = 3;
  // Gateway budgets are 120s Gemini / 150s other models. Allow 15s for transport.
  const REQUEST_TIMEOUT_MS = 165 * 1000;
  const GEMINI_REQUEST_TIMEOUT_MS = 135 * 1000;
  const OCR_MODEL_MAX_ATTEMPTS = 2;
  const OCR_RETRY_DELAY_MS = 500;
  const CAMERA_REQUEST_TIMEOUT_MS = 165 * 1000;
  const CAMERA_GEMINI_38_TIMEOUT_MS = 135 * 1000;
  const CAMERA_MODEL_MAX_ATTEMPTS = 1;
  const UPLOAD_STALL_TIMEOUT_MS = 45 * 1000;
  const HEALTH_TIMEOUT_MS = 15 * 1000;
  const STORAGE_KEY = 'mile-ai-config-beta-r2-v10';
  const BETA_UPLOAD_TIMEOUT_MS = 15 * 1000;
  const BETA_PREPARE_CONCURRENCY = 2;
  const BETA_INITIAL_AI_CONCURRENCY = 5;
  const BETA_MAX_AI_CONCURRENCY = 5;
  const GEMINI_MAX_PAGES_PER_REQUEST = 15;
  const GEMINI_MAX_AI_CONCURRENCY = 3;
  const GEMINI_REASONING_EFFORT = 'medium';
  const AUDIT_AI_CONCURRENCY = 2;
  const COSMOS_BASE_URL = 'https://api.cosmosin.io/v1';
  const COSMOS_ENDPOINT = `${COSMOS_BASE_URL}/chat/completions`;
  const COSMOS_MODELS = new Set([
    'subq-savant-1.4',
    'glm-5.3-flash:eco', 'deepseek-v4.1-flash:eco', 'minimax-m3.1-flash:eco',
    'gpt-6-luna', 'qwen3.8-27b', 'gpt-6-luna-fast', 'kimi-k3.2-flash:eco',
    'deepseek-v4.1-flash', 'deepseek-v4.1-flash-1214', 'qwen4-35b-abliterated',
    'hy4-flash', 'glm-5.3-flash', 'minimax-m3:eco', 'gpt-6.1-terra',
    'gemini-3.8-flash', 'minimax-m4:eco', 'deepseek-v4-pro:eco',
    'glm-5.3-flash-abliterated', 'deepseek-v4.1-flash:fenrir', 'gpt-6.1-terra-fast',
    'glm-5.3:eco', 'glm-5.4:eco', 'deepseek-v4.1-flash-abliterated',
    'deepseek-v4.1-flash-abliterated-fast', 'gpt-6.2-sol', 'gemini-4-hydrogen',
    'gemini-helium', 'deepseek-v4.1-flash:netra', 'gpt-6.2-sol-fast',
    'kimi-k3.1-pro:eco', 'gpt-6.3-astra', 'kimi-k3:eco', 'gpt-6.3-astra-fast',
    'kimi-k3.1-pro-abliterated'
  ]);
  const GEMINI_38_MODEL = 'gemini-3.8-flash';
  const MINIMAX_MODEL = 'minimax-m4:eco';
  const DEEPSEEK_MODEL = 'deepseek-v4.1-flash';
  const GPT_LUNA_FAST_MODEL = 'gpt-6-luna-fast';
  const GPT_LUNA_MODEL = 'gpt-6-luna';
  const DEFAULT_MODEL = GPT_LUNA_FAST_MODEL;
  const CAMERA_DEFAULT_MODEL = GPT_LUNA_FAST_MODEL;
  const CAMERA_BATCH_SIZE = 7;
  const CAMERA_AI_CONCURRENCY = 7;
  const CAMERA_DIRECT_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
  // New captures are JPEG <= 120 KB. Older large captures are resized only
  // when needed so a seven-image batch still fits the gateway's JSON limit.
  const CAMERA_DIRECT_BATCH_RAW_BYTES = 20 * 1024 * 1024;
  const PRIMARY_FALLBACK_MODEL = GPT_LUNA_MODEL;
  const CAMERA_FALLBACK_CHAIN = Object.freeze([DEFAULT_MODEL, PRIMARY_FALLBACK_MODEL]);
  const OCR_FALLBACK_CHAIN = CAMERA_FALLBACK_CHAIN;
  const activeControllers = new Set();
  const geminiStructuredOutputUnsupported = new Set();
  const geminiReasoningEffortUnsupported = new Set();
  let cancelled = false;
  const fallbackAnnouncements = new Set();
  let lastSuccessfulTransport = '';
  let stopwatchInterval = 0;
  let stopwatchStartedAt = 0;
  let progressHeartbeatInterval = 0;
  let progressHideTimeout = 0;
  let progressActivityAt = 0;
  let progressWaitingSince = 0;
  let progressActivityLabel = 'Menyiapkan proses';
  let lastHealthLatencyMs = 0;
  let lastHealthCheckedAt = 0;
  let lastHealthConfigured = false;
  let lastBetaImagesConfigured = false;
  let betaRemoteImagesAvailable = false;
  let betaRemoteFallbackAnnounced = false;
  let progressLaneStates = [];

  const $ = id => document.getElementById(id);

  function pageDefaultModel() {
    const configured = String(document.body?.dataset?.pdfDefaultModel || '').trim();
    return COSMOS_MODELS.has(configured) ? configured : DEFAULT_MODEL;
  }

  function isGeminiModel(model) {
    return String(model || '').startsWith('gemini-');
  }

  function rowsResponseFormat(cameraDirect = false) {
    const properties = {
      page: { type: 'integer' },
      nama_penerima: { type: 'string' },
      alamat_penerima: { type: 'string' },
      nomor_hp: { type: 'string' },
      nomor_surat: { type: 'string' },
      di_luar_batam: { type: 'boolean' },
      perlu_dicek_fields: { type: 'array', items: { type: 'string' } }
    };
    const required = Object.keys(properties);
    if (cameraDirect) {
      properties.confidence = { type: 'number', minimum: 0, maximum: 1 };
      required.push('confidence');
    }
    return {
      type: 'json_schema',
      json_schema: {
        name: cameraDirect ? 'mile_camera_rows' : 'mile_document_rows',
        strict: true,
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            rows: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                properties,
                required
              }
            }
          },
          required: ['rows']
        }
      }
    };
  }

  function adaptRequestBodyForModel(body, model, config = {}) {
    const adapted = { ...body, model };
    delete adapted.response_format;
    delete adapted.reasoning_effort;
    if (isGeminiModel(model)) {
      delete adapted.temperature;
      delete adapted.top_p;
      if (!geminiReasoningEffortUnsupported.has(model)) {
        adapted.reasoning_effort = GEMINI_REASONING_EFFORT;
      }
      if (!geminiStructuredOutputUnsupported.has(model)) {
        adapted.response_format = rowsResponseFormat(Boolean(config.cameraDirect));
      }
    } else if (String(model).startsWith('gpt-')) {
      // Reasoning and visible JSON share the completion budget on GPT routes.
      adapted.max_completion_tokens ??= Math.max(4096, (Number(adapted.max_tokens) || 0) + 2048);
      delete adapted.max_tokens;
      delete adapted.temperature;
      delete adapted.top_p;
      adapted.reasoning_effort = 'low';
      adapted.response_format = { type: 'json_object' };
    } else if (String(model).startsWith('deepseek-')) {
      adapted.response_format = { type: 'json_object' };
      adapted.temperature ??= 0;
      adapted.top_p ??= 0.1;
    } else {
      // Other vision routes use the JSON prompt without provider-specific
      // sampling or structured-output parameters.
      delete adapted.temperature;
      delete adapted.top_p;
    }
    return adapted;
  }

  function speedPresetForModel(presetName, model) {
    const preset = SPEED_PRESETS[presetName];
    if (!preset || presetName === 'custom') return preset;
    if (presetName === 'fast' && isGeminiModel(model)) {
      return { ...preset, pagesPerRequest: GEMINI_MAX_PAGES_PER_REQUEST, concurrency: GEMINI_MAX_AI_CONCURRENCY };
    }
    return preset;
  }

  function isCameraDirectMode() {
    return Boolean(document.body?.classList?.contains('camera-mode'));
  }

  function getDestinationMode(options = {}) {
    if (['batam', 'cn23', 'mixed'].includes(options.destinationMode)) return options.destinationMode;
    const coreMode = window.__mileCore?.getDestinationMode?.();
    if (['batam', 'cn23', 'mixed'].includes(coreMode)) return coreMode;
    if (window.__mileCore?.isCn23Mode?.()) return 'cn23';
    const selected = $('destinationMode')?.value;
    return ['cn23', 'mixed'].includes(selected) ? selected : 'batam';
  }

  function isNationalDestinationMode(mode) {
    return mode === 'cn23' || mode === 'mixed';
  }

  async function prepareDestinationData(options = {}) {
    if (!isNationalDestinationMode(getDestinationMode(options))) return;
    if (!window.MilePostalNational?.load) {
      throw new Error('Database kode pos nasional belum tersedia. Muat ulang halaman lalu coba lagi.');
    }
    await window.MilePostalNational.load();
  }

  function showToast(message, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(message, type);
    else window.alert(message);
  }

  function normalizeEndpoint(raw) {
    const value = String(raw || COSMOS_BASE_URL).trim().replace(/\/+$/, '');
    if (value === COSMOS_BASE_URL || value === COSMOS_ENDPOINT) return COSMOS_ENDPOINT;
    throw new Error('Base URL CosmosIn tidak sesuai. Gunakan https://api.cosmosin.io/v1.');
  }

  function getConfig() {
    const cameraDirect = isCameraDirectMode();
    const protocol = 'openai';
    const selectedModel = String($('aiModel')?.value || (cameraDirect ? CAMERA_DEFAULT_MODEL : pageDefaultModel())).trim();
    const model = COSMOS_MODELS.has(selectedModel) ? selectedModel : (cameraDirect ? CAMERA_DEFAULT_MODEL : pageDefaultModel());
    const accuracyMode = IMAGE_PROFILES[$('aiAccuracyMode')?.value] ? $('aiAccuracyMode').value : DEFAULT_ACCURACY_MODE;
    const speedPreset = SPEED_PRESETS[$('aiSpeedPreset')?.value] ? $('aiSpeedPreset').value : DEFAULT_SPEED_PRESET;
    const defaultPreset = speedPresetForModel(DEFAULT_SPEED_PRESET, model);
    const requestedPagesPerRequest = cameraDirect
      ? CAMERA_BATCH_SIZE
      : Math.max(1, Math.min(15, Number($('aiPagesPerRequest')?.value || defaultPreset.pagesPerRequest)));
    const requestedConcurrency = cameraDirect
      ? CAMERA_AI_CONCURRENCY
      : Math.max(1, Math.min(BETA_MAX_AI_CONCURRENCY, Number($('aiConcurrency')?.value || defaultPreset.concurrency)));
    const selectedNetworkMode = ['auto', 'unstable', 'normal'].includes($('aiNetworkMode')?.value) ? $('aiNetworkMode').value : DEFAULT_NETWORK_MODE;
    const networkMode = cameraDirect ? 'normal' : selectedNetworkMode;
    const networkProfile = resolveNetworkProfile(networkMode);
    const modelMaxPagesPerRequest = !cameraDirect && isGeminiModel(model) ? GEMINI_MAX_PAGES_PER_REQUEST : Infinity;
    const modelMaxConcurrency = !cameraDirect && isGeminiModel(model) ? GEMINI_MAX_AI_CONCURRENCY : Infinity;
    const pagesPerRequest = Math.min(requestedPagesPerRequest, networkProfile.maxPagesPerRequest, modelMaxPagesPerRequest);
    const concurrency = cameraDirect ? CAMERA_AI_CONCURRENCY : Math.min(requestedConcurrency, networkProfile.maxConcurrency, modelMaxConcurrency);
    const verificationPolicy = cameraDirect ? 'low-confidence' : (SPEED_PRESETS[speedPreset]?.verification || 'smart');
    if (!COSMOS_MODELS.has(model)) throw new Error('Model tidak tersedia pada daftar model vision CosmosHub yang diizinkan.');
    return {
      provider: 'cosmoshub', protocol, model, accuracyMode, speedPreset, verificationPolicy,
      pagesPerRequest, concurrency, requestedPagesPerRequest, requestedConcurrency,
      networkMode, networkProfile, cameraDirect, destinationMode: getDestinationMode()
    };
  }

  function connectionSignals() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const browserOnline = navigator.onLine !== false;
    return {
      // navigator.onLine hanya mencerminkan indikator jaringan browser/OS. Pada
      // beberapa PC lama dengan LAN nilainya dapat false meski server terjangkau.
      online: browserOnline || lastHealthConfigured,
      browserOnline,
      available: Boolean(connection),
      saveData: Boolean(connection?.saveData),
      effectiveType: String(connection?.effectiveType || '').toLowerCase(),
      downlink: Number(connection?.downlink || 0),
      rtt: Number(connection?.rtt || 0)
    };
  }

  function resolveNetworkProfile(mode = DEFAULT_NETWORK_MODE) {
    const signals = connectionSignals();
    const profiles = {
      unstable: {
        key: 'unstable', label: 'Hemat data', maxPagesPerRequest: 4, maxConcurrency: 1,
        maxImageSide: 1850, jpegQuality: 0.80
      },
      balanced: {
        key: 'balanced', label: 'Adaptif aman', maxPagesPerRequest: 6, maxConcurrency: 2,
        maxImageSide: 2150, jpegQuality: 0.85
      },
      normal: {
        key: 'normal', label: 'Turbo langsung', maxPagesPerRequest: 15, maxConcurrency: BETA_MAX_AI_CONCURRENCY,
        maxImageSide: Infinity, jpegQuality: 1
      }
    };

    if (mode === 'unstable') return profiles.unstable;
    if (mode === 'normal') return profiles.normal;

    const clearlySlow = signals.saveData ||
      ['slow-2g', '2g', '3g'].includes(signals.effectiveType) ||
      (signals.downlink > 0 && signals.downlink < 2) ||
      signals.rtt >= 650 ||
      lastHealthLatencyMs >= 1400;
    if (clearlySlow) return profiles.unstable;

    const clearlyFast = signals.available &&
      ['4g', '5g'].includes(signals.effectiveType) &&
      (!signals.downlink || signals.downlink >= 5) &&
      (!signals.rtt || signals.rtt < 350) &&
      (!lastHealthLatencyMs || lastHealthLatencyMs < 700);
    if (clearlyFast) return profiles.normal;

    // Firefox desktop belum menyediakan Network Information API. Dalam kondisi
    // itu Auto memilih profil paling aman; pengguna berkoneksi cepat tetap dapat
    // memilih profil R2 aman. Mode Normal tetap menjadi jalur Turbo langsung.
    if (!signals.available) return profiles.unstable;
    return profiles.balanced;
  }

  function saveNonSecretConfig() {
    if (isCameraDirectMode()) {
      refreshConfigStatus();
      return;
    }
    try {
      const cfg = {
        accuracyMode: $('aiAccuracyMode')?.value || DEFAULT_ACCURACY_MODE,
        networkMode: $('aiNetworkMode')?.value || DEFAULT_NETWORK_MODE,
        speedPreset: $('aiSpeedPreset')?.value || DEFAULT_SPEED_PRESET,
        pagesPerRequest: $('aiPagesPerRequest')?.value || String(SPEED_PRESETS[DEFAULT_SPEED_PRESET].pagesPerRequest),
        concurrency: $('aiConcurrency')?.value || String(SPEED_PRESETS[DEFAULT_SPEED_PRESET].concurrency)
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
    refreshConfigStatus();
  }

  function loadNonSecretConfig() {
    if (isCameraDirectMode()) {
      if ($('aiModel')) $('aiModel').value = CAMERA_DEFAULT_MODEL;
      if ($('aiAccuracyMode')) $('aiAccuracyMode').value = DEFAULT_ACCURACY_MODE;
      if ($('aiNetworkMode')) $('aiNetworkMode').value = 'normal';
      if ($('aiSpeedPreset')) $('aiSpeedPreset').value = 'fast';
      if ($('aiPagesPerRequest')) $('aiPagesPerRequest').value = String(CAMERA_BATCH_SIZE);
      if ($('aiConcurrency')) $('aiConcurrency').value = String(CAMERA_AI_CONCURRENCY);
      return;
    }
    // Removed model choices from old sessions return to the current page default.
    if ($('aiModel')) $('aiModel').value = pageDefaultModel();
    try {
      // Hapus konfigurasi lama agar mode Auto/Hemat data tidak terbawa sebagai default.
      ['mile-ai-config-v11','mile-ai-config-v12','mile-ai-config-v13','mile-ai-config-v14','mile-ai-config-v15','mile-ai-config-v16','mile-ai-config-v16-4','mile-ai-config-v16-5','mile-ai-config-v16-6','mile-ai-config-v16-9','mile-ai-config-v16-10','mile-ai-config-v16-11','mile-ai-config-v16-12','mile-ai-config-v16-13','mile-ai-config-v16-14','mile-ai-config-v16-15','mile-ai-config-v16-16','mile-ai-config-beta-r2-v3','mile-ai-config-beta-r2-v4','mile-ai-config-beta-r2-v5','mile-ai-config-beta-r2-v6','mile-ai-config-beta-r2-v7','mile-ai-config-beta-r2-v8','mile-ai-config-beta-r2-v9'].forEach(key => sessionStorage.removeItem(key));
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if ($('aiAccuracyMode')) $('aiAccuracyMode').value = DEFAULT_ACCURACY_MODE;
        if ($('aiNetworkMode')) $('aiNetworkMode').value = DEFAULT_NETWORK_MODE;
        if ($('aiSpeedPreset')) $('aiSpeedPreset').value = DEFAULT_SPEED_PRESET;
        applySpeedPreset(DEFAULT_SPEED_PRESET, false);
        return;
      }
      const cfg = JSON.parse(raw);
      if ($('aiAccuracyMode') && IMAGE_PROFILES[cfg.accuracyMode]) $('aiAccuracyMode').value = cfg.accuracyMode;
      if ($('aiNetworkMode') && ['auto', 'unstable', 'normal'].includes(cfg.networkMode)) $('aiNetworkMode').value = cfg.networkMode;
      if ($('aiSpeedPreset') && SPEED_PRESETS[cfg.speedPreset]) $('aiSpeedPreset').value = cfg.speedPreset;
      if ($('aiPagesPerRequest') && cfg.pagesPerRequest) $('aiPagesPerRequest').value = String(cfg.pagesPerRequest);
      if ($('aiConcurrency') && cfg.concurrency) $('aiConcurrency').value = String(cfg.concurrency);
    } catch (_) {}
  }

  function applySpeedPreset(presetName, persist = true) {
    const model = String($('aiModel')?.value || pageDefaultModel()).trim();
    const preset = speedPresetForModel(presetName, model);
    if (!preset || presetName === 'custom') return;
    if ($('aiPagesPerRequest')) $('aiPagesPerRequest').value = String(preset.pagesPerRequest);
    if ($('aiConcurrency')) $('aiConcurrency').value = String(preset.concurrency);
    if ($('aiSpeedPreset')) $('aiSpeedPreset').value = presetName;
    updateSpeedPresetHint();
    if (persist) saveNonSecretConfig();
  }

  function updateSpeedPresetHint() {
    const hint = $('aiSpeedPresetHint');
    if (!hint) return;
    const presetName = $('aiSpeedPreset')?.value || DEFAULT_SPEED_PRESET;
    if (isCameraDirectMode()) {
      hint.textContent = `Mode Kamera: ${CAMERA_BATCH_SIZE} gambar per permintaan, hingga ${CAMERA_AI_CONCURRENCY} permintaan paralel. Audit hanya untuk hasil dengan keyakinan rendah atau data utama tidak terbaca.`;
      return;
    }
    const descriptions = {
      medium: '5 halaman × 2 jalur, audit kedua untuk semua kelompok. Paling aman untuk scan sulit.',
      fast: isGeminiModel($('aiModel')?.value)
        ? 'Mode Gemini akurat: 15 halaman × 3 jalur dengan reasoning medium.'
        : 'Mode OCR: maksimal 15 halaman × 5 jalur.',
      custom: 'Nilai halaman dan paralel diatur manual. Audit kedua dijalankan secara adaptif.'
    };
    hint.textContent = descriptions[presetName] || descriptions.custom;
  }

  function updateNetworkModeHint() {
    const hint = $('aiNetworkModeHint');
    if (!hint) return;
    if (isCameraDirectMode()) {
      hint.textContent = 'Jalur Kamera Direct aktif: gambar dikirim sebagai base64 melalui Secure Gateway dan tidak pernah diunggah ke R2.';
      return;
    }
    const mode = $('aiNetworkMode')?.value || DEFAULT_NETWORK_MODE;
    const profile = resolveNetworkProfile(mode);
    const signals = connectionSignals();
    const connectionNote = signals.online ? '' : ' Status LAN belum dapat dipastikan; aplikasi tetap akan mencoba server.';
    const descriptions = {
      auto: `Profil aktif: ${profile.label}, maksimal ${profile.maxPagesPerRequest} halaman × ${profile.maxConcurrency} jalur. Pilih mode ini hanya bila ingin sistem membatasi proses berdasarkan kualitas koneksi.`,
      unstable: 'Hemat data aktif: maksimal 4 halaman × 1 jalur, gambar diperkecil, dan retry otomatis diprioritaskan.',
      normal: 'Gambar 1150 px disiapkan maksimal 2 bersamaan dan dikirim langsung. Profil Gemini memakai maksimal 15 halaman × 3 jalur; model lain maksimal 15 halaman × 5 jalur.',
    };
    hint.textContent = `${descriptions[mode] || descriptions.auto}${connectionNote}`;
  }

  function markSpeedPresetCustom() {
    const pages = Number($('aiPagesPerRequest')?.value || 0);
    const concurrency = Number($('aiConcurrency')?.value || 0);
    const exact = Object.entries(SPEED_PRESETS).find(([name, preset]) =>
      name !== 'custom' && preset.pagesPerRequest === pages && preset.concurrency === concurrency
    );
    if ($('aiSpeedPreset')) $('aiSpeedPreset').value = exact?.[0] || 'custom';
    updateSpeedPresetHint();
    saveNonSecretConfig();
  }

  function refreshConfigStatus() {
    const status = $('aiConfigStatus');
    if (!status || status.dataset.healthChecked === 'true') return;
    status.classList.remove('is-ready');
    status.textContent = 'Memeriksa layanan…';
  }

  async function checkServerConfiguration({ showFeedback = false } = {}) {
    const status = $('aiConfigStatus');
    if (lastHealthConfigured && Date.now() - lastHealthCheckedAt < 60 * 1000) {
      updateNetworkModeHint();
      return true;
    }
    const controller = new AbortController();
    const startedAt = performance.now();
    let healthTimedOut = false;
    const timeout = window.setTimeout(() => {
      healthTimedOut = true;
      controller.abort();
    }, HEALTH_TIMEOUT_MS);
    activeControllers.add(controller);
    try {
      const response = await fetch('/api/health', {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal
      });
      lastHealthLatencyMs = Math.max(1, performance.now() - startedAt);
      const data = await response.json();
      const configured = Boolean(response.ok && data?.cosmosConfigured && data?.firebaseConfigured && data?.sessionConfigured && data?.serverSideGate);
      lastHealthCheckedAt = Date.now();
      lastHealthConfigured = configured;
      lastBetaImagesConfigured = Boolean(configured && data?.betaImagesConfigured);
      if (status) {
        status.dataset.healthChecked = 'true';
        status.classList.toggle('is-ready', configured);
        status.textContent = configured
          ? (data?.betaImagesConfigured
              ? 'AI siap · Mode ringan aktif'
              : 'AI siap · Mode ringan memakai jalur cadangan')
          : 'Konfigurasi server belum lengkap';
      }
      if (!configured && showFeedback) {
        setFeedback('Konfigurasi Secure Gateway belum lengkap. Pastikan COSMOS_API_KEY, FIREBASE_WEB_API_KEY, dan MILE_SESSION_SECRET tersedia di Cloudflare Variables and Secrets, lalu deploy ulang.', 'error');
      }
      updateNetworkModeHint();
      return configured;
    } catch (error) {
      lastHealthLatencyMs = Math.max(1, performance.now() - startedAt);
      lastHealthConfigured = false;
      lastBetaImagesConfigured = false;
      if (status) {
        status.dataset.healthChecked = 'true';
        status.classList.remove('is-ready');
        status.textContent = 'Server belum terhubung';
      }
      if (showFeedback) {
        const message = healthTimedOut || error?.name === 'AbortError'
          ? 'Pemeriksaan server melewati 15 detik. Koneksi sedang sangat lambat atau terputus; coba lagi setelah sinyal membaik.'
          : 'Server tidak dapat dijangkau. Periksa koneksi internet lalu coba lagi.';
        setFeedback(message, 'error');
      }
      updateNetworkModeHint();
      return false;
    } finally {
      window.clearTimeout(timeout);
      activeControllers.delete(controller);
    }
  }

  function setFeedback(message, type = 'info') {
    const box = $('aiConfigFeedback');
    if (!box) return;
    box.hidden = !message;
    box.className = `ai-config-feedback${type === 'success' ? ' is-success' : type === 'error' ? ' is-error' : ''}`;
    box.textContent = message || '';
  }

  function setProgress(percent, step, message, usage = '') {
    const modal = $('aiProgressModal');
    if (modal) modal.style.display = 'flex';
    const safe = Math.max(0, Math.min(100, Math.round(percent)));
    if ($('aiProgressBar')) $('aiProgressBar').style.width = `${safe}%`;
    if ($('aiProgressPercent')) $('aiProgressPercent').textContent = `${safe}%`;
    if ($('aiProgressStep')) $('aiProgressStep').textContent = step || 'Memproses PDF';
    if ($('aiProgressMessage')) $('aiProgressMessage').textContent = message || '';
    if ($('aiProgressUsage')) $('aiProgressUsage').textContent = usage || 'Token akan tampil setelah respons';
  }

  function markProgressActivity(label, { waiting = false } = {}) {
    progressActivityAt = performance.now();
    progressActivityLabel = label || 'Proses berjalan';
    progressWaitingSince = waiting ? (progressWaitingSince || performance.now()) : 0;
    if ($('aiProgressActivity')) $('aiProgressActivity').textContent = progressActivityLabel;
  }

  function setTransferProgress(percent, label, { waiting = false, error = false } = {}) {
    const safe = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    const track = $('aiTransferBar')?.parentElement;
    if ($('aiTransferBar')) $('aiTransferBar').style.width = `${safe}%`;
    if ($('aiTransferPercent')) $('aiTransferPercent').textContent = waiting ? 'AI bekerja' : `${safe}%`;
    if ($('aiTransferStatus')) $('aiTransferStatus').textContent = label || 'Menunggu pengiriman';
    track?.classList.toggle('is-waiting', waiting);
    track?.classList.toggle('is-error', error);
    markProgressActivity(label, { waiting });
  }

  function setProgressStats({ renderedPages, totalPages, completedChunks, totalChunks } = {}) {
    if ($('aiProgressPages') && Number.isFinite(renderedPages) && Number.isFinite(totalPages)) {
      $('aiProgressPages').textContent = `${renderedPages}/${totalPages}`;
    }
    if ($('aiProgressChunks') && Number.isFinite(completedChunks) && Number.isFinite(totalChunks)) {
      $('aiProgressChunks').textContent = `${completedChunks}/${totalChunks}`;
    }
  }

  function shortModelLabel(model) {
    if (model === GPT_LUNA_FAST_MODEL) return 'GPT-6 Luna Fast';
    if (model === GPT_LUNA_MODEL) return 'GPT-6 Luna';
    if (model === MINIMAX_MODEL) return 'MiniMax M4 Eco';
    if (model === GEMINI_38_MODEL) return 'Gemini 3.8';
    if (model === 'gemini-4-hydrogen') return 'Gemini 4 Hydrogen';
    if (model === 'gemini-helium') return 'Gemini Helium';
    if (model === DEEPSEEK_MODEL) return 'DeepSeek V4.1 Flash';
    if (model === 'deepseek-v4.1-flash-1214') return 'DeepSeek V4.1 Flash 1214';
    if (model === 'deepseek-v4.1-flash:fenrir') return 'DeepSeek V4.1 Flash Fenrir';
    if (model === 'deepseek-v4.1-flash:eco') return 'DeepSeek V4.1 Flash Eco';
    if (model === 'deepseek-v4.1-flash:netra') return 'DeepSeek V4.1 Flash Netra';
    if (model === 'deepseek-v4.1-flash-abliterated') return 'DeepSeek V4.1 Flash Abliterated';
    if (model === 'deepseek-v4.1-flash-abliterated-fast') return 'DeepSeek V4.1 Flash Abliterated Fast';
    if (model === 'deepseek-v4-pro:eco') return 'DeepSeek V4 Pro Eco';
    if (model === 'subq-savant-1.4') return 'SubQ Savant 1.4';
    return String(model || 'AI');
  }

  function activeLaneStatus(now = performance.now()) {
    return progressLaneStates
      .filter(state => state?.active)
      .slice(0, BETA_MAX_AI_CONCURRENCY)
      .map(state => {
        const since = state.waitingSince || state.startedAt || now;
        const elapsed = formatDuration((now - since) / 1000);
        const model = state.model ? ` · ${shortModelLabel(state.model)}` : '';
        return `H${state.start}–${state.end}${model} · ${state.phase} · ${elapsed}`;
      })
      .join(' | ');
  }

  function refreshProgressHeartbeat() {
    const signals = connectionSignals();
    const networkNode = $('aiProgressNetwork');
    if (networkNode) {
      const mode = $('aiNetworkMode')?.value || DEFAULT_NETWORK_MODE;
      const profile = resolveNetworkProfile(mode);
      networkNode.textContent = signals.online ? profile.label : 'Memeriksa server';
      networkNode.classList.remove('is-offline');
    }

    const activityNode = $('aiProgressActivity');
    if (!activityNode) return;
    if (!signals.online) {
      activityNode.textContent = 'Status LAN belum pasti · proses tetap mencoba server';
      return;
    }
    const lanes = activeLaneStatus();
    if (lanes) {
      activityNode.textContent = `Jalur aktif: ${lanes}`;
      return;
    }
    if (progressWaitingSince) {
      activityNode.textContent = `AI masih bekerja · ${formatDuration((performance.now() - progressWaitingSince) / 1000)}`;
      return;
    }
    const age = progressActivityAt ? (performance.now() - progressActivityAt) / 1000 : 0;
    activityNode.textContent = age < 2 ? progressActivityLabel : `${progressActivityLabel} · ${formatDuration(age)} lalu`;
  }

  function startProgressHeartbeat() {
    window.clearInterval(progressHeartbeatInterval);
    progressActivityAt = performance.now();
    progressWaitingSince = 0;
    refreshProgressHeartbeat();
    progressHeartbeatInterval = window.setInterval(refreshProgressHeartbeat, 1000);
  }

  function stopProgressHeartbeat() {
    window.clearInterval(progressHeartbeatInterval);
    progressHeartbeatInterval = 0;
    progressWaitingSince = 0;
    progressLaneStates = [];
  }

  function hideProgress() {
    window.clearTimeout(progressHideTimeout);
    progressHideTimeout = 0;
    const modal = $('aiProgressModal');
    if (modal) modal.style.display = 'none';
    stopProgressHeartbeat();
  }

  function formatUsage(total) {
    if (!total || (!total.input && !total.output)) return 'Usage token tidak diberikan provider';
    return `Input ${Number(total.input || 0).toLocaleString('id-ID')} · Output ${Number(total.output || 0).toLocaleString('id-ID')} token`;
  }

  function formatDuration(seconds) {
    const value = Math.max(0, Math.round(Number(seconds) || 0));
    if (value < 60) return `${value} detik`;
    const minutes = Math.floor(value / 60);
    const rest = value % 60;
    return rest ? `${minutes} menit ${rest} detik` : `${minutes} menit`;
  }

  function formatBytes(bytes) {
    const value = Math.max(0, Number(bytes) || 0);
    if (value < 1024) return `${Math.round(value)} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`;
    return `${(value / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
  }

  function formatPreciseDuration(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    if (value < 60) return `${value.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} detik`;
    const minutes = Math.floor(value / 60);
    const rest = value - minutes * 60;
    return `${minutes} menit ${rest.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} detik`;
  }

  function formatStopwatch(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const rest = value - minutes * 60;
    const secondsText = rest.toFixed(1).padStart(4, '0');
    return `${String(minutes).padStart(2, '0')}:${secondsText}`;
  }

  function updateStopwatch(seconds, totalRows = 0) {
    if ($('aiElapsedTime')) $('aiElapsedTime').textContent = formatStopwatch(seconds);
    if ($('aiElapsedRate')) {
      $('aiElapsedRate').textContent = totalRows > 0
        ? `${(seconds / totalRows).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} detik per data`
        : 'Rata-rata per data dihitung setelah proses selesai';
    }
  }

  function startStopwatch(startedAt) {
    window.clearTimeout(progressHideTimeout);
    progressHideTimeout = 0;
    window.clearInterval(stopwatchInterval);
    stopwatchStartedAt = startedAt;
    updateStopwatch(0, 0);
    startProgressHeartbeat();
    stopwatchInterval = window.setInterval(() => {
      if (!stopwatchStartedAt) return;
      updateStopwatch((performance.now() - stopwatchStartedAt) / 1000, 0);
    }, 500);
  }

  function stopStopwatch(elapsedSeconds, totalRows = 0) {
    window.clearInterval(stopwatchInterval);
    stopwatchInterval = 0;
    stopwatchStartedAt = 0;
    updateStopwatch(elapsedSeconds, totalRows);
    stopProgressHeartbeat();
  }

  function setMetricsSyncStatus(message, type = '') {
    const node = $('aiMetricsSyncStatus');
    if (!node) return;
    node.textContent = message;
    node.classList.toggle('is-success', type === 'success');
    node.classList.toggle('is-error', type === 'error');
  }

  function showProcessingSummary(metrics) {
    const summary = $('aiRunSummary');
    if (!summary) return;
    summary.hidden = false;
    summary.dataset.status = metrics.status || '';
    if ($('aiRunSummaryTitle')) {
      $('aiRunSummaryTitle').textContent =
        metrics.status === 'SUCCESS' ? 'Pemrosesan AI selesai' :
        metrics.status === 'CANCELLED' ? 'Pemrosesan AI dibatalkan' :
        'Pemrosesan AI belum berhasil';
    }
    if ($('aiRunDuration')) $('aiRunDuration').textContent = formatPreciseDuration(metrics.durationSeconds);
    if ($('aiRunRows')) $('aiRunRows').textContent = `${Number(metrics.totalRows || 0).toLocaleString('id-ID')} data`;
    if ($('aiRunPerRow')) {
      $('aiRunPerRow').textContent = metrics.totalRows > 0
        ? `${(metrics.durationSeconds / metrics.totalRows).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} detik/data`
        : '—';
    }
    if ($('aiRunPages')) $('aiRunPages').textContent = `${Number(metrics.pageCount || 0).toLocaleString('id-ID')} halaman`;
    if ($('aiRunSummaryNote')) {
      const detail = metrics.status === 'SUCCESS'
        ? `${metrics.reviewCount} data perlu dicek · ${metrics.outsideBatamCount} alamat luar Kota Batam.`
        : (metrics.message || 'Proses tidak menghasilkan data.');
      $('aiRunSummaryNote').textContent = `${detail} Log hanya menyimpan metrik, tanpa nama, alamat, telepon, atau isi dokumen.`;
    }
    setMetricsSyncStatus('Menyimpan ke Google Sheets…');
  }

  async function submitProcessingMetrics(metrics) {
    showProcessingSummary(metrics);
    let timeout = 0;
    try {
      const controller = new AbortController();
      timeout = window.setTimeout(() => controller.abort(), 16000);
      const response = await fetch('/api/metrics/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(metrics),
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.ok !== true) {
        throw new Error(data?.error?.message || `HTTP ${response.status}`);
      }
      setMetricsSyncStatus('Tersimpan di Google Sheets', 'success');
      return true;
    } catch (error) {
      const message = error?.name === 'AbortError'
        ? 'Google Sheets timeout'
        : 'Gagal dicatat ke Google Sheets';
      setMetricsSyncStatus(message, 'error');
      return false;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function reviewRowCount(rows) {
    return rows.filter(row => Boolean(row?.needsVerification || (Array.isArray(row?.aiReviewFields) && row.aiReviewFields.length))).length;
  }

  function outsideBatamRowCount(rows) {
    return rows.filter(row => Boolean(row?.outsideBatam)).length;
  }

  function publicChunkTimings(entries) {
    return (Array.isArray(entries) ? entries : []).map(item => ({
      group: Number(item.group) || 0,
      start: Number(item.start) || 0,
      end: Number(item.end) || 0,
      inputBytes: Math.max(0, Math.round(Number(item.inputBytes) || 0)),
      encodedBytes: Math.max(0, Math.round(Number(item.encodedBytes) || 0)),
      prepareMs: Math.max(0, Math.round(Number(item.prepareMs) || 0)),
      encodeMs: Math.max(0, Math.round(Number(item.encodeMs) || 0)),
      uploadMs: Math.max(0, Math.round(Number(item.uploadMs) || 0)),
      waitMs: Math.max(0, Math.round(Number(item.waitMs) || 0)),
      totalMs: Math.max(0, Math.round(Number(item.totalMs) || 0)),
      auditMs: Math.max(0, Math.round(Number(item.auditMs) || 0)),
      auditPages: Math.max(0, Math.round(Number(item.auditPages) || 0)),
      rows: Math.max(0, Math.round(Number(item.rows) || 0)),
      attempts: Math.max(0, Math.round(Number(item.attempts) || 0)),
      retries: Math.max(0, Math.round(Number(item.retries) || 0)),
      structuredFallbacks: Math.max(0, Math.round(Number(item.structuredFallbacks) || 0)),
      reasoningFallbacks: Math.max(0, Math.round(Number(item.reasoningFallbacks) || 0)),
      requestStartOffsetMs: Math.max(0, Math.round(Number(item.requestStartOffsetMs) || 0)),
      requestEndOffsetMs: Math.max(0, Math.round(Number(item.requestEndOffsetMs) || 0)),
      model: String(item.model || ''),
      fallbackFrom: String(item.fallbackFrom || ''),
      errorStatus: Number(item.errorStatus) || 0,
      upstreamMs: Math.max(0, Math.round(Number(item.upstreamMs) || 0)),
      requestId: String(item.requestId || ''),
      status: String(item.status || '')
    }));
  }

  function sleep(ms) {
    return new Promise(resolve => window.setTimeout(resolve, ms));
  }

  async function cancellableSleep(ms) {
    const deadline = performance.now() + Math.max(0, ms);
    while (performance.now() < deadline) {
      if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
      await sleep(Math.min(300, deadline - performance.now()));
    }
  }

  async function waitUntilOnline(label = 'permintaan AI') {
    if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
    if (navigator.onLine !== false || lastHealthConfigured) return;
    const current = Number($('aiProgressPercent')?.textContent?.replace(/\D/g, '') || 1);
    setProgress(current, 'Mencoba menghubungi server', `${label} tetap dijalankan meski status LAN dari browser belum pasti.`, $('aiProgressUsage')?.textContent || '');
    setTransferProgress(0, 'Status LAN belum pasti · mencoba server', { waiting: true });
  }

  function yieldToBrowser() {
    return new Promise(resolve => {
      if (document.hidden || typeof window.requestAnimationFrame !== 'function') {
        window.setTimeout(resolve, 0);
        return;
      }
      window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
    });
  }

  function fileToArrayBuffer(file, onProgress = () => {}) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      activeControllers.add(reader);
      reader.onprogress = event => {
        if (event.lengthComputable) onProgress(event.loaded, event.total);
      };
      reader.onload = () => {
        activeControllers.delete(reader);
        resolve(reader.result);
      };
      reader.onerror = () => {
        activeControllers.delete(reader);
        reject(reader.error || new Error('Gagal membaca PDF.'));
      };
      reader.onabort = () => {
        activeControllers.delete(reader);
        reject(new DOMException('Proses dibatalkan pengguna.', 'AbortError'));
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function createBetaJobId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID().replace(/-/g, '');
    const bytes = new Uint8Array(18);
    window.crypto?.getRandomValues?.(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('') || `${Date.now()}${Math.random().toString(16).slice(2)}`;
  }

  function canvasToJpegBlob(canvas, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Browser gagal membuat JPEG halaman PDF.'));
      }, 'image/jpeg', quality);
    });
  }

  function createOcrProbe() {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from(bytes, value => alphabet[value % alphabet.length]).join('');
    return { code, prompt: 'Baca kode enam karakter pada gambar. Balas HANYA JSON valid dengan satu properti code berisi kode yang terbaca. Jangan menebak jika gambar tidak dapat dibaca.' };
  }

  function verifyOcrProbe(text, expected) {
    try { return String(findBalancedJson(text).code || '').trim().toUpperCase() === expected; }
    catch { return false; }
  }

  async function createBetaProbeBlob(code) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 220;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas browser tidak tersedia untuk menguji jalur gambar.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#111827';
    context.font = 'bold 76px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(code, canvas.width / 2, canvas.height / 2);
    try {
      return await canvasToJpegBlob(canvas, 0.84);
    } finally {
      canvas.width = canvas.height = 1;
    }
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      activeControllers.add(reader);
      reader.onload = () => {
        activeControllers.delete(reader);
        resolve(String(reader.result || ''));
      };
      reader.onerror = () => {
        activeControllers.delete(reader);
        reject(reader.error || new Error('Gagal membaca JPEG halaman.'));
      };
      reader.onabort = () => {
        activeControllers.delete(reader);
        reject(new DOMException('Proses dibatalkan pengguna.', 'AbortError'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function normalizeCameraImages(images) {
    if (!Array.isArray(images)) return [];
    return images.map((item, index) => {
      const blob = item?.blob;
      if (!blob || typeof blob.size !== 'number' || typeof blob.arrayBuffer !== 'function') {
        throw new Error(`Data gambar kamera ${index + 1} tidak valid.`);
      }
      if (!/^image\/(?:jpeg|jpg|png|webp)$/i.test(String(blob.type || 'image/jpeg'))) {
        throw new Error(`Format gambar kamera ${index + 1} tidak didukung.`);
      }
      if (blob.size > CAMERA_DIRECT_IMAGE_MAX_BYTES) {
        throw new Error(`Gambar kamera ${index + 1} melebihi batas 4 MB.`);
      }
      return {
        blob,
        width: Math.max(1, Math.round(Number(item?.width) || 1)),
        height: Math.max(1, Math.round(Number(item?.height) || 1)),
        name: String(item?.fileName || item?.name || `${String(index + 1).padStart(3, '0')}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`)
      };
    });
  }

  async function decodeCameraBlob(blob) {
    if (typeof window.createImageBitmap === 'function') {
      const bitmap = await window.createImageBitmap(blob);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close?.()
      };
    }
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('JPEG kamera tidak dapat dibuka oleh browser.'));
        element.src = objectUrl;
      });
      return {
        source: image,
        width: image.naturalWidth || image.width,
        height: image.naturalHeight || image.height,
        close: () => URL.revokeObjectURL(objectUrl)
      };
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }

  async function compressCameraBlobToBudget(blob, targetBytes) {
    if (blob.size <= targetBytes) return blob;
    const decoded = await decodeCameraBlob(blob);
    const canvas = document.createElement('canvas');
    let scale = 1;
    let quality = 0.86;
    let output = blob;
    try {
      for (let attempt = 0; attempt < 8; attempt++) {
        canvas.width = Math.max(1, Math.round(decoded.width * scale));
        canvas.height = Math.max(1, Math.round(decoded.height * scale));
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas browser tidak tersedia untuk menyiapkan JPEG kamera.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
        output = await canvasToJpegBlob(canvas, quality);
        if (output.size <= targetBytes) return output;
        const ratio = Math.sqrt(targetBytes / Math.max(1, output.size));
        scale *= Math.min(0.93, Math.max(0.68, ratio * 0.96));
        quality = Math.max(0.72, quality - 0.03);
        await yieldToBrowser();
      }
      if (output.size > targetBytes) throw new Error('JPEG kamera terlalu besar untuk batch langsung. Dekatkan label dan coba capture ulang.');
      return output;
    } finally {
      canvas.width = canvas.height = 1;
      decoded.close();
    }
  }

  async function prepareCameraBlobsForBatch(images) {
    const originalBlobs = images.map(image => image.blob);
    const originalBytes = originalBlobs.reduce((total, blob) => total + blob.size, 0);
    if (originalBytes <= CAMERA_DIRECT_BATCH_RAW_BYTES) return originalBlobs;

    const targetBytes = Math.floor((CAMERA_DIRECT_BATCH_RAW_BYTES * 0.96) / Math.max(1, images.length));
    markProgressActivity(`Menyesuaikan ukuran JPEG agar ${images.length} gambar tetap dalam satu kelompok`);
    const pool = createTaskPool(BETA_PREPARE_CONCURRENCY);
    const prepared = await Promise.all(originalBlobs.map(blob => pool(() => compressCameraBlobToBudget(blob, targetBytes))));
    const preparedBytes = prepared.reduce((total, blob) => total + blob.size, 0);
    if (preparedBytes > CAMERA_DIRECT_BATCH_RAW_BYTES) {
      throw new Error(`Total JPEG kamera terlalu besar untuk satu kelompok ${images.length} gambar. Dekatkan label dan coba capture ulang.`);
    }
    return prepared;
  }

  function dataUrlToBlob(dataUrl) {
    const [header, encoded] = String(dataUrl || '').split(',', 2);
    const type = header?.match(/^data:([^;]+)/i)?.[1] || 'image/jpeg';
    const binary = atob(encoded || '');
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type });
  }

  async function uploadBetaImage(jobId, pageNumber, variant, blob, publicUrl = false) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), BETA_UPLOAD_TIMEOUT_MS);
    activeControllers.add(controller);
    try {
      const response = await fetch(`/api/beta/images/${encodeURIComponent(jobId)}/${pageNumber}/${variant}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'image/jpeg' },
        body: blob,
        signal: controller.signal
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !(payload?.ref || payload?.url)) {
        const error = new Error(payload?.error?.message || `Penyimpanan gambar beta gagal (HTTP ${response.status}).`);
        error.status = response.status;
        throw error;
      }
      return publicUrl ? payload.url : (payload.ref || payload.url);
    } catch (error) {
      if (error?.name === 'AbortError' && !cancelled) {
        const timeoutError = new Error('Upload JPEG beta melewati 15 detik.');
        timeoutError.status = 408;
        throw timeoutError;
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
      activeControllers.delete(controller);
    }
  }

  async function uploadBetaImageWithRetry(jobId, pageNumber, variant, blob, publicUrl = false) {
    let lastError;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await uploadBetaImage(jobId, pageNumber, variant, blob, publicUrl);
      } catch (error) {
        lastError = error;
        if (cancelled || error?.name === 'AbortError') throw error;
        const status = Number(error?.status || 0);
        const retryable = !status || [408, 409, 425, 429, 500, 502, 503, 504].includes(status);
        if (!retryable || attempt >= 2) break;
        markProgressActivity(`Upload halaman ${pageNumber} terganggu · mencoba lagi`);
        await cancellableSleep(OCR_RETRY_DELAY_MS);
      }
    }
    throw lastError || new Error(`Upload halaman ${pageNumber} gagal.`);
  }

  async function cleanupBetaImages(jobId) {
    if (!jobId) return;
    try {
      await fetch('/api/beta/images/cleanup', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jobId }),
        keepalive: true
      });
    } catch (_) {}
  }

  async function renderPageToLightBlob(page, accuracyMode = DEFAULT_ACCURACY_MODE, speedPreset = DEFAULT_SPEED_PRESET, networkProfile = null, audit = false) {
    const baseProfile = IMAGE_PROFILES[accuracyMode] || IMAGE_PROFILES[DEFAULT_ACCURACY_MODE];
    const networkMaxSide = Number(networkProfile?.maxImageSide);
    const networkQuality = Number(networkProfile?.jpegQuality);
    const maxSideLimit = Number.isFinite(networkMaxSide) && networkMaxSide > 0 ? networkMaxSide : Infinity;
    const qualityLimit = Number.isFinite(networkQuality) && networkQuality > 0 ? networkQuality : 1;
    const targetSide = audit
      ? Math.min(accuracyMode === 'accurate' ? 2800 : AUDIT_MAX_SIDE, maxSideLimit)
      : Math.min(baseProfile.maxSide, speedPreset === 'fast' ? FIRST_PASS_MAX_SIDE : baseProfile.maxSide, maxSideLimit);
    const quality = audit
      ? Math.min(Math.max(baseProfile.jpegQuality, AUDIT_JPEG_QUALITY), qualityLimit)
      : Math.min(baseProfile.jpegQuality, speedPreset === 'fast' ? FIRST_PASS_JPEG_QUALITY : baseProfile.jpegQuality, qualityLimit);
    const viewportBase = page.getViewport({ scale: 1 });
    const scale = Math.min(4.5, Math.max(1, targetSide / Math.max(viewportBase.width, viewportBase.height)));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas browser tidak tersedia untuk merender PDF.');
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    try {
      await page.render({ canvasContext: context, viewport }).promise;
      await yieldToBrowser();
      return await canvasToJpegBlob(canvas, quality);
    } finally {
      canvas.width = canvas.height = 1;
      await yieldToBrowser();
    }
  }

  function createTaskPool(limit = 1) {
    const maximum = Math.max(1, Math.floor(Number(limit) || 1));
    const queue = [];
    let active = 0;
    const drain = () => {
      while (active < maximum && queue.length) {
        const item = queue.shift();
        active++;
        Promise.resolve()
          .then(item.task)
          .then(item.resolve, item.reject)
          .finally(() => {
            active--;
            drain();
          });
      }
    };
    return task => new Promise((resolve, reject) => {
      queue.push({ task, resolve, reject });
      drain();
    });
  }

  function estimateCornerBrightness(data, width, height) {
    const points = [
      [2, 2], [width - 3, 2], [2, height - 3], [width - 3, height - 3],
      [Math.floor(width / 2), 2], [Math.floor(width / 2), height - 3]
    ];
    let total = 0;
    let count = 0;
    points.forEach(([x, y]) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const offset = (y * width + x) * 4;
      total += data[offset] * 0.2126 + data[offset + 1] * 0.7152 + data[offset + 2] * 0.0722;
      count++;
    });
    return count ? total / count : 255;
  }

  function findContentBounds(context, width, height) {
    const pixels = context.getImageData(0, 0, width, height).data;
    const background = estimateCornerBrightness(pixels, width, height);
    const inkThreshold = Math.max(150, Math.min(244, background - 12));
    const step = Math.max(2, Math.floor(Math.max(width, height) / 900));
    const rowCount = Math.ceil(height / step);
    const colCount = Math.ceil(width / step);
    const rows = new Uint32Array(rowCount);
    const cols = new Uint32Array(colCount);

    for (let sy = 0, y = 0; y < height; y += step, sy++) {
      for (let sx = 0, x = 0; x < width; x += step, sx++) {
        const offset = (y * width + x) * 4;
        const r = pixels[offset];
        const g = pixels[offset + 1];
        const b = pixels[offset + 2];
        const luminance = r * 0.2126 + g * 0.7152 + b * 0.0722;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        if (luminance < inkThreshold || (spread > 55 && luminance < 235)) {
          rows[sy]++;
          cols[sx]++;
        }
      }
    }

    const minRowInk = Math.max(2, Math.floor(colCount * 0.002));
    const minColInk = Math.max(2, Math.floor(rowCount * 0.002));
    let top = 0;
    let bottom = rowCount - 1;
    let left = 0;
    let right = colCount - 1;

    while (top < bottom && rows[top] < minRowInk) top++;
    while (bottom > top && rows[bottom] < minRowInk) bottom--;
    while (left < right && cols[left] < minColInk) left++;
    while (right > left && cols[right] < minColInk) right--;

    let x = left * step;
    let y = top * step;
    let w = Math.min(width, (right - left + 1) * step);
    let h = Math.min(height, (bottom - top + 1) * step);

    if (w < width * 0.18 || h < height * 0.18) return { x: 0, y: 0, w: width, h: height };

    const marginX = Math.round(w * 0.035);
    const marginY = Math.round(h * 0.045);
    x = Math.max(0, x - marginX);
    y = Math.max(0, y - marginY);
    w = Math.min(width - x, w + marginX * 2);
    h = Math.min(height - y, h + marginY * 2);
    return { x, y, w, h };
  }

  function findPrimaryTextBounds(context, width, height, fallback) {
    const pixels = context.getImageData(0, 0, width, height).data;
    const background = estimateCornerBrightness(pixels, width, height);
    const inkThreshold = Math.max(145, Math.min(242, background - 14));
    const step = Math.max(2, Math.floor(Math.max(width, height) / 900));

    // Detail audit intentionally focuses on the central recipient block. The first
    // pass still receives the complete page, so headers or reference numbers remain available.
    let y = Math.max(0, Math.round(fallback.y + fallback.h * 0.12));
    let h = Math.min(height - y, Math.round(fallback.h * 0.72));
    const colCount = Math.ceil(width / step);
    const cols = new Uint32Array(colCount);

    for (let yy = y; yy < y + h; yy += step) {
      for (let sx = 0, x = 0; x < width; x += step, sx++) {
        const offset = (yy * width + x) * 4;
        const r = pixels[offset];
        const g = pixels[offset + 1];
        const b = pixels[offset + 2];
        const luminance = r * 0.2126 + g * 0.7152 + b * 0.0722;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        if (luminance < inkThreshold || (spread > 55 && luminance < 235)) cols[sx]++;
      }
    }

    const sampledRows = Math.max(1, Math.ceil(h / step));
    const colThreshold = Math.max(3, Math.floor(sampledRows * 0.004));
    let left = 0;
    let right = colCount - 1;
    while (left < right && cols[left] < colThreshold) left++;
    while (right > left && cols[right] < colThreshold) right--;

    let x = left * step;
    let w = Math.min(width - x, (right - left + 1) * step);
    if (w < width * 0.14) return fallback;

    const marginX = Math.round(w * 0.08);
    const marginY = Math.round(h * 0.08);
    x = Math.max(0, x - marginX);
    y = Math.max(0, y - marginY);
    w = Math.min(width - x, w + marginX * 2);
    h = Math.min(height - y, h + marginY * 2);

    const detail = { x, y, w, h };
    const fallbackArea = fallback.w * fallback.h;
    const detailArea = detail.w * detail.h;
    return detailArea < fallbackArea * 0.92 ? detail : fallback;
  }

  function enhanceForReading(context, width, height) {
    const image = context.getImageData(0, 0, width, height);
    const data = image.data;
    const contrast = 38;
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));

    for (let i = 0; i < data.length; i += 4) {
      const luminance = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      const value = Math.max(0, Math.min(255, factor * (luminance - 128) + 136));
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }

  function encodeCrop(sourceCanvas, bounds, maxSide, jpegQuality, enhance = false) {
    const outputScale = Math.min(1, maxSide / Math.max(bounds.w, bounds.h));
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = Math.max(1, Math.round(bounds.w * outputScale));
    outputCanvas.height = Math.max(1, Math.round(bounds.h * outputScale));
    const outputContext = outputCanvas.getContext('2d', { alpha: false, willReadFrequently: true });
    outputContext.imageSmoothingEnabled = true;
    outputContext.imageSmoothingQuality = 'high';
    outputContext.fillStyle = '#ffffff';
    outputContext.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
    outputContext.drawImage(
      sourceCanvas,
      bounds.x, bounds.y, bounds.w, bounds.h,
      0, 0, outputCanvas.width, outputCanvas.height
    );
    if (enhance) enhanceForReading(outputContext, outputCanvas.width, outputCanvas.height);
    const url = outputCanvas.toDataURL('image/jpeg', jpegQuality);
    outputCanvas.width = outputCanvas.height = 1;
    return url;
  }

  async function renderPageToImage(page, accuracyMode = DEFAULT_ACCURACY_MODE, speedPreset = DEFAULT_SPEED_PRESET, networkProfile = null, audit = false) {
    const baseProfile = IMAGE_PROFILES[accuracyMode] || IMAGE_PROFILES[DEFAULT_ACCURACY_MODE];
    const profile = { ...baseProfile };
    const networkMaxSide = Number(networkProfile?.maxImageSide);
    const networkQuality = Number(networkProfile?.jpegQuality);
    const maxSideLimit = Number.isFinite(networkMaxSide) && networkMaxSide > 0 ? networkMaxSide : Infinity;
    const qualityLimit = Number.isFinite(networkQuality) && networkQuality > 0 ? networkQuality : 1;
    const firstPassMaxSide = Math.min(
      profile.maxSide,
      speedPreset === 'fast' ? FIRST_PASS_MAX_SIDE : profile.maxSide,
      maxSideLimit
    );
    const auditTarget = accuracyMode === 'accurate' ? 2800 : AUDIT_MAX_SIDE;
    const auditMaxSide = Math.min(Math.max(profile.maxSide, auditTarget), maxSideLimit);
    const firstPassQuality = Math.min(profile.jpegQuality, speedPreset === 'fast' ? FIRST_PASS_JPEG_QUALITY : profile.jpegQuality, qualityLimit);
    const auditQuality = Math.min(Math.max(profile.jpegQuality, AUDIT_JPEG_QUALITY), qualityLimit);
    const viewportBase = page.getViewport({ scale: 1 });
    const renderMaxSide = audit ? auditMaxSide : firstPassMaxSide;
    const initialTarget = Math.min(renderMaxSide * 1.12, 3400);
    const scale = Math.min(4.5, Math.max(1.7, initialTarget / Math.max(viewportBase.width, viewportBase.height)));
    const viewport = page.getViewport({ scale });
    const sourceCanvas = document.createElement('canvas');
    const sourceContext = sourceCanvas.getContext('2d', { alpha: false, willReadFrequently: true });
    sourceCanvas.width = Math.ceil(viewport.width);
    sourceCanvas.height = Math.ceil(viewport.height);
    sourceContext.fillStyle = '#ffffff';
    sourceContext.fillRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    await page.render({ canvasContext: sourceContext, viewport }).promise;
    await yieldToBrowser();

    const fullBounds = findContentBounds(sourceContext, sourceCanvas.width, sourceCanvas.height);
    const detailBounds = !audit || profile.verify === 'none'
      ? fullBounds
      : findPrimaryTextBounds(sourceContext, sourceCanvas.width, sourceCanvas.height, fullBounds);

    // Pass pertama benar-benar dirender lebih ringan. Gambar audit resolusi tinggi
    // baru dibuat bila halaman tersebut masuk daftar pemeriksaan selektif.
    const fullUrl = encodeCrop(
      sourceCanvas,
      fullBounds,
      audit ? auditMaxSide : firstPassMaxSide,
      audit ? auditQuality : firstPassQuality,
      true
    );
    const originalUrl = fullUrl;
    const detailDiffers = (
      detailBounds.x !== fullBounds.x || detailBounds.y !== fullBounds.y ||
      detailBounds.w !== fullBounds.w || detailBounds.h !== fullBounds.h
    );
    const detailUrl = audit && detailDiffers
      ? encodeCrop(sourceCanvas, detailBounds, auditMaxSide, auditQuality, true)
      : (audit ? fullUrl : '');

    sourceCanvas.width = sourceCanvas.height = 1;
    await yieldToBrowser();
    return { originalUrl, fullUrl, detailUrl, firstPassMaxSide, auditMaxSide };
  }

  function buildPrompt(startPage, endPage, options = {}) {
    const nationwideRule = isNationalDestinationMode(getDestinationMode(options))
      ? '\nAlamat tujuan dapat berada di seluruh Indonesia. Salin seluruh nama desa/kelurahan, kecamatan, kabupaten/kota, provinsi, dan singkatan wilayah yang tertulis pada label ke alamat_penerima, jangan menghilangkan bagian wilayah meskipun berada pada baris terpisah. Pertahankan pemisah koma/baris antara nama perumahan atau gedung dan wilayah administratif. Baca rantai wilayah dari akhir alamat: provinsi, kota/kabupaten, kecamatan, kelurahan. Nama kota/provinsi di dalam nama perumahan, gedung, atau jalan bukan otomatis wilayah tujuan; contoh RIAU pada PERUM TIBAN RIAU BERTUAH adalah bagian nama kompleks, dan THP II adalah tahap, bukan nama desa. Jangan menambahkan BATAM, dan jangan menebak kode pos yang tidak tercetak. Kode pos yang tidak tercetak akan dicocokkan otomatis dengan database oleh aplikasi. di_luar_batam hanya informasi wilayah; tetap buat row untuk setiap alamat luar Batam.'
      : '';
    const readabilityRule = options.cameraDirect
      ? 'Cocokkan tulisan dari gambar, JANGAN menebak yang tidak terbaca. Gunakan "PERLU DICEK" hanya pada teks yang benar-benar tidak terbaca. Bila teks masih terbaca tetapi ada keraguan kecil, pertahankan bacaannya tanpa mewajibkan pemeriksaan operator.'
      : 'Cocokkan tulisan dari gambar, JANGAN menebak yang tidak terbaca, beri "PERLU DICEK" hanya pada teks yang benar-benar tidak terbaca.';
    const confidenceRule = options.cameraDirect
      ? '\n9. confidence: angka 0 sampai 1 untuk keyakinan membaca nama_penerima dan alamat_penerima. Nilai hanya keterbacaan dua field utama; nomor_hp/nomor_surat yang kosong atau keraguan apakah kota termasuk Batam tidak menurunkan confidence. Keyakinan rendah dipakai untuk audit otomatis, bukan kewajiban koreksi bila teks masih terbaca.'
      : '';
    const confidenceField = options.cameraDirect ? ',"confidence":0.95' : '';
    return `Tolong ubah dokumen ini menjadi data terstruktur.
Baca HANYA sebagai HASIL SCAN. ${readabilityRule}
Kembalikan HANYA JSON valid tanpa markdown, tanpa penjelasan, dan TANPA whitespace berlebih.

Aturan:
1. Buat TEPAT SATU object row untuk SETIAP gambar HALAMAN ${startPage} sampai ${endPage}. Jangan menggabungkan dua gambar, jangan melewati gambar, dan jangan membuat row tambahan. Jika tulisan utama tidak terbaca, tetap buat row untuk halaman itu dengan nilai "PERLU DICEK".
2. page wajib sama persis dengan nomor pada label HALAMAN di depan gambar; urutan rows harus mengikuti urutan gambar.
3. nama_penerima: Hapus "KEPADA YTH", "ATTN", dan SETIAP kode/resi panjang yang mencampur huruf dengan angka. Contoh wajib: "FAHRUDIN 0028C20250400784" menjadi "FAHRUDIN". Jangan campur alamat. JL, RUKO, BLOK, dll masuk alamat.
4. Abaikan CABANG/CARRIAGE BATAM dan footer transaksi.${nationwideRule}
5. nomor_hp: Hanya diisi bila ada nomor telp/wa (08..., +62...), abaikan kode mandiri.
6. nomor_surat: PRIORITAS PERTAMA adalah nomor surat resmi setelah label NOMOR/NOMOR SURAT/NO. SURAT/REF. Contoh pada kepala surat "Nomor: 3166 /PAN.01.W32-U2/HK2. 4/VII/2026" wajib menjadi "3166/PAN.01.W32-U2/HK2.4/VII/2026". Abaikan nomor perkara di bagian Jenis Surat bila nomor kepala surat tersedia. Jika nomor surat resmi tidak ada, gunakan isi setelah label PERIHAL/HAL/SUBJECT tanpa kata label; contoh "Perihal: Surat Pemberitahuan (SP1)" menjadi "Surat Pemberitahuan (SP1)" dan "Perihal Penagihan dan Peringatan Terakhir" menjadi "Penagihan dan Peringatan Terakhir". Setelah itu barulah gunakan ID Pesanan atau Resi. Nilai boleh berupa teks.
7. di_luar_batam: true HANYA JIKA jelas bukan Kota Batam atau kode pos bukan 294xx. Jika meragukan, false; aplikasi menentukan tujuan otomatis. Jangan menandai alamat hanya karena wilayah belum diketahui.
8. perlu_dicek_fields: array string nama kolom hanya jika teks benar-benar tidak terbaca atau nama/alamat wajib tidak ditemukan. Nomor HP dan nomor surat kosong boleh, jangan ditandai.${confidenceRule}

Format Wajib:
{"rows":[{"page":1,"nama_penerima":"...","alamat_penerima":"...","nomor_hp":"","nomor_surat":"","di_luar_batam":false,"perlu_dicek_fields":[]${confidenceField}}]}
`;
  }

  function buildVerificationPrompt(startPage, endPage, draftRows, options = {}) {
    const nationalMode = isNationalDestinationMode(getDestinationMode(options));
    const ignoredCodeRule = nationalMode
      ? 'Abaikan CABANG BATAM dan kode transaksi yang bukan kode pos tujuan.'
      : 'Abaikan CABANG BATAM, kode mandiri 5-8 digit.';
    const nationwideRule = nationalMode
      ? '\n- Tujuan dapat berada di seluruh Indonesia. Pertahankan seluruh nama desa/kelurahan, kecamatan, kabupaten/kota, provinsi, singkatan wilayah, dan kode pos yang tercetak dalam alamat_penerima; jangan menghilangkan baris wilayah. Pertahankan pemisah koma/baris antara nama perumahan atau gedung dan wilayah administratif. Baca rantai wilayah dari akhir alamat. Nama kota/provinsi di dalam nama perumahan, gedung, atau jalan bukan otomatis wilayah tujuan; RIAU pada PERUM TIBAN RIAU BERTUAH adalah nama kompleks dan THP II adalah tahap. Jangan menambahkan BATAM atau menebak kode pos. Alamat luar Batam tetap disertakan; di_luar_batam hanya informasi.'
      : '';
    const pages = [...new Set((options.pages || draftRows.map(row => row?.page)).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
    const pageLabel = pages.length ? pages.join(', ') : `${startPage}–${endPage}`;
    return `Audit gambar halaman ${pageLabel} secara INDEPENDEN.
Jangan sekadar menyetujui draft.

DRAFT:
${JSON.stringify({ rows: draftRows })}

Kembalikan HANYA JSON perbaikan tanpa markdown dan whitespace berlebih:
{"rows":[{"page":${pages[0] || startPage},"nama_penerima":"...","alamat_penerima":"...","nomor_hp":"","nomor_surat":"","di_luar_batam":false,"perlu_dicek_fields":[]}]}

Aturan:
- nama_penerima: Hapus KEPADA YTH dan setiap kode/resi panjang campuran huruf-angka. Contoh "FAHRUDIN 0028C20250400784" wajib menjadi "FAHRUDIN". Jangan campur alamat.
- nomor_surat: PRIORITASKAN nomor surat resmi pada kepala surat setelah label NOMOR/NOMOR SURAT/NO. SURAT/REF. Contoh "Nomor: 3166 /PAN.01.W32-U2/HK2. 4/VII/2026" wajib menjadi "3166/PAN.01.W32-U2/HK2.4/VII/2026". Abaikan nomor perkara pada Jenis Surat bila nomor kepala surat ada. PERIHAL/HAL/SUBJECT hanya menjadi fallback jika nomor resmi tidak ada.
- ${ignoredCodeRule}
- di_luar_batam: true bila jelas bukan Kota Batam / 294xx.${nationwideRule}
- Gunakan PERLU DICEK bila tak pasti dan tambahkan ke perlu_dicek_fields.
- Pastikan nomor halaman benar sesuai gambar audit.
`;
  }

  function extractionTokenLimit(pageCount) {
    return Math.max(2400, Math.min(7000, 1800 + Math.max(1, Number(pageCount) || 1) * 340));
  }

  function verificationTokenLimit(pageCount) {
    return Math.max(1800, Math.min(5200, 1400 + Math.max(1, Number(pageCount) || 1) * 280));
  }

  function buildApiBody(config, prompt, sources, maxTokens = 5000) {
    const content = [{ type: 'text', text: prompt }];
    sources.forEach((source, index) => {
      const page = Number(source?.page || source?.pageNumber || index + 1);
      const url = typeof source === 'string' ? source : source?.url || source?.dataUrl;
      const label = typeof source === 'string'
        ? `HALAMAN ${page}`
        : (source?.label || `HALAMAN ${page}`);
      if (url) {
        content.push({ type: 'text', text: label });
        content.push({ type: 'image_url', image_url: { url } });
      }
    });

    const body = {
      model: config.model,
      stream: false,
      max_tokens: maxTokens,
      messages: [
        {
          role: 'system',
          content: 'Anda adalah operator data entri. Utamakan kesetiaan pada gambar. Kembalikan HANYA format JSON valid TANPA penjelasan, TANPA markdown block, dan minimalkan newline/spasi untuk efisiensi token.'
        },
        { role: 'user', content }
      ]
    };
    return adaptRequestBodyForModel(body, config.model, config);
  }

  function buildJsonRepairBody(config, rawText, maxTokens = 2600) {
    const clipped = String(rawText || '').slice(0, MAX_JSON_REPAIR_CHARS);
    const body = {
      model: config.model,
      stream: false,
      max_tokens: Math.max(1200, Math.min(7000, Number(maxTokens) || 2600)),
      messages: [
        {
          role: 'system',
          content: 'Perbaiki sintaks JSON. Kembalikan HANYA JSON.'
        },
        {
          role: 'user',
          content: `Perbaiki teks berikut menjadi JSON valid dengan bentuk {"rows":[...]}. Tutup string/array terpotong.

${clipped}`
        }
      ]
    };
    return adaptRequestBodyForModel(body, config.model, config);
  }

  function conciseResponseError(text, status, transport) {
    const raw = String(text || '').trim();
    const title = raw.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    if (title) return `${title} (HTTP ${status}, ${transport})`;
    if (raw.startsWith('<!DOCTYPE') || raw.startsWith('<html')) {
      return `Server ${transport} mengembalikan halaman HTML, bukan respons API (HTTP ${status}).`;
    }
    return raw.slice(0, 700) || `HTTP ${status}`;
  }

  async function parseApiResponse(response, transport) {
    const text = await response.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch (_) {
      payload = { error: { message: conciseResponseError(text, response.status, transport) } };
    }

    if (!response.ok || payload?.error) {
      const status = response.ok ? 502 : response.status;
      let message = payload?.error?.message || payload?.message || `API gagal dengan HTTP ${response.status}`;
      if (response.status === 401) {
        message = 'Sesi login telah berakhir. Silakan masuk kembali.';
        window.dispatchEvent(new CustomEvent('mile:session-expired'));
      } else if (response.status === 403) message = 'Akun ini tidak memiliki izin menggunakan layanan AI.';
      else if (response.status === 404) {
        message = /no active credentials for provider:\s*antigravity/i.test(message)
          ? `Slot provider Gemini 3.8 Flash sedang penuh. ${message}`
          : 'Endpoint atau model CosmosHub tidak ditemukan. Pastikan model yang dipilih masih tersedia.';
      }
      else if (response.status === 429) message = 'CosmosHub membatasi terlalu banyak permintaan. Turunkan Permintaan paralel menjadi 1–2 lalu coba lagi.';
      else if (response.status === 413) message = 'Kelompok halaman terlalu besar. Turunkan Halaman per permintaan menjadi 2–4.';
      const error = new Error(message);
      error.status = status;
      error.details = payload;
      error.upstreamMs = Number(response.headers.get('x-mile-upstream-ms') || 0);
      error.requestId = response.headers.get('x-mile-request-id') || '';
      error.transport = transport;
      error.gateway = status >= 500 && /bad gateway|server .*html|halaman html|upstream/i.test(message);
      throw error;
    }

    if (payload && typeof payload === 'object') {
      payload._mileTransport = transport;
      payload._mileUpstreamMs = Number(response.headers.get('x-mile-upstream-ms') || 0);
      payload._mileRequestId = response.headers.get('x-mile-request-id') || '';
    }
    lastSuccessfulTransport = transport;
    return payload;
  }

  async function callViaProxy(config, body, onTransport = () => {}) {
    onTransport({ phase: 'encoding', loaded: 0, total: 0 });
    await yieldToBrowser();
    const requestBody = JSON.stringify({ body, requestProfile: config?.cameraDirect ? 'camera' : 'document' });
    const totalBytes = new Blob([requestBody]).size;
    onTransport({ phase: 'ready', loaded: 0, total: totalBytes });
    await yieldToBrowser();

    const requestTimeoutMs = config?.cameraDirect
      ? Math.ceil(Math.min(cameraModelTimeoutMs(config.model), (config.cameraModelDeadline || (performance.now() + cameraModelTimeoutMs(config.model))) - performance.now()))
      : (isGeminiModel(config?.model) ? GEMINI_REQUEST_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
    if (requestTimeoutMs <= 0) {
      const error = new Error(`${shortModelLabel(config?.model)} melewati batas ${cameraModelTimeoutMs(config?.model)/1000} detik. Kelompok ini langsung dialihkan ke model berikutnya.`);
      error.status = 408;
      throw error;
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;
      let uploadStalled = false;
      let stallTimeout = 0;

      const clearStallTimeout = () => {
        window.clearTimeout(stallTimeout);
        stallTimeout = 0;
      };
      const armStallTimeout = () => {
        clearStallTimeout();
        stallTimeout = window.setTimeout(() => {
          uploadStalled = true;
          xhr.abort();
        }, UPLOAD_STALL_TIMEOUT_MS);
      };
      const cleanup = () => {
        if (settled) return false;
        settled = true;
        clearStallTimeout();
        activeControllers.delete(xhr);
        return true;
      };
      const fail = error => {
        if (!cleanup()) return;
        if (!error.transport) error.transport = 'proxy Cloudflare';
        reject(error);
      };

      xhr.open('POST', '/api/ai-proxy', true);
      xhr.withCredentials = true;
      xhr.timeout = requestTimeoutMs;
      xhr.setRequestHeader('content-type', 'application/json');
      xhr.setRequestHeader('accept', 'application/json');

      xhr.upload.onloadstart = () => {
        onTransport({ phase: 'uploading', loaded: 0, total: totalBytes });
        armStallTimeout();
      };
      xhr.upload.onprogress = event => {
        const total = event.lengthComputable && event.total ? event.total : totalBytes;
        onTransport({ phase: 'uploading', loaded: event.loaded, total });
        armStallTimeout();
      };
      xhr.upload.onload = () => {
        clearStallTimeout();
        onTransport({ phase: 'waiting', loaded: totalBytes, total: totalBytes });
      };
      xhr.onreadystatechange = () => {
        if (xhr.readyState >= 2 && !settled) {
          clearStallTimeout();
          onTransport({ phase: 'waiting', loaded: totalBytes, total: totalBytes });
        }
      };
      xhr.onload = () => {
        if (!xhr.status) {
          const error = new Error('Server tidak mengembalikan status HTTP. Koneksi kemungkinan terputus.');
          fail(error);
          return;
        }
        if (!cleanup()) return;
        const actualTransport = xhr.getResponseHeader('x-mile-transport') || 'proxy Cloudflare';
        const headers = new Headers({ 'content-type': xhr.getResponseHeader('content-type') || 'application/json' });
        for (const header of ['x-mile-upstream-ms', 'x-mile-request-id']) {
          const value = xhr.getResponseHeader(header);
          if (value) headers.set(header, value);
        }
        const response = new Response(xhr.responseText || '', { status: xhr.status, statusText: xhr.statusText, headers });
        parseApiResponse(response, actualTransport).then(payload => {
          onTransport({ phase: 'complete', loaded: totalBytes, total: totalBytes, upstreamMs: payload._mileUpstreamMs, requestId: payload._mileRequestId });
          resolve(payload);
        }, reject);
      };
      xhr.onerror = () => {
        const error = new Error('Koneksi ke server terputus sebelum respons AI selesai.');
        fail(error);
      };
      xhr.ontimeout = () => {
        const error = new Error(config?.cameraDirect
          ? `${shortModelLabel(config?.model)} melewati batas ${cameraModelTimeoutMs(config?.model)/1000} detik. Kelompok ini langsung dialihkan ke model berikutnya.`
          : (isGeminiModel(config?.model)
            ? 'Gemini tidak memberi respons dalam 75 detik. Kelompok ini akan dialihkan tanpa mengubah kelompok lain.'
            : 'Permintaan AI melewati batas 3 menit dan akan dicoba ulang.'));
        error.status = 408;
        fail(error);
      };
      xhr.onabort = () => {
        if (uploadStalled) {
          const error = new Error('Unggahan tidak bergerak selama 45 detik. Sistem akan mencoba ulang otomatis.');
          error.status = 408;
          fail(error);
          return;
        }
        fail(new DOMException('Proses dibatalkan pengguna.', 'AbortError'));
      };

      activeControllers.add(xhr);
      xhr.send(requestBody);
    });
  }

  async function callCosmos(config, body, onTransport) {
    return callViaProxy(config, body, onTransport);
  }

  function isRetryable(error) {
    if (cancelled || error?.name === 'AbortError') return false;
    if (!error?.status) return true;
    const status = Number(error.status);
    return [408, 409, 425, 429].includes(status) || (status >= 500 && status <= 599);
  }

  function isRetryableCameraFailure(error) {
    if (cancelled || error?.name === 'AbortError') return false;
    const status = Number(error?.status || 0);
    return !status || [400, 404, 408, 409, 425, 429].includes(status) ||
      (status >= 500 && status <= 599) || /JSON valid|array rows|teks hasil/i.test(String(error?.message || ''));
  }

  function cameraModelTimeoutMs(model) {
    return isGeminiModel(model) ? CAMERA_GEMINI_38_TIMEOUT_MS : CAMERA_REQUEST_TIMEOUT_MS;
  }

  function nextFallbackModel(model, config = {}) {
    const chain = config.cameraDirect ? CAMERA_FALLBACK_CHAIN : OCR_FALLBACK_CHAIN;
    const index = chain.indexOf(String(model || '').trim());
    return index >= 0 ? (chain[index + 1] || '') : '';
  }

  function isAutoFallbackEligible(config, error) {
    if (cancelled || error?.name === 'AbortError' || !nextFallbackModel(config?.model, config)) return false;
    if (isR2BridgeFailure(error)) return false;
    const status = Number(error?.status || 0);
    if (config?.cameraDirect && status === 400 && CAMERA_FALLBACK_CHAIN.includes(String(config?.model || '').trim())) return true;
    if (config?.cameraDirect && status === 400 && /model.{0,48}(?:not allowed|not found|unsupported|tidak diizinkan|tidak ditemukan|tidak didukung)/i.test(String(error?.message || ''))) return true;
    if (!status) return true;
    if ([404, 408, 409, 425, 429].includes(status) || (status >= 500 && status <= 599)) return true;
    return /JSON valid|array rows|teks hasil/i.test(String(error?.message || ''));
  }

  function isR2BridgeFailure(error) {
    if (error?.details?.error?.source === 'r2-bridge') return true;
    return /worker exceeded resource limits|error\s*1102|jembatan (?:gambar )?r2|referensi gambar beta|gambar sementara beta/i.test(String(error?.message || ''));
  }

  function isStructuredOutputCompatibilityError(error) {
    const status = Number(error?.status || 0);
    if (![400, 422].includes(status)) return false;
    let details = '';
    try { details = JSON.stringify(error?.details || ''); } catch (_) {}
    return /response[_\s-]?format|json[_\s-]?schema|structured[_\s-]?(?:output|response)|schema.{0,32}(?:unsupported|invalid|unknown|not supported)/i
      .test(`${String(error?.message || '')} ${details}`);
  }

  function isReasoningEffortCompatibilityError(error) {
    const status = Number(error?.status || 0);
    if (![400, 422].includes(status)) return false;
    let details = '';
    try { details = JSON.stringify(error?.details || ''); } catch (_) {}
    return /reasoning[_\s-]?effort|thinking[_\s-]?(?:level|budget)/i
      .test(`${String(error?.message || '')} ${details}`);
  }

  async function callProxyWithRetry(config, body, label = '', hooks = {}) {
    const configuredModel = String(config?.model || body?.model || '').trim();
    let requestModel = String(body?.model || configuredModel).trim();
    const modelState = config?.cameraDirect ? config.cameraModelState : null;
    // Share failures within this batch so queued groups avoid a route that just stalled.
    while (modelState?.blocked.has(requestModel)) {
      const nextModel = nextFallbackModel(requestModel, config);
      const error = modelState.errors.get(requestModel);
      if (!nextModel) throw error || new Error('Model kamera sedang tidak memberi respons. Foto tetap tersimpan untuk dicoba ulang.');
      hooks.onFallback?.({ from: requestModel, to: nextModel, error });
      requestModel = nextModel;
    }
    const requestConfig = config?.cameraDirect
      ? { ...config, model: requestModel, cameraModelDeadline: performance.now() + cameraModelTimeoutMs(requestModel) }
      : (requestModel === configuredModel ? config : { ...config, model: requestModel });
    let requestBody = adaptRequestBodyForModel(body, requestModel, requestConfig);
    const isFallbackModel = OCR_FALLBACK_CHAIN.includes(requestModel);
    const maxAttempts = config?.cameraDirect
      ? CAMERA_MODEL_MAX_ATTEMPTS
      : (isFallbackModel ? OCR_MODEL_MAX_ATTEMPTS : MAX_RETRIES);
    let lastError;
    let structuredCompatibilityRetried = false;
    let reasoningCompatibilityRetried = false;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
      await waitUntilOnline(label);
      try {
        hooks.onAttempt?.(attempt, maxAttempts, requestModel);
        const payload = await callCosmos(requestConfig, requestBody, event => hooks.onTransport?.({ ...event, attempt, maxAttempts, model: requestModel }));
        try {
          // Validasi JSON di sini agar respons terpotong bisa diperbaiki atau dicoba ulang.
          const rows = parseRows(payload, requestConfig.protocol);
          if (requestConfig.cameraDirect && !rows.length) {
            const emptyError = new Error('AI mengembalikan array rows kosong tanpa hasil ekstraksi.');
            emptyError.status = 502;
            throw emptyError;
          }
          payload._mileEffectiveModel = requestModel;
          return payload;
        } catch (parseError) {
          // Camera falls back once instead of adding a second request to repair the same model.
          if (requestConfig.cameraDirect) throw parseError;
          let rawText = '';
          try { rawText = extractTextFromResponse(payload, requestConfig.protocol); } catch (_) {}
          if (!rawText || rawText.length > MAX_JSON_REPAIR_CHARS) throw parseError;

          hooks.onRepair?.({ attempt, maxAttempts, error: parseError });
          const repairedPayload = await callCosmos(
            requestConfig,
            buildJsonRepairBody(requestConfig, rawText, Math.min(7000, Math.max(1600, Math.ceil(rawText.length / 3.6) + 400))),
            event => hooks.onTransport?.({ ...event, attempt, maxAttempts, repair: true, model: requestModel })
          );
          parseRows(repairedPayload, requestConfig.protocol);
          const originalUsage = readBaseUsage(payload, requestConfig.protocol);
          const existingExtra = repairedPayload?._mileAdditionalUsage || {};
          repairedPayload._mileAdditionalUsage = {
            input: Number(existingExtra.input || 0) + Number(originalUsage.input || 0),
            output: Number(existingExtra.output || 0) + Number(originalUsage.output || 0)
          };
          repairedPayload._mileJsonRepaired = true;
          repairedPayload._mileEffectiveModel = requestModel;
          return repairedPayload;
        }
      } catch (error) {
        if (
          !reasoningCompatibilityRetried &&
          isGeminiModel(requestModel) &&
          isReasoningEffortCompatibilityError(error) &&
          requestBody?.reasoning_effort
        ) {
          reasoningCompatibilityRetried = true;
          geminiReasoningEffortUnsupported.add(requestModel);
          requestBody = { ...requestBody };
          delete requestBody.reasoning_effort;
          hooks.onReasoningFallback?.({ error, model: requestModel });
          attempt--;
          continue;
        }
        if (
          !structuredCompatibilityRetried &&
          isGeminiModel(requestModel) &&
          isStructuredOutputCompatibilityError(error) &&
          requestBody?.response_format
        ) {
          structuredCompatibilityRetried = true;
          geminiStructuredOutputUnsupported.add(requestModel);
          requestBody = { ...requestBody };
          delete requestBody.response_format;
          hooks.onStructuredFallback?.({ error, model: requestModel });
          attempt--;
          continue;
        }
        lastError = error;
        hooks.onError?.({ error, model: requestModel, attempt });
        if (modelState && isRetryableCameraFailure(error)) {
          modelState.blocked.add(requestModel);
          modelState.errors.set(requestModel, error);
        }
        const status = Number(error?.status || 0);
        const malformed = /JSON valid|array rows|teks hasil/i.test(String(error.message || ''));
        const bridgeFailure = isR2BridgeFailure(error);
        const modelRetryable = isFallbackModel &&
          status !== 408 &&
          (bridgeFailure
            ? (isRetryable(error) && !/worker exceeded resource limits|error\s*1102/i.test(String(error?.message || '')))
            : (!status || [404, 409, 425, 429].includes(status) || (status >= 500 && status <= 599) || malformed));
        const canRetry = isFallbackModel
          ? modelRetryable
          : (isRetryable(error) || malformed);
        if (!canRetry) {
          if (isAutoFallbackEligible(requestConfig, error)) break;
          throw error;
        }
        if (attempt >= maxAttempts) break;
        let delay = isFallbackModel
          ? OCR_RETRY_DELAY_MS
          : (status === 429
            ? ([8000, 18000][attempt - 1] || 18000)
            : ([1800, 4200, 8500][attempt - 1] || 8500));
        const adjustedDelay = Number(hooks.retryDelay?.({ attempt, nextAttempt: attempt + 1, maxAttempts, delay, error }));
        if (Number.isFinite(adjustedDelay) && adjustedDelay >= delay) delay = adjustedDelay;
        hooks.onRetry?.({ attempt, nextAttempt: attempt + 1, maxAttempts, delay, error });
        setProgress(
          Number($('aiProgressPercent')?.textContent?.replace(/\D/g, '') || 10),
          `Mencoba ulang ${label}`,
          `Percobaan ${attempt + 1}/${maxAttempts} dimulai dalam ${delay < 1000 ? '0,5 detik' : formatDuration(delay / 1000)}.`,
          $('aiProgressUsage')?.textContent || ''
        );
        setTransferProgress(0, `Koneksi terganggu · mencoba lagi ${attempt + 1}/${maxAttempts}`, { error: true });
        await cancellableSleep(delay);
      }
    }
    const nextModel = nextFallbackModel(requestModel, requestConfig);
    if (nextModel && isAutoFallbackEligible(requestConfig, lastError)) {
      hooks.onFallback?.({ from: requestModel, to: nextModel, error: lastError });
      const transition = `${requestModel}->${nextModel}`;
      if (!fallbackAnnouncements.has(transition)) {
        fallbackAnnouncements.add(transition);
        showToast(config.cameraDirect
          ? `${shortModelLabel(requestModel)} terkendala. Memakai ${shortModelLabel(nextModel)} dan melewati model bermasalah untuk sisa batch ini.`
          : `Sebagian kelompok ${shortModelLabel(requestModel)} terkendala. Hanya kelompok tersebut yang dialihkan ke ${shortModelLabel(nextModel)}.`, 'info');
      }
      const fallbackConfig = { ...requestConfig, model: nextModel };
      const fallbackPayload = await callProxyWithRetry(fallbackConfig, adaptRequestBodyForModel(requestBody, nextModel, fallbackConfig), label, hooks);
      const existingChain = Array.isArray(fallbackPayload._mileFallbackChain)
        ? fallbackPayload._mileFallbackChain
        : [nextModel];
      fallbackPayload._mileFallbackChain = [requestModel, ...existingChain];
      fallbackPayload._mileFallbackFrom ||= requestModel;
      return fallbackPayload;
    }
    throw lastError || new Error('Permintaan AI gagal setelah beberapa kali percobaan.');
  }

  function extractTextFromResponse(payload, protocol) {
    if (protocol === 'anthropic') {
      if (typeof payload?.content === 'string') return payload.content;
      if (Array.isArray(payload?.content)) {
        return payload.content.map(block => block?.text || block?.content || '').filter(Boolean).join('\n');
      }
    }
    const content = payload?.choices?.[0]?.message?.content ?? payload?.choices?.[0]?.text ?? payload?.output_text;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) return content.map(part => part?.text || part?.content || '').filter(Boolean).join('\n');
    if (payload?.rows || Array.isArray(payload)) return JSON.stringify(payload);
    throw new Error('Respons API tidak memiliki teks hasil yang dapat dibaca.');
  }

  function findBalancedJson(text) {
    const cleaned = String(text || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim();
    try { return JSON.parse(cleaned); } catch (_) {}
    const starts = [cleaned.indexOf('{'), cleaned.indexOf('[')].filter(i => i >= 0).sort((a, b) => a - b);
    for (const start of starts) {
      const open = cleaned[start];
      const close = open === '{' ? '}' : ']';
      let depth = 0;
      let inString = false;
      let escaped = false;
      for (let i = start; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (inString) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === '"') inString = false;
          continue;
        }
        if (ch === '"') { inString = true; continue; }
        if (ch === open) depth++;
        if (ch === close) depth--;
        if (depth === 0) {
          const candidate = cleaned.slice(start, i + 1);
          try { return JSON.parse(candidate); } catch (_) { break; }
        }
      }
    }
    throw new Error('AI tidak mengembalikan JSON valid. Coba ulangi dengan lebih sedikit halaman per permintaan.');
  }

  function parseRows(payload, protocol) {
    const text = extractTextFromResponse(payload, protocol);
    const parsed = findBalancedJson(text);
    const rows = Array.isArray(parsed) ? parsed : parsed?.rows || parsed?.data || parsed?.result;
    if (!Array.isArray(rows)) throw new Error('JSON AI tidak memiliki array rows.');
    return rows;
  }

  function pick(item, keys, fallback = '') {
    for (const key of keys) {
      if (item && item[key] !== undefined && item[key] !== null) return item[key];
    }
    return fallback;
  }

  function normalizeBoolean(value) {
    if (typeof value === 'boolean') return value;
    return /^(true|ya|yes|1|luar)/i.test(String(value || '').trim());
  }

  function stripCommonArtifacts(value, kind = 'text') {
    let raw = String(value ?? '')
      .replace(/\u0000/g, ' ')
      .replace(/\b(?:CABANG|CARRIAGE)\s*:?\s*245\s+BATAM\b/gi, ' ')
      .replace(/\b(?:TGL\.?\s*TRANS|TGL\.?\s*VALUTA|NO\.?\s*DOKUMEN|URAIAN\s+MUTASI)\b.*$/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Kode mandiri pada dokumen BNI bukan bagian nama, alamat, maupun nomor surat.
    if (kind === 'name') raw = raw.replace(/^\s*[0O]{5,8}\s*$/i, '');
    return raw;
  }

  function stripRecipientPrefix(value) {
    return String(value ?? '')
      .replace(/^\s*(?:KEPADA\s+(?:YANG\s+TERHORMAT|YTH\.?)|YTH\.?|ATTN\.?)\s*[:.,\-]?\s*/i, '')
      .trim();
  }

  function isRecipientMachineCode(token) {
    const compact = String(token || '')
      .normalize('NFKC')
      .replace(/^[([{]+|[)\]},.;:]+$/g, '')
      .replace(/[\s/_.-]+/g, '');
    if (compact.length < 8) return false;
    return /\p{L}/u.test(compact) && /\d/u.test(compact) && (compact.match(/\d/g) || []).length >= 3;
  }

  function stripRecipientMachineCodes(value) {
    return String(value ?? '')
      .split(/\s+/)
      .filter(token => token && !isRecipientMachineCode(token))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripSubjectLabel(value) {
    return String(value ?? '')
      .replace(/^\s*(?:PERIHAL(?:\s+SURAT)?|HAL|SUBJECT)\s*(?::|[-–—])?\s*/i, '')
      .trim();
  }

  function stripOfficialReferenceLabel(value) {
    return String(value ?? '')
      .replace(/^\s*(?:(?:NOMOR|NO\.?)\s*(?:SURAT)?|REF(?:ERENSI)?|REFERENCE)(?![A-Z0-9])\s*[:#-]?\s*/i, '')
      .trim();
  }

  function compactOfficialReference(value) {
    const raw = String(value ?? '').replace(/\s+/g, ' ').trim();
    if (!isStructuredOfficialReference(raw)) return raw;
    return raw
      .replace(/\s*([/.])\s*/g, '$1')
      .replace(/\s*-\s*/g, '-')
      .trim();
  }

  function isStructuredOfficialReference(value) {
    const raw = stripOfficialReferenceLabel(value);
    const separatorCount = (raw.match(/[/.]/g) || []).length;
    return /^\d+\s*[/.]/.test(raw) || (/\d/.test(raw) && separatorCount >= 2);
  }

  function normalizeOfficialReference(value) {
    return normalizeAIText(compactOfficialReference(stripOfficialReferenceLabel(value)), 'reference');
  }

  function normalizeAIText(value, kind = 'text') {
    let raw = stripCommonArtifacts(value, kind);
    if (!raw) return '';
    const core = window.__mileCore;
    if (kind === 'name') {
      raw = stripRecipientMachineCodes(stripRecipientPrefix(raw));
      if (core?.cleanRecipientName) return core.cleanRecipientName(raw);
    }
    if (kind === 'reference') {
      raw = stripSubjectLabel(raw);
      if (/^(?:245\s+BATAM|CABANG|CARRIAGE)$/i.test(raw)) return '';
      if (core?.cleanReference) return core.cleanReference(raw);
    }
    if (core?.cleanArtifacts) return core.cleanArtifacts(raw);
    return raw.toUpperCase();
  }

  function normalizeAIPhone(value, rawLines = []) {
    const direct = String(value ?? '').trim();
    if (containsReviewMarker(direct)) return direct.toUpperCase();
    const joined = [direct, ...normalizeRawLines(rawLines)].join(' ');
    const candidates = joined.match(/(?:\+?62|0)[\s().-]*8(?:[\s().-]*\d){7,12}/g) || [];
    for (const candidate of candidates) {
      let digits = String(candidate).replace(/\D/g, '');
      if (digits.startsWith('62')) digits = `0${digits.slice(2)}`;
      if (/^08\d{7,12}$/.test(digits)) return digits;
    }
    return '';
  }

  function splitMixedNameAddress(name, address) {
    const pattern = /\b(?:JL\.?|JALAN|RUKO|PERUM(?:AHAN)?|KOMP(?:LEK)?|KAVLING|GEDUNG|PASIR\s+PUTIH\s+RESIDENCE)\b/i;
    const match = pattern.exec(name);
    if (!match || match.index < 5) return { name, address };
    const moved = name.slice(match.index).trim();
    const cleanName = name.slice(0, match.index).trim();
    return {
      name: cleanName,
      address: [moved, address].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
    };
  }

  function normalizeReviewFields(value) {
    if (Array.isArray(value)) return value.map(item => String(item || '').trim()).filter(Boolean);
    if (typeof value === 'string') return value.split(/[,;|]/).map(item => item.trim()).filter(Boolean);
    return [];
  }

  function clampConfidence(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0.75;
    return Math.max(0, Math.min(1, number));
  }

  function containsReviewMarker(value) {
    return /PERLU[\s._-]*(?:DI[\s._-]*)?CEK/i.test(String(value || ''));
  }

  function normalizeRawLines(value) {
    const source = Array.isArray(value)
      ? value
      : (typeof value === 'string' ? value.split(/\r?\n|\s*\|\s*/) : []);
    return source
      .map(line => String(line ?? '').replace(/\u0000/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  function isAdministrativeLine(line) {
    return /^(?:CABANG|CARRIAGE)\b|^245\s+BATAM$|^(?:TGL\.?\s*TRANS|TGL\.?\s*VALUTA|NO\.?\s*DOKUMEN|URAIAN\s+MUTASI)\b/i.test(line);
  }

  function isAddressLine(line) {
    return /^(?:JL\.?|JALAN|RUKO|PERUM(?:AHAN)?|KOMP(?:LEK)?|KAVLING|GEDUNG|BLOK|KAMPUNG|PASIR\s+PUTIH\s+RESIDENCE)\b/i.test(line);
  }

  function isPhoneLine(line) {
    const value = String(line || '').trim();
    return /^(?:NO\.?\s*)?(?:HP|TELP?\.?|TELEPON|PHONE|WA|WHATSAPP)\b/i.test(value) || /(?:\+?62|0)[\s().-]*8(?:[\s().-]*\d){7,12}/.test(value);
  }

  function isReferenceLine(line) {
    return /^(?:(?:NOMOR|NO\.?)\s*(?:SURAT)?|REF(?:ERENSI)?|REFERENCE|PERIHAL(?:\s+SURAT)?|HAL|SUBJECT)\b/i.test(String(line || '').trim());
  }

  function extractReferenceFromLines(lines) {
    const normalizedLines = normalizeRawLines(lines);
    for (const line of normalizedLines) {
      if (!/^(?:NOMOR(?:\s+SURAT)?|NO\.?\s+SURAT|REF(?:ERENSI)?|REFERENCE)(?![A-Z0-9])/i.test(line)) continue;
      const normalized = normalizeOfficialReference(line);
      if (normalized) return normalized;
    }
    for (let index = 0; index < normalizedLines.length; index++) {
      const line = normalizedLines[index];
      if (!/^(?:PERIHAL(?:\s+SURAT)?|HAL|SUBJECT)\b/i.test(line)) continue;
      const inlineCandidate = stripSubjectLabel(line);
      const nextLine = normalizedLines[index + 1] || '';
      const candidate = inlineCandidate || (
        nextLine && !isAdministrativeLine(nextLine) && !isAddressLine(nextLine) && !isPhoneLine(nextLine)
          ? nextLine
          : ''
      );
      const normalized = normalizeAIText(candidate, 'reference');
      if (normalized) return normalized;
    }
    return '';
  }

  function compactReferenceCandidate(value) {
    return String(value || '').toUpperCase().replace(/[\s.,/_\-:]/g, '');
  }

  function isIgnoredBniStandaloneCode(value) {
    const raw = String(value || '').trim().toUpperCase();
    if (!raw) return false;
    const compact = compactReferenceCandidate(raw);
    if (/^294\d{2}$/.test(compact)) return false; // kode pos Batam tetap dipertahankan
    if (/^[0-9O]{5,8}(?:[?*]+)?$/.test(compact)) return true;
    return /^(?:DONGDOI|DONGD0I|DONGD01|OOOOOO|OOOOO|00000O|O00000)$/i.test(compact);
  }

  function normalizeBniReference(value) {
    const raw = String(value || '').trim().toUpperCase();
    if (!raw || /^(?:245\s+BATAM|CABANG|CARRIAGE)$/i.test(raw)) return '';
    if (isIgnoredBniStandaloneCode(raw)) return '';

    // Tanda PERLU DICEK yang hanya berasal dari kode mandiri juga dibuang.
    if (containsReviewMarker(raw) && /(?:DONGD|OOOO|0000|KODE|TIDAK\s+TERBACA)/i.test(raw)) return '';

    // Nomor surat nyata biasanya memiliki digit dan pemisah/komponen alfabet.
    const hasDigit = /\d/.test(raw);
    const hasLetter = /[A-Z]/.test(raw);
    const hasSeparator = /[\/\-]/.test(raw);
    if (hasDigit && (hasSeparator || hasLetter)) return raw.replace(/\s+/g, ' ').trim();
    return '';
  }

  function removeIgnoredBniCodesFromAddress(value, options = {}) {
    const preserveNationalPostcode = isNationalDestinationMode(getDestinationMode(options));
    return String(value || '')
      .split(/\s*,\s*/)
      .map(part => part.trim())
      .filter(part => part && (preserveNationalPostcode && /^[1-9]\d{4}$/.test(part) || !isIgnoredBniStandaloneCode(part)))
      .join(', ')
      .replace(/\b(?:DONGDOI|DONGD0I|DONGD01|OOOOOO)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/(?:,\s*){2,}/g, ', ')
      .replace(/^,\s*|\s*,$/g, '')
      .trim();
  }

  function normalizeAddressPunctuation(value) {
    return String(value || '')
      .replace(/\s*\/\s*/g, ', ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/(?:,\s*){2,}/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/^,\s*|\s*,$/g, '')
      .trim();
  }

  function extractPrintedZip(address) {
    const matches = String(address || '').match(/\b\d{5}\b/g);
    return matches?.length ? matches[matches.length - 1] : '';
  }

  function ensureBatamCity(address, options = {}) {
    const value = normalizeAddressPunctuation(address);
    if (isNationalDestinationMode(getDestinationMode(options))) return value;
    const zip = extractPrintedZip(value);
    if (!/^294\d{2}$/.test(zip) || /\bBATAM\b/i.test(value)) return value;
    return value.replace(new RegExp(`\\s*,?\\s*${zip}\\b`), `, BATAM ${zip}`);
  }


  const BATAM_AREA_PATTERN = /\b(?:BATAM|BATAM\s+KOTA|BELIAN|BENGKONG|BATU\s+AMPAR|BATU\s+AJI|BULANG|GALANG|LUBUK\s+BAJA|NONGSA|SAGULUNG|SEKUPANG|SEI\s+BEDUK|SUNGAI\s+BEDUK|TIBAN|BALOI|NAGOYA|JODOH|KABIL|MUKA\s+KUNING|TANJUNG\s+UNCANG|BARELANG|PIAYU|TEMBESI|PUNGGUR|TELUK\s+TERING)\b/i;

  function classifyOutsideBatam(address, aiFlag) {
    const value = normalizeAddressPunctuation(address).toUpperCase();
    const printedZip = extractPrintedZip(value);

    if (/\bBELAKANG[\s.-]*PADANG\b/.test(value) || /^2949[1-6]$/.test(printedZip)) {
      return { outside: true, reason: 'Belakang Padang menggunakan transaksi CN, di luar layanan lokal Batam.' };
    }

    // Bukti lokal yang kuat selalu mengalahkan salah deteksi AI.
    if (/^294\d{2}$/.test(printedZip) || BATAM_AREA_PATTERN.test(value)) {
      return { outside: false, reason: '' };
    }

    // Kode pos tercetak di luar kelompok Kota Batam merupakan bukti yang jelas.
    if (/^\d{5}$/.test(printedZip) && !/^294\d{2}$/.test(printedZip)) {
      return { outside: true, reason: `Kode pos ${printedZip} bukan kelompok kode pos Kota Batam (294xx).` };
    }

    if (normalizeBoolean(aiFlag)) {
      return { outside: true, reason: 'AI membaca kota/kabupaten tujuan berada di luar Kota Batam.' };
    }

    return { outside: false, reason: '' };
  }

  function parseBniStructure(rawLines, fallback) {
    let lines = normalizeRawLines(rawLines)
      .filter(line => !isAdministrativeLine(line));

    const greetingIndex = lines.findIndex(line => /^(?:KEPADA\s+(?:YANG\s+TERHORMAT|YTH\.?)|YTH\.?|ATTN\.?)\b/i.test(line));
    if (greetingIndex >= 0) {
      const greeting = lines[greetingIndex];
      const remainder = stripRecipientPrefix(greeting);
      lines = lines.slice(greetingIndex + 1);
      if (remainder) lines.unshift(remainder);
    }

    lines = lines
      .map(line => stripCommonArtifacts(line))
      .filter(Boolean)
      .filter((line, index, arr) => !(line.toUpperCase() === 'PT' && arr.some(other => /\bPT\b/i.test(other) && other !== line)));

    // Kode angka mandiri dan hasil OCR rekaan atas kode itu dibuang total.
    const ignoredCodeIndexes = new Set();
    lines.forEach((line, index) => {
      if (isIgnoredBniStandaloneCode(line)) ignoredCodeIndexes.add(index);
    });

    let addressStart = lines.findIndex(isAddressLine);
    if (addressStart < 0 && fallback.address) addressStart = 1;

    const beforeAddress = addressStart > 0 ? lines.slice(0, addressStart) : [];
    const afterAddress = addressStart >= 0 ? lines.slice(addressStart) : [];

    const nameFromLines = beforeAddress
      .filter((_, index) => !ignoredCodeIndexes.has(index))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    const addressFromLines = afterAddress
      .filter((_, index) => !ignoredCodeIndexes.has(addressStart + index))
      .filter(line => !isIgnoredBniStandaloneCode(line))
      .filter(line => !isPhoneLine(line) && !isReferenceLine(line))
      .join(', ');

    let name = nameFromLines || fallback.name || '';
    let address = addressFromLines || fallback.address || '';
    const noSurat = normalizeBniReference(fallback.noSurat) || extractReferenceFromLines(lines);

    name = stripRecipientMachineCodes(stripRecipientPrefix(name))
      .replace(/\bPT\s+PT\b/gi, 'PT')
      .replace(/\s+/g, ' ')
      .trim();

    address = normalizeAddressPunctuation(removeIgnoredBniCodesFromAddress(address));
    const cleanedRawLines = lines.filter((_, index) => !ignoredCodeIndexes.has(index));
    return { name, address, noSurat, rawLines: cleanedRawLines };
  }

  function looksSuspiciousRow(row) {
    if (!row.name || !row.address) return true;
    if (row.aiConfidence < SMART_CONFIDENCE_THRESHOLD) return true;
    if (row.aiReviewFields.length) return true;
    if (containsReviewMarker(`${row.name} ${row.address} ${row.noSurat}`)) return true;
    if (/^\s*(?:KEPADA|YTH|ATTN)\b/i.test(row.name)) return true;
    if (row.name.length > 72) return true;
    if (/\b(?:JL\.?|JALAN|RUKO|PERUM(?:AHAN)?|KOMP(?:LEK)?|KAVLING|GEDUNG)\b/i.test(row.name)) return true;
    if (/\b(?:CABANG|CARRIAGE|TGL\s*TRANS|TGL\s*VALUTA|NO\s*DOKUMEN|URAIAN\s+MUTASI)\b/i.test(`${row.name} ${row.address} ${row.noSurat}`)) return true;
    return false;
  }

  function needsCameraAudit(row) {
    if (!row.name || !row.address) return true;
    if (containsReviewMarker(row.name) || containsReviewMarker(row.address)) return true;
    // Skor perkiraan dari penanda review bukan keyakinan yang diberikan AI.
    // Keraguan ringan dan field opsional tetap ditangani pemeriksaan operator.
    return row.aiConfidenceExplicit === true && row.aiConfidence < CAMERA_AUDIT_CONFIDENCE_THRESHOLD;
  }

  function normalizeRows(aiRows, template, pageOffset = 0, options = {}) {
    const core = window.__mileCore;
    const destinationMode = getDestinationMode(options);
    const nationalMode = isNationalDestinationMode(destinationMode);
    const destinationOptions = { destinationMode };
    const expectedPages = Array.isArray(options.expectedPages)
      ? options.expectedPages.map(Number).filter(Number.isFinite)
      : [];
    const expectedPageSet = new Set(expectedPages);
    return aiRows.map((item, index) => {
      let name = normalizeAIText(pick(item, ['nama_penerima', 'nama', 'name', 'penerima']), 'name');
      let address = normalizeAIText(pick(item, ['alamat_penerima', 'alamat', 'address', 'destination_address']), 'address');
      const rawLines = normalizeRawLines(pick(item, ['raw_lines', 'baris_mentah', 'lines', 'transcription'], []));
      const subject = pick(item, ['perihal_surat', 'perihal', 'hal', 'subject'], '');
      const directReferenceValues = ['nomor_resmi', 'nomor_surat_resmi', 'nomor', 'nomor_surat', 'no_surat', 'surat', 'ref', 'reference']
        .map(key => item?.[key])
        .filter(value => value !== undefined && value !== null && String(value).trim());
      const directReference = directReferenceValues.find(isStructuredOfficialReference) || directReferenceValues[0] || '';
      let noSurat = normalizeOfficialReference(directReference) ||
        normalizeAIText(subject, 'reference') ||
        extractReferenceFromLines(rawLines);
      let phone = normalizeAIPhone(pick(item, ['nomor_hp', 'no_hp', 'phone', 'telepon', 'telp', 'whatsapp', 'wa']), rawLines);


      const split = splitMixedNameAddress(name, address);
      name = split.name;
      address = ensureBatamCity(removeIgnoredBniCodesFromAddress(split.address, destinationOptions), destinationOptions);
      if (/^(?:245\s+BATAM|CABANG|CARRIAGE)$/i.test(noSurat) || isIgnoredBniStandaloneCode(noSurat)) noSurat = '';
      const cleanedRawLines = rawLines.filter(line => nationalMode && /^[1-9]\d{4}$/.test(line) || !isIgnoredBniStandaloneCode(line));

      const fallbackPage = expectedPages[index] || pageOffset + index + 1;
      const parsedPage = Number(pick(item, ['page', 'halaman', 'page_number'], fallbackPage)) || fallbackPage;
      const page = expectedPageSet.size && !expectedPageSet.has(parsedPage) ? fallbackPage : parsedPage;
      const outsideAssessment = classifyOutsideBatam(
        address,
        pick(item, ['di_luar_batam', 'luar_batam', 'outside_batam'], false)
      );
      const outsideBatam = outsideAssessment.outside;
      let aiReviewFields = normalizeReviewFields(pick(item, ['perlu_dicek_fields', 'review_fields', 'uncertain_fields'], []));
      if (containsReviewMarker(noSurat) && !aiReviewFields.includes('nomor_surat')) aiReviewFields.push('nomor_surat');
      if (containsReviewMarker(phone) && !aiReviewFields.includes('nomor_hp')) aiReviewFields.push('nomor_hp');
      if (containsReviewMarker(name) && !aiReviewFields.includes('nama_penerima')) aiReviewFields.push('nama_penerima');
      if (containsReviewMarker(address) && !aiReviewFields.includes('alamat_penerima')) aiReviewFields.push('alamat_penerima');

      const rawConfidence = pick(item, ['confidence', 'keyakinan', 'score'], null);
      const confidenceNumber = Number(rawConfidence);
      const hasConfidence = ['number', 'string'].includes(typeof rawConfidence) &&
        String(rawConfidence).trim() !== '' && Number.isFinite(confidenceNumber) &&
        confidenceNumber >= 0 && confidenceNumber <= 1;
      // Simpan apakah skor benar-benar diberikan AI agar skor perkiraan untuk
      // review pengguna tidak ikut memicu audit kamera.
      const aiConfidence = hasConfidence
        ? clampConfidence(rawConfidence)
        : (aiReviewFields.length ? 0.74 : 0.95);
      const printedZip = extractPrintedZip(address);
      const zip = core?.resolveZipCode
        ? core.resolveZipCode(address, template, printedZip, destinationOptions)
        : (nationalMode ? printedZip : (printedZip || (core?.getZipCodeFromAddress ? core.getZipCodeFromAddress(address, template) : '29411')));
      const row = {
        noSurat, name, phone: phone || '0', zip, address,
        act: 0.2, p: nationalMode ? 0 : 10, l: nationalMode ? 0 : 10, t: nationalMode ? 0 : 10, cw: '0.20', destinationMode,
        ...(nationalMode ? { _printedPostcode: printedZip, postcodeSource: printedZip ? 'label' : (zip ? 'database' : '') } : {}),
        outsideBatam, outsideBatamReason: outsideAssessment.reason,
        sourcePage: page, aiConfidence, aiConfidenceExplicit: hasConfidence, aiReviewFields,
        rawLines: cleanedRawLines, bniMode: false
      };
      if (nationalMode) {
        const postalMatch = core?.getNationalPostcodeMatch?.(row, destinationOptions);
        const matchedCity = String(postalMatch?.selected?.city || '').toUpperCase().replace(/^KOTA\s+/, '').trim();
        if (postalMatch?.status === 'needs_review') {
          row.zip = '';
          row.postcodeSource = printedZip ? 'label' : '';
        }
        if (postalMatch?.status === 'matched' && matchedCity) {
          row.zip = postalMatch.postcode;
          row.postcodeSource = printedZip ? 'label' : 'database';
          row.outsideBatam = matchedCity !== 'BATAM';
          row.outsideBatamReason = row.outsideBatam ? `Tujuan ${postalMatch.selected.city}, ${postalMatch.selected.province} dari database wilayah.` : '';
          if (destinationMode === 'mixed' && matchedCity === 'BATAM') row.p = row.l = row.t = 10;
        }
      }
      row.needsVerification = looksSuspiciousRow(row);
      return row;
    }).filter(row => row.name || row.address || row.noSurat);
  }

  function rowsForVerification(rows) {
    return rows.map(row => ({
      page: row.sourcePage,
      nama_penerima: row.name,
      alamat_penerima: row.address,
      nomor_hp: row.phone === '0' ? '' : row.phone,
      nomor_surat: row.noSurat,
      di_luar_batam: row.outsideBatam,
      perlu_dicek_fields: row.aiReviewFields
    }));
  }

  function verificationPages(config, rows, expectedPages = []) {
    const profile = IMAGE_PROFILES[config.accuracyMode] || IMAGE_PROFILES[DEFAULT_ACCURACY_MODE];
    const policy = config.cameraDirect
      ? 'low-confidence'
      : (['all', 'none'].includes(profile.verify) ? profile.verify : (config.verificationPolicy || profile.verify));
    const expected = [...new Set((expectedPages.length ? expectedPages : rows.map(row => row.sourcePage))
      .map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
    if (policy === 'none') return [];
    if (policy === 'all') return expected;

    const rowsByPage = new Map();
    rows.forEach(row => {
      const page = Number(row.sourcePage);
      if (!Number.isFinite(page)) return;
      const list = rowsByPage.get(page) || [];
      list.push(row);
      rowsByPage.set(page, list);
    });

    const audit = new Set();
    expected.forEach(page => {
      const pageRows = rowsByPage.get(page) || [];
      const needsAudit = policy === 'low-confidence'
        ? (!pageRows.length || pageRows.some(needsCameraAudit))
        : (pageRows.length !== 1 || pageRows.some(row => row.needsVerification || looksSuspiciousRow(row)));
      if (needsAudit) audit.add(page);
    });
    return [...audit].sort((a, b) => a - b);
  }

  function shouldVerifyChunk(config, rows, expectedPages = []) {
    return verificationPages(config, rows, expectedPages).length > 0;
  }

  function mergeVerifiedRows(originalRows, verifiedRows, auditedPages = []) {
    const audited = new Set(auditedPages.map(Number).filter(Number.isFinite));
    const originalByPage = new Map();
    originalRows.forEach(row => {
      const page = Number(row.sourcePage);
      if (!originalByPage.has(page)) originalByPage.set(page, row);
    });
    const verifiedByPage = new Map();
    verifiedRows.forEach(row => {
      const page = Number(row.sourcePage);
      if (!audited.has(page)) return;
      const list = verifiedByPage.get(page) || [];
      const original = originalByPage.get(page);
      const preserveOfficialReference = original?.noSurat && isStructuredOfficialReference(original.noSurat) && !isStructuredOfficialReference(row.noSurat);
      const preserveMissingReference = !row.noSurat && original?.noSurat;
      const replacement = { ...row };
      if (preserveOfficialReference || preserveMissingReference) replacement.noSurat = original.noSurat;
      // An incomplete audit must not erase fields already read from the same photo.
      for (const [field, reviewField] of [['name', 'nama_penerima'], ['address', 'alamat_penerima'], ['phone', 'nomor_hp']]) {
        if ((!usableCameraField(replacement[field]) || (field === 'phone' && replacement[field] === '0')) && usableCameraField(original?.[field])) {
          replacement[field] = original[field];
          replacement.aiReviewFields = (replacement.aiReviewFields || []).filter(value => value !== reviewField || original.aiReviewFields?.includes(value));
          if (field === 'address') for (const key of ['zip', 'outsideBatam', 'outsideBatamReason', '_printedPostcode', 'postcodeSource']) replacement[key] = original[key];
        }
      }
      list.push(replacement);
      verifiedByPage.set(page, list);
    });

    const merged = originalRows.filter(row => !audited.has(Number(row.sourcePage)) || !verifiedByPage.has(Number(row.sourcePage)));
    auditedPages.forEach(page => {
      const replacements = verifiedByPage.get(Number(page));
      if (replacements?.length) merged.push(...replacements);
    });
    return merged.sort((a, b) => Number(a.sourcePage || 0) - Number(b.sourcePage || 0));
  }

  function usableCameraField(value) {
    return Boolean(String(value || '').trim()) && !containsReviewMarker(value) && !/^[.\s-]+$/.test(String(value));
  }

  function readableCameraRow(row) {
    return usableCameraField(row.name) && usableCameraField(row.address);
  }

  async function recoverCameraPages(initialRows, expectedPages, retryPage) {
    let rows = initialRows.slice();
    const attemptedPages = new Set();
    let attempts = 0;
    const missing = () => expectedPages.filter(page => !rows.some(row => Number(row.sourcePage) === page && readableCameraRow(row)));
    for (let round = 1; round <= 2; round++) {
      const pages = missing();
      if (!pages.length) break;
      const run = createTaskPool(2);
      const recovered = await Promise.all(pages.map(page => run(async () => {
        attempts++; attemptedPages.add(page);
        try {
          const result = await retryPage(page, round);
          return { page, rows: result.filter(row => Number(row.sourcePage) === page) };
        } catch (error) {
          if (error?.name === 'AbortError') throw error;
          return { page, rows: [] };
        }
      })));
      for (const result of recovered) rows = mergeVerifiedRows(rows, result.rows, [result.page]);
    }
    return { rows, failedPages: missing(), attemptedPages: [...attemptedPages], attempts };
  }

  function readBaseUsage(payload, protocol) {
    if (protocol === 'anthropic') {
      return { input: payload?.usage?.input_tokens || 0, output: payload?.usage?.output_tokens || 0 };
    }
    return {
      input: payload?.usage?.prompt_tokens || payload?.usage?.input_tokens || 0,
      output: payload?.usage?.completion_tokens || payload?.usage?.output_tokens || 0
    };
  }

  function getUsage(payload, protocol) {
    const base = readBaseUsage(payload, protocol);
    const extra = payload?._mileAdditionalUsage || {};
    return {
      input: Number(base.input || 0) + Number(extra.input || 0),
      output: Number(base.output || 0) + Number(extra.output || 0)
    };
  }

  async function testConnection() {
    const button = $('testAiConnection');
    let probeJobId = '';
    try {
      const configured = await checkServerConfiguration({ showFeedback: true });
      if (!configured) {
        throw new Error('Konfigurasi Secure Gateway belum lengkap. Periksa tiga secret Cloudflare lalu deploy ulang.');
      }
      const config = getConfig();
      const testViaR2 = !config.cameraDirect && config.networkProfile.key === 'unstable';
      const transportLabel = testViaR2 ? 'R2 pemulihan' : (config.cameraDirect ? 'Kamera Direct tanpa R2' : 'Turbo langsung');
      if (testViaR2 && !lastBetaImagesConfigured) {
        throw new Error('Penyimpanan gambar R2 Beta belum dikonfigurasi untuk mode Hemat data.');
      }
      saveNonSecretConfig();
      button.disabled = true;
      button.textContent = testViaR2 ? 'Menguji jalur R2…' : 'Menguji jalur Turbo…';
      setFeedback(`Menguji jalur ${transportLabel} dan ${config.model} dengan satu gambar sungguhan…`);
      const probe = createOcrProbe();
      const probeBlob = await createBetaProbeBlob(probe.code);
      let probeReference;
      if (testViaR2) {
        probeJobId = createBetaJobId();
        probeReference = await uploadBetaImageWithRetry(probeJobId, 0, 'probe', probeBlob);
      } else {
        probeReference = await blobToDataUrl(probeBlob);
      }
      const body = buildApiBody(
        config,
        probe.prompt,
        [{ page: 1, label: 'UJI GAMBAR BETA', url: probeReference }],
        2048
      );
      // The answer exists only in the image. A text-only model cannot pass by
      // copying the expected code from the prompt or a rows response schema.
      delete body.response_format;
      if (!String(config.model).startsWith('gpt-')) delete body.reasoning_effort;
      const payload = await callCosmos(config, body);
      const text = extractTextFromResponse(payload, 'openai').trim().slice(0, 120);
      if (!verifyOcrProbe(text, probe.code)) {
        throw new Error(`AI merespons tetapi belum berhasil membaca gambar melalui jalur ${transportLabel}.`);
      }
      const usage = getUsage(payload, 'openai');
      const usageText = usage.input || usage.output ? ` · ${formatUsage(usage)}` : '';
      const transportText = payload?._mileTransport ? ` melalui ${payload._mileTransport}` : '';
      setFeedback(`Jalur ${transportLabel} dan layanan AI siap${transportText}. Gambar berhasil dibaca${usageText}`, 'success');
      showToast(`Jalur ${transportLabel} dan AI siap digunakan.`, 'success');
    } catch (error) {
      setFeedback(`Tes jalur gambar gagal: ${error.message}`, 'error');
      showToast(`Tes jalur gambar gagal: ${error.message}`, 'error');
    } finally {
      await cleanupBetaImages(probeJobId);
      button.disabled = false;
      button.textContent = 'Tes layanan AI';
      refreshConfigStatus();
    }
  }

  async function processPDFFile(file, options = {}) {
    const core = window.__mileCore;
    const destinationMode = getDestinationMode(options);
    if (!core) {
      alert('Aplikasi mile.posnew.com belum siap. Muat ulang halaman.');
      return;
    }
    cancelled = false;
    fallbackAnnouncements.clear();
    betaRemoteFallbackAnnounced = false;
    let cameraImages = [];
    try {
      cameraImages = normalizeCameraImages(options.cameraImages);
    } catch (error) {
      showToast(error.message, 'error');
      core.processNextInQueue();
      return { status: 'FAILED', error: error.message, destinationMode };
    }
    const directCameraInput = cameraImages.length > 0;
    const inputName = directCameraInput
      ? String(options.name || `Kamera - ${cameraImages.length} foto`)
      : String(file?.name || 'PDF');
    const startedAt = performance.now();
    startStopwatch(startedAt);
    setProgress(1, 'Memeriksa berkas dan koneksi', `${directCameraInput ? 'Validasi foto kamera' : 'Validasi PDF'} dan layanan AI sedang dilakukan…`);
    setTransferProgress(0, 'Belum ada data yang dikirim');
    setProgressStats({ renderedPages: 0, totalPages: 0, completedChunks: 0, totalChunks: 0 });

    let config;
    try {
      if (directCameraInput) {
        if (!isCameraDirectMode()) throw new Error('Jalur gambar langsung hanya tersedia dari halaman kamera.');
        if (cameraImages.length > MAX_PAGES) throw new Error(`Jumlah gambar melebihi batas ${MAX_PAGES}.`);
      } else {
        if (!file || file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name || '')) throw new Error('Berkas bukan PDF.');
        if (file.size > MAX_PDF_BYTES) throw new Error('Ukuran PDF melebihi 80 MB. Kompres PDF lalu coba lagi.');
        if (typeof window.pdfjsLib === 'undefined') {
          if (!window.MileVendorLoader?.loadPdfJs) throw new Error('Pemuat library PDF tidak tersedia. Muat ulang halaman.');
          setProgress(1, 'Memuat pembaca PDF', 'Library PDF dimuat hanya saat jalur kompatibilitas membutuhkannya…');
          await window.MileVendorLoader.loadPdfJs();
        }
      }
      const configured = await checkServerConfiguration({ showFeedback: true });
      if (!configured) {
        if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
        throw new Error('Layanan AI belum dapat dijangkau. Periksa sinyal internet atau konfigurasi server lalu coba lagi.');
      }
      config = { ...getConfig(), destinationMode };
      if (isNationalDestinationMode(config.destinationMode)) {
        setProgress(1, 'Memuat kode pos nasional', 'Menyiapkan pencocokan wilayah tujuan seluruh Indonesia…');
        await prepareDestinationData(config);
      }
      if (config.cameraDirect) config.cameraModelState = { blocked: new Set(), errors: new Map() };
      saveNonSecretConfig();
    } catch (error) {
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
      stopStopwatch(elapsed, 0);
      hideProgress();
      $('aiConfigPanel')?.setAttribute('open', '');
      showToast(error?.name === 'AbortError' ? `Proses ${directCameraInput ? 'kamera' : 'PDF'} dibatalkan.` : error.message, error?.name === 'AbortError' ? 'info' : 'error');
      core.processNextInQueue();
      return { status: error?.name === 'AbortError' ? 'CANCELLED' : 'FAILED', error: error.message, destinationMode };
    }

    let pdf = null;
    let pageCount = 0;
    let completedRowCount = 0;
    const totalUsage = { input: 0, output: 0 };
    const betaJobId = createBetaJobId();
    const betaPerf = {
      renderMs: 0, uploadMs: 0, aiMs: 0, auditMs: 0,
      remotePages: 0, base64Pages: 0, r2Failures: 0,
      fallbackRequests: 0, fallbackReasons: {}, fallbackModels: [], auditPages: 0, geminiSuccesses: 0,
      chunkTimings: []
    };
    const runRender = createTaskPool(BETA_PREPARE_CONCURRENCY);
    try {
      if (directCameraInput) {
        pageCount = cameraImages.length;
        pdf = { numPages: pageCount, cleanup() {}, destroy() {} };
        const totalBytes = cameraImages.reduce((total, image) => total + image.blob.size, 0);
        setProgress(3, 'Foto kamera siap', `${pageCount} foto (${formatBytes(totalBytes)}) dibaca langsung tanpa membuat PDF.`);
        setTransferProgress(0, 'Foto asli siap · belum mengirim gambar');
      } else {
        setProgress(2, 'Membaca PDF', `Membuka ${file.name}…`);
        setTransferProgress(0, `Membaca ${formatBytes(file.size)} dari perangkat`);
        const bytes = await fileToArrayBuffer(file, (loaded, total) => {
          const ratio = total ? loaded / total : 0;
          setProgress(1 + ratio * 2, 'Membaca PDF', `${formatBytes(loaded)} dari ${formatBytes(total)} telah dibaca dari perangkat.`);
          setTransferProgress(ratio * 100, 'Membaca PDF dari perangkat');
        });
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs/pdf.worker.min.js?v=20260909-beta-r2.1';
        pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
        pageCount = pdf.numPages;
        if (pdf.numPages > MAX_PAGES) throw new Error(`PDF memiliki ${pdf.numPages} halaman. Batas maksimal adalah ${MAX_PAGES} halaman.`);
        if (pdf.numPages > 150) showToast('PDF besar terdeteksi. Biarkan tab tetap terbuka sampai proses selesai.', 'info');
        setTransferProgress(0, 'PDF siap · belum mengirim gambar halaman');
      }

      config = {
        ...config,
        bniMode: false,
        accuracyMode: config.accuracyMode === 'auto' ? 'balanced' : config.accuracyMode
      };

      betaRemoteImagesAvailable = !config.cameraDirect && config.networkProfile.key === 'unstable' && lastBetaImagesConfigured;
      setProgress(4, 'Menyiapkan halaman pertama', betaRemoteImagesAvailable
        ? 'Mode pemulihan R2 siap · pemrosesan hemat data dimulai.'
        : (config.cameraDirect
          ? `Mode Kamera Direct siap · ${CAMERA_BATCH_SIZE} gambar per permintaan × hingga ${CAMERA_AI_CONCURRENCY} jalur paralel tanpa R2. Audit hanya bila keyakinan rendah atau data utama tidak terbaca.`
          : 'Mode Turbo langsung siap · gambar tidak menunggu unggah R2.'));
      setTransferProgress(0, betaRemoteImagesAvailable ? 'Mulai menyiapkan gambar melalui R2' : 'Mulai menyiapkan gambar langsung');

      const chunks = [];
      for (let start = 1; start <= pdf.numPages; start += config.pagesPerRequest) {
        chunks.push({ start, end: Math.min(pdf.numPages, start + config.pagesPerRequest - 1) });
      }

      const results = new Array(chunks.length);
      const pendingAudits = new Array(chunks.length);
      const failedPages = new Set();
      const auditFailedPages = new Set();
      const chunkErrors = [];
      const chunkStates = chunks.map(chunk => ({
        start: chunk.start, end: chunk.end, progress: 0, phase: 'Menunggu',
        active: false, waiting: false, startedAt: 0, waitingSince: 0, model: ''
      }));
      betaPerf.chunkTimings = chunks.map((chunk, index) => ({
        group: index + 1,
        start: chunk.start,
        end: chunk.end,
        inputBytes: 0,
        encodedBytes: 0,
        prepareMs: 0,
        encodeMs: 0,
        uploadMs: 0,
        waitMs: 0,
        totalMs: 0,
        auditMs: 0,
        attempts: 0,
        retries: 0,
        structuredFallbacks: 0,
        reasoningFallbacks: 0,
        requestStartOffsetMs: 0,
        requestEndOffsetMs: 0,
        model: config.model,
        fallbackFrom: '',
        status: 'queued'
      }));
      progressLaneStates = chunkStates;
      const workerCount = Math.min(config.concurrency, config.cameraDirect ? CAMERA_AI_CONCURRENCY : BETA_MAX_AI_CONCURRENCY, chunks.length);
      let activeAiLimit = !config.cameraDirect && config.model === DEFAULT_MODEL
        ? Math.min(BETA_INITIAL_AI_CONCURRENCY, workerCount)
        : workerCount;
      let completedChunks = 0;
      let renderedPages = 0;
      let rowsFound = 0;

      const updateParallelProgress = (chunk, chunkIndex, phase = 'AI') => {
        const state = chunkStates[chunkIndex];
        if (state) state.phase = phase;
        const elapsed = (performance.now() - startedAt) / 1000;
        const throughput = completedChunks ? completedChunks / Math.max(1, elapsed) : 0;
        const remainingChunks = Math.max(0, chunks.length - completedChunks);
        const eta = throughput ? ` · estimasi sisa ${formatDuration(remainingChunks / throughput)}` : '';
        const aggregate = chunkStates.reduce((sum, item) => sum + Number(item.progress || 0), 0) / Math.max(1, chunkStates.length);
        const percent = 5 + aggregate * 90;
        setProgress(
          percent,
          `${phase} halaman ${chunk.start}–${chunk.end}`,
          `${renderedPages}/${pdf.numPages} halaman siap · ${completedChunks}/${chunks.length} kelompok selesai · ${rowsFound} baris ditemukan${eta}`,
          formatUsage(totalUsage)
        );
        setProgressStats({ renderedPages, totalPages: pdf.numPages, completedChunks, totalChunks: chunks.length });
      };

      const makeTransportHooks = (chunk, chunkIndex, label, startWeight, waitWeight, completeWeight) => ({
        onAttempt(attempt, maxAttempts, model) {
          const state = chunkStates[chunkIndex];
          const timing = betaPerf.chunkTimings[chunkIndex];
          const now = performance.now();
          state.active = true;
          state.waiting = false;
          state.waitingSince = 0;
          state.startedAt ||= performance.now();
          state.model = model;
          state.progress = Math.max(state.progress, startWeight);
          timing.attempts++;
          timing.model = model;
          timing.status = 'requesting';
          timing._firstRequestStartedAt ||= now;
          timing._attemptStartedAt = now;
          timing.requestStartOffsetMs = Math.max(0, timing._firstRequestStartedAt - startedAt);
          setTransferProgress(0, `${label} halaman ${chunk.start}–${chunk.end} · ${model} · percobaan ${attempt}/${maxAttempts}`);
          updateParallelProgress(chunk, chunkIndex, label);
        },
        onTransport(event) {
          const state = chunkStates[chunkIndex];
          const timing = betaPerf.chunkTimings[chunkIndex];
          const now = performance.now();
          const total = Number(event.total || 0);
          const ratio = total ? Math.max(0, Math.min(1, Number(event.loaded || 0) / total)) : 0;
          state.model = event.model || state.model;
          if (event.repair && event.phase === 'encoding') {
            timing._encodeStartedAt = now;
            state.progress = Math.max(state.progress, startWeight);
            setTransferProgress(0, `Memperbaiki format JSON halaman ${chunk.start}–${chunk.end} tanpa mengirim ulang gambar`);
          } else if (event.phase === 'encoding') {
            timing._encodeStartedAt = now;
            state.progress = Math.max(state.progress, startWeight);
            setTransferProgress(0, `Mengemas gambar halaman ${chunk.start}–${chunk.end}`);
          } else if (event.phase === 'ready') {
            if (timing._encodeStartedAt) timing.encodeMs += Math.max(0, now - timing._encodeStartedAt);
            timing._encodeStartedAt = 0;
            timing.encodedBytes = Math.max(timing.encodedBytes, total);
            setTransferProgress(0, `${formatBytes(total)} siap dikirim untuk halaman ${chunk.start}–${chunk.end}`);
          } else if (event.phase === 'uploading') {
            timing._uploadStartedAt ||= now;
            state.waiting = false;
            state.waitingSince = 0;
            state.progress = Math.max(state.progress, startWeight + (waitWeight - startWeight) * ratio);
            setTransferProgress(ratio * 100, `Mengunggah ${formatBytes(event.loaded)} dari ${formatBytes(total)} · halaman ${chunk.start}–${chunk.end}`);
          } else if (event.phase === 'waiting') {
            if (timing._uploadStartedAt) timing.uploadMs += Math.max(0, now - timing._uploadStartedAt);
            timing._uploadStartedAt = 0;
            timing._waitingStartedAt ||= now;
            state.waiting = true;
            state.waitingSince ||= performance.now();
            state.progress = Math.max(state.progress, waitWeight);
            setTransferProgress(100, `Upload halaman ${chunk.start}–${chunk.end} selesai · menunggu respons AI`, { waiting: true });
          } else if (event.phase === 'complete') {
            if (timing._waitingStartedAt) timing.waitMs += Math.max(0, now - timing._waitingStartedAt);
            timing._waitingStartedAt = 0;
            timing.status = 'success';
            timing.upstreamMs = Number(event.upstreamMs || 0);
            timing.requestId = String(event.requestId || '');
            timing.requestEndOffsetMs = Math.max(0, now - startedAt);
            state.waiting = false;
            state.waitingSince = 0;
            state.progress = Math.max(state.progress, completeWeight);
            setTransferProgress(100, `Respons AI halaman ${chunk.start}–${chunk.end} diterima`);
          }
          updateParallelProgress(chunk, chunkIndex, label);
        },
        onError({ error }) {
          const timing = betaPerf.chunkTimings[chunkIndex];
          const now = performance.now();
          if (timing._waitingStartedAt) timing.waitMs += Math.max(0, now - timing._waitingStartedAt);
          if (timing._uploadStartedAt) timing.uploadMs += Math.max(0, now - timing._uploadStartedAt);
          timing._waitingStartedAt = 0;
          timing._uploadStartedAt = 0;
          timing.errorStatus = Number(error?.status || 0);
          timing.upstreamMs = Number(error?.upstreamMs || 0);
          timing.requestId = String(error?.requestId || '');
          timing.requestEndOffsetMs = Math.max(0, now - startedAt);
          if (config.cameraDirect && [429, 520].includes(timing.errorStatus)) {
            activeAiLimit = 1;
            markProgressActivity('Provider terkendala · sisa kelompok dijalankan satu jalur');
          }
        },
        onRetry({ nextAttempt, maxAttempts, delay }) {
          const state = chunkStates[chunkIndex];
          const timing = betaPerf.chunkTimings[chunkIndex];
          const now = performance.now();
          if (timing._waitingStartedAt) timing.waitMs += Math.max(0, now - timing._waitingStartedAt);
          timing._waitingStartedAt = 0;
          timing._uploadStartedAt = 0;
          timing.retries++;
          timing.status = 'retrying';
          state.waiting = false;
          state.waitingSince = 0;
          const delayText = delay < 1000 ? '0,5 detik' : formatDuration(delay / 1000);
          setTransferProgress(0, `Jaringan terganggu · percobaan ${nextAttempt}/${maxAttempts} dalam ${delayText}`, { error: true });
          updateParallelProgress(chunk, chunkIndex, `Menyiapkan retry ${nextAttempt}/${maxAttempts}`);
        },
        onFallback({ from, to, error }) {
          const state = chunkStates[chunkIndex];
          const timing = betaPerf.chunkTimings[chunkIndex];
          state.waiting = false;
          state.waitingSince = 0;
          state.model = to;
          timing.fallbackFrom ||= from;
          timing.model = to;
          timing.status = 'fallback';
          betaPerf.fallbackRequests++;
          if (!betaPerf.fallbackModels.includes(to)) betaPerf.fallbackModels.push(to);
          const reason = String(Number(error?.status || 0) || 'network');
          betaPerf.fallbackReasons[reason] = Number(betaPerf.fallbackReasons[reason] || 0) + 1;
          setTransferProgress(0, `Kelompok ${chunk.start}–${chunk.end}: ${shortModelLabel(from)} terkendala · memakai ${shortModelLabel(to)}`, { waiting: true });
          updateParallelProgress(chunk, chunkIndex, `Fallback ke ${shortModelLabel(to)}`);
        },
        onStructuredFallback({ model }) {
          const state = chunkStates[chunkIndex];
          const timing = betaPerf.chunkTimings[chunkIndex];
          timing.structuredFallbacks++;
          timing.retries++;
          timing.status = 'compatibility';
          state.waiting = false;
          state.waitingSince = 0;
          setTransferProgress(0, `${shortModelLabel(model)} tidak menerima JSON schema melalui gateway · mengulang tanpa schema`, { waiting: true });
          updateParallelProgress(chunk, chunkIndex, 'Menyesuaikan kompatibilitas JSON');
        },
        onReasoningFallback({ model }) {
          const state = chunkStates[chunkIndex];
          const timing = betaPerf.chunkTimings[chunkIndex];
          timing.reasoningFallbacks++;
          timing.retries++;
          timing.status = 'compatibility';
          state.waiting = false;
          state.waitingSince = 0;
          setTransferProgress(0, `${shortModelLabel(model)} tidak menerima reasoning medium melalui gateway · mengulang dengan default model`, { waiting: true });
          updateParallelProgress(chunk, chunkIndex, 'Menyesuaikan kompatibilitas reasoning');
        },
        onRepair() {
          setTransferProgress(100, `Respons halaman ${chunk.start}–${chunk.end} lengkap tetapi JSON perlu dirapikan`, { waiting: true });
          updateParallelProgress(chunk, chunkIndex, 'Memperbaiki JSON');
        }
      });

      async function prepareChunk(chunk, chunkIndex) {
        if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
        const prepareStartedAt = performance.now();
        const timing = betaPerf.chunkTimings[chunkIndex];
        timing.status = 'preparing';
        chunkStates[chunkIndex].progress = 0.01;
        updateParallelProgress(chunk, chunkIndex, 'Menyiapkan gambar scan');
        const pageSources = [];
        const pagesInChunk = chunk.end - chunk.start + 1;
        const cameraChunkImages = directCameraInput ? cameraImages.slice(chunk.start - 1, chunk.end) : [];
        const cameraChunkBlobs = directCameraInput ? await prepareCameraBlobsForBatch(cameraChunkImages) : [];
        let nextPageNumber = chunk.start;
        async function preparePageWorker() {
          while (true) {
            const pageNumber = nextPageNumber++;
            if (pageNumber > chunk.end) return;
            if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
            markProgressActivity(`${directCameraInput ? 'Membaca foto' : 'Merender scan'} ${pageNumber}/${pdf.numPages}`);
            updateParallelProgress(chunk, chunkIndex, `${directCameraInput ? 'Membaca foto' : 'Merender scan'} ${pageNumber}`);
            const page = directCameraInput ? null : await pdf.getPage(pageNumber);
            try {
              const blob = directCameraInput
                ? cameraChunkBlobs[pageNumber - chunk.start]
                : await runRender(async () => {
                    const renderStartedAt = performance.now();
                    try {
                      return await renderPageToLightBlob(page, config.accuracyMode, config.speedPreset, config.networkProfile);
                    } finally {
                      betaPerf.renderMs += performance.now() - renderStartedAt;
                    }
                  });
              let url = '';
              let remote = false;
              if (betaRemoteImagesAvailable) {
                markProgressActivity(`Mengirim gambar ${pageNumber}/${pdf.numPages}`);
                setTransferProgress(0, `Mengirim gambar halaman ${pageNumber}/${pdf.numPages}`);
                const uploadStartedAt = performance.now();
                try {
                  url = await uploadBetaImageWithRetry(betaJobId, pageNumber, 'first', blob);
                  remote = true;
                  betaPerf.remotePages++;
                } catch (uploadError) {
                  betaPerf.r2Failures++;
                  if (!betaRemoteFallbackAnnounced) {
                    betaRemoteFallbackAnnounced = true;
                    showToast('Sebagian gambar tidak dapat disimpan sementara. Hanya halaman tersebut yang memakai jalur cadangan.', 'info');
                  }
                  url = await blobToDataUrl(blob);
                  betaPerf.base64Pages++;
                } finally {
                  betaPerf.uploadMs += performance.now() - uploadStartedAt;
                }
              } else {
                url = await blobToDataUrl(blob);
                betaPerf.base64Pages++;
              }
              pageSources[pageNumber - chunk.start] = {
                page: pageNumber,
                url,
                remote,
                blob,
                sourceType: 'image'
              };
              renderedPages++;
              const renderedInChunk = pageSources.filter(Boolean).length;
              chunkStates[chunkIndex].progress = 0.03 + (renderedInChunk / pagesInChunk) * 0.22;
              updateParallelProgress(chunk, chunkIndex, `${directCameraInput ? 'Foto' : 'Gambar scan'} ${pageNumber} siap`);
              await yieldToBrowser();
            } finally {
              page?.cleanup?.();
            }
          }
        }
        const pageWorkerCount = Math.min(BETA_PREPARE_CONCURRENCY, pagesInChunk);
        await Promise.all(Array.from({ length: pageWorkerCount }, () => preparePageWorker()));

        timing.prepareMs = Math.max(0, performance.now() - prepareStartedAt);
        timing.inputBytes = pageSources.reduce((total, source) => total + Number(source?.blob?.size || 0), 0);
        timing.status = 'prepared';

        return pageSources;
      }

      async function processChunk(chunk, chunkIndex, pageSources) {
        if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
        const pagesInChunk = chunk.end - chunk.start + 1;
        const expectedPages = Array.from({ length: pagesInChunk }, (_, index) => chunk.start + index);
        const timing = betaPerf.chunkTimings[chunkIndex];

        chunkStates[chunkIndex].progress = 0.27;
        updateParallelProgress(chunk, chunkIndex, 'Ekstraksi pertama');
        const extractionSources = pageSources.map(source => ({
          page: source.page,
          label: `HALAMAN ${source.page}`,
          url: source.url || ''
        }));

        let body = buildApiBody(
          config,
          buildPrompt(chunk.start, chunk.end, config),
          extractionSources,
          extractionTokenLimit(pagesInChunk)
        );
        const aiStartedAt = performance.now();
        let payload;
        try {
          payload = await callProxyWithRetry(
            config,
            body,
            `halaman ${chunk.start}–${chunk.end}`,
            makeTransportHooks(chunk, chunkIndex, 'Ekstraksi pertama', 0.28, 0.53, 0.62)
          );
        } catch (error) {
          if (!isR2BridgeFailure(error) || !pageSources.every(source => source?.blob instanceof Blob)) throw error;
          markProgressActivity(`Jembatan R2 halaman ${chunk.start}–${chunk.end} dialihkan ke jalur langsung`);
          setTransferProgress(0, `Jembatan R2 terkendala · menyiapkan jalur langsung halaman ${chunk.start}–${chunk.end}`, { waiting: true });
          const directSources = [];
          for (const source of pageSources) {
            const dataUrl = String(source.url || '').startsWith('data:')
              ? source.url
              : await blobToDataUrl(source.blob);
            if (source.remote) betaPerf.base64Pages++;
            directSources.push({ page: source.page, label: `HALAMAN ${source.page}`, url: dataUrl });
          }
          body = buildApiBody(
            config,
            buildPrompt(chunk.start, chunk.end, config),
            directSources,
            extractionTokenLimit(pagesInChunk)
          );
          payload = await callProxyWithRetry(
            config,
            body,
            `halaman ${chunk.start}–${chunk.end} jalur langsung`,
            makeTransportHooks(chunk, chunkIndex, 'Ekstraksi jalur langsung', 0.28, 0.53, 0.62)
          );
        } finally {
          const firstPassMs = performance.now() - aiStartedAt;
          betaPerf.aiMs += firstPassMs;
          timing.totalMs = Math.max(0, firstPassMs);
        }
        body = null;
        let usage = getUsage(payload, config.protocol);
        totalUsage.input += Number(usage.input || 0);
        totalUsage.output += Number(usage.output || 0);
        const template = $('corporateTemplate')?.value || 'MANUAL';
        let normalized = normalizeRows(
          parseRows(payload, config.protocol),
          template,
          chunk.start - 1,
          { ...config, expectedPages }
        );

        if (isGeminiModel(payload?._mileEffectiveModel)) {
          betaPerf.geminiSuccesses++;
          if (!config.cameraDirect) activeAiLimit = workerCount;
        }

        const auditPages = verificationPages(config, normalized, expectedPages);
        timing.rows = normalized.length;
        timing.auditPages = auditPages.length;
        results[chunkIndex] = normalized;
        rowsFound += normalized.length;
        const state = chunkStates[chunkIndex];
        state.active = false;
        state.waiting = false;
        state.waitingSince = 0;
        if (auditPages.length) {
          betaPerf.auditPages += auditPages.length;
          pendingAudits[chunkIndex] = { chunk, chunkIndex, pageSources, auditPages, expectedPages, template, effectiveModel: payload?._mileEffectiveModel || config.model };
          state.progress = Math.max(state.progress, 0.66);
          updateParallelProgress(chunk, chunkIndex, `Menunggu audit ${auditPages.length} halaman`);
        } else {
          pageSources.forEach(source => { source.url = ''; source.blob = null; });
          completedChunks++;
          state.progress = 1;
          updateParallelProgress(chunk, chunkIndex, 'Selesai');
        }
      }

      async function auditChunk({ chunk, chunkIndex, pageSources, auditPages, template, effectiveModel }) {
        if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
        const auditGroupStartedAt = performance.now();
        const timing = betaPerf.chunkTimings[chunkIndex];
        timing.status = 'auditing';
        const state = chunkStates[chunkIndex];
        state.active = true;
        state.startedAt = performance.now();
        state.waitingSince = 0;
        state.progress = Math.max(state.progress, 0.68);
        updateParallelProgress(chunk, chunkIndex, `Audit selektif ${auditPages.length} halaman`);

        const verificationImages = [];
        for (const pageNumber of auditPages) {
          const source = pageSources.find(item => item.page === pageNumber);
          if (!source) continue;
          const auditStartedAt = performance.now();
          const page = directCameraInput ? null : await pdf.getPage(pageNumber);
          let auditUrl = '';
          let directAuditUrl = '';
          try {
            if (directCameraInput) {
              directAuditUrl = source.url || await blobToDataUrl(source.blob);
              auditUrl = directAuditUrl;
            } else {
              const rendered = await runRender(() => renderPageToImage(page, config.accuracyMode, config.speedPreset, config.networkProfile, true));
              directAuditUrl = rendered.detailUrl || rendered.fullUrl;
              auditUrl = directAuditUrl;
              if (betaRemoteImagesAvailable) {
                try {
                  auditUrl = await uploadBetaImageWithRetry(betaJobId, pageNumber, 'audit', dataUrlToBlob(auditUrl));
                } catch (uploadError) {
                  betaPerf.r2Failures++;
                }
              }
            }
          } finally {
            page?.cleanup?.();
            betaPerf.auditMs += performance.now() - auditStartedAt;
          }
          verificationImages.push({
            page: source.page,
            label: `HALAMAN ${source.page} — ZOOM AUDIT`,
            url: auditUrl || source.url,
            directUrl: directAuditUrl
          });
        }

        const originalRows = results[chunkIndex] || [];
        const auditConfig = config.cameraDirect ? { ...config, model: effectiveModel || config.model } : config;
        const draftRows = rowsForVerification(
          originalRows.filter(row => auditPages.includes(Number(row.sourcePage)))
        );
        let verificationBody = buildApiBody(
          auditConfig,
          buildVerificationPrompt(chunk.start, chunk.end, draftRows, { ...config, pages: auditPages }),
          verificationImages,
          verificationTokenLimit(auditPages.length)
        );
        const auditAiStartedAt = performance.now();
        let verifiedPayload;
        try {
          verifiedPayload = await callProxyWithRetry(
            auditConfig,
            verificationBody,
            `audit halaman ${auditPages.join(', ')}`,
            makeTransportHooks(chunk, chunkIndex, 'Audit selektif', 0.68, 0.85, 0.93)
          );
        } catch (error) {
          if (!isR2BridgeFailure(error) || !verificationImages.every(source => source.directUrl)) throw error;
          const directVerificationImages = verificationImages.map(source => ({
            page: source.page,
            label: source.label,
            url: source.directUrl
          }));
          verificationBody = buildApiBody(
            auditConfig,
            buildVerificationPrompt(chunk.start, chunk.end, draftRows, { ...config, pages: auditPages }),
            directVerificationImages,
            verificationTokenLimit(auditPages.length)
          );
          verifiedPayload = await callProxyWithRetry(
            auditConfig,
            verificationBody,
            `audit halaman ${auditPages.join(', ')} jalur langsung`,
            makeTransportHooks(chunk, chunkIndex, 'Audit jalur langsung', 0.68, 0.85, 0.93)
          );
        } finally {
          betaPerf.aiMs += performance.now() - auditAiStartedAt;
        }
        verificationBody = null;
        const usage = getUsage(verifiedPayload, config.protocol);
        totalUsage.input += Number(usage.input || 0);
        totalUsage.output += Number(usage.output || 0);
        const verifiedRows = normalizeRows(
          parseRows(verifiedPayload, config.protocol),
          template,
          chunk.start - 1,
          { ...config, expectedPages: auditPages }
        );
        if (config.cameraDirect) {
          const verifiedPages = new Set(verifiedRows.map(row => Number(row.sourcePage)));
          auditPages.filter(page => !verifiedPages.has(page)).forEach(page => {
            auditFailedPages.add(page);
            originalRows.filter(row => Number(row.sourcePage) === page).forEach(row => {
              row.needsVerification = true;
              row.aiReviewFields = [...new Set([...(row.aiReviewFields || []), 'nama_penerima', 'alamat_penerima'])];
            });
          });
        }
        const merged = mergeVerifiedRows(originalRows, verifiedRows, auditPages);
        timing.rows = merged.length;
        rowsFound += merged.length - originalRows.length;
        results[chunkIndex] = merged;
        pageSources.forEach(source => { source.url = ''; source.blob = null; });
        completedChunks++;
        state.active = false;
        state.waiting = false;
        state.waitingSince = 0;
        state.progress = 1;
        timing.auditMs += Math.max(0, performance.now() - auditGroupStartedAt);
        timing.status = config.cameraDirect && auditPages.some(page => auditFailedPages.has(page)) ? 'audit-partial' : 'success';
        updateParallelProgress(chunk, chunkIndex, 'Audit selesai');
      }

      const limitedByProfile = config.pagesPerRequest !== config.requestedPagesPerRequest || config.concurrency !== config.requestedConcurrency;
      const networkExplanation = limitedByProfile
        ? (isGeminiModel(config.model) && config.networkProfile.key === 'normal'
          ? `Profil ${shortModelLabel(config.model)} membatasi request vision menjadi ${config.pagesPerRequest} halaman × maksimal ${workerCount} jalur tanpa mengubah tingkat thinking.`
          : `Profil ${config.networkProfile.label} membatasi menjadi ${config.pagesPerRequest} halaman × maksimal ${workerCount} jalur.`)
        : (config.cameraDirect
          ? `Foto diproses dalam kelompok ${CAMERA_BATCH_SIZE}, hingga ${CAMERA_AI_CONCURRENCY} permintaan paralel. Audit hanya untuk hasil dengan keyakinan rendah.`
          : isGeminiModel(config.model)
          ? `Gemini berjalan dengan ${activeAiLimit} jalur Turbo langsung.`
          : `Model pilihan berjalan dengan maksimal ${workerCount} jalur.`);
      const imageTransport = betaRemoteImagesAvailable ? 'R2 pemulihan' : `gambar base64 langsung ke ${shortModelLabel(config.model)}`;
      const preparationExplanation = config.cameraDirect
        ? 'Foto hasil capture dibaca langsung tanpa render PDF.'
        : 'Maksimal dua halaman dirender bersamaan agar PC tetap responsif.';
      setProgress(5, 'Memulai mode Turbo', `${chunks.length} kelompok disiapkan. ${preparationExplanation} ${networkExplanation} Pengiriman: ${imageTransport}.`, formatUsage(totalUsage));
      setProgressStats({ renderedPages: 0, totalPages: pdf.numPages, completedChunks: 0, totalChunks: chunks.length });
      setTransferProgress(0, 'Menyiapkan gambar kelompok pertama');
      const inFlight = new Set();
      let pipelineError = null;
      for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
        if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
        if (pipelineError) throw pipelineError;
        while (inFlight.size >= activeAiLimit) {
          await Promise.race(inFlight);
          if (pipelineError) throw pipelineError;
        }
        const chunk = chunks[chunkIndex];
        const pageSources = await prepareChunk(chunk, chunkIndex);
        if (pipelineError) throw pipelineError;
        const task = processChunk(chunk, chunkIndex, pageSources)
          .catch(error => {
            if (!config.cameraDirect || !isRetryableCameraFailure(error)) {
              pipelineError ||= error;
              return;
            }
            chunkErrors.push(error);
            for (let page = chunk.start; page <= chunk.end; page++) failedPages.add(page);
            const state = chunkStates[chunkIndex];
            state.active = false;
            state.waiting = false;
            state.waitingSince = 0;
            state.progress = 1;
            betaPerf.chunkTimings[chunkIndex].status = 'failed';
            pageSources.forEach(source => { source.url = ''; source.blob = null; });
            completedChunks++;
            updateParallelProgress(chunk, chunkIndex, 'Foto perlu dicoba ulang');
          })
          .finally(() => inFlight.delete(task));
        inFlight.add(task);
      }
      await Promise.all(inFlight);
      if (pipelineError) throw pipelineError;

      const audits = pendingAudits.filter(Boolean);
      if (audits.length) {
        const auditWorkerCount = Math.min(AUDIT_AI_CONCURRENCY, audits.length);
        setTransferProgress(0, `${audits.length} kelompok perlu audit · maksimal ${auditWorkerCount} jalur`);
        const runAudit = createTaskPool(auditWorkerCount);
        await Promise.all(audits.map(audit => runAudit(async () => {
          try {
            await auditChunk(audit);
          } catch (error) {
            if (!config.cameraDirect || cancelled || error?.name === 'AbortError') throw error;
            // Keep first-pass rows and let the operator review when an optional audit fails.
            audit.auditPages.forEach(page => auditFailedPages.add(page));
            (results[audit.chunkIndex] || []).forEach(row => {
              if (!audit.auditPages.includes(Number(row.sourcePage))) return;
              row.needsVerification = true;
              row.aiReviewFields = [...new Set([...(row.aiReviewFields || []), 'nama_penerima', 'alamat_penerima'])];
            });
            const state = chunkStates[audit.chunkIndex];
            state.active = false;
            state.waiting = false;
            state.waitingSince = 0;
            state.progress = 1;
            betaPerf.chunkTimings[audit.chunkIndex].status = 'audit-failed';
            audit.pageSources.forEach(source => { source.url = ''; source.blob = null; });
            completedChunks++;
            updateParallelProgress(audit.chunk, audit.chunkIndex, 'Hasil awal perlu dicek pengguna');
          }
        })));
      }

      let mergedRows = results.flat().filter(Boolean);
      let recoveryAttempts = 0;
      if (directCameraInput) {
        const recovered = await recoverCameraPages(mergedRows, Array.from({ length: pageCount }, (_, i) => i + 1), async (page, round) => {
          if (cancelled) throw new DOMException('Proses dibatalkan pengguna.', 'AbortError');
          setTransferProgress(0, `Membaca ulang foto ${page} secara terpisah · percobaan ${round}/2`);
          const recoveryConfig = { ...config, model: round === 1 ? config.model : PRIMARY_FALLBACK_MODEL };
          const url = await blobToDataUrl(cameraImages[page - 1].blob);
          const body = buildApiBody(recoveryConfig, buildPrompt(page, page, recoveryConfig), [{ page, label: `HALAMAN ${page} — FOTO TUNGGAL`, url }], extractionTokenLimit(1));
          const payload = await callProxyWithRetry(recoveryConfig, body, `pemulihan foto ${page}`);
          const usage = getUsage(payload, config.protocol);
          totalUsage.input += Number(usage.input || 0); totalUsage.output += Number(usage.output || 0);
          return normalizeRows(parseRows(payload, config.protocol), $('corporateTemplate')?.value || 'MANUAL', page - 1, { ...recoveryConfig, expectedPages: [page] });
        });
        mergedRows = recovered.rows; recoveryAttempts = recovered.attempts;
        failedPages.clear(); recovered.failedPages.forEach(page => failedPages.add(page));
        mergedRows.forEach(row => { if (failedPages.has(Number(row.sourcePage)) && !usableCameraField(row.name) && !usableCameraField(row.address)) { row.name=''; row.address=''; row.aiExtractionFailed=true; } });
        recovered.attemptedPages.filter(page => !failedPages.has(page)).forEach(page => auditFailedPages.delete(page));
      }
      if (!mergedRows.length) throw chunkErrors[0] || new Error(`AI tidak menemukan data penerima pada ${directCameraInput ? 'foto kamera' : 'PDF'} ini.`);
      if (config.cameraDirect) {
        const coveredPages = new Set(mergedRows.map(row => Number(row.sourcePage)));
        for (let page = 1; page <= pageCount; page++) {
          if (coveredPages.has(page)) continue;
          failedPages.add(page);
          // A visible review row preserves the photo's position without inventing recipient data.
          mergedRows.push({
            noSurat: '', name: '', address: '', phone: '0', zip: '',
            act: 0.2, p: isNationalDestinationMode(config.destinationMode) ? 0 : 10, l: isNationalDestinationMode(config.destinationMode) ? 0 : 10, t: isNationalDestinationMode(config.destinationMode) ? 0 : 10, cw: '0.20', destinationMode: config.destinationMode,
            ...(isNationalDestinationMode(config.destinationMode) ? { _printedPostcode: '', postcodeSource: '' } : {}), outsideBatam: false, outsideBatamReason: '',
            sourcePage: page, aiConfidence: 0, aiConfidenceExplicit: false,
            aiReviewFields: ['nama_penerima', 'alamat_penerima'], needsVerification: true,
            aiExtractionFailed: true, rawLines: [], bniMode: false
          });
        }
      }
      const partial = failedPages.size > 0 || auditFailedPages.size > 0;
      mergedRows.sort((a, b) => Number(a.sourcePage || 0) - Number(b.sourcePage || 0));
      if (isNationalDestinationMode(config.destinationMode) && !cancelled && window.MilePostalNational?.isLoaded?.()) {
        setProgress(95, 'Verifikasi wilayah luar kota', 'Memverifikasi kelurahan, kecamatan, kabupaten/kota, dan kode pos luar Batam dengan AI…', formatUsage(totalUsage));
        setTransferProgress(95, 'Verifikasi wilayah luar kota dengan AI…', { waiting: true });
        try {
          await verifyNationalRegionsWithAI(mergedRows, { destinationMode: config.destinationMode, verifyAllOutside: true });
        } catch (_) {}
      }
      setTransferProgress(100, partial ? 'Hasil berhasil disimpan · sebagian foto perlu dicek' : 'Semua respons AI telah diterima');
      completedRowCount = mergedRows.length;
      const elapsed = (performance.now() - startedAt) / 1000;
      stopStopwatch(elapsed, mergedRows.length);
      setProgress(
        98,
        'Menyiapkan tabel',
        `${mergedRows.length} baris hasil ekstraksi sedang dimasukkan ke tabel. Total ${formatPreciseDuration(elapsed)} · ${(elapsed / mergedRows.length).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} detik/data.`,
        formatUsage(totalUsage)
      );

      const metrics = {
        status: partial ? 'PARTIAL' : 'SUCCESS',
        destinationMode: config.destinationMode,
        recoveryAttempts,
        failedPages: [...failedPages].sort((a, b) => a - b),
        auditFailedPages: [...auditFailedPages].sort((a, b) => a - b),
        fileCount: 1,
        pageCount,
        model: betaPerf.fallbackModels.length ? [config.model, ...betaPerf.fallbackModels].join(' -> ') : config.model,
        chunkSize: config.pagesPerRequest,
        concurrency: config.concurrency,
        durationSeconds: Number(elapsed.toFixed(3)),
        totalRows: mergedRows.length,
        reviewCount: reviewRowCount(mergedRows),
        outsideBatamCount: outsideBatamRowCount(mergedRows),
        chunkTimings: publicChunkTimings(betaPerf.chunkTimings),
        message: `${config.cameraDirect ? 'camera-direct' : 'beta-r2'};input=${directCameraInput ? 'jpeg' : 'pdf'};remote=${betaPerf.remotePages};base64=${betaPerf.base64Pages};r2_fail=${betaPerf.r2Failures};render_ms=${Math.round(betaPerf.renderMs)};upload_ms=${Math.round(betaPerf.uploadMs)};ai_sum_ms=${Math.round(betaPerf.aiMs)};audit_ms=${Math.round(betaPerf.auditMs)};audit_pages=${betaPerf.auditPages};camera_recovery=${recoveryAttempts};failed_pages=${[...failedPages].join(',')};audit_failed=${[...auditFailedPages].join(',')};gemini_ok=${betaPerf.geminiSuccesses};fallback=${betaPerf.fallbackRequests};fallback_reason=${JSON.stringify(betaPerf.fallbackReasons)}`
      };
      void submitProcessingMetrics(metrics);

      const itemType = isNationalDestinationMode(config.destinationMode) ? 'DOKUMEN' : ($('itemType')?.value || 'DOKUMEN');
      if (itemType === 'PAKET') {
        core.tempExtractedRows = mergedRows;
        hideProgress();
        core.showWeightModal();
      } else {
        core.uploadedFilesManager.push({ id: Date.now(), name: inputName, rows: mergedRows, destinationMode: config.destinationMode, source: directCameraInput ? 'Camera AI' : 'AI PDF' });
        core.updateInterface();
        setProgress(100, partial ? 'Hasil perlu dicek' : 'Selesai', partial
          ? `${mergedRows.length} baris masuk tabel. ${failedPages.size} foto belum berhasil diekstrak dan ${auditFailedPages.size} foto belum selesai diaudit. Foto asli tetap tersimpan untuk dicoba ulang.`
          : `${mergedRows.length} baris berhasil diekstrak dalam ${formatPreciseDuration(elapsed)} (${(elapsed / mergedRows.length).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} detik/data). Penyiapan ${formatPreciseDuration(betaPerf.renderMs / 1000)} · ${config.cameraDirect ? `${pageCount} gambar dikirim langsung tanpa R2` : `gambar sementara ${betaPerf.remotePages}/${pageCount} halaman`}.`, formatUsage(totalUsage));
        progressHideTimeout = window.setTimeout(hideProgress, 1200);
        showToast(partial
          ? 'Hasil yang terbaca sudah disimpan. Foto yang belum terbaca telah dicoba ulang secara terpisah; foto asli tetap tersimpan.'
          : `${mergedRows.length} data selesai dalam ${formatPreciseDuration(elapsed)} · ${(elapsed / mergedRows.length).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} detik/data.`, partial ? 'info' : 'success');
        core.processNextInQueue();
      }
      return metrics;
    } catch (error) {
      if (error?.name !== 'AbortError') cancelled = true;
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
      stopStopwatch(elapsed, completedRowCount);
      const failedMetrics = {
        status: error?.name === 'AbortError' ? 'CANCELLED' : 'FAILED',
        destinationMode: config?.destinationMode || destinationMode,
        fileCount: 1,
        pageCount,
        model: betaPerf.fallbackModels.length
          ? [config?.model || DEFAULT_MODEL, ...betaPerf.fallbackModels].join(' -> ')
          : (config?.model || ''),
        chunkSize: config?.pagesPerRequest || 1,
        concurrency: config?.concurrency || 1,
        durationSeconds: Number(elapsed.toFixed(3)),
        totalRows: completedRowCount,
        reviewCount: 0,
        outsideBatamCount: 0,
        chunkTimings: publicChunkTimings(betaPerf.chunkTimings),
        error: String(error?.message || 'Kesalahan pemrosesan'),
        message: error?.name === 'AbortError'
          ? 'Dibatalkan pengguna'
          : `${config?.cameraDirect ? 'camera-direct' : 'beta-r2'};input=${directCameraInput ? 'jpeg' : 'pdf'};remote=${betaPerf.remotePages};base64=${betaPerf.base64Pages};r2_fail=${betaPerf.r2Failures};audit_pages=${betaPerf.auditPages};gemini_ok=${betaPerf.geminiSuccesses};fallback=${betaPerf.fallbackRequests};error=${String(error?.message || 'Kesalahan pemrosesan')}`.slice(0, 400)
      };
      void submitProcessingMetrics(failedMetrics);
      hideProgress();
      if (error?.name === 'AbortError') showToast(`Proses ${directCameraInput ? 'kamera' : 'PDF'} dibatalkan setelah ${formatPreciseDuration(elapsed)}.`, 'info');
      else showToast(`Gagal memproses ${directCameraInput ? 'kamera' : 'PDF'} setelah ${formatPreciseDuration(elapsed)}: ${error.message}`, 'error');
      core.processNextInQueue();
      return failedMetrics;
    } finally {
      activeControllers.forEach(controller => controller.abort());
      activeControllers.clear();
      if (betaRemoteImagesAvailable) await cleanupBetaImages(betaJobId);
      try { pdf?.cleanup?.(); pdf?.destroy?.(); } catch (_) {}
    }
  }

  function processCameraImages(images, options = {}) {
    return processPDFFile(null, { ...options, cameraImages: images });
  }

  function cancelProcess() {
    cancelled = true;
    setTransferProgress(0, 'Membatalkan proses…');
    activeControllers.forEach(controller => controller.abort());
    activeControllers.clear();
  }

  function bind() {
    loadNonSecretConfig();
    updateSpeedPresetHint();
    updateNetworkModeHint();
    ['aiModel', 'aiAccuracyMode'].forEach(id => {
      $(id)?.addEventListener('change', () => {
        if (id === 'aiModel') {
          const preset = $('aiSpeedPreset')?.value || DEFAULT_SPEED_PRESET;
          if (preset !== 'custom') applySpeedPreset(preset, false);
          updateSpeedPresetHint();
          updateNetworkModeHint();
        }
        saveNonSecretConfig();
      });
      $(id)?.addEventListener('input', saveNonSecretConfig);
    });
    $('aiSpeedPreset')?.addEventListener('change', event => {
      const preset = event.target.value;
      if (preset !== 'custom') applySpeedPreset(preset);
      else { updateSpeedPresetHint(); saveNonSecretConfig(); }
    });
    $('aiNetworkMode')?.addEventListener('change', () => {
      updateNetworkModeHint();
      saveNonSecretConfig();
    });
    ['aiPagesPerRequest', 'aiConcurrency'].forEach(id => {
      $(id)?.addEventListener('change', markSpeedPresetCustom);
      $(id)?.addEventListener('input', markSpeedPresetCustom);
    });
    $('testAiConnection')?.addEventListener('click', testConnection);
    $('cancelAiProcess')?.addEventListener('click', cancelProcess);
    window.addEventListener('online', () => {
      updateNetworkModeHint();
      refreshProgressHeartbeat();
      showToast('Koneksi jaringan terdeteksi. Proses berjalan seperti biasa.', 'success');
    });
    window.addEventListener('offline', () => {
      updateNetworkModeHint();
      refreshProgressHeartbeat();
      showToast('Status LAN berubah. Aplikasi tetap mencoba server dan akan mengulang otomatis bila diperlukan.', 'info');
    });
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    connection?.addEventListener?.('change', updateNetworkModeHint);
    refreshConfigStatus();
    checkServerConfiguration();
  }

  const REGION_VERIFY_BATCH_SIZE = 25;
  const REGION_VERIFY_TIMEOUT_MS = 35000;

  function buildNationalRegionVerificationBody(model, items) {
    const systemPrompt = [
      'Kamu adalah validator wilayah administratif resmi Indonesia (Kemendagri & Pos Indonesia) untuk antrean CN23 tujuan luar Kota Batam.',
      'Tugasmu memverifikasi dan melengkapi 5 kolom untuk setiap kiriman: village (Kelurahan/Desa), district (Kecamatan tanpa tanda kurung/alias lama), city (Kabupaten/Kota tanpa kata KAB./KOTA), province (Provinsi), dan postcode (kode pos 5 digit).',
      'ATURAN WAJIB:',
      '1. Tidak boleh ada kolom yang kosong. village, district, city, province, dan postcode (5 digit) WAJIB terisi lengkap dan akurat.',
      '2. Perbaiki salah ketik atau singkatan pada label alamat (contoh: Bukit Datu -> BUKIT DATUK, Sedamau -> SEDANAU, Pamalak -> PAMAK, Tjg -> TANJUNG, Kp. -> KAMPUNG, Tuahmadani -> TUAH MADANI).',
      '3. Jika alamat mencantumkan dua nama desa/kelurahan atau nama instansi/sekolah/jalan (contoh: MTSN 1 Bengkalis di Jl. H.R. Subrantas Wonosari Kelemantan), pilih kelurahan/desa yang paling akurat sesuai lokasi resmi penerima dan alamat jalannya.',
      '4. Jika label belum mencantumkan kelurahan atau memakai wilayah pemekaran baru (misal Tuah Madani Pekanbaru), tentukan kelurahan, kecamatan, dan kode pos 5 digit paling akurat sesuai alamat jalan dan nama instansi penerima di kota/kabupaten tersebut.',
      '5. Jangan memindahkan city/province ke kota/kabupaten lain yang bertentangan dengan alamat label. Untuk tujuan Kota Batam yang belum mencantumkan kelurahan/kecamatan, tentukan kelurahan dan kecamatan resmi di Kota Batam berdasarkan jalan/gedung/instansi tersebut.',
      '6. Utamakan nilai resmi dari db_candidates bila cocok. Jika db_current sudah tepat dan lengkap, pertahankan.',
      '7. Balas HANYA JSON valid tanpa markdown: {"regions":[{"idx":0,"village":"...","district":"...","city":"...","province":"...","postcode":"28711"}]}.'
    ].join('\n');
    const maxTokens = Math.min(4096, Math.max(800, items.length * 140));
    if (String(model || '').startsWith('gpt-')) {
      return {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify({ items }) }
        ],
        max_completion_tokens: Math.max(4096, maxTokens + 2048),
        reasoning_effort: 'low',
        response_format: { type: 'json_object' }
      };
    }
    return {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify({ items }) }
      ],
      max_tokens: maxTokens,
      temperature: 0.1
    };
  }

  function parseNationalRegionVerification(payload) {
    const content = extractTextFromResponse(payload, 'openai');
    if (!content) return [];
    const cleaned = String(content).replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
    let parsed = null;
    try { parsed = JSON.parse(cleaned); } catch (_) {
      const balanced = findBalancedJson(cleaned);
      if (balanced) {
        try { parsed = JSON.parse(balanced); } catch (_) {}
      }
    }
    if (!parsed || typeof parsed !== 'object') return [];
    const list = Array.isArray(parsed.regions) ? parsed.regions : (Array.isArray(parsed) ? parsed : []);
    return list.filter(item => item && typeof item === 'object');
  }

  async function callNationalRegionProxy(items) {
    const fetchFn = typeof window.fetch === 'function' ? window.fetch.bind(window) : (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return null;
    const models = [DEFAULT_MODEL, PRIMARY_FALLBACK_MODEL];
    for (const model of models) {
      if (cancelled) return null;
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timeout = controller ? window.setTimeout(() => controller.abort(), REGION_VERIFY_TIMEOUT_MS) : null;
      if (controller) activeControllers.add(controller);
      try {
        const response = await fetchFn('/api/ai-proxy', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ body: buildNationalRegionVerificationBody(model, items), requestProfile: 'document' }),
          ...(controller ? { signal: controller.signal } : {})
        });
        if (!response?.ok) continue;
        const payload = await response.json().catch(() => null);
        const regions = parseNationalRegionVerification(payload);
        if (regions.length) return { model, regions };
      } catch (_) {
        // Fall back to next model or deterministic local matcher without breaking the workflow.
      } finally {
        if (timeout !== null) window.clearTimeout(timeout);
        if (controller) activeControllers.delete(controller);
      }
    }
    return null;
  }

  async function verifyNationalRegionsWithAI(rows, options = {}) {
    const core = window.__mileCore;
    const national = window.MilePostalNational;
    const hasFetch = typeof window.fetch === 'function' || typeof fetch === 'function';
    if (!Array.isArray(rows) || !rows.length || !core?.getNationalPostcodeMatch || !national?.isLoaded?.() || !national?.resolveAiRegion || !hasFetch) {
      return { attempted: 0, resolved: 0, skipped: true };
    }
    const destinationMode = getDestinationMode(options);
    const destinationOptions = { destinationMode };
    const verifyAllOutside = options.verifyAllOutside !== false;
    const targets = [];
    rows.forEach(row => {
      if (!row || row.aiExtractionFailed || !String(row.address || '').trim()) return;
      const match = core.getNationalPostcodeMatch(row, destinationOptions);
      if (match?.confirmed) return;
      const isLocalBatam = match?.status === 'matched' && match.selected && window.MilePostalZones?.isLocalBatam?.(match.selected) && !match.defaulted;
      const batamNeedsLocality = isLocalBatam && !match.selected.village && !match.selected.district && !row._printedPostcode;
      if (isLocalBatam && !(verifyAllOutside && batamNeedsLocality)) return;
      if (!verifyAllOutside && match?.status !== 'needs_review') return;
      targets.push({ row, match, batamNeedsLocality });
    });
    if (!targets.length) return { attempted: 0, resolved: 0, skipped: false };

    let resolved = 0;
    for (let offset = 0; offset < targets.length; offset += REGION_VERIFY_BATCH_SIZE) {
      if (cancelled) break;
      const batch = targets.slice(offset, offset + REGION_VERIFY_BATCH_SIZE);
      const items = batch.map(({ row, match }, idx) => {
        const printedZip = row._printedPostcode || (row.postcodeSource === 'label' ? row.zip : '');
        const candidates = national.getPromptCandidates
          ? national.getPromptCandidates(row.address, printedZip, { recipientName: row.name, limit: 12 })
          : [];
        const current = match?.selected ? {
          village: match.selected.village || '',
          district: match.selected.district || '',
          city: match.selected.city || '',
          province: match.selected.province || '',
          postcode: match.selected.postcode || ''
        } : null;
        return {
          idx,
          nama: String(row.name || '').trim(),
          alamat: String(row.address || '').trim(),
          db_status: match?.status || 'unknown',
          ...(current ? { db_current: current } : {}),
          ...(candidates.length ? { db_candidates: candidates } : {})
        };
      });
      const result = await callNationalRegionProxy(items);
      if (!result?.regions?.length) continue;
      result.regions.forEach(entry => {
        const idx = Number(entry.idx ?? entry.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= batch.length) return;
        const { row, match, batamNeedsLocality } = batch[idx];
        const validated = national.resolveAiRegion(entry, row.address, { recipientName: row.name });
        if (!validated || !core.hasCompleteCn23Region?.(validated)) return;
        if (batamNeedsLocality && (!validated.dbMatched || national.normalize(validated.city || '') !== 'BATAM')) return;
        // Preserve already-verified database matches unless AI resolves an unresolved row,
        // refines a fuzzy/ambiguous match, or returns a verified database village in the same city.
        const currentCity = national.normalize(match?.selected?.city || '');
        const aiCity = national.normalize(validated.city || '');
        const canApply = match?.status === 'needs_review' ||
          match?.fuzzyMatched ||
          validated.dbMatched ||
          (!currentCity || currentCity === aiCity);
        if (!canApply) return;
        const sourceKey = `${String(row.address || '')}\n${String(row._nationalPostcodeQuery || '')}`;
        row._aiNationalRegion = {
          sourceKey,
          recipientName: String(row.name || ''),
          selected: validated,
          model: result.model,
          at: Date.now()
        };
        delete row._nationalPostcodeMatch;
        row.zip = validated.postcode;
        row.outsideBatam = validated.city !== 'BATAM';
        row.postcodeSource = row._printedPostcode ? 'label' : 'database';
        resolved++;
      });
    }
    return { attempted: targets.length, resolved, skipped: false };
  }

  window.__mileAiRegionResolver = verifyNationalRegionsWithAI;

  window.MileAI = {
    processPDFFile,
    processCameraImages,
    testConnection,
    cancel: cancelProcess,
    verifyNationalRegionsWithAI,
    _test: { createOcrProbe, verifyOcrProbe, getDestinationMode, isNationalDestinationMode, prepareDestinationData, ensureBatamCity, normalizeEndpoint, findBalancedJson, parseRows, normalizeRows, buildApiBody, buildJsonRepairBody, buildPrompt, buildVerificationPrompt, buildNationalRegionVerificationBody, parseNationalRegionVerification, verifyNationalRegionsWithAI, extractionTokenLimit, verificationTokenLimit, callViaProxy, callProxyWithRetry, isAutoFallbackEligible, stripRecipientPrefix, stripRecipientMachineCodes, isRecipientMachineCode, stripSubjectLabel, stripOfficialReferenceLabel, compactOfficialReference, isStructuredOfficialReference, normalizeOfficialReference, extractReferenceFromLines, stripCommonArtifacts, splitMixedNameAddress, shouldVerifyChunk, verificationPages, mergeVerifiedRows, recoverCameraPages, normalizeBniReference, isIgnoredBniStandaloneCode, removeIgnoredBniCodesFromAddress, parseBniStructure, extractPrintedZip, classifyOutsideBatam, formatPreciseDuration, formatStopwatch, formatBytes, resolveNetworkProfile, createTaskPool, reviewRowCount, outsideBatamRowCount, getUsage, getConfig, pageDefaultModel, isCameraDirectMode, normalizeCameraImages, prepareCameraBlobsForBatch }
  };

  document.addEventListener('DOMContentLoaded', bind);
})();
