"""Package the Chrome helper, Firefox/Violentmonkey userscript, and rebuildable Android source."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import re
import shutil

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "downloads"

def package_extension():
    base = ROOT / "extensions" / "mile-cn23"
    manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    required = [manifest["background"]["service_worker"], "queue.js", "CARA-INSTALL.txt", "vendor/xlsx.full.min.js", "vendor/LICENSE"]
    required += [file for group in manifest["content_scripts"] for file in group["js"]]
    for file in required:
        if not (base / file).is_file():
            raise RuntimeError(f"Missing extension file: {file}")
    target = OUTPUT / f"Mile-CN23-Helper-{manifest['version']}.zip"
    with ZipFile(target, "w", ZIP_DEFLATED) as archive:
        for file in sorted(base.rglob("*")):
            if file.is_file():
                archive.write(file, file.relative_to(base).as_posix())
    return target

def package_userscript():
    base = ROOT / "extensions" / "mile-cn23"
    manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    xlsx_src = base / "vendor" / "xlsx.full.min.js"
    xlsx_dst = OUTPUT / "xlsx.full.min.js"
    shutil.copyfile(xlsx_src, xlsx_dst)

    compat_js = (base / "compat.js").read_text(encoding="utf-8")
    queue_js = (base / "queue.js").read_text(encoding="utf-8")
    background_js = (base / "background.js").read_text(encoding="utf-8")
    ui_js = (base / "ui.js").read_text(encoding="utf-8")
    form_js = (base / "form.js").read_text(encoding="utf-8")

    userscript = f"""// ==UserScript==
// @name         Mile CN23 Helper
// @namespace    https://mile.posnew.com/
// @version      {version}
// @description  Upload Excel dokumen luar Batam dan proses antrean CN23 otomatis (Firefox / Violentmonkey).
// @author       mile.posnew.com
// @match        https://expos.mile.app/*
// @require      https://mile.posnew.com/downloads/xlsx.full.min.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @run-at       document-idle
// @downloadURL  https://mile.posnew.com/downloads/Mile-CN23-Helper.user.js
// @updateURL    https://mile.posnew.com/downloads/Mile-CN23-Helper.user.js
// ==/UserScript==

