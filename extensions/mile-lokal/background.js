'use strict';
chrome.action.onClicked.addListener(tab => {
  if (!tab?.id || !tab.url?.startsWith('https://expos.mile.app/')) {
    try { chrome.action.setBadgeText({ text: 'MILE' }); } catch (_) {}
    return;
  }
  try {
    chrome.tabs.sendMessage(tab.id, { type: 'LOKAL_PANEL_TOGGLE' }, () => {
      if (chrome.runtime.lastError) {
        try { chrome.action.setBadgeText({ tabId: tab.id, text: '↻' }); } catch (_) {}
      } else {
        try { chrome.action.setBadgeText({ tabId: tab.id, text: '' }); } catch (_) {}
      }
    });
  } catch (_) {}
});
