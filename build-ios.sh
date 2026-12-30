#!/usr/bin/env bash
# 构建 iOS 版本到 ./ios/：去掉画加 App，加入 iOS Safari 兼容补丁
set -euo pipefail
cd "$(dirname "$0")"
OUT=ios
mkdir -p "$OUT"
rm -rf "$OUT/mha"
cp -f app.css mha.css mha-data.js mha.js "$OUT/"
cp -R mha "$OUT/mha"

python3 - "$OUT" <<'PY'
import sys, re, pathlib
out = pathlib.Path(sys.argv[1])

# ---------------- ios.css ----------------
ios_css = r"""
/* ============================================================
   iOS Safari 兼容层（仅 iOS 版本加载）
   ============================================================ */
html.ios, html.ios body {
  overscroll-behavior: none;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
html.ios body {
  -webkit-user-select: none; user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
html.ios input, html.ios textarea, html.ios select, html.ios [contenteditable] {
  -webkit-user-select: text; user-select: text;
  -webkit-touch-callout: default;
  font-size: 16px !important; /* 防止 iOS 聚焦时自动放大页面 */
}
html.ios button, html.ios .app-icon, html.ios .list-row, html.ios .hbtn, html.ios .tabbar button {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
html.ios #fullscreen-btn { display: none !important; }
html.ios #phone { -webkit-transform: translateZ(0); }
html.ios .app, html.ios .app-body, html.ios .wx-messages, html.ios .ss-panel,
html.ios #home, html.ios .set-page {
  -webkit-overflow-scrolling: touch;
}
html.ios .widget, html.ios .dock, html.ios #home-now, html.ios #home-search-pill, html.ios .ss-panel {
  -webkit-backdrop-filter: blur(12px);
}
@media (max-width: 480px) {
  html.ios #phone { height: var(--app-height, 100dvh) !important; max-height: var(--app-height, 100dvh) !important; }
  html.ios #home { padding-top: calc(58px + env(safe-area-inset-top)); padding-bottom: calc(14px + env(safe-area-inset-bottom)); }
  html.ios #statusbar { padding-top: env(safe-area-inset-top); height: calc(46px + env(safe-area-inset-top)); }
  html.ios .tabbar, html.ios .dock, html.ios .wx-inputbar, html.ios .wx-input-row {
    padding-bottom: calc(6px + env(safe-area-inset-bottom)) !important;
  }
  html.ios .ss-panel { padding-bottom: calc(22px + env(safe-area-inset-bottom)) !important; }
  html.ios .app-header { padding-top: env(safe-area-inset-top); }
}
"""
(out / 'ios.css').write_text(ios_css, encoding='utf-8')

# ---------------- ios.js ----------------
ios_js = r"""
/* iOS 兼容补丁：音频手势解锁 + 键盘可视区域适配 */
(function () {
  var ios = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios) return;
  window.__isIOS = true;
  document.documentElement.classList.add('ios');
  function unlock() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!window.__iosAudioCtx) window.__iosAudioCtx = new AC();
        if (window.__iosAudioCtx.state === 'suspended') window.__iosAudioCtx.resume();
      }
    } catch (e) {}
    window.removeEventListener('touchstart', unlock, true);
    window.removeEventListener('click', unlock, true);
  }
  window.addEventListener('touchstart', unlock, true);
  window.addEventListener('click', unlock, true);
  function setVH() {
    try {
      var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
      document.documentElement.style.setProperty('--app-height', Math.round(h) + 'px');
    } catch (e) {}
  }
  setVH();
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', setVH);
    window.visualViewport.addEventListener('scroll', setVH);
  }
  window.addEventListener('resize', setVH);
  window.addEventListener('orientationchange', function () { setTimeout(setVH, 300); });
})();
"""
(out / 'ios.js').write_text(ios_js, encoding='utf-8')

# ---------------- app.js ----------------
app = pathlib.Path('app.js').read_text(encoding='utf-8')

# 移除画加入口：商店条目 / 桌面图标 / NPC 手机应用 / openApp 分支 / 状态栏徽标
lines = app.split('\n')
out_lines = []
removed = []
for l in lines:
    if ("id: 'huajia'" in l and ("emoji: '🎨'" in l or "icon: '#ic-huajia'" in l)) and 'huajia: {' not in l:
        removed.append(l.strip()[:60]); continue
    if "huajia: { name: '画加', icon: '#ic-huajia'" in l:
        removed.append(l.strip()[:60]); continue
    if "if (id === 'huajia') { if (!resuming) closeHuajiaThread(); renderHuajia(); }" in l:
        removed.append('openApp huajia'); continue
    out_lines.append(l)
print('removed lines:', len(removed))
assert len(removed) >= 4, removed
app = '\n'.join(out_lines)

# 禁用剩下两处 huajia 分支（live 状态 / 其他）
app = app.replace("if (id === 'huajia') {", "if (false) {")
app = app.replace("(id === 'sms' || id === 'huajia' || id === 'douyin')", "(id === 'sms' || id === 'douyin')")
app = app.replace("from: '画加'", "from: '约稿平台'")
app = app.replace("['src:画加', '画加稿件'], ", "")
app = app.replace("fresh.huajia = { threads: seedHuajiaThreads(), lastNew: '' };", "fresh.huajia = { threads: [], lastNew: '' };")
app = app.replace("merged.huajia.threads = seedHuajiaThreads();", "merged.huajia.threads = [];")
app = app.replace("画加", "约稿")

