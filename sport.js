/* ============================================================
   跃动训练 · 手势运动小游戏（保龄球 / 羽毛球 / 击剑 / 足球射门）
   依赖 window.__simPhone（app.js 末尾导出）
   ============================================================ */
(() => {
  'use strict';
  const host = window.__simPhone || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const pad2 = (n) => String(n).padStart(2, '0');
  const st = () => (host.getState ? host.getState() : null);
  const save = () => { try { if (host.saveState) host.saveState(); } catch (e) {} };
  const toast = (t, ms) => { try { if (host.toast) host.toast(t, ms || 2000); } catch (e) {} };
  const todayKey = () => { const s = st(); const ts = (s && s.clock) || Date.now(); const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const ydayKey = () => { const s = st(); const ts = (s && s.clock) || Date.now(); const d = new Date(ts - 86400000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const nowHM = () => { const s = st(); const d = new Date((s && s.clock) || Date.now()); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

  const W = 360, H = 520;
  const SPORTS = {
    bowling: { id: 'bowling', name: '保龄球', icon: '🎳', tag: '上滑投球 · 3 局', desc: '按住往上滑，左右偏一点瞄准，滑得越快球越有力。', color: '#f59e0b', grad: 'linear-gradient(135deg,#fbbf24,#d97706)', unit: '分', kcal: 38 },
    badminton: { id: 'badminton', name: '羽毛球', icon: '🏸', tag: '看准时机挥拍', desc: '看准来球：上滑高远球、下滑扣杀、左右平抽，先拿 5 分。', color: '#10b981', grad: 'linear-gradient(135deg,#34d399,#059669)', unit: '分', kcal: 52 },
    chambara: { id: 'chambara', name: '击剑', icon: '🤺', tag: '格挡 · 反击', desc: '看准对手的架势方向滑动格挡，挡下后马上滑动反击。', color: '#8b5cf6', grad: 'linear-gradient(135deg,#a78bfa,#7c3aed)', unit: '分', kcal: 48 },
    soccer: { id: 'soccer', name: '足球射门', icon: '⚽', tag: '划弧线射门', desc: '按住往球门方向滑，松手射门。观察门将站位，打空档。', color: '#06b6d4', grad: 'linear-gradient(135deg,#22d3ee,#0891b2)', unit: '球', kcal: 45 }
  };
  const SPORT_ORDER = ['bowling', 'badminton', 'chambara', 'soccer'];

  /* ================= 存档 ================= */
  function ensureSport(s) {
    if (!s) return null;
    if (!s.sport || typeof s.sport !== 'object') s.sport = {};
    const sp = s.sport;
    if (!sp.best || typeof sp.best !== 'object') sp.best = {};
    if (!sp.plays || typeof sp.plays !== 'object') sp.plays = {};
    if (!Number.isFinite(sp.sessions)) sp.sessions = 0;
    if (!Number.isFinite(sp.calories)) sp.calories = 0;
    if (typeof sp.lastDay !== 'string') sp.lastDay = '';
    if (!Number.isFinite(sp.streak)) sp.streak = 0;
    if (!Number.isFinite(sp.bestStreak)) sp.bestStreak = 0;
    if (!sp.daily || typeof sp.daily !== 'object') sp.daily = { day: '', games: 0, target: 2, done: false };
    if (typeof sp.daily.target !== 'number') sp.daily.target = 2;
    if (sp.daily.day !== todayKey()) sp.daily = { day: todayKey(), games: 0, target: sp.daily.target || 2, done: false };
    if (!Number.isFinite(sp.daily.games)) sp.daily.games = 0;
    if (typeof sp.daily.done !== 'boolean') sp.daily.done = false;
    if (!Array.isArray(sp.history)) sp.history = [];
    if (sp.history.length > 40) sp.history = sp.history.slice(0, 40);
    return sp;
  }
  function recordSession(id, res) {
    const s = st(); const sp = ensureSport(s); if (!sp) return {};
    const spd = SPORTS[id];
    const today = todayKey();
    if (sp.daily.day !== today) sp.daily = { day: today, games: 0, target: sp.daily.target || 2, done: false };
    sp.sessions += 1;
    sp.plays[id] = (sp.plays[id] || 0) + 1;
    sp.calories = Math.round((sp.calories + res.kcal) * 10) / 10;
    if (sp.best[id] == null || res.recordValue > sp.best[id]) sp.best[id] = res.recordValue;
    sp.daily.games += 1;
    let firstDone = false;
    if (!sp.daily.done && sp.daily.games >= sp.daily.target) { sp.daily.done = true; firstDone = true; }
    if (sp.lastDay !== today) {
      sp.streak = (sp.lastDay === ydayKey()) ? (sp.streak + 1) : 1;
      sp.bestStreak = Math.max(sp.bestStreak || 0, sp.streak);
      sp.lastDay = today;
    }
    sp.history.unshift({ sport: id, score: res.scoreText, value: res.recordValue, title: res.title, day: today, time: nowHM() });
    sp.history = sp.history.slice(0, 40);
    try {
      if (s && s.stats) {
        s.stats.mood = clamp((Number(s.stats.mood) || 60) + (firstDone ? 4 : 2), 0, 100);
        s.stats.energy = clamp((Number(s.stats.energy) || 60) - 3, 0, 100);
      }
      if (host.updateStatsUI) host.updateStatsUI();
    } catch (e) {}
    save();
    if (firstDone) setTimeout(() => toast('今日训练达标啦，活动了一下精神多了 🎉', 2600), 350);
    return { daily: sp.daily, best: sp.best[id], firstDone, streak: sp.streak };
  }

  /* ================= UI 状态与渲染 ================= */
  let ui = { tab: 'home', view: 'list', sportId: null, result: null };
  let game = null, rafId = 0, lastTs = 0, bound = false;
  const app = () => document.getElementById('app-sport');

  function stopLoop() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; lastTs = 0; }
  function stopGame() {
    stopLoop();
    if (game && typeof game.destroy === 'function') { try { game.destroy(); } catch (e) {} }
    game = null;
  }
  function loop(ts) {
    if (!game) return;
    const el = app();
    if (!el || !el.classList.contains('open')) { rafId = 0; return; }
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    try { game.update(dt, ts); game.draw(); } catch (err) { console.warn('[sport] loop', err); }
    if (game) rafId = requestAnimationFrame(loop);
  }
  function startLoop() { stopLoop(); lastTs = 0; rafId = requestAnimationFrame(loop); }
  function render() {
    const el = app(); if (!el) return;
    const s = st(); if (!s) return;
    ensureSport(s);
    const sp = s.sport;
    let body = '';
    if (ui.view === 'game') body = gameHtml();
    else if (ui.view === 'result') body = resultHtml();
    else if (ui.tab === 'records') body = recordsHtml(sp);
    else body = homeHtml(sp);
    const sub = ui.view === 'game' && game ? '正在运动 · 跟着提示滑动' : ui.view === 'result' ? '训练完成' : ui.tab === 'records' ? '训练记录' : '每天动一动，攒一点活力';
    el.innerHTML = `<div class="sp-shell">
      <div class="sp-top">
        <button class="sp-back" data-sp-action="close" aria-label="返回桌面">←</button>
        <div class="sp-head"><div class="sp-head-title">🏅 跃动训练</div><div class="sp-head-sub">${esc(sub)}</div></div>
        <div class="sp-top-streak">🔥 ${sp.streak || 0} 天</div>
      </div>
      <div class="sp-content">${body}</div>
      ${ui.view === 'list' ? `<nav class="sp-tabs">
        <button class="sp-tab ${ui.tab === 'home' ? 'active' : ''}" data-sp-tab="home"><i>🏃</i><span>运动</span></button>
        <button class="sp-tab ${ui.tab === 'records' ? 'active' : ''}" data-sp-tab="records"><i>📒</i><span>记录</span></button>
      </nav>` : ''}
    </div>`;
  }
  function openSport() {
    const s = st(); if (!s) return;
    ensureSport(s);
    stopGame(); ui.view = 'list'; ui.result = null; ui.tab = 'home';
    render();
  }

  function miniIcon(id) {
    if (id === 'bowling') return `<svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="24" cy="60" r="17" fill="#1d4ed8"/><circle cx="18" cy="55" r="2.6" fill="#0f172a"/><circle cx="27" cy="53" r="2.6" fill="#0f172a"/><circle cx="23" cy="61" r="2.6" fill="#0f172a"/><g fill="#fffdf5" stroke="#e2d7bd" stroke-width="2"><path d="M58 50c0-7 4-13 9-13s9 6 9 13l-3 25c0 4-2 7-6 7s-6-3-6-7z"/><path d="M77 46c0-6 3-11 8-11s8 5 8 11l-2 22c0 3-2 6-5 6s-5-3-5-6z"/></g><g fill="#ef4444"><rect x="61" y="52" width="12" height="4" rx="2"/><rect x="78" y="48" width="9" height="3.5" rx="1.7"/></g></svg>`;
    if (id === 'badminton') return `<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="12" y="12" width="38" height="46" rx="19" fill="#fef3c7" stroke="#ef4444" stroke-width="4"/><g stroke="#fca5a5" stroke-width="1.6"><path d="M20 20v28M26 15v38M32 14v40M38 15v38M44 20v28M14 24h34M14 32h34M14 40h34"/></g><path d="M38 50L62 78" stroke="#d97706" stroke-width="6" stroke-linecap="round"/><g transform="rotate(25 70 24)"><path d="M62 34l8-22 8 22z" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><circle cx="70" cy="34" r="5" fill="#fef3c7" stroke="#d97706" stroke-width="2"/></g></svg>`;
    if (id === 'chambara') return `<svg viewBox="0 0 90 90" aria-hidden="true"><g stroke-linecap="round"><path d="M16 68L62 20" stroke="#e2e8f0" stroke-width="6"/><path d="M12 62L22 56" stroke="#facc15" stroke-width="5"/><path d="M74 68L30 24" stroke="#fca5a5" stroke-width="6"/><path d="M78 62L68 56" stroke="#f87171" stroke-width="5"/></g><circle cx="45" cy="44" r="7" fill="#fde68a" opacity=".95"/><g stroke="#fde68a" stroke-width="2.5" stroke-linecap="round"><path d="M45 28v-7M58 34l5-4M32 34l-5-4M62 48l7 2M28 48l-7 2"/></g></svg>`;
    return `<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="40" y="10" width="42" height="34" rx="3" fill="none" stroke="#e2e8f0" stroke-width="4"/><g stroke="#cbd5e1" stroke-width="1.3" opacity=".8"><path d="M48 11v32M56 11v32M64 11v32M72 11v32M41 18h40M41 26h40M41 34h40"/></g><circle cx="24" cy="60" r="17" fill="#fff" stroke="#0f172a" stroke-width="2.5"/><path d="M24 47l6 5-2 7h-8l-2-7z" fill="#0f172a"/><g fill="#0f172a"><path d="M10 55l9 2-6 6z"/><path d="M38 55l-9 2 6 6z"/><path d="M20 72l4-7h0l1 8z"/><path d="M28 72l-3-7 1 8z"/></g></svg>`;
  }

  function homeHtml(sp) {
    const daily = sp.daily;
    const pct = Math.min(100, Math.round(daily.games / Math.max(1, daily.target) * 100));
    const cards = SPORT_ORDER.map((id) => {
      const d = SPORTS[id]; const best = sp.best[id];
      return `<button class="sp-card" data-sp-action="play" data-sport="${id}" style="--sp-c:${d.color}">
        <div class="sp-card-art" style="background:${d.grad}">${miniIcon(id)}</div>
        <div class="sp-card-name">${d.icon} ${esc(d.name)}</div>
        <div class="sp-card-tag">${esc(d.tag)}</div>
        <div class="sp-card-best">${best != null ? `最佳 ${best} ${d.unit}` : '还没玩过'}</div>
      </button>`;
    }).join('');
    const hist = (sp.history || []).slice(0, 3).map((h) => {
      const d = SPORTS[h.sport] || { icon: '🏅', name: '运动', color: '#94a3b8' };
      return `<div class="sp-hist-row"><span class="sp-hist-ico" style="background:${d.grad || d.color}">${d.icon}</span><div class="sp-hist-main"><div class="sp-hist-name">${esc(d.name)} · ${esc(h.title || '')}</div><div class="sp-hist-sub">${esc(h.day)} ${esc(h.time || '')}</div></div><b>${esc(h.score)}</b></div>`;
    }).join('') || '<div class="sp-empty">还没有训练记录，挑一项运动开始吧。</div>';
    return `<div class="sp-page">
      <div class="sp-hero">
        <div class="sp-hero-glow"></div>
        <div class="sp-hero-top">
          <div><div class="sp-hero-kicker">今日训练</div><div class="sp-hero-title">${daily.done ? '今天达标啦 🎉' : '动一动，出点汗'}</div></div>
          <div class="sp-hero-badge">${daily.done ? '已达标' : `${daily.games}/${daily.target} 局`}</div>
        </div>
        <div class="sp-progress"><i style="width:${pct}%"></i></div>
        <div class="sp-hero-meta">累计训练 ${sp.sessions} 局 · 消耗约 ${sp.calories || 0} 千卡</div>
        <button class="sp-hero-btn" data-sp-action="random">🎲 随机来一局</button>
      </div>
      <div class="sp-sec-title"><span>选一项运动</span><small>手机触屏手势操作</small></div>
      <div class="sp-grid">${cards}</div>
      <div class="sp-sec-title"><span>最近记录</span></div>
      <div class="sp-panel sp-hist">${hist}</div>
    </div>`;
  }

  function recordsHtml(sp) {
    const bestRows = SPORT_ORDER.map((id) => {
      const d = SPORTS[id]; const b = sp.best[id];
      return `<div class="sp-rec-row"><span class="sp-rec-ico" style="background:${d.grad}">${d.icon}</span><div class="sp-rec-main"><div class="sp-rec-name">${esc(d.name)}</div><div class="sp-rec-sub">玩过 ${sp.plays[id] || 0} 局</div></div><div class="sp-rec-val">${b != null ? `${b} <small>${d.unit}</small>` : '—'}</div></div>`;
    }).join('');
    const hist = (sp.history || []).map((h) => {
      const d = SPORTS[h.sport] || { icon: '🏅', name: '运动', grad: 'linear-gradient(135deg,#94a3b8,#64748b)' };
      return `<div class="sp-rec-row"><span class="sp-rec-ico" style="background:${d.grad}">${d.icon}</span><div class="sp-rec-main"><div class="sp-rec-name">${esc(d.name)} · ${esc(h.title || '')}</div><div class="sp-rec-sub">${esc(h.day)} ${esc(h.time || '')}</div></div><div class="sp-rec-val">${esc(h.score)}</div></div>`;
    }).join('') || '<div class="sp-empty">还没有记录，去练一局吧。</div>';
    const tip = pick([
      '玩之前先活动一下手腕和脖子，别一直低着头。',
      '保龄球球路是直的，想打中间就往正上方滑。',
      '羽毛球下滑扣杀又帅又难接，时机看准绿色圆环。',
      '击剑先看提示方向，挡下来再反击，别急。',
      '射门时注意门将往哪边偏，打另一侧更容易进。',
      '每天练两局就达标，不用一次练太久。'
    ]);
    return `<div class="sp-page">
      <div class="sp-stat-grid">
        <div class="sp-stat"><b>${sp.sessions}</b><span>总场次</span></div>
        <div class="sp-stat"><b>${Math.round(sp.calories || 0)}</b><span>千卡</span></div>
        <div class="sp-stat"><b>${sp.streak || 0}</b><span>连续天数</span></div>
        <div class="sp-stat"><b>${sp.bestStreak || 0}</b><span>最长连续</span></div>
      </div>
      <div class="sp-panel"><div class="sp-panel-title">🏆 各项目最佳</div>${bestRows}</div>
      <div class="sp-panel"><div class="sp-panel-title">📒 全部记录</div>${hist}</div>
      <div class="sp-tipcard"><b>💡 小提示</b><span>${esc(tip)}</span></div>
    </div>`;
  }

  function gameHtml() {
    const d = SPORTS[ui.sportId] || SPORTS.bowling;
    return `<div class="sp-game">
      <div class="sp-game-top">
        <button class="sp-game-back" data-sp-action="leave-game">← 返回</button>
        <div class="sp-game-name">${d.icon} ${esc(d.name)}</div>
        <div class="sp-game-live">● 进行中</div>
      </div>
      <div class="sp-stage-wrap">
        <canvas id="sp-canvas" width="${W * 2}" height="${H * 2}" aria-label="${esc(d.name)}"></canvas>
      </div>
      <div class="sp-game-tip" id="sp-game-tip">${esc(d.desc)}</div>
    </div>`;
  }

  function resultHtml() {
    const r = ui.result || {}; const d = SPORTS[r.sportId] || { icon: '🏅', name: '运动' };
    return `<div class="sp-result-wrap">
      <div class="sp-result-card">
        <div class="sp-result-medal">${r.won ? '🏅' : '💪'}</div>
        <div class="sp-result-sport">${d.icon} ${esc(d.name)}</div>
        <div class="sp-result-title">${esc(r.title || '训练完成')}</div>
        <div class="sp-result-score">${esc(r.scoreText || '')}</div>
        <div class="sp-result-line">${esc(r.line || '')}</div>
        <div class="sp-result-best">本项最佳：${r.best != null ? `${r.best} ${d.unit || ''}` : '—'}</div>
        <div class="sp-result-daily">今日训练 ${r.daily ? r.daily.games : 1}/${r.daily ? r.daily.target : 2} 局${r.daily && r.daily.done ? ' · 今日已达标 🎉' : ''}</div>
        <div class="sp-result-btns">
          <button class="sp-btn primary" data-sp-action="again">再来一局</button>
          <button class="sp-btn ghost" data-sp-action="to-home">返回列表</button>
        </div>
      </div>
    </div>`;
  }

  function finishGame(res) {
    if (!game) return;
    const sportId = ui.sportId;
    stopGame();
    const rec = recordSession(sportId, res) || {};
    ui.view = 'result';
    ui.result = { ...res, sportId, best: rec.best, daily: rec.daily };
    render();
  }
  function startSport(id) {
    if (!SPORTS[id]) return;
    stopGame();
    ui.sportId = id; ui.view = 'game'; ui.result = null;
    render();
    const cv = document.getElementById('sp-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const tipEl = document.getElementById('sp-game-tip');
    const tip = (text, tone) => { if (tipEl) { tipEl.textContent = text; tipEl.dataset.tone = tone || ''; } };
    const factory = { bowling: makeBowling, badminton: makeBadminton, chambara: makeChambara, soccer: makeSoccer }[id];
    if (!factory) return;
    game = factory({ cv, ctx, tip, finish: finishGame });
    bindCanvas(cv, game);
    game.init();
    startLoop();
  }
  function leaveGameToList() {
    stopGame(); ui.view = 'list'; ui.tab = 'home'; render();
  }

  /* ================= 画布公共工具 ================= */
  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
  }
  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function txt(ctx, s, x, y, size, color, align, weight) {
    ctx.font = `${weight || 700} ${size}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#fff'; ctx.fillText(String(s), x, y);
  }
  function hline(ctx, x1, y1, x2, y2, color, lw, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw || 1;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function qpt(p0, p1, p2, t) {
    const u = 1 - t;
    return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
  }
  function burst(list, x, y, n, colors, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2; const v = rand(0.35, 1) * (spd || 130);
      list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0, max: rand(0.45, 0.95), color: pick(colors), size: rand(2, 5), rot: rand(0, 6), vr: rand(-8, 8), shape: Math.random() < 0.35 ? 'rect' : 'dot' });
    }
  }
  function updateParticles(list, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]; p.life += dt;
      if (p.life >= p.max) { list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.rot += p.vr * dt;
    }
  }
  function drawParticles(ctx, list) {
    list.forEach((p) => {
      const a = 1 - p.life / p.max;
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      if (p.shape === 'rect') ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
      else { ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
  }
  function drawFloater(ctx, g) {
    if (!g.floatText || g.floatT <= 0) return;
    const k = 1 - g.floatT / (g.floatMax || 1.1);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.pow(k, 2.4));
    ctx.translate(g.floatX || 180, (g.floatY || 250) - k * 34);
    const sc = 0.85 + Math.min(0.25, k * 1.4);
    ctx.scale(sc, sc);
    ctx.font = `900 ${g.floatSize || 24}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,15,30,.72)'; ctx.strokeText(g.floatText, 0, 0);
    ctx.fillStyle = g.floatColor || '#fff'; ctx.fillText(g.floatText, 0, 0);
    ctx.restore();
  }
  function floatAt(g, text, x, y, color, size) {
    g.floatText = text; g.floatX = x; g.floatY = y; g.floatColor = color || '#fff'; g.floatSize = size || 24; g.floatT = 1.1; g.floatMax = 1.1;
  }
  function drawTopHud(ctx, title, mid, right) {
    ctx.save();
    rr(ctx, 10, 10, 340, 48, 16); ctx.fillStyle = 'rgba(8,15,30,.55)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.stroke();
    txt(ctx, title, 24, 34, 14, '#f8fafc', 'left', 800);
    if (mid) txt(ctx, mid, 186, 34, 13, '#fde68a', 'center', 800);
    if (right) txt(ctx, right, 336, 34, 13, '#e2e8f0', 'right', 800);
    ctx.restore();
  }
  function drawSwipeTrail(ctx, samples, color) {
    if (!samples || samples.length < 2) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i];
      ctx.globalAlpha = 0.25 + 0.65 * (i / samples.length);
      ctx.strokeStyle = color || '#fde68a'; ctx.lineWidth = 3 + 4 * (i / samples.length);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
  }
  function arrowHead(ctx, x, y, ang, size, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.65); ctx.lineTo(-size * 0.35, 0); ctx.lineTo(-size * 0.7, size * 0.65); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawDirArrow(ctx, dir, cx, cy, s, color) {
    const ang = dir === 'up' ? -Math.PI / 2 : dir === 'left' ? Math.PI : dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : -Math.PI / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = color || '#fde68a';
    ctx.beginPath();
    ctx.moveTo(s, 0); ctx.lineTo(-s * 0.15, -s * 0.78); ctx.lineTo(-s * 0.15, -s * 0.28);
    ctx.lineTo(-s * 0.9, -s * 0.28); ctx.lineTo(-s * 0.9, s * 0.28); ctx.lineTo(-s * 0.15, s * 0.28);
    ctx.lineTo(-s * 0.15, s * 0.78); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* ================= 手势监听 ================= */
  function bindCanvas(cv, gm) {
    let ptr = null;
    const ptOf = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    cv.addEventListener('pointerdown', (e) => {
      if (!gm || gm.ended) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      const p = ptOf(e);
      ptr = { id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, t0: performance.now(), samples: [[p.x, p.y]] };
      if (gm.onDown) gm.onDown(p, ptr);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!ptr || e.pointerId !== ptr.id || !gm || gm.ended) return;
      e.preventDefault();
      const p = ptOf(e);
      ptr.x = p.x; ptr.y = p.y;
      if (!ptr.samples.length || Math.hypot(p.x - ptr.samples[ptr.samples.length - 1][0], p.y - ptr.samples[ptr.samples.length - 1][1]) > 3) ptr.samples.push([p.x, p.y]);
      if (ptr.samples.length > 24) ptr.samples.shift();
      if (gm.onMove) gm.onMove(p, ptr);
    });
    const finishPtr = (e, cancelled) => {
      if (!ptr || e.pointerId !== ptr.id) return;
      const p = ptOf(e); const t = performance.now();
      const dx = p.x - ptr.sx, dy = p.y - ptr.sy, dist = Math.hypot(dx, dy), dt = Math.max(1, t - ptr.t0);
      let dir = 'tap';
      if (dist >= 18) dir = Math.abs(dx) > Math.abs(dy) * 1.15 ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'up' : 'down');
      const sw = { sx: ptr.sx, sy: ptr.sy, ex: p.x, ey: p.y, dx, dy, dist, dt, speed: dist / dt, dir, samples: ptr.samples.slice() };
      const cur = ptr; ptr = null;
      if (gm && !gm.ended && !cancelled && gm.onUp) gm.onUp(sw, cur);
    };
    cv.addEventListener('pointerup', (e) => { e.preventDefault(); finishPtr(e, false); });
    cv.addEventListener('pointercancel', (e) => finishPtr(e, true));
  }

  /* ================= 保龄球 ================= */
  function makeBowling({ ctx, tip, finish }) {
    const G = {
      ended: false, phase: 'aim', frame: 0, ballNo: 1, frameOver: false, frameKnocked: 0, pinsTotal: 0, score: 0, marks: [],
      pins: [], ball: null, aim: { active: false, sx: 0, sy: 0, targetX: 180, power: 0, len: 0 },
      msg: null, msgT: 0, floatText: '', floatT: 0, particles: [], timer: 0, shake: 0, lastKnocked: [], flashT: 0,
      init() { this.resetPins(true); tip('按住并往上滑：左右偏移瞄准，滑得越快越有力'); },
      rows() {
        const out = []; const counts = [1, 2, 3, 4]; const ys = [212, 188, 164, 140]; const gaps = [0, 28, 25, 22];
        for (let r = 0; r < 4; r++) {
          for (let i = 0; i < counts[r]; i++) {
            const x = 180 + (i - (counts[r] - 1) / 2) * gaps[r];
            out.push({ x, y: ys[r], row: r, down: false, tilt: 0, alpha: 1 });
          }
        }
        return out;
      },
      resetPins(first) { this.pins = this.rows(); this.frameKnocked = 0; this.ballNo = 1; this.frameOver = false; this.newAim(); },
      newAim() { this.phase = 'aim'; this.ball = null; this.aim.active = false; this.aim.power = 0; this.aim.targetX = 180; tip('按住并往上滑：左右偏移瞄准，滑得越快越有力'); },
      onDown(p) { if (this.phase !== 'aim') return; this.aim.active = true; this.aim.sx = p.x; this.aim.sy = p.y; this.aim.targetX = 180; this.aim.power = 0; this.aim.len = 0; },
      onMove(p, ptr) {
        if (this.phase !== 'aim' || !this.aim.active) return;
        const dx = p.x - this.aim.sx, dy = p.y - this.aim.sy;
        this.aim.targetX = clamp(180 + dx * 1.05, 96, 264);
        this.aim.power = clamp(-dy / 150, 0, 1);
        this.aim.len = Math.hypot(dx, dy);
        this.aim.samples = ptr.samples;
      },
      onUp(sw) {
        if (this.phase !== 'aim' || !this.aim.active) return;
        this.aim.active = false;
        if (sw.dy > -45 || sw.dist < 45) { tip('再往上滑长一点，球才投得出去'); this.aim.targetX = 180; this.aim.power = 0; return; }
        const power = clamp(sw.dist / 190, 0.55, 1.15);
        const spin = clamp(sw.dx / 160, -1, 1);
        this.phase = 'roll'; this.timer = 0;
        this.ball = { p: 0, dur: clamp(1.18 - power * 0.32, 0.68, 1.05), targetX: this.aim.targetX + (Math.random() - 0.5) * 5, power, spin, trail: [] };
        this.aim.samples = null;
        tip('球出手了！');
      },
      ballPos(p) {
        const b = this.ball;
        const y0 = 468, y1 = 128;
        const y = y0 - p * (y0 - y1);
        const k = p;
        const x = 180 + (b.targetX - 180) * k + Math.sin(k * Math.PI) * b.spin * 6;
        const r = 17 - p * 5.5;
        return { x, y, r };
      },
      resolveRoll() {
        const b = this.ball;
        const tX = b.targetX;
        const knockedIdx = [];
        // 球路扫过每一排，计算球心 x
        this.pins.forEach((pin, idx) => {
          if (pin.down) return;
          const pAt = clamp((468 - pin.y) / (468 - 128), 0, 1);
          const bx = 180 + (tX - 180) * pAt + Math.sin(pAt * Math.PI) * b.spin * 6;
          const rad = 14 + b.power * 3.5;
          if (Math.abs(pin.x - bx) < rad) knockedIdx.push(idx);
        });
        // 连锁：被击倒的球瓶碰到相邻球瓶
        for (let pass = 0; pass < 4; pass++) {
          const newly = [];
          this.pins.forEach((pin, idx) => {
            if (pin.down || knockedIdx.includes(idx)) return;
            for (const kIdx of knockedIdx) {
              const kp = this.pins[kIdx];
              const d = Math.hypot(pin.x - kp.x, pin.y - kp.y);
              if (d < 31) {
                const chance = clamp(1.05 - (d - 12) / 22, 0.25, 0.96) * (0.75 + b.power * 0.35);
                if (Math.random() < chance) { newly.push(idx); break; }
              }
            }
          });
          if (!newly.length) break;
          newly.forEach((i) => knockedIdx.push(i));
        }
        const count = knockedIdx.length;
        knockedIdx.forEach((idx) => { const pin = this.pins[idx]; pin.down = true; pin.tilt = rand(-1, 1); pin.alpha = 1; });
        if (count) {
          this.lastKnocked = knockedIdx;
          const fx = this.pins[knockedIdx[0]];
          burst(this.particles, fx.x, fx.y, Math.min(22, 6 + count * 2), ['#fde68a', '#fbbf24', '#fff', '#f87171'], 150);
          this.shake = Math.min(8, 2 + count * 0.5);
          this.pinsTotal += count; this.frameKnocked += count; this.score += count;
        }
        const standing = this.pins.filter((p) => !p.down).length;
        const frameDone = (standing === 0) || this.ballNo === 2;
        if (standing === 0) {
          if (this.ballNo === 1) {
            const bonus = 5; this.score += bonus; this.marks.push('X');
            this.msg = `全中！+${10 + bonus}`; this.msgT = 1.2;
            floatAt(this, 'STRIKE!', 180, 210, '#fde68a', 28);
            burst(this.particles, 180, 170, 34, ['#fbbf24', '#fb7185', '#38bdf8', '#fff'], 190);
          } else {
            const bonus = 3; this.score += bonus; this.marks.push('/');
            this.msg = `补中！+${count + bonus}`; this.msgT = 1.1;
            floatAt(this, 'SPARE!', 180, 210, '#86efac', 26);
          }
          this.frameOver = true;
          this.phase = 'celebrate'; this.timer = 1.25; this.ball = null;
          tip(standing === 0 && this.ballNo === 1 ? '全中！漂亮的球路' : '补中！剩下的也都倒了');
          return;
        }
        if (this.ballNo === 1) {
          this.ballNo = 2; this.frameOver = false; this.phase = 'celebrate'; this.timer = 1.05; this.ball = null;
          this.msg = `击倒 ${count} 瓶`; this.msgT = 0.9;
          tip(`击倒 ${count} 瓶，还剩 ${standing} 瓶，再投一球`);
          return;
        }
        this.marks.push(String(count));
        this.frameOver = true;
        this.phase = 'celebrate'; this.timer = 1.0; this.ball = null;
        this.msg = `本局 ${this.frameKnocked} 瓶`; this.msgT = 0.9;
        tip(`第 ${this.frame + 1} 局结束，得到 ${this.frameKnocked} 瓶`);
      },
      nextFrame() {
        this.frame += 1;
        if (this.frame >= 3) {
          this.ended = true;
          const score = this.score;
          const title = score >= 32 ? '全中王者' : score >= 23 ? '球道好手' : score >= 14 ? '稳稳出手' : '手感在回来的路上';
          finish({ scoreText: `${score} 分`, recordValue: score, won: score >= 22, kcal: SPORTS.bowling.kcal, title, line: `3 局共击倒 ${this.pinsTotal} 瓶，总分 ${score}` });
          return;
        }
        this.resetPins(false);
      },
      update(dt) {
        if (this.floatT > 0) this.floatT -= dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
        updateParticles(this.particles, dt);
        this.pins.forEach((p) => { if (!p.down && p.alpha < 1) p.alpha = Math.min(1, p.alpha + dt * 2); });
        if (this.phase === 'roll' && this.ball) {
          this.ball.p += dt / this.ball.dur;
          if (this.ball.p >= 1) { this.ball.p = 1; this.resolveRoll(); }
        } else if (this.phase === 'celebrate') {
          this.timer -= dt;
          if (this.timer <= 0) {
            if (this.frameOver) { this.nextFrame(); }
            else { this.newAim(); }
          }
        }
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.25) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        // 背景球馆
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#101a2e'); bg.addColorStop(0.45, '#17233b'); bg.addColorStop(1, '#0c1526');
        ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
        // 顶灯
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#93c5fd';
        ctx.beginPath(); ctx.moveTo(150, 0); ctx.lineTo(210, 0); ctx.lineTo(300, 300); ctx.lineTo(60, 300); ctx.closePath(); ctx.fill(); ctx.restore();
        // 球道
        ctx.save();
        const lane = ctx.createLinearGradient(0, 78, 0, 520);
        lane.addColorStop(0, '#d7b077'); lane.addColorStop(0.45, '#e3bd85'); lane.addColorStop(1, '#c8935a');
        ctx.beginPath(); ctx.moveTo(112, 78); ctx.lineTo(248, 78); ctx.lineTo(344, 520); ctx.lineTo(16, 520); ctx.closePath();
        ctx.fillStyle = lane; ctx.fill();
        // 球道木纹
        ctx.save(); ctx.clip();
        for (let i = 0; i < 9; i++) {
          const k = i / 8;
          const fx = 112 + (248 - 112) * k, nx = 16 + (344 - 16) * k;
          hline(ctx, fx, 78, nx, 520, 'rgba(120,72,30,.22)', 1.2);
        }
        for (let i = 0; i < 8; i++) {
          const yy = 110 + i * 52;
          hline(ctx, 20, yy, 340, yy, 'rgba(255,238,200,.12)', 1);
        }
        // 箭头标记
        for (let i = -3; i <= 3; i++) {
          const y = 398 + Math.abs(i) * 12; const x = 180 + i * (14 + Math.abs(i) * 1.5);
          ctx.fillStyle = 'rgba(120,70,25,.45)'; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x - 4.5, y + 3); ctx.lineTo(x + 4.5, y + 3); ctx.closePath(); ctx.fill();
        }
        // 犯规线
        hline(ctx, 16, 468, 344, 468, 'rgba(90,50,20,.35)', 2.2);
        ctx.restore();
        // 两侧沟槽
        ctx.lineWidth = 13; ctx.strokeStyle = '#1e293b';
        ctx.beginPath(); ctx.moveTo(112, 78); ctx.lineTo(16, 520); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(248, 78); ctx.lineTo(344, 520); ctx.stroke();
        ctx.lineWidth = 4; ctx.strokeStyle = '#3b4c67';
        ctx.beginPath(); ctx.moveTo(112, 78); ctx.lineTo(16, 520); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(248, 78); ctx.lineTo(344, 520); ctx.stroke();
        ctx.restore();
        // 远处回球机
        rr(ctx, 104, 60, 152, 26, 8); ctx.fillStyle = '#1e293b'; ctx.fill();
        rr(ctx, 112, 64, 136, 8, 4); ctx.fillStyle = '#334155'; ctx.fill();
        txt(ctx, 'LANE 01', 180, 81, 8, 'rgba(226,232,240,.45)', 'center', 700);

        // 球瓶（从远到近绘制）
        const sorted = this.pins.slice().sort((a, b) => a.y - b.y);
        sorted.forEach((p) => {
          if (!p.down) {
            const s = 0.58 + (p.y - 130) / 120 * 0.38;
            ctx.save(); ctx.translate(p.x, p.y);
            ctx.save(); ctx.scale(s, s);
            // 阴影
            ctx.save(); ctx.beginPath(); ctx.ellipse(0, 12, 7, 2.6, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(70,40,15,.32)'; ctx.fill(); ctx.restore();
            // 瓶身
            const body = ctx.createLinearGradient(-6, 0, 7, 0);
            body.addColorStop(0, '#f1e7d0'); body.addColorStop(0.45, '#fffdf7'); body.addColorStop(1, '#e5d8bd');
            ctx.fillStyle = body; ctx.strokeStyle = '#cdbfa3'; ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-3, 10); ctx.quadraticCurveTo(-6.5, 5, -3.8, -2); ctx.quadraticCurveTo(-2.8, -7, -2.1, -11);
            ctx.quadraticCurveTo(0, -14.2, 2.1, -11); ctx.quadraticCurveTo(2.8, -7, 3.8, -2); ctx.quadraticCurveTo(6.5, 5, 3, 10);
            ctx.quadraticCurveTo(0, 12.2, -3, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
            // 红条纹
            ctx.fillStyle = '#dc2626'; ctx.fillRect(-2.5, -9, 5, 1.8); ctx.fillRect(-2.9, -5.6, 5.8, 1.7);
            // 高光
            ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-2.8, -8); ctx.quadraticCurveTo(-4.2, -2, -2, 4); ctx.stroke();
            ctx.restore(); ctx.restore();
          } else if (p.alpha > 0.05 && this.phase !== 'roll') {
            // 已倒下的球瓶：渐渐淡出，留一点残影
            ctx.save(); ctx.globalAlpha = 0.35; ctx.translate(p.x + p.tilt * 16, p.y + 8); ctx.rotate(p.tilt * 1.2); ctx.scale(0.55, 0.55);
            ctx.fillStyle = '#efe6d2'; rr(ctx, -4, -11, 8, 22, 4); ctx.fill(); ctx.fillStyle = '#dc2626'; ctx.fillRect(-3, -4, 6, 2);
            ctx.restore();
          }
        });

        // 瞄准提示
        if (this.phase === 'aim') {
          const bx = 180, by = 464;
          if (this.aim.active) {
            const tx = this.aim.targetX; const ty = 205;
            ctx.save(); ctx.setLineDash([3, 8]); ctx.strokeStyle = 'rgba(253,230,138,.88)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.lineTo(tx, ty); ctx.stroke(); ctx.restore();
            circle(ctx, tx, ty, 11, null, '#fde68a', 2.4);
            circle(ctx, tx, ty, 3, '#fde68a');
            // 力量条
            const p = this.aim.power;
            rr(ctx, 318, 352, 12, 112, 6); ctx.fillStyle = 'rgba(8,15,30,.55)'; ctx.fill();
            const h = Math.max(4, p * 104);
            const pg = ctx.createLinearGradient(0, 464, 0, 352); pg.addColorStop(0, '#4ade80'); pg.addColorStop(0.6, '#fbbf24'); pg.addColorStop(1, '#f87171');
            rr(ctx, 321, 461 - h, 6, h, 3); ctx.fillStyle = pg; ctx.fill();
            txt(ctx, '力量', 324, 478, 9, '#cbd5e1', 'center', 700);
            drawSwipeTrail(ctx, this.aim.samples, '#fde68a');
          } else {
            // 等待手势提示
            ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(Date.now() / 360) * 0.25;
            drawDirArrow(ctx, 'up', 180, 500, 13, '#fde68a'); ctx.restore();
          }
          // 球（待投）
          this.drawBall(ctx, 180, 466, 17, 0);
        }
        if (this.phase === 'roll' && this.ball) {
          const pos = this.ballPos(this.ball.p);
          // 拖尾
          for (let i = 1; i <= 4; i++) {
            const bp = this.ballPos(Math.max(0, this.ball.p - i * 0.035));
            circle(ctx, bp.x, bp.y, bp.r * (1 - i * 0.14), `rgba(96,165,250,${0.18 - i * 0.035})`);
          }
          ctx.save(); ctx.beginPath(); ctx.ellipse(pos.x, pos.y + pos.r * 0.8, pos.r * 0.95, pos.r * 0.35, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,10,4,.32)'; ctx.fill(); ctx.restore();
          this.drawBall(ctx, pos.x, pos.y, pos.r, this.ball.p * 12);
        }
        drawParticles(ctx, this.particles);

        // 顶部计分
        const markStr = this.marks.map((m, i) => (i === this.frame ? `[${m}]` : m)).join(' ');
        drawTopHud(ctx, '🎳 保龄球', `第 ${Math.min(3, this.frame + 1)}/3 局 · 第 ${this.ballNo} 球`, `${this.score} 分`);
        if (this.marks.length) txt(ctx, markStr, 180, 72, 11, 'rgba(226,232,240,.65)', 'center', 700);

        // 中央提示语
        if (this.msg && this.msgT > 0) {
          const a = Math.min(1, this.msgT / 0.35);
          ctx.save(); ctx.globalAlpha = a;
          ctx.fillStyle = 'rgba(8,15,30,.62)'; rr(ctx, 86, 252, 188, 42, 21); ctx.fill();
          txt(ctx, this.msg, 180, 273, 18, '#f8fafc', 'center', 900);
          ctx.restore();
        }
        drawFloater(ctx, this);
        ctx.restore();
      },
      drawBall(c, x, y, r, rot) {
        c.save(); c.translate(x, y); c.rotate(rot || 0);
        const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r * 1.15);
        g.addColorStop(0, '#93c5fd'); g.addColorStop(0.42, '#2563eb'); g.addColorStop(1, '#172554');
        circle(c, 0, 0, r, g, 'rgba(15,23,42,.65)', 1.5);
        c.fillStyle = '#0f172a';
        circle(c, -r * 0.28, -r * 0.22, r * 0.15, '#0f172a');
        circle(c, r * 0.18, -r * 0.36, r * 0.15, '#0f172a');
        circle(c, r * 0.12, r * 0.02, r * 0.15, '#0f172a');
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(1.2, r * 0.12); c.lineCap = 'round';
        c.beginPath(); c.arc(0, 0, r * 0.68, Math.PI * 1.08, Math.PI * 1.55); c.stroke();
        c.restore();
      },
      destroy() {}
    };
    return G;
  }

  /* ================= 羽毛球 ================= */
  function makeBadminton({ ctx, tip, finish }) {
    const G = {
      ended: false, phase: 'serve', score: 0, opp: 0, target: 5, rally: 0, lastPointBy: 'player',
      shuttle: null, swingT: 0, swingDir: null, oppSwingT: 0, feedback: '', feedbackT: 0, feedbackColor: '#fff',
      pointTimer: 0, particles: [], shake: 0, floatText: '', floatT: 0, oppX: 180, serveFromOpp: false, trail: [],
      init() { this.setServe(true); tip('上滑发球：看准圆环收拢的时机，再向想要的方向滑动挥拍'); },
      setServe(playerServes) {
        this.phase = 'serve'; this.serveFromOpp = !playerServes; this.shuttle = null; this.rally = 0; this.swingT = 0;
        this.oppServePending = playerServes ? 0 : 0.6;
        if (playerServes) { tip('上滑发球：把球发到对手那边'); }
        else { tip('对手发球，注意看球，进入圆环时滑动挥拍'); this.oppServePending = 0.6; }
      },
      launch(fromX, fromY, toX, toY, ctrlX, ctrlY, dur, mode, onEnd) {
        this.shuttle = { fromX, fromY, toX, toY, ctrlX, ctrlY, t: 0, dur, mode, onEnd, trail: [] };
        this.trail = [];
      },
      oppHitX() { return this.oppX; },
      onUp(sw) {
        if (this.phase === 'serve' && !this.serveFromOpp) {
          if (sw.dist < 30 || sw.dir !== 'up') { tip('往上滑发球'); return; }
          this.rally = 1; this.phase = 'toOpp';
          tip('发球过网！');
          const tx = clamp(180 + rand(-55, 55), 110, 250);
          this.launch(180, 398, tx, 188, 180 + rand(-20, 20), 90, 0.82, 'serve', () => { this.oppReturn(0.95, true); });
          return;
        }
        if (this.phase !== 'toPlayer' || !this.shuttle) return;
        const sh = this.shuttle;
        if (sh.t < 0.64) { this.showFeedback('太早了！', '#fca5a5'); return; }
        if (sh.t > 1.08) return;
        if (sw.dist < 22 || sw.dir === 'tap') return;
        const q = clamp(1 - Math.abs(sh.t - 0.88) / 0.24, 0, 1);
        const dir = sw.dir;
        let shot = 'drive', label = '平抽';
        if (dir === 'down') { shot = 'smash'; label = '扣杀'; }
        else if (dir === 'up') { shot = 'clear'; label = '高远球'; }
        else { shot = 'drive'; label = dir === 'left' ? '斜抽' : '平抽'; }
        const speedFast = sw.speed >= 0.62;
        this.rally += 1;
        let winChance = 0.25;
        if (shot === 'smash') winChance = 0.46 + q * 0.38 + (speedFast ? 0.08 : 0);
        else if (shot === 'drive') winChance = 0.24 + q * 0.30 + (speedFast ? 0.04 : 0);
        else winChance = 0.10 + q * 0.14;
        if (shot === 'smash' && dir === 'down' && sw.dy > -40) winChance *= 0.8;
        const shank = q < 0.12 && Math.random() < 0.22;
        const quality = q >= 0.62 ? '完美' : q >= 0.28 ? '不错' : '勉强';
        this.swingT = 0.28; this.swingDir = dir;
        const colors = shot === 'smash' ? '#fde68a' : shot === 'clear' ? '#86efac' : '#93c5fd';
        this.showFeedback(`${quality}${label}！`, colors);
        tip(`${label}出手！`);
        if (shot === 'smash') { burst(this.particles, 180, 398, 12, ['#fde68a', '#fb923c', '#fff'], 170); this.shake = 4; }
        this.phase = 'toOpp';
        const won = shank || Math.random() < clamp(winChance, 0.02, 0.94);
        // 不同球路的飞行弧线与落点
        let tx, ty, cx, cy, dur;
        if (shot === 'smash') { const side = sw.dir === 'left' ? -1 : sw.dir === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1); tx = clamp(180 + side * rand(40, 78), 110, 250); ty = rand(250, 292); cx = 180; cy = 280; dur = 0.38; }
        else if (shot === 'clear') { tx = clamp(180 + rand(-45, 45), 120, 240); ty = 205; cx = 180; cy = 70; dur = 0.95; }
        else { const side = sw.dir === 'left' ? -1 : sw.dir === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1); tx = clamp(180 + side * rand(35, 65), 120, 240); ty = 250; cx = 180; cy = 190; dur = 0.58; }
        if (won) {
          this.launch(180, 398, tx, ty, cx, cy, dur, 'smash', () => { this.winPoint(shank ? '出界了…' : `${label}得分！`, !shank); });
          if (shank) {
            // 打飞：直接判定对手得分，但仍显示球飞出去
            this.shuttle.onEnd = () => { this.losePoint('球打飞了'); };
          }
        } else {
          this.launch(180, 398, tx, ty, cx, cy, dur, 'shot', () => { this.oppReturn(shot === 'smash' ? 0.72 : 0.9, false); });
        }
      },
      oppReturn(dur, isServe) {
        if (!isServe) this.rally += 1;
        this.oppSwingT = 0.26;
        this.phase = 'toPlayer';
        const targetX = 180 + rand(-16, 16);
        const highArc = isServe ? 70 : rand(64, 122);
        const fromX = this.oppX + rand(-10, 10);
        this.launch(fromX, 174, targetX, 396, fromX + rand(-20, 20), 174 - highArc, dur, 'return', null);
        tip('来球了！进入圆环时滑动挥拍：↑高远 ↓扣杀 ←→斜抽');
      },
      winPoint(msg, real) {
        if (this.phase === 'point') return;
        this.score += 1; this.lastPointBy = 'player'; this.phase = 'point'; this.pointTimer = 0.95; this.shuttle = null;
        this.showFeedback(msg || '得分！', '#86efac');
        burst(this.particles, 180, 250, 26, ['#fbbf24', '#86efac', '#fff', '#38bdf8'], 180);
        if (real) floatAt(this, 'NICE!', 180, 232, '#86efac', 28);
        tip(`得分！${this.score} : ${this.opp}`);
      },
      losePoint(msg) {
        if (this.phase === 'point') return;
        this.opp += 1; this.lastPointBy = 'opp'; this.phase = 'point'; this.pointTimer = 0.95; this.shuttle = null;
        this.showFeedback(msg || '没接住', '#fca5a5');
        this.shake = 5;
        tip(`对手得分，${this.score} : ${this.opp}`);
      },
      showFeedback(s, color) { this.feedback = s; this.feedbackT = 0.8; this.feedbackColor = color || '#fff'; },
      update(dt) {
        if (this.floatT > 0) this.floatT -= dt;
        if (this.feedbackT > 0) this.feedbackT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
        if (this.swingT > 0) this.swingT = Math.max(0, this.swingT - dt);
        if (this.oppSwingT > 0) this.oppSwingT = Math.max(0, this.oppSwingT - dt);
        updateParticles(this.particles, dt);
        // 对手发球延迟
        if (this.phase === 'serve' && this.serveFromOpp && this.oppServePending > 0) {
          this.oppServePending -= dt;
          if (this.oppServePending <= 0) {
            this.oppSwingT = 0.25; this.phase = 'toPlayer';
            const fx = this.oppX;
            this.launch(fx, 172, 180, 396, fx, 96, 0.95, 'return', null);
            tip('对手发球，进入圆环时滑动挥拍');
          }
        }
        if (this.shuttle) {
          const sh = this.shuttle;
          sh.t += dt / sh.dur;
          // 轨迹采样
          if (sh.t <= 1.06) {
            const p = qpt({ x: sh.fromX, y: sh.fromY }, { x: sh.ctrlX, y: sh.ctrlY }, { x: sh.toX, y: sh.toY }, Math.min(1, sh.t));
            this.trail.push([p.x, p.y]);
            if (this.trail.length > 9) this.trail.shift();
          }
          if (sh.mode === 'return' && sh.t >= 1.03 && this.phase === 'toPlayer') {
            this.losePoint('没接住'); this.shuttle = null;
          } else if (sh.mode !== 'return' && sh.t >= 1 && this.phase === 'toOpp') {
            const cb = sh.onEnd; this.shuttle = null; if (cb) cb();
          } else if (sh.t > 1.25) {
            this.shuttle = null;
          }
        }
        if (this.phase === 'point') {
          this.pointTimer -= dt;
          if (this.pointTimer <= 0) {
            if (this.score >= this.target || this.opp >= this.target) {
              this.ended = true;
              const won = this.score > this.opp;
              finish({
                scoreText: `${this.score} : ${this.opp}`, recordValue: this.score, won,
                kcal: SPORTS.badminton.kcal,
                title: won ? '球场小高手' : (this.score >= 3 ? '打得有来有回' : '再来一局找找手感'),
                line: `本局你得了 ${this.score} 分，对手 ${this.opp} 分`
              });
              return;
            }
            // 得分方发球：简单起见玩家得分玩家发球，否则对手发球
            this.setServe(this.lastPointBy === 'player');
          }
        }
      },
      drawShuttle(c, x, y, ang, scale) {
        c.save(); c.translate(x, y); c.rotate(ang + Math.PI / 2); c.scale(scale || 1, scale || 1);
        // 羽毛裙
        c.fillStyle = 'rgba(248,250,252,.96)'; c.strokeStyle = '#cbd5e1'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(0, -13); c.lineTo(-7, 3); c.quadraticCurveTo(0, 5, 7, 3); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(148,163,184,.8)';
        c.beginPath(); c.moveTo(-3, -7); c.lineTo(1, 3); c.moveTo(2, -8); c.lineTo(-1, 3); c.stroke();
        // 软木头
        const g = c.createRadialGradient(-1.5, 2, 1, 0, 4, 6);
        g.addColorStop(0, '#fff7ed'); g.addColorStop(1, '#d9a066');
        circle(c, 0, 4.5, 5, g, '#b4763a', 1.2);
        c.restore();
      },
      drawRacket(c, x, y, ang, color) {
        c.save(); c.translate(x, y); c.rotate(ang);
        c.strokeStyle = '#cbd5e1'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-6, 0); c.stroke();
        c.strokeStyle = '#94a3b8'; c.lineWidth = 5; c.beginPath(); c.moveTo(-4, 0); c.lineTo(8, 0); c.stroke();
        c.save(); c.translate(19, 0); c.rotate(Math.PI / 2);
        c.fillStyle = 'rgba(255,255,255,.14)'; c.strokeStyle = color || '#ef4444'; c.lineWidth = 4.5;
        c.beginPath(); c.ellipse(0, 0, 17, 12.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1;
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 5, -11); c.lineTo(i * 5, 11); c.stroke(); }
        for (let j = -1; j <= 1; j++) { c.beginPath(); c.moveTo(-16, j * 6); c.lineTo(16, j * 6); c.stroke(); }
        c.restore(); c.restore();
      },
      drawPlayer(c) {
        const sw = this.swingT > 0 ? Math.sin((1 - this.swingT / 0.28) * Math.PI) : 0;
        // 影子
        c.save(); c.beginPath(); c.ellipse(180, 476, 36, 9, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.22)'; c.fill(); c.restore();
        // 身体（背面）
        c.save(); c.translate(180, 436);
        rr(c, -22, -8, 44, 44, 16); c.fillStyle = '#0f766e'; c.fill();
        rr(c, -10, 14, 20, 18, 7); c.fillStyle = '#115e59'; c.fill();
        // 手臂
        c.strokeStyle = '#f5c9a8'; c.lineWidth = 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-19, -2); c.lineTo(-34 - sw * 6, 8 - sw * 12); c.stroke();
        c.beginPath(); c.moveTo(19, -2); c.lineTo(34 + sw * 6, -6 - sw * 10); c.stroke();
        // 头
        circle(c, 0, -26, 19, '#f5c9a8', '#d9a37d', 1.5);
        // 头发背面
        c.fillStyle = '#1f2937'; c.beginPath(); c.arc(0, -28, 19.5, Math.PI * 0.95, Math.PI * 2.05); c.quadraticCurveTo(14, -14, 0, -16); c.quadraticCurveTo(-14, -14, -19.5, -28); c.fill();
        // 头带
        c.fillStyle = '#fbbf24'; c.fillRect(-19, -36, 38, 6);
        // 球拍
        this.drawRacket(c, 32 + sw * 8, -8 - sw * 14, -0.9 - sw * 1.1, '#ef4444');
        c.restore();
      },
      drawOpp(c) {
        const sw = this.oppSwingT > 0 ? Math.sin((1 - this.oppSwingT / 0.26) * Math.PI) : 0;
        c.save(); c.beginPath(); c.ellipse(this.oppX, 206, 28, 7, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.18)'; c.fill(); c.restore();
        c.save(); c.translate(this.oppX, 170);
        rr(c, -18, -6, 36, 36, 13); c.fillStyle = '#1d4ed8'; c.fill();
        c.strokeStyle = '#f5c9a8'; c.lineWidth = 7; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-16, 0); c.lineTo(-30 - sw * 4, 6 - sw * 8); c.stroke();
        c.beginPath(); c.moveTo(16, 0); c.lineTo(30 + sw * 4, 4 - sw * 8); c.stroke();
        circle(c, 0, -20, 16, '#f5c9a8', '#d9a37d', 1.4);
        c.fillStyle = '#4b5563'; c.beginPath(); c.arc(0, -23, 16.5, Math.PI, Math.PI * 2.1); c.fill();
        c.fillStyle = '#fbbf24'; c.fillRect(-16, -28, 32, 5);
        this.drawRacket(c, 28 + sw * 6, 2 - sw * 10, 0.65 + sw * 1.1, '#3b82f6');
        c.restore();
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.25) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        // 场馆背景
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b2f33'); bg.addColorStop(0.4, '#0f4c4c'); bg.addColorStop(0.45, '#157a63'); bg.addColorStop(1, '#0c5f4f');
        ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
        // 观众席光点
        ctx.save(); ctx.globalAlpha = 0.35;
        for (let i = 0; i < 26; i++) {
          const x = (i * 53 + 17) % W, y = 74 + ((i * 29) % 54);
          circle(ctx, x, y, 3 + (i % 3), ['#fde68a', '#fca5a5', '#93c5fd', '#fff'][i % 4]);
        }
        ctx.restore();
        // 地板
        const floor = ctx.createLinearGradient(0, 244, 0, 520);
        floor.addColorStop(0, '#1b8a6b'); floor.addColorStop(1, '#0f5f4b');
        ctx.fillStyle = floor; ctx.beginPath(); ctx.moveTo(10, 244); ctx.lineTo(350, 244); ctx.lineTo(390, 520); ctx.lineTo(-30, 520); ctx.closePath(); ctx.fill();
        // 场地线
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.72)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(44, 292); ctx.lineTo(316, 292); ctx.lineTo(348, 492); ctx.lineTo(12, 492); ctx.closePath(); ctx.stroke();
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(180, 292); ctx.lineTo(180, 492); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(78, 392); ctx.lineTo(282, 392); ctx.stroke();
        ctx.restore();
        // 球网
        ctx.save();
        ctx.fillStyle = 'rgba(226,232,240,.16)'; ctx.fillRect(30, 258, 300, 26);
        ctx.strokeStyle = 'rgba(226,232,240,.34)'; ctx.lineWidth = 1;
        for (let x = 34; x < 330; x += 9) { ctx.beginPath(); ctx.moveTo(x, 258); ctx.lineTo(x, 284); ctx.stroke(); }
        for (let y = 262; y < 284; y += 7) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(330, y); ctx.stroke(); }
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(30, 256, 300, 4);
        rr(ctx, 24, 252, 8, 60, 3); ctx.fillStyle = '#e2e8f0'; ctx.fill();
        rr(ctx, 328, 252, 8, 60, 3); ctx.fillStyle = '#e2e8f0'; ctx.fill();
        ctx.restore();

        // 对手与玩家
        this.drawOpp(ctx);
        this.drawPlayer(ctx);

        // 击球提示圈
        if (this.phase === 'toPlayer' && this.shuttle) {
          const t = this.shuttle.t;
          if (t > 0.35) {
            const k = clamp((t - 0.35) / 0.53, 0, 1);
            const outer = 58 - k * 40;
            const inWindow = t >= 0.64 && t <= 1.08;
            ctx.save();
            ctx.globalAlpha = 0.85;
            circle(ctx, 180, 396, 20, null, inWindow ? '#86efac' : 'rgba(255,255,255,.55)', inWindow ? 4 : 2.5);
            if (outer > 20) circle(ctx, 180, 396, outer, null, inWindow ? 'rgba(134,239,172,.55)' : 'rgba(255,255,255,.28)', 2);
            if (inWindow) { ctx.globalAlpha = 0.16 + 0.1 * Math.sin(Date.now() / 70); circle(ctx, 180, 396, 32, '#86efac'); }
            ctx.restore();
          }
        }

        // 球轨迹与球
        if (this.trail.length > 1) {
          ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.setLineDash([3, 5]);
          ctx.beginPath(); this.trail.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.restore();
        }
        if (this.shuttle) {
          const sh = this.shuttle; const t = clamp(sh.t, 0, 1.06);
          const p = qpt({ x: sh.fromX, y: sh.fromY }, { x: sh.ctrlX, y: sh.ctrlY }, { x: sh.toX, y: sh.toY }, Math.min(1, t));
          const p2 = qpt({ x: sh.fromX, y: sh.fromY }, { x: sh.ctrlX, y: sh.ctrlY }, { x: sh.toX, y: sh.toY }, Math.min(1, t + 0.02));
          const ang = Math.atan2(p2.y - p.y, p2.x - p.x);
          // 地面影子
          ctx.save(); ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.ellipse(p.x, 420 + (1 - Math.min(1, t)) * 40, 8, 3, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
          this.drawShuttle(ctx, p.x, p.y, ang, 1.05);
        } else if (this.phase === 'serve' && !this.serveFromOpp) {
          this.drawShuttle(ctx, 190, 393, -0.4, 1.05);
        }

        drawParticles(ctx, this.particles);

        // 计分板
        drawTopHud(ctx, '🏸 羽毛球', `你 ${this.score} : ${this.opp} 对手`, `先到 ${this.target} 分`);
        if (this.rally > 1) txt(ctx, `连续对拉 ${this.rally}`, 180, 70, 11, 'rgba(226,232,240,.62)', 'center', 700);

        // 反馈字
        if (this.feedbackT > 0) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.feedbackT / 0.25);
          txt(ctx, this.feedback, 180, 318, 20, this.feedbackColor || '#fff', 'center', 900);
          ctx.restore();
        }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    return G;
  }

  /* ================= 击剑 ================= */
  function makeChambara({ ctx, tip, finish }) {
    const G = {
      ended: false, phase: 'intro', score: 0, enemy: 0, target: 3, dir: 'up', dir2: 'left',
      timer: 1.0, counterT: 0, dirTimer: 0, exchange: 0, msg: '', msgT: 0, shake: 0, sparkT: 0, slashT: 0,
      playerSwingT: 0, enemyHitT: 0, particles: [], floatText: '', floatT: 0, intro: 0.7,
      init() { this.phase = 'intro'; this.intro = 0.85; tip('准备……看准对手架势方向滑动格挡'); },
      dirLabel(d) { return d === 'up' ? '向上' : d === 'left' ? '向左' : '向右'; },
      beginExchange() {
        this.exchange += 1;
        this.phase = 'windup';
        this.dir = pick(['up', 'left', 'right']);
        // 偶尔用第二方向干扰，但只要求正确方向
        this.timer = 1.38 - Math.min(4, this.score + this.enemy) * 0.05;
        this.dirTimer = this.timer;
        this.playerSwingT = 0; this.enemyHitT = 0;
        tip(`看准架势：向「${this.dirLabel(this.dir)}」滑动格挡！`);
      },
      onUp(sw) {
        if (this.phase === 'windup') {
          if (sw.dist < 26 || sw.dir === 'tap') { return; }
          if (sw.dir === this.dir) {
            // 格挡成功
            this.phase = 'counter'; this.counterT = 1.4; this.playerSwingT = 0.24; this.sparkT = 0.4; this.shake = 5;
            burst(this.particles, 180, 292, 18, ['#fde68a', '#fff', '#93c5fd'], 200);
            this.say('格挡成功！');
            tip('挡住啦！趁现在往任意方向快速滑动反击！');
          } else {
            this.phase = 'point'; this.enemy += 1; this.timer = 1.05; this.shake = 8; this.enemyHitT = 0.35; this.slashT = 0.32;
            this.say('挡错方向了…'); tip(`方向不对，是对手得分（${this.score}:${this.enemy}）`);
            burst(this.particles, 126, 300, 12, ['#fca5a5', '#f87171', '#fff'], 150);
          }
          return;
        }
        if (this.phase === 'counter') {
          if (sw.dist < 22 || sw.dir === 'tap') return;
          this.phase = 'point'; this.score += 1; this.timer = 1.05; this.playerSwingT = 0.3; this.slashT = 0.42; this.enemyHitT = 0.4; this.sparkT = 0.35; this.shake = 6;
          this.say('反击命中！'); tip(`漂亮！拿下一分（${this.score}:${this.enemy}）`);
          burst(this.particles, 236, 296, 22, ['#fde68a', '#86efac', '#fff', '#38bdf8'], 210);
          floatAt(this, '命中！', 240, 275, '#86efac', 26);
        }
      },
      say(s) { this.msg = s; this.msgT = 1.0; },
      update(dt) {
        if (this.floatT > 0) this.floatT -= dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
        if (this.sparkT > 0) this.sparkT = Math.max(0, this.sparkT - dt);
        if (this.slashT > 0) this.slashT = Math.max(0, this.slashT - dt);
        if (this.playerSwingT > 0) this.playerSwingT = Math.max(0, this.playerSwingT - dt);
        if (this.enemyHitT > 0) this.enemyHitT = Math.max(0, this.enemyHitT - dt);
        updateParticles(this.particles, dt);
        if (this.phase === 'intro') {
          this.intro -= dt;
          if (this.intro <= 0) this.beginExchange();
        } else if (this.phase === 'windup') {
          this.timer -= dt;
          if (this.timer <= 0) {
            this.phase = 'point'; this.enemy += 1; this.timer = 1.05; this.shake = 8; this.enemyHitT = 0.4; this.slashT = 0.3;
            this.say('没挡住！'); tip(`被对手击中（${this.score}:${this.enemy}）`);
            burst(this.particles, 126, 300, 12, ['#fca5a5', '#f87171', '#fff'], 150);
          }
        } else if (this.phase === 'counter') {
          this.counterT -= dt;
          if (this.counterT <= 0) {
            this.phase = 'reset'; this.timer = 0.7; this.say('错过反击…'); tip('错过反击机会，重新来一回合');
          }
        } else if (this.phase === 'reset') {
          this.timer -= dt;
          if (this.timer <= 0) this.beginExchange();
        } else if (this.phase === 'point') {
          this.timer -= dt;
          if (this.timer <= 0) {
            if (this.score >= this.target || this.enemy >= this.target) {
              this.ended = true; const won = this.score > this.enemy;
              finish({
                scoreText: `${this.score} : ${this.enemy}`, recordValue: this.score, won,
                kcal: SPORTS.chambara.kcal,
                title: won ? '剑术达人' : (this.score >= 2 ? '反应不错' : '再练练手感'),
                line: `本场击剑你拿到 ${this.score} 分，对手 ${this.enemy} 分`
              });
              return;
            }
            this.beginExchange();
          }
        }
      },
      drawFencer(c, x, y, palette, face, opts) {
        const o = opts || {};
        const lean = o.lean || 0; const lunge = o.lunge || 0; const armA = o.armA || 0;
        c.save(); c.translate(x + lean * 14, y); c.rotate(lean * 0.14);
        // 影子
        c.save(); c.beginPath(); c.ellipse(-lean * 8, 48, 30, 7, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill(); c.restore();
        // 腿
        c.strokeStyle = palette.suit; c.lineWidth = 10; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-8, 26); c.lineTo(-16 - lunge * 4, 46); c.stroke();
        c.beginPath(); c.moveTo(9, 26); c.lineTo(18 + lunge * 7, 46); c.stroke();
        // 身体
        rr(c, -21, -8, 42, 40, 15); c.fillStyle = palette.suit; c.fill();
        rr(c, -13, 4, 26, 12, 5); c.fillStyle = palette.bib; c.fill();
        // 持剑手臂
        const handX = face * (24 + armA * 22), handY = -4 - armA * 6;
        c.strokeStyle = palette.suit; c.lineWidth = 9;
        c.beginPath(); c.moveTo(face * 16, 0); c.lineTo(handX, handY); c.stroke();
        // 剑
        const sx = handX + face * 5, sy = handY;
        const swordAng = face === 1 ? (-0.55 - armA * 0.55 + (o.swordDown ? 0.8 : 0)) : (Math.PI + 0.55 + armA * 0.55);
        c.save(); c.translate(sx, sy); c.rotate(swordAng);
        c.strokeStyle = '#e2e8f0'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 0); c.stroke();
        c.strokeStyle = '#f8fafc'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(10, -1.5); c.lineTo(64, -1.5); c.stroke();
        // 护手
        c.save(); c.rotate(Math.PI / 2); rr(c, -4, -9, 8, 18, 3); c.fillStyle = '#facc15'; c.fill(); c.restore();
        // 剑尖光
        if (o.glow) { c.save(); c.globalAlpha = 0.7; circle(c, 62, 0, 4, '#fef08a'); c.restore(); }
        c.restore();
        // 面罩
        circle(c, 0, -30, 21, palette.mask, 'rgba(15,23,42,.45)', 2);
        // 网面
        c.save(); c.beginPath(); c.arc(0, -30, 20, 0, Math.PI * 2); c.clip();
        c.strokeStyle = 'rgba(15,23,42,.28)'; c.lineWidth = 1;
        for (let i = -24; i <= 24; i += 5) { c.beginPath(); c.moveTo(i, -54); c.lineTo(i + 6, -6); c.stroke(); }
        for (let j = -50; j <= -8; j += 7) { c.beginPath(); c.moveTo(-24, j); c.lineTo(24, j); c.stroke(); }
        c.restore();
        // 头带
        c.fillStyle = palette.ribbon; rr(c, -21, -48, 42, 7, 3); c.fill();
        // 面罩眼睛
        c.fillStyle = '#0f172a'; circle(c, face * 7 - 4, -33, 2.4, '#0f172a'); circle(c, face * 7 + 6, -33, 2.4, '#0f172a');
        c.restore();
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.25) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        // 道场背景
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#17132e'); bg.addColorStop(0.55, '#241a3d'); bg.addColorStop(0.57, '#3b2a57'); bg.addColorStop(1, '#1d1633');
        ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
        // 圆窗/灯
        circle(ctx, 180, 150, 76, 'rgba(253,230,138,.08)');
        circle(ctx, 180, 150, 54, null, 'rgba(253,230,138,.16)', 2);
        // 屏风
        rr(ctx, 36, 86, 288, 104, 8); ctx.fillStyle = 'rgba(255,255,255,.045)'; ctx.fill();
        for (let i = 0; i < 6; i++) hline(ctx, 36 + i * 57.6, 86, 36 + i * 57.6, 190, 'rgba(255,255,255,.07)', 1.5);
        // 地板
        const floor = ctx.createLinearGradient(0, 338, 0, 520);
        floor.addColorStop(0, '#6b4a3a'); floor.addColorStop(1, '#3f2a22');
        ctx.fillStyle = floor; ctx.beginPath(); ctx.moveTo(0, 338); ctx.lineTo(360, 338); ctx.lineTo(390, 520); ctx.lineTo(-30, 520); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 7; i++) {
          const k = i / 6; const x1 = 20 + k * 320, x2 = -20 + k * 400;
          hline(ctx, x1, 338, x2, 520, 'rgba(255,220,180,.1)', 1.4);
        }

        // 提示方向
        if (this.phase === 'windup') {
          const k = clamp(this.timer / (this.dirTimer || 1), 0, 1);
          ctx.save(); ctx.globalAlpha = 0.95;
          // 背景圈
          circle(ctx, 180, 132, 62, 'rgba(8,15,30,.6)', 'rgba(255,255,255,.16)', 2);
          circle(ctx, 180, 132, 42 + k * 24, null, 'rgba(253,230,138,.4)', 2.5);
          circle(ctx, 180, 132, 20, null, '#fde68a', 3.5);
          drawDirArrow(ctx, this.dir, 180, 130, 24, this.dir === 'up' ? '#fde68a' : this.dir === 'left' ? '#93c5fd' : '#fca5a5');
          txt(ctx, `格挡 · ${this.dirLabel(this.dir)}`, 180, 212, 15, '#fef3c7', 'center', 800);
          ctx.restore();
        }
        if (this.phase === 'counter') {
          ctx.save(); ctx.globalAlpha = 0.92 + Math.sin(Date.now() / 90) * 0.08;
          txt(ctx, '反击！任意方向快滑！', 180, 132, 18, '#86efac', 'center', 900);
          const k = clamp(this.counterT / 1.4, 0, 1);
          rr(ctx, 78, 152, 204, 8, 4); ctx.fillStyle = 'rgba(8,15,30,.55)'; ctx.fill();
          rr(ctx, 80, 154, 200 * k, 4, 2); ctx.fillStyle = '#4ade80'; ctx.fill();
          ctx.restore();
        }

        // 击剑选手：玩家左，对手右
        const enemyPose = this.phase === 'windup' ? { lean: -0.35, armA: this.dir === 'up' ? 0.9 : this.dir === 'left' ? 0.2 : 0.55, swordDown: this.dir === 'up' }
          : this.phase === 'counter' ? { lean: 0.55, armA: 0.1, swordDown: true }
          : this.phase === 'point' && this.enemyHitT > 0 ? { lean: 0.6, armA: 0.05, swordDown: true } : { lean: -0.1, armA: 0.4, swordDown: false };
        const playerPose = this.playerSwingT > 0 ? { lean: 0.32, lunge: 0.7, armA: 1, glow: true } : { lean: this.phase === 'point' && this.enemyHitT > 0 ? 0.12 : 0, lunge: 0.15, armA: 0.35 };
        this.drawFencer(ctx, 106, 302, { suit: '#0f766e', bib: '#5eead4', mask: '#e2e8f0', ribbon: '#14b8a6' }, 1, playerPose);
        this.drawFencer(ctx, 254, 302, { suit: '#9f1239', bib: '#fda4af', mask: '#e2e8f0', ribbon: '#f43f5e' }, -1, enemyPose);

        // 撞击火花
        if (this.sparkT > 0) {
          const a = this.sparkT / 0.4;
          ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.4); ctx.translate(180, 292);
          ctx.fillStyle = '#fef08a';
          for (let i = 0; i < 8; i++) {
            const ang = i * Math.PI / 4 + 0.2; const len = 12 + (1 - a) * 28;
            ctx.save(); ctx.rotate(ang); ctx.fillRect(8, -1.5, len, 3); ctx.restore();
          }
          circle(ctx, 0, 0, 12 + (1 - a) * 8, 'rgba(253,230,138,.6)');
          ctx.restore();
        }
        // 命中斩击
        if (this.slashT > 0) {
          const k = 1 - this.slashT / 0.42;
          ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 - k * 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(180, 292, 32 + k * 34, -1.1 + k * 0.5, 0.5 + k * 0.5); ctx.stroke();
          ctx.restore();
        }

        drawParticles(ctx, this.particles);

        // 计分
        drawTopHud(ctx, '🤺 击剑', `你 ${this.score} : ${this.enemy} 对手`, `先到 ${this.target} 分`);
        // 分数点
        for (let i = 0; i < this.target; i++) {
          circle(ctx, 160 - i * 16, 74, 5, i < this.score ? '#5eead4' : 'rgba(148,163,184,.28)');
          circle(ctx, 200 + i * 16, 74, 5, i < this.enemy ? '#fb7185' : 'rgba(148,163,184,.28)');
        }

        if (this.msgT > 0 && this.msg) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.msgT / 0.3);
          ctx.fillStyle = 'rgba(8,15,30,.66)'; rr(ctx, 86, 222, 188, 38, 19); ctx.fill();
          txt(ctx, this.msg, 180, 241, 17, '#f8fafc', 'center', 900);
          ctx.restore();
        }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    return G;
  }

  /* ================= 足球射门 ================= */
  function makeSoccer({ ctx, tip, finish }) {
    const G = {
      ended: false, phase: 'aim', shot: 1, maxShots: 5, goals: 0,
      drag: { active: false, sx: 0, sy: 0, x: 0, y: 0, tx: 180, ty: 170, power: 0, samples: [] },
      ballAnim: null, keeper: { x: 180, lean: 0, dive: 0, diveT: 0, saved: false, side: 0 },
      msg: '', msgT: 0, netRipple: 0, goalFlash: 0, particles: [], shake: 0, floatText: '', floatT: 0, timer: 0, keeperTimer: 0, keeperBias: 0, resultSaved: false,
      init() { this.resetAim(true); tip('按住往球门方向滑，松手射门；看门将偏向哪边，往空档打'); },
      resetAim(first) {
        this.phase = 'aim'; this.ballAnim = null; this.drag.active = false; this.drag.tx = 180; this.drag.ty = 170; this.drag.power = 0;
        this.keeper.x = 180; this.keeper.dive = 0; this.keeper.saved = false; this.keeper.side = 0;
        this.keeperTimer = 0.6; this.keeperBias = 0;
        if (!first) tip('下一球：看准门将站位，往空档滑射');
      },
      onDown(p) {
        if (this.phase !== 'aim') return;
        if (p.y < 70) return; // 避开顶部 HUD 区域
        this.drag.active = true; this.drag.sx = p.x; this.drag.sy = p.y; this.drag.x = p.x; this.drag.y = p.y;
        this.drag.tx = 180; this.drag.ty = 175; this.drag.power = 0; this.drag.samples = [[p.x, p.y]];
      },
      onMove(p, ptr) {
        if (this.phase !== 'aim' || !this.drag.active) return;
        const dx = p.x - this.drag.sx, dy = p.y - this.drag.sy;
        this.drag.x = p.x; this.drag.y = p.y;
        this.drag.tx = clamp(180 + dx * 1.3, 66, 294);
        this.drag.ty = clamp(209 + dy * 0.95, 126, 210);
        this.drag.power = clamp(Math.hypot(dx, dy) / 170, 0, 1);
        this.drag.samples = ptr.samples;
      },
      onUp(sw) {
        if (this.phase !== 'aim' || !this.drag.active) return;
        this.drag.active = false;
        if (sw.dy > -30 || sw.dist < 46) { tip('再往球门方向滑长一点，松手才算射门'); this.drag.tx = 180; this.drag.ty = 175; this.drag.power = 0; return; }
        const tx = clamp(180 + sw.dx * 1.3, 64, 296);
        const ty = clamp(209 + sw.dy * 0.95, 124, 210);
        const power = clamp(sw.dist / 190, 0.35, 1.15);
        this.phase = 'fly';
        // 根据门将站位计算扑救概率
        const targetSide = tx < 148 ? -1 : tx > 212 ? 1 : 0;
        const corner = Math.abs(tx - 180);
        let saveChance = 0.40;
        if (corner > 72) saveChance = 0.28;
        if (corner < 42) saveChance = 0.58;
        if (ty < 158 && corner > 72) saveChance = 0.2;
        if (power < 0.5) saveChance = 0.86;
        if (power > 0.88) saveChance -= 0.05;
        if (this.keeperBias !== 0) {
          if (targetSide === this.keeperBias) saveChance += 0.18;
          else if (targetSide === -this.keeperBias) saveChance -= 0.16;
        }
        saveChance = clamp(saveChance, 0.08, 0.92);
        const saved = Math.random() < saveChance;
        this.resultSaved = saved;
        this.keeper.saved = saved;
        this.keeper.side = targetSide;
        this.keeper.dive = saved ? (tx - 180) : (targetSide === 0 ? (Math.random() < 0.5 ? -70 : 70) : (targetSide > 0 ? rand(-75, -35) : rand(35, 75)));
        this.keeper.diveT = 0;
        const p0 = { x: 180, y: 446 }, p2 = { x: tx, y: ty };
        const p1 = { x: 180 + (tx - 180) * 0.45 + (Math.abs(sw.dx) > 30 ? Math.sign(sw.dx) * 18 : 0), y: 300 };
        this.ballAnim = { t: 0, dur: clamp(0.72 - power * 0.2, 0.46, 0.68), p0, p1, p2, saved, tx, ty, power, spin: sw.dx > 0 ? 1 : -1 };
        tip(saved ? '射门！' : '射门！');
      },
      resolveShot() {
        const b = this.ballAnim;
        if (this.resultSaved) {
          this.goals += 0; this.msg = '被扑出了！'; this.msgT = 1.05; this.shake = 5;
          this.floatText = '扑救！'; this.floatColor = '#fca5a5'; this.floatX = 180; this.floatY = 196; this.floatSize = 23; this.floatT = 0.95; this.floatMax = 0.95;
          burst(this.particles, b.tx, b.ty, 12, ['#fde68a', '#fff', '#93c5fd'], 140);
          this.phase = 'result'; this.timer = 1.15;
          tip('被门将扑出了，下一球试试打另一边');
        } else {
          this.goals += 1; this.msg = '进球啦！'; this.msgT = 1.05; this.netRipple = 1; this.goalFlash = 1;
          this.floatText = 'GOAL!'; this.floatColor = '#fde68a'; this.floatX = 180; this.floatY = 176; this.floatSize = 30; this.floatT = 1.0; this.floatMax = 1.0;
          burst(this.particles, b.tx, b.ty, 32, ['#fde68a', '#86efac', '#38bdf8', '#fff', '#fb7185'], 200);
          this.phase = 'result'; this.timer = 1.25;
          tip(`漂亮！球进了（${this.goals}/${this.shot}）`);
        }
      },
      nextShot() {
        this.shot += 1;
        if (this.shot > this.maxShots) {
          this.ended = true; const goals = this.goals;
          finish({
            scoreText: `${goals} / ${this.maxShots} 球`, recordValue: goals, won: goals >= 3,
            kcal: SPORTS.soccer.kcal,
            title: goals === 5 ? '金靴神射' : goals >= 4 ? '锋线杀手' : goals >= 2 ? '稳稳进球' : '再练练脚法',
            line: `5 次射门打进 ${goals} 球，门将都拦不住你的脚法`
          });
          return;
        }
        this.netRipple = 0; this.goalFlash = 0;
        this.resetAim(false);
      },
      update(dt) {
        if (this.floatT > 0) this.floatT -= dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
        if (this.netRipple > 0) this.netRipple = Math.max(0, this.netRipple - dt * 1.6);
        if (this.goalFlash > 0) this.goalFlash = Math.max(0, this.goalFlash - dt * 2.2);
        updateParticles(this.particles, dt);
        if (this.phase === 'aim') {
          // 门将左右缓慢移动，给玩家观察空档
          this.keeperTimer -= dt;
          if (this.keeperTimer <= 0) {
            this.keeperTimer = rand(1.15, 1.7);
            this.keeperBias = pick([-1, 0, 0, 1]);
          }
          const k = clamp(this.keeperBias, -1, 1);
          this.keeper.x += (180 + k * 34 - this.keeper.x) * Math.min(1, dt * 3.2);
          this.keeper.lean += (k * 0.35 - this.keeper.lean) * Math.min(1, dt * 4);
        }
        if (this.phase === 'fly' && this.ballAnim) {
          this.ballAnim.t += dt / this.ballAnim.dur;
          this.keeper.diveT = clamp(this.keeper.diveT + dt / 0.28, 0, 1);
          if (this.ballAnim.t >= 1) { this.ballAnim.t = 1; this.resolveShot(); }
        } else if (this.phase === 'result') {
          this.keeper.diveT = clamp(this.keeper.diveT + dt / 0.28, 0, 1);
          this.timer -= dt;
          if (this.timer <= 0) this.nextShot();
        }
      },
      drawGoal(c) {
        const gx = 54, gy = 116, gw = 252, gh = 112;
        // 门框后网
        c.save();
        c.fillStyle = 'rgba(226,232,240,.1)'; c.fillRect(gx, gy, gw, gh);
        const ripple = this.netRipple > 0 ? Math.sin(this.netRipple * Math.PI * 3) * 5 * this.netRipple : 0;
        c.strokeStyle = 'rgba(226,232,240,.34)'; c.lineWidth = 1.1;
        for (let i = 0; i <= 14; i++) {
          const x = gx + i * (gw / 14);
          c.beginPath(); c.moveTo(x, gy); c.quadraticCurveTo(x + ripple * (i / 14), gy + gh / 2, x + ripple, gy + gh); c.stroke();
        }
        for (let j = 0; j <= 8; j++) {
          const y = gy + j * (gh / 8);
          c.beginPath(); c.moveTo(gx, y); c.lineTo(gx + gw, y); c.stroke();
        }
        c.restore();
        // 门柱
        c.save(); c.lineCap = 'round'; c.strokeStyle = '#f8fafc'; c.lineWidth = 7;
        c.beginPath(); c.moveTo(gx, gy + gh); c.lineTo(gx, gy); c.lineTo(gx + gw, gy); c.lineTo(gx + gw, gy + gh); c.stroke();
        c.strokeStyle = 'rgba(148,163,184,.45)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(gx, gy + gh); c.lineTo(gx, gy); c.lineTo(gx + gw, gy); c.lineTo(gx + gw, gy + gh); c.stroke();
        c.restore();
      },
      drawKeeper(c) {
        const k = this.keeper;
        const dive = k.diveT > 0 ? k.dive * k.diveT : 0;
        const x = clampedK(k.x + dive, 84, 276);
        const rot = k.diveT > 0 ? (k.dive > 0 ? 1 : -1) * 0.9 * k.diveT : k.lean;
        c.save(); c.translate(x, 205); c.rotate(rot);
        // 影子
        c.save(); c.beginPath(); c.ellipse(0, 34, 28, 6, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill(); c.restore();
        // 腿
        c.strokeStyle = '#0f172a'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-8, 16); c.lineTo(-13, 32); c.stroke(); c.beginPath(); c.moveTo(8, 16); c.lineTo(13, 32); c.stroke();
        // 身体
        rr(c, -20, -14, 40, 36, 14); c.fillStyle = '#f59e0b'; c.fill();
        rr(c, -7, -2, 14, 14, 4); c.fillStyle = '#fde68a'; c.fill();
        // 手臂/手套
        c.strokeStyle = '#f59e0b'; c.lineWidth = 8;
        const armSpread = k.diveT > 0 ? 30 : 22;
        c.beginPath(); c.moveTo(-17, -8); c.lineTo(-17 - armSpread, -12 - (k.diveT > 0 ? 4 : 0)); c.stroke();
        c.beginPath(); c.moveTo(17, -8); c.lineTo(17 + armSpread, -12 - (k.diveT > 0 ? 4 : 0)); c.stroke();
        circle(c, -17 - armSpread, -13, 7.5, '#f8fafc', '#cbd5e1', 1.5);
        circle(c, 17 + armSpread, -13, 7.5, '#f8fafc', '#cbd5e1', 1.5);
        // 头
        circle(c, 0, -30, 15, '#f5c9a8', '#d9a37d', 1.4);
        c.fillStyle = '#1f2937'; c.beginPath(); c.arc(0, -33, 15.5, Math.PI, Math.PI * 2.05); c.fill();
        // 眼睛
        circle(c, -5, -29, 2, '#0f172a'); circle(c, 5, -29, 2, '#0f172a');
        c.restore();
      },
      drawBall(c, x, y, r, rot) {
        c.save(); c.translate(x, y); c.rotate(rot || 0);
        // 影子
        c.save(); c.beginPath(); c.ellipse(0, r * 0.95, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.22)'; c.fill(); c.restore();
        const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r * 1.1);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f1f5f9'); g.addColorStop(1, '#cbd5e1');
        circle(c, 0, 0, r, g, '#64748b', 1.5);
        // 五边形
        c.fillStyle = '#0f172a';
        const ang = -Math.PI / 2;
        c.beginPath();
        for (let i = 0; i < 5; i++) { const a = ang + i * Math.PI * 2 / 5; const px = Math.cos(a) * r * 0.34, py = Math.sin(a) * r * 0.34; i ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.closePath(); c.fill();
        for (let i = 0; i < 5; i++) {
          const a = ang + Math.PI / 5 + i * Math.PI * 2 / 5;
          c.beginPath(); c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); c.strokeStyle = 'rgba(15,23,42,.5)'; c.lineWidth = Math.max(1.2, r * 0.12); c.stroke();
        }
        c.restore();
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.25) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        // 夜空球场背景
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#081b2e'); bg.addColorStop(0.4, '#0e3b4f'); bg.addColorStop(0.44, '#177a56'); bg.addColorStop(1, '#0b4d3a');
        ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
        // 看台灯
        ctx.save(); ctx.globalAlpha = 0.4;
        for (let i = 0; i < 34; i++) { const x = (i * 47 + 13) % W; const y = 74 + (i * 19) % 32; circle(ctx, x, y, 2 + i % 2, ['#fde68a', '#93c5fd', '#fca5a5', '#fff'][i % 4]); }
        ctx.restore();
        // 球场条纹
        for (let i = 0; i < 5; i++) {
          const y0 = 230 + i * 62; const y1 = y0 + 62;
          ctx.fillStyle = i % 2 ? 'rgba(8,90,60,.32)' : 'rgba(24,130,88,.22)';
          ctx.fillRect(-10, y0, W + 20, y1 - y0);
        }
        // 禁区线
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(30, 224); ctx.lineTo(330, 224); ctx.lineTo(372, 520); ctx.lineTo(-12, 520); ctx.closePath(); ctx.stroke();
        ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(180, 292, 78, 26, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // 球门灯光
        ctx.save(); if (this.goalFlash > 0) { ctx.globalAlpha = this.goalFlash * 0.45; ctx.fillStyle = '#fef08a'; ctx.fillRect(54, 116, 252, 112); } ctx.restore();
        this.drawGoal(ctx);
        this.drawKeeper(ctx);

        // 瞄准线
        if (this.phase === 'aim' && this.drag.active) {
          const tx = this.drag.tx, ty = this.drag.ty;
          const p0 = { x: 180, y: 446 }, p1 = { x: 180 + (tx - 180) * 0.45, y: 300 }, p2 = { x: tx, y: ty };
          ctx.save(); ctx.setLineDash([4, 8]); ctx.strokeStyle = 'rgba(253,230,138,.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y - 12);
          ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y); ctx.stroke(); ctx.restore();
          circle(ctx, tx, ty, 12, null, '#fde68a', 2.6); circle(ctx, tx, ty, 3.4, '#fde68a');
          hline(ctx, tx - 17, ty, tx + 17, ty, 'rgba(253,230,138,.9)', 1.6);
          hline(ctx, tx, ty - 17, tx, ty + 17, 'rgba(253,230,138,.9)', 1.6);
          // 力量条
          const p = this.drag.power;
          rr(ctx, 318, 356, 12, 104, 6); ctx.fillStyle = 'rgba(8,15,30,.55)'; ctx.fill();
          const h = Math.max(4, p * 96);
          const pg = ctx.createLinearGradient(0, 460, 0, 356); pg.addColorStop(0, '#4ade80'); pg.addColorStop(0.6, '#fbbf24'); pg.addColorStop(1, '#f87171');
          rr(ctx, 321, 457 - h, 6, h, 3); ctx.fillStyle = pg; ctx.fill();
          txt(ctx, '力量', 324, 474, 9, '#cbd5e1', 'center', 700);
          drawSwipeTrail(ctx, this.drag.samples, '#fde68a');
        }

        // 球：待射 / 飞行
        if (this.ballAnim) {
          const b = this.ballAnim;
          const t = clamp(b.t, 0, 1);
          const pos = qpt(b.p0, b.p1, b.p2, t);
          // 拖尾
          for (let i = 1; i <= 4; i++) {
            const tp = qpt(b.p0, b.p1, b.p2, Math.max(0, t - i * 0.05));
            circle(ctx, tp.x, tp.y, 15 * (1 - i * 0.18), `rgba(255,255,255,${0.14 - i * 0.03})`);
          }
          this.drawBall(ctx, pos.x, pos.y, 15 - t * 4, t * 14 * b.spin);
          // 扑救手套闪光
          if (b.saved && t > 0.78) { ctx.save(); ctx.globalAlpha = 0.5; circle(ctx, pos.x, pos.y, 26, 'rgba(253,230,138,.45)'); ctx.restore(); }
        } else if (this.phase === 'aim') {
          this.drawBall(ctx, 180, 446, 16, 0);
          if (!this.drag.active) {
            ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(Date.now() / 360) * 0.22;
            drawDirArrow(ctx, 'up', 180, 492, 11, '#fde68a'); ctx.restore();
          }
        }
        drawParticles(ctx, this.particles);

        // 顶部计分
        drawTopHud(ctx, '⚽ 足球射门', `第 ${Math.min(this.maxShots, this.shot)}/${this.maxShots} 球`, `进球 ${this.goals}`);
        // 门将站位提示
        if (this.phase === 'aim') {
          const sideTxt = this.keeperBias < 0 ? '门将偏左，试试右边' : this.keeperBias > 0 ? '门将偏右，试试左边' : '门将站在中间';
          if (this.keeperTimer < 0.8) txt(ctx, sideTxt, 180, 246, 11, 'rgba(226,232,240,.62)', 'center', 700);
        }

        if (this.msgT > 0 && this.msg) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.msgT / 0.3);
          ctx.fillStyle = 'rgba(8,15,30,.66)'; rr(ctx, 92, 232, 176, 38, 19); ctx.fill();
          txt(ctx, this.msg, 180, 251, 17, '#f8fafc', 'center', 900);
          ctx.restore();
        }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    const clampedK = (v, a, b) => Math.max(a, Math.min(b, v));
    return G;
  }

  /* ================= 事件委托 ================= */
  function bind() {
    const el = app(); if (!el || el.__spBound) return;
    el.__spBound = true;
    el.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-sp-tab]');
      if (tab) {
        if (ui.view !== 'list') { stopGame(); ui.view = 'list'; }
        ui.tab = tab.dataset.spTab === 'records' ? 'records' : 'home';
        render(); return;
      }
      const btn = e.target.closest('[data-sp-action]');
      if (!btn) return;
      const act = btn.dataset.spAction;
      if (act === 'close') {
        stopGame(); try { if (host.closeAllApps) host.closeAllApps(); } catch (err) {}
        return;
      }
      if (act === 'play') { startSport(btn.dataset.sport); return; }
      if (act === 'random') {
        const s = st(); const sp = ensureSport(s);
        const pool = SPORT_ORDER.filter((id) => sp.best[id] == null);
        startSport(pool.length ? pick(pool) : pick(SPORT_ORDER)); return;
      }
      if (act === 'leave-game') { leaveGameToList(); return; }
      if (act === 'again') { const id = ui.sportId; startSport(id); return; }
      if (act === 'to-home') { leaveGameToList(); return; }
    });
    window.addEventListener('blur', () => { if (game) game.drag && (game.drag.active = false); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game && game.drag) game.drag.active = false;
    });
  }

  window.renderSportApp = function () { onOpen(); };
  function onOpen() { bind(); openSport(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { bind(); });
  else bind();
})();