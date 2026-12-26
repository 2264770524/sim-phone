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
  const simClock = () => { const s = st(); return (s && s.clock) || Date.now(); };
  const hashStr = (str) => { let h = 2166136261; const t = String(str || ''); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const makeRng = (seedStr) => {
    let a = hashStr(seedStr);
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms || 8000))]);
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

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
    return {
      version: 4, best: {}, bestDetail: {}, plays: {}, sessions: 0, calories: 0, lastDay: '', streak: 0, bestStreak: 0,
      daily: { day: '', games: 0, target: 2, done: false }, history: [],
      social: { watched: {}, feed: [] },
      world: { day: '', sessions: [], seq: 0 },
      appointments: [], incoming: [], incomingSeq: 0,
      festival: { lastDay: '', lastResult: null, run: null, medals: { gold: 0, silver: 0, bronze: 0 } },
      license: { passed: false, day: '', attempts: 0, lastTryDay: '', best: 0, last: null },
      examRun: null
    };
  }
  function ensureSport(s) {
    if (!s) return null;
    if (!s.sport || typeof s.sport !== 'object') s.sport = freshSport();
    const ver = Number(s.sport.version) || 1;
    if (ver < 2) {
      const old = s.sport;
      const keep = {
        sessions: Number.isFinite(old.sessions) ? old.sessions : 0,
        lastDay: typeof old.lastDay === 'string' ? old.lastDay : '',
        streak: Number.isFinite(old.streak) ? old.streak : 0,
        bestStreak: Number.isFinite(old.bestStreak) ? old.bestStreak : 0,
        calories: Number.isFinite(old.calories) ? old.calories : 0
      };
      s.sport = Object.assign(freshSport(), keep);
    } else if (ver < 3) {
      s.sport.version = 4;
    }
    const sp = s.sport;
    sp.version = 4;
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
    if (!sp.social || typeof sp.social !== 'object') sp.social = { watched: {}, feed: [] };
    if (!sp.social.watched || typeof sp.social.watched !== 'object') sp.social.watched = {};
    if (!Array.isArray(sp.social.feed)) sp.social.feed = [];
    if (!sp.world || typeof sp.world !== 'object') sp.world = { day: '', sessions: [], seq: 0 };
    if (!Array.isArray(sp.world.sessions)) sp.world.sessions = [];
    if (!Number.isFinite(sp.world.seq)) sp.world.seq = 0;
    if (sp.world.day !== todayKey()) sp.world = { day: todayKey(), sessions: [], seq: sp.world.seq || 0 };
    const keys = Object.keys(sp.social.watched);
    if (keys.length > 80) {
      keys.sort((a, b) => ((sp.social.watched[a] && sp.social.watched[a].ts) || 0) - ((sp.social.watched[b] && sp.social.watched[b].ts) || 0));
      keys.slice(0, keys.length - 60).forEach(k => { delete sp.social.watched[k]; });
    }
    if (sp.social.feed.length > 24) sp.social.feed = sp.social.feed.slice(0, 24);
    if (!Array.isArray(sp.appointments)) sp.appointments = [];
    if (sp.appointments.length > 12) sp.appointments = sp.appointments.slice(-12);
    if (!Array.isArray(sp.incoming)) sp.incoming = [];
    if (sp.incoming.length > 12) sp.incoming = sp.incoming.slice(-12);
    if (!Number.isFinite(sp.incomingSeq)) sp.incomingSeq = 0;
    if (!sp.festival || typeof sp.festival !== 'object') sp.festival = { lastDay: '', lastResult: null, run: null };
    if (typeof sp.festival.lastDay !== 'string') sp.festival.lastDay = '';
    if (!('lastResult' in sp.festival)) sp.festival.lastResult = null;
    if (!('run' in sp.festival)) sp.festival.run = null;
    if (!sp.festival.medals || typeof sp.festival.medals !== 'object') sp.festival.medals = { gold: 0, silver: 0, bronze: 0 };
    ['gold', 'silver', 'bronze'].forEach(k => { if (!Number.isFinite(sp.festival.medals[k])) sp.festival.medals[k] = 0; });
    if (!sp.license || typeof sp.license !== 'object') sp.license = { passed: false, day: '', attempts: 0, lastTryDay: '', best: 0, last: null };
    if (typeof sp.license.passed !== 'boolean') sp.license.passed = false;
    if (typeof sp.license.day !== 'string') sp.license.day = '';
    if (!Number.isFinite(sp.license.attempts)) sp.license.attempts = 0;
    if (typeof sp.license.lastTryDay !== 'string') sp.license.lastTryDay = '';
    if (!Number.isFinite(sp.license.best)) sp.license.best = 0;
    if (!('last' in sp.license)) sp.license.last = null;
    if (!('examRun' in sp)) sp.examRun = null;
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
    sp.history.unshift({ sport: id, score: res.scoreText || '', rating, title: res.title || '', detail: res.bestDetail || '', day: today, time: nowHM(), partner: res.partner || '' });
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
      { id: 'ace', icon: '⭐', name: '王牌候补', desc: '综合评级达到 B 以上', got: r.avg >= 55 },
      { id: 'festival', icon: '🎪', name: '体育祭选手', desc: '参加一次雄英体育祭', got: !!(sp.festival && sp.festival.lastDay) },
      { id: 'champ', icon: '🏆', name: '体育祭冠军', desc: '在雄英体育祭拿到第一名', got: !!(sp.festival && sp.festival.lastResult && sp.festival.lastResult.rank === 1) },
      { id: 'license', icon: '🎓', name: '仮免許取得', desc: '通过执照模拟考', got: !!(sp.license && sp.license.passed) }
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
  let ui = {
    tab: 'home', view: 'list', courseId: null, result: null,
    watchId: null, watchLoading: false,
    inviteCourse: 'obstacle', inviteTime: 'now', inviteBusy: '', inviteReply: null, partner: null,
    special: null, activeApptId: null
  };
  let game = null, rafId = 0, lastTs = 0, bound = false;
  let watchRt = null;
  const aiRequests = {};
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
    else if (ui.view === 'watch') body = watchHtml();
    else if (ui.view === 'festival') body = festivalHtml(sp);
    else if (ui.view === 'exam') body = examHtml(sp);
    else if (ui.tab === 'field') body = fieldHtml(sp);
    else if (ui.tab === 'archive') body = archiveHtml(sp);
    else body = homeHtml(sp);
    const sub = ui.view === 'game' && game && ui.special === 'festival' ? '特别赛程 · 雄英体育祭' : ui.view === 'game' && game && ui.special === 'exam' ? '特别赛程 · 执照模拟考' : ui.view === 'game' && game && ui.partner ? `和${ui.partner}一起练 · 跟着节奏来` : ui.view === 'game' && game ? '训练中 · 跟着教官的节奏' : ui.view === 'result' ? '训练结束 · 听教官点评' : ui.view === 'watch' ? '训练场 · 场边围观' : ui.view === 'festival' ? '特别赛程 · 雄英体育祭' : ui.view === 'exam' ? '特别赛程 · 执照模拟考' : ui.tab === 'field' ? '线上训练场 · 看看谁在练' : ui.tab === 'archive' ? '训练档案' : '英雄科 · 每日训练计划';
    el.innerHTML = `<div class="sp-shell">
      <div class="sp-top">
        <button class="sp-back" data-sp-action="close" aria-label="返回桌面">←</button>
        <div class="sp-head"><div class="sp-head-title"><span class="sp-logo">H</span> 雄英训练</div><div class="sp-head-sub">${esc(sub)}</div></div>
        <div class="sp-top-streak">🔥 ${sp.streak || 0} 天</div>
      </div>
      <div class="sp-content">${body}</div>
      ${ui.view === 'list' ? `<nav class="sp-tabs">
        <button class="sp-tab ${ui.tab === 'home' ? 'active' : ''}" data-sp-tab="home"><i>🏃</i><span>训练</span></button>
        <button class="sp-tab ${ui.tab === 'field' ? 'active' : ''}" data-sp-tab="field"><i>🏟️</i><span>训练场</span></button>
        <button class="sp-tab ${ui.tab === 'archive' ? 'active' : ''}" data-sp-tab="archive"><i>📁</i><span>档案</span></button>
      </nav>` : ''}
    </div>`;
  }
  function openSport() {
    const s = st(); if (!s) return;
    const sp = ensureSport(s); if (!sp) return;
    stopGame(); ui.view = 'list'; ui.result = null; ui.tab = 'home'; ui.watchId = null; ui.watchLoading = false;
    ui.inviteBusy = ''; ui.inviteReply = null; ui.partner = null; ui.special = null; ui.activeApptId = null; ui.inviteTime = 'now';
    try { appointmentsTick(true); } catch (e) {}
    try { maybeNpcInvite(sp, new Date(simClock()).getHours()); } catch (e) {}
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
    const pend = incomingPending(sp);
    const dueAppts = (sp.appointments || []).filter(a => a.status === 'pending' && apptStatus(a) === 'due');
    let banners = '';
    if (pend.length) {
      const iv = pend[0]; const c = COURSES[iv.course] || COURSES.obstacle; const pc = contactOf(iv.npc);
      banners += `<button class="sp-banner in" data-sp-action="goto-field"><span class="sp-avatar sm" style="background:${esc(pc.color || '#60a5fa')}">${esc(String(iv.npc).slice(0, 1))}</span><div><b>${esc(iv.npc)} 约你一起练</b><span>${c.icon} ${esc(c.name)}${iv.line ? ' · 「' + esc(iv.line) + '」' : ''}</span></div><em>去回应 ›</em></button>`;
    }
    if (dueAppts.length) {
      const a = dueAppts[0]; const c = COURSES[a.course] || COURSES.obstacle;
      banners += `<button class="sp-banner due" data-sp-action="goto-field"><span class="sp-banner-ico">⏰</span><div><b>和 ${esc(a.npc)} 约好的训练到点了</b><span>${c.icon} ${esc(c.name)} · ${esc(fmtApptWhen(a.at))}，去训练场开练吧</span></div><em>去训练场 ›</em></button>`;
    }
    const cd = festivalCooldown(sp); const frun = sp.festival && sp.festival.run && !sp.festival.run.finished;
    const fspan = frun ? '比赛进行中' : (cd > 0 ? `下次还有 ${cd} 天` : (sp.festival && sp.festival.lastResult ? `上届第 ${sp.festival.lastResult.rank} 名` : '四项全能联赛'));
    const licPassed = !!(sp.license && sp.license.passed);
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
      ${banners}
      <div class="sp-sec-title"><span>训练项目</span><small>像 Switch 运动一样动手势</small></div>
      <div class="sp-grid">${cards}</div>
      <div class="sp-sec-title"><span>特别赛程</span><small>体育祭 · 执照模拟考</small></div>
      <div class="sp-event-grid">
        <button class="sp-event-card fest" data-sp-action="open-festival"><div class="sp-event-ico">🎪</div><b>雄英体育祭</b><span>${esc(fspan)}</span><em>${frun ? '继续 ›' : '进入 ›'}</em></button>
        <button class="sp-event-card exam" data-sp-action="open-exam"><div class="sp-event-ico">🎓</div><b>执照模拟考</b><span>${esc(licenseBrief(sp))}</span><em>${licPassed ? '已通过 ›' : '进入 ›'}</em></button>
      </div>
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
    const tmem = trainingMemories(6);
    const memRows = tmem.map((m) => {
      const c = contactOf(m.name);
      const ini = String(m.name || '?').slice(0, 1);
      return `<div class="sp-tmem-row"><span class="sp-avatar sm" style="background:${esc(c.color || '#60a5fa')}">${esc(ini)}</span><div class="sp-tmem-main"><div class="sp-tmem-name">${esc(m.name)} <small>${esc(m.day || '')}</small></div><div class="sp-tmem-text">${esc(m.text)}</div></div></div>`;
    }).join('') || '<div class="sp-empty">还没有人记住和你的训练。去「训练场」围观、约人练一次，TA 就会记下这件事。</div>';
    const watchRows = Object.keys(sp.social && sp.social.watched || {}).map(k => sp.social.watched[k]).filter(Boolean).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 4).map((w) => {
      const d = COURSES[w.course] || { name: '训练', icon: '🏟️', grad: 'linear-gradient(135deg,#64748b,#334155)' };
      return `<div class="sp-tmem-row"><span class="sp-hist-ico" style="background:${d.grad};width:30px;height:30px;font-size:15px">${d.icon}</span><div class="sp-tmem-main"><div class="sp-tmem-name">围观了 ${esc(w.npc)} 的${esc(d.name)} <small>${esc(w.day || '')}</small></div><div class="sp-tmem-text">${esc(w.memory || '你在场边看了一会儿，没打扰 TA。')}</div></div></div>`;
    }).join('');
    const lic = sp.license || {};
    const licBlock = lic.passed
      ? `<div class="sp-cred-row"><span class="sp-cred-ico">🎓</span><div><b>仮免许（模拟）</b><small>${esc(lic.day || '')} 通过 · 最高平均 ${Number(lic.best) || 0} 分 · 考了 ${Number(lic.attempts) || 1} 次</small></div><em class="ok">已取得</em></div>`
      : `<div class="sp-cred-row"><span class="sp-cred-ico lock">🎓</span><div><b>仮免许（模拟）</b><small>${esc(licenseStatusText(sp).text)}</small></div><em>${sp.examRun && !sp.examRun.finished && sp.examRun.day === todayKey() ? '进行中' : (licenseEligible(sp) ? '可报名' : '未解锁')}</em></div>`;
    const fl = sp.festival && sp.festival.lastResult;
    const fmedals = (sp.festival && sp.festival.medals) || {};
    const fmedalTxt = (Number(fmedals.gold) || Number(fmedals.silver) || Number(fmedals.bronze)) ? ` · 🥇${Number(fmedals.gold) || 0} 🥈${Number(fmedals.silver) || 0} 🥉${Number(fmedals.bronze) || 0}` : '';
    const festBlock = `<div class="sp-cred-row"><span class="sp-cred-ico">🎪</span><div><b>雄英体育祭</b><small>${fl ? `${esc(fl.day)} · 总分 ${fl.playerTotal}${fl.bonus ? ` · 奖金 ¥${fl.bonus}` : ''}${fmedalTxt}` : '还没有参加过，去训练页报名'}</small></div><em class="${fl && fl.rank === 1 ? 'ok' : ''}">${fl ? `${fl.medal === 'gold' ? '🥇' : fl.medal === 'silver' ? '🥈' : fl.medal === 'bronze' ? '🥉' : ''}第 ${fl.rank} 名` : '未参加'}</em></div>`;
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
      <div class="sp-panel"><div class="sp-panel-title">🎓 资格与荣誉</div><div class="sp-cred-list">${licBlock}${festBlock}</div>${lic.passed ? licenseCardHtml(sp) : ''}</div>
      <div class="sp-panel"><div class="sp-panel-title">🎖 训练徽章 <small>${achievementsOf(sp).filter((b) => b.got).length}/${achievementsOf(sp).length}</small></div><div class="sp-badges">${badges}</div></div>
      <div class="sp-panel"><div class="sp-panel-title">🏆 各项最佳</div>${bestRows}</div>
      <div class="sp-panel"><div class="sp-panel-title">📒 训练记录</div>${hist}</div>
      <div class="sp-panel"><div class="sp-panel-title">💭 他们记得的训练瞬间 <small>${tmem.length ? `最近 ${tmem.length} 条` : '还没写进去'}</small></div>${memRows}</div>
      ${watchRows ? `<div class="sp-panel"><div class="sp-panel-title">👀 我围观过的训练</div>${watchRows}</div>` : ''}
      <div class="sp-tipcard"><b>💡 教官叮嘱</b><span>${esc(tip)}</span></div>
    </div>`;
  }

  /* ================= 外部 NPC 训练世界（训练场 / 邀请 / 围观） ================= */
  const NPC_COURSE_HINT = {
    '小柚': ['rescue', 'throw', 'obstacle', 'duel'],
    '妹妹': ['duel', 'obstacle', 'throw', 'rescue'],
    '陆野': ['duel', 'obstacle', 'rescue', 'throw'],
    '陈默': ['obstacle', 'throw', 'rescue', 'duel'],
    '苏晴': ['obstacle', 'duel', 'throw', 'rescue']
  };
  function contactList() {
    const s = st(); if (!s) return [];
    const out = [];
    if (s.char && s.char.name) out.push({ name: s.char.name, relation: s.char.relation != null ? '同城朋友' : '', color: s.char.color || '#ff7aa2', isChar: true, persona: s.char.persona || '' });
    (s.contacts || []).forEach((c) => {
      if (!c || !c.name) return;
      const ex = out.find(x => x.name === c.name); if (ex) return;
      out.push({ name: c.name, relation: c.relation || '', color: c.color || '#60a5fa', isChar: !!c.isChar, persona: [c.relation, c.persona, c.note].filter(Boolean).join(' ') });
    });
    if (out.length && out[0].name === (s.char && s.char.name)) {
      const c0 = (s.contacts || []).find(c => c && c.name === out[0].name) || (s.contacts || []).find(c => c && c.isChar);
      out[0].relation = (c0 && c0.relation) || out[0].relation || '朋友';
      out[0].color = (c0 && c0.color) || out[0].color;
      if (c0 && c0.persona) out[0].persona = [c0.relation, c0.persona, c0.note].filter(Boolean).join(' ');
    }
    return out;
  }
  function contactOf(name) {
    const c = contactList().find(x => x.name === name);
    if (c) return c;
    return { name, relation: '', color: '#60a5fa', persona: '' };
  }
  function avatarHtml(name, size) {
    const c = contactOf(name); const ini = String(name || '?').slice(0, 1);
    return `<span class="sp-avatar ${size === 'sm' ? 'sm' : ''}" style="background:${esc(c.color || '#60a5fa')}">${esc(ini)}</span>`;
  }
  function rawNpc(name) {
    try {
      if (host.npcEnsure) return host.npcEnsure(name);
      const s = st(); if (!s) return null;
      if (!s.npcs || typeof s.npcs !== 'object') s.npcs = {};
      if (!s.npcs[name]) s.npcs[name] = { name, memories: [], heard: [] };
      return s.npcs[name];
    } catch (e) { return null; }
  }
  function npcPersonaText(name) { const c = contactOf(name); return `${name} ${c.relation || ''} ${c.persona || ''}`; }
  function npcTrainingAffinity(name) {
    const t = npcPersonaText(name);
    if (/房东|妈妈|母亲|爸爸|父亲|阿姨|叔叔|奶奶|爷爷/.test(t)) return 0.04;
    let w = 1.1;
    if (/学生|研究生|读书|上课|打球|健身|运动|咖啡|插画|设计|程序员|同事|室友|发小|妹妹|爽朗|爱开玩笑/.test(t)) w += 1.1;
    return w;
  }
  function courseForNpc(name, rng) {
    const hint = NPC_COURSE_HINT[name];
    if (hint && hint.length) return hint[Math.floor(rng() * hint.length)];
    const t = npcPersonaText(name);
    let pool = ['obstacle', 'rescue', 'duel', 'throw'];
    if (/插画|画画|安静|温柔/.test(t)) pool = ['rescue', 'throw', 'obstacle', 'duel'];
    else if (/打球|运动|咖啡|爽朗|开玩笑/.test(t)) pool = ['duel', 'obstacle', 'throw', 'rescue'];
    return pool[Math.floor(rng() * pool.length)];
  }
  function npcCourseBonus(name, courseId) {
    const hint = NPC_COURSE_HINT[name]; if (!hint) return 0;
    const idx = hint.indexOf(courseId); return idx < 0 ? 0 : 6 - idx * 2;
  }
  function ensureNpcTraining(name) {
    const n = rawNpc(name);
    if (!n) return { sessions: 0, played: {}, best: {}, lastDay: '', lastTs: 0, lastLogDay: '' };
    if (!n.training || typeof n.training !== 'object') n.training = { sessions: 0, played: {}, best: {}, lastDay: '', lastTs: 0, lastLogDay: '' };
    const tr = n.training;
    if (!tr.played || typeof tr.played !== 'object') tr.played = {};
    if (!tr.best || typeof tr.best !== 'object') tr.best = {};
    if (!Number.isFinite(tr.sessions)) tr.sessions = 0;
    return tr;
  }
  function eligibleForTraining(name) {
    try {
      if (npcTrainingAffinity(name) < 0.3) return false;
      if (host.npcAwakeNow && !host.npcAwakeNow(name)) return false;
      if (host.npcBusyNow && host.npcBusyNow(name)) return false;
      return true;
    } catch (e) { return npcTrainingAffinity(name) >= 0.3; }
  }
  function factsFor(courseId, rating, rng) {
    const r = clamp(Math.round(Number(rating) || 60), 22, 100);
    const ev = [];
    if (courseId === 'obstacle') {
      const total = 8; const cleared = clamp(Math.round(r / 100 * total), 2, total);
      const score = Math.round(cleared / total * 100);
      const missIdx = [];
      if (cleared < total) {
        let need = total - cleared;
        while (need-- > 0) { let idx = Math.floor(rng() * total); while (missIdx.indexOf(idx) >= 0) idx = (idx + 1) % total; missIdx.push(idx); }
      }
      missIdx.sort((a, b) => a - b);
      ev.push({ at: 0.14, text: cleared >= 6 ? '起跑很顺，前两个栏节奏踩得很稳' : '起跑有点紧，第一个栏就蹭了一下' });
      ev.push({ at: 0.44, text: missIdx.length ? `中段碰倒了 ${missIdx.length} 个栏，调整了一下步伐` : '中段连续跨栏，节奏一直没乱' });
      ev.push({ at: 0.74, text: `最后冲刺，8 个障碍过了 ${cleared} 个` });
      return { rating: score, scoreText: `跨过 ${cleared}/${total} 个障碍`, title: `障碍冲刺 ${cleared}/${total}`, won: score >= 62, facts: { cleared, total, missIdx }, keyEvents: ev };
    }
    if (courseId === 'rescue') {
      const total = 5; const saved = clamp(Math.round(r / 100 * total), 1, total);
      const savedFlags = [false, false, false, false, false];
      for (let i = 0; i < saved; i++) { let idx = Math.floor(rng() * total); while (savedFlags[idx]) idx = (idx + 1) % total; savedFlags[idx] = true; }
      const accuracy = clamp(Math.round(r * 0.88 + rng() * 10), 35, 100);
      const score = clamp(Math.round(saved / total * 90 + accuracy * 0.10), 10, 100);
      const miss = total - saved;
      ev.push({ at: 0.14, text: '第一个被困者的位置很快锁定，救援绳稳稳送了过去' });
      ev.push({ at: 0.44, text: miss ? `中段有个目标差点漏掉，最后救出 ${saved} 个` : '中段几个目标连着救出，节奏很稳' });
      ev.push({ at: 0.74, text: `5 名被困者救出 ${saved} 名，命中率 ${accuracy}%` });
      return { rating: score, scoreText: `救出 ${saved}/${total}`, title: `救援行动 ${saved}/${total}`, won: score >= 62, facts: { saved, total, accuracy, savedFlags }, keyEvents: ev };
    }
    if (courseId === 'duel') {
      const map = r >= 90 ? [3, 0] : r >= 78 ? [3, 1] : r >= 62 ? [3, 2] : r >= 45 ? [2, 3] : r >= 28 ? [1, 3] : [0, 3];
      const np = map[0], op = map[1];
      const score = np === 3 ? (op === 0 ? 100 : op === 1 ? 90 : 80) : (np === 2 ? 55 : np === 1 ? 40 : 25);
      const won = np > op;
      ev.push({ at: 0.14, text: '开局双方都在试探，爆豪的模拟攻击先压了过来' });
      ev.push({ at: 0.44, text: np >= 2 ? '找到空档反击了几次，比分咬得很紧' : '被爆豪的节奏压住，反击总是慢半拍' });
      ev.push({ at: 0.74, text: `模拟战最后打成 ${np}:${op}，${won ? '赢了下来' : '没赢下来'}` });
      return { rating: score, scoreText: `${np}:${op} ${won ? '拿下模拟战' : '惜败'}`, title: `个性对决 ${np}:${op}`, won, facts: { np, op }, keyEvents: ev };
    }
    const best = clamp(Math.round(28 + r * 0.68 + rng() * 6), 28, 98);
    const throws = [clamp(best - 6 - Math.round(rng() * 9), 20, 100), clamp(best - Math.round(rng() * 5), 20, 100), best];
    ev.push({ at: 0.14, text: `第一投 ${throws[0]} 米，还在找手感` });
    ev.push({ at: 0.46, text: `第二投 ${throws[1]} 米，比刚才远了` });
    ev.push({ at: 0.74, text: `第三投 ${throws[2]} 米，最远成绩 ${best} 米` });
    return { rating: best, scoreText: `最远 ${best}m`, title: `体测投掷 最远 ${best}m`, won: best >= 76, facts: { best, throws }, keyEvents: ev };
  }
  function simulatePartnerScore(name, courseId) {
    const tr = ensureNpcTraining(name);
    const plays = Number(tr.played[courseId]) || 0;
    const rng = makeRng('partner:' + name + ':' + courseId + ':' + todayKey() + ':' + Math.floor(simClock() / 60000));
    const base = 48 + Math.min(16, plays * 3) + npcCourseBonus(name, courseId) + (rng() * 24 - 7);
    return factsFor(courseId, base, rng);
  }
  function createSession(sp, name, idx, now, rng, avoidCourse) {
    let courseId = courseForNpc(name, rng);
    if (Array.isArray(avoidCourse) && avoidCourse.length && avoidCourse.indexOf(courseId) >= 0) {
      const hint = NPC_COURSE_HINT[name] || [];
      const alt = (hint.length ? hint : ['obstacle', 'rescue', 'duel', 'throw']).filter(x => avoidCourse.indexOf(x) < 0);
      if (alt.length) courseId = alt[Math.floor(rng() * alt.length)];
    }
    const tr = ensureNpcTraining(name);
    const plays = Number(tr.played[courseId]) || 0;
    const base = 50 + Math.min(16, plays * 3) + npcCourseBonus(name, courseId) + (rng() * 26 - 8);
    const fa = factsFor(courseId, base, rng);
    const today = todayKey();
    const startAt = now - (idx === 0 ? (45 + rng() * 90) * 1000 : (120 + rng() * 150) * 1000);
    const endAt = now + (9 + rng() * 6) * 60000 + idx * 60000;
    const id = 'spw_' + today.replace(/-/g, '') + '_' + (++sp.world.seq);
    tr.sessions += 1; tr.played[courseId] = plays + 1; tr.lastDay = today; tr.lastTs = now;
    const isBest = !tr.best[courseId] || fa.rating > tr.best[courseId];
    if (isBest) tr.best[courseId] = fa.rating;
    if (isBest && fa.rating >= 86 && tr.lastLogDay !== today) {
      tr.lastLogDay = today;
      try { if (host.npcTrainingMem) host.npcTrainingMem(name, `今天自己在雄英训练练了${COURSES[courseId].name}，${fa.scoreText}，刷新了自己的最好成绩`, { weight: 2, id: 'solo:' + id }); } catch (e) {}
    }
    return {
      id, npc: name, course: courseId, startAt, endAt, day: today,
      rating: fa.rating, scoreText: fa.scoreText, title: fa.title, won: fa.won,
      facts: fa.facts, keyEvents: fa.keyEvents, ai: null, aiState: 'idle', aiAt: 0, watchResult: null
    };
  }
  function ensureWorld(sp) {
    if (!sp) return [];
    const now = simClock(); const today = todayKey();
    if (!sp.world || sp.world.day !== today) sp.world = { day: today, sessions: [], seq: (sp.world && sp.world.seq) || 0 };
    const list = sp.world.sessions;
    if (list.some(x => now >= x.startAt && now <= x.endAt)) return list;
    if (list.length >= 6) return list;
    const count = {}; list.forEach(x => { count[x.npc] = (count[x.npc] || 0) + 1; });
    const contacts = contactList();
    let pool = contacts.filter(c => eligibleForTraining(c.name) && (count[c.name] || 0) < 2);
    if (!pool.length) {
      pool = contacts.filter(c => npcTrainingAffinity(c.name) >= 0.3 && (count[c.name] || 0) < 2);
      try { if (host.npcAwakeNow) pool = pool.filter(c => host.npcAwakeNow(c.name)); } catch (e) {}
    }
    if (!pool.length) return list;
    const rng = makeRng('world:' + today + ':' + (sp.world.seq || 0));
    const need = Math.min(2, pool.length, 6 - list.length);
    const picked = [];
    for (let i = 0; i < need && pool.length; i++) {
      let total = 0; pool.forEach(c => { total += npcTrainingAffinity(c.name); });
      let r = rng() * total, sel = pool[0];
      for (const c of pool) { r -= npcTrainingAffinity(c.name); if (r <= 0) { sel = c; break; } }
      pool.splice(pool.indexOf(sel), 1);
      picked.push(sel.name);
    }
    const avoid = list.filter(x => now >= x.startAt && now <= x.endAt).map(x => x.course);
    picked.forEach((name, i) => {
      try {
        const ns = createSession(sp, name, i, now, rng, avoid.slice());
        list.push(ns);
        if (ns && ns.course) avoid.push(ns.course);
      } catch (e) { console.warn('[sport] createSession', e); }
    });
    save();
    return list;
  }
  function liveSessions(sp) { const now = simClock(); return (sp.world.sessions || []).filter(x => now >= x.startAt && now <= x.endAt); }
  function doneSessions(sp) { const now = simClock(); return (sp.world.sessions || []).filter(x => now > x.endAt).sort((a, b) => b.endAt - a.endAt); }
  function trainingMemories(limit) {
    const s = st(); const out = [];
    if (!s || !s.npcs) return out;
    Object.keys(s.npcs).forEach(nm => {
      const n = s.npcs[nm]; if (!n || !Array.isArray(n.memories)) return;
      n.memories.forEach(m => { if (m && m.source === 'training' && m.text) out.push({ name: nm, text: m.text, ts: Number(m.ts) || 0, day: m.day || '' }); });
    });
    out.sort((a, b) => b.ts - a.ts);
    return out.slice(0, limit || 6);
  }
  function cleanAiLine(t, max) {
    let s = String(t == null ? '' : t).trim();
    s = s.replace(/^["「『]+|["」』]+$/g, '').trim();
    s = s.replace(/^[（(][^）)]{0,30}[）)]\s*/, '').trim();
    s = s.replace(/^[「『【\[][^」』】\]]{1,8}[」』】\]]\s*/, '').trim();
    s = s.replace(/^[\u4e00-\u9fa5A-Za-z0-9]{1,6}[：:]\s*/, '').trim();
    return s.slice(0, max || 60);
  }
  function sessionAIFallback(s) {
    const c = COURSES[s.course] || COURSES.obstacle;
    const ev = (s.keyEvents || []).map(e => e.text).filter(Boolean);
    const beats = [ev[0] || '正在专注训练', ev[1] || ev[0] || '中间加了一把劲', ev[2] || ev[ev.length - 1] || '最后收尾还不错'];
    const rel = num(host.npcRelationToPlayer ? host.npcRelationToPlayer(s.npc) : 45, 45);
    const intros = {
      obstacle: ['先活动下脚踝，跑起来。', '试试今天能跑多快。', '别紧张，按节奏来。'],
      rescue: ['先把绳子理顺，开始。', '看看今天能救出几个。', '深呼吸，一个一个来。'],
      duel: ['这次得看准时机再反击。', '来吧，看看能撑几个回合。', '不能老是被动挨打。'],
      throw: ['甩甩手腕，准备第一投。', '先找找发力的感觉。', '这次争取投远一点。']
    };
    const ends = s.won ? ['还行，今天状态不错。', '这成绩还说得过去。', '嗯，没白练。'] : ['唔，失误有点多，下次再来。', '今天手感一般。', '差一点，回去再练练。'];
    return {
      intro: pick(intros[s.course] || ['准备开始了。']), beats,
      react_cheer: rel >= 55 ? '看到你来啦，那我得认真点。' : '诶，你怎么来了？',
      react_tease_good: '少在那儿说风凉话，看我的。',
      react_tease_bad: '……别闹，我差点分心。',
      react_water: '谢了，正好有点渴。',
      react_peek_caught: '你站那儿多久了？',
      ending: pick(ends), _fallback: true
    };
  }
  function normalizeSessionAI(s, data) {
    if (!data || typeof data !== 'object') return null;
    const fb = sessionAIFallback(s);
    let beats = Array.isArray(data.beats) ? data.beats.map(x => cleanAiLine(typeof x === 'string' ? x : (x && x.text) || '', 40)).filter(Boolean) : [];
    while (beats.length < 3) beats.push(fb.beats[beats.length] || '');
    return {
      intro: cleanAiLine(data.intro, 40) || fb.intro,
      beats: beats.slice(0, 3),
      react_cheer: cleanAiLine(data.react_cheer, 40) || fb.react_cheer,
      react_tease_good: cleanAiLine(data.react_tease_good, 40) || fb.react_tease_good,
      react_tease_bad: cleanAiLine(data.react_tease_bad, 42) || fb.react_tease_bad,
      react_water: cleanAiLine(data.react_water, 40) || fb.react_water,
      react_peek_caught: cleanAiLine(data.react_peek_caught, 44) || fb.react_peek_caught,
      ending: cleanAiLine(data.ending, 44) || fb.ending
    };
  }
  function ensureSessionAI(s) {
    if (s.ai && s.ai.intro) return Promise.resolve(s.ai);
    if (aiRequests[s.id]) return aiRequests[s.id];
    s.aiState = 'loading';
    const p = (async () => {
      let ai = null;
      try {
        const stt = st();
        if (!(stt && stt.settings && stt.settings.useLLM) || typeof host.npcThink !== 'function') throw new Error('llm off');
        const c = COURSES[s.course] || COURSES.obstacle;
        const scene = `你在手机里的《雄英训练》AR 联机训练 App 上，正在『${c.name}』训练场独自练${c.type}；玩家可能站在场边围观。`;
        const rules = '只输出一个 JSON 对象，不要 markdown、不要代码块、不要多余解释。所有文字都用符合你本人性格和口吻的简体中文口语，短句，不要写动作括号或旁白。不要改变训练成绩，也不要编造与这次训练无关的事。';
        const user = [
          '这次训练的真实过程和结果如下（规则层已经定死，不能改）：',
          JSON.stringify({ 课程: c.name, 成绩: s.scoreText, 评分: s.rating, 赢了吗: s.won ? '是' : '否', 过程: (s.keyEvents || []).map(e => e.text) }),
          '请按下面 JSON 结构输出：',
          '{"intro":"训练开头你状态的一句（不超过24字）","beats":["中途实况1","中途实况2","中途实况3"],"react_cheer":"如果注意到玩家来加油，你会回的一句（不超过24字）","react_tease_good":"关系好、能开玩笑时，被起哄回的一句（不超过24字）","react_tease_bad":"不太熟或被起哄有点不爽时回的一句（不超过26字）","react_water":"注意到玩家递水时回的一句（不超过24字）","react_peek_caught":"发现玩家偷偷看你时回的一句（不超过24字）","ending":"训练结束后你的一句收尾（不超过28字）"}',
          'beats 三条要按时间顺序写，贴合上面真实过程，每条不超过26字。不能替玩家说话。'
        ].join('\n');
        const out = await withTimeout(host.npcThink(s.npc, scene, { json: true, rules, user, maxTokens: 560 }), 9000);
        let data = out && out.data;
        if ((!data || typeof data !== 'object') && out && out.raw) {
          try { data = host.parseJsonLoose ? host.parseJsonLoose(out.raw) : JSON.parse(out.raw); } catch (e) {}
        }
        ai = normalizeSessionAI(s, data);
      } catch (e) { /* 离线或失败走本地兜底 */ }
      if (!ai) ai = sessionAIFallback(s);
      s.ai = ai; s.aiState = 'done'; s.aiAt = Date.now(); save();
      delete aiRequests[s.id];
      return ai;
    })();
    aiRequests[s.id] = p;
    return p;
  }
  function watchActOutcome(s, act) {
    const rel = num(host.npcRelationToPlayer ? host.npcRelationToPlayer(s.npc) : 42, 42);
    const persona = npcPersonaText(s.npc);
    const rnd = makeRng('act:' + s.id + ':' + act);
    const roll = rnd();
    if (act === 'cheer') { const seen = roll < clamp(0.34 + rel / 170, 0.25, 0.88); return { seen, good: true, line: seen && s.ai ? s.ai.react_cheer : '' }; }
    if (act === 'water') { const seen = roll < clamp(0.38 + rel / 180, 0.28, 0.9); return { seen, good: true, line: seen && s.ai ? s.ai.react_water : '' }; }
    if (act === 'tease') { const good = rel >= 52 || /爽朗|爱开玩笑|嘴硬|活泼|干练|幽默|外向/.test(persona); return { seen: true, good, line: s.ai ? (good ? s.ai.react_tease_good : s.ai.react_tease_bad) : '' }; }
    const caught = roll < clamp(0.18 + rel / 260, 0.14, 0.55);
    return { seen: caught, caught, good: true, line: caught && s.ai ? s.ai.react_peek_caught : '' };
  }
  function watchEffects(outcomes) {
    let rel = 0, mood = 0;
    if (outcomes.cheer && outcomes.cheer.seen) { rel += 1; mood += 2; }
    if (outcomes.water && outcomes.water.seen) { rel += 1; mood += 2; }
    if (outcomes.tease) { if (outcomes.tease.good) { rel += 1; mood += 1; } else { rel -= 1; mood -= 2; } }
    if (outcomes.peek && outcomes.peek.caught) mood -= 1;
    return { rel: clamp(rel, -2, 2), mood: clamp(mood, -4, 4) };
  }
  function buildWatchMemory(s, outcomes) {
    const c = COURSES[s.course] || COURSES.obstacle;
    const parts = [];
    const cheer = outcomes.cheer && outcomes.cheer.seen;
    const water = outcomes.water && outcomes.water.seen;
    const tease = outcomes.tease;
    const peekCaught = outcomes.peek && outcomes.peek.caught;
    if (cheer) parts.push('在场边喊了加油');
    if (tease) parts.push(tease.good ? '起了哄还跟你斗了几句嘴' : '在旁边起哄，让你有点分心');
    if (water) parts.push('还给你递了瓶水');
    if (peekCaught && !parts.length) return `你练${c.name}时，玩家偷偷在旁边看，被你发现了`;
    if (!parts.length) return '';
    let t = `你在雄英训练练${c.name}时，玩家来场边围观，${parts.join('，')}`;
    if (peekCaught) t += '（玩家还想装作没来）';
    return t.slice(0, 78);
  }
  function finalizeWatch(s, rt) {
    if (!s || s.watchResult) return s && s.watchResult;
    const sp = ensureSport(st()); if (!sp) return null;
    const outcomes = rt.outcomes || {};
    const ef = watchEffects(outcomes);
    const mem = buildWatchMemory(s, outcomes);
    const noticed = !!(mem);
    const acts = Object.keys(outcomes).filter(k => outcomes[k]);
    let relNow = null;
    try {
      if (ef.rel) { if (host.npcBumpRelation) relNow = host.npcBumpRelation(s.npc, ef.rel); }
      if (ef.mood && host.npcMoodBump) host.npcMoodBump(s.npc, ef.mood);
      if (noticed && host.npcTrainingMem) host.npcTrainingMem(s.npc, mem, { weight: acts.length >= 2 ? 3 : 2, id: 'watch:' + s.id });
      if (host.npcEvent) host.npcEvent({ type: 'training', where: '雄英训练', actor: s.npc, text: mem || `玩家围观了${s.npc}的${COURSES[s.course].name}训练`, witnesses: [s.npc] });
    } catch (e) {}
    const res = { day: todayKey(), ts: simClock(), npc: s.npc, course: s.course, actions: acts, outcomes, noticed, memory: mem, relDelta: ef.rel, moodDelta: ef.mood };
    s.watchResult = res;
    sp.social.watched[s.id] = { day: res.day, ts: res.ts, npc: s.npc, course: s.course, actions: acts, noticed, memory: mem };
    try { sp.social.feed.unshift({ day: res.day, ts: res.ts, text: mem || `围观了${s.npc}的${COURSES[s.course].name}训练` }); sp.social.feed = sp.social.feed.slice(0, 24); } catch (e) {}
    save();
    return res;
  }
  function inviteDecision(name, courseId, timeMode) {
    const rel = num(host.npcRelationToPlayer ? host.npcRelationToPlayer(name) : 45, 45);
    const mood = num(host.npcMoodOf ? host.npcMoodOf(name) : 60, 60);
    let awake = true, busy = false;
    try { awake = host.npcAwakeNow ? host.npcAwakeNow(name) : true; busy = host.npcBusyNow ? host.npcBusyNow(name) : false; } catch (e) {}
    const mode = timeMode || 'now';
    const ti = mode !== 'now' ? apptTimeInfo(mode) : null;
    const th = ti ? new Date(ti.at).getHours() : 0;
    let ch = 0.24 + rel / 200 + (mood - 50) / 220 + (npcTrainingAffinity(name) - 1) * 0.08;
    const hint = NPC_COURSE_HINT[name] || []; if (hint.indexOf(courseId) >= 0) ch += 0.06;
    let reason = 'ok';
    if (mode === 'now') {
      if (!awake) ch = 0.03; else if (busy) ch -= 0.28;
    } else {
      if (th >= 23 || th < 7) ch = 0.04;
      else { ch += 0.08; if (th >= 18 && th <= 21) ch += 0.04; if (busy || !awake) ch += 0.08; }
    }
    ch = clamp(ch, 0.05, 0.9);
    const rng = makeRng('invite:' + todayKey() + ':' + name + ':' + courseId + ':' + mode + ':' + Math.floor(simClock() / 3600000));
    const accept = rng() < ch;
    if (!accept) {
      if (mode === 'now') reason = !awake ? 'asleep' : busy ? 'busy' : (rel < 45 ? 'not_close' : 'mood');
      else reason = (th >= 23 || th < 7) ? 'asleep' : (rel < 45 ? 'not_close' : (mode === 'later' && busy ? 'busy' : 'mood'));
    }
    return { accept, chance: ch, reason };
  }
  function inviteFallbackLine(name, dec, courseId, timeMode) {
    const c = COURSES[courseId] || COURSES.obstacle;
    const mode = timeMode || 'now';
    if (dec.accept) {
      if (mode !== 'now') {
        const ti = apptTimeInfo(mode);
        return pick([`行，${ti.label}我上线，到时候一起练${c.name}。`, `${ti.label}是吧？可以，我记下了，别放我鸽子啊。`, `好，${ti.label}见，正好我先把别的事忙完。`]);
      }
      const pool = [`可以啊，${c.name}是吧？我现在就上线。`, `行，正好想动一动，等我一下。`, `好啊，别嫌我拖后腿就行。`];
      return pick(pool);
    }
    if (dec.reason === 'asleep') return pick(['这会儿太晚了，我已经准备睡了，明天吧。', '唔……困得睁不开眼了，改天再约嘛。']);
    if (dec.reason === 'busy') return pick(['我手头正忙呢，走不开，晚点再说吧。', '现在不太方便，一堆事没弄完。']);
    if (dec.reason === 'not_close') return pick(['啊……现在吗？我有点不太方便，下次吧。', '我们还没那么熟吧，改天再说？']);
    return pick(['今天有点累，不太想练，下次吧。', '今天没那个心情，改天再约。']);
  }
  function partnerResultHtml(p) {
    if (!p) return '';
    const c = contactOf(p.name);
    const sc = p.score && p.score.scoreText ? `<small>TA 这次 · ${esc(p.score.scoreText)}</small>` : '';
    return `<div class="sp-partner-result-head">${avatarHtml(p.name, 'sm')}<div><b>同练 · ${esc(p.name)}</b>${sc}</div><span class="sp-partner-tag">联机约练</span></div>
      <div class="sp-partner-say">${p.line ? `「${esc(p.line)}」` : 'TA 正在回味这次训练…'}</div>
      <div class="sp-partner-mem">${p.state === 'done' ? `✔ 这次训练已经写进 ${esc(p.name)} 的记忆，之后聊天里 TA 会记得` : '正在把这次训练写进 TA 的记忆…'}</div>`;
  }
  async function finalizePartnerTraining(name, courseId, res, rec) {
    const c = COURSES[courseId] || COURSES.obstacle;
    const tr = ensureNpcTraining(name);
    const before = Number(tr.best[courseId]) || 0;
    tr.sessions += 1; tr.played[courseId] = (Number(tr.played[courseId]) || 0) + 1; tr.lastDay = todayKey(); tr.lastTs = simClock();
    const ps = simulatePartnerScore(name, courseId);
    const afterBest = Math.max(before, ps.rating); tr.best[courseId] = afterBest;
    let line = '', memory = '';
    try {
      const useLLM = !!(st() && st().settings && st().settings.useLLM) && typeof host.npcThink === 'function';
      if (useLLM) {
        const scene = `你在手机里的《雄英训练》AR 联机训练 App 上，和玩家约好一起练了『${c.name}』；你是 TA 的同练搭档。`;
        const rules = '只输出一个 JSON 对象，不要 markdown、不要解释、不要写动作括号。用你本人性格的口吻，简体中文口语，短句。不能改变成绩。';
        const user = [
          '训练结果（已经定死）：',
          JSON.stringify({ 课程: c.name, 玩家成绩: res.scoreText || '', 玩家评分: Number(res.rating) || 0, 你的表现: ps.scoreText, 你们的身份: '同练搭档' }),
          '请输出 JSON：{"say":"训练结束后你自然说的一句话（不超过30字，可以带点你的性格）","memory":"这件事在你记忆里的一句话（20~45字，写成「和玩家一起……」，不要编造上面没有的成绩）"}'
        ].join('\n');
        const out = await withTimeout(host.npcThink(name, scene, { json: true, rules, user, maxTokens: 240 }), 9000);
        let d = out && out.data;
        if ((!d || typeof d !== 'object') && out && out.raw) { try { d = host.parseJsonLoose ? host.parseJsonLoose(out.raw) : JSON.parse(out.raw); } catch (e) {} }
        if (d && typeof d === 'object') { line = cleanAiLine(d.say, 50); memory = cleanAiLine(d.memory, 60); }
      }
    } catch (e) {}
    if (!line) line = res.won ? pick(['配合得不错，下次还来。', '可以啊，今天没白练。', '跟你一起练还挺有意思的。']) : pick(['今天状态一般，下次再来。', '累是累了点，不过挺好玩。', '下回可得认真点啊。']);
    if (!memory) memory = `和玩家一起在雄英训练练了${c.name}，玩家${res.scoreText || ('拿了 ' + (Number(res.rating) || 0) + ' 分')}，${res.won ? '配合得挺开心' : '虽然没打好但也挺有意思'}`;
    try {
      if (host.npcTrainingMem) host.npcTrainingMem(name, memory, { weight: 4, id: 'partner:' + todayKey() + ':' + name + ':' + courseId + ':' + Math.floor(simClock() / 60000) });
      if (host.npcBumpRelation) host.npcBumpRelation(name, 2);
      if (host.npcMoodBump) host.npcMoodBump(name, res.won ? 4 : 2);
      if (host.npcEvent) host.npcEvent({ type: 'training', where: '雄英训练', actor: name, text: `和玩家一起练了${c.name}，${res.scoreText || ''}`, witnesses: [name] });
    } catch (e) {}
    const sp = ensureSport(st());
    if (sp) {
      sp.social.feed.unshift({ day: todayKey(), ts: simClock(), text: memory });
      sp.social.feed = sp.social.feed.slice(0, 24);
      try { completeApptFor(name, courseId); } catch (e) {}
    }
    save();
    if (ui.result && ui.result.partner && ui.result.partner.name === name && ui.view === 'result') {
      ui.result.partner.state = 'done'; ui.result.partner.line = line; ui.result.partner.memory = memory;
      const box = document.getElementById('sp-partner-result');
      if (box) { box.innerHTML = partnerResultHtml(ui.result.partner); }
    }
  }
  async function sendInvite(name, courseId, timeMode) {
    if (!name || !COURSES[courseId] || ui.inviteBusy) return;
    const mode = timeMode || 'now';
    const ti = mode !== 'now' ? apptTimeInfo(mode) : null;
    const whenTxt = ti ? `约在『${ti.label}（${fmtApptWhen(ti.at)}）』` : '现在立刻上线一起练';
    const dec = inviteDecision(name, courseId, mode);
    ui.inviteBusy = name; ui.inviteReply = null;
    if (ui.view === 'list' && ui.tab === 'field') render();
    let line = '';
    try {
      const stt = st();
      if (stt && stt.settings && stt.settings.useLLM && typeof host.npcThink === 'function') {
        const c = COURSES[courseId];
        const scene = dec.accept
          ? `玩家刚在《雄英训练》App 里邀请你一起在线联机练『${c.name}』（AR 体感训练，${whenTxt}，你决定答应）。`
          : `玩家刚在《雄英训练》App 里邀请你一起在线联机练『${c.name}』（AR 体感训练，${whenTxt}，你决定婉拒：${dec.reason === 'asleep' ? '那个时间太晚了，你已经准备休息' : dec.reason === 'busy' ? '那个时间你手头有事走不开' : dec.reason === 'not_close' ? '你和玩家还不太熟，不想这么快答应' : '你今天有点累没心情'}）。`;
        const user = dec.accept
          ? (ti ? `请用你的口吻自然答应这次约练，提到约好的时间（${ti.label}），15~35字口语；不要提规则判定。只输出回复文字。` : '请用你的口吻自然答应这次约练，15~35字口语，可以提一句你现在在做什么或马上就来；不要提规则判定。只输出回复文字。')
          : '请用你的口吻自然婉拒这次约练，15~35字口语，理由要自然，不要提规则判定。只输出回复文字。';
        const t = await withTimeout(host.npcThink(name, scene, { user, rules: '只输出要回复的微信式口语文字，不要引号、括号、旁白。', maxTokens: 80 }), 9000);
        line = cleanAiLine(t, 60);
      }
    } catch (e) {}
    if (!line) line = inviteFallbackLine(name, dec, courseId, mode);
    ui.inviteBusy = '';
    ui.inviteReply = { name, course: courseId, accept: dec.accept, line, timeMode: mode };
    if (ui.view === 'list' && ui.tab === 'field') render();
  }
  /* ================= 第二批：预约日程 / NPC 主动约练 / 体育祭 / 执照模拟考 ================= */
  const APPT_MODES = [
    { id: 'now', label: '现在' },
    { id: 'later', label: '20 分钟后' },
    { id: 'tonight', label: '今晚 20:00' },
    { id: 'tomorrow', label: '明天 19:00' }
  ];
  const EXAM_STAGES = ['obstacle', 'rescue', 'duel'];
  const EXAM_PASS_PER = 55;
  const EXAM_PASS_AVG = 65;
  let _lastSportTick = 0;

  function dayKeyOf(ts) { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function dayDiffKeys(a, b) {
    try { return Math.round((new Date(String(b) + 'T00:00:00').getTime() - new Date(String(a) + 'T00:00:00').getTime()) / 86400000); } catch (e) { return 99; }
  }
  function hmOf(ts) { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
  function apptTimeInfo(mode) {
    const now = simClock();
    if (!mode || mode === 'now') return { mode: 'now', at: now, label: '现在' };
    if (mode === 'later') return { mode: 'later', at: now + 20 * 60000, label: '20 分钟后' };
    if (mode === 'tonight') {
      const d = new Date(now); d.setHours(20, 0, 0, 0);
      if (d.getTime() <= now + 15 * 60000) d.setDate(d.getDate() + 1);
      const lbl = dayKeyOf(d.getTime()) === dayKeyOf(now) ? '今晚 20:00' : '明天 20:00';
      return { mode: 'tonight', at: d.getTime(), label: lbl };
    }
    const d = new Date(now); d.setDate(d.getDate() + 1); d.setHours(19, 0, 0, 0);
    return { mode: 'tomorrow', at: d.getTime(), label: '明天 19:00' };
  }
  function fmtApptWhen(at) {
    const now = simClock(); const a = new Date(at); const hm = hmOf(at);
    if (dayKeyOf(at) === dayKeyOf(now)) return `今天 ${hm}`;
    const tmr = new Date(now); tmr.setDate(tmr.getDate() + 1);
    if (dayKeyOf(at) === dayKeyOf(tmr.getTime())) return `明天 ${hm}`;
    return `${a.getMonth() + 1}月${a.getDate()}日 ${hm}`;
  }
  function mmss(ms) { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} 小时 ${m % 60} 分` : `${m} 分钟`; }
  function apptStatus(a) {
    if (!a) return '';
    if (a.status !== 'pending') return a.status;
    const now = simClock();
    if (now > a.at + 60 * 60000) return 'missed';
    if (now >= a.at - 10 * 60000) return 'due';
    return 'pending';
  }
  function apptLabel(a) {
    const c = COURSES[a.course] || { name: '训练', icon: '🏃' };
    return `${c.icon} ${c.name} · ${fmtApptWhen(a.at)}`;
  }
  function ensureAppointment(sp, name, course, timeInfo, note) {
    const now = simClock();
    sp.appointments.forEach(x => { if (x.status === 'pending' && x.npc === name && x.course === course) x.status = 'replaced'; });
    const appt = { id: 'spa_' + now + '_' + (sp.appointments.length + 1), npc: name, course, at: timeInfo.at, day: dayKeyOf(timeInfo.at), created: now, status: 'pending', reminded: false, note: note || '' };
    sp.appointments.push(appt);
    if (sp.appointments.length > 12) sp.appointments = sp.appointments.slice(-12);
    save();
    const c = COURSES[course] || {};
    try {
      if (host.npcTrainingMem) host.npcTrainingMem(name, `和玩家约好${fmtApptWhen(timeInfo.at)}一起练${c.name || '训练'}`, { weight: 3, id: 'appt:' + appt.id });
      if (host.npcEvent) host.npcEvent({ type: 'training', where: '雄英训练', actor: name, text: `和玩家约好${fmtApptWhen(timeInfo.at)}一起练${c.name || '训练'}`, witnesses: [name] });
    } catch (e) {}
    return appt;
  }
  function cancelAppointment(id) {
    const sp = ensureSport(st()); if (!sp) return;
    const a = sp.appointments.find(x => x.id === id); if (!a || a.status !== 'pending') return;
    a.status = 'cancelled'; a.cancelledAt = simClock(); save();
    const c = COURSES[a.course] || {};
    try {
      if (host.npcTrainingMem) host.npcTrainingMem(a.npc, `和玩家约好${fmtApptWhen(a.at)}一起练${c.name || '训练'}，玩家临时取消了`, { weight: 2, id: 'apptcancel:' + a.id });
      if (host.npcBumpRelation) host.npcBumpRelation(a.npc, -1);
      if (host.npcMoodBump) host.npcMoodBump(a.npc, -2);
    } catch (e) {}
    toast('已经取消了这次约定', 1800);
    render();
  }
  function completeApptFor(npc, courseId) {
    const sp = ensureSport(st()); if (!sp) return null;
    const now = simClock();
    const list = sp.appointments.filter(a => a.status === 'pending' && a.npc === npc && a.course === courseId).sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now));
    const a = list[0]; if (!a) return null;
    a.status = 'done'; a.doneAt = now; a.doneLate = (now > a.at + 60 * 60000) ? (now - a.at) : 0; save();
    return a;
  }
  function appointmentsTick(force) {
    const s = st(); const sp = ensureSport(s); if (!sp) return;
    const now = simClock();
    if (!force && now - _lastSportTick < 4000) return;
    _lastSportTick = now;
    let changed = false; const newlyDue = [];
    sp.appointments.forEach(a => {
      if (a.status !== 'pending') return;
      if (now > a.at + 60 * 60000) {
        a.status = 'missed'; a.missedAt = now; changed = true;
        const c = COURSES[a.course] || {};
        try {
          if (host.npcTrainingMem) host.npcTrainingMem(a.npc, `和玩家约好${fmtApptWhen(a.at)}一起练${c.name || '训练'}，结果玩家一直没来`, { weight: 3, id: 'apptmiss:' + a.id });
          if (host.npcBumpRelation) host.npcBumpRelation(a.npc, -2);
          if (host.npcMoodBump) host.npcMoodBump(a.npc, -4);
        } catch (e) {}
      } else if (now >= a.at - 10 * 60000 && !a.reminded) {
        a.reminded = true; changed = true; newlyDue.push(a);
      }
    });
    sp.incoming.forEach(iv => { if (iv.status === 'pending' && now > iv.expiresAt) { iv.status = 'expired'; changed = true; } });
    if (changed) save();
    if (newlyDue.length) {
      const a = newlyDue[newlyDue.length - 1]; const c = COURSES[a.course] || {};
      toast(`⏰ 和${a.npc}约好的${c.name || '训练'}到时间了`, 2800);
      try { if (host.pushPhoneNotif) host.pushPhoneNotif('sport', '雄英训练', `和${a.npc}约好的${c.name || '训练'}到时间了，去训练场一起练吧`, '训练', {}); } catch (e) {}
    }
    if (changed) { const el = app(); if (el && el.classList.contains('open') && ui.view === 'list') render(); }
  }

  /* ---- NPC 主动约练 ---- */
  function incomingPending(sp) { const now = simClock(); return ((sp && sp.incoming) || []).filter(x => x.status === 'pending' && now <= x.expiresAt); }
  async function pushIncomingLine(iv) {
    const c = COURSES[iv.course] || COURSES.obstacle;
    let line = '';
    try {
      const stt = st();
      if (stt && stt.settings && stt.settings.useLLM && typeof host.npcThink === 'function') {
        const scene = `你在手机里的《雄英训练》AR 联机训练 App 上，想约玩家一起在线练『${c.name}』，现在要发一条微信消息问 TA。`;
        const user = '用你的口吻发一条微信消息，15~35字，口语，邀请对方一起练这项训练，可以提一句你现在的情况；不要提规则，不要编造成绩。只输出消息文字。';
        const t = await withTimeout(host.npcThink(iv.npc, scene, { user, rules: '只输出要发的微信消息，不要引号、括号、旁白。', maxTokens: 70 }), 8000);
        line = cleanAiLine(t, 48);
      }
    } catch (e) {}
    if (!line) line = pick([
      `在吗？我正打算上线练会儿${c.name}，要不要一起？`,
      `待会儿有空吗，陪我在雄英训练练一组${c.name}？`,
      `刚换了身运动服，准备练${c.name}，缺个搭档，来不来？`
    ]);
    iv.line = line; save();
    try { if (host.sportPushWechat) host.sportPushWechat(iv.npc, line); } catch (e) {}
    const el = app(); if (el && el.classList.contains('open') && ui.view === 'list') render();
  }
  function maybeNpcInvite(sp, hour, opts) {
    const o = opts || {}; const now = simClock(); const today = todayKey();
    if (!sp || !sp.world) return null;
    appointmentsTick(false);
    if (!o.force) {
      if (incomingPending(sp).length) return null;
      if (sp.incoming.filter(x => x.day === today).length >= 2) return null;
      const h0 = Number.isFinite(hour) ? hour : new Date(now).getHours();
      if (h0 < 9 || h0 >= 22) return null;
      const gate = makeRng('npc-invite:' + today + ':' + h0);
      if (gate() > 0.3) return null;
    }
    const h = Number.isFinite(hour) ? hour : new Date(now).getHours();
    if (!o.force && (h < 9 || h >= 22)) return null;
    const pool = contactList().filter(c => {
      if (npcTrainingAffinity(c.name) < 0.3) return false;
      let rel = 40, awake = true, busy = false;
      try {
        rel = num(host.npcRelationToPlayer ? host.npcRelationToPlayer(c.name) : 42, 42);
        awake = host.npcAwakeNow ? host.npcAwakeNow(c.name) : true;
        busy = host.npcBusyNow ? host.npcBusyNow(c.name) : false;
      } catch (e) {}
      return rel >= 30 && awake && !busy;
    });
    const forced = o.name && contactList().some(c => c.name === o.name) ? o.name : '';
    if (!pool.length && !forced) return null;
    const rng = makeRng('npc-invite-pick:' + today + ':' + h + ':' + (sp.incomingSeq || 0));
    let pickName = forced || (o.name && pool.some(c => c.name === o.name) ? o.name : '');
    if (!pickName) {
      let total = 0; pool.forEach(c => { total += Math.max(0.5, npcTrainingAffinity(c.name)); });
      let r = rng() * total;
      for (const c of pool) { r -= Math.max(0.5, npcTrainingAffinity(c.name)); if (r <= 0) { pickName = c.name; break; } }
      if (!pickName) pickName = pool[0].name;
    }
    const courseId = o.course && COURSES[o.course] ? o.course : courseForNpc(pickName, rng);
    sp.incomingSeq = (sp.incomingSeq || 0) + 1;
    const iv = { id: 'spi_' + today.replace(/-/g, '') + '_' + sp.incomingSeq, npc: pickName, course: courseId, day: today, createdAt: now, expiresAt: now + 90 * 60000, status: 'pending', line: '' };
    sp.incoming.push(iv);
    if (sp.incoming.length > 12) sp.incoming = sp.incoming.slice(-12);
    save();
    pushIncomingLine(iv);
    return iv;
  }
  function acceptIncoming(id) {
    const sp = ensureSport(st()); if (!sp) return;
    const iv = sp.incoming.find(x => x.id === id); if (!iv || iv.status !== 'pending') return;
    iv.status = 'accepted'; iv.acceptedAt = simClock(); save();
    try { if (host.npcMoodBump) host.npcMoodBump(iv.npc, 2); } catch (e) {}
    startCourse(iv.course, iv.npc);
  }
  function declineIncoming(id) {
    const sp = ensureSport(st()); if (!sp) return;
    const iv = sp.incoming.find(x => x.id === id); if (!iv || iv.status !== 'pending') return;
    iv.status = 'declined'; iv.declinedAt = simClock(); save();
    try { if (host.npcMoodBump) host.npcMoodBump(iv.npc, -1); } catch (e) {}
    toast('这次先不去了', 1600);
    render();
  }
  function confirmAppt(name, courseId, timeMode) {
    const sp = ensureSport(st()); if (!sp || !name || !COURSES[courseId]) return;
    const ti = apptTimeInfo(timeMode || 'later');
    if (ti.mode === 'now') { ui.inviteReply = null; startCourse(courseId, name); return; }
    const note = ui.inviteReply && ui.inviteReply.line ? ui.inviteReply.line : '';
    ensureAppointment(sp, name, courseId, ti, note);
    ui.inviteReply = null; ui.inviteBusy = '';
    toast(`已经和${name}约好${ti.label}一起练${COURSES[courseId].name}`, 2500);
    ui.tab = 'field'; render();
  }
  function startAppt(id) {
    const sp = ensureSport(st()); if (!sp) return;
    appointmentsTick(true);
    const a = sp.appointments.find(x => x.id === id); if (!a || a.status !== 'pending') { render(); return; }
    const ast = apptStatus(a);
    if (ast !== 'due') {
      toast(ast === 'missed' ? '这个约定已经超时了，重新约一次吧' : `还没到时间，还有 ${mmss(a.at - simClock())}`, 2200);
      return;
    }
    startCourse(a.course, a.npc);
  }

  /* ---- 雄英体育祭 ---- */
  function festivalCooldown(sp) {
    const last = sp.festival && sp.festival.lastDay; if (!last) return 0;
    const diff = dayDiffKeys(last, todayKey());
    return diff >= 7 ? 0 : Math.max(1, 7 - Math.max(0, diff));
  }
  function festivalNpcs(sp) {
    const names = contactList().filter(c => npcTrainingAffinity(c.name) >= 0.3).map(c => c.name).slice(0, 5);
    const today = todayKey();
    return names.map(name => {
      const rng = makeRng('festival:' + today + ':' + name);
      const scores = {}; let total = 0;
      const tr = ensureNpcTraining(name);
      COURSE_ORDER.forEach(cid => {
        const base = 52 + npcCourseBonus(name, cid) * 1.6 + Math.min(12, (tr.played[cid] || 0) * 2) + (rng() * 26 - 8);
        const rt = clamp(Math.round(base), 30, 96);
        scores[cid] = rt; total += rt;
      });
      return { npc: name, isPlayer: false, scores, total, avg: Math.round(total / 4) };
    });
  }
  const FEST_DECL = {
    '小柚': ['第一次参加体育祭，我会把每项都当成画稿最后一笔认真画完。', '我会尽力的，输了也不丢人吧……大概。'],
    '妹妹': ['哥你别放水，我可不会让着你。', '体育祭而已，我认真起来可是很吓人的。'],
    '陆野': ['老规矩，场上见真章，谁输谁请客。', '四门全上，这次我可没打算留手。'],
    '陈默': ['我算过了，稳着来就能赢。', '别看我平时不出门，体能可没落下。'],
    '苏晴': ['体育祭，重在参与——不过我可不打算输。', '按自己的节奏来，名次随缘。']
  };
  const FEST_DECL_GENERIC = ['四门都报了，场上见。', '这次想拿个好名次。'];
  function festDeclFallback(name) {
    const list = FEST_DECL[name] || FEST_DECL_GENERIC;
    const rng = makeRng('fest-decl:' + todayKey() + ':' + name);
    return list[Math.floor(rng() * list.length)];
  }
  async function genFestivalDeclares(run) {
    if (!run || !run.declares) return;
    const npcs = (run.npcResults || []).map(r => r.npc);
    npcs.forEach(name => { if (!run.declares[name]) run.declares[name] = festDeclFallback(name); });
    save();
    const el0 = app(); if (el0 && el0.classList.contains('open') && ui.view === 'festival') render();
    const s0 = st();
    const useLLM = !!(s0 && s0.settings && s0.settings.useLLM && typeof host.npcThink === 'function');
    if (!useLLM) { save(); return; }
    for (const name of npcs) {
      try {
        const scene = `雄英高校正在举办「雄英体育祭」，你是参赛选手${name}，赛前要对同场选手（包括玩家）说一句赛前宣言。`;
        const user = '用你平时说话的口吻来一句 15~30 字的赛前宣言，有干劲或符合你的性格；不要编造具体分数或名次，不要提规则。只输出宣言文字。';
        const t = await withTimeout(host.npcThink(name, scene, { user, rules: '只输出要说的赛前宣言，不要引号、括号、旁白、角色名。', maxTokens: 60 }), 8000);
        const line = cleanAiLine(t, 40);
        const cur = st() && st().sport && st().sport.festival && st().sport.festival.run;
        if (line && cur && cur === run) { run.declares[name] = line; save(); }
        if (line && run === (st() && st().sport && st().sport.festival && st().sport.festival.run)) {
          const el = app(); if (el && el.classList.contains('open') && ui.view === 'festival') render();
        }
      } catch (e) {}
    }
  }
  function startFestival() {
    const sp = ensureSport(st()); if (!sp) return;
    const run = sp.festival.run;
    if (!run || run.finished) {
      const cd = festivalCooldown(sp);
      if (cd > 0) { toast(`距离下一届体育祭还有 ${cd} 天`, 2000); return; }
      const today = todayKey();
      const rng = makeRng('festival-draw:' + today);
      const order = COURSE_ORDER.slice();
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
      const npcResults = festivalNpcs(sp);
      const declares = {}; npcResults.forEach(r => { declares[r.npc] = ''; });
      sp.festival.run = { day: today, events: {}, order, npcResults, declares, lastNote: '', lastNoteCid: '', startedAt: simClock(), finished: false };
      save();
      genFestivalDeclares(sp.festival.run);
      ui.view = 'festival'; ui.special = null; ui.result = null; render();
      toast(`🎲 抽签结果：第一项「${COURSES[order[0]].name}」`, 2600);
      return;
    }
    ui.view = 'festival'; ui.special = null; ui.result = null; render();
  }
  function festivalPlay() {
    const sp = ensureSport(st()); if (!sp) return;
    const run = sp.festival.run; if (!run || run.finished) return;
    const cur = run.order.find(cid => !run.events[cid]); if (!cur) return;
    startCourse(cur, null, 'festival');
  }
  function festivalEventNote(run, courseId, rating) {
    const d = COURSES[courseId]; if (!d) return '';
    const all = (run.npcResults || []).map(r => ({ npc: r.npc, v: (r.scores && r.scores[courseId]) || 0 }));
    const sorted = all.concat([{ npc: '你', v: rating, me: true }]).sort((a, b) => b.v - a.v);
    const rank = sorted.findIndex(x => x.me) + 1;
    const top = sorted[0];
    const ahead = sorted.slice(0, rank - 1).map(x => x.npc);
    const behind = all.filter(x => x.v < rating).map(x => x.npc);
    let tail = '';
    if (rank === 1) tail = all.slice(0, 2).map(x => `${x.npc}（${x.v}）`).join('、') + '都没压住你';
    else if (rank <= 3) tail = `被${ahead.join('、')}压了一头` + (behind.length ? `，压过了${behind.join('、')}` : '');
    else tail = `${ahead.slice(0, 2).join('、')}等 ${ahead.length} 人都比这项高，下一项得找回场子`;
    return `${d.icon} ${d.name}：你拿到 ${rating} 分，本项在 ${sorted.length} 人里排第 ${rank}（第一是 ${top.npc} ${top.v} 分）——${tail}。`;
  }
  function handleFestivalFinish(sp, courseId, res) {
    const run = sp.festival && sp.festival.run; if (!run) return false;
    run.events[courseId] = { rating: clamp(Math.round(Number(res.rating) || 0), 0, 100), scoreText: res.scoreText || '', title: res.title || '' };
    const remaining = run.order.filter(cid => !run.events[cid]);
    if (remaining.length) {
      run.lastNote = festivalEventNote(run, courseId, run.events[courseId].rating);
      run.lastNoteCid = courseId;
      save(); ui.view = 'festival'; ui.special = null; ui.result = null; ui.courseId = null; render();
      toast(`${(COURSES[courseId] || {}).name || '项目'}完成，看看当前积分榜`, 2200);
      return true;
    }
    const playerScores = {}; let total = 0;
    run.order.forEach(cid => { const v = run.events[cid] ? run.events[cid].rating : 0; playerScores[cid] = v; total += v; });
    const pname = (st().player && st().player.name) || '我';
    const playerRow = { npc: pname, isPlayer: true, scores: playerScores, total, avg: Math.round(total / 4) };
    const rows = (run.npcResults || []).map(r => Object.assign({}, r)).concat([playerRow]).sort((a, b) => b.total - a.total || b.avg - a.avg);
    rows.forEach((r, i) => { r.rank = i + 1; });
    const rank = rows.find(r => r.isPlayer).rank;
    const medal = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
    const bonus = rank === 1 ? 180 : rank === 2 ? 80 : rank === 3 ? 30 : 0;
    if (bonus > 0) {
      try {
        const s = st(); s.money = (Number(s.money) || 0) + bonus;
        if (host.addBill) host.addBill('雄英体育祭 · 第' + rank + '名奖金', bonus, '🏆');
        if (host.updateStatsUI) host.updateStatsUI();
      } catch (e) {}
    }
    if (medal) {
      if (!sp.festival.medals) sp.festival.medals = { gold: 0, silver: 0, bronze: 0 };
      sp.festival.medals[medal] = (Number(sp.festival.medals[medal]) || 0) + 1;
    }
    rows.filter(r => !r.isPlayer).forEach(r => {
      try {
        if (host.npcTrainingMem) host.npcTrainingMem(r.npc, `参加了雄英体育祭，四项总分 ${r.total}，在 ${rows.length} 人里排第 ${r.rank} 名（玩家排第 ${rank} 名）`, { weight: 4, id: 'festival:' + run.day + ':' + r.npc });
        if (host.npcEvent) host.npcEvent({ type: 'training', where: '雄英体育祭', actor: r.npc, text: `参加雄英体育祭，总分 ${r.total}，排第 ${r.rank} 名`, witnesses: [r.npc] });
      } catch (e) {}
    });
    sp.festival.lastDay = todayKey();
    sp.festival.lastResult = { day: run.day, finishedAt: simClock(), rows, rank, bonus, medal, playerTotal: total };
    sp.festival.run = null;
    save();
    ui.view = 'festival'; ui.special = null; ui.courseId = null; ui.result = null; render();
    toast(rank === 1 ? '🥇 雄英体育祭冠军！' : rank === 2 ? '🥈 体育祭结束，第 2 名' : rank === 3 ? '🥉 体育祭结束，第 3 名' : `体育祭结束，第 ${rank} 名`, 2800);
    return true;
  }

  /* ---- 执照模拟考 ---- */
  function licenseEligible(sp) {
    const all = COURSE_ORDER.every(id => (sp.best[id] || 0) > 0);
    return all && rankInfo(sp).avg >= 35;
  }
  function licenseStatusText(sp) {
    const lic = sp.license || {};
    if (lic.passed) return { code: 'passed', text: `已取得仮免许 · ${lic.day || ''}` };
    if (!licenseEligible(sp)) {
      const all = COURSE_ORDER.every(id => (sp.best[id] || 0) > 0);
      return { code: 'locked', text: !all ? '需四项训练都有成绩，且综合评级达到 C' : '综合评级达到 C 才能报名' };
    }
    const run = sp.examRun && !sp.examRun.finished && sp.examRun.day === todayKey() ? sp.examRun : null;
    if (run) return { code: 'resume', text: '考试进行中，可以接着考' };
    if (lic.lastTryDay === todayKey()) return { code: 'cooldown', text: '今天已考过，明天再来补考' };
    return { code: 'ready', text: '可以报名模拟考' };
  }
  function licenseBrief(sp) {
    const lic = sp.license || {};
    if (lic.passed) return '已取得仮免许';
    if (!licenseEligible(sp)) return '需综合 C 且四项有成绩';
    if (lic.lastTryDay === todayKey()) return '今天未通过 · 明天补考';
    if (sp.examRun && !sp.examRun.finished && sp.examRun.day === todayKey()) return '考试进行中';
    return '三科连考 · 可报名';
  }
  function examFallbackComment(courseId, rating, failed) {
    const d = COURSES[courseId] || {}; const t = d.tutor || '教官'; const nm = d.name || '这一科';
    if (failed) return `${t}：「${nm}只拿了 ${rating} 分，离 ${EXAM_PASS_PER} 分还差 ${Math.max(1, EXAM_PASS_PER - rating)} 分。问题不在运气，回去把这一项练到 60 分以上再来补考。」`;
    const good = rating >= 80 ? '很漂亮' : rating >= 65 ? '算稳' : '擦着线过了';
    return `${t}：「${nm} ${rating} 分，${good}。${rating >= 80 ? '别飘，下一科照样按这个标准来。' : '下一科别松劲，合格看的是三科。'}」`;
  }
  function examFallbackSummary(passed, avg, failedStage, scores) {
    if (passed) return `相泽消太：「合格。平均 ${avg} 分，执照只是起点，别把今天的成绩当成上限。」`;
    if (failedStage) {
      const d = COURSES[failedStage] || {};
      return `相泽消太：「${d.name || '有一科'}没过线，这次就到这。明天还有一次机会，别把时间浪费在后悔上。」`;
    }
    return `相泽消太：「三科单科都过了，平均 ${avg} 分还是差一点。回去把最低的那科补上来，补考见。」`;
  }
  function examAdvice(sp, failedStage, avg, scores) {
    if (failedStage) {
      const d = COURSES[failedStage] || {}; const sc = Number(scores && scores[failedStage]) || 0;
      const cur = Number(sp.best && sp.best[failedStage]) || 0;
      const target = cur < 60 ? 60 : Math.min(80, Math.max(62, cur + 5));
      const nm = d.name || '这一科';
      if (cur >= EXAM_PASS_PER) return `下一步：回训练场把「${nm}」再练到 ${target} 分以上（档案最佳 ${cur} 分，这次考了 ${sc} 分——不是不会，是不稳），补考时这一科要稳在 ${EXAM_PASS_PER} 分以上；其他科也别放下，平均要过 ${EXAM_PASS_AVG} 分。`;
      return `下一步：回训练场把「${nm}」至少练到 ${target} 分（现在档案最佳 ${cur} 分，这次考了 ${sc} 分），补考时这一科要拿到 ${EXAM_PASS_PER} 分以上；其他科也别放下，平均要过 ${EXAM_PASS_AVG} 分。`;
    }
    const list = EXAM_STAGES.map(id => ({ id, v: Number(scores && scores[id]) || 0 })).sort((a, b) => a.v - b.v);
    const low = list[0]; const d = COURSES[low.id] || {};
    return `下一步：三科单科都过了，但平均 ${avg} 分差 ${Math.max(1, EXAM_PASS_AVG - avg)} 分。把最低的「${d.name || ''}」（${low.v} 分）再提 5~10 分，明天补考会稳很多。`;
  }
  async function genExamComment(run, courseId, rating, failed) {
    try {
      const s0 = st();
      if (!s0 || !s0.settings || !s0.settings.useLLM || typeof host.npcThink !== 'function') return;
      const d = COURSES[courseId] || {}; const tutor = d.tutor || '教官';
      const scene = `雄英高校正在举行执照模拟考（仮免许模拟考），你是${tutor}，负责「${d.name}」这一科。玩家刚考完你负责的这一科。`;
      const user = `请给你负责的考生一句 20~40 字的教官点评：这一科考了 ${rating} 分（合格线 ${EXAM_PASS_PER} 分，${failed ? '没合格，考试中止' : (rating >= 80 ? '成绩很漂亮' : '合格')}）。语气符合你的性格，肯定一处或指出一个具体问题，再给一句下一步建议；不要编造分数以外的成绩，不要提规则。只输出点评。`;
      const t = await withTimeout(host.npcThink(tutor, scene, { user, rules: '只输出教官点评，不要引号、括号、旁白、角色名。', maxTokens: 90 }), 9000);
      const line = cleanAiLine(t, 60);
      if (!line) return;
      const cur = st() && st().sport && st().sport.examRun;
      if (cur && cur === run) {
        if (!cur.comments) cur.comments = {};
        cur.comments[courseId] = `${tutor}：${line}`;
        save();
        const el = app(); if (el && el.classList.contains('open') && ui.view === 'exam') render();
      } else if (cur && cur.finished && cur.day === run.day && cur.comments) {
        cur.comments[courseId] = `${tutor}：${line}`; save();
      }
    } catch (e) {}
  }
  async function genExamSummary(run, passed, avg, failedStage, scores) {
    try {
      const s0 = st();
      if (!s0 || !s0.settings || !s0.settings.useLLM || typeof host.npcThink !== 'function') return;
      const per = EXAM_STAGES.map(id => `${(COURSES[id] || {}).name} ${Number(scores && scores[id]) || 0} 分`).join('、');
      const scene = '雄英高校正在举行执照模拟考（仮免许模拟考），你是相泽消太（雄英高中1-A班主任），作为主考官给玩家这次考试做总结。';
      const user = `请给考生一句 20~45 字的总结点评：结果${passed ? '合格' : '不合格'}，平均 ${avg} 分（${per}${failedStage ? `，${(COURSES[failedStage] || {}).name}没过线` : ''}）。语气符合你的性格，不吹捧也不挖苦过火，给一句实在的下一步；不要编造，不要提规则。只输出点评。`;
      const t = await withTimeout(host.npcThink('相泽消太', scene, { user, rules: '只输出教官点评，不要引号、括号、旁白、角色名。', maxTokens: 100 }), 9000);
      const line = cleanAiLine(t, 64);
      if (!line) return;
      const text = `相泽消太：${line}`;
      const s1 = st();
      if (s1 && s1.sport && s1.sport.examRun === run) {
        run.summary = text;
        if (s1.sport.license.last && s1.sport.license.last.day === run.day) s1.sport.license.last.summary = text;
        save();
        const el = app(); if (el && el.classList.contains('open') && ui.view === 'exam') render();
      }
    } catch (e) {}
  }
  function startExam() {
    const sp = ensureSport(st()); if (!sp) return;
    const stt = licenseStatusText(sp);
    if (stt.code !== 'ready' && stt.code !== 'resume') { toast(stt.text, 2200); return; }
    if (!sp.examRun || sp.examRun.finished || sp.examRun.day !== todayKey()) {
      sp.examRun = { day: todayKey(), idx: 0, results: {}, scores: {}, comments: {}, summary: '', advice: '', failed: false, finished: false, startedAt: simClock() };
      save();
    }
    ui.view = 'exam'; ui.special = null; ui.result = null; render();
  }
  function examPlay() {
    const sp = ensureSport(st()); if (!sp) return;
    const run = sp.examRun; if (!run || run.finished || run.day !== todayKey()) return;
    const stage = EXAM_STAGES[run.idx]; if (!stage) return;
    startCourse(stage, null, 'exam');
  }
  function handleExamFinish(sp, courseId, res) {
    const run = sp.examRun; if (!run || run.finished) return false;
    const rating = clamp(Math.round(Number(res.rating) || 0), 0, 100);
    if (!run.comments || typeof run.comments !== 'object') run.comments = {};
    run.results[courseId] = { rating, scoreText: res.scoreText || '', title: res.title || '' };
    run.scores[courseId] = rating;
    run.idx = (run.idx || 0) + 1;
    const failedNow = rating < EXAM_PASS_PER;
    if (failedNow) { run.failed = true; run.failedStage = courseId; }
    const doneAll = EXAM_STAGES.every(id => !!run.results[id]);
    let msg = '';
    if (failedNow || doneAll) {
      run.finished = true;
      const list = EXAM_STAGES.map(id => run.scores[id]).filter(v => Number.isFinite(v));
      const avg = list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;
      const passed = !run.failed && list.length === EXAM_STAGES.length && avg >= EXAM_PASS_AVG;
      run.passed = passed; run.avg = avg;
      const lic = sp.license;
      lic.lastTryDay = todayKey(); lic.attempts = (Number(lic.attempts) || 0) + 1; lic.best = Math.max(Number(lic.best) || 0, avg);
      // 教官点评 / 总结 / 下一步建议（先写兜底，再异步请 AI 按人设改写）
      run.comments[courseId] = examFallbackComment(courseId, rating, failedNow);
      run.summary = examFallbackSummary(passed, avg, failedNow ? courseId : '', run.scores);
      run.advice = passed ? '' : examAdvice(sp, failedNow ? courseId : '', avg, run.scores);
      lic.last = { day: todayKey(), passed, avg, scores: Object.assign({}, run.scores), failedStage: failedNow ? courseId : '', summary: run.summary, advice: run.advice };
      if (passed) {
        lic.passed = true; lic.day = todayKey();
        if (!lic.no) { const nm = (st().player && st().player.name) || '学生'; lic.no = 'MH-' + lic.day.replace(/-/g, '') + '-' + String(100 + (hashStr(nm + lic.day) % 900)); }
        genExamSummary(run, passed, avg, '', run.scores);
      } else {
        genExamComment(run, courseId, rating, failedNow);
        genExamSummary(run, passed, avg, failedNow ? courseId : '', run.scores);
      }
      save();
      msg = passed ? `🎓 执照模拟考合格！平均 ${avg} 分` : (failedNow ? `${(COURSES[courseId] || {}).name || '这一科'}没到 ${EXAM_PASS_PER} 分，这次不合格` : `平均 ${avg} 分，还差一点`);
    } else {
      run.comments[courseId] = examFallbackComment(courseId, rating, false);
      save();
      genExamComment(run, courseId, rating, false);
    }
    ui.view = 'exam'; ui.special = null; ui.result = null; ui.courseId = null; render();
    toast(msg, 2600);
    return true;
  }

  /* ---- 体育祭 / 模拟考 页面 ---- */
  function festivalHtml(sp) {
    const run = sp.festival && sp.festival.run && !sp.festival.run.finished ? sp.festival.run : null;
    const last = sp.festival && sp.festival.lastResult;
    const cd = festivalCooldown(sp);
    const back = `<button class="sp-game-back" data-sp-action="festival-back">← 返回</button>`;
    if (run) {
      const cur = run.order.find(cid => run.events[cid] == null);
      const doneN = run.order.filter(cid => run.events[cid] != null).length;
      const evOf = (cid) => { const ev = run.events && run.events[cid]; if (ev == null) return null; if (typeof ev === 'number') return { rating: ev, title: '', scoreText: '' }; return { rating: Number(ev.rating) || 0, title: ev.title || '', scoreText: ev.scoreText || '' }; };
      const rows = run.order.map((cid, i) => {
        const d = COURSES[cid]; const ev = evOf(cid);
        return `<div class="sp-ev-row ${ev ? 'done' : ''} ${cid === cur ? 'cur' : ''}"><span class="sp-rec-ico" style="background:${d.grad}">${d.icon}</span><div class="sp-ev-main"><b>第 ${i + 1} 项 · ${esc(d.name)} <small>${esc(d.type)}</small></b><span>${esc(d.tutor)} · ${ev ? esc(ev.title || ev.scoreText || '已完成') : (cid === cur ? '等待开始' : '待进行')}</span></div><div class="sp-ev-score ${ev ? '' : (cid === cur ? 'cur' : '')}">${ev ? `${ev.rating} 分` : (cid === cur ? '下一项' : '—')}</div></div>`;
      }).join('');
      const declNames = Object.keys(run.declares || {});
      const declBlock = declNames.length ? `<div class="sp-panel"><div class="sp-panel-title">🎤 赛前宣言 <small>抽签结果已出 · 先听听对手怎么说</small></div><div class="sp-decl-list">${declNames.map(n => {
        const txt = run.declares[n];
        return `<div class="sp-decl-row">${avatarHtml(n, 'sm')}<div class="sp-decl-main"><b>${esc(n)}</b><span>${txt ? `「${esc(txt)}」` : '正在热身，还没开口…'}</span></div></div>`;
      }).join('')}</div></div>` : '';
      const doneCids = run.order.filter(cid => run.events[cid] != null);
      let standBlock = '';
      if (doneCids.length) {
        const pname = (st().player && st().player.name) || '我';
        const lastCid = run.lastNoteCid || doneCids[doneCids.length - 1];
        const list = (run.npcResults || []).map(r => {
          let tot = 0; doneCids.forEach(cid => { tot += (r.scores && r.scores[cid]) || 0; });
          return { name: r.npc, isPlayer: false, total: tot, evScore: (r.scores && r.scores[lastCid]) || 0 };
        });
        let pTot = 0; doneCids.forEach(cid => { const e = evOf(cid); pTot += e ? e.rating : 0; });
        const lastEv = evOf(lastCid);
        list.push({ name: pname, isPlayer: true, total: pTot, evScore: lastEv ? lastEv.rating : 0 });
        list.sort((a, b) => b.total - a.total || (a.isPlayer ? -1 : (b.isPlayer ? 1 : 0)));
        const srows = list.map((x, i) => `<div class="sp-rank-row ${x.isPlayer ? 'me' : ''}"><span class="sp-rank-no r${i + 1}">${i + 1}</span>${x.isPlayer ? '<span class="sp-avatar sm" style="background:#f59e0b">我</span>' : avatarHtml(x.name, 'sm')}<div class="sp-rank-main"><b>${esc(x.name)}${x.isPlayer ? '（你）' : ''}</b><small>本项 ${x.evScore} 分 · 已赛 ${doneCids.length}/${run.order.length} 项</small></div><div class="sp-rank-total"><b>${x.total}</b><small>暂列总分</small></div></div>`).join('');
        standBlock = `${run.lastNote ? `<div class="sp-panel sp-fest-note sp-note-hl"><b>📣 本项点评</b><span>${esc(run.lastNote)}</span></div>` : ''}<div class="sp-panel"><div class="sp-panel-title">📊 实时积分榜 <small>已赛 ${doneCids.length}/${run.order.length} 项 · 只算已完成项目</small></div><div class="sp-rank-list">${srows}</div></div>`;
      }
      return `<div class="sp-page sp-fest-page">
        <div class="sp-fest-hero"><div class="sp-fest-kicker">雄英高校 · 特别赛程</div><div class="sp-fest-title">雄英体育祭</div><span>四项全能 · 一次排名 · 成绩会和联系人一起上榜</span></div>
        <div class="sp-panel"><div class="sp-panel-title">📋 抽签赛程 <small>已完成 ${doneN}/${run.order.length}</small></div>${rows}</div>
        ${standBlock}${declBlock}
        <div class="sp-panel sp-fest-note"><b>比赛规则</b><span>四项依次完成，按总分排名；每一届开赛前抽签决定项目顺序。中途退出会保留进度，可以回来接着比。</span></div>
        <button class="sp-btn primary" data-sp-action="festival-play" ${cur ? '' : 'disabled'}>${cur ? `开始第 ${run.order.indexOf(cur) + 1} 项 · ${esc(COURSES[cur].name)}` : '结算中…'}</button>
        ${back}
      </div>`;
    }
    const participants = contactList().filter(c => npcTrainingAffinity(c.name) >= 0.3).slice(0, 5);
    const avatars = participants.map(c => `<span class="sp-avatar sm" style="background:${esc(c.color || '#60a5fa')}">${esc(String(c.name).slice(0, 1))}</span>`).join('');
    let resultBlock = '';
    if (last && last.rows) {
      const rows = last.rows.map(r => `<div class="sp-rank-row ${r.isPlayer ? 'me' : ''}"><span class="sp-rank-no r${r.rank}">${r.rank}</span>${r.isPlayer ? '<span class="sp-avatar sm" style="background:#f59e0b">我</span>' : avatarHtml(r.npc, 'sm')}<div class="sp-rank-main"><b>${esc(r.npc)}${r.isPlayer ? '（你）' : ''}</b><small>体术 ${r.scores.obstacle} · 救助 ${r.scores.rescue} · 战斗 ${r.scores.duel} · 力量 ${r.scores.throw}</small></div><div class="sp-rank-total"><b>${r.total}</b><small>总分</small></div></div>`).join('');
      const medalIco = last.medal === 'gold' ? '🥇' : last.medal === 'silver' ? '🥈' : last.medal === 'bronze' ? '🥉' : '';
      const md = (sp.festival && sp.festival.medals) || {};
      const hasMedals = Number(md.gold) || Number(md.silver) || Number(md.bronze);
      resultBlock = `<div class="sp-panel"><div class="sp-panel-title">🏆 上届成绩 <small>${esc(last.day)}</small></div><div class="sp-rank-list">${rows}</div><div class="sp-fest-reward">${medalIco ? medalIco + ' ' : ''}你的名次：第 ${last.rank} 名${last.bonus ? ` · 奖金 ¥${last.bonus}` : ''}${hasMedals ? `<br><span class="sp-medal-tally">历届奖牌　🥇 ${Number(md.gold) || 0}　🥈 ${Number(md.silver) || 0}　🥉 ${Number(md.bronze) || 0}</span>` : ''}</div></div>`;
    }
    const action = cd > 0
      ? `<div class="sp-fest-cd">距离下一届体育祭还有 ${cd} 天</div>`
      : `<button class="sp-btn primary" data-sp-action="festival-start">参加本届雄英体育祭</button>`;
    return `<div class="sp-page sp-fest-page">
      <div class="sp-fest-hero"><div class="sp-fest-kicker">雄英高校 · 特别赛程</div><div class="sp-fest-title">雄英体育祭</div><span>四项全能 · 一次排名 · 成绩会和联系人一起上榜</span></div>
      ${resultBlock}
      <div class="sp-panel"><div class="sp-panel-title">👥 本届对手 <small>来自你手机里的联系人</small></div><div class="sp-fest-opps">${avatars}<span>${esc(participants.map(c => c.name).join('、'))}</span></div></div>
      <div class="sp-panel sp-fest-note"><b>四门项目</b><span>障碍冲刺 → 救援行动 → 个性对决 → 体测投掷，按四科总分排名。冠军 ¥180、亚军 ¥80、季军 ¥30；赛后每个人都会记住这次体育祭。</span></div>
      ${action}
      ${back}
    </div>`;
  }

  function examCommentsHtml(run) {
    const blocks = [];
    EXAM_STAGES.forEach(cid => {
      const txt = run.comments && run.comments[cid];
      if (!txt) return;
      const d = COURSES[cid] || {};
      blocks.push(`<div class="sp-cmt-row"><span class="sp-cmt-ico" style="background:${d.grad || 'linear-gradient(135deg,#64748b,#334155)'}">${d.icon || '🗣'}</span><div class="sp-cmt-main"><b>${esc(d.tutor || '教官')} · ${esc(d.name || '')}</b><span>${esc(txt)}</span></div></div>`);
    });
    return blocks.length ? `<div class="sp-panel"><div class="sp-panel-title">🗣 教官点评</div><div class="sp-cmt-list">${blocks.join('')}</div></div>` : '';
  }
  function licenseCardHtml(sp) {
    const lic = sp.license || {}; const p = (st() && st().player) || {}; const name = p.name || '学生';
    const no = lic.no || ('MH-' + String(lic.day || '').replace(/-/g, '') + '-' + String(100 + (hashStr(name + (lic.day || '')) % 900)));
    const passAvg = (lic.last && lic.last.passed && lic.last.avg) || lic.best || 0;
    return `<div class="sp-lic-card">
      <div class="sp-lic-top"><span class="sp-lic-org">🏫 雄英高校</span><em>仮免許（模拟）</em></div>
      <div class="sp-lic-body">
        <div class="sp-lic-photo">${esc(String(name).slice(0, 1))}</div>
        <div class="sp-lic-info">
          <div><small>姓名</small><b>${esc(name)}</b></div>
          <div><small>资格</small><b>英雄科 · 一年</b></div>
          <div><small>取得日</small><b>${esc(lic.day || '')}</b></div>
          <div><small>平均分</small><b>${Number(passAvg) || 0} 分</b></div>
        </div>
        <div class="sp-lic-stamp">雄英<br>高校</div>
      </div>
      <div class="sp-lic-foot"><span>No. ${esc(no)}</span><span>仅限校内模拟训练使用</span></div>
    </div>`;
  }
  function examHtml(sp) {
    const lic = sp.license || {}; const run = sp.examRun;
    const active = run && !run.finished && run.day === todayKey();
    const lastRun = run && run.day === todayKey() ? run : null;
    const back = `<button class="sp-game-back" data-sp-action="exam-back">← 返回</button>`;
    const head = `<div class="sp-fest-hero sp-exam-hero"><div class="sp-fest-kicker">雄英高校 · 特别赛程</div><div class="sp-fest-title">执照模拟考</div><span>模拟仮免许可考试：体术、救助、实战三科连考</span></div>`;
    const stageList = (scores, curId, failedStage) => EXAM_STAGES.map((cid, i) => {
      const d = COURSES[cid]; const sc = scores ? scores[cid] : undefined;
      const isFail = failedStage === cid;
      return `<div class="sp-ev-row ${Number.isFinite(sc) ? 'done' : ''} ${cid === curId ? 'cur' : ''}"><span class="sp-rec-ico" style="background:${d.grad}">${d.icon}</span><div class="sp-ev-main"><b>第 ${i + 1} 科 · ${esc(d.name)} <small>${esc(d.type)}</small></b><span>${isFail ? '没到合格线' : (Number.isFinite(sc) ? (sc >= EXAM_PASS_PER ? '已通过这一科' : '这一科没到合格线') : (cid === curId ? '现在开考' : '每科 ≥ ' + EXAM_PASS_PER + ' 分'))}</span></div><div class="sp-ev-score ${Number.isFinite(sc) ? (sc >= EXAM_PASS_PER ? '' : 'fail') : (cid === curId ? 'cur' : '')}">${Number.isFinite(sc) ? `${sc} 分` : (cid === curId ? '待考' : '—')}</div></div>`;
    }).join('');
    if (active) {
      const cur = EXAM_STAGES[run.idx];
      return `<div class="sp-page sp-fest-page">
        ${head}
        <div class="sp-panel"><div class="sp-panel-title">📋 考试科目 <small>已考 ${Object.keys(run.results || {}).length}/${EXAM_STAGES.length}</small></div>${stageList(run.scores, cur, '')}</div>
        ${examCommentsHtml(run)}
        <div class="sp-panel sp-fest-note"><b>合格标准</b><span>三科都要考，每科评分不低于 ${EXAM_PASS_PER} 分，三科平均不低于 ${EXAM_PASS_AVG} 分。中途退出会保留已考成绩。</span></div>
        <button class="sp-btn primary" data-sp-action="exam-play">${cur ? `开始第 ${run.idx + 1} 科 · ${esc(COURSES[cur].name)}` : '结算中…'}</button>
        ${back}
      </div>`;
    }
    if (lastRun && lastRun.finished) {
      const passed = !!lastRun.passed;
      const avg = Number(lastRun.avg) || 0;
      return `<div class="sp-page sp-fest-page">
        ${head}
        <div class="sp-panel ${passed ? 'sp-exam-pass' : 'sp-exam-fail'}">
          <div class="sp-exam-result-ico">${passed ? '🎓' : '📄'}</div>
          <div class="sp-exam-result-title">${passed ? '模拟考合格' : '这次不合格'}</div>
          <div class="sp-exam-result-sub">${passed ? `平均 ${avg} 分 · 仮免许（模拟）已记入档案` : (lastRun.failed ? '有一科没到合格线，考试中止' : `平均 ${avg} 分，离 ${EXAM_PASS_AVG} 分还差一点`) }</div>
        </div>
        ${passed ? licenseCardHtml(sp) : ''}
        <div class="sp-panel"><div class="sp-panel-title">📋 各科成绩</div>${stageList(lastRun.scores, '', lastRun.failedStage || '')}</div>
        ${lastRun.summary ? `<div class="sp-panel sp-fest-note sp-note-hl"><b>🎙 主考官总结</b><span>${esc(lastRun.summary)}</span></div>` : ''}
        ${examCommentsHtml(lastRun)}
        ${(!passed && lastRun.advice) ? `<div class="sp-panel sp-advice-panel"><b>🧭 下一步建议</b><span>${esc(lastRun.advice)}</span></div>` : ''}
        <div class="sp-panel sp-fest-note"><b>${passed ? '之后' : '补考'}</b><span>${passed ? '执照卡已经放进训练档案的「资格与荣誉」里；带朋友一起练、继续提升综合评级都会更稳。' : '每天可以考一次，明天再来补考。' + (lastRun.advice ? '' : '先把弱项练稳。')}</span></div>
        ${back}
      </div>`;
    }
    if (lic.passed) {
      const scores = (lic.last && lic.last.scores) || {};
      return `<div class="sp-page sp-fest-page">
        ${head}
        <div class="sp-panel sp-exam-pass"><div class="sp-exam-result-ico">🎓</div><div class="sp-exam-result-title">仮免许（模拟）已取得</div><div class="sp-exam-result-sub">${esc(lic.day || '')} 通过 · 最高平均 ${Number(lic.best) || 0} 分 · 考了 ${lic.attempts || 1} 次</div></div>
        ${licenseCardHtml(sp)}
        ${(lic.last && lic.last.summary) ? `<div class="sp-panel sp-fest-note sp-note-hl"><b>🎙 主考官总结</b><span>${esc(lic.last.summary)}</span></div>` : ''}
        <div class="sp-panel"><div class="sp-panel-title">📋 通过时的成绩</div>${stageList(scores, '', '')}</div>
        ${back}
      </div>`;
    }
    const stt = licenseStatusText(sp);
    const can = stt.code === 'ready';
    const r = rankInfo(sp);
    const four = COURSE_ORDER.filter(id => (sp.best[id] || 0) > 0).length;
    return `<div class="sp-page sp-fest-page">
      ${head}
      <div class="sp-panel"><div class="sp-panel-title">📋 考试科目</div>${stageList({}, '', '')}</div>
      <div class="sp-panel sp-fest-note"><b>合格标准</b><span>三科都要考，每科评分不低于 ${EXAM_PASS_PER} 分，三科平均不低于 ${EXAM_PASS_AVG} 分。每天一次机会，不合格第二天补考。</span></div>
      ${can ? '' : `<div class="sp-fest-lock">🔒 ${esc(stt.text)}<small>当前：综合评级 ${esc(r.code)}（平均 ${Math.round(r.avg)} 分）· 已有成绩 ${four}/4 项</small></div>`}
      <button class="sp-btn primary" data-sp-action="exam-start" ${can ? '' : 'disabled'}>${can ? '报名并开始模拟考' : '暂不可报名'}</button>
      ${back}
    </div>`;
  }

  function fieldHtml(sp) {
    ensureWorld(sp);
    const now = simClock();
    const live = liveSessions(sp);
    const done = doneSessions(sp).slice(0, 3);
    const liveCards = live.map((x) => {
      const c = COURSES[x.course] || COURSES.obstacle;
      const info = contactOf(x.npc);
      const mood = num(host.npcMoodOf ? host.npcMoodOf(x.npc) : 60, 60);
      const moodTxt = mood >= 72 ? '状态不错' : mood >= 45 ? '正练着' : '看起来有点累';
      const mins = Math.max(1, Math.ceil((x.endAt - now) / 60000));
      return `<button class="sp-field-card" data-sp-action="watch" data-id="${esc(x.id)}">
        ${avatarHtml(x.npc)}
        <div class="sp-field-main">
          <div class="sp-field-name">${esc(x.npc)} <small>${esc(info.relation || '')}</small></div>
          <div class="sp-field-sub">${c.icon} ${esc(c.name)} · ${moodTxt}</div>
        </div>
        <div class="sp-field-side"><span class="sp-live-dot">● 训练中</span><em>约剩 ${mins} 分钟</em></div>
      </button>`;
    }).join('');
    const doneRows = done.map((x) => {
      const c = COURSES[x.course] || COURSES.obstacle;
      return `<button class="sp-done-row" data-sp-action="watch" data-id="${esc(x.id)}">${avatarHtml(x.npc, 'sm')}<div class="sp-done-main"><b>${esc(x.npc)} · ${esc(c.name)}</b><small>${esc(x.scoreText)}</small></div><span class="sp-done-go">回放 ›</span></button>`;
    }).join('');
    const ir = ui.inviteReply;
    const irSched = !!(ir && ir.accept && ir.timeMode && ir.timeMode !== 'now');
    const inviteReply = ir ? `<div class="sp-panel sp-invite-reply">
      <div class="sp-invite-say">${avatarHtml(ir.name, 'sm')}<div><b>${esc(ir.name)}</b><span>「${esc(ir.line)}」</span></div></div>
      <div class="sp-invite-reply-btns">
        ${ir.accept
          ? (irSched
            ? `<button class="sp-btn primary" data-sp-action="confirm-appt" data-course="${esc(ir.course)}" data-name="${esc(ir.name)}" data-time="${esc(ir.timeMode)}">定下这个约</button><button class="sp-btn ghost" data-sp-action="dismiss-invite">先不定</button>`
            : `<button class="sp-btn primary" data-sp-action="start-partner" data-course="${esc(ir.course)}" data-name="${esc(ir.name)}">现在一起练</button><button class="sp-btn ghost" data-sp-action="dismiss-invite">先不了</button>`)
          : `<button class="sp-btn ghost" data-sp-action="dismiss-invite">知道了，换个人约</button>`}
      </div>
    </div>` : '';
    const incList = incomingPending(sp).map((iv) => {
      const c = COURSES[iv.course] || COURSES.obstacle; const pc = contactOf(iv.npc);
      return `<div class="sp-panel sp-incoming-panel">
        <div class="sp-incoming-head"><span class="sp-avatar sm" style="background:${esc(pc.color || '#60a5fa')}">${esc(String(iv.npc).slice(0, 1))}</span><div><b>${esc(iv.npc)} 约你一起练</b><small>${c.icon} ${esc(c.name)} · 发来一条约练消息</small></div><span class="sp-incoming-tag">约练</span></div>
        <div class="sp-incoming-say">「${esc(iv.line || '在吗？一起来练一组？')}」</div>
        <div class="sp-invite-reply-btns"><button class="sp-btn primary" data-sp-action="accept-incoming" data-id="${esc(iv.id)}">答应，现在就练</button><button class="sp-btn ghost" data-sp-action="decline-incoming" data-id="${esc(iv.id)}">下次吧</button></div>
      </div>`;
    }).join('');
    const apptList = (sp.appointments || []).filter(a => a.status === 'pending').sort((a, b) => a.at - b.at).map((a) => {
      const c = COURSES[a.course] || COURSES.obstacle; const pc = contactOf(a.npc); const ast = apptStatus(a); const due = ast === 'due';
      const sub = due ? '到点了，可以开练' : `还有 ${mmss(a.at - now)}`;
      return `<div class="sp-appt-row ${due ? 'due' : ''}"><span class="sp-avatar sm" style="background:${esc(pc.color || '#60a5fa')}">${esc(String(a.npc).slice(0, 1))}</span><div class="sp-appt-main"><b>和 ${esc(a.npc)} 约好 · ${esc(c.name)}</b><small>${esc(fmtApptWhen(a.at))} · ${esc(sub)}</small></div>${due ? `<button class="sp-mini-btn" data-sp-action="start-appt" data-id="${esc(a.id)}">开始一起练</button>` : `<button class="sp-mini-btn ghost" data-sp-action="cancel-appt" data-id="${esc(a.id)}">取消</button>`}</div>`;
    }).join('');
    const apptPanel = apptList ? `<div class="sp-panel sp-appt-panel"><div class="sp-panel-title">⏰ 约好的训练 <small>到点来训练场开练</small></div>${apptList}</div>` : '';
    const timeChips = APPT_MODES.map((m) => `<button class="sp-chip ${((ui.inviteTime || 'now') === m.id) ? 'on' : ''}" data-sp-action="invite-time" data-time="${m.id}">${esc(m.label)}</button>`).join('');
    const courseChips = COURSE_ORDER.map((id) => {
      const d = COURSES[id];
      return `<button class="sp-chip ${ui.inviteCourse === id ? 'on' : ''}" data-sp-action="invite-course" data-course="${id}">${d.icon} ${esc(d.name)}</button>`;
    }).join('');
    const sorted = contactList().filter(c => npcTrainingAffinity(c.name) >= 0.3).sort((a, b) => npcTrainingAffinity(b.name) - npcTrainingAffinity(a.name));
    const contactRows = sorted.map((c) => {
      const busy = ui.inviteBusy === c.name;
      let stat = ''; try { stat = host.npcActivityOf ? host.npcActivityOf(c.name) : ''; } catch (e) {}
      return `<div class="sp-invite-row">${avatarHtml(c.name, 'sm')}<div class="sp-invite-main"><b>${esc(c.name)}</b><small>${esc(c.relation || '')}${stat ? ' · ' + esc(stat) : ''}</small></div><button class="sp-mini-btn" data-sp-action="invite" data-name="${esc(c.name)}" ${ui.inviteBusy ? 'disabled' : ''}>${busy ? '等回复…' : '约 TA'}</button></div>`;
    }).join('');
    const emptyLive = live.length ? '' : `<div class="sp-panel sp-empty-panel"><div class="sp-empty">此刻训练场没人，可能都在忙自己的事。<br>可以等一会儿，或者直接约个人来练。</div><button class="sp-btn ghost" data-sp-action="field-refresh">刷新训练场</button></div>`;
    return `<div class="sp-page sp-field-page">
      <div class="sp-field-head"><div><b>🏟️ 雄英训练场</b><span>线上 AR 联机训练场 · 路过就看看谁在练</span></div><span class="sp-field-head-tag">围观不用动手</span></div>
      ${incList}${apptPanel}
      <div class="sp-sec-title"><span>现在在练</span><small>${live.length ? live.length + ' 人在训练' : '暂时空着'}</small></div>
      ${emptyLive || `<div class="sp-field-list">${liveCards}</div>`}
      ${done.length ? `<div class="sp-sec-title"><span>今天练过的</span><small>点开可以看回放</small></div><div class="sp-panel sp-done-list">${doneRows}</div>` : ''}
      ${inviteReply}
      <div class="sp-panel sp-invite-panel">
        <div class="sp-panel-title">🤝 约人一起练 <small>联机同步练，异地也能约</small></div>
        <div class="sp-chiprow">${courseChips}</div>
        <div class="sp-time-label">时间</div>
        <div class="sp-chiprow sp-time-row">${timeChips}</div>
        <div class="sp-invite-list">${contactRows}</div>
      </div>
    </div>`;
  }
  function watchHtml() {
    const sp = ensureSport(st()); const s = sp && (sp.world.sessions || []).find(x => x.id === ui.watchId);
    if (!s) return '<div class="sp-empty">这场训练已经结束了。</div>';
    const c = COURSES[s.course] || COURSES.obstacle;
    const info = contactOf(s.npc);
    return `<div class="sp-watch">
      <div class="sp-watch-top">
        <button class="sp-game-back" data-sp-action="leave-watch">← 训练场</button>
        <div class="sp-watch-who">${avatarHtml(s.npc, 'sm')}<div><b>${esc(s.npc)}</b><small>${c.icon} ${esc(c.name)} · ${esc(info.relation || '')}</small></div></div>
        <div class="sp-game-live">● 现场</div>
      </div>
      <div class="sp-watch-stage">
        <canvas id="sp-watch-canvas" width="720" height="840" aria-label="${esc(s.npc)}的${esc(c.name)}训练"></canvas>
        <div class="sp-watch-loading" id="sp-watch-loading"${ui.watchLoading ? '' : ' style="display:none"'}><div class="sp-loader"></div><b>正在接通训练场…</b><small>${esc(s.npc)}正在练${esc(c.name)}</small></div>
        <div class="sp-watch-score" id="sp-watch-score"></div>
      </div>
      <div class="sp-watch-feed" id="sp-watch-feed"></div>
      <div class="sp-watch-actions" id="sp-watch-actions"></div>
    </div>`;
  }
  function addWatchFeed(text, cls, who) {
    const box = document.getElementById('sp-watch-feed'); if (!box) return;
    const row = document.createElement('div');
    row.className = 'sp-feed-line' + (cls ? ' ' + cls : '');
    row.innerHTML = (who ? `<b>${esc(who)}</b> ` : '') + esc(text);
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }
  function drawWatchActionButtons() {
    const box = document.getElementById('sp-watch-actions'); if (!box) return;
    const rt = watchRt; if (!rt) return;
    const s = rt.s;
    const done = rt.done || rt.replay || rt.s.watchResult;
    const defs = [
      ['cheer', '📣', '加油'], ['tease', '😜', '起哄'], ['water', '💧', '递水'], ['peek', '👀', '悄悄看']
    ];
    if (rt.done) {
      const res = s.watchResult;
      const note = res ? (res.noticed ? (res.memory || 'TA 记住了这件事。') : 'TA 没发现你来过。') : '这场回放结束了。';
      box.innerHTML = `<div class="sp-watch-endnote">${esc(note)}</div><div class="sp-watch-endbtns"><button class="sp-btn primary" data-sp-action="leave-watch">返回训练场</button></div>`;
      return;
    }
    if (rt.replay || s.watchResult) {
      box.innerHTML = `<div class="sp-watch-endnote">这是一场已经结束的训练回放，只能在旁边看看。</div><div class="sp-watch-endbtns"><button class="sp-btn primary" data-sp-action="leave-watch">返回训练场</button></div>`;
      return;
    }
    box.innerHTML = defs.map(([id, ico, label]) => {
      const u = rt.outcomes && rt.outcomes[id];
      const on = !!u;
      let sub = '';
      if (on) {
        if (id === 'cheer') sub = u.seen ? 'TA 看到了' : 'TA 没注意';
        else if (id === 'tease') sub = u.good ? 'TA 回嘴了' : 'TA 有点不爽';
        else if (id === 'water') sub = u.seen ? 'TA 收下了' : '没被注意';
        else sub = u.seen ? '被发现了' : '藏好了';
      }
      return `<button class="sp-watch-act ${on ? 'used' : ''}" data-sp-action="watch-act" data-act="${id}" ${on || done ? 'disabled' : ''}><i>${ico}</i><span>${label}</span>${on ? `<em>${esc(sub)}</em>` : ''}</button>`;
    }).join('');
  }

  function startWatch(id) {
    const sp = ensureSport(st()); const s = sp && (sp.world.sessions || []).find(x => x.id === id);
    if (!s) { toast('这场训练已经结束了'); return; }
    stopGame(); watchRt = null; ui.result = null;
    ui.tab = 'field'; ui.view = 'watch'; ui.watchId = id;
    ui.watchLoading = !(s.ai && s.ai.intro);
    render();
    const launch = () => {
      if (ui.view !== 'watch' || ui.watchId !== id) return;
      ui.watchLoading = false;
      const ld = document.getElementById('sp-watch-loading'); if (ld) ld.remove();
      beginWatchPlayback(s);
    };
    if (s.ai && s.ai.intro) { setTimeout(launch, 0); return; }
    ensureSessionAI(s).then(launch).catch(() => { s.ai = s.ai || sessionAIFallback(s); launch(); });
  }
  function beginWatchPlayback(s) {
    const now = simClock();
    const ai = (s.ai && s.ai.intro) ? s.ai : sessionAIFallback(s);
    const beats = (ai.beats || []).map((text, i) => ({ at: [0.17, 0.45, 0.73][i] || 0.9, text })).filter(x => x.text);
    const rt = {
      s, ai, beats, beatIdx: 0, t: 0, dur: window.__SPORT_DEBUG__ ? 10 : 36,
      playing: true, done: false, replay: !!(s.watchResult) || now > s.endAt,
      outcomes: {}, bubble: null, peekHidden: false, caught: false, waterPlaced: false, lastBurst: -1
    };
    watchRt = rt;
    const feed = document.getElementById('sp-watch-feed'); if (feed) feed.innerHTML = '';
    const score = document.getElementById('sp-watch-score'); if (score) { score.innerHTML = ''; score.classList.remove('show'); }
    addWatchFeed(ai.intro, 'npc', s.npc);
    drawWatchActionButtons();
    const canvas = document.getElementById('sp-watch-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      game = makeWatchScene({ cv: canvas, ctx, s, rt, onEnd: endWatchPlayback });
      startLoop();
    }
    if (window.__SPORT_DEBUG__) { window.__spWatch = rt; window.__spUi = ui; window.__spGame = game; }
  }
  function watchAct(act) {
    const rt = watchRt; if (!rt || rt.done || rt.replay || rt.outcomes[act]) return;
    const s = rt.s;
    const out = watchActOutcome(s, act); rt.outcomes[act] = out;
    if (act === 'peek') { rt.caught = !!out.caught; rt.peekHidden = !out.caught; }
    if (act === 'water') rt.waterPlaced = true;
    const myLine = act === 'cheer' ? '你朝场边喊了一声加油。' : act === 'tease' ? '你起了个哄。' : act === 'water' ? '你把一瓶水放在了栏杆边。' : (out.caught ? '你本来想躲起来偷偷看，结果被发现了。' : '你躲到柱子后面悄悄看。');
    addWatchFeed(myLine, 'me', '你');
    if (out.seen && out.line) {
      rt.bubble = { text: out.line, speaker: 'npc', life: 3.4 };
      addWatchFeed(out.line, 'npc-strong', s.npc);
    }
    drawWatchActionButtons();
    if (game && typeof game.pulse === 'function') game.pulse(act, out);
    if (window.__SPORT_DEBUG__) window.__spWatch = rt;
  }
  function endWatchPlayback() {
    const rt = watchRt; if (!rt || rt.done) return;
    rt.done = true; rt.playing = false;
    const s = rt.s;
    while (rt.beatIdx < rt.beats.length) { addWatchFeed(rt.beats[rt.beatIdx].text, 'live'); rt.beatIdx++; }
    if (!rt.replay) { try { finalizeWatch(s, rt); } catch (e) { console.warn('[sport] finalizeWatch', e); } }
    if (rt.ai && rt.ai.ending) {
      rt.bubble = { text: rt.ai.ending, speaker: 'npc', life: 5 };
      addWatchFeed(rt.ai.ending, 'npc-strong', s.npc);
    }
    const g = gradeOf(s.rating);
    const sc = document.getElementById('sp-watch-score');
    if (sc) { sc.innerHTML = `<b>${esc(s.scoreText)}</b><span>${s.rating} 分 · ${g}</span>`; sc.classList.add('show'); }
    drawWatchActionButtons();
    if (window.__SPORT_DEBUG__) window.__spWatch = rt;
  }
  function leaveWatch() {
    const rt = watchRt;
    if (rt && !rt.replay && !rt.done && rt.outcomes && Object.keys(rt.outcomes).length) {
      try { finalizeWatch(rt.s, rt); } catch (e) { console.warn('[sport] finalizeWatch', e); }
    }
    stopGame(); watchRt = null;
    ui.view = 'list'; ui.tab = 'field'; ui.watchId = null; ui.watchLoading = false;
    render();
  }

  function gameHtml() {
    const d = COURSES[ui.courseId] || COURSES.obstacle;
    const spx = ensureSport(st());
    let specialTag = '';
    if (ui.special === 'festival' && spx && spx.festival && spx.festival.run) specialTag = `体育祭 · 第 ${Math.min(4, Object.keys(spx.festival.run.events || {}).length + 1)} 项`;
    else if (ui.special === 'exam' && spx && spx.examRun) specialTag = `执照模拟考 · 第 ${Math.min(EXAM_STAGES.length, (spx.examRun.idx || 0) + 1)} 科`;
    const pc = ui.partner ? contactOf(ui.partner) : null;
    const partnerBar = pc ? `<div class="sp-partner-bar"><span class="sp-avatar sm" style="background:${esc(pc.color || '#60a5fa')}">${esc(String(pc.name).slice(0, 1))}</span><div class="sp-partner-info"><b>和 ${esc(pc.name)} 一起练</b><small>${esc(pc.relation || '同练搭档')} · TA 正在线上同步训练</small></div><span class="sp-partner-tag">联机同练</span></div>` : '';
    return `<div class="sp-game">
      <div class="sp-game-top">
        <button class="sp-game-back" data-sp-action="leave-game">← 返回</button>
        <div class="sp-game-name">${d.icon} ${esc(d.name)} <span class="sp-game-type">${esc(specialTag || d.type)}</span></div>
        <div class="sp-game-live">${specialTag ? '● 进行中' : '● 训练中'}</div>
      </div>
      ${partnerBar}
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
        ${r.partner ? `<div class="sp-partner-result" id="sp-partner-result">${partnerResultHtml(r.partner)}</div>` : ''}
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
    const partner = ui.partner || '';
    const special = ui.special || null;
    stopGame();
    const rec = recordSession(courseId, { ...res, partner }) || {};
    ui.partner = null;
    const spNow = ensureSport(st());
    if (special === 'festival' && spNow) { handleFestivalFinish(spNow, courseId, res); return; }
    if (special === 'exam' && spNow) { handleExamFinish(spNow, courseId, res); return; }
    ui.special = null;
    ui.view = 'result';
    ui.result = { ...res, sportId: courseId, best: rec.best, daily: rec.daily, rankUp: rec.rankUp, partner: partner ? { name: partner, state: 'loading', line: '', memory: '', score: null } : null };
    render();
    if (partner) { ui.result.partner.score = simulatePartnerScore(partner, courseId); finalizePartnerTraining(partner, courseId, res, rec); }
  }
  function startCourse(id, partnerName, special) {
    if (!COURSES[id]) return;
    stopGame(); watchRt = null; ui.watchId = null; ui.watchLoading = false;
    if (partnerName) ui.partner = partnerName; else ui.partner = null;
    ui.special = special || null;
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
    const special = ui.special || null;
    stopGame(); ui.partner = null; watchRt = null; ui.watchId = null; ui.watchLoading = false; ui.special = null;
    if (special === 'festival' || special === 'exam') { ui.view = special; ui.tab = 'home'; ui.result = null; ui.courseId = null; render(); return; }
    ui.view = 'list'; ui.tab = 'home'; ui.result = null; render();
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

  /* ================= 围观 2.5D 场景（固定斜俯视伪3D，纯 Canvas 2D） ================= */
  const WS = { W: 360, H: 420, cx: 180, cy: 252, sx: 100, sy: 48 };
  const iso = (gx, gy, gz) => ({ x: WS.cx + (gx - gy) * WS.sx, y: WS.cy + (gx + gy) * WS.sy - (gz || 0) });
  const RESCUE_POS = [[-0.28, -0.08], [-0.22, 0.52], [0.12, -0.44], [0.4, 0.14], [0.02, 0.28]];

  function makeWatchScene({ cv, ctx, s, rt, onEnd }) {
    const c = COURSES[s.course] || COURSES.obstacle;
    const info = contactOf(s.npc);
    const G = { parts: [], ended: false };
    let endedFired = false;
    const groundTint = { obstacle: '#4a2f24', rescue: '#253646', duel: '#3a2233', throw: '#20382c' }[s.course] || '#253646';

    function update(dt, ts) {
      if (rt.playing) {
        rt.t += dt / Math.max(1, rt.dur);
        if (rt.t >= 1) {
          rt.t = 1; rt.playing = false;
          if (!endedFired) { endedFired = true; try { onEnd && onEnd(); } catch (e) { console.warn('[sport] watch end', e); } }
        }
        while (rt.beatIdx < rt.beats.length && rt.t >= rt.beats[rt.beatIdx].at) { addWatchFeed(rt.beats[rt.beatIdx].text, 'live'); rt.beatIdx++; }
        const marks = [0.28, 0.58, 0.86];
        for (let i = 0; i < marks.length; i++) {
          if (rt.lastBurst < i && rt.t >= marks[i]) {
            rt.lastBurst = i;
            const a = actorGround();
            const p = iso(a.gx, a.gy, (a.z || 0) + 26);
            burst(G.parts, p.x, p.y - 8, 7, [c.color, '#fde68a', '#fff'], 68);
          }
        }
        if (s.course === 'duel') {
          const times = [0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92];
          for (let i = 0; i < times.length; i++) {
            if (rt.duelBurst == null) rt.duelBurst = -1;
            if (rt.duelBurst < i && rt.t >= times[i]) {
              rt.duelBurst = i;
              const mid = iso(i % 2 ? 0.02 : -0.12, 0.02 + (i % 3) * 0.06, 22 + (i % 2) * 8);
              burst(G.parts, mid.x, mid.y, 12, ['#fb923c', '#fde047', '#fff', '#f43f5e'], 120);
            }
          }
        }
      }
      if (rt.bubble) { rt.bubble.life -= dt; if (rt.bubble.life <= 0) rt.bubble = null; }
      updateParticles(G.parts, dt);
    }

    function poly(pts, fill, stroke, lw) {
      ctx.beginPath();
      pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    }
    function line(a, b, color, lw, dash) {
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw || 1; if (dash) ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
    }
    function isoBox(gx, gy, w, d, h, topCol, leftCol, rightCol, stroke) {
      const a = iso(gx, gy), b = iso(gx + w, gy), cpt = iso(gx + w, gy + d), dp = iso(gx, gy + d);
      const up = (p) => ({ x: p.x, y: p.y - h });
      poly([dp, cpt, up(cpt), up(dp)], leftCol || '#334155', stroke || 'rgba(15,23,42,.55)', 1);
      poly([cpt, b, up(b), up(cpt)], rightCol || '#1f2937', stroke || 'rgba(15,23,42,.55)', 1);
      poly([up(a), up(b), up(cpt), up(dp)], topCol || '#475569', 'rgba(255,255,255,.14)', 1);
    }
    function ellipse(x, y, rx, ry, fill, stroke, lw) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
    }
    function pill(text, x, y, bg, fg, size) {
      ctx.save(); ctx.font = `800 ${size || 10}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
      const tw = ctx.measureText(text).width; const w = tw + 14; const h = (size || 10) + 8;
      rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = bg || 'rgba(7,12,24,.72)'; ctx.fill();
      txt(ctx, text, x, y + .5, size || 10, fg || '#f8fafc', 'center', 800); ctx.restore();
    }

    function drawHall() {
      const bg = ctx.createLinearGradient(0, 0, 0, WS.H);
      bg.addColorStop(0, '#08162b'); bg.addColorStop(.55, '#0b1d35'); bg.addColorStop(1, '#06101f');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, WS.W, WS.H);
      // 场馆远墙
      const wall = ctx.createLinearGradient(0, 58, 0, 162);
      wall.addColorStop(0, '#122846'); wall.addColorStop(1, '#0b1c31');
      ctx.fillStyle = wall; ctx.fillRect(0, 58, WS.W, 104);
      for (let x = 0; x < WS.W; x += 40) line({ x: x + 0.5, y: 58 }, { x: x + 0.5, y: 162 }, 'rgba(148,163,184,.08)', 1);
      line({ x: 0, y: 117 }, { x: WS.W, y: 117 }, 'rgba(148,163,184,.08)', 1);
      // 泛光灯
      [44, 316].forEach((fx) => {
        const g = ctx.createRadialGradient(fx, 66, 2, fx, 66, 76);
        g.addColorStop(0, 'rgba(253,224,71,.55)'); g.addColorStop(.35, 'rgba(245,158,11,.15)'); g.addColorStop(1, 'rgba(245,158,11,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, 66, 76, 0, Math.PI * 2); ctx.fill();
        rr(ctx, fx - 15, 58, 30, 10, 4); ctx.fillStyle = '#fde68a'; ctx.fill();
        rr(ctx, fx - 17, 56, 34, 4, 2); ctx.fillStyle = '#475569'; ctx.fill();
      });
      // 墙中央标志
      ctx.save(); ctx.globalAlpha = .92;
      circle(ctx, 180, 96, 22, 'rgba(220,38,38,.85)', 'rgba(253,224,71,.65)', 2);
      txt(ctx, 'H', 180, 97, 22, '#fff7ed', 'center', 900);
      txt(ctx, 'U.A.  TRAINING GROUND', 180, 132, 9.5, 'rgba(226,232,240,.55)', 'center', 800);
      ctx.restore();
    }
    function drawGround() {
      const p1 = iso(-1, -1), p2 = iso(1, -1), p3 = iso(1, 1), p4 = iso(-1, 1);
      // 场外地面阴影
      poly([p1, p2, p3, p4], 'rgba(0,0,0,.35)');
      const g = ctx.createLinearGradient(0, 150, 0, 356);
      g.addColorStop(0, groundTint); g.addColorStop(1, '#0e1a2b');
      poly([p1, p2, p3, p4], g, 'rgba(253,224,71,.32)', 2);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y); ctx.closePath(); ctx.clip();
      // 斜格地砖
      for (let k = -1; k <= 1; k += 0.5) {
        line(iso(-1, k), iso(1, k), 'rgba(255,255,255,.065)', 1);
        line(iso(k, -1), iso(k, 1), 'rgba(255,255,255,.065)', 1);
      }
      // 中心区柔光
      const gl = ctx.createRadialGradient(180, 248, 8, 180, 248, 150);
      gl.addColorStop(0, 'rgba(255,255,255,.10)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 140, WS.W, 230);
      ctx.restore();
    }
    function drawCourseMarks() {
      if (s.course === 'obstacle') {
        [-0.48, 0, 0.48].forEach((gy) => line(iso(-0.88, gy), iso(0.88, gy), 'rgba(253,224,71,.26)', 1.4, [5, 5]));
        line(iso(-0.84, -0.58), iso(-0.84, 0.58), 'rgba(248,250,252,.5)', 2);
        line(iso(0.84, -0.58), iso(0.84, 0.58), 'rgba(248,250,252,.5)', 2);
      } else if (s.course === 'rescue') {
        const flags = s.facts.savedFlags || [];
        RESCUE_POS.forEach((pos, i) => {
          const p = iso(pos[0], pos[1]);
          const saved = !!flags[i];
          const activeSlot = rt.t >= i * 0.18 && rt.t <= i * 0.18 + 0.2;
          const col = saved ? '#2dd4bf' : activeSlot ? '#fde047' : '#fb923c';
          ellipse(p.x, p.y, 16, 8, saved ? 'rgba(45,212,191,.15)' : 'rgba(251,146,60,.10)', col, 1.6);
          if (saved) { line({ x: p.x - 4, y: p.y }, { x: p.x - 1, y: p.y + 3 }, '#2dd4bf', 2.4); line({ x: p.x - 1, y: p.y + 3 }, { x: p.x + 5, y: p.y - 4 }, '#2dd4bf', 2.4); }
          else if (rt.t > 0.96) { line({ x: p.x - 4, y: p.y - 4 }, { x: p.x + 4, y: p.y + 4 }, 'rgba(248,113,113,.9)', 2); line({ x: p.x + 4, y: p.y - 4 }, { x: p.x - 4, y: p.y + 4 }, 'rgba(248,113,113,.9)', 2); }
          else { circle(ctx, p.x, p.y - 2, 3, col); }
        });
      } else if (s.course === 'duel') {
        const q1 = iso(-0.55, -0.55), q2 = iso(0.55, -0.55), q3 = iso(0.55, 0.55), q4 = iso(-0.55, 0.55);
        poly([q1, q2, q3, q4], 'rgba(244,63,94,.08)', 'rgba(251,113,133,.6)', 2);
        line(iso(-0.55, 0), iso(0.55, 0), 'rgba(251,113,133,.22)', 1.5, [4, 4]);
        const ctr = iso(0, 0); ellipse(ctr.x, ctr.y, 26, 12, null, 'rgba(253,224,71,.35)', 1.5);
      } else {
        line(iso(-0.6, 0.45), iso(0.75, -0.55), 'rgba(253,224,71,.25)', 1.5, [4, 5]);
        [0.35, 0.62, 0.9].forEach((f, i) => {
          const x = -0.6 + 1.25 * f, y = 0.45 - 0.9 * f;
          const a = iso(x, y - 0.16), b = iso(x, y + 0.16);
          line(a, b, 'rgba(253,224,71,.45)', 1.6);
          const lbl = iso(x, y - 0.23); txt(ctx, i === 0 ? '40m' : i === 1 ? '70m' : '95m', lbl.x, lbl.y, 8.5, 'rgba(253,224,71,.7)', 'center', 800);
        });
        const tc = iso(-0.56, 0.42); ellipse(tc.x, tc.y, 24, 11, 'rgba(253,224,71,.10)', 'rgba(253,224,71,.65)', 2);
      }
    }
    function drawObstacleProps() {
      const missIdx = s.facts.missIdx || [];
      for (let k = 0; k < 8; k++) {
        const hx = -0.72 + k * 0.2057;
        const missed = missIdx.indexOf(k) >= 0;
        const h = missed ? 4 : 12;
        const a = iso(hx, -0.6, h), b = iso(hx, 0.6, h);
        const a0 = iso(hx, -0.6, 0), b0 = iso(hx, 0.6, 0);
        line(a0, a, missed ? 'rgba(148,163,184,.35)' : 'rgba(226,232,240,.8)', 1.6);
        line(b0, b, missed ? 'rgba(148,163,184,.35)' : 'rgba(226,232,240,.8)', 1.6);
        line(a, b, missed ? 'rgba(148,163,184,.4)' : '#f8fafc', 3.4);
        if (!missed) { line(a, b, '#dc2626', 3.4, [8, 14]); } else { line(a, b, 'rgba(248,113,113,.55)', 2, [3, 6]); }
      }
    }
    function drawRescueProps() {
      isoBox(-0.72, -0.7, 0.34, 0.3, 22, '#526276', '#2c3b4d', '#1f2d3d');
      isoBox(-0.42, -0.78, 0.22, 0.24, 13, '#475a6e', '#283849', '#1c2a3a');
      isoBox(0.46, -0.65, 0.34, 0.28, 16, '#526276', '#2c3b4d', '#1f2d3d');
      isoBox(0.48, 0.42, 0.26, 0.24, 11, '#475a6e', '#283849', '#1c2a3a');
      isoBox(-0.62, 0.42, 0.2, 0.26, 9, '#4b5c70', '#2a394b', '#1d2b3c');
      // 露出的钢筋
      const p = iso(-0.56, -0.55, 22); line(p, { x: p.x + 8, y: p.y - 12 }, 'rgba(203,213,225,.45)', 1.5);
      const p2 = iso(0.58, -0.5, 16); line(p2, { x: p2.x - 7, y: p2.y - 10 }, 'rgba(203,213,225,.4)', 1.5);
    }
    function drawThrowProps() {
      const throws = s.facts.throws || [50, 60, 65];
      const sx = -0.56, sy = 0.42, dx = 1.25, dy = -0.9;
      throws.forEach((d, i) => {
        const tStart = [0.06, 0.36, 0.66][i];
        if (rt.t >= tStart + 0.26) {
          const f = clamp(d / 100 * 0.85 + 0.1, 0.12, 0.95);
          const lp = iso(sx + dx * f, sy + dy * f);
          const best = d === Math.max.apply(null, throws);
          ellipse(lp.x, lp.y, 7, 3.4, best ? 'rgba(253,224,71,.75)' : 'rgba(253,224,71,.28)', best ? '#fde047' : 'rgba(253,224,71,.5)', 1.2);
          txt(ctx, `${d}m`, lp.x, lp.y - 8, 8.5, best ? '#fde047' : 'rgba(253,224,71,.7)', 'center', 800);
        }
      });
    }
    function drawOpponent() {
      const p = iso(0.3, -0.06);
      ctx.save();
      ellipse(p.x, p.y + 14, 12, 4, 'rgba(0,0,0,.35)');
      const bob = Math.sin(rt.t * 9) * 2;
      circle(ctx, p.x, p.y - 10 + bob, 14, '#fb923c', '#7c2d12', 2);
      // 刺头
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.95 + i * (Math.PI * 0.9 / 8);
        const bx = p.x + Math.cos(a) * 12, by = p.y - 10 + bob + Math.sin(a) * 12;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a) * 8 - 2, by + Math.sin(a) * 8); ctx.lineTo(bx + 3, by + 2); ctx.closePath(); ctx.fill();
      }
      circle(ctx, p.x - 5, p.y - 11 + bob, 3.4, '#111827'); circle(ctx, p.x + 5, p.y - 11 + bob, 3.4, '#111827');
      circle(ctx, p.x - 5, p.y - 11 + bob, 1.3, '#fde047'); circle(ctx, p.x + 5, p.y - 11 + bob, 1.3, '#fde047');
      pill('爆豪(模拟)', p.x, p.y + 24, 'rgba(7,12,24,.72)', '#fde68a', 9);
      ctx.restore();
    }
    function drawActorTag(x, y, name, color) {
      ctx.save(); ctx.font = '800 9.5px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(name).width; const w = tw + 28; const h = 17;
      rr(ctx, x - w / 2, y - h / 2, w, h, 9); ctx.fillStyle = 'rgba(7,12,24,.76)'; ctx.fill();
      ctx.strokeStyle = 'rgba(253,224,71,.35)'; ctx.lineWidth = 1; ctx.stroke();
      circle(ctx, x - w / 2 + 9, y, 5.5, color || '#60a5fa');
      txt(ctx, String(name).slice(0, 1), x - w / 2 + 9, y + .5, 7.5, '#0b1220', 'center', 900);
      txt(ctx, name, x + 6, y + .5, 9.5, '#f8fafc', 'center', 800);
      ctx.restore();
    }
    function drawActor(p, name, color, opts) {
      const o = opts || {};
      const x = p.x, y = p.y, z = p.z || 0, by = y - z;
      ctx.save();
      ellipse(x, y + 2, 11 - Math.min(4, z * 0.12), 4, 'rgba(0,0,0,.34)');
      // legs
      rr(ctx, x - 6, by - 12, 5, 12, 2); ctx.fillStyle = '#1e293b'; ctx.fill();
      rr(ctx, x + 1, by - 12, 5, 12, 2); ctx.fillStyle = '#1e293b'; ctx.fill();
      // torso (英雄科训练服)
      rr(ctx, x - 8, by - 30, 16, 20, 7); ctx.fillStyle = color || '#60a5fa'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; ctx.stroke();
      rr(ctx, x - 7, by - 23, 14, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
      // arms (poke)
      const armSwing = (o.swing || 0) * 5;
      line({ x: x - 8, y: by - 26 }, { x: x - 13, y: by - 18 + armSwing }, color || '#60a5fa', 4);
      line({ x: x + 8, y: by - 26 }, { x: x + 13, y: by - 18 - armSwing }, color || '#60a5fa', 4);
      // head
      circle(ctx, x, by - 37, 8.5, '#ffd7bd', '#8a5a44', 1.2);
      ctx.save(); ctx.fillStyle = '#3b2f2f'; ctx.beginPath(); ctx.arc(x, by - 38, 8.5, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.restore();
      circle(ctx, x - 3, by - 36, 1.15, '#1f2937'); circle(ctx, x + 3, by - 36, 1.15, '#1f2937');
      ctx.restore();
      drawActorTag(x, by - 58, name, color);
    }
    function actorGround() {
      const t = clamp(rt.t, 0, 1);
      if (s.course === 'obstacle') {
        const gx = -0.82 + 1.64 * t, gy = 0, z = 0;
        const missIdx = s.facts.missIdx || [];
        for (let k = 0; k < 8; k++) {
          const hx = -0.72 + k * 0.2057;
          const near = Math.abs(gx - hx);
          if (near < 0.072 && missIdx.indexOf(k) < 0) z = Math.max(z, Math.sin((1 - near / 0.072) * Math.PI / 2) * 17);
        }
        const jitter = (missIdx.some(k => Math.abs(gx - (-0.72 + k * 0.2057)) < 0.05)) ? Math.sin(t * 90) * 1.5 : 0;
        return { gx, gy, z, jitter };
      }
      if (s.course === 'rescue') {
        let cur = { gx: -0.62, gy: 0.1 }, prev = { gx: -0.62, gy: 0.1 };
        for (let i = 0; i < 5; i++) {
          const start = i * 0.18, end = start + 0.17;
          const target = { gx: RESCUE_POS[i][0] - 0.06, gy: RESCUE_POS[i][1] + 0.05 };
          if (t >= end) { prev = target; cur = target; continue; }
          if (t > start) {
            const u = (t - start) / (end - start);
            const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            cur = { gx: prev.gx + (target.gx - prev.gx) * e, gy: prev.gy + (target.gy - prev.gy) * e };
          }
          break;
        }
        return { gx: cur.gx, gy: cur.gy, z: 0, rescueT: t };
      }
      if (s.course === 'duel') {
        const k = Math.sin(t * 15);
        return { gx: -0.36 + 0.07 * k, gy: 0.04, z: Math.abs(Math.sin(t * 15)) * 4 };
      }
      const wind = t >= 0.06 && t <= 0.32 ? Math.sin((t - 0.06) / 0.26 * Math.PI) : (t >= 0.36 && t <= 0.62 ? Math.sin((t - 0.36) / 0.26 * Math.PI) : (t >= 0.66 && t <= 0.92 ? Math.sin((t - 0.66) / 0.26 * Math.PI) : 0));
      return { gx: -0.56, gy: 0.42, z: 0, swing: wind };
    }
    function drawRescueRope(actor) {
      const i = Math.floor(clamp(rt.t, 0, .999) / 0.18);
      if (i < 0 || i > 4) return;
      const local = (rt.t - i * 0.18) / 0.18;
      if (local < 0.35 || local > 0.95) return;
      const flags = s.facts.savedFlags || [];
      const src = iso(actor.gx, actor.gy, 30);
      const tgt = iso(RESCUE_POS[i][0], RESCUE_POS[i][1], 3);
      const saved = !!flags[i];
      const end = saved ? tgt : { x: tgt.x + (i % 2 ? 16 : -14), y: tgt.y + 8 };
      ctx.save();
      ctx.strokeStyle = saved ? '#fde68a' : 'rgba(248,113,113,.75)';
      ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.quadraticCurveTo((src.x + end.x) / 2, Math.min(src.y, end.y) - 22, end.x, end.y); ctx.stroke();
      ctx.restore();
    }
    function drawThrowBalls(actor) {
      const throws = s.facts.throws || [];
      const sx = -0.56, sy = 0.42, dx = 1.25, dy = -0.9;
      const starts = [0.06, 0.36, 0.66];
      throws.forEach((d, i) => {
        const u = (rt.t - starts[i]) / 0.26;
        if (u < 0 || u > 1) return;
        const f = clamp(d / 100 * 0.85 + 0.1, 0.12, 0.95);
        const a = iso(actor.gx, actor.gy, 36);
        const b = iso(sx + dx * f, sy + dy * f, 3);
        const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 46;
        const p = qpt(a, { x: mx, y: my }, b, u);
        circle(ctx, p.x, p.y, 4.2, '#fde047', '#a16207', 1.3);
        if (u > .9) ellipse(b.x, b.y, 8, 3, 'rgba(253,224,71,.4)');
      });
    }
    function drawBubble() {
      if (!rt.bubble || !rt.bubble.text) return;
      const a = actorGround(); const p = iso(a.gx, a.gy, (a.z || 0) + 68);
      const text = String(rt.bubble.text).slice(0, 38);
      ctx.save(); ctx.font = '700 11.5px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const maxW = 186; const lines = []; let cur = '';
      for (const ch of text) { if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
      if (cur) lines.push(cur);
      const w = Math.max.apply(null, lines.map(l => ctx.measureText(l).width)) + 18;
      const h = lines.length * 16 + 12;
      let bx = clamp(p.x, w / 2 + 10, WS.W - w / 2 - 10), by = Math.max(56, p.y - h - 10);
      rr(ctx, bx - w / 2, by - h / 2, w, h, 10); ctx.fillStyle = 'rgba(255,251,235,.96)'; ctx.fill();
      ctx.strokeStyle = 'rgba(120,53,15,.35)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx - 5, by + h / 2 - 1); ctx.lineTo(bx, by + h / 2 + 7); ctx.lineTo(bx + 5, by + h / 2 - 1); ctx.closePath(); ctx.fillStyle = 'rgba(255,251,235,.96)'; ctx.fill();
      lines.forEach((l, i) => txt(ctx, l, bx, by - h / 2 + 14 + i * 16, 11.5, '#3b2412', 'center', 700));
      ctx.restore();
    }
    function drawForeground() {
      // 场边近景
      const bg = ctx.createLinearGradient(0, 344, 0, WS.H);
      bg.addColorStop(0, 'rgba(6,13,26,0)'); bg.addColorStop(.28, 'rgba(6,13,26,.86)'); bg.addColorStop(1, '#050c18');
      ctx.fillStyle = bg; ctx.fillRect(0, 344, WS.W, WS.H - 344);
      // 围栏
      const posts = [iso(-1, 1), iso(-0.35, 1), iso(0.35, 1), iso(1, 1)];
      const rail = posts.map(p => ({ x: p.x, y: Math.min(p.y, 342) + 16 }));
      line({ x: Math.max(0, posts[0].x), y: 344 }, { x: posts[3].x, y: 344 }, 'rgba(148,163,184,.22)', 1);
      posts.forEach((p, i) => {
        if (p.x < -8 || p.x > WS.W + 8) return;
        const baseY = Math.min(p.y, 342) + 4;
        line({ x: p.x, y: baseY }, { x: p.x, y: baseY - 22 }, 'rgba(203,213,225,.55)', 2);
        line({ x: p.x - 4, y: baseY - 23 }, { x: p.x + 4, y: baseY - 23 }, 'rgba(253,224,71,.55)', 2);
      });
      line({ x: 0, y: 336 }, { x: WS.W, y: 336 }, 'rgba(203,213,225,.28)', 1.5);
      line({ x: 0, y: 344 }, { x: WS.W, y: 344 }, 'rgba(203,213,225,.16)', 1.2);
      // 递过去的水
      if (rt.waterPlaced) {
        const wx = 252, wy = 365;
        rr(ctx, wx - 4, wy - 14, 8, 15, 2.5); ctx.fillStyle = 'rgba(125,211,252,.9)'; ctx.fill();
        rr(ctx, wx - 2, wy - 19, 4, 5, 1.5); ctx.fillStyle = '#f8fafc'; ctx.fill();
        txt(ctx, '水', wx, wy - 6, 7, '#082f49', 'center', 900);
      }
      // 玩家标记
      const px = 305, py = 390;
      if (rt.peekHidden) {
        ctx.save(); ctx.globalAlpha = .38;
        circle(ctx, 334, 365, 10, 'rgba(148,163,184,.7)', 'rgba(255,255,255,.6)', 1.3);
        txt(ctx, '…', 334, 364, 11, '#fff', 'center', 900);
        ctx.restore();
        pill('你躲在柱子后', 105, 396, 'rgba(7,12,24,.6)', '#cbd5e1', 8.5);
      } else {
        ellipse(px, py + 13, 13, 4.5, 'rgba(0,0,0,.4)');
        circle(ctx, px, py, 12, '#f8fafc', rt.caught ? '#fde047' : 'rgba(148,163,184,.65)', 2);
        txt(ctx, '你', px, py + .5, 11, '#0f172a', 'center', 900);
        pill('场边 · 围观席', px - 6, py + 27, 'rgba(7,12,24,.72)', '#cbd5e1', 8.5);
        if (rt.caught) pill('!', px + 20, py - 12, '#fde047', '#7c2d12', 11);
      }
    }
    function drawHud() {
      // 左上角课程标签 / 进度
      const label = `${s.npc} · ${c.name}`;
      ctx.save();
      rr(ctx, 12, 12, Math.min(224, 42 + label.length * 10.5), 28, 12); ctx.fillStyle = 'rgba(7,12,24,.7)'; ctx.fill();
      ctx.strokeStyle = 'rgba(245,158,11,.35)'; ctx.lineWidth = 1; ctx.stroke();
      circle(ctx, 27, 26, 9, info.color || '#60a5fa');
      txt(ctx, String(s.npc).slice(0, 1), 27, 26.5, 10, '#0b1220', 'center', 900);
      txt(ctx, label, 41, 26.5, 11.5, '#f8fafc', 'left', 800);
      ctx.restore();
      // 右侧直播点
      const dotA = 0.55 + Math.sin(rt.t * 30) * 0.35;
      ctx.save(); ctx.globalAlpha = dotA; circle(ctx, WS.W - 62, 26, 4, '#f87171'); ctx.restore();
      txt(ctx, 'LIVE', WS.W - 31, 26.5, 9.5, '#fca5a5', 'center', 800);
      // 顶部进度条
      rr(ctx, 14, 46, WS.W - 28, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
      rr(ctx, 14, 46, Math.max(0, (WS.W - 28) * clamp(rt.t, 0, 1)), 4, 2); ctx.fillStyle = 'rgba(253,224,71,.9)'; ctx.fill();
      // 比分/距离等小信息
      if (s.course === 'duel') pill(`${s.facts.np} : ${s.facts.op}`, 180, 72, 'rgba(7,12,24,.74)', '#fde68a', 13);
      if (s.course === 'throw' && s.facts.best) pill(`最远 ${s.facts.best}m`, 180, 72, 'rgba(7,12,24,.64)', '#fde68a', 9.5);
      if (s.course === 'rescue') pill(`救出 ${s.facts.saved}/${s.facts.total}`, 180, 72, 'rgba(7,12,24,.64)', '#99f6e4', 9.5);
      if (s.course === 'obstacle') pill(`过栏 ${s.facts.cleared}/${s.facts.total}`, 180, 72, 'rgba(7,12,24,.64)', '#fed7aa', 9.5);
      if (rt.replay) pill('回放', WS.W - 34, 74, 'rgba(7,12,24,.7)', '#cbd5e1', 9);
    }

    function draw() {
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, WS.W, WS.H);
      drawHall();
      drawGround();
      drawCourseMarks();
      if (s.course === 'obstacle') drawObstacleProps();
      else if (s.course === 'rescue') drawRescueProps();
      else if (s.course === 'throw') drawThrowProps();
      else if (s.course === 'duel') drawOpponent();

      const ag = actorGround();
      const ap = iso(ag.gx, ag.gy, 0);
      if (s.course === 'rescue') drawRescueRope({ gx: ag.gx, gy: ag.gy });
      drawActor({ x: ap.x + (ag.jitter || 0), y: ap.y + 10, z: ag.z || 0 }, s.npc, info.color || '#60a5fa', { swing: ag.swing || 0 });
      if (s.course === 'throw') drawThrowBalls(ag);
      drawParticles(ctx, G.parts);
      drawBubble();
      drawForeground();
      drawHud();
    }

    function pulse(act, out) {
      const px = 305, py = 384;
      if (act === 'cheer' || act === 'tease') burst(G.parts, px - 10, py - 28, 8, ['#fde047', '#fb923c', '#fff'], 60);
      else if (act === 'water') burst(G.parts, 252, 352, 6, ['#7dd3fc', '#e0f2fe', '#fff'], 48);
      else if (act === 'peek' && out && out.caught) burst(G.parts, 334, 352, 8, ['#fde047', '#fb923c'], 50);
    }

    return { update, draw, pulse, destroy() {}, ended: false };
  }

  /* ================= 事件委托与导出 ================= */
  function bind() {
    const el = app(); if (!el || el.__spBound) return;
    el.__spBound = true;
    el.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-sp-tab]');
      if (tabBtn) {
        if (ui.view !== 'list') return;
        const t = tabBtn.dataset.spTab;
        ui.tab = (t === 'archive' || t === 'field') ? t : 'home';
        render(); return;
      }
      const btn = e.target.closest('[data-sp-action]');
      if (!btn) return;
      const act = btn.dataset.spAction;
      if (act === 'close') {
        stopGame(); watchRt = null; ui.special = null; try { if (host.closeAllApps) host.closeAllApps(); } catch (err) {}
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
      if (act === 'watch') { startWatch(btn.dataset.id); return; }
      if (act === 'leave-watch') { leaveWatch(); return; }
      if (act === 'watch-act') { watchAct(btn.dataset.act); return; }
      if (act === 'field-refresh') { const sp = ensureSport(st()); if (sp) ensureWorld(sp); render(); return; }
      if (act === 'invite-course') { if (ui.inviteBusy) return; ui.inviteCourse = btn.dataset.course || 'obstacle'; ui.inviteReply = null; render(); return; }
      if (act === 'invite-time') { if (ui.inviteBusy) return; ui.inviteTime = btn.dataset.time || 'now'; ui.inviteReply = null; render(); return; }
      if (act === 'invite') { sendInvite(btn.dataset.name, ui.inviteCourse, ui.inviteTime || 'now'); return; }
      if (act === 'dismiss-invite') { ui.inviteReply = null; render(); return; }
      if (act === 'confirm-appt') { confirmAppt(btn.dataset.name, btn.dataset.course, btn.dataset.time); return; }
      if (act === 'goto-field') { ui.tab = 'field'; render(); return; }
      if (act === 'start-appt') { startAppt(btn.dataset.id); return; }
      if (act === 'cancel-appt') { cancelAppointment(btn.dataset.id); return; }
      if (act === 'accept-incoming') { acceptIncoming(btn.dataset.id); return; }
      if (act === 'decline-incoming') { declineIncoming(btn.dataset.id); return; }
      if (act === 'open-festival') { ui.view = 'festival'; ui.special = null; ui.result = null; render(); return; }
      if (act === 'festival-start') { startFestival(); return; }
      if (act === 'festival-play') { festivalPlay(); return; }
      if (act === 'festival-back') { ui.view = 'list'; ui.tab = 'home'; render(); return; }
      if (act === 'open-exam') { ui.view = 'exam'; ui.special = null; ui.result = null; render(); return; }
      if (act === 'exam-start') { startExam(); return; }
      if (act === 'exam-play') { examPlay(); return; }
      if (act === 'exam-back') { ui.view = 'list'; ui.tab = 'home'; render(); return; }
      if (act === 'start-partner') { const nm = btn.dataset.name, cid = btn.dataset.course || ui.inviteCourse; ui.inviteReply = null; if (COURSES[cid] && nm) startCourse(cid, nm); return; }
    });
    window.addEventListener('blur', () => { if (game && game.drag) game.drag.active = false; });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game && game.drag) game.drag.active = false;
    });
  }

  window.renderSportApp = function renderSportApp() {
    try { openSport(); } catch (err) { console.error('[sport] open failed', err); toast('雄英训练加载失败：' + (err && err.message ? err.message : err), 3000); }
  };
  /* 外部（app.js）定时钩子：训练预约到点提醒 + NPC 主动约练（每小时） */
  window.__sportTick = function () {
    try { appointmentsTick(false); } catch (e) {}
  };
  window.__sportHourly = function (hour) {
    try {
      const sp = ensureSport(st()); if (!sp) return;
      appointmentsTick(true);
      maybeNpcInvite(sp, hour);
    } catch (e) {}
  };
  if (window.__SPORT_DEBUG__) {
    window.__spDebug = {
      get ui() { return ui; },
      get watchRt() { return watchRt; },
      get game() { return game; },
      getState: st,
      skipWatch() { if (watchRt) watchRt.t = 0.96; },
      forceFinish(res) {
        if (ui.view !== 'game') return false;
        finishGame(res || { rating: 85, scoreText: '救出 5/5', title: '完美救援', line: '测试结算', won: true, kcal: 40 });
        return true;
      },
      forceIncoming(name, course) { const sp = ensureSport(st()); return sp ? maybeNpcInvite(sp, 12, { force: true, name, course }) : null; },
      forceApptDue(id) { const sp = ensureSport(st()); if (!sp) return false; const a = sp.appointments.find(x => x.id === id) || sp.appointments.filter(x => x.status === 'pending').sort((x, y) => x.at - y.at)[0]; if (!a) return false; a.at = simClock() - 1000; save(); appointmentsTick(true); return true; }
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();