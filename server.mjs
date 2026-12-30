import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) {
        reject(new Error('BODY_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getKey(req) {
  const fromHeader = req.headers['x-api-key'];
  if (typeof fromHeader === 'string' && fromHeader.trim()) return fromHeader.trim();
  return (process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
}

function normalizeBase(base) {
  let b = String(base || process.env.LLM_BASE_URL || 'https://api.deepseek.com').trim().replace(/\/+$/, '');
  if (!/^https:\/\//i.test(b) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(b)) {
    return null;
  }
  // 兼容用户填了 /v1 或直接填到 /chat/completions
  b = b.replace(/\/chat\/completions$/i, '');
  return b;
}

function parseUpstreamJson(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return { ok: false, why: 'empty' };
  try { return { ok: true, data: JSON.parse(txt) }; } catch (e) {}
  /* 上游可能无视 stream:false 返回 SSE：拼出所有 data: 片段里的 JSON */
  if (/^\s*data:/m.test(txt)) {
    const parts = [];
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*data:\s*(.*)$/);
      if (!m) continue;
      const chunk = m[1].trim();
      if (!chunk || chunk === '[DONE]') continue;
      try { parts.push(JSON.parse(chunk)); } catch (e) {}
    }
    if (parts.length) {
      const merged = { choices: [{ message: { content: '' } }], model: parts[0].model };
      for (const pp of parts) {
        const d = pp && pp.choices && pp.choices[0];
        const c1 = d && ((d.delta && d.delta.content) || (d.message && d.message.content) || d.text);
        if (c1) merged.choices[0].message.content += c1;
      }
      if (merged.choices[0].message.content) return { ok: true, data: merged, sse: true };
      return { ok: false, why: 'sse-empty', snippet: txt.slice(0, 200) };
    }
  }
  /* 前后有垃圾字符（BOM、日志前缀、多个 JSON）：截取最外层 {…} */
  const i = txt.indexOf('{'), j = txt.lastIndexOf('}');
  if (i >= 0 && j > i) {
    try { return { ok: true, data: JSON.parse(txt.slice(i, j + 1)) }; } catch (e) {}
  }
  return { ok: false, why: 'not-json', snippet: txt.slice(0, 200) };
}

function stampHtmlVersions(html, baseDir) {
  try {
    const base = baseDir || __dirname;
    const v = f => {
      const st = fs.statSync(path.join(base, f));
      return Buffer.from(`${f}:${st.size}:${Math.floor(st.mtimeMs)}`).toString('hex').slice(-8);
    };
    return html.replace(/app\.css\?v=[^"']*/g, 'app.css?v=' + v('app.css'))
               .replace(/app\.js\?v=[^"']*/g, 'app.js?v=' + v('app.js'));
  } catch (e) { return html; }
}

const gzCache = new Map();
let updateBusy = false;

function runGit(args, timeoutMs = 45000) {
  return new Promise(resolve => {
    execFile('git', args, { cwd: __dirname, timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout || '').trim(), stderr: String(stderr || '').trim(), error: err ? (err.message || String(err)) : '' });
    });
  });
}

process.on('unhandledRejection', (err) => {
  try { console.error('[sim-phone] unhandledRejection:', (err && err.message) || err); } catch (e) {}
});
process.on('uncaughtException', (err) => {
  try { console.error('[sim-phone] uncaughtException:', (err && err.message) || err); } catch (e) {}
});

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
      'Access-Control-Allow-Methods': 'POST, GET, HEAD, OPTIONS'
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');

  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      hasServerKey: Boolean((process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim()),
      time: new Date().toISOString()
    });
    return;
  }

  if (url.pathname === '/api/search' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().slice(0, 80);
    if (!q) { sendJson(res, 400, { error: 'NO_Q', message: '缺少搜索词' }); return; }
    try {
      const r = await fetch('https://cn.bing.com/search?q=' + encodeURIComponent(q) + '&setlang=zh-CN&cc=CN', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36',
          'Accept-Language': 'zh-CN,zh;q=0.9',
          'Accept': 'text/html,application/xhtml+xml'
        }
      });
      const html = await r.text();
      const decode = t => String(t || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      const items = [];
      const blocks = html.split('<li class="b_algo"').slice(1);
      for (const b of blocks) {
        const m = /<h2[^>]*>([\s\S]*?)<\/h2>/.exec(b);
        const pm = /<p[^>]*>([\s\S]*?)<\/p>/.exec(b);
        const hm = /<a[^>]+href="(https?:\/\/[^"]+)"/.exec(b);
        const title = decode(m ? m[1] : '');
        const snippet = decode(pm ? pm[1] : '');
        if (title) items.push({ title: title.slice(0, 80), snippet: snippet.slice(0, 160), url: hm ? hm[1] : '' });
        if (items.length >= 5) break;
      }
      sendJson(res, 200, { ok: true, q, items });
    } catch (err) {
      sendJson(res, 502, { error: 'SEARCH_FAILED', message: String((err && err.message) || err) });
    }
    return;
  }

  /* 本机一键填 Key：只允许 loopback（127.0.0.1 / ::1）访问，Key 存在服务目录 .llm_key（0600） */
  if (url.pathname === '/api/local-key') {
    const ra = String(req.socket.remoteAddress || '');
    const isLocal = ra === '127.0.0.1' || ra === '::1' || ra === '::ffff:127.0.0.1';
    if (!isLocal) { sendJson(res, 403, { error: 'LOCAL_ONLY', message: '仅本机可用' }); return; }
    const kf = path.join(__dirname, '.llm_key');
    if (req.method === 'GET') {
      let k = '';
      try { if (fs.existsSync(kf)) k = fs.readFileSync(kf, 'utf8').trim(); } catch (e) {}
      if (!k) k = String(process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
      if (k.length < 20 || /\s/.test(k)) k = '';
      sendJson(res, 200, { ok: true, has: !!k, key: k });
      return;
    }
    if (req.method === 'POST') {
      let b2 = {};
      try { b2 = JSON.parse(await readBody(req)); } catch (e) {}
      const k = String(b2.key || '').trim().slice(0, 300);
      if (!k) { sendJson(res, 400, { ok: false, message: '缺少 key' }); return; }
      if (k.length < 20 || /\s/.test(k)) { sendJson(res, 400, { ok: false, message: 'Key 看起来不完整（长度不足 20 或含空白）' }); return; }
      try { fs.writeFileSync(kf, k, { mode: 0o600 }); } catch (e) { sendJson(res, 500, { ok: false, message: String(e && e.message || e) }); return; }
      process.env.LLM_API_KEY = k;
      sendJson(res, 200, { ok: true, has: true });
      return;
    }
    sendJson(res, 405, { ok: false, message: 'method not allowed' });
    return;
  }

  if (url.pathname === '/api/update/check' && req.method === 'GET') {
    try {
      const f = await runGit(['fetch', 'origin', 'main'], 45000);
      if (!f.ok) { sendJson(res, 502, { ok: false, message: 'git fetch 失败：' + (f.stderr || f.error).slice(0, 200) }); return; }
      const cur = await runGit(['rev-parse', '--short', 'HEAD']);
      const lat = await runGit(['rev-parse', '--short', 'origin/main']);
      const lg = await runGit(['log', '--oneline', 'HEAD..origin/main', '-8']);
      const commits = (lg.ok && lg.stdout) ? lg.stdout.split('\n').filter(Boolean) : [];
      sendJson(res, 200, { ok: true, current: cur.stdout, latest: lat.stdout, behind: commits.length > 0, commits });
      return;
    } catch (e) { sendJson(res, 500, { ok: false, message: String((e && e.message) || e) }); return; }
  }
  if (url.pathname === '/api/update/apply' && req.method === 'POST') {
    if (updateBusy) { sendJson(res, 429, { ok: false, busy: true, message: '正在更新中，请稍候' }); return; }
    updateBusy = true;
    try {
      const cur0 = await runGit(['rev-parse', '--short', 'HEAD']);
      // 更新前把仓库里已跟踪文件的本地改动自动收进 git stash 备份（不会碰未跟踪的 .llm_key）
      let stashed = false;
      const dirty0 = await runGit(['status', '--porcelain', '--untracked-files=no']);
      if (dirty0.ok && dirty0.stdout) {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const sp = await runGit(['-c', 'user.name=sim-phone', '-c', 'user.email=sim-phone@local', 'stash', 'push', '-m', '更新前自动备份 ' + stamp], 20000);
        if (!sp.ok) { sendJson(res, 409, { ok: false, message: '自动备份本地改动失败：' + (sp.stderr || sp.error).slice(0, 200) }); return; }
        stashed = true;
      }
      const f = await runGit(['fetch', 'origin', 'main'], 45000);
      if (!f.ok) {
        if (stashed) await runGit(['stash', 'pop'], 10000);
        sendJson(res, 502, { ok: false, message: 'git fetch 失败：' + (f.stderr || f.error).slice(0, 200) });
        return;
      }
      let m = await runGit(['merge', '--ff-only', 'origin/main'], 30000);
      let recovered = false;
      let backupBranch = '';
      if (!m.ok) {
        // 本地提交与线上分叉时：先把当前 HEAD 备份到一个分支，再硬切到 origin/main，避免自动更新卡死
        const bstamp = new Date().toISOString().replace(/[:.]/g, '-');
        backupBranch = 'backup/auto-update-' + bstamp;
        const b = await runGit(['branch', backupBranch], 10000);
        if (b.ok) {
          const rs = await runGit(['reset', '--hard', 'origin/main'], 30000);
          if (rs.ok) { m = { ok: true, stdout: '', stderr: '' }; recovered = true; }
        }
      }
      const cur1 = await runGit(['rev-parse', '--short', 'HEAD']);
      if (!m.ok) {
        // 更新没成功时把刚才自动备份的改动放回工作区，恢复原样
        if (stashed) await runGit(['stash', 'pop'], 10000);
        sendJson(res, 409, { ok: false, message: '更新失败（本地提交与线上分叉）：' + (m.stderr || m.error).slice(0, 220), current: cur1.stdout });
        return;
      }
      try { await new Promise(r2 => { execFile('sh', ['sync.sh'], { cwd: __dirname, timeout: 20000 }, () => r2()); }); } catch (e2) {}
      sendJson(res, 200, { ok: true, updated: cur0.stdout !== cur1.stdout, previous: cur0.stdout, current: cur1.stdout, stashed, recovered, backupBranch });
      return;
    } catch (e) { sendJson(res, 500, { ok: false, message: String((e && e.message) || e) }); return; }
    finally { updateBusy = false; }
  }

  if (url.pathname === '/api/api-profiles') {
    const profFile = path.join(__dirname, '.llm_profiles.json');
    try {
      if (req.method === 'GET') {
        let list = [];
        try { if (fs.existsSync(profFile)) list = JSON.parse(fs.readFileSync(profFile, 'utf8')); } catch (e) {}
        sendJson(res, 200, { ok: true, profiles: Array.isArray(list) ? list : [] });
        return;
      }
      if (req.method === 'POST') {
        const body = JSON.parse(await readBody(req) || '{}');
        const list = Array.isArray(body.profiles) ? body.profiles.slice(0, 20) : [];
        const clean = list.map(x => ({
          id: String((x && x.id) || '').slice(0, 40) || ('p' + Date.now().toString(36)),
          name: String((x && x.name) || '配置').slice(0, 30),
          mode: (x && x.mode) === 'welfare' ? 'welfare' : 'official',
          baseUrl: String((x && x.baseUrl) || '').slice(0, 300),
          model: String((x && x.model) || '').slice(0, 120),
          apiKey: String((x && x.apiKey) || '').slice(0, 300),
          savedAt: Number((x && x.savedAt) || Date.now())
        }));
        fs.writeFileSync(profFile, JSON.stringify(clean, null, 2));
        try { fs.chmodSync(profFile, 0o600); } catch (e) {}
        sendJson(res, 200, { ok: true, count: clean.length });
        return;
      }
      if (req.method === 'DELETE') {
        try { if (fs.existsSync(profFile)) fs.unlinkSync(profFile); } catch (e) {}
        sendJson(res, 200, { ok: true });
        return;
      }
    } catch (e) { sendJson(res, 500, { ok: false, message: String((e && e.message) || e) }); return; }
  }

  if (url.pathname === '/api/chat' && req.method === 'POST') {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch (err) {
      sendJson(res, 400, { error: 'BAD_JSON', message: '请求格式不正确' });
      return;
    }
    const key = getKey(req);
    if (!key && !body.keyOptional) {
      sendJson(res, 400, {
        error: 'NO_KEY',
        message: '还没有配置 API Key：请在手机「设置」里填写，或启动服务前设置环境变量 LLM_API_KEY'
      });
      return;
    }
    const base = normalizeBase(body.baseUrl);
    if (!base) {
      sendJson(res, 400, { error: 'BAD_BASE_URL', message: 'Base URL 只支持 https:// 或本机 http://localhost' });
      return;
    }
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      sendJson(res, 400, { error: 'BAD_MESSAGES', message: '缺少 messages' });
      return;
    }
    const requestedMax = Number(body.maxTokens);
    /* 公益站/大模型（如 gemini 思考型）首字可能 60~120s，允许前端指定更长超时 */
    const TMO = Math.max(8000, Math.min(300000, Number(body.timeoutMs) || 150000));
    const payload = {
      model: String(body.model || process.env.LLM_MODEL || 'deepseek-chat'),
      messages: body.messages.slice(-40),
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.85,
      max_tokens: Number.isFinite(requestedMax) ? Math.max(64, Math.min(1600, Math.floor(requestedMax))) : 500,
      stream: false
    };
    /* DeepSeek 官方 API 自带服务端联网搜索工具：tools: [{type:'deepseek_web_search'}]，要求用 deepseek-flash 模型 */
    const _nativeSearch = !!(body.webSearch && /deepseek\.com/i.test(base));
    if (_nativeSearch) {
      payload.model = 'deepseek-flash';
      payload.tools = [{ type: 'deepseek_web_search' }];
    }
    let upstream;
    try {
      upstream = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, key ? { 'Authorization': `Bearer ${key}` } : {}),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TMO)
      });
    } catch (err) {
      const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
      sendJson(res, 504, {
        error: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FETCH_FAILED',
        message: timedOut ? '模型接口响应超时' : `连不上模型接口：${err?.message || err}`
      });
      return;
    }
    let rawText = '';
    try { rawText = await upstream.text(); }
    catch (eRead) {
      sendJson(res, 504, { error: 'UPSTREAM_TIMEOUT', message: '模型接口响应超时（这个站比较慢，稍后再试或换个更快的模型）' });
      return;
    }
    if (!upstream.ok && _nativeSearch) {
      /* 联网搜索工具或 deepseek-flash 不可用时，自动降级为普通请求重试一次 */
      try {
        const p2 = Object.assign({}, payload);
        delete p2.tools;
        p2.model = String(body.model || process.env.LLM_MODEL || 'deepseek-chat');
        const up2 = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json' }, key ? { 'Authorization': `Bearer ${key}` } : {}),
          body: JSON.stringify(p2),
          signal: AbortSignal.timeout(TMO)
        });
        const t2 = await up2.text();
        if (up2.ok) { upstream = up2; rawText = t2; payload.model = p2.model; }
      } catch (e2) {}
    }
    /* 公益站/中转站常见：入口需要 /v1 前缀，用户只填了域名 → 404/400 时自动补 /v1 重试一次 */
    if (!upstream.ok && (upstream.status === 404 || upstream.status === 400) && !/\/v1$/i.test(base)) {
      try {
        const upV1 = await fetch(`${base}/v1/chat/completions`, {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json' }, key ? { 'Authorization': `Bearer ${key}` } : {}),
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(TMO)
        });
        const tV1 = await upV1.text();
        if (upV1.ok) { upstream = upV1; rawText = tV1; }
      } catch (eV1) {}
    }
    if (!upstream.ok) {
      let detail = rawText.slice(0, 400);
      try {
        const j = JSON.parse(rawText);
        detail = j?.error?.message || j?.message || detail;
      } catch (e) {}
      const _hint = upstream.status === 402 ? '（账户余额不足：请到 DeepSeek 控制台充值，或在设置里换成其它通道/Key）'
        : upstream.status === 429 ? '（请求过于频繁或额度用尽，稍等一会儿再试）'
        : upstream.status === 401 || upstream.status === 403 ? '（Key 无效或无权限，检查设置里的 Key 与通道）'
        : upstream.status === 404 ? '（模型名或接口地址不对：公益站通常要在 BaseURL 后加 /v1，并确认模型名，如 deepseek-chat / deepseek-v3 / gpt-4o-mini）'
        : upstream.status === 400 ? '（请求被拒：多半是模型名不存在或参数不被支持，检查设置里的模型名）'
        : upstream.status >= 500 ? '（上游服务暂时不可用，稍后重试）' : '';
      sendJson(res, 502, {
        error: upstream.status === 402 ? 'UPSTREAM_NO_BALANCE' : 'UPSTREAM_ERROR',
        status: upstream.status,
        message: `模型接口返回 ${upstream.status}：${detail}${_hint}`
      });
      return;
    }
    let parsed = parseUpstreamJson(rawText);
    if (!parsed.ok) {
      /* 自动兜底重试一次：去掉联网工具、换回默认模型、关闭流 */
      try {
        const p3 = Object.assign({}, payload);
        delete p3.tools; delete p3.stream_options;
        p3.stream = false;
        p3.model = String(process.env.LLM_MODEL || 'deepseek-chat');
        const up3 = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json' }, key ? { 'Authorization': `Bearer ${key}` } : {}),
          body: JSON.stringify(p3),
          signal: AbortSignal.timeout(TMO)
        });
        const t3 = await up3.text();
        const r3 = parseUpstreamJson(t3);
        if (up3.ok && r3.ok) { parsed = r3; rawText = t3; payload.model = p3.model; }
        else if (!parsed.snippet) parsed.snippet = String(t3 || '').slice(0, 200);
      } catch (e3) {}
    }
    if (!parsed.ok) {
      sendJson(res, 502, {
        error: 'UPSTREAM_BAD_JSON',
        message: '模型接口返回了无法解析的内容（' + (parsed.why || 'unknown') + '）',
        snippet: String(parsed.snippet || rawText || '').slice(0, 240)
      });
      return;
    }
    const data = parsed.data;
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      sendJson(res, 502, { error: 'EMPTY_CONTENT', message: '模型没有返回可用内容' });
      return;
    }
    const _msg = data?.choices?.[0]?.message || {};
    const citations = (Array.isArray(_msg.annotations) ? _msg.annotations : [])
      .filter(a => a && a.url_citation)
      .map(a => ({ url: a.url_citation.url || '', title: a.url_citation.title || '' }))
      .slice(0, 8);
    let searched = false;
    try {
      const calls = Array.isArray(_msg.server_tool_calls) ? _msg.server_tool_calls : [];
      searched = calls.some(st => Array.isArray(st.calls) && st.calls.some(c => /search/.test(String(c.kind || '') + ' ' + String((c.action && c.action.type) || ''))));
    } catch (e) {}
    sendJson(res, 200, {
      content: content.trim(),
      model: data?.model || payload.model,
      usage: data?.usage || null,
      citations,
      searched,
      nativeSearch: _nativeSearch
    });
    return;
  }

  if (url.pathname === '/api/backups' && req.method === 'GET') {
    try {
      const dir = process.env.BACKUP_DIR || '/sdcard/Download/DSH-Go/sim-phone-backups';
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.startsWith('sim-phone-') && f.endsWith('.json')).sort().reverse() : [];
      const list = files.slice(0, 10).map(f => { const st = fs.statSync(path.join(dir, f)); return { file: f, size: st.size, mtime: st.mtimeMs }; });
      sendJson(res, 200, { ok: true, files: list });
    } catch (e) { sendJson(res, 500, { ok: false, message: String(e) }); }
    return;
  }
  if (url.pathname.startsWith('/api/backups/') && req.method === 'GET') {
    try {
      const dir = process.env.BACKUP_DIR || '/sdcard/Download/DSH-Go/sim-phone-backups';
      const name = decodeURIComponent(url.pathname.slice('/api/backups/'.length));
      if (!/^sim-phone-[\w.\-]+\.json$/.test(name)) { sendJson(res, 400, { ok: false, message: 'bad name' }); return; }
      const pth = path.join(dir, name);
      if (!fs.existsSync(pth)) { sendJson(res, 404, { ok: false, message: 'not found' }); return; }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(pth));
    } catch (e) { sendJson(res, 500, { ok: false, message: String(e) }); }
    return;
  }
  if (url.pathname === '/api/backup' && req.method === 'POST') {
    try {
      const body = await readBody(req, 6_000_000);
      JSON.parse(body); // 只接受合法 JSON 存档
      const dir = process.env.BACKUP_DIR || '/sdcard/Download/DSH-Go/sim-phone-backups';
      fs.mkdirSync(dir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const name = `sim-phone-${stamp}.json`;
      fs.writeFileSync(path.join(dir, name), body);
      const files = fs.readdirSync(dir).filter(f => f.startsWith('sim-phone-') && f.endsWith('.json')).sort();
      while (files.length > 5) { const f = files.shift(); try { fs.unlinkSync(path.join(dir, f)); } catch (e) {} }
      sendJson(res, 200, { ok: true, file: name, kept: files.length });
    } catch (e) {
      sendJson(res, 500, { ok: false, message: String((e && e.message) || e) });
    }
    return;
  }

  // 静态文件（带 ETag/304 + gzip 压缩缓存）
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    pathname = '/';
  }
  let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (rel.endsWith('/')) rel += 'index.html';
  const filePath = path.normalize(path.join(__dirname, rel));
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { 'ETag': etag, 'Cache-Control': 'no-cache' });
      res.end();
      return;
    }
    const compressible = /^(text\/|application\/json|image\/svg)/.test(mime);
    const acceptsGzip = /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
    const headers = {
      'Content-Type': mime,
      'ETag': etag,
      'Cache-Control': 'no-cache'
    };
    if (ext === '.html') {
      const buf = Buffer.from(stampHtmlVersions(fs.readFileSync(filePath, 'utf8'), path.dirname(filePath)), 'utf8');
      headers['Cache-Control'] = 'no-store';
      if (compressible && acceptsGzip) {
        headers['Content-Encoding'] = 'gzip';
        headers['Content-Length'] = zlib.gzipSync(buf, { level: 6 }).length;
        res.writeHead(200, headers);
        if (req.method === 'HEAD') { res.end(); return; }
        res.end(zlib.gzipSync(buf, { level: 6 }));
      } else {
        headers['Content-Length'] = buf.length;
        res.writeHead(200, headers);
        if (req.method === 'HEAD') { res.end(); return; }
        res.end(buf);
      }
      return;
    }
    if (!compressible || !acceptsGzip) {
      headers['Content-Length'] = st.size;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    // gzip 结果按 (路径, mtime, size) 缓存在内存里，避免每次请求重新压缩
    const key = `${filePath}:${st.mtimeMs}:${st.size}`;
    let hit = gzCache.get(key);
    if (!hit || hit.buf.length > 8 * 1024 * 1024) {
      hit = { buf: zlib.gzipSync(fs.readFileSync(filePath), { level: 6 }) };
      if (gzCache.size > 24) gzCache.clear();
      gzCache.set(key, hit);
    }
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    headers['Content-Length'] = hit.buf.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : hit.buf);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[sim-phone] http://localhost:${PORT}`);
  console.log(`[sim-phone] LLM key: ${(process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY) ? 'env configured' : 'not set (fill in app settings or set LLM_API_KEY)'}`);
});
