/* 登录弹窗拦截器 - Service Worker：统计与角标 */

function refreshBadge() {
  chrome.storage.local.get('ldcCount', function (res) {
    var n = res.ldcCount || 0;
    chrome.action.setBadgeText({ text: n > 0 ? String(Math.min(n, 99)) : '' });
    chrome.action.setBadgeBackgroundColor({ color: '#d93025' });
  });
}

chrome.runtime.onInstalled.addListener(function () {
  chrome.storage.local.get(['ldcEnabled', 'ldcCount'], function (res) {
    var update = {};
    if (typeof res.ldcEnabled === 'undefined') update.ldcEnabled = true;
    if (typeof res.ldcCount === 'undefined') update.ldcCount = 0;
    if (Object.keys(update).length) chrome.storage.local.set(update);
  });
});

chrome.runtime.onStartup.addListener(refreshBadge);
refreshBadge();

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === 'ldc:closed') {
    chrome.storage.local.get('ldcCount', function (res) {
      var total = (res.ldcCount || 0) + 1;
      chrome.storage.local.set({ ldcCount: total });
      chrome.action.setBadgeText({ text: String(Math.min(total, 99)) });
      chrome.action.setBadgeBackgroundColor({ color: '#d93025' });
    });
    if (sendResponse) sendResponse({ ok: true });
  }
});
