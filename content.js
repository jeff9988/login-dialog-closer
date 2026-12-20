/*
 * 登录弹窗拦截器 - 内容脚本
 * 三层策略：站点精确规则 -> 通用弹窗识别（登录关键词门禁）-> MutationObserver 动态捕获
 */
(function () {
  'use strict';

  var PROCESSED_ATTR = 'data-ldc-processed';
  var MIN_W = 110;
  var MIN_H = 70;
  var DEBUG = false;

  // 登录语义关键词（中英文）
  var LOGIN_KEYWORDS = [
    '登录', '登陆', '注册', '扫码登录', '扫码', '验证码登录', '密码登录',
    '立即登录', '登录后', 'Sign in', 'Sign In', 'Log in', 'Login',
    'Sign up', 'Register', 'QR code'
  ];

  // 站点规则：hosts 为后缀匹配；dialogs 为弹窗容器；closes 为优先关闭按钮选择器
  var SITE_RULES = [
    {
      id: 'zhihu',
      hosts: ['zhihu.com'],
      dialogs: [
        '.LoginDialog', '[class*="LoginDialog"]', '[class*="login-dialog"]',
        '[id*="login-dialog"]', '.SignFlow', '.LoginCard',
        '.Modal:not(.Modal--hide)', '.login-modal', '.signin-dialog'
      ],
      closes: [
        '.Modal-closeButton', '.LoginDialog-close', '.CloseButton',
        '[class*="CloseButton"]', '[class*="closeButton"]',
        '[aria-label="关闭"]', '[title="关闭"]', '.icon-close'
      ]
    },
    {
      id: 'weibo',
      hosts: ['weibo.com', 'weibo.cn', 'sina.com.cn', 'sina.cn'],
      dialogs: [
        '#pl_login_form', '.W_layer', '.layer_minus', '.login_layer',
        '[class*="login_layer"]', '[node-type="loginLayer"]', '.W_layer_login',
        '.loginBox', '.LoginDialog', '[class*="login-dialog"]', '[id*="loginForm"]'
      ],
      closes: [
        '.W_layer_close', '.layer_close', '.W_closebtn', '[node-type="close"]',
        '[class*="layer_close"]', '[class*="closeBtn"]', '[aria-label="关闭"]',
        '[title="关闭"]'
      ]
    },
    {
      id: 'bilibili',
      hosts: ['bilibili.com', 'biliintl.com'],
      dialogs: [
        '.bili-dialog-m', '.bili-dialog', '.login-dialog', '[class*="login-dialog"]',
        '.login-popup', '[class*="login-popup"]', '.login-wrapper', '.login-panel',
        '.bili-header__bar .login-wrapper', '[class*="bili-dialog"]'
      ],
      closes: [
        '.bili-dialog-close', '.login-close', '[class*="login-close"]',
        '.close-btn', '[class*="close-btn"]', '.bili-dialog-banner .cross',
        '[aria-label="关闭"]', '[title="关闭"]'
      ]
    },
    {
      id: 'taobao-tmall',
      hosts: ['taobao.com', 'tmall.com'],
      dialogs: [
        '.J_Module', '.login-panel', '[class*="login-panel"]', '.login-dialog',
        '[class*="login-dialog"]', '.sufei-dialog', '[id*="login"]'
      ],
      closes: [
        '.J_Module-close', '[class*="close"]', '[aria-label="关闭"]',
        '[title="关闭"]', '.close'
      ]
    },
    {
      id: 'jd',
      hosts: ['jd.com'],
      dialogs: [
        '.login-popup', '[class*="login-popup"]', '.login-dialog',
        '[class*="login-dialog"]', '.J_login_dialog', '.layer.login'
      ],
      closes: ['.close', '[class*="close"]', '[aria-label="关闭"]', '[title="关闭"]']
    },
    {
      id: 'netease',
      hosts: ['163.com', '126.com', 'qq.com', 'weixin.qq.com'],
      dialogs: [
        '.login-dialog', '[class*="login-dialog"]', '.m-layer', '.loginbox',
        '[class*="loginbox"]', '.J_login', '.login-modal'
      ],
      closes: ['.close', '[class*="close"]', '[aria-label="关闭"]', '[title="关闭"]']
    },
    {
      id: 'douyin',
      hosts: ['douyin.com', 'toutiao.com', 'bytedance.com'],
      dialogs: [
        '[class*="login-modal"]', '[class*="login-dialog"]', '.login-mask',
        '[class*="login-panel"]', '[class*="webcast-login"]'
      ],
      closes: [
        '[class*="close"]', '[aria-label="关闭"]', '[title="关闭"]',
        '[class*="login-close"]'
      ]
    },
    {
      id: 'generic-cn',
      hosts: ['baidu.com', 'sohu.com', 'ifeng.com', 'qq.com', '360.cn', 'bilibili.tv'],
      dialogs: [
        '.login-dialog', '[class*="login-dialog"]', '.login-modal',
        '[class*="login-modal"]', '[role="dialog"]'
      ],
      closes: ['[class*="close"]', '[aria-label="关闭"]', '[title="关闭"]', '.close']
    }
  ];

  // 通用弹窗候选（必须命中登录语义才处理）
  var GENERIC_DIALOG_SELECTORS = [
    '[role="dialog"]', '[role="alertdialog"]',
    '.modal', '.dialog', '.popup', '.overlay', '.mask', '.layer',
    '[class*="modal"]', '[class*="dialog"]', '[class*="popup"]',
    '[class*="overlay"]', '[id*="modal"]', '[id*="dialog"]'
  ];

  var GENERIC_CLOSE_SELECTORS = [
    '[aria-label*="关闭"]', '[title*="关闭"]', '[aria-label*="Close"]',
    '[title*="Close"]', '[aria-label*="close"]', '[title*="close"]',
    '[class*="close"]', '[class*="Close"]', '[class*="cancel"]',
    '[class*="Cancel"]', '.icon-close', '.btn-close', '.close-btn',
    '.closebutton', '.cross', '.x-close'
  ];

  var enabled = true;

  function safeQueryAll(root, selector) {
    try { return Array.prototype.slice.call(root.querySelectorAll(selector)); }
    catch (e) { return []; }
  }

  function matches(el, selector) {
    try { return el.matches(selector); } catch (e) { return false; }
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width < MIN_W || rect.height < MIN_H) return false;
    var cs = window.getComputedStyle(el);
    if (!cs) return true;
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    return true;
  }

  function hasLoginKeyword(el) {
    var text = '';
    try { text = (el.innerText || el.textContent || '').slice(0, 4000); } catch (e) {}
    for (var i = 0; i < LOGIN_KEYWORDS.length; i++) {
      if (text.indexOf(LOGIN_KEYWORDS[i]) !== -1) return true;
    }
    return false;
  }

  function isCloseLike(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName.toLowerCase();
    var role = el.getAttribute('role');
    var rect = el.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return false;
    var cs = window.getComputedStyle(el);
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;

    if (tag === 'button' || tag === 'a' || role === 'button') return true;
    var cls = typeof el.className === 'string' ? el.className : '';
    if (/close|cross|guanbi/i.test(cls)) return true;
    var txt = (el.textContent || '').trim();
    if (txt.length <= 2 && /[×✕✖✘xX]/.test(txt)) return true;
    return false;
  }

  function findCloseButton(dialog, rule) {
    var selectors = [];
    if (rule && rule.closes) selectors = selectors.concat(rule.closes);
    selectors = selectors.concat(GENERIC_CLOSE_SELECTORS);

    for (var i = 0; i < selectors.length; i++) {
      var candidates = safeQueryAll(dialog, selectors[i]);
      for (var j = 0; j < candidates.length; j++) {
        var c = candidates[j];
        if (c === dialog) continue;
        if (isCloseLike(c)) return c;
      }
    }
    return null;
  }

  function clickClose(btn) {
    try { btn.click(); } catch (e) {}
  }

  function hideFallback(dialog) {
    dialog.style.setProperty('display', 'none', 'important');
    var p = dialog.parentElement;
    var depth = 0;
    while (p && depth < 4) {
      var cls = typeof p.className === 'string' ? p.className : '';
      if (/mask|overlay|shade|layer/i.test(cls)) {
        p.style.setProperty('display', 'none', 'important');
        break;
      }
      p = p.parentElement;
      depth++;
    }
  }

  function markProcessed(el) {
    if (el.setAttribute) el.setAttribute(PROCESSED_ATTR, '1');
  }

  function isProcessed(el) {
    if (!el || !el.getAttribute) return false;
    return el.getAttribute(PROCESSED_ATTR) === '1';
  }

  function report(ruleId) {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
    try {
      chrome.runtime.sendMessage({
        type: 'ldc:closed',
        host: location.hostname,
        rule: ruleId || 'generic'
      });
    } catch (e) {}
    if (DEBUG) console.log('[LDC] closed dialog via', ruleId || 'generic', location.hostname);
  }

  function getApplicableRules(host) {
    var result = [];
    for (var i = 0; i < SITE_RULES.length; i++) {
      var rule = SITE_RULES[i];
      for (var j = 0; j < rule.hosts.length; j++) {
        if (host === rule.hosts[j] || host.indexOf('.' + rule.hosts[j]) !== -1) {
          result.push(rule);
          break;
        }
      }
    }
    return result;
  }

  function scan(root) {
    if (!enabled) return;
    if (!root || !root.querySelectorAll) return;

    var host = location.hostname;
    var rules = getApplicableRules(host);
    var dialogs = [];
    var seen = [];

    function add(el) {
      if (!el || seen.indexOf(el) !== -1) return;
      seen.push(el);
      dialogs.push(el);
    }

    // 第一层：站点精确规则
    for (var r = 0; r < rules.length; r++) {
      var rule = rules[r];
      for (var s = 0; s < rule.dialogs.length; s++) {
        var found = safeQueryAll(root, rule.dialogs[s]);
        for (var k = 0; k < found.length; k++) {
          var el = found[k];
          if (!isVisible(el) || isProcessed(el)) continue;
          if (hasLoginKeyword(el) || findCloseButton(el, rule)) add(el);
        }
      }
    }

    // 第二层：通用识别（强制登录语义门禁）
    for (var g = 0; g < GENERIC_DIALOG_SELECTORS.length; g++) {
      var gen = safeQueryAll(root, GENERIC_DIALOG_SELECTORS[g]);
      for (var m = 0; m < gen.length; m++) {
        var gEl = gen[m];
        if (!isVisible(gEl) || isProcessed(gEl)) continue;
        if (!hasLoginKeyword(gEl)) continue;
        add(gEl);
      }
    }

    // 第三层：执行关闭
    for (var d = 0; d < dialogs.length; d++) {
      var dialog = dialogs[d];
      var matchedRule = null;
      for (var rr = 0; rr < rules.length; rr++) {
        for (var ss = 0; ss < rules[rr].dialogs.length; ss++) {
          if (matches(dialog, rules[rr].dialogs[ss])) {
            matchedRule = rules[rr];
            break;
          }
        }
        if (matchedRule) break;
      }

      markProcessed(dialog);
      var btn = findCloseButton(dialog, matchedRule);
      if (btn) clickClose(btn);
      else hideFallback(dialog);
      report(matchedRule ? matchedRule.id : 'generic');
    }
  }

  // ---------- 初始化与动态监听 ----------
  var scheduled = false;
  function scheduleScan(root, delay) {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      scan(root || document);
    }, delay || 80);
  }

  function initObserver() {
    if (typeof MutationObserver === 'undefined') return;
    var observer = new MutationObserver(function () {
      scheduleScan(document, 80);
    });
    var target = document.documentElement || document;
    observer.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'id', 'node-type']
    });
  }

  function init() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get('ldcEnabled', function (res) {
        enabled = res.ldcEnabled !== false;
      });
      if (chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener(function (changes, area) {
          if (area === 'local' && changes.ldcEnabled) {
            enabled = changes.ldcEnabled.newValue !== false;
          }
        });
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        scan(document);
        initObserver();
      });
    } else {
      scan(document);
      initObserver();
    }

    // 延迟补扫：覆盖懒加载 / 定时弹出的登录框
    [400, 1200, 3000].forEach(function (t) {
      setTimeout(function () { scan(document); }, t);
    });
  }

  init();
})();