(() => {{
  'use strict';
  if (document.documentElement.dataset.mileCn23UserscriptLoaded === '{version}') return;
  document.documentElement.dataset.mileCn23UserscriptLoaded = '{version}';

  const EXTENSION_ID = 'mile-cn23-userscript';
  const TAB_ID = 1;
  const STORAGE_PREFIX = 'mile_cn23_us_';
  const hasGMGet = typeof GM_getValue === 'function';
  const hasGMSet = typeof GM_setValue === 'function';

  async function storageReadKey(key) {{
    let raw;
    if (hasGMGet) {{
      raw = await Promise.resolve(GM_getValue(key, null));
    }} else {{
      raw = localStorage.getItem(STORAGE_PREFIX + key);
    }}
    if (raw === null || raw === undefined) return undefined;
    if (typeof raw === 'string') {{
      try {{ return JSON.parse(raw); }} catch (_) {{ return raw; }}
    }}
    return JSON.parse(JSON.stringify(raw));
  }}

  async function storageWriteKey(key, value) {{
    const serialized = JSON.stringify(value);
    if (hasGMSet) {{
      await Promise.resolve(GM_setValue(key, serialized));
    }} else {{
      localStorage.setItem(STORAGE_PREFIX + key, serialized);
    }}
  }}

  const bgListeners = [];
  const contentListeners = [];
  const actionListeners = [];
  const tabUpdatedListeners = [];
  const alarmListeners = [];
  const installedListeners = [];
  const alarmTimers = new Map();

  function cloneMsg(value) {{
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }}

  const storageLocal = {{
    get(keys, cb) {{
      const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : keys && typeof keys === 'object' ? Object.keys(keys) : [];
      Promise.all(list.map(async key => [key, await storageReadKey(key)])).then(entries => {{
        const out = {{}};
        for (const [key, val] of entries) {{
          if (val !== undefined) out[key] = val;
          else if (keys && typeof keys === 'object' && !Array.isArray(keys) && Object.prototype.hasOwnProperty.call(keys, key)) out[key] = keys[key];
        }}
        cb?.(out);
      }}).catch(() => cb?.({{}}));
    }},
    set(items, cb) {{
      const entries = Object.entries(items || {{}});
      Promise.all(entries.map(([key, value]) => storageWriteKey(key, value))).then(() => cb?.()).catch(() => cb?.());
    }}
  }};

  const bgChrome = {{
    runtime: {{
      id: EXTENSION_ID,
      lastError: null,
      onMessage: {{ addListener(fn) {{ bgListeners.push(fn); }} }},
      onInstalled: {{ addListener(fn) {{ installedListeners.push(fn); }} }},
      onStartup: {{ addListener() {{}} }}
    }},
    storage: {{ local: storageLocal }},
    action: {{
      onClicked: {{ addListener(fn) {{ actionListeners.push(fn); }} }},
      setBadgeText(_opts, cb) {{ cb?.(); }},
      setTitle(_opts, cb) {{ cb?.(); }}
    }},
    alarms: {{
      onAlarm: {{ addListener(fn) {{ alarmListeners.push(fn); }} }},
      create(name, info) {{
        if (alarmTimers.has(name)) clearInterval(alarmTimers.get(name));
        const ms = Math.max(15000, Number(info?.periodInMinutes || 1) * 60000);
        alarmTimers.set(name, setInterval(() => {{
          for (const fn of alarmListeners) {{
            try {{ fn({{ name }}); }} catch (_) {{}}
          }}
        }}, ms));
      }}
    }},
    tabs: {{
      onUpdated: {{ addListener(fn) {{ tabUpdatedListeners.push(fn); }} }},
      get(_tabId, cb) {{
        cb?.({{ id: TAB_ID, url: location.href, active: true }});
      }},
      update(_tabId, props, cb) {{
        const nextUrl = props?.url || location.href;
        cb?.({{ id: TAB_ID, url: nextUrl, active: true }});
        if (props?.url) {{
          setTimeout(() => {{
            try {{ location.assign(props.url); }} catch (_) {{ location.href = props.url; }}
          }}, 0);
        }}
      }},
      sendMessage(_tabId, message, cb) {{
        const payload = cloneMsg(message);
        let settled = false;
        let pendingAsync = false;
        const respond = value => {{
          if (settled) return;
          settled = true;
          cb?.(cloneMsg(value));
        }};
        for (const fn of contentListeners) {{
          try {{
            const keepOpen = fn(payload, {{ id: EXTENSION_ID }}, respond);
            if (keepOpen === true) pendingAsync = true;
          }} catch (_) {{}}
          if (settled) return;
        }}
        if (!pendingAsync && !settled) {{
          setTimeout(() => {{ if (!settled) {{ settled = true; cb?.(undefined); }} }}, 0);
        }}
      }}
    }}
  }};

  const contentChrome = {{
    runtime: {{
      id: EXTENSION_ID,
      lastError: null,
      onMessage: {{ addListener(fn) {{ contentListeners.push(fn); }} }},
      sendMessage(message, cb) {{
        const payload = cloneMsg(message);
        const sender = {{ id: EXTENSION_ID, tab: {{ id: TAB_ID, url: location.href }}, url: location.href }};
        let settled = false;
        const respond = value => {{
          if (settled) return;
          settled = true;
          cb?.(cloneMsg(value));
        }};
        for (const fn of bgListeners) {{
          try {{ fn(payload, sender, respond); }} catch (error) {{ respond({{ ok: false, error: error?.message || String(error) }}); }}
          if (settled) return;
        }}
      }}
    }}
  }};

  const __scope = {{
    chrome: bgChrome,
    crypto: typeof crypto !== 'undefined' ? crypto : window.crypto
  }};

  // 1. compat.js
  (function(globalThis) {{
{compat_js}
  }})(__scope);

  // 2. queue.js
  (function(globalThis, module) {{
{queue_js}
  }})(__scope, undefined);

  const MileCN23Compat = __scope.MileCN23Compat;
  const MileCN23 = __scope.MileCN23;

  // 3. background.js (in-page queue controller)
  (function(chrome, importScripts, MileCN23, MileCN23Compat) {{
{background_js}
  }})(bgChrome, () => {{}}, MileCN23, MileCN23Compat);

  // 4. ui.js (panel & workbook importer)
  (function(chrome, MileCN23, MileCN23Compat) {{
{ui_js}
  }})(contentChrome, MileCN23, MileCN23Compat);

  // 5. form.js (Mile form automation)
  (function(chrome, MileCN23, MileCN23Compat) {{
{form_js}
  }})(contentChrome, MileCN23, MileCN23Compat);

  // Initialize background controller hooks
  for (const fn of installedListeners) {{
    try {{ fn({{ reason: 'userscript' }}); }} catch (_) {{}}
  }}

  // Watch SPA route changes (Vue Router on expos.mile.app)
  let lastHref = location.href;
  function checkHrefChange() {{
    if (location.href === lastHref) return;
    lastHref = location.href;
    for (const fn of tabUpdatedListeners) {{
      try {{ fn(TAB_ID, {{ url: lastHref, status: 'complete' }}, {{ id: TAB_ID, url: lastHref }}); }} catch (_) {{}}
    }}
  }}
  window.addEventListener('popstate', checkHrefChange);
  window.addEventListener('hashchange', checkHrefChange);
  setInterval(checkHrefChange, 400);

  // Floating pill button for Firefox / Violentmonkey (replaces Chrome toolbar icon)
  function ensureTogglePill() {{
    if (!document.body) return;
    if (document.getElementById('mile-cn23-userscript-toggle')) return;
    const btn = document.createElement('button');
    btn.id = 'mile-cn23-userscript-toggle';
    btn.type = 'button';
    btn.textContent = 'CN23 · ' + MileCN23.VERSION;
    btn.title = 'Buka atau tutup panel Mile CN23 Helper';
    btn.style.cssText = 'position:fixed;top:10px;right:16px;z-index:2147483647;border:1px solid #1d4ed8;border-radius:999px;background:#112b46;color:#fff;padding:7px 13px;font:700 12px/1.2 Arial,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.28)';
    btn.addEventListener('click', () => {{
      const tab = {{ id: TAB_ID, url: location.href }};
      for (const fn of actionListeners) {{
        try {{ fn(tab); }} catch (_) {{}}
      }}
    }});
    document.body.append(btn);
  }}
  ensureTogglePill();
  setInterval(ensureTogglePill, 1500);
}})();
"""
    target = OUTPUT / "Mile-CN23-Helper.user.js"
    target.write_text(userscript, encoding="utf-8", newline="\n")
    return target, xlsx_dst

def package_lokal_extension():
    base = ROOT / "extensions" / "mile-lokal"
    vendor_base = ROOT / "extensions" / "mile-cn23" / "vendor"
    manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    for file in [manifest["background"]["service_worker"], "parser.js", "lokal.js", "CARA-INSTALL.txt"]:
        if not (base / file).is_file():
            raise RuntimeError(f"Missing lokal extension file: {file}")
    target = OUTPUT / f"Mile-Kiriman-Lokal-Helper-{manifest['version']}.zip"
    with ZipFile(target, "w", ZIP_DEFLATED) as archive:
        for file in sorted(base.rglob("*")):
            if file.is_file():
                archive.write(file, file.relative_to(base).as_posix())
        archive.write(vendor_base / "xlsx.full.min.js", "vendor/xlsx.full.min.js")
        archive.write(vendor_base / "LICENSE", "vendor/LICENSE")
    return target

def package_lokal_userscript():
    base = ROOT / "extensions" / "mile-lokal"
    manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    parser_js = (base / "parser.js").read_text(encoding="utf-8")
    lokal_js = (base / "lokal.js").read_text(encoding="utf-8")
    userscript = f"""// ==UserScript==
