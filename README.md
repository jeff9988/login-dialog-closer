# 登录弹窗拦截器 · Login Dialog Closer

一个 Manifest V3 浏览器扩展，自动关闭知乎、新浪微博、哔哩哔哩、淘宝/天猫、京东、网易、抖音/头条等中文网站弹出的登录对话框。支持 Microsoft Edge 与 Chromium 内核浏览器。

## 功能

- **站点精确规则**：为常见中文站点配置专用弹窗容器与关闭按钮选择器。
- **通用语义识别**：对 `role="dialog"`、`.modal`、`.popup` 等元素做匹配，且必须由“登录 / 注册 / 扫码 / Sign in”等关键词门禁，降低误关风险。
- **动态捕获**：`MutationObserver` 监听 DOM 变化，覆盖延迟出现的登录框，并在页面加载后多次补扫。
- **温和关闭**：优先点击页面自身的关闭按钮；不存在关闭按钮时才隐藏弹窗与遮罩层。
- **本地统计**：工具栏图标提供启用开关、累计关闭次数与当前站点规则识别。

## 隐私

扩展不收集、不记录、不传输任何个人数据。仅在浏览器本地保存一个开关状态和一个累计计数。详见 [privacy-policy.html](privacy-policy.html)。

## 安装（开发者模式）

1. 打开 `edge://extensions`（或 `chrome://extensions`），开启右上角「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择本仓库根目录。
3. 打开任意支持的网站，登录弹窗出现时会被自动关闭。

如 Edge 阻止未打包扩展，可用命令行启动一次以清除该禁用原因：

```bash
msedge.exe --load-extension="本仓库绝对路径" --disable-features=ExtensionDisableUnsupportedDeveloper
```

## 目录结构

```
manifest.json      扩展清单（MV3）
content.js         内容脚本：站点规则、通用识别、MutationObserver
background.js      Service Worker：计数与角标
popup.html/css/js 工具栏弹出面板
icons/             16/32/48/128 像素图标
privacy-policy.html 隐私政策页面
```

## 自定义规则

在 `content.js` 的 `SITE_RULES` 数组中增删条目：

```js
{
  id: 'example',
  hosts: ['example.com'],          // 后缀匹配
  dialogs: ['.login-dialog'],      // 弹窗容器选择器
  closes: ['.close-btn']           // 优先点击的关闭按钮
}
```

修改后需在扩展管理页重新加载扩展。

## 发布

商店提交包与说明材料见同项目的 `edge-store-submission/` 目录（不在本仓库内）。

## 许可证

MIT
