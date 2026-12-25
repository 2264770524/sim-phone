/* ============================================================
   雄英训练 · 英雄科手势训练模拟（障碍冲刺 / 救援行动 / 个性对决 / 体测投掷）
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
  const COURSES = {
    obstacle: { id: 'obstacle', name: '障碍冲刺', icon: '🏃', type: '体术', attr: 'fitness', tutor: '饭田天哉', tag: '上滑跳 · 下滑铲 · 左右变道', desc: '从下方按住滑动：上滑跳过矮栏，下滑铲过低杆，左右滑变换跑道。', color: '#fb923c', grad: 'linear-gradient(135deg,#fb923c,#c2410c)', kcal: 48, quote: '速度不是一切，但节奏和判断决定差距。' },
    rescue: { id: 'rescue', name: '救援行动', icon: '🛟', type: '救助', attr: 'rescue', tutor: '13号', tag: '拖动准星 · 松手抛绳', desc: '按住拖动准星，对准被困者后松手抛出救援绳。看准再出手！', color: '#2dd4bf', grad: 'linear-gradient(135deg,#2dd4bf,#0f766e)', kcal: 40, quote: '救援不是比谁快，而是每一次都把绳子送到需要的人手里。' },
    duel: { id: 'duel', name: '个性对决', icon: '💥', type: '战斗', attr: 'combat', tutor: '爆豪胜己', tag: '看准方向闪避 · 快速反击', desc: '看准爆豪的出手方向滑动闪避，闪开后马上往任意方向快滑反击。', color: '#f43f5e', grad: 'linear-gradient(135deg,#fb7185,#be123c)', kcal: 44, quote: '别光挨打，看准了再躲，找空档打回来。' },
    throw: { id: 'throw', name: '体测投掷', icon: '🥎', type: '力量', attr: 'power', tutor: '相泽消太', tag: '上滑蓄力 · 控好方向', desc: '从下方按住往正上方滑，滑到绿区松手。太长会用力过猛，太偏会甩出去。', color: '#facc15', grad: 'linear-gradient(135deg,#fde047,#ca8a04)', kcal: 30, quote: '力气别浪费在表情上，角度和力度都算清楚。' }
  };
  const COURSE_ORDER = ['obstacle', 'rescue', 'duel', 'throw'];
  const ATTRS = [
    { key: 'fitness', name: '体术', icon: '🏃', color: '#fb923c' },
    { key: 'rescue', name: '救助', icon: '🛟', color: '#2dd4bf' },
    { key: 'combat', name: '战斗', icon: '💥', color: '#fb7185' },
    { key: 'power', name: '力量', icon: '🥎', color: '#facc15' }
  ];
  const RANK_STEPS = [
    { min: 0, code: 'E', name: '见习训练生', color: '#94a3b8' },
    { min: 15, code: 'D', name: '基础训练生', color: '#38bdf8' },
    { min: 35, code: 'C', name: '英雄科训练生', color: '#34d399' },
    { min: 55, code: 'B', name: '精英训练生', color: '#fbbf24' },
    { min: 75, code: 'A', name: '王牌候补', color: '#fb923c' },
    { min: 90, code: 'S', name: '首席训练生', color: '#f43f5e' }
  ];

  /* ================= 存档 ================= */
  function freshSport() {
    return { version: 2, best: {}, bestDetail: {}, plays: {}, sessions: 0, calories: 0, lastDay: '', streak: 0, bestStreak: 0, daily: { day: '', games: 0, target: 2, done: false }, history: [] };
  }
  function ensureSport(s) {
    if (!s) return null;
    if (!s.sport || typeof s.sport !== 'object') s.sport = freshSport();
    if (s.sport.version !== 2) {
      const old = s.sport;
      const keep = {
        sessions: Number.isFinite(old.sessions) ? old.sessions : 0,
        lastDay: typeof old.lastDay === 'string' ? old.lastDay : '',
        streak: Number.isFinite(old.streak) ? old.streak : 0,
        bestStreak: Number.isFinite(old.bestStreak) ? old.bestStreak : 0,
        calories: Number.isFinite(old.calories) ? old.calories : 0
      };
      s.sport = Object.assign(freshSport(), keep);
    }
    const sp = s.sport;
    if (!sp.best || typeof sp.best !== 'object') sp.best = {};
    if (!sp.bestDetail || typeof sp.bestDetail !== 'object') sp.bestDetail = {};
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
  function attrsOf(sp) {
    const best = (sp && sp.best) || {};
    return { fitness: best.obstacle || 0, rescue: best.rescue || 0, combat: best.duel || 0, power: best.throw || 0 };
  }
  function rankInfo(sp) {
    const attrs = attrsOf(sp);
    const avg = ATTRS.reduce((a, x) => a + (attrs[x.key] || 0), 0) / 4;
    let idx = 0;
    for (let i = 0; i < RANK_STEPS.length; i++) if (avg >= RANK_STEPS[i].min) idx = i;
    const cur = RANK_STEPS[idx], next = RANK_STEPS[idx + 1] || null;
    return { attrs, avg, code: cur.code, name: cur.name, color: cur.color, min: cur.min, next, pct: next ? clamp((avg - cur.min) / (next.min - cur.min) * 100, 0, 100) : 100, gap: next ? Math.ceil(next.min - avg) : 0 };
  }
  function gradeOf(r) { r = Number(r) || 0; return r >= 90 ? 'S' : r >= 78 ? 'A' : r >= 62 ? 'B' : r >= 45 ? 'C' : r >= 28 ? 'D' : 'E'; }
  function gradeColor(g) { return g === 'S' ? '#f43f5e' : g === 'A' ? '#fb923c' : g === 'B' ? '#fbbf24' : g === 'C' ? '#34d399' : g === 'D' ? '#38bdf8' : '#94a3b8'; }
  function recordSession(id, res) {
    const s = st(); const sp = ensureSport(s); if (!sp) return {};
    const c = COURSES[id];
    const today = todayKey();
    if (sp.daily.day !== today) sp.daily = { day: today, games: 0, target: sp.daily.target || 2, done: false };
    const beforeCode = rankInfo(sp).code;
    const rating = clamp(Math.round(Number(res.rating) || 0), 0, 100);
    sp.sessions += 1;
    sp.plays[id] = (sp.plays[id] || 0) + 1;
    sp.calories = Math.round((sp.calories + (res.kcal || c.kcal || 30)) * 10) / 10;
    if (sp.best[id] == null || rating > sp.best[id]) { sp.best[id] = rating; sp.bestDetail[id] = res.bestDetail || ''; }
    sp.daily.games += 1;
    let firstDone = false;
    if (!sp.daily.done && sp.daily.games >= sp.daily.target) { sp.daily.done = true; firstDone = true; }
    if (sp.lastDay !== today) {
      sp.streak = (sp.lastDay === ydayKey()) ? (sp.streak + 1) : 1;
      sp.bestStreak = Math.max(sp.bestStreak || 0, sp.streak);
      sp.lastDay = today;
    }
    sp.history.unshift({ sport: id, score: res.scoreText || '', rating, title: res.title || '', detail: res.bestDetail || '', day: today, time: nowHM() });
    sp.history = sp.history.slice(0, 40);
    try {
      if (s && s.stats) {
        s.stats.mood = clamp((Number(s.stats.mood) || 60) + (firstDone ? 4 : 2), 0, 100);
        s.stats.energy = clamp((Number(s.stats.energy) || 60) - 3, 0, 100);
      }
      if (host.updateStatsUI) host.updateStatsUI();
    } catch (e) {}
    save();
    if (firstDone) setTimeout(() => toast('今日训练达标啦，感觉像被教官夸了一句 🎉', 2600), 350);
    const afterCode = rankInfo(sp).code;
    return { daily: sp.daily, best: sp.best[id], firstDone, streak: sp.streak, rankUp: afterCode !== beforeCode ? `${beforeCode} → ${afterCode}` : '' };
  }
  function achievementsOf(sp) {
    const best = sp.best || {}; const attrs = attrsOf(sp); const r = rankInfo(sp);
    return [
      { id: 'first', icon: '🎓', name: '第一步', desc: '完成第一次训练', got: sp.sessions >= 1 },
      { id: 'fitness', icon: '🏃', name: '疾风步伐', desc: '障碍冲刺评分达到 60', got: (best.obstacle || 0) >= 60 },
      { id: 'rescue', icon: '🛟', name: '救援先锋', desc: '救援行动评分达到 60', got: (best.rescue || 0) >= 60 },
      { id: 'duel', icon: '💥', name: '赢下模拟战', desc: '在个性对决中击败爆豪', got: (best.duel || 0) >= 78 },
      { id: 'power', icon: '🥎', name: '怪力投掷手', desc: '体测投掷评分达到 80', got: (best.throw || 0) >= 80 },
      { id: 'all', icon: '🧭', name: '全能训练生', desc: '四项训练都留下成绩', got: COURSE_ORDER.every((id) => (best[id] || 0) > 0) },
      { id: 'streak', icon: '🔥', name: '三日不辍', desc: '连续训练 3 天', got: (sp.bestStreak || 0) >= 3 },
      { id: 'ace', icon: '⭐', name: '王牌候补', desc: '综合评级达到 B 以上', got: r.avg >= 55 }
    ];
  }

  /* ================= 图标（卡片自绘 SVG） ================= */
  function miniIcon(id) {
    if (id === 'obstacle') return `<svg viewBox="0 0 90 90" aria-hidden="true"><g stroke="#7c2d12" stroke-width="2" opacity=".5"><path d="M14 82L36 30M76 82L54 30M45 82V30"/></g><g><rect x="16" y="56" width="26" height="6" rx="3" fill="#fff"/><rect x="20" y="56" width="7" height="6" fill="#dc2626"/><rect x="31" y="56" width="6" height="6" fill="#dc2626"/><rect x="16" y="62" width="4" height="10" fill="#7c2d12"/><rect x="38" y="62" width="4" height="10" fill="#7c2d12"/></g><g><rect x="50" y="44" width="26" height="6" rx="3" fill="#fef3c7"/><rect x="54" y="44" width="7" height="6" fill="#dc2626"/><rect x="65" y="44" width="6" height="6" fill="#dc2626"/><rect x="50" y="50" width="4" height="10" fill="#7c2d12"/><rect x="72" y="50" width="4" height="10" fill="#7c2d12"/></g><path d="M45 22l-9 10h6v9h6v-9h6z" fill="#fef08a" stroke="#f59e0b" stroke-width="1.5"/><g stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"><path d="M16 28h10M10 36h9M68 30h10"/></g></svg>`;
    if (id === 'rescue') return `<svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="43" r="25" fill="#fff7ed" stroke="#7c2d12" stroke-width="3"/><path d="M45 18a25 25 0 0 1 25 25h-11a14 14 0 0 0-14-14z" fill="#dc2626"/><path d="M45 68a25 25 0 0 1-25-25h11a14 14 0 0 0 14 14z" fill="#dc2626"/><circle cx="45" cy="43" r="10" fill="#fb923c" stroke="#fff" stroke-width="2"/><path d="M10 66c10 8 22 8 30 2M80 58c-5 9-11 13-19 15" fill="none" stroke="#fde68a" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 4"/></svg>`;
    if (id === 'duel') return `<svg viewBox="0 0 90 90" aria-hidden="true"><path d="M45 12l9 16 18-6-6 18 16 10-16 9 7 18-19-5-9 17-10-17-18 6 6-18L5 50l18-9-7-18 18 6z" fill="#fb923c" stroke="#7c2d12" stroke-width="2"/><path d="M45 26l6 11 12-4-4 12 11 7-11 6 4 12-12-4-6 12-7-12-12 4 4-12-11-6 11-7-4-12 12 4z" fill="#fde047"/><circle cx="45" cy="50" r="8" fill="#fff" stroke="#dc2626" stroke-width="3"/><g stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M16 20l7 8M74 20l-7 8M15 75l8-7M75 75l-8-7"/></g></svg>`;
    return `<svg viewBox="0 0 90 90" aria-hidden="true"><path d="M14 78C30 22 62 14 78 22" fill="none" stroke="#fff7ed" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 5" opacity=".9"/><g transform="translate(22 62)"><circle cx="0" cy="0" r="15" fill="#fff" stroke="#a16207" stroke-width="2"/><path d="M-7 -10c4 5 3 9-2 12M4 -12c4 5 3 11-2 14" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round"/></g><g transform="translate(68 28)" opacity=".95"><circle r="15" fill="none" stroke="#fef3c7" stroke-width="3"/><circle r="9" fill="none" stroke="#fde68a" stroke-width="2.5"/><circle r="3.5" fill="#fef08a"/></g><g stroke="#fef08a" stroke-width="3" stroke-linecap="round"><path d="M68 8v-6M86 28h5M80 15l5-5M56 14l-5-5"/></g></svg>`;
  }

  /* ================= UI 状态与渲染 ================= */
  let ui = { tab: 'home', view: 'list', courseId: null, result: null };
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
    else if (ui.tab === 'archive') body = archiveHtml(sp);
    else body = homeHtml(sp);
    const sub = ui.view === 'game' && game ? '训练中 · 跟着教官的节奏' : ui.view === 'result' ? '训练结束 · 听教官点评' : ui.tab === 'archive' ? '训练档案' : '英雄科 · 每日训练计划';
    el.innerHTML = `<div class="sp-shell">
      <div class="sp-top">
        <button class="sp-back" data-sp-action="close" aria-label="返回桌面">←</button>
        <div class="sp-head"><div class="sp-head-title"><span class="sp-logo">H</span> 雄英训练</div><div class="sp-head-sub">${esc(sub)}</div></div>
        <div class="sp-top-streak">🔥 ${sp.streak || 0} 天</div>
      </div>
      <div class="sp-content">${body}</div>
      ${ui.view === 'list' ? `<nav class="sp-tabs">
        <button class="sp-tab ${ui.tab === 'home' ? 'active' : ''}" data-sp-tab="home"><i>🏃</i><span>训练</span></button>
        <button class="sp-tab ${ui.tab === 'archive' ? 'active' : ''}" data-sp-tab="archive"><i>📁</i><span>档案</span></button>
      </nav>` : ''}
    </div>`;
  }
  function openSport() {
    const s = st(); if (!s) return;
    ensureSport(s);
    stopGame(); ui.view = 'list'; ui.result = null; ui.tab = 'home';
    render();
  }

  function homeHtml(sp) {
    const daily = sp.daily;
    const r = rankInfo(sp);
    const pct = Math.min(100, Math.round(daily.games / Math.max(1, daily.target) * 100));
    const attrCells = ATTRS.map((a) => {
      const v = Math.round(r.attrs[a.key] || 0);
      return `<div class="sp-attr"><div class="sp-attr-top"><span>${a.icon} ${a.name}</span><b>${v || '—'}</b></div><div class="sp-attr-bar"><i style="width:${v}%;background:${a.color}"></i></div></div>`;
    }).join('');
    const cards = COURSE_ORDER.map((id) => {
      const d = COURSES[id]; const best = sp.best[id];
      const g = gradeOf(best || 0);
      return `<button class="sp-card" data-sp-action="play" data-sport="${id}" style="--sp-c:${d.color}">
        <div class="sp-card-art" style="background:${d.grad}">${miniIcon(id)}<span class="sp-card-type">${d.type}</span></div>
        <div class="sp-card-name">${esc(d.name)}</div>
        <div class="sp-card-tag">${esc(d.tag)}</div>
        <div class="sp-card-foot"><span class="sp-card-tutor">${esc(d.tutor)}</span><span class="sp-card-best" style="${best != null ? `color:${gradeColor(g)}` : ''}">${best != null ? `${best} 分 · ${g}` : '未训练'}</span></div>
      </button>`;
    }).join('');
    const hist = (sp.history || []).slice(0, 3).map((h) => histRow(h)).join('') || '<div class="sp-empty">还没有训练记录，挑一项训练开始吧。</div>';
    return `<div class="sp-page">
      <div class="sp-hero">
        <div class="sp-hero-glow"></div>
        <div class="sp-hero-top">
          <div class="sp-rank-badge" style="--rk:${r.color}">${esc(r.code)}</div>
          <div class="sp-hero-info">
            <div class="sp-hero-kicker">雄英训练档案 · 综合评级</div>
            <div class="sp-hero-rank">${esc(r.code)} · ${esc(r.name)}</div>
            <div class="sp-hero-next">${r.next ? `距离 ${r.next.name} 还差 ${r.gap} 分` : '已站在训练生顶端'}</div>
          </div>
        </div>
        <div class="sp-progress rk"><i style="width:${r.pct}%;background:${r.color}"></i></div>
        <div class="sp-attr-grid">${attrCells}</div>
        <div class="sp-daily-row">
          <div class="sp-daily-info"><b>今日训练</b><span>${daily.done ? '已达标 🎉' : `${Math.min(daily.games, daily.target)} / ${daily.target} 项`}</span></div>
          <button class="sp-hero-btn" data-sp-action="random">🎲 随机安排</button>
        </div>
        <div class="sp-progress"><i style="width:${pct}%"></i></div>
        <div class="sp-hero-meta">累计训练 ${sp.sessions} 次 · 消耗约 ${Math.round(sp.calories || 0)} 千卡</div>
      </div>
      <div class="sp-sec-title"><span>训练项目</span><small>像 Switch 运动一样动手势</small></div>
      <div class="sp-grid">${cards}</div>
      <div class="sp-sec-title"><span>最近训练</span></div>
      <div class="sp-panel sp-hist">${hist}</div>
    </div>`;
  }

  function histRow(h) {
    const d = COURSES[h.sport] || { name: '训练', icon: '🏅', grad: 'linear-gradient(135deg,#94a3b8,#64748b)' };
    const g = gradeOf(h.rating || h.value || 0);
    return `<div class="sp-hist-row"><span class="sp-hist-ico" style="background:${d.grad}">${d.icon}</span><div class="sp-hist-main"><div class="sp-hist-name">${esc(d.name)} · ${esc(h.title || '')}</div><div class="sp-hist-sub">${esc(h.day)} ${esc(h.time || '')}${h.score ? ` · ${esc(h.score)}` : ''}</div></div><span class="sp-score-pill" style="color:${gradeColor(g)};border-color:${gradeColor(g)}55">${Number(h.rating || h.value) || 0} 分</span></div>`;
  }

  function archiveHtml(sp) {
    const r = rankInfo(sp);
    const attrRows = ATTRS.map((a) => {
      const v = Math.round(r.attrs[a.key] || 0); const g = gradeOf(v);
      return `<div class="sp-attrrow"><span class="sp-attrrow-ico" style="background:${a.color}">${a.icon}</span><div class="sp-attrrow-main"><div class="sp-attrrow-top"><b>${a.name}</b><span>${v ? `评分 ${v}` : '尚未训练'}</span></div><div class="sp-attr-bar big"><i style="width:${v}%;background:${a.color}"></i></div></div><em style="color:${v ? gradeColor(g) : '#64748b'}">${v ? g : '—'}</em></div>`;
    }).join('');
    const badges = achievementsOf(sp).map((b) => `<div class="sp-badge ${b.got ? 'got' : ''}"><div class="sp-badge-ico">${b.icon}</div><div class="sp-badge-name">${esc(b.name)}</div><div class="sp-badge-desc">${esc(b.desc)}</div></div>`).join('');
    const bestRows = COURSE_ORDER.map((id) => {
      const d = COURSES[id]; const b = sp.best[id]; const g = gradeOf(b || 0);
      return `<div class="sp-rec-row"><span class="sp-rec-ico" style="background:${d.grad}">${d.icon}</span><div class="sp-rec-main"><div class="sp-rec-name">${esc(d.name)} · <small>${d.type}训练</small></div><div class="sp-rec-sub">${sp.bestDetail[id] ? esc(sp.bestDetail[id]) : `练过 ${sp.plays[id] || 0} 次`}</div></div><div class="sp-rec-val" style="${b != null ? `color:${gradeColor(g)}` : ''}">${b != null ? `${b} <small>分</small>` : '—'}</div></div>`;
    }).join('');
    const hist = (sp.history || []).map((h) => histRow(h)).join('') || '<div class="sp-empty">还没有记录，去练一局吧。</div>';
    const tip = pick([
      '障碍冲刺：先看障碍种类再动，矮栏上滑、低杆下滑、箱子就换道。',
      '救援行动：准星移到被困者身上再松手，靠得越准分越高。',
      '个性对决：看准上方箭头再滑，闪开以后要快，别给爆豪喘气的机会。',
      '体测投掷：往正上方滑到绿色发力区，太长会滑手，左右偏了会歪。',
      '每天练 2 项就达标，四项轮着练综合评级涨得更快。',
      '精力太低的时候别硬练，先去吃点东西休息一下。'
    ]);
    return `<div class="sp-page">
      <div class="sp-profile">
        <div class="sp-rank-badge big" style="--rk:${r.color}">${esc(r.code)}</div>
        <div class="sp-profile-info">
          <div class="sp-profile-kicker">英雄科训练档案</div>
          <div class="sp-profile-name">${esc(r.code)} · ${esc(r.name)}</div>
          <div class="sp-profile-sub">综合评分 ${Math.round(r.avg)} / 100 · 累计训练 ${sp.sessions} 次</div>
        </div>
      </div>
      <div class="sp-panel"><div class="sp-panel-title">📊 能力面板</div>${attrRows}</div>
      <div class="sp-panel"><div class="sp-panel-title">🎖 训练徽章 <small>${achievementsOf(sp).filter((b) => b.got).length}/${achievementsOf(sp).length}</small></div><div class="sp-badges">${badges}</div></div>
      <div class="sp-panel"><div class="sp-panel-title">🏆 各项最佳</div>${bestRows}</div>
      <div class="sp-panel"><div class="sp-panel-title">📒 训练记录</div>${hist}</div>
      <div class="sp-tipcard"><b>💡 教官叮嘱</b><span>${esc(tip)}</span></div>
    </div>`;
  }

  function gameHtml() {
    const d = COURSES[ui.courseId] || COURSES.obstacle;
    return `<div class="sp-game">
      <div class="sp-game-top">
        <button class="sp-game-back" data-sp-action="leave-game">← 返回</button>
        <div class="sp-game-name">${d.icon} ${esc(d.name)} <span class="sp-game-type">${esc(d.type)}</span></div>
        <div class="sp-game-live">● 训练中</div>
      </div>
      <div class="sp-stage-wrap">
        <canvas id="sp-canvas" width="${W * 2}" height="${H * 2}" aria-label="${esc(d.name)}"></canvas>
      </div>
      <div class="sp-game-tip" id="sp-game-tip">${esc(d.desc)}</div>
    </div>`;
  }

  function resultHtml() {
    const r = ui.result || {}; const d = COURSES[r.sportId] || { icon: '🏅', name: '训练', type: '英雄' };
    const g = gradeOf(r.rating || 0);
    return `<div class="sp-result-wrap">
      <div class="sp-result-card">
        <div class="sp-result-medal">${r.won ? '🏅' : '💪'}</div>
        <div class="sp-result-sport">${d.icon} ${esc(d.name)} · ${esc(d.type)}训练</div>
        <div class="sp-result-title">${esc(r.title || '训练完成')}</div>
        <div class="sp-result-score">${esc(r.scoreText || '')}</div>
        <div class="sp-result-line">${esc(r.line || '')}</div>
        <div class="sp-result-rating">本项评分 <b style="color:${gradeColor(g)}">${r.rating || 0}</b> <span style="border-color:${gradeColor(g)};color:${gradeColor(g)}">${g}</span>${r.rankUp ? `<em>综合评级提升 ${esc(r.rankUp)}</em>` : ''}</div>
        <div class="sp-result-best">本项最佳：${r.best != null ? `${r.best} 分` : '—'}</div>
        <div class="sp-result-daily">今日训练 ${r.daily ? Math.min(r.daily.games, r.daily.target) : 1}/${r.daily ? r.daily.target : 2} 项${r.daily && r.daily.done ? ' · 今日已达标 🎉' : ''}</div>
        <div class="sp-result-quote">「${esc(r.quote || d.quote || '')}」<span>—— ${esc(r.quoteBy || d.tutor || '教官')}</span></div>
        <div class="sp-result-btns">
          <button class="sp-btn primary" data-sp-action="again">再练一次</button>
          <button class="sp-btn ghost" data-sp-action="to-home">返回列表</button>
        </div>
      </div>
    </div>`;
  }

  function finishGame(res) {
    if (!game) return;
    const courseId = ui.courseId;
    stopGame();
    const rec = recordSession(courseId, res) || {};
    ui.view = 'result';
    ui.result = { ...res, sportId: courseId, best: rec.best, daily: rec.daily, rankUp: rec.rankUp };
    render();
  }
  function startCourse(id) {
    if (!COURSES[id]) return;
    stopGame();
    ui.courseId = id; ui.view = 'game'; ui.result = null;
    render();
    const cv = document.getElementById('sp-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const tipEl = document.getElementById('sp-game-tip');
    const tip = (text, tone) => { if (tipEl) { tipEl.textContent = text; tipEl.dataset.tone = tone || ''; } };
    const factory = { obstacle: makeObstacle, rescue: makeRescue, duel: makeDuel, throw: makeThrow }[id];
    if (!factory) return;
    game = factory({ cv, ctx, tip, finish: finishGame });
    if (window.__SPORT_DEBUG__) { window.__spGame = game; window.__spUi = ui; }
    bindCanvas(cv, game);
    game.init();
    startLoop();
  }
  function leaveGameToList() {
    stopGame(); ui.view = 'list'; ui.tab = 'home'; render();
  }

  /* ================= 画布公共工具 ================= */
  function rr(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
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
    rr(ctx, 10, 10, 340, 46, 15); ctx.fillStyle = 'rgba(7,12,24,.62)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.stroke();
    txt(ctx, title, 24, 33, 13.5, '#f8fafc', 'left', 800);
    if (mid) txt(ctx, mid, 186, 33, 12.5, '#fde68a', 'center', 800);
    if (right) txt(ctx, right, 336, 33, 12.5, '#e2e8f0', 'right', 800);
    ctx.restore();
  }
  function timeBar(ctx, pct, color) {
    ctx.save();
    rr(ctx, 18, 63, 324, 5, 2.5); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    rr(ctx, 18, 63, Math.max(0, 324 * clamp(pct, 0, 1)), 5, 2.5); ctx.fillStyle = color || '#fbbf24'; ctx.fill();
    ctx.restore();
  }
  function arrowHead(ctx, x, y, ang, size, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.65); ctx.lineTo(-size * 0.35, 0); ctx.lineTo(-size * 0.7, size * 0.65); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawDirArrow(ctx, dir, cx, cy, s, color) {
    const ang = dir === 'up' ? -Math.PI / 2 : dir === 'left' ? Math.PI : dir === 'right' ? 0 : Math.PI / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = color || '#fde68a';
    ctx.beginPath();
    ctx.moveTo(s, 0); ctx.lineTo(-s * 0.15, -s * 0.78); ctx.lineTo(-s * 0.15, -s * 0.28);
    ctx.lineTo(-s * 0.9, -s * 0.28); ctx.lineTo(-s * 0.9, s * 0.28); ctx.lineTo(-s * 0.15, s * 0.28);
    ctx.lineTo(-s * 0.15, s * 0.78); ctx.closePath(); ctx.fill();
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
  function dirOf(dx, dy) {
    if (Math.hypot(dx, dy) < 18) return 'tap';
    return Math.abs(dx) > Math.abs(dy) * 1.15 ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'up' : 'down');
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
      ptr = { id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, t0: performance.now(), samples: [[p.x, p.y]], __act: false };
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
      const sw = { sx: ptr.sx, sy: ptr.sy, ex: p.x, ey: p.y, dx, dy, dist, dt, speed: dist / dt, dir: dirOf(dx, dy), samples: ptr.samples.slice() };
      const cur = ptr; ptr = null;
      if (gm && !gm.ended && !cancelled && gm.onUp) gm.onUp(sw, cur);
    };
    cv.addEventListener('pointerup', (e) => { e.preventDefault(); finishPtr(e, false); });
    cv.addEventListener('pointercancel', (e) => finishPtr(e, true));
  }

  /* ================= 1. 障碍冲刺（体术） ================= */
  function makeObstacle({ ctx, tip, finish }) {
    const LANE_X = [108, 180, 252];
    const PLAYER_Y = 432;
    const G = {
      ended: false, phase: 'run', lane: 1, drawLane: 1, timeLeft: 32, elapsed: 0,
      jumpT: 0, jumpDur: 0.62, slideT: 0, slideDur: 0.5, stumbleT: 0, flashT: 0, shake: 0,
      obs: [], spawnTimer: 1.1, spawned: 0, cleared: 0, combo: 0, maxCombo: 0, score: 0,
      msg: '', msgT: 0, msgColor: '#fff', particles: [], floatText: '', floatT: 0, endedT: 0,
      init() {
        this.phase = 'run';
        tip('上滑跳过矮栏 · 下滑铲过低杆 · 左右滑变换跑道，坚持 32 秒！');
      },
      spawn() {
        const roll = Math.random();
        let type, lanes, extra = 0;
        if (roll < 0.24) { type = 'bar'; lanes = [0, 1, 2]; extra = 0.16; }
        else if (roll < 0.62) {
          type = 'block';
          const two = Math.random() < 0.32;
          if (two) { const free = Math.floor(rand(0, 3)); lanes = [0, 1, 2].filter((l) => l !== free); }
          else lanes = [Math.floor(rand(0, 3))];
        } else { type = 'hurdle'; lanes = [Math.floor(rand(0, 3))]; }
        const o = { type, lanes, y: 112, prevY: 110, hit: false, judged: false, alpha: 1, wob: rand(0, 6) };
        this.obs.push(o); this.spawned += 1;
        return extra;
      },
      act(dir) {
        if (this.phase !== 'run' || this.ended) return;
        if (dir === 'up') {
          if (this.jumpT > 0) return;
          this.slideT = 0; this.jumpT = this.jumpDur;
          burst(this.particles, LANE_X[this.lane], 462, 8, ['#fde68a', '#fff', '#fb923c'], 90);
        } else if (dir === 'down') {
          if (this.jumpT > 0 || this.slideT > 0) return;
          this.slideT = this.slideDur;
          burst(this.particles, LANE_X[this.lane], 468, 8, ['#e2e8f0', '#fde68a'], 80);
        } else if (dir === 'left' || dir === 'right') {
          const next = clamp(this.lane + (dir === 'right' ? 1 : -1), 0, 2);
          if (next === this.lane) return;
          this.lane = next;
          burst(this.particles, LANE_X[next] + (dir === 'left' ? 24 : -24), 452, 6, ['#93c5fd', '#fff'], 70);
        }
      },
      onDown(p, ptr) { ptr.__act = false; },
      onMove(p, ptr) {
        if (ptr.__act || this.phase !== 'run') return;
        const dx = p.x - ptr.sx, dy = p.y - ptr.sy;
        if (Math.hypot(dx, dy) < 28) return;
        ptr.__act = true;
        this.act(dirOf(dx, dy));
      },
      onUp(sw, ptr) {
        if (ptr && ptr.__act) return;
        if (sw.dist < 20) return;
        this.act(sw.dir);
      },
      judge(o) {
        o.judged = true;
        const inLane = o.lanes.includes(this.lane);
        const airborne = this.jumpT > 0 && Math.sin((1 - this.jumpT / this.jumpDur) * Math.PI) > 0.35;
        const sliding = this.slideT > 0;
        let ok = true;
        if (o.type === 'bar') ok = sliding;
        else if (o.type === 'hurdle') ok = !inLane || airborne;
        else if (o.type === 'block') ok = !inLane;
        if (ok) {
          this.cleared += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.score += 10 + Math.min(10, this.combo);
          o.cleared = true;
          burst(this.particles, LANE_X[this.lane], 420, 7, ['#86efac', '#fde68a', '#fff'], 90);
          if (this.combo > 1 && this.combo % 3 === 0) this.say(`连击 ×${this.combo}！`, '#fde68a');
          else if (this.combo === 1 && Math.random() < 0.35) this.say(pick(['漂亮！', '稳！', '就这样！']), '#bbf7d0');
        } else {
          o.hit = true; this.combo = 0; this.stumbleT = 0.5; this.shake = 8; this.flashT = 0.25;
          this.say(o.type === 'bar' ? '没铲过去！' : o.type === 'hurdle' ? '被矮栏绊住了！' : '撞上障碍箱了！', '#fca5a5');
          burst(this.particles, LANE_X[this.lane], 432, 14, ['#fca5a5', '#f87171', '#fde68a', '#fff'], 140);
        }
      },
      say(text, color) { this.msg = text; this.msgColor = color || '#fff'; this.msgT = 0.85; },
      finishRun() {
        if (this.ended) return;
        this.ended = true;
        const rating = this.spawned ? clamp(Math.round(this.cleared / this.spawned * 100), 0, 100) : 0;
        const won = rating >= 70;
        finish({
          rating, recordValue: rating, won, kcal: COURSES.obstacle.kcal,
          scoreText: `${this.cleared} / ${this.spawned} 个障碍`,
          title: rating >= 92 ? '疾风般的步伐' : rating >= 75 ? '节奏很稳' : rating >= 55 ? '跟上了节奏' : '再练练反应',
          line: `32 秒内跨越 ${this.cleared} 个障碍，最高连击 ${this.maxCombo}`,
          bestDetail: `${this.cleared}/${this.spawned} 个障碍 · 最高连击 ${this.maxCombo}`,
          quote: rating >= 85 ? '很好！节奏和判断都很到位，继续保持。' : rating >= 60 ? '速度不错，注意别被前面的障碍带乱节奏。' : '先把闪避方向判断清楚，再提速也不迟。',
          quoteBy: '饭田天哉'
        });
      },
      update(dt) {
        if (this.ended) return;
        if (this.floatT > 0) this.floatT -= dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
        if (this.flashT > 0) this.flashT -= dt;
        if (this.jumpT > 0) this.jumpT = Math.max(0, this.jumpT - dt);
        if (this.slideT > 0) this.slideT = Math.max(0, this.slideT - dt);
        if (this.stumbleT > 0) this.stumbleT = Math.max(0, this.stumbleT - dt);
        updateParticles(this.particles, dt);
        this.drawLane += (this.lane - this.drawLane) * Math.min(1, dt * 16);
        if (this.phase === 'end') {
          this.endedT -= dt;
          if (this.endedT <= 0) { this.finishRun(); }
          return;
        }
        if (this.phase !== 'run') return;
        this.elapsed += dt;
        this.timeLeft -= dt;
        const speed = 198 + Math.min(80, this.elapsed * 2.6);
        if (this.timeLeft > 0.5) {
          this.spawnTimer -= dt;
          if (this.spawnTimer <= 0) {
            const extra = this.spawn();
            const interval = Math.max(0.8, 1.08 - this.elapsed * 0.007);
            this.spawnTimer = interval + extra;
          }
        }
        for (let i = this.obs.length - 1; i >= 0; i--) {
          const o = this.obs[i]; o.prevY = o.y; o.y += speed * dt;
          if (!o.judged && o.prevY < PLAYER_Y && o.y >= PLAYER_Y) this.judge(o);
          if (o.y > 548) this.obs.splice(i, 1);
        }
        if (this.timeLeft <= 0) {
          this.timeLeft = 0; this.phase = 'end'; this.endedT = 0.75;
          this.obs.forEach((o) => { if (!o.judged) o.judged = true; });
          tip('时间到！');
        } else {
          const line = `${Math.ceil(this.timeLeft)} 秒 · 上滑跳 / 下滑铲 / 左右变道`;
          if (this._tip !== line) { this._tip = line; tip(line, ''); }
        }
      },
      drawObstacle(o) {
        const k = clamp(0.44 + (o.y - 112) / 408 * 0.82, 0.4, 1.3);
        const y = o.y;
        if (o.type === 'hurdle') {
          o.lanes.forEach((l) => {
            const x = LANE_X[l] + (LANE_X[l] - 180) * (k - 0.7) * 0.25;
            const w = 50 * k; const h = 22 * k;
            ctx.save(); ctx.globalAlpha = o.cleared ? 0.4 : 1;
            ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, y + 4, w * 0.55, 5 * k, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f8fafc'; rr(ctx, x - w / 2, y - h, w, 9 * k, 3 * k); ctx.fill();
            ctx.fillStyle = '#dc2626';
            for (let s = 0; s < 3; s++) ctx.fillRect(x - w / 2 + 3 * k + s * 16 * k, y - h, 7 * k, 9 * k);
            ctx.fillStyle = '#7c2d12'; ctx.fillRect(x - w / 2 + 2 * k, y - h, 4 * k, h + 5 * k); ctx.fillRect(x + w / 2 - 6 * k, y - h, 4 * k, h + 5 * k);
            drawDirArrow(ctx, 'up', x, y - h - 14 * k, 6 * k, 'rgba(253,230,138,.95)');
            ctx.restore();
          });
        } else if (o.type === 'bar') {
          const half = 150 * k + 12;
          ctx.save(); ctx.globalAlpha = o.cleared ? 0.35 : 1;
          ctx.fillStyle = '#facc15'; rr(ctx, 180 - half, y - 16 * k, half * 2, 16 * k, 4 * k); ctx.fill();
          ctx.fillStyle = '#1f2937';
          for (let x = 180 - half + 8; x < 180 + half - 10; x += 26 * k) ctx.fillRect(x, y - 14 * k, 10 * k, 12 * k);
          ctx.fillStyle = '#fde68a'; ctx.fillRect(180 - half, y - 20 * k, half * 2, 4 * k);
          if (o.y < 500) txt(ctx, '↓ 滑铲', 180, y - 34 * k, 12 * k, '#fef3c7', 'center', 900);
          ctx.restore();
        } else {
          o.lanes.forEach((l) => {
            const x = LANE_X[l] + (LANE_X[l] - 180) * (k - 0.7) * 0.25;
            const w = 56 * k, h = 46 * k;
            ctx.save(); ctx.globalAlpha = o.cleared ? 0.35 : 1;
            ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, y + 3, w * 0.6, 6 * k, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#475569'; rr(ctx, x - w / 2, y - h, w, h, 5 * k); ctx.fill();
            ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.5 * k; ctx.stroke();
            ctx.fillStyle = '#f59e0b'; ctx.fillRect(x - w / 2 + 4 * k, y - h + 7 * k, w - 8 * k, 6 * k);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath(); ctx.moveTo(x - 8 * k, y - 20 * k); ctx.lineTo(x + 9 * k, y - 20 * k); ctx.lineTo(x, y - 8 * k); ctx.closePath(); ctx.fill();
            ctx.restore();
          });
        }
      },
      drawPlayer() {
        const x = LANE_X[0] + (LANE_X[2] - LANE_X[0]) * (this.drawLane / 2);
        const jumpP = this.jumpT > 0 ? 1 - this.jumpT / this.jumpDur : 0;
        const lift = this.jumpT > 0 ? Math.sin(jumpP * Math.PI) * 66 : 0;
        const slide = this.slideT > 0;
        const run = Math.sin(this.elapsed * 16);
        const stumble = this.stumbleT > 0;
        ctx.save();
        ctx.translate(x, 462 - lift);
        if (stumble) ctx.rotate(Math.sin(this.stumbleT * 30) * 0.12);
        // 影子
        ctx.save(); ctx.globalAlpha = 0.32 - lift / 300; ctx.beginPath(); ctx.ellipse(0, 12 + lift * 0.75, 24 - lift * 0.12, 7, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        if (slide) {
          ctx.translate(0, -4); ctx.rotate(-0.14);
          rr(ctx, -24, -22, 48, 22, 11); ctx.fillStyle = '#0f766e'; ctx.fill();
          rr(ctx, -26, -12, 18, 12, 6); ctx.fillStyle = '#115e59'; ctx.fill();
          circle(ctx, 20, -16, 12, '#f5c9a8', '#d9a37d', 1.4);
          ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(21, -19, 12, Math.PI * 0.95, Math.PI * 2.1); ctx.fill();
          ctx.fillStyle = '#fbbf24'; ctx.fillRect(10, -25, 22, 4);
          rr(ctx, -30, -8, 12, 6, 3); ctx.fillStyle = '#dc2626'; ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-36, -18); ctx.lineTo(-50, -18); ctx.stroke();
          ctx.restore(); return;
        }
        // 腿
        const legA = jumpP > 0 ? 0.5 : run * 0.7;
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-9 - legA * 11, 8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(6, -8); ctx.lineTo(9 + legA * 11, 8); ctx.stroke();
        ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.ellipse(-10 - legA * 12, 9, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(10 + legA * 12, 9, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
        // 身体
        rr(ctx, -15, -42, 30, 36, 12); ctx.fillStyle = '#0f766e'; ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-4, -40, 8, 32);
        ctx.fillStyle = '#fbbf24'; rr(ctx, -15, -14, 30, 6, 3); ctx.fill();
        // 手臂
        ctx.strokeStyle = '#f5c9a8'; ctx.lineWidth = 6.5;
        ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(-24, -24 - run * 9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(14, -34); ctx.lineTo(24, -24 + run * 9); ctx.stroke();
        // 头
        circle(ctx, 0, -56, 15, '#f5c9a8', '#d9a37d', 1.4);
        ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -59, 15.5, Math.PI * 0.96, Math.PI * 2.06); ctx.quadraticCurveTo(10, -50, 0, -50); ctx.quadraticCurveTo(-10, -50, -15.5, -59); ctx.fill();
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(-15, -66, 30, 5);
        // 眼睛
        ctx.fillStyle = '#0f172a'; circle(ctx, -5, -55, 1.8, '#0f172a'); circle(ctx, 5, -55, 1.8, '#0f172a');
        // 围巾
        ctx.fillStyle = '#f8fafc'; rr(ctx, -15, -44, 30, 6, 3); ctx.fill();
        ctx.restore();
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.3) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b1c33'); bg.addColorStop(0.38, '#172b4d'); bg.addColorStop(0.4, '#3b2418'); bg.addColorStop(1, '#1f140e');
        ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
        // 两侧看台
        ctx.fillStyle = '#13233c';
        ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(96, 92); ctx.lineTo(-60, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(264, 92); ctx.lineTo(W, 92); ctx.lineTo(W, H); ctx.lineTo(420, H); ctx.closePath(); ctx.fill();
        const crowdCols = ['#f87171', '#fbbf24', '#60a5fa', '#e2e8f0', '#34d399', '#c084fc'];
        for (let r = 0; r < 8; r++) {
          const yy = 112 + r * 30;
          const leftEdge = 96 - (yy - 92) * 0.3645, rightEdge = 264 + (yy - 92) * 0.3645;
          ctx.save(); ctx.globalAlpha = 0.55;
          ctx.strokeStyle = 'rgba(148,163,184,.25)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(Math.max(0, leftEdge - 6), yy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(Math.min(W, rightEdge + 6), yy); ctx.lineTo(W, yy); ctx.stroke();
          for (let i = 0; i < 7; i++) {
            const lx = 6 + ((r * 7 + i * 13) % 19) / 19 * Math.max(0, leftEdge - 18);
            const rx = rightEdge + 10 + ((r * 5 + i * 11) % 17) / 17 * Math.max(0, 344 - rightEdge - 10);
            if (lx < leftEdge - 8) circle(ctx, lx, yy - 7, 2.3, crowdCols[(r + i * 2) % crowdCols.length]);
            if (rx < 348) circle(ctx, rx, yy - 7, 2.3, crowdCols[(r * 2 + i + 3) % crowdCols.length]);
          }
          ctx.restore();
        }
        // 灯光
        ctx.save(); ctx.globalAlpha = 0.55;
        [42, 318].forEach((lx) => {
          ctx.strokeStyle = 'rgba(226,232,240,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, 92); ctx.lineTo(lx, 84); ctx.stroke();
          circle(ctx, lx, 82, 5.5, '#fef3c7');
          ctx.fillStyle = 'rgba(253,224,71,.16)'; ctx.beginPath(); ctx.moveTo(lx - 4, 82); ctx.lineTo(lx - 62, 240); ctx.lineTo(lx + 62, 240); ctx.lineTo(lx + 4, 82); ctx.closePath(); ctx.fill();
        });
        ctx.restore();
        // 跑道透视
        const topY = 92;
        const track = ctx.createLinearGradient(0, topY, 0, H);
        track.addColorStop(0, '#7c2d12'); track.addColorStop(0.5, '#b45309'); track.addColorStop(1, '#d97706');
        ctx.beginPath(); ctx.moveTo(96, topY); ctx.lineTo(264, topY); ctx.lineTo(420, H); ctx.lineTo(-60, H); ctx.closePath(); ctx.fillStyle = track; ctx.fill();
        // 跑道线
        ctx.save(); ctx.strokeStyle = 'rgba(255,247,237,.55)'; ctx.lineWidth = 2;
        [-1, 0, 1].forEach((l) => {
          const xt = 180 + l * 54, xb = 180 + l * 132;
          ctx.beginPath(); ctx.moveTo(xt, topY); ctx.lineTo(xb, H); ctx.stroke();
        });
        for (let yy = 130; yy < 520; yy += 52) {
          const k = (yy - topY) / (H - topY); const half = 86 + k * 200;
          ctx.strokeStyle = 'rgba(255,247,237,.14)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(180 - half, yy); ctx.lineTo(180 + half, yy); ctx.stroke();
        }
        ctx.restore();
        // 起点线
        ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff7ed';
        ctx.fillRect(114, 116, 132, 3);
        ctx.restore();
        // 障碍（远到近）
        this.obs.slice().sort((a, b) => a.y - b.y).forEach((o) => this.drawObstacle(o));
        // 速度线
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const yy = 250 + ((this.elapsed * 260 + i * 57) % 220);
          ctx.beginPath(); ctx.moveTo(24 + (i % 2) * 280, yy); ctx.lineTo(24 + (i % 2) * 280 + 22, yy + 26); ctx.stroke();
        }
        ctx.restore();
        this.drawPlayer();
        drawParticles(ctx, this.particles);
        if (this.flashT > 0) { ctx.save(); ctx.globalAlpha = this.flashT * 0.9; ctx.strokeStyle = '#f87171'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10); ctx.restore(); }
        // HUD
        drawTopHud(ctx, '🏃 障碍冲刺', `跨越 ${this.cleared} / ${this.spawned}`, `${Math.ceil(this.timeLeft)}s`);
        timeBar(ctx, this.timeLeft / 32, this.timeLeft < 8 ? '#f87171' : '#fb923c');
        if (this.combo >= 2) txt(ctx, `连击 ×${this.combo}`, 180, 82, 12, '#fde68a', 'center', 800);
        if (this.msgT > 0 && this.msg) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.msgT / 0.25);
          ctx.font = '900 18px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,15,30,.72)';
          ctx.strokeText(this.msg, 180, 348); ctx.fillStyle = this.msgColor; ctx.fillText(this.msg, 180, 348);
          ctx.restore();
        }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    return G;
  }