// @name         Mile Kiriman Lokal Helper
// @namespace    https://mile.posnew.com/
// @version      {version}
// @description  Upload Excel khusus kiriman lokal / multi-paket dan entri otomatis di Mile (/new-transaction) hingga tombol Bayar.
// @author       mile.posnew.com
// @match        https://expos.mile.app/*
// @require      https://mile.posnew.com/downloads/xlsx.full.min.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @run-at       document-idle
// @downloadURL  https://mile.posnew.com/downloads/Mile-Kiriman-Lokal-Helper.user.js
// @updateURL    https://mile.posnew.com/downloads/Mile-Kiriman-Lokal-Helper.user.js
// ==/UserScript==

(() => {{
  'use strict';
  const __scope = {{}};

  // 1. parser.js
  (function(globalThis, module) {{
{parser_js}
  }})(__scope, undefined);

  const MileLokal = __scope.MileLokal;

  // 2. lokal.js
  (function(MileLokal) {{
{lokal_js}
  }})(MileLokal);
}})();
"""
    target = OUTPUT / "Mile-Kiriman-Lokal-Helper.user.js"
    target.write_text(userscript, encoding="utf-8", newline="\n")
    return target

def package_android():
    base = ROOT / "android"
    version = re.search(r"versionName '([0-9]+\.[0-9]+\.[0-9]+)'", (base / "app" / "build.gradle").read_text()).group(1)
    target = OUTPUT / f"Mile-Camera-{version}-source.zip"
    blocked = {".gradle", "build", ".idea"}
    with ZipFile(target, "w", ZIP_DEFLATED) as archive:
        for file in sorted(base.rglob("*")):
            relative = file.relative_to(base)
            if not file.is_file() or blocked.intersection(relative.parts):
                continue
            if file.name == "local.properties" or file.suffix in {".jks", ".keystore", ".apk"}:
                continue
            archive.write(file, "android/" + relative.as_posix())
        archive.write(ROOT / "docs" / f"mile-camera-{version}.md", f"PANDUAN-{version}.md")
    return target

if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    ext_zip = package_extension()
    with ZipFile(ext_zip) as archive:
        assert archive.testzip() is None
    print(f"{ext_zip.name}: {ext_zip.stat().st_size} bytes")
    us_file, xlsx_file = package_userscript()
    print(f"{us_file.name}: {us_file.stat().st_size} bytes")
    print(f"{xlsx_file.name}: {xlsx_file.stat().st_size} bytes")
    lokal_zip = package_lokal_extension()
    with ZipFile(lokal_zip) as archive:
        assert archive.testzip() is None
    print(f"{lokal_zip.name}: {lokal_zip.stat().st_size} bytes")
    lokal_us = package_lokal_userscript()
    print(f"{lokal_us.name}: {lokal_us.stat().st_size} bytes")
    android_zip = package_android()
    with ZipFile(android_zip) as archive:
        assert archive.testzip() is None
    print(f"{android_zip.name}: {android_zip.stat().st_size} bytes")
