(() => {
  'use strict';

  const cutoverAt = Date.parse('2027-01-15T00:00:00+07:00');
  const lunaChain = Object.freeze(['gpt-6-luna-fast', 'gpt-6-luna']);
  const deepSeekChain = Object.freeze(['deepseek-v4.1-flash', 'glm-5.3-flash']);

  function ocrModelChain(now = Date.now()) {
    return now < cutoverAt ? lunaChain : deepSeekChain;
  }

  function resolveOcrModel(model, now = Date.now()) {
    if (model && (now < cutoverAt || !lunaChain.includes(model))) return model;
    return ocrModelChain(now)[0];
  }

  function nextFallbackModel(model) {
    if (!model) return '';
    const now = Date.now();
    const activeModel = resolveOcrModel(model, now);
    if (activeModel !== model) return activeModel;
    const chain = ocrModelChain(now);
    return model === chain[0] ? chain[1] : '';
  }

  function syncModelSelect(select, model) {
    if (!select) return;
    const now = Date.now();
    const [defaultModel, fallbackModel] = ocrModelChain(now);
    for (const option of select.options || []) {
      const isLuna = lunaChain.includes(option.value);
      if (!isLuna && !deepSeekChain.includes(option.value)) continue;
      if (isLuna) option.disabled = now >= cutoverAt;
      const suffix = option.value === defaultModel ? ' · Default OCR'
        : option.value === fallbackModel ? ' · Fallback otomatis' : '';
      option.label = `${option.textContent.trim()}${suffix}`;
    }
    select.value = resolveOcrModel(model, now);
  }

  function onModelCutover(callback) {
    const remaining = cutoverAt - Date.now();
    if (remaining <= 0) return;
    window.setTimeout(() => {
      if (Date.now() >= cutoverAt) callback();
      else onModelCutover(callback);
    }, Math.min(remaining, 2147483647));
  }

  window.MileOcrModelPolicy = { ocrModelChain, resolveOcrModel, nextFallbackModel, syncModelSelect, onModelCutover };
})();