/* ================= 2. 救援行动（救助） ================= */
  function makeRescue({ ctx, tip, finish }) {
    const HAND = { x: 205, y: 414 };
    const HIT_R = 38, PERFECT_R = 15;
    const SPOTS = [
      { x: 86, y: 176, place: '二楼窗边' }, { x: 270, y: 184, place: '屋顶边' }, { x: 122, y: 272, place: '矮墙后' },
      { x: 242, y: 282, place: '瓦砾旁' }, { x: 180, y: 202, place: '门框下' }, { x: 74, y: 318, place: '花坛边' },
      { x: 292, y: 308, place: '车棚旁' }, { x: 154, y: 334, place: '楼梯口' }
    ];
    const NAMES = ['小林', '小满', '陈阿姨', '阿杰', '小雨', '老周', '小北', '阿花'];
    const SHIRTS = ['#f472b6', '#60a5fa', '#34d399', '#fbbf24', '#fb923c', '#a78bfa', '#f87171', '#2dd4bf'];
    const HAIRS = ['#1f2937', '#7c2d12', '#374151', '#4b5563'];
    const G = {
      ended: false, phase: 'aim', targets: [], current: 0, rescued: 0, throws: 0, hits: 0, score: 0, combo: 0, maxCombo: 0,
      timeLeft: 56, drag: { active: false, x: 180, y: 250 }, flying: null, resultT: 0, particles: [], shake: 0,
      msg: '', msgT: 0, msgColor: '#fff', floatText: '', floatT: 0, pulse: 0,
      init() {
        const spots = SPOTS.slice().sort(() => Math.random() - 0.5).slice(0, 5);
        this.targets = spots.map((s, i) => ({ ...s, name: NAMES[i], shirt: SHIRTS[i], hair: HAIRS[i % HAIRS.length], rescued: false, phase: rand(0, 6) }));
        this.phase = 'aim'; this.drag.active = false;
        tip('按住拖动准星，移到被困者身上松手抛绳；看准再出手！');
      },
      target() { return this.targets[this.current] || null; },
      aimPoint() { return { x: clamp(this.drag.x, 40, 320), y: clamp(this.drag.y - 34, 100, 372) }; },
      onDown(p) {
        if (this.phase !== 'aim') return;
        this.drag.active = true; this.drag.x = clamp(p.x, 40, 320); this.drag.y = clamp(p.y, 110, 372);
      },
      onMove(p) {
        if (this.phase !== 'aim' || !this.drag.active) return;
        this.drag.x = clamp(p.x, 40, 320); this.drag.y = clamp(p.y, 110, 372);
      },
      onUp(sw) {
        if (this.phase !== 'aim' || !this.drag.active) return;
        this.drag.active = false;
        if (sw.dist < 26) { tip('按住拖到被困者身上再松手'); return; }
        const aim = this.aimPoint();
        this.phase = 'fly';
        this.flying = { fromX: HAND.x, fromY: HAND.y, toX: aim.x, toY: aim.y, t: 0, dur: 0.34 };
        tip('救援绳出手！');
      },
      resolveThrow() {
        const t = this.target(); const f = this.flying; if (!t || !f) return;
        const d = Math.hypot(f.toX - t.x, f.toY - t.y);
        this.throws += 1;
        if (d <= HIT_R) {
          t.rescued = true; this.rescued += 1; this.hits += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
          const perfect = d <= PERFECT_R;
          this.score += 100 + (perfect ? 50 : 20) + Math.min(30, (this.combo - 1) * 10);
          floatAt(this, perfect ? '完美救援！' : '救出！', t.x, t.y - 48, perfect ? '#fde68a' : '#86efac', 22);
          burst(this.particles, t.x, t.y - 12, 24, ['#fde68a', '#86efac', '#fff', '#38bdf8'], 150);
          this.msg = perfect ? '正中目标！' : '救出！'; this.msgColor = '#86efac'; this.msgT = 0.85;
          if (this.rescued >= this.targets.length) {
            this.phase = 'done'; this.resultT = 0.9; tip('五名被困者全部救出！', 'good');
          } else {
            this.phase = 'cheer'; this.resultT = 0.62;
            tip(perfect ? '完美救援！下一位被困者出现了' : '救出！继续看准下一位', 'good');
          }
        } else {
          this.combo = 0;
          let dir = Math.abs(f.toX - t.x) > Math.abs(f.toY - t.y) ? (f.toX > t.x ? '偏右了' : '偏左了') : (f.toY > t.y ? '丢低了' : '抛高了');
          if (d <= 62) dir = '差一点，' + dir;
          this.msg = dir; this.msgColor = '#fca5a5'; this.msgT = 0.85;
          tip(`${dir}，把准星贴到被困者身上再松手`);
          this.phase = 'miss'; this.resultT = 0.42;
        }
      },
      finishRescue() {
        if (this.ended) return;
        this.ended = true;
        const acc = this.throws ? this.hits / this.throws : 0;
        const rating = clamp(Math.round((this.rescued / 5) * 90 + acc * 10), 0, 100);
        const won = this.rescued >= 4;
        finish({
          rating, recordValue: rating, won, kcal: COURSES.rescue.kcal,
          scoreText: `救出 ${this.rescued} / 5 人`,
          title: rating >= 95 ? '金牌救援手' : rating >= 78 ? '可靠的救援搭档' : rating >= 55 ? '稳住了现场' : '先看准再出手',
          line: `出手 ${this.throws} 次，命中 ${this.hits} 次，救援积分 ${this.score}`,
          bestDetail: `救出 ${this.rescued}/5 人 · 出手 ${this.throws} 次`,
          quote: (this.rescued === 5 && this.throws <= 6) ? '漂亮！每一次出手都很稳，被困者都安全了。' : this.rescued >= 4 ? '救援节奏不错，下次可以再快一点、准一点。' : '别急，先看清被困者的位置再把绳子送过去。',
          quoteBy: '13号'
        });
      },
      update(dt) {
        if (this.ended) return;
        this.pulse += dt;
        if (this.floatT > 0) this.floatT -= dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
        updateParticles(this.particles, dt);
        if (this.phase === 'fly' && this.flying) {
          this.flying.t += dt / this.flying.dur;
          if (this.flying.t >= 1) { this.flying.t = 1; this.resolveThrow(); }
        } else if (this.phase === 'cheer' || this.phase === 'miss') {
          this.resultT -= dt;
          if (this.resultT <= 0) {
            if (this.timeLeft <= 0) { this.phase = 'done'; this.resultT = 0.35; }
            else if (this.rescued < this.targets.length) {
              this.current += 1; this.phase = 'aim'; this.flying = null;
              const t = this.target();
              tip(`第 ${this.current + 1}/5 位：${t.name}在${t.place}，按住拖动准星对准`);
            }
          }
        } else if (this.phase === 'done') {
          this.resultT -= dt;
          if (this.resultT <= 0) { this.finishRescue(); return; }
        }
        if (this.phase !== 'done' && this.timeLeft > 0) {
          this.timeLeft -= dt;
          if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            if (this.phase !== 'fly') { this.phase = 'done'; this.resultT = 0.35; tip('时间到！'); }
          }
        }
      },
      drawSky() {
        const sky = ctx.createLinearGradient(0, 0, 0, 350);
        sky.addColorStop(0, '#1b1233'); sky.addColorStop(0.4, '#4b1c38'); sky.addColorStop(0.78, '#9a3b1c'); sky.addColorStop(1, '#d97706');
        ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, 370);
        // 烟尘
        ctx.save(); ctx.globalAlpha = 0.15;
        for (let i = 0; i < 4; i++) {
          const sx = 40 + i * 88 + Math.sin(this.pulse * 0.5 + i) * 8;
          for (let j = 0; j < 4; j++) circle(ctx, sx + j * 8, 238 - j * 28, 26 + j * 9, '#1f172a');
        }
        ctx.restore();
        // 夕阳
        circle(ctx, 284, 218, 34, 'rgba(254,240,138,.36)'); circle(ctx, 284, 218, 21, '#fde68a');
        // 远处楼群
        ctx.fillStyle = '#2a1730';
        [[12, 178, 66, 170], [74, 208, 58, 140], [238, 198, 74, 150], [300, 170, 70, 178]].forEach(([x, y, w, h]) => {
          ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + 14); ctx.lineTo(x + w * 0.18, y); ctx.lineTo(x + w * 0.34, y + 18); ctx.lineTo(x + w * 0.55, y + 6); ctx.lineTo(x + w * 0.7, y + 24); ctx.lineTo(x + w, y + 12); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(253,230,138,.24)';
          for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) if ((r + c) % 2) ctx.fillRect(x + 10 + c * (w * 0.42), y + 34 + r * 30, 12, 14);
          ctx.fillStyle = '#2a1730';
        });
        // 中景矮楼剪影
        ctx.fillStyle = '#321a2c';
        ctx.beginPath(); ctx.moveTo(70, 352); ctx.lineTo(70, 306); ctx.lineTo(102, 288); ctx.lineTo(128, 300); ctx.lineTo(156, 276); ctx.lineTo(186, 296); ctx.lineTo(214, 282); ctx.lineTo(240, 302); ctx.lineTo(268, 290); ctx.lineTo(292, 308); ctx.lineTo(292, 352); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(253,230,138,.22)';
        [[96, 314], [150, 300], [206, 306], [252, 318]].forEach(([x, y]) => ctx.fillRect(x, y, 8, 10));
        // 断裂的墙柱
        ctx.fillStyle = '#1b1320';
        ctx.beginPath(); ctx.moveTo(0, 350); ctx.lineTo(0, 226); ctx.lineTo(34, 240); ctx.lineTo(48, 212); ctx.lineTo(64, 250); ctx.lineTo(86, 264); ctx.lineTo(92, 350); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(360, 350); ctx.lineTo(360, 248); ctx.lineTo(330, 236); ctx.lineTo(314, 262); ctx.lineTo(288, 244); ctx.lineTo(270, 280); ctx.lineTo(268, 350); ctx.closePath(); ctx.fill();
      },
      drawGround() {
        const g = ctx.createLinearGradient(0, 330, 0, H);
        g.addColorStop(0, '#3a2a24'); g.addColorStop(0.55, '#2a1e1c'); g.addColorStop(1, '#191214');
        ctx.fillStyle = g; ctx.fillRect(-10, 330, W + 20, 200);
        // 碎石
        ctx.fillStyle = '#4b3a34';
        [[24, 368, 26, 14], [300, 356, 30, 16], [62, 408, 18, 10], [286, 418, 22, 12], [116, 372, 16, 9], [232, 378, 14, 8], [332, 382, 18, 10]].forEach(([x, y, w, h]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.3, y - h); ctx.lineTo(x + w * 0.75, y - h * 0.8); ctx.lineTo(x + w, y); ctx.lineTo(x + w * 0.6, y + h * 0.4); ctx.lineTo(x + w * 0.2, y + h * 0.3); ctx.closePath(); ctx.fill(); });
        // 警戒带
        ctx.save(); ctx.globalAlpha = 0.75;
        for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#111827' : '#facc15'; ctx.fillRect(8 + i * 18, 486, 18, 5); ctx.fillRect(216 + i * 18, 486, 18, 5); }
        ctx.restore();
        // 指挥车
        ctx.save(); ctx.translate(44, 430);
        rr(ctx, -26, -20, 54, 26, 6); ctx.fillStyle = '#e2e8f0'; ctx.fill();
        rr(ctx, 8, -30, 22, 18, 5); ctx.fillStyle = '#f8fafc'; ctx.fill();
        rr(ctx, 14, -26, 12, 8, 2); ctx.fillStyle = '#38bdf8'; ctx.fill();
        circle(ctx, -13, 8, 6, '#1f2937'); circle(ctx, 15, 8, 6, '#1f2937');
        ctx.fillStyle = '#dc2626'; ctx.fillRect(-22, -14, 20, 4);
        const bl = (Math.sin(this.pulse * 9) + 1) / 2;
        circle(ctx, 22, -24, 4, `rgba(248,113,113,${0.5 + bl * 0.5})`); circle(ctx, 22, -24, 9, null, `rgba(248,113,113,${0.35 + bl * 0.3})`, 2);
        ctx.restore();
      },
      drawSurvivor(t, idx) {
        const active = idx === this.current && !t.rescued;
        const x = t.x, y = t.y;
        const wave = Math.sin(this.pulse * 5 + t.phase);
        ctx.save();
        // 影子
        ctx.save(); ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.ellipse(x, y + 26, 24, 6.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        if (t.rescued) {
          // 已救出，站起来挥手
          ctx.save(); ctx.translate(x, y);
          ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(-7, 24); ctx.stroke(); ctx.beginPath(); ctx.moveTo(5, 8); ctx.lineTo(7, 24); ctx.stroke();
          rr(ctx, -12, -14, 24, 26, 9); ctx.fillStyle = t.shirt; ctx.fill();
          ctx.strokeStyle = '#f5c9a8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-22, -20 - wave * 4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(11, -8); ctx.lineTo(21, -15 + wave * 3); ctx.stroke();
          circle(ctx, 0, -27, 12, '#f5c9a8', '#d9a37d', 1.2);
          ctx.fillStyle = t.hair; ctx.beginPath(); ctx.arc(0, -30, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
          ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -24, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
          circle(ctx, 17, -42, 8, '#22c55e'); txt(ctx, '✓', 17, -42, 11, '#fff', 'center', 900);
          ctx.restore();
          ctx.restore();
          return;
        }
        // 半身埋在瓦砾里
        ctx.save(); ctx.translate(x, y);
        ctx.globalAlpha = active ? 1 : 0.62;
        rr(ctx, -15, -10, 30, 32, 10); ctx.fillStyle = t.shirt; ctx.fill();
        if (active) {
          ctx.strokeStyle = '#f5c9a8'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-27, -18 - wave * 6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(27, -16 + wave * 6); ctx.stroke();
        }
        circle(ctx, 0, -24, 12, '#f5c9a8', '#d9a37d', 1.2);
        ctx.fillStyle = t.hair; ctx.beginPath(); ctx.arc(0, -27, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
        ctx.fillStyle = '#0f172a'; circle(ctx, -4.5, -23, 1.9, '#0f172a'); circle(ctx, 4.5, -23, 1.9, '#0f172a');
        ctx.strokeStyle = active ? '#7f1d1d' : '#6b7280'; ctx.lineWidth = 1.8;
        ctx.beginPath(); if (active) ctx.ellipse(0, -16, 3.6, 2.6, 0, 0, Math.PI * 2); else { ctx.moveTo(-3, -16); ctx.lineTo(3, -16); } ctx.stroke();
        // 瓦砾块
        ctx.fillStyle = '#4b3a34';
        [[-24, 14, 16, 11], [10, 12, 22, 13], [-12, 16, 16, 10]].forEach(([bx, by, bw, bh]) => { rr(ctx, bx, by, bw, bh, 3); ctx.fill(); });
        ctx.restore();
        if (active) {
          const pr = 25 + Math.sin(this.pulse * 5) * 3;
          ctx.save(); ctx.globalAlpha = 0.9;
          ctx.setLineDash([6, 5]); circle(ctx, x, y - 6, pr + 8, null, '#fde68a', 2.2);
          circle(ctx, x, y - 6, pr, null, 'rgba(253,230,138,.5)', 2);
          ctx.setLineDash([]);
          // 气泡（拖动瞄准时让位给准星提示）
          if (!this.drag.active) {
            const label = `${t.name}！`;
            rr(ctx, x - 28, y - 72, 56, 20, 10); ctx.fillStyle = 'rgba(7,12,24,.82)'; ctx.fill();
            txt(ctx, label, x, y - 62, 11, '#fef3c7', 'center', 800);
          }
          ctx.restore();
        }
        ctx.restore();
      },
      drawRescuer() {
        const x = 180, y = 460;
        ctx.save(); ctx.translate(x, y);
        ctx.save(); ctx.globalAlpha = 0.32; ctx.beginPath(); ctx.ellipse(0, 8, 30, 8, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        // 腿
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-9, -24); ctx.lineTo(-11, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(9, -24); ctx.lineTo(11, 2); ctx.stroke();
        // 身体
        rr(ctx, -21, -60, 42, 40, 13); ctx.fillStyle = '#0f766e'; ctx.fill();
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(-20, -38, 40, 6);
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-4, -58, 8, 26);
        txt(ctx, 'RESCUE', 0, -22, 8.5, '#f8fafc', 'center', 900);
        // 背包
        rr(ctx, -31, -54, 12, 25, 5); ctx.fillStyle = '#334155'; ctx.fill();
        circle(ctx, -25, -48, 2.5, '#f87171');
        // 手臂
        ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(-19, -52); ctx.lineTo(-30, -34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(19, -52); ctx.lineTo(29, -36); ctx.stroke();
        ctx.fillStyle = '#f5c9a8'; circle(ctx, 29, -34, 4.5, '#f5c9a8'); circle(ctx, -30, -32, 4.5, '#f5c9a8');
        // 头/头盔（背面）
        circle(ctx, 0, -76, 18, '#facc15', '#b45309', 2);
        ctx.fillStyle = '#f8fafc'; rr(ctx, -18, -81, 36, 7, 2); ctx.fill();
        ctx.fillStyle = '#fde68a'; rr(ctx, -11, -86, 22, 3, 1.5); ctx.fill();
        ctx.fillStyle = '#b45309'; rr(ctx, -14, -67, 28, 3, 1.5); ctx.fill();
        ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, -62, 9, 0, Math.PI); ctx.fill();
        ctx.restore();
      },
      drawReticle() {
        if (this.phase !== 'aim' || !this.drag.active) return;
        const t = this.target(); if (!t) return;
        const aim = this.aimPoint();
        const x = aim.x, y = aim.y;
        const d = Math.hypot(x - t.x, y - t.y);
        const inRange = d <= HIT_R, near = d <= 68;
        const col = inRange ? '#86efac' : near ? '#fde68a' : '#f8fafc';
        // 引导虚线
        ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(255,247,237,.55)'; ctx.lineWidth = 2;
        const mx = (HAND.x + x) / 2, my = Math.min(HAND.y, y) - 40;
        ctx.beginPath(); ctx.moveTo(HAND.x, HAND.y - 14); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke(); ctx.restore();
        // 准星
        ctx.save(); ctx.translate(x, y);
        ctx.setLineDash([6, 5]); circle(ctx, 0, 0, HIT_R, 'rgba(8,15,30,.18)', col, 2.4); ctx.setLineDash([]);
        circle(ctx, 0, 0, PERFECT_R, null, inRange ? '#fde68a' : 'rgba(255,255,255,.5)', 1.6);
        circle(ctx, 0, 0, 3, col);
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round';
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([ax, ay]) => { ctx.beginPath(); ctx.moveTo(ax * (HIT_R + 6), ay * (HIT_R + 6)); ctx.lineTo(ax * (HIT_R + 13), ay * (HIT_R + 13)); ctx.stroke(); });
        if (inRange) { txt(ctx, d <= PERFECT_R ? '完美！松手' : '对准了，松手', 0, -HIT_R - 14, 11.5, '#bbf7d0', 'center', 800); }
        ctx.restore();
      },
      drawFlying() {
        if (!this.flying) return;
        const f = this.flying; const k = clamp(f.t, 0, 1);
        const x = f.fromX + (f.toX - f.fromX) * k;
        const y = f.fromY + (f.toY - f.fromY) * k - Math.sin(k * Math.PI) * 26;
        ctx.save();
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(f.fromX, f.fromY); ctx.quadraticCurveTo((f.fromX + x) / 2, Math.min(f.fromY, y) - 30, x, y); ctx.stroke();
        circle(ctx, x, y, 7, '#fb923c', '#fff7ed', 2.5);
        circle(ctx, x, y, 12, null, 'rgba(253,230,138,.55)', 2);
        ctx.restore();
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.3) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        this.drawSky(); this.drawGround();
        // 被困者（先画远处的）
        const order = this.targets.map((t, i) => ({ t, i })).sort((a, b) => a.t.y - b.t.y);
        order.forEach(({ t, i }) => { if (i !== this.current || t.rescued) this.drawSurvivor(t, i); });
        const cur = this.target();
        if (cur && !cur.rescued) this.drawSurvivor(cur, this.current);
        this.drawRescuer();
        this.drawFlying();
        drawParticles(ctx, this.particles);
        this.drawReticle();
        // HUD
        drawTopHud(ctx, '🛟 救援行动', `救出 ${this.rescued} / 5`, `${Math.ceil(this.timeLeft)}s`);
        timeBar(ctx, this.timeLeft / 56, this.timeLeft < 10 ? '#f87171' : '#2dd4bf');
        if (this.combo >= 2) txt(ctx, `连续命中 ×${this.combo}`, 180, 82, 12, '#fde68a', 'center', 800);
        if (this.msgT > 0 && this.msg) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.msgT / 0.25);
          ctx.font = '900 20px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,15,30,.72)';
          ctx.strokeText(this.msg, 180, 388); ctx.fillStyle = this.msgColor; ctx.fillText(this.msg, 180, 388);
          ctx.restore();
        }
        // 当前目标地点提示
        if (cur && !cur.rescued && this.phase === 'aim') {
          ctx.save(); ctx.globalAlpha = 0.9; txt(ctx, `目标：${cur.name} · ${cur.place}`, 180, 96, 11.5, '#fef3c7', 'center', 700); ctx.restore();
        }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    return G;
  }

  /* ================= 3. 个性对决（战斗） ================= */
  function makeDuel({ ctx, tip, finish }) {
    const G = {
      ended: false, phase: 'intro', score: 0, enemy: 0, target: 3, dir: 'left', timer: 0.9, dirTimer: 1, counterT: 0,
      intro: 0.95, msg: '', msgT: 0, msgColor: '#fff', bubble: '', bubbleT: 0, sparkT: 0, flashT: 0, shake: 0,
      player: { x: 104, dodgeT: 0, dodgeDur: 0.34, dodgeDir: 'up', attackT: 0, hitT: 0 },
      foe: { x: 256, attackT: 0, hitT: 0 },
      beamT: 0, particles: [], floatText: '', floatT: 0, bob: 0, dust: 0,
      init() {
        this.phase = 'intro'; this.intro = 0.95; this.bubble = '别磨蹭，来啊！'; this.bubbleT = 1.1; this.bob = 0;
        tip('模拟战开始：看准爆豪的出手方向，向对应方向滑动闪避');
      },
      dirLabel(d) { return d === 'up' ? '向上' : d === 'left' ? '向左' : '向右'; },
      say(s, c) { this.msg = s; this.msgColor = c || '#fff'; this.msgT = 0.85; },
      beginExchange() {
        const pts = this.score + this.enemy;
        this.phase = 'windup'; this.dir = pick(['left', 'right', 'up']);
        this.timer = clamp(1.45 - pts * 0.07, 1.08, 1.45); this.dirTimer = this.timer;
        this.foe.attackT = 0; this.foe.hitT = 0;
        this.bubble = pick(['接招！', '看这边！', '别发呆！', '炸飞你！']); this.bubbleT = 1.0;
        this.player.attackT = 0; this.player.hitT = 0;
        tip(`看准上方箭头，向「${this.dirLabel(this.dir)}」滑动闪避！`);
      },
      react(dir) {
        if (this.phase === 'windup') {
          if (dir === this.dir) {
            this.phase = 'counter'; this.counterT = 1.32;
            this.player.dodgeT = this.player.dodgeDur; this.player.dodgeDir = this.dir;
            this.foe.attackT = 0.34; this.sparkT = 0.35; this.shake = 6; this.flashT = 0.14;
            burst(this.particles, 116, 322, 24, ['#fb923c', '#fde68a', '#f97316', '#1f2937', '#fff'], 190);
            this.say('闪开了！', '#86efac'); this.bubble = '什么？！'; this.bubbleT = 0.9;
            tip('闪开了！马上往任意方向快速滑动反击！', 'good');
          } else {
            this.enemy += 1; this.phase = 'point'; this.timer = 1.05;
            this.player.hitT = 0.45; this.foe.attackT = 0.36; this.shake = 10; this.sparkT = 0.35; this.flashT = 0.2;
            burst(this.particles, 108, 316, 28, ['#fb923c', '#fde68a', '#f97316', '#1f2937', '#fff'], 210);
            this.say('闪错方向了…', '#fca5a5'); this.bubble = '太慢了！'; this.bubbleT = 0.9;
            tip(`方向不对，被爆豪拿下一分（${this.score} : ${this.enemy}）`);
          }
        } else if (this.phase === 'counter') {
          this.score += 1; this.phase = 'point'; this.timer = 1.05;
          this.player.attackT = 0.38; this.beamT = 0.27; this.foe.hitT = 0.48; this.shake = 8; this.sparkT = 0.3; this.flashT = 0.18;
          burst(this.particles, 256, 306, 30, ['#7dd3fc', '#bae6fd', '#fde68a', '#fff', '#fb923c'], 210);
          this.say('个性冲击命中！', '#86efac'); this.bubble = '啧……'; this.bubbleT = 0.9;
          floatAt(this, '命中！', 248, 262, '#86efac', 26);
          tip(`反击命中！拿下 1 分（${this.score} : ${this.enemy}）`, 'good');
        }
      },
      onDown(p, ptr) { ptr.__act = false; },
      onMove(p, ptr) {
        if (ptr.__act || (this.phase !== 'windup' && this.phase !== 'counter')) return;
        const dx = p.x - ptr.sx, dy = p.y - ptr.sy;
        if (Math.hypot(dx, dy) < 24) return;
        ptr.__act = true; this.react(dirOf(dx, dy));
      },
      onUp(sw, ptr) {
        if (ptr && ptr.__act) return;
        if (sw.dist < 20) return;
        this.react(sw.dir);
      },
      finishDuel() {
        if (this.ended) return;
        this.ended = true;
        const won = this.score > this.enemy;
        const rating = won ? (this.enemy === 0 ? 100 : this.enemy === 1 ? 90 : 80) : (this.score === 2 ? 55 : this.score === 1 ? 40 : 25);
        finish({
          rating, recordValue: rating, won, kcal: COURSES.duel.kcal,
          scoreText: `${this.score} : ${this.enemy}`,
          title: won ? (this.enemy === 0 ? '完胜爆豪！' : this.enemy === 1 ? '压制住了爆豪' : '险胜爆豪') : (this.score === 2 ? '差一点就赢了' : '被爆豪压制了'),
          line: `3 分制模拟战：你拿下 ${this.score} 分，爆豪胜己 ${this.enemy} 分`,
          bestDetail: `模拟战 ${this.score}:${this.enemy}`,
          quote: won ? '……哼，算你有点本事。下次可没这么容易。' : '别磨蹭，看准方向再躲，找着空档就打回来。',
          quoteBy: '爆豪胜己'
        });
      },
      update(dt) {
        if (this.ended) return;
        this.bob += dt;
        if (this.floatT > 0) this.floatT -= dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.bubbleT > 0) this.bubbleT -= dt;
        if (this.sparkT > 0) this.sparkT -= dt;
        if (this.flashT > 0) this.flashT -= dt;
        if (this.beamT > 0) this.beamT -= dt;
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
        ['dodgeT', 'attackT', 'hitT'].forEach((k) => { if (this.player[k] > 0) this.player[k] = Math.max(0, this.player[k] - dt); });
        ['attackT', 'hitT'].forEach((k) => { if (this.foe[k] > 0) this.foe[k] = Math.max(0, this.foe[k] - dt); });
        updateParticles(this.particles, dt);
        if (this.phase === 'intro') {
          this.intro -= dt; if (this.intro <= 0) this.beginExchange();
        } else if (this.phase === 'windup') {
          this.timer -= dt;
          if (this.timer <= 0) {
            this.enemy += 1; this.phase = 'point'; this.timer = 1.05;
            this.player.hitT = 0.45; this.foe.attackT = 0.4; this.shake = 10; this.sparkT = 0.35; this.flashT = 0.2;
            burst(this.particles, 108, 316, 28, ['#fb923c', '#fde68a', '#f97316', '#1f2937', '#fff'], 210);
            this.say('没躲开！', '#fca5a5'); this.bubble = '就这点本事？'; this.bubbleT = 0.95;
            tip(`被爆破击中（${this.score} : ${this.enemy}）`);
          }
        } else if (this.phase === 'counter') {
          this.counterT -= dt;
          if (this.counterT <= 0) {
            this.phase = 'reset'; this.timer = 0.65; this.say('错过反击机会…', '#fde68a'); this.bubble = '哈，怂了？'; this.bubbleT = 0.8;
            tip('错过反击机会，稳住，下一回合来了');
          }
        } else if (this.phase === 'reset') {
          this.timer -= dt; if (this.timer <= 0) this.beginExchange();
        } else if (this.phase === 'point') {
          this.timer -= dt;
          if (this.timer <= 0) {
            if (this.score >= this.target || this.enemy >= this.target) { this.finishDuel(); return; }
            this.beginExchange();
          }
        }
      },
      drawBoom(x, y, k, size) {
        // k: 1 → 0
        const r = size * (0.55 + (1 - k) * 0.7);
        ctx.save(); ctx.translate(x, y); ctx.globalAlpha = clamp(k * 1.6, 0, 1);
        ctx.fillStyle = '#f97316'; ctx.beginPath();
        for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + 0.2, rr2 = i % 2 ? r * 0.62 : r; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath();
        for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7 - 0.1, rr2 = i % 2 ? r * 0.38 : r * 0.7; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
        ctx.closePath(); ctx.fill();
        circle(ctx, 0, 0, r * 0.26, '#fff7ed');
        ctx.restore();
      },
      drawTrainee() {
        const p = this.player; let x = 104, lift = 0, tilt = 0, alpha = 1;
        const dp = p.dodgeT > 0 ? 1 - p.dodgeT / p.dodgeDur : 0;
        if (p.dodgeT > 0) {
          if (p.dodgeDir === 'left') { x -= Math.sin(dp * Math.PI) * 42; tilt = -0.22 * Math.sin(dp * Math.PI); }
          else if (p.dodgeDir === 'right') { x += Math.sin(dp * Math.PI) * 36; tilt = 0.22 * Math.sin(dp * Math.PI); }
          else lift = Math.sin(dp * Math.PI) * 58;
        }
        if (p.hitT > 0) { const k = p.hitT / 0.45; x -= Math.sin(k * Math.PI) * 24; tilt = -0.3 * k; }
        ctx.save(); ctx.translate(x, 356);
        ctx.save(); ctx.globalAlpha = 0.32; ctx.beginPath(); ctx.ellipse(0, 6 + lift * 0.6, 26, 7, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        ctx.translate(0, -lift); ctx.rotate(tilt);
        // 影子/腿
        ctx.strokeStyle = '#10233f'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-7, -18); ctx.lineTo(-12, 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(7, -18); ctx.lineTo(12, 4); ctx.stroke();
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-13, 6, 8, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(13, 6, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
        // 身体
        rr(ctx, -17, -56, 34, 40, 12); ctx.fillStyle = '#0f766e'; ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-4, -54, 8, 34);
        ctx.fillStyle = '#fbbf24'; rr(ctx, -17, -26, 34, 6, 3); ctx.fill();
        // 手臂
        ctx.strokeStyle = '#f5c9a8'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(-15, -46); ctx.lineTo(-25, -28 + Math.sin(this.bob * 4) * 3); ctx.stroke();
        const ap = p.attackT > 0 ? 1 - p.attackT / 0.38 : 0;
        ctx.beginPath(); ctx.moveTo(15, -46); ctx.lineTo(28 + ap * 20, -40 - ap * 12); ctx.stroke();
        if (p.attackT > 0) { circle(ctx, 30 + ap * 22, -42 - ap * 12, 10 + ap * 8, 'rgba(125,211,252,.55)'); circle(ctx, 30 + ap * 22, -42 - ap * 12, 6 + ap * 5, '#e0f2fe'); }
        // 头
        circle(ctx, 0, -70, 16, '#f5c9a8', '#d9a37d', 1.4);
        ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -73, 16.5, Math.PI * 0.92, Math.PI * 2.1); ctx.quadraticCurveTo(11, -62, 0, -63); ctx.quadraticCurveTo(-11, -62, -16.5, -72); ctx.fill();
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(-16, -81, 32, 6);
        ctx.fillStyle = '#38bdf8'; rr(ctx, 4, -74, 12, 5, 2.5); ctx.fill(); // 护目镜
        ctx.fillStyle = '#0f172a'; circle(ctx, -6, -69, 2, '#0f172a'); circle(ctx, 6, -69, 2, '#0f172a');
        ctx.strokeStyle = p.hitT > 0 ? '#b91c1c' : '#7c2d12'; ctx.lineWidth = 1.8;
        ctx.beginPath(); if (p.hitT > 0) { ctx.moveTo(-4, -62); ctx.lineTo(4, -62); } else ctx.arc(0, -64, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        // 围巾
        ctx.fillStyle = '#f8fafc'; rr(ctx, -17, -58, 34, 6, 3); ctx.fill();
        ctx.restore();
      },
      drawBakugo() {
        const f = this.foe;
        let x = f.x, tilt = 0, lift = 0;
        const idle = Math.sin(this.bob * 3.2) * 3;
        if (this.phase === 'windup') { tilt = -0.08 + Math.sin(this.bob * 18) * 0.015; x += 4; }
        if (f.attackT > 0) { const k = 1 - f.attackT / 0.4; x -= Math.sin(Math.min(1, k) * Math.PI) * 26; tilt = -0.22; }
        if (f.hitT > 0) { const k = 1 - f.hitT / 0.48; x += Math.sin(k * Math.PI) * 32; tilt = 0.24 * Math.sin(k * Math.PI); }
        ctx.save(); ctx.translate(x, 356);
        ctx.save(); ctx.globalAlpha = 0.32; ctx.beginPath(); ctx.ellipse(0, 6, 27, 7, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        ctx.translate(0, idle - lift); ctx.rotate(tilt);
        // 腿
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(-13, 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(8, -20); ctx.lineTo(13, 4); ctx.stroke();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(-13, -2, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(13, -2, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(-14, 6, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(14, 6, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        // 身体
        rr(ctx, -19, -58, 38, 42, 12); ctx.fillStyle = '#111827'; ctx.fill();
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-11, -52); ctx.lineTo(11, -28); ctx.moveTo(11, -52); ctx.lineTo(-11, -28); ctx.stroke();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-9, -58, 18, 5);
        // 手臂（带大手榴弹护手）
        const wind = this.phase === 'windup';
        const swing = f.attackT > 0 ? Math.sin((1 - f.attackT / 0.4) * Math.PI) : 0;
        const armY = wind ? -64 : f.hitT > 0 ? -38 : -40;
        const armX = wind ? 28 : f.attackT > 0 ? -26 - swing * 8 : 26;
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(16, -48); ctx.lineTo(armX, armY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-16, -48); ctx.lineTo(wind ? -28 : -25, wind ? -62 : -38); ctx.stroke();
        // 手榴弹护手（绿色）
        const ga = (gx, gy, rot) => {
          ctx.save(); ctx.translate(gx, gy); ctx.rotate(rot || 0);
          rr(ctx, -13, -12, 26, 24, 8); ctx.fillStyle = '#4d7c0f'; ctx.fill();
          ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#365314'; ctx.fillRect(-13, -3, 26, 6);
          ctx.fillStyle = '#dc2626'; circle(ctx, 7, -12, 3.5, '#dc2626');
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(9, -9, 5, Math.PI, Math.PI * 1.8); ctx.stroke();
          ctx.restore();
        };
        ga(armX, armY, f.attackT > 0 ? -0.6 : wind ? -0.5 : 0.2);
        ga(wind ? -28 : -25, wind ? -62 : -38, wind ? 0.5 : 0.2);
        if (wind || f.attackT > 0) {
          // 护手火花
          for (let i = 0; i < 3; i++) { const a = this.bob * 10 + i * 2.1; circle(ctx, armX + Math.cos(a) * 15, armY + Math.sin(a) * 13, 2.4, i % 2 ? '#fde68a' : '#fb923c'); }
        }
        // 头
        circle(ctx, 0, -72, 16.5, '#f5c9a8', '#d9a37d', 1.4);
        // 刺猬头
        ctx.fillStyle = '#f5d47a'; ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 1.2;
        const spikes = [[-17, -78, -24, -92, -10, -86], [-10, -86, -8, -100, 0, -88], [0, -88, 8, -101, 10, -86], [10, -86, 22, -94, 16, -80], [-17, -78, -12, -94, -4, -86]];
        spikes.forEach(([ax, ay, bx, by, cx, cy]) => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill(); ctx.stroke(); });
        ctx.fillStyle = '#f5d47a'; ctx.beginPath(); ctx.arc(0, -76, 16.5, Math.PI * 1.02, Math.PI * 2); ctx.fill();
        // 黑色眼罩与红眼
        ctx.fillStyle = '#111827'; rr(ctx, -15, -78, 30, 9, 4); ctx.fill();
        ctx.fillStyle = '#ef4444'; circle(ctx, -6, -73.5, 2.7, '#ef4444'); circle(ctx, 6, -73.5, 2.7, '#ef4444');
        if (f.hitT > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -76); ctx.lineTo(-3, -71); ctx.moveTo(-3, -76); ctx.lineTo(-9, -71); ctx.moveTo(3, -76); ctx.lineTo(9, -71); ctx.moveTo(9, -76); ctx.lineTo(3, -71); ctx.stroke(); }
        // 嘴
        ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        if (this.phase === 'counter') { ctx.beginPath(); ctx.ellipse(0, -63, 3.5, 4, 0, 0, Math.PI * 2); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(-5, -63); ctx.quadraticCurveTo(0, -59, 5, -64); ctx.stroke(); }
        // 汗珠
        if (this.phase === 'counter' || f.hitT > 0) { ctx.fillStyle = '#7dd3fc'; circle(ctx, 16, -84, 2.6, '#7dd3fc'); }
        ctx.restore();
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.3) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        // 训练馆背景
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#130f24'); bg.addColorStop(0.56, '#261a3a'); bg.addColorStop(0.58, '#3a2b4c'); bg.addColorStop(1, '#171225');
        ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
        // 聚光灯
        ctx.save(); ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(70, 58); ctx.lineTo(20, 356); ctx.lineTo(160, 356); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.moveTo(290, 58); ctx.lineTo(200, 356); ctx.lineTo(348, 356); ctx.closePath(); ctx.fill();
        ctx.restore();
        // 背景字
        txt(ctx, 'HERO TRAINING', 180, 118, 14, 'rgba(248,250,252,.12)', 'center', 900);
        // 地面
        const floor = ctx.createLinearGradient(0, 352, 0, H);
        floor.addColorStop(0, '#43345c'); floor.addColorStop(1, '#1d1630');
        ctx.fillStyle = floor; ctx.beginPath(); ctx.moveTo(0, 356); ctx.lineTo(360, 356); ctx.lineTo(400, 520); ctx.lineTo(-40, 520); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) { const k = i / 4; ctx.beginPath(); ctx.moveTo(30 + k * 300, 356); ctx.lineTo(-30 + k * 420, 520); ctx.stroke(); }
        // 格斗线
        ctx.fillStyle = 'rgba(251,146,60,.18)'; ctx.beginPath(); ctx.ellipse(180, 362, 150, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(253,230,138,.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.ellipse(180, 362, 132, 23, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);

        // 爆豪的蓄爆光效
        if (this.phase === 'windup') {
          const pulse = 0.25 + 0.15 * Math.sin(this.bob * 14);
          ctx.save(); ctx.globalAlpha = pulse; circle(ctx, 270, 322, 66, '#f97316'); ctx.restore();
        }
        // 角色
        this.drawBakugo();
        this.drawTrainee();
        // 爆炸与冲击
        if (this.foe.attackT > 0) { const k = this.foe.attackT / 0.4; this.drawBoom(this.foe.x - 72, 322, k, 62); }
        if (this.foe.hitT > 0) { const k = this.foe.hitT / 0.48; this.drawBoom(this.foe.x - 8, 306, k, 58); }
        if (this.beamT > 0) {
          ctx.save(); ctx.globalAlpha = clamp(this.beamT / 0.27, 0, 1);
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(136, 318); ctx.lineTo(250, 308); ctx.stroke();
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(136, 322); ctx.lineTo(250, 312); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(136, 314); ctx.lineTo(250, 304); ctx.stroke();
          ctx.restore();
        }
        drawParticles(ctx, this.particles);

        // 中央提示
        if (this.phase === 'windup') {
          const k = clamp(this.timer / (this.dirTimer || 1), 0, 1);
          ctx.save(); ctx.globalAlpha = 0.96;
          circle(ctx, 180, 146, 54, 'rgba(8,12,26,.62)', 'rgba(255,255,255,.16)', 2);
          circle(ctx, 180, 146, 34 + k * 20, null, 'rgba(253,186,116,.45)', 2.5);
          circle(ctx, 180, 146, 17, null, '#fde68a', 3.5);
          drawDirArrow(ctx, this.dir, 180, 145, 21, this.dir === 'up' ? '#fde68a' : this.dir === 'left' ? '#93c5fd' : '#fca5a5');
          txt(ctx, `闪避 · ${this.dirLabel(this.dir)}`, 180, 216, 14, '#fef3c7', 'center', 800);
          ctx.restore();
        } else if (this.phase === 'counter') {
          ctx.save(); ctx.globalAlpha = 0.92 + Math.sin(Date.now() / 85) * 0.08;
          txt(ctx, '反击！任意方向快滑！', 180, 146, 17, '#86efac', 'center', 900);
          const k = clamp(this.counterT / 1.32, 0, 1);
          rr(ctx, 78, 166, 204, 8, 4); ctx.fillStyle = 'rgba(8,12,26,.6)'; ctx.fill();
          rr(ctx, 80, 168, 200 * k, 4, 2); ctx.fillStyle = '#4ade80'; ctx.fill();
          ctx.restore();
        } else if (this.phase === 'intro') {
          ctx.save(); ctx.globalAlpha = 0.95;
          rr(ctx, 84, 118, 192, 62, 16); ctx.fillStyle = 'rgba(8,12,26,.72)'; ctx.fill();
          txt(ctx, '模拟战', 180, 138, 12, '#fca5a5', 'center', 800);
          txt(ctx, 'VS 爆豪胜己', 180, 160, 19, '#fde68a', 'center', 900);
          ctx.restore();
        }

        // 爆豪气泡
        if (this.bubbleT > 0 && this.bubble) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.bubbleT / 0.2);
          ctx.font = '800 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
          const tw = ctx.measureText(this.bubble).width + 20;
          const bx = clamp(this.foe.x + 8, tw / 2 + 8, 352 - tw / 2), by = 236;
          rr(ctx, bx - tw / 2, by - 14, tw, 28, 12); ctx.fillStyle = 'rgba(248,250,252,.94)'; ctx.fill();
          ctx.fillStyle = 'rgba(248,250,252,.94)'; ctx.beginPath(); ctx.moveTo(bx - 6, by + 13); ctx.lineTo(bx + 4, by + 13); ctx.lineTo(bx - 2, by + 24); ctx.closePath(); ctx.fill();
          txt(ctx, this.bubble, bx, by, 12, '#1f2937', 'center', 800);
          ctx.restore();
        }

        // HUD
        drawTopHud(ctx, '💥 个性对决', `你 ${this.score} : ${this.enemy} 爆豪`, '先到 3 分');
        for (let i = 0; i < this.target; i++) {
          circle(ctx, 28 + i * 16, 78, 5, i < this.score ? '#2dd4bf' : 'rgba(148,163,184,.3)');
          circle(ctx, 332 - i * 16, 78, 5, i < this.enemy ? '#fb7185' : 'rgba(148,163,184,.3)');
        }
        // 消息
        if (this.msgT > 0 && this.msg) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.msgT / 0.25);
          rr(ctx, 80, 250, 200, 36, 18); ctx.fillStyle = 'rgba(8,12,26,.72)'; ctx.fill();
          txt(ctx, this.msg, 180, 268, 16, this.msgColor, 'center', 900);
          ctx.restore();
        }
        if (this.flashT > 0) { ctx.save(); ctx.globalAlpha = this.flashT * 1.6; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(180, 300, 240, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    return G;
  }
/* ================= 4. 体测投掷（力量） ================= */
  function makeThrow({ ctx, tip, finish }) {
    const DIST_Y = (d) => 434 - d * 1.78;
    const HAND = { x: 180, y: 432 };
    const G = {
      ended: false, phase: 'aim', throwNo: 1, results: [], markers: [], maxDist: 0, wind: 0,
      drag: { active: false, sx: 0, sy: 0, x: 0, y: 0, dx: 0, dy: 0, k: 0, preview: 0, perfect: false, over: false, lateral: 0, valid: false },
      ball: null, landT: 0, throwAnim: 0, particles: [], shake: 0, msg: '', msgT: 0, msgColor: '#fff', floatText: '', floatT: 0, bob: 0, flashT: 0, trail: [],
      init() {
        this.wind = pick([-3, -2, 0, 0, 0, 2, 3]);
        this.phase = 'aim'; this.throwNo = 1; this.results = []; this.markers = []; this.maxDist = 0;
        tip('从下方按住往正上方滑，滑到绿色发力区松手；注意右上角风向！');
      },
      windText() { return this.wind > 0 ? `顺风 +${this.wind}` : this.wind < 0 ? `逆风 ${this.wind}` : '无风'; },
      calcDist(dx, dy) {
        const dist = Math.hypot(dx, dy);
        if (dy > -30 || dist < 40) return 0;
        const k = clamp(dist / 205, 0, 1.6);
        let base;
        if (k <= 1.16) base = 100 * Math.min(k, 1.0);
        else base = Math.max(38, 86 - (k - 1.16) * 70);
        const factor = 1 - Math.min(0.62, Math.abs(dx) / 340);
        let d = base * factor;
        if (this.isPerfect(dx, dy)) d += 5;
        d += this.wind;
        return clamp(d, 5, 100);
      },
      isPerfect(dx, dy) {
        const dist = Math.hypot(dx, dy); const k = dist / 205;
        return dy <= -30 && k >= 0.86 && k <= 1.12 && Math.abs(dx) <= 24;
      },
      setDragFrom(p) {
        const d = this.drag; d.x = p.x; d.y = p.y; d.dx = p.x - d.sx; d.dy = p.y - d.sy;
        const dist = Math.hypot(d.dx, d.dy);
        d.k = clamp(dist / 205, 0, 1.6); d.lateral = Math.abs(d.dx);
        d.over = d.k > 1.16; d.perfect = this.isPerfect(d.dx, d.dy);
        d.valid = d.dy <= -30 && dist >= 40;
        d.preview = this.calcDist(d.dx, d.dy);
      },
      onDown(p) {
        if (this.phase !== 'aim') return;
        if (p.y < 290) { tip('从下方训练生附近按住，再往正上方滑'); return; }
        const d = this.drag; d.active = true; d.sx = p.x; d.sy = p.y; d.x = p.x; d.y = p.y; d.dx = 0; d.dy = 0; d.k = 0; d.preview = 0; d.perfect = false; d.over = false; d.lateral = 0; d.valid = false;
      },
      onMove(p) {
        if (this.phase !== 'aim' || !this.drag.active) return;
        this.setDragFrom(p);
      },
      onUp(sw) {
        if (this.phase !== 'aim' || !this.drag.active) return;
        this.setDragFrom({ x: sw.ex, y: sw.ey });
        const d = this.drag; d.active = false;
        if (!d.valid) {
          this.msg = '往正上方滑长一点再松手'; this.msgColor = '#fca5a5'; this.msgT = 0.9;
          tip('往正上方滑长一点，滑到绿色发力区再松手');
          return;
        }
        this.startThrow(d.dx, d.dy, d.k, d.preview, d.perfect, d.over);
      },
      startThrow(dx, dy, k, dist, perfect, over) {
        const landX = clamp(180 + dx * 0.75, 74, 286);
        const landY = DIST_Y(dist);
        const dur = 0.72 + dist * 0.0042;
        this.ball = { dx, dy, dist, perfect, over, landX, landY, t: 0, dur, arcH: 60 + dist * 0.62 };
        this.phase = 'fly'; this.throwAnim = 0.42; this.trail = [];
        this.shake = 3;
        burst(this.particles, 180, 444, 10, ['#fde68a', '#fff', '#fbbf24'], 90);
        if (perfect) tip('完美发力！看这一投——', 'good');
        else if (over) tip('滑过头了，力度有点散…');
        else tip('出手！');
      },
      landBall() {
        const b = this.ball; if (!b) return;
        const dist = clamp(b.dist, 0, 100);
        const rec = { dist: Number(dist.toFixed(1)), perfect: b.perfect, over: b.over, landX: b.landX, landY: b.landY, num: this.throwNo };
        this.results.push(rec); this.markers.push(rec);
        this.maxDist = Math.max(this.maxDist, dist);
        floatAt(this, `${dist.toFixed(1)} 米`, b.landX, b.landY - 28, b.perfect ? '#fde68a' : '#fff', 24);
        burst(this.particles, b.landX, b.landY, 16, ['#d9f99d', '#fde68a', '#fff', '#a3e635'], 120);
        this.shake = 4;
        if (b.perfect) { this.flashT = 0.16; this.msg = '完美！'; this.msgColor = '#fde68a'; }
        else if (b.over) { this.msg = '用力过猛！'; this.msgColor = '#fca5a5'; }
        else if (dist >= 80) { this.msg = '好远！'; this.msgColor = '#86efac'; }
        else if (dist < 45) { this.msg = '力度不够…'; this.msgColor = '#fca5a5'; }
        else { this.msg = '出手！'; this.msgColor = '#e2e8f0'; }
        this.msgT = 0.9;
        tip(`${dist.toFixed(1)} 米！${b.perfect ? '完美发力！' : b.over ? '滑过头了，注意别超过绿色区' : dist >= 80 ? '漂亮！' : '调整力度和方向，再来一投'}`, b.perfect ? 'good' : '');
        this.phase = 'land'; this.landT = 1.15;
      },
      finishThrow() {
        if (this.ended) return;
        this.ended = true;
        const maxDist = this.maxDist;
        const rating = clamp(Math.round(maxDist), 0, 100);
        const detail = this.results.map((r) => r.dist.toFixed(1)).join(' / ');
        finish({
          rating, recordValue: rating, won: maxDist >= 75, kcal: COURSES.throw.kcal,
          scoreText: `最远 ${maxDist.toFixed(1)} 米`,
          title: rating >= 92 ? '怪力全开！' : rating >= 80 ? '漂亮的投掷' : rating >= 62 ? '力度掌握不错' : rating >= 45 ? '还有提升空间' : '先把滑动手感找准',
          line: `3 次投掷：${detail} 米`,
          bestDetail: `最远 ${maxDist.toFixed(1)} 米（${detail}）`,
          quote: maxDist >= 85 ? '……不错，力气用在了对的地方。' : maxDist >= 65 ? '还行。角度再稳一点，还能更远。' : '别光用蛮力，先把滑动的长度和方向控制稳。',
          quoteBy: '相泽消太'
        });
      },
      update(dt) {
        if (this.ended) return;
        this.bob += dt;
        if (this.msgT > 0) this.msgT -= dt;
        if (this.floatT > 0) this.floatT -= dt;
        if (this.flashT > 0) this.flashT -= dt;
        if (this.throwAnim > 0) this.throwAnim = Math.max(0, this.throwAnim - dt);
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
        updateParticles(this.particles, dt);
        if (this.phase === 'fly' && this.ball) {
          const b = this.ball; b.t += dt / b.dur;
          const t = clamp(b.t, 0, 1);
          const bx = HAND.x + (b.landX - HAND.x) * t;
          const by = HAND.y + (b.landY - HAND.y) * t - Math.sin(Math.PI * t) * b.arcH;
          this.trail.push([bx, by]);
          if (this.trail.length > 18) this.trail.shift();
          if (b.t >= 1) { b.t = 1; this.landBall(); }
        } else if (this.phase === 'land') {
          this.landT -= dt;
          if (this.landT <= 0) {
            if (this.results.length >= 3) { this.finishThrow(); return; }
            this.throwNo = this.results.length + 1; this.phase = 'aim'; this.ball = null; this.trail = [];
            this.wind = pick([-3, -2, 0, 0, 0, 2, 3]);
            this.msg = ''; this.msgT = 0;
            tip(`第 ${this.throwNo}/3 投：${this.windText()}；按住往正上方滑，滑到绿区松手`);
          }
        }
      },
      drawField() {
        // 天空
        const sky = ctx.createLinearGradient(0, 0, 0, 310);
        sky.addColorStop(0, '#14284b'); sky.addColorStop(0.45, '#2f6fd0'); sky.addColorStop(0.82, '#8ec5ff'); sky.addColorStop(1, '#fde68a');
        ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, 330);
        // 云
        ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff';
        [[64, 118, 30], [86, 112, 22], [40, 114, 22], [268, 142, 26], [292, 136, 20], [246, 138, 18]].forEach(([x, y, r]) => circle(ctx, x, y, r, '#fff'));
        ctx.restore();
        // 风线
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const yy = 96 + i * 22; const xx = ((this.bob * (30 + Math.abs(this.wind) * 14) * (this.wind < 0 ? -1 : 1) + i * 95) % 440 + 440) % 440 - 40;
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 30, yy); ctx.stroke();
        }
        ctx.restore();
        // 校舍
        ctx.save();
        ctx.fillStyle = '#27405e'; ctx.fillRect(110, 250, 152, 56);
        ctx.fillStyle = '#1e3350'; ctx.fillRect(126, 238, 120, 14);
        ctx.fillStyle = '#3b5a7e'; ctx.fillRect(170, 228, 32, 14);
        circle(ctx, 186, 270, 12, '#f8fafc', '#94a3b8', 2);
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(186, 270); ctx.lineTo(186, 262); ctx.moveTo(186, 270); ctx.lineTo(192, 272); ctx.stroke();
        txt(ctx, '雄英高中', 186, 294, 9.5, 'rgba(226,232,240,.85)', 'center', 800);
        ctx.fillStyle = 'rgba(253,230,138,.55)';
        for (let r = 0; r < 2; r++) for (let c2 = 0; c2 < 8; c2++) ctx.fillRect(116 + c2 * 18, 278 + r * 11 - 56, 9, 6);
        ctx.restore();
        // 树
        [[36, 300], [62, 306], [318, 302], [338, 308]].forEach(([x, y]) => { circle(ctx, x, y - 12, 14, '#166534'); circle(ctx, x + 8, y - 18, 11, '#15803d'); });
        // 草地
        const field = ctx.createLinearGradient(0, 300, 0, H);
        field.addColorStop(0, '#2f8f55'); field.addColorStop(0.5, '#1f7a45'); field.addColorStop(1, '#14532d');
        ctx.fillStyle = field; ctx.fillRect(-10, 300, W + 20, 230);
        // 割草纹
        ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#ecfccb';
        for (let i = 0; i < 6; i++) { const y1 = 312 + i * 36, y2 = y1 + 18; ctx.beginPath(); ctx.moveTo(-10, y1); ctx.lineTo(370, y1); ctx.lineTo(370, y2); ctx.lineTo(-10, y2 + 4); ctx.closePath(); ctx.fill(); }
        ctx.restore();
        // 距离弧线
        [20, 40, 60, 80, 100].forEach((d) => {
          const y = DIST_Y(d); const bend = 16 - d * 0.08;
          ctx.save(); ctx.strokeStyle = d === 100 ? 'rgba(253,224,71,.75)' : 'rgba(255,255,255,.42)'; ctx.lineWidth = d === 100 ? 2.4 : 1.6;
          ctx.beginPath(); ctx.moveTo(8, y); ctx.quadraticCurveTo(180, y + bend, 352, y); ctx.stroke();
          txt(ctx, `${d}m`, 15, y - 6, 9.5, d === 100 ? '#fde68a' : 'rgba(255,255,255,.78)', 'left', 800);
          ctx.restore();
        });
        // 跑道
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(-10, 470); ctx.lineTo(370, 470); ctx.lineTo(370, 520); ctx.lineTo(-10, 520); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 474); ctx.lineTo(370, 474); ctx.stroke();
      },
      drawAizawa() {
        const x = 56, y = 462 + Math.sin(this.bob * 1.8) * 1.2;
        ctx.save(); ctx.translate(x, y);
        ctx.save(); ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.ellipse(0, 6, 20, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        // 腿
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(-8, 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(6, -22); ctx.lineTo(8, 4); ctx.stroke();
        // 身体
        rr(ctx, -15, -52, 30, 34, 10); ctx.fillStyle = '#1f2937'; ctx.fill();
        // 捕捉武器（灰围巾）
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-14, -46); ctx.quadraticCurveTo(0, -36, 15, -44); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, -44); ctx.quadraticCurveTo(24, -24, 20, -8); ctx.stroke();
        // 手臂抱胸
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-13, -42); ctx.lineTo(4, -32); ctx.stroke(); ctx.beginPath(); ctx.moveTo(13, -42); ctx.lineTo(-2, -34); ctx.stroke();
        // 头
        circle(ctx, 0, -64, 13, '#f5c9a8', '#d9a37d', 1.3);
        ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(-14, -64); ctx.quadraticCurveTo(-12, -84, 2, -80); ctx.quadraticCurveTo(14, -80, 14, -62); ctx.lineTo(11, -54); ctx.quadraticCurveTo(9, -68, 2, -72); ctx.quadraticCurveTo(-8, -68, -10, -54); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-7, -61); ctx.lineTo(-2, -61); ctx.moveTo(2, -61); ctx.lineTo(7, -61); ctx.stroke();
        ctx.fillStyle = 'rgba(71,85,105,.5)'; ctx.fillRect(-5, -54, 10, 2.4);
        ctx.restore();
      },
      drawPlayer() {
        const y = 456 + Math.sin(this.bob * 3) * 1.5;
        const t = this.throwAnim > 0 ? 1 - this.throwAnim / 0.42 : 0;
        ctx.save(); ctx.translate(176, y);
        ctx.save(); ctx.globalAlpha = 0.32; ctx.beginPath(); ctx.ellipse(0, 8, 30, 7, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
        // 腿
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-9, -26); ctx.lineTo(-12, 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(9, -26); ctx.lineTo(12, 4); ctx.stroke();
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-13, 6, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(13, 6, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        // 身体（背面）
        rr(ctx, -21, -64, 42, 42, 13); ctx.fillStyle = '#0f766e'; ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-17, -42, 34, 5);
        txt(ctx, 'HERO', 0, -54, 9, '#f8fafc', 'center', 900);
        // 左臂
        ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(-19, -56); ctx.lineTo(-27, -34); ctx.stroke();
        circle(ctx, -27, -32, 5, '#f5c9a8');
        // 右臂（投掷）
        const armAng = t > 0 ? Math.sin(Math.min(1, t) * Math.PI) : 0;
        ctx.save(); ctx.translate(19, -56); ctx.rotate(-armAng * 2.2);
        ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, 26); ctx.stroke();
        circle(ctx, 7, 28, 5.2, '#f5c9a8');
        if (t > 0 && t < 0.4) circle(ctx, 7, 30, 7, '#fff', '#b91c1c', 2);
        ctx.restore();
        // 头（背面）
        circle(ctx, 0, -78, 17, '#1f2937');
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(-17, -84, 34, 6);
        ctx.fillStyle = '#f5c9a8'; ctx.beginPath(); ctx.ellipse(0, -66, 8, 6, 0, 0, Math.PI); ctx.fill();
        ctx.restore();
      },
      drawBallAndPreview() {
        // 拖动预览
        if (this.phase === 'aim' && this.drag.active && this.drag.valid) {
          const d = this.drag; const landX = clamp(180 + d.dx * 0.75, 74, 286); const landY = DIST_Y(d.preview);
          const col = d.perfect ? '#86efac' : d.over ? '#fca5a5' : '#fde68a';
          ctx.save();
          ctx.setLineDash([6, 6]); ctx.strokeStyle = `${col}cc`; ctx.lineWidth = 2.4;
          const mx = (HAND.x + landX) / 2, my = Math.min(HAND.y, landY) - (60 + d.preview * 0.45);
          ctx.beginPath(); ctx.moveTo(HAND.x, HAND.y - 10); ctx.quadraticCurveTo(mx, my, landX, landY); ctx.stroke();
          ctx.setLineDash([]);
          circle(ctx, landX, landY, 15 + Math.sin(this.bob * 8) * 2, null, col, 2.4);
          circle(ctx, landX, landY, 4, col);
          rr(ctx, landX - 28, landY - 44, 56, 22, 11); ctx.fillStyle = 'rgba(7,12,24,.82)'; ctx.fill();
          txt(ctx, `${d.preview.toFixed(1)}m`, landX, landY - 33, 12, col, 'center', 900);
          ctx.restore();
          // 力度条
          const gx = 326, gy = 354, gh = 116, gw = 12;
          ctx.save();
          rr(ctx, gx - 4, gy - 20, gw + 8, gh + 40, 8); ctx.fillStyle = 'rgba(7,12,24,.62)'; ctx.fill();
          txt(ctx, '发力', gx + 2, gy - 9, 10, '#e2e8f0', 'center', 800);
          rr(ctx, gx, gy, gw, gh, 6); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
          // 绿区（k 0.86~1.12 / 1.6）
          const zTop = gy + gh * (1 - 1.12 / 1.6), zBot = gy + gh * (1 - 0.86 / 1.6);
          rr(ctx, gx, zTop, gw, zBot - zTop, 3); ctx.fillStyle = 'rgba(134,239,172,.75)'; ctx.fill();
          const kh = Math.min(1, d.k / 1.6);
          const fy = gy + gh * (1 - kh);
          rr(ctx, gx, fy, gw, gy + gh - fy, 3); ctx.fillStyle = d.over ? '#f87171' : d.perfect ? '#4ade80' : '#fbbf24'; ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillRect(gx - 4, fy - 1.5, gw + 8, 3);
          ctx.restore();
        }
        // 落点标记
        this.markers.forEach((m) => {
          ctx.save();
          ctx.fillStyle = m.perfect ? '#fde68a' : 'rgba(248,250,252,.9)';
          ctx.strokeStyle = 'rgba(7,12,24,.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(m.landX, m.landY, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          txt(ctx, String(m.num), m.landX, m.landY + 0.5, 9, '#0f172a', 'center', 900);
          hline(ctx, m.landX, m.landY - 8, m.landX, m.landY - 20, m.perfect ? '#fde68a' : 'rgba(255,255,255,.8)', 2);
          rr(ctx, m.landX - 24, m.landY - 36, 48, 16, 8); ctx.fillStyle = 'rgba(7,12,24,.78)'; ctx.fill();
          txt(ctx, `${m.dist.toFixed(1)}m`, m.landX, m.landY - 28, 9.5, m.perfect ? '#fde68a' : '#fff', 'center', 800);
          ctx.restore();
        });
        // 飞行中的球
        if (this.ball) {
          const b = this.ball; const t = clamp(b.t, 0, 1);
          const bx = HAND.x + (b.landX - HAND.x) * t;
          const by = HAND.y + (b.landY - HAND.y) * t - Math.sin(Math.PI * t) * b.arcH;
          ctx.save();
          // 轨迹
          if (this.trail.length > 1) {
            ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 5]); ctx.beginPath();
            this.trail.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
          }
          // 地面投影
          const gy = b.landY - (b.landY - 450) * (1 - t) * 0.25;
          ctx.globalAlpha = 0.25 * t; ctx.beginPath(); ctx.ellipse(bx, b.landY + 3, 4 + 6 * t, 2 + 2.5 * t, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.globalAlpha = 1;
          const r = 7.5 - 3.2 * t;
          circle(ctx, bx, by, r, '#fff', '#b91c1c', 1.6);
          ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(bx - r * 0.3, by, r * 0.75, -0.9, 0.9); ctx.stroke();
          ctx.beginPath(); ctx.arc(bx + r * 0.3, by, r * 0.75, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
          ctx.restore();
        }
      },
      draw() {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        if (this.shake > 0.3) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        this.drawField();
        this.drawAizawa();
        this.drawPlayer();
        this.drawBallAndPreview();
        drawParticles(ctx, this.particles);
        // HUD
        drawTopHud(ctx, '🥎 体测投掷', `第 ${Math.min(this.throwNo, 3)}/3 投`, `最远 ${this.maxDist.toFixed(1)}m`);
        // 风向
        ctx.save();
        rr(ctx, 250, 72, 92, 22, 11); ctx.fillStyle = 'rgba(7,12,24,.58)'; ctx.fill();
        const wcol = this.wind > 0 ? '#86efac' : this.wind < 0 ? '#fca5a5' : '#cbd5e1';
        txt(ctx, `🍃 ${this.windText()}`, 296, 83.5, 11, wcol, 'center', 800);
        ctx.restore();
        // 起始提示
        if (this.phase === 'aim' && !this.drag.active && this.results.length === 0 && this.throwNo === 1) {
          ctx.save(); ctx.globalAlpha = 0.85 + Math.sin(this.bob * 4) * 0.15;
          drawDirArrow(ctx, 'up', 180, 372, 12, '#fef3c7');
          txt(ctx, '按住往正上方滑', 180, 398, 12, '#fef3c7', 'center', 800);
          ctx.restore();
        }
        // 消息
        if (this.msgT > 0 && this.msg) {
          ctx.save(); ctx.globalAlpha = Math.min(1, this.msgT / 0.25);
          ctx.font = '900 20px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,15,30,.72)';
          ctx.strokeText(this.msg, 180, 300); ctx.fillStyle = this.msgColor; ctx.fillText(this.msg, 180, 300);
          ctx.restore();
        }
        if (this.flashT > 0) { ctx.save(); ctx.globalAlpha = this.flashT * 2.4; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
        drawFloater(ctx, this);
        ctx.restore();
      },
      destroy() {}
    };
    return G;
  }

  /* ================= 事件委托与导出 ================= */
  function bind() {
    const el = app(); if (!el || el.__spBound) return;
    el.__spBound = true;
    el.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-sp-tab]');
      if (tabBtn) {
        if (ui.view !== 'list') return;
        ui.tab = tabBtn.dataset.spTab === 'archive' ? 'archive' : 'home';
        render(); return;
      }
      const btn = e.target.closest('[data-sp-action]');
      if (!btn) return;
      const act = btn.dataset.spAction;
      if (act === 'close') {
        stopGame(); try { if (host.closeAllApps) host.closeAllApps(); } catch (err) {}
        return;
      }
      if (act === 'play') { startCourse(btn.dataset.sport); return; }
      if (act === 'random') {
        if (ui.view !== 'list') return;
        const id = pick(COURSE_ORDER); const d = COURSES[id];
        toast(`教官安排了：${d.icon} ${d.name}`, 1500);
        startCourse(id); return;
      }
      if (act === 'leave-game') { leaveGameToList(); return; }
      if (act === 'again') { const id = ui.courseId || (ui.result && ui.result.sportId); if (id) startCourse(id); return; }
      if (act === 'to-home') { leaveGameToList(); return; }
    });
    window.addEventListener('blur', () => { if (game && game.drag) game.drag.active = false; });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game && game.drag) game.drag.active = false;
    });
  }

  window.renderSportApp = function renderSportApp() {
    try { openSport(); } catch (err) { console.error('[sport] open failed', err); toast('雄英训练加载失败：' + (err && err.message ? err.message : err), 3000); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();