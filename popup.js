/* 登录弹窗拦截器 - 弹出面板逻辑 */

var RULE_MAP = [
  { host: 'zhihu.com', name: '知乎' },
  { host: 'weibo.com', name: '微博' },
  { host: 'weibo.cn', name: '微博' },
  { host: 'sina.com.cn', name: '新浪' },
  { host: 'bilibili.com', name: '哔哩哔哩' },
  { host: 'taobao.com', name: '淘宝' },
  { host: 'tmall.com', name: '天猫' },
  { host: 'jd.com', name: '京东' },
  { host: '163.com', name: '网易' },
  { host: 'douyin.com', name: '抖音' },
  { host: 'toutiao.com', name: '头条' }
];

function matchRule(host) {
  for (var i = 0; i < RULE_MAP.length; i++) {
    if (host === RULE_MAP[i].host || host.indexOf('.' + RULE_MAP[i].host) !== -1) {
      return RULE_MAP[i].name;
    }
  }
  return '通用';
}

document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.getElementById('enableToggle');
  var countNum = document.getElementById('countNum');
  var siteRule = document.getElementById('siteRule');
  var hostName = document.getElementById('hostName');

  chrome.storage.local.get(['ldcEnabled', 'ldcCount'], function (res) {
    toggle.checked = res.ldcEnabled !== false;
    countNum.textContent = res.ldcCount || 0;
  });

  toggle.addEventListener('change', function () {
    chrome.storage.local.set({ ldcEnabled: toggle.checked });
  });

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (!tabs || !tabs[0] || !tabs[0].url) return;
    try {
      var host = new URL(tabs[0].url).hostname;
      hostName.textContent = host;
      siteRule.textContent = matchRule(host);
    } catch (e) {}
  });

  // 实时刷新计数
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && changes.ldcCount) {
      countNum.textContent = changes.ldcCount.newValue || 0;
    }
  });
});