# 画加 DOM 已删：把仍会执行的画加元素绑定改成安全空对象，避免启动时报 null.addEventListener
app = "const __hjNoop = { addEventListener(){}, removeEventListener(){}, classList:{add(){},remove(){},toggle(){},contains(){return false}}, style:{}, click(){}, getContext(){return null}, remove(){}, appendChild(){} };\n" + app
app = re.sub(r"\$\('#(hj-[a-z0-9-]+)'\)", r"($('#\1') || __hjNoop)", app)

# iOS 音频解锁：创建 ctx 后顺带恢复
old = """      const ctx = new AC();
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }"""
new = """      const ctx = new AC();
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      try { if (window.__iosAudioCtx && window.__iosAudioCtx.state === 'suspended') window.__iosAudioCtx.resume(); } catch (e) {}"""
assert app.count(old) == 1
app = app.replace(old, new, 1)

# iOS 存档导出：优先系统分享面板，其次复制 + 新标签页
old = """        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'sim-phone-save.json';"""
new = """        const url = URL.createObjectURL(blob);
        if (window.__isIOS) {
          let shared = false;
          try {
            if (navigator.canShare && navigator.share) {
              const file = new File([blob], 'sim-phone-save.json', { type: 'application/json' });
              if (navigator.canShare({ files: [file] })) {
                navigator.share({ files: [file], title: '小手机存档' }).catch(() => {});
                shared = true;
              }
            }
          } catch (e) {}
          try { if (navigator.clipboard) navigator.clipboard.writeText(data).catch(() => {}); } catch (e) {}
          try { if (!shared) window.open(url, '_blank'); } catch (e) {}
          toast(shared ? '已打开分享面板，可存到「文件」' : 'iOS 存档已生成：已尝试复制文本并打开新标签页保存', 3000);
          setTimeout(() => URL.revokeObjectURL(url), 10000);
          return;
        }
        const a = document.createElement('a');
        a.href = url; a.download = 'sim-phone-save.json';"""
assert app.count(old) == 1
app = app.replace(old, new, 1)

(out / 'app.js').write_text(app, encoding='utf-8')

# ---------------- index.html ----------------
html = pathlib.Path('index.html').read_text(encoding='utf-8')

# 1) iOS meta + 提前标记 ios class
meta_add = """<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="simphone">
<meta name="format-detection" content="telephone=no">
<meta name="theme-color" content="#101218">
<script>if (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) { document.documentElement.classList.add('ios'); window.__isIOS = true; }</script>"""
assert html.count('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">') == 1
html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">', meta_add, 1)

# 2) 加 ios.css
html = html.replace('<link rel="stylesheet" href="mha.css?v=mha9">', '<link rel="stylesheet" href="mha.css?v=mha9">\n<link rel="stylesheet" href="ios.css?v=ios1">', 1)

# 3) 删除画加 app section 与作画弹层
i = html.index('<section class="app" id="app-huajia">')
j = html.index('</section>', i) + len('</section>')
# 连同前置换行一起删
html = html[:i].rstrip() + '\n' + html[j:].lstrip('\n')

k = html.find('<!-- 画加 · 手机上作画 -->')
assert k >= 0
m = html.index('<!-- ============ 银行卡', k)
html = html[:k] + html[m:]

# 4) 删除 huajia 图标 symbol 和渐变
i = html.find('  <symbol id="ic-huajia"')
if i >= 0:
    j = html.index('</symbol>', i) + len('</symbol>')
    html = html[:i] + html[j:].lstrip('\n')
html = re.sub(r'\s*<linearGradient id="g-huajia".*?</linearGradient>', '', html, count=1, flags=re.S)

# 5) 加 ios.js
html = html.replace('<script src="mha.js?v=mha16"></script>', '<script src="mha.js?v=mha16"></script>\n<script src="ios.js?v=ios1"></script>', 1)

assert 'app-huajia' not in html and 'hj-canvas' not in html and 'ic-huajia' not in html
(out / 'index.html').write_text(html, encoding='utf-8')
print('iOS build written: huajia removed, iOS patches applied')
PY

# 同步一份到手机下载目录（若存在）
DST="${SIM_PHONE_EXPORT_DIR:-/sdcard/Download/DSH-Go}"
if [ -d "$DST" ]; then
  mkdir -p "$DST/ios"
  cp -f "$OUT/index.html" "$OUT/app.js" "$OUT/app.css" "$OUT/ios.css" "$OUT/ios.js" "$OUT/mha.css" "$OUT/mha.js" "$OUT/mha-data.js" "$DST/ios/" 2>/dev/null || true
  rm -rf "$DST/ios/mha" 2>/dev/null || true
  cp -R "$OUT/mha" "$DST/ios/mha" 2>/dev/null || true
fi
echo "iOS build OK -> $OUT/index.html"
