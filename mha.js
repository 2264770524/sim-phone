/* ============================================================
   口袋柜柜 · MHA 动物伙伴收集对战
   依赖 window.__simPhone（app.js 末尾导出）
   ============================================================ */
(() => {
  'use strict';
  const host = window.__simPhone || {};
  // 口袋柜柜图片偶发 CDN 503 时自动重试一次
  document.addEventListener('error', (ev) => {
    const el = ev.target;
    if (!el || el.tagName !== 'IMG') return;
    const raw = el.getAttribute('src') || '';
    if (!/(^|\/)mha\//.test(raw) || el.dataset.mhaRetry) return;
    el.dataset.mhaRetry = '1';
    setTimeout(() => {
      try {
        const u = new URL(raw, location.href);
        u.searchParams.set('r', String(Date.now()));
        el.src = u.href;
      } catch (e) {}
    }, 350);
  }, true);
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const hm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const gword = (name, m, f) => { try { return host.loreGenderOverrideOf && host.loreGenderOverrideOf(name, null) === '女' ? f : m; } catch (e) { return m; } };
  const st = () => (host.getState ? host.getState() : null);
  const save = () => { try { if (host.saveState) host.saveState(); } catch (e) {} };
  const toast = (t, ms) => { try { if (host.toast) host.toast(t, ms || 2000); } catch (e) {} };
  const addMoney = (amount, title, icon) => {
    const s = st(); if (!s) return;
    s.money = Math.round(((Number(s.money) || 0) + amount) * 100) / 100;
    try { if (host.addBill) host.addBill(title, amount, icon || '🐾'); } catch (e) {}
    try { if (host.renderAlipay) host.renderAlipay(); } catch (e) {}
    try { if (host.updateStatsUI) host.updateStatsUI(); } catch (e) {}
  };
  const spendMoney = (amount, title, icon) => {
    const s = st(); if (!s) return false;
    if ((Number(s.money) || 0) < amount - 0.001) return false;
    addMoney(-amount, title, icon || '🐾');
    return true;
  };
  const withTimeout = (p, ms) => new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; reject(new Error('timeout')); } }, ms);
    Promise.resolve(p).then((v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } }, (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } });
  });

  /* ================= 内容注册表（由 mha-data.js 提供） ================= */
  const CONTENT = window.MHA || {};
  const TYPES = CONTENT.types || {};
  const BEATS = CONTENT.beats || {};
  const PERSONALITIES = CONTENT.personalities || {};
  const MOVES = CONTENT.moves || {};
  const SPECIES = CONTENT.species || {};
  const ZONES = CONTENT.zones || {};
  const ZONE_ORDER = CONTENT.zoneOrder || Object.keys(ZONES);
  const FOODS = CONTENT.foods || {};
  const BALLS = CONTENT.balls || {};
  const TRAINERS = CONTENT.trainers || [];
  const CUP_FOES = CONTENT.cupFoes || [];
  const SKINS = (CONTENT.skins && CONTENT.skins.length) ? CONTENT.skins : [{ id: 'default', name: '原色', icon: '✨', desc: '它原本的样子。', unlock: 'free', unlockText: '默认拥有' }];
  const DEX_REWARDS = CONTENT.dexRewards || [];
  const QUEST_TEMPLATES = CONTENT.questTemplates || [];
  const EASTER_NPCS = CONTENT.easterNpcs || [];
  const LANDMARKS = CONTENT.landmarks || [];
  const FESTIVAL = CONTENT.festival || { title: '雄英体育祭', stages: [] };
  const TRAINER_NPC_WHITELIST = ['绿谷出久', '爆豪胜己', '轰焦冻'];
  const MAP_VER = 3;
  const SPECIES_IDS = () => Object.keys(SPECIES);

  /* ================= 存档 ================= */
  const FOOD_KEYS = () => (Object.keys(FOODS).length ? Object.keys(FOODS) : ['berry', 'fish', 'honey']);
  function abilityKeyOf(x) {
    if (!x) return '';
    const sp = SPECIES[x.sp || x] || {};
    if (sp.abilityKey) return sp.abilityKey;
    return ({ dynamy: 'charge', deku_sheep: 'inherit', shoto_cat: 'form', kirishima_dog: 'harden' })[x.sp || x] || '';
  }
  function likesFood(sp, foodKey) {
    const x = SPECIES[sp]; const f = FOODS[foodKey];
    if (!x || !f || !Array.isArray(x.likes)) return false;
    return x.likes.includes(foodKey) || (f.spicy && x.likes.includes('spicy'));
  }
  function likedFoodNames(sp) {
    return FOOD_KEYS().filter((k) => likesFood(sp, k)).map((k) => FOODS[k].name);
  }
  const DEFAULT_ITEMS = () => ({ ball: 0, great: 0, food: Object.fromEntries(FOOD_KEYS().map((k) => [k, 0])) });
  const DEFAULT_MAP = () => ({ x: 7, y: 7, dir: 'down', seeded: false });
  const DEFAULT_SPAWNS = { home: [7, 7], street: [30, 8], park: [12, 16], lake: [23, 17] };
  function ensure(s) {
    if (!s) return null;
    if (!s.mha || typeof s.mha !== 'object') s.mha = {};
    const m = s.mha;
    if (!m.items || typeof m.items !== 'object') m.items = DEFAULT_ITEMS();
    if (!m.items.food || typeof m.items.food !== 'object') m.items.food = {};
    ['ball', 'great'].forEach((k) => { m.items[k] = Math.max(0, Number(m.items[k]) || 0); });
    FOOD_KEYS().forEach((k) => { m.items.food[k] = Math.max(0, Number(m.items.food[k]) || 0); });
    if (!Array.isArray(m.creatures)) m.creatures = [];
    if (!Array.isArray(m.team)) m.team = [];
    m.team = m.team.filter((id) => m.creatures.some((c) => c.id === id)).slice(0, 3);
    if (!m.dex || typeof m.dex !== 'object') m.dex = {};
    if (!m.trainers || typeof m.trainers !== 'object') m.trainers = {};
    if (!m.chats || typeof m.chats !== 'object') m.chats = {};
    if (!m.cup || typeof m.cup !== 'object') m.cup = { active: false, wins: 0, day: '' };
    if (typeof m.cup.active !== 'boolean') m.cup.active = false;
    if (typeof m.cup.wins !== 'number') m.cup.wins = 0;
    if (typeof m.cup.day !== 'string') m.cup.day = '';
    if (typeof m.nextSearchAt !== 'number') m.nextSearchAt = 0;
    if (typeof m.noticeDay !== 'string') m.noticeDay = '';
    if (typeof m.seededMoments === 'boolean') { /* keep */ } else m.seededMoments = false;
    if (m.artStyle !== 'mono' && m.artStyle !== 'color') m.artStyle = 'color';
    if (!m.map || typeof m.map !== 'object') m.map = DEFAULT_MAP();
    if (!Number.isInteger(m.map.x) || !Number.isInteger(m.map.y)) { m.map.x = DEFAULT_SPAWNS.home[0]; m.map.y = DEFAULT_SPAWNS.home[1]; }
    m.map.dir = ['down', 'up', 'left', 'right'].includes(m.map.dir) ? m.map.dir : 'down';
    if (m.mapVer !== MAP_VER) {
      /* 旧城市地图 → 雄英高中地图：把玩家放回 1-A 宿舍门口，旧野生位置作废重新生成 */
      m.mapVer = MAP_VER;
      m.map = { x: DEFAULT_SPAWNS.home[0], y: DEFAULT_SPAWNS.home[1], dir: 'down', seeded: true };
      m.wilds = []; m.wild = null; m.wildSeeded = false; m.nextSearchAt = 0;
      m.pickups = { day: '', list: [] };
    }
    if (!m.map.seeded) { seedMapStart(m); m.map.seeded = true; }
    if (!walkable(m.map.x, m.map.y)) { m.map.x = DEFAULT_SPAWNS.home[0]; m.map.y = DEFAULT_SPAWNS.home[1]; }
    if (!m.wilds || !Array.isArray(m.wilds)) m.wilds = [];
    m.wilds = m.wilds.filter((w) => w && typeof w === 'object' && SPECIES[w.sp] && Number.isInteger(w.x) && Number.isInteger(w.y));
    if (!m.wild || typeof m.wild !== 'object' || !SPECIES[m.wild.sp]) m.wild = null;
    if (m.wild) {
      const same = m.wilds.find((w) => w.id === m.wild.id);
      if (same) m.wild = same;
      else if (m.wilds.length) m.wild = null;
    }
    m.creatures.forEach((c) => {
      ensureCreatureMoves(c);
      if (!c.skin || !SKINS.some((x) => x.id === c.skin)) c.skin = 'default';
      if (typeof c.boss !== 'boolean') c.boss = !!c.boss;
    });
    if (!m.skins || typeof m.skins !== 'object') m.skins = { unlocked: {}, feedTotal: 0 };
    if (!m.skins.unlocked || typeof m.skins.unlocked !== 'object') m.skins.unlocked = {};
    if (typeof m.skins.feedTotal !== 'number') m.skins.feedTotal = 0;
    if (!Array.isArray(m.dexClaimed)) m.dexClaimed = [];
    if (typeof m.dexTitle !== 'string') m.dexTitle = '';
    if (!m.fest || typeof m.fest !== 'object') m.fest = { active: false, stage: 0, day: '', count: 0 };
    if (typeof m.fest.active !== 'boolean') m.fest.active = false;
    m.fest.stage = clamp(Number(m.fest.stage) || 0, 0, Math.max(0, FESTIVAL.stages.length - 1));
    if (typeof m.fest.day !== 'string') m.fest.day = '';
    if (typeof m.fest.count !== 'number') m.fest.count = 0;
    if (!m.quests || typeof m.quests !== 'object') m.quests = { day: '', list: [] };
    if (!Array.isArray(m.quests.list)) m.quests.list = [];
    if (!m.pickups || typeof m.pickups !== 'object') m.pickups = { day: '', list: [] };
    if (!Array.isArray(m.pickups.list)) m.pickups.list = [];
    if (typeof m.starterChosen !== 'boolean') m.starterChosen = m.creatures.length > 0;
    if (typeof m.starterGiven !== 'boolean') m.starterGiven = m.creatures.length > 0;
    if (m.items && m.items.food && ('undefined' in m.items.food)) { try { delete m.items.food.undefined; } catch (e) {} }
    ensureDaily(s, m);
    m.v = 2;
    return m;
  }
  /* ================= 每日刷新：研究所委托 + 校园拾取物 ================= */
  function ensureDaily(s, m) {
    if (!s || !m) return;
    const today = dayKey(s.clock);
    if (m.quests.day !== today) {
      m.quests.day = today;
      const pool = QUEST_TEMPLATES.slice();
      const list = [];
      while (pool.length && list.length < 3) {
        const idx = Math.floor(Math.random() * pool.length);
        const t = pool.splice(idx, 1)[0];
        list.push({ id: 'q' + (list.length + 1), kind: t.kind, need: t.need, text: t.text, money: t.money || 0, ball: t.ball || 0, great: t.great || 0, food: t.food || null, prog: 0, claimed: false });
      }
      m.quests.list = list;
    }
    if (m.pickups.day !== today) {
      m.pickups.day = today;
      m.pickups.list = [];
      const chars = 'PXQ';
      zoneOrder().forEach((z) => {
        const tiles = zoneTiles(z, chars).filter((t) => {
          if (z === 'street' && t.y < 7) return false;
          if (z === 'home' && t.y < 7) return false;
          if (EASTER_NPCS.some((e) => e.mapPos && e.mapPos.x === t.x && e.mapPos.y === t.y)) return false;
          if ((LANDMARKS || []).some((l) => l.x === t.x && l.y === t.y)) return false;
          if (TRAINERS.some((tr) => tr.mapPos && Math.abs(tr.mapPos.x - t.x) + Math.abs(tr.mapPos.y - t.y) <= 1)) return false;
          return !(m.map && Math.abs(m.map.x - t.x) + Math.abs(m.map.y - t.y) <= 1);
        });
        if (!tiles.length) return;
        const spot = tiles[Math.floor(Math.random() * tiles.length)];
        const roll = Math.random();
        let kind = 'ball', amount = 1, foodKey = '';
        if (roll < 0.34) kind = 'ball';
        else if (roll < 0.62) { kind = 'food'; amount = 1; const fk = FOOD_KEYS(); foodKey = fk[Math.floor(Math.random() * fk.length)]; }
        else if (roll < 0.74) kind = 'great';
        else { kind = 'money'; amount = rand(8, 20); }
        m.pickups.list.push(foodKey ? { id: 'pk_' + z, zone: z, x: spot.x, y: spot.y, kind, amount, foodKey } : { id: 'pk_' + z, zone: z, x: spot.x, y: spot.y, kind, amount });
      });
    }
  }
  function questOn(kind, n) {
    const s = st(); const m = s && ensure(s); if (!m) return;
    ensureDaily(s, m);
    (m.quests.list || []).forEach((q) => {
      if (q.claimed || q.kind !== kind) return;
      if (q.prog < q.need) q.prog = Math.min(q.need, q.prog + (n || 1));
    });
  }
  function questRewardText(q) {
    const parts = [];
    if (q.money) parts.push('¥' + q.money);
    if (q.ball) parts.push('精灵球×' + q.ball);
    if (q.great) parts.push('高级球×' + q.great);
    if (q.food) parts.push((FOODS[q.food.key] ? FOODS[q.food.key].name : '饲料') + '×' + q.food.n);
    return parts.join(' + ');
  }
  function claimQuest(m, id) {
    const q = (m.quests.list || []).find((x) => x.id === id); if (!q || q.claimed || q.prog < q.need) return;
    q.claimed = true;
    if (q.money) addMoney(q.money, '口袋柜柜 · 雄英研究所委托奖励', '📋');
    if (q.ball) m.items.ball = (m.items.ball || 0) + q.ball;
    if (q.great) m.items.great = (m.items.great || 0) + q.great;
    if (q.food && q.food.key) m.items.food[q.food.key] = (m.items.food[q.food.key] || 0) + q.food.n;
    save(); render();
    toast('委托完成，奖励已领取：' + questRewardText(q), 2400);
  }
  function claimDexReward(m, n) {
    const r = DEX_REWARDS.find((x) => x.n === Number(n)); if (!r) return;
    if ((m.dexClaimed || []).includes(r.n)) return;
    if (caughtCount(m) < r.n) { toast(`还差一点：已收服 ${caughtCount(m)}/${r.n} 种`); return; }
    m.dexClaimed.push(r.n);
    if (r.money) addMoney(r.money, '口袋柜柜 · 雄英研究所图鉴奖励', '🎖️');
    if (r.ball) m.items.ball = (m.items.ball || 0) + r.ball;
    if (r.great) m.items.great = (m.items.great || 0) + r.great;
    if (r.title) m.dexTitle = r.title;
    save(); render();
    toast(`图鉴里程碑达成${r.title ? '，获得称号「' + r.title + '」' : ''}！`, 2800);
  }
  function pickupLabel(p) {
    if (!p) return '';
    if (p.kind === 'ball') return { emoji: '🎁', text: '精灵球 ×' + p.amount };
    if (p.kind === 'great') return { emoji: '🎁', text: '高级球 ×' + p.amount };
    if (p.kind === 'money') return { emoji: '💰', text: '¥' + p.amount };
    return { emoji: '🍬', text: (FOODS[p.foodKey] ? FOODS[p.foodKey].emoji + FOODS[p.foodKey].name : '饲料') + ' ×' + p.amount };
  }
  function pickupTap(id) {
    const s = st(); const m = s && ensure(s); if (!m) return;
    const idx = (m.pickups.list || []).findIndex((p) => p.id === id); if (idx < 0) return;
    const p = m.pickups.list[idx];
    if (p.kind === 'ball') m.items.ball = (m.items.ball || 0) + p.amount;
    else if (p.kind === 'great') m.items.great = (m.items.great || 0) + p.amount;
    else if (p.kind === 'money') addMoney(p.amount, '口袋柜柜 · 校园里捡到的零钱', '🐾');
    else if (p.kind === 'food' && p.foodKey) m.items.food[p.foodKey] = (m.items.food[p.foodKey] || 0) + p.amount;
    const lb = pickupLabel(p);
    m.pickups.list.splice(idx, 1);
    const el = document.querySelector('#mha-map-entities .mha-entity-pickup[data-id="' + id + '"]');
    if (el) el.remove();
    save();
    toast('捡到了 ' + lb.text, 2000);
  }
  function creatureById(m, id) { return m.creatures.find((c) => c.id === id) || null; }
  function topLevel(m) {
    if (!m || !m.creatures.length) return 5;
    return Math.max(...m.creatures.map((c) => Number(c.lvl) || 5));
  }
  function newCreatureId() { return 'mha_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 9999).toString(36); }
  function defaultMoves(sp) {
    const x = SPECIES[sp];
    return ((x && x.moves) || []).filter((id) => MOVES[id]).slice(0, 4);
  }
  function learnedMovesFor(sp, lvl) {
    const out = defaultMoves(sp).slice();
    const x = SPECIES[sp];
    ((x && x.learn) || []).forEach((pair) => {
      if (Array.isArray(pair) && Number(pair[0]) <= Number(lvl || 1) && MOVES[pair[1]] && !out.includes(pair[1])) out.push(pair[1]);
    });
    return out;
  }
  function ensureCreatureMoves(c) {
    if (!c || !SPECIES[c.sp]) return;
    const all = learnedMovesFor(c.sp, c.lvl);
    if (!Array.isArray(c.learned)) c.learned = all;
    else {
      all.forEach((id) => { if (!c.learned.includes(id)) c.learned.push(id); });
      c.learned = c.learned.filter((id) => MOVES[id]);
      if (!c.learned.length) c.learned = all;
    }
    const base = defaultMoves(c.sp);
    if (!Array.isArray(c.moves) || !c.moves.length) c.moves = base.slice();
    c.moves = c.moves.filter((id) => MOVES[id]);
    c.moves.forEach((id) => { if (!c.learned.includes(id)) c.learned.push(id); });
    base.forEach((id) => { if (c.moves.length < 4 && !c.moves.includes(id)) c.moves.push(id); });
    c.moves = c.moves.slice(0, 4);
    if (!c.moves.length) c.moves = ['struggle'];
  }
  function makeCreature(sp, lvl, pers, name) {
    const c = {
      id: newCreatureId(), sp, name: name || SPECIES[sp].name, lvl: clamp(Number(lvl) || 5, 1, 50),
      exp: 0, pers: PERSONALITIES[pers] ? pers : 'calm', mood: PERSONALITIES[pers] ? PERSONALITIES[pers].mood : '安静地看着你',
      fedDay: '', lastFeedTs: 0, reactions: [], capturedAt: st().clock,
      moves: defaultMoves(sp).slice(), learned: learnedMovesFor(sp, lvl)
    };
    ensureCreatureMoves(c);
    return c;
  }
  function ensureStarterStock(s, m) {
    const food = {};
    FOOD_KEYS().forEach((k) => { food[k] = 0; });
    Object.assign(food, { berry: 3, fish: 2, honey: 1, cutlet_rice: 1, mapo_tofu: 1, soba: 1 });
    m.items = { ball: 6, great: 1, food };
  }

  /* ================= 尺寸与属性 ================= */
  function statsOf(sp, lvl, pers) {
    const base = SPECIES[sp].stats;
    const pr = PERSONALITIES[pers] || PERSONALITIES.calm;
    const scale = 1 + Math.max(0, lvl - 5) * 0.085;
    return {
      hp: Math.round(base.hp * scale * (pr.hpMul || 1)),
      atk: Math.round(base.atk * scale * (pr.atkMul || 1)),
      def: Math.round(base.def * scale * (pr.defMul || 1)),
      spd: Math.max(4, Math.round(base.spd * scale * (pr.spdMul || 1)))
    };
  }
  function typeMul(atkType, defType) {
    if (!atkType || !defType || atkType === 'status') return 1;
    if ((BEATS[atkType] || []).includes(defType)) return 1.35;
    if ((BEATS[defType] || []).includes(atkType)) return 0.75;
    return 1;
  }
  function typeBadge(t) {
    const ty = TYPES[t]; if (!ty) return '';
    return `<span class="mha-type-badge ${t}">${ty.emoji} ${ty.name}</span>`;
  }
  function imgOf(sp, cls, skin) {
    const x = SPECIES[sp];
    const sk = (skin && skin !== 'default') ? (' mha-skin-' + skin) : '';
    return `<img src="${x.battleImg || x.img}" class="mha-art${sk} ${cls || ''}" alt="${esc(x.name)}">`;
  }
  /* ================= 皮肤 ================= */
  function skinDef(id) { return SKINS.find((s) => s.id === id) || SKINS[0]; }
  function skinTag(c) {
    const sk = skinDef(c && c.skin);
    if (!sk || sk.id === 'default') return '';
    return `<span class="mha-mini-tag mha-skin-tag">${sk.icon} ${esc(sk.name)}</span>`;
  }
  function unlockSkin(m, id, why) {
    if (!m || !m.skins) return false;
    if (m.skins.unlocked[id]) return false;
    m.skins.unlocked[id] = true;
    const sk = skinDef(id);
    toast(`解锁新皮肤：${sk.icon} ${sk.name}（${why}）`, 2800);
    return true;
  }
  function refreshSkinUnlocks(m) {
    if (!m || !m.skins) return;
    if (m.skins.feedTotal >= 5) unlockSkin(m, 'ua', '累计投喂 5 次');
    if (m.skins.nightCatch) unlockSkin(m, 'night', '夜里收服过伙伴');
    if (m.skins.champion) unlockSkin(m, 'champion', '新秀杯夺冠');
  }
  function setSkin(m, cid, skinId) {
    const c = creatureById(m, cid); if (!c) return;
    const sk = skinDef(skinId);
    if (sk.id !== 'default' && !(m.skins.unlocked[sk.id])) { toast(`皮肤未解锁：${sk.unlockText}`); return; }
    c.skin = sk.id; save(); render();
    toast(`${c.name} 换上了「${sk.name}」`, 1800);
  }
  function pixelImgOf(sp, cls, frame) {
    const x = SPECIES[sp];
    const raw = x.pixelImg || ('mha/pixel/' + sp + '.svg');
    const qi = raw.indexOf('?');
    const q = qi >= 0 ? raw.slice(qi) : '';
    const base = (qi >= 0 ? raw.slice(0, qi) : raw).replace(/\.svg$/, '');
    const src = (frame === 1 ? base + '_2.svg' : base + '.svg') + q;
    return `<img src="${src}" class="mha-art mha-pixel-img ${cls || ''}" alt="${esc(x.name)}" draggable="false">`;
  }
  function expNeed(lvl) { return 28 + lvl * 14; }
  function grantExp(c, amount) {
    if (!c || amount <= 0) return 0;
    c.exp = (Number(c.exp) || 0) + amount;
    let ups = 0;
    while (c.lvl < 50 && c.exp >= expNeed(c.lvl)) { c.exp -= expNeed(c.lvl); c.lvl++; ups++; }
    if (ups > 0) {
      const all = learnedMovesFor(c.sp, c.lvl);
      c.learned = c.learned || [];
      all.forEach((id) => { if (!c.learned.includes(id)) c.learned.push(id); });
    }
    return ups;
  }

  /* ================= 环境 ================= */
  function placeInfo() {
    const s = st();
    const defs = host._placeDefs ? host._placeDefs() : {};
    const id = (s && s.placeId) || 'home';
    const def = defs[id] || { name: (s && s.currentPlace) || '附近', emoji: '📍' };
    return { id, name: def.name || '附近', emoji: def.emoji || '📍' };
  }
  function weatherInfo() {
    try { return host.weatherNow ? host.weatherNow() : {}; } catch (e) { return {}; }
  }
  function timeLabel(ts) {
    const h = new Date(ts).getHours();
    if (h < 6) return '深夜';
    if (h < 9) return '清晨';
    if (h < 12) return '上午';
    if (h < 14) return '正午';
    if (h < 17) return '下午';
    if (h < 19) return '傍晚';
    if (h < 22) return '夜晚';
    return '深夜';
  }
  function weatherText(w) {
    if (w && w.xmasSnow) return '圣诞小雪';
    if (w && w.snow) return '小雪';
    if (w && w.rain) return '小雨';
    return (w && w.cond) ? String(w.cond).replace(/^[^\u4e00-\u9fa5]+/, '') : '多云';
  }

  /* ================= 地图与野生生态 ================= */
  const MAP_W = 40, MAP_H = 24, TILE = 32, MAP_PX_W = MAP_W * TILE, MAP_PX_H = MAP_H * TILE;
  const WALKABLE = 'GgFPSCXQA';
  let MAP_GRID_CACHE = null;
  function buildMapGrid() {
    const W = MAP_W, H = MAP_H;
    const g = Array.from({ length: H }, () => Array(W).fill('G'));
    const set = (x, y, ch) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch; };
    const fill = (x0, y0, x1, y1, ch) => {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) set(x, y, ch);
    };
    /* 校园外围树墙 */
    for (let x = 0; x < W; x++) { set(x, 0, 'T'); set(x, H - 1, 'T'); }
    for (let y = 0; y < H; y++) { set(0, y, 'T'); set(W - 1, y, 'T'); }
    /* ---- 左上：海茨同盟 1-A / 1-B 宿舍 ---- */
    fill(3, 1, 11, 5, 'B'); fill(4, 6, 10, 8, 'X');           // 1-A 五层宿舍楼 + 门前庭院
    fill(14, 2, 18, 4, 'B'); fill(16, 5, 16, 8, 'P');         // 1-B 宿舍 + 门前小路
    fill(13, 5, 15, 7, 'g'); fill(17, 5, 18, 7, 'g');
    fill(2, 11, 8, 11, 'g'); fill(11, 11, 18, 11, 'g');
    fill(9, 11, 10, 14, 'P');                                 // 通往林间的路
    [[1, 1], [2, 1], [1, 2], [1, 3], [12, 1], [13, 1], [12, 2], [13, 2]].forEach(([x, y]) => set(x, y, 'T'));
    for (let y = 1; y <= 8; y++) set(19, y, 'T');             // 宿舍与主校舍之间的树篱
    set(1, 11, 'T');
    /* ---- 右上：雄英主校舍（四座玻璃塔拼成 H 形）---- */
    fill(22, 1, 35, 6, 'B');                                  // 主校舍 14×6
    fill(21, 7, 37, 8, 'X');                                  // 正门前广场
    [[20, 1], [21, 1], [20, 2], [37, 1], [38, 1], [38, 2]].forEach(([x, y]) => set(x, y, 'T'));
    fill(20, 3, 21, 6, 'g'); fill(36, 3, 38, 6, 'g');
    fill(20, 11, 25, 11, 'g'); fill(32, 11, 38, 11, 'g');
    /* ---- 主大道与路灯 ---- */
    fill(1, 9, 38, 10, 'P');
    [[3, 8], [13, 8], [24, 11], [37, 11]].forEach(([x, y]) => set(x, y, 'L'));
    /* ---- 左下：后山林间 + 运动场γ ---- */
    fill(19, 11, 20, 23, 'P');                                // 中央大道直通南校门
    fill(9, 20, 18, 20, 'P');                                 // 林间横路
    for (let x = 1; x <= 18; x++) if (x !== 9 && x !== 10) set(x, 12, 'T'); // 北侧林带，只留小路缺口
    for (let y = 13; y <= 22; y++) set(1, y, 'T');
    fill(2, 13, 8, 14, 'g');
    fill(3, 15, 8, 18, 'B');                                  // 运动场γ 6×4
    for (let y = 15; y <= 18; y++) set(2, y, 'T');
    fill(2, 19, 8, 21, 'g');
    fill(11, 13, 14, 14, 'g'); fill(11, 18, 14, 19, 'g'); fill(14, 21, 18, 22, 'g');
    set(11, 15, 'G'); set(12, 16, 'G');                       // 相泽 / 绿谷站位
    fill(15, 17, 17, 18, 'W');                                // 林间小池塘 3×2
    [[14, 16], [18, 16], [18, 17], [18, 18], [18, 19], [17, 15], [15, 15], [12, 21], [13, 21], [1, 22], [2, 22], [18, 22]].forEach(([x, y]) => set(x, y, 'T'));
    /* ---- 右下：雄英体育场 + 南校门 ---- */
    fill(25, 13, 37, 20, 'B');                                // 体育场 13×8
    fill(21, 13, 24, 20, 'X'); fill(23, 21, 24, 22, 'X');     // 西侧广场与入口通道
    fill(17, 21, 18, 22, 'B'); fill(21, 21, 22, 22, 'B');     // 南校门两侧门墙
    fill(17, 23, 18, 23, 'B'); fill(21, 23, 22, 23, 'B');
    fill(19, 21, 20, 23, 'P');                                // 校门中央门洞
    fill(21, 12, 24, 12, 'g'); fill(25, 12, 32, 12, 'G'); fill(33, 12, 38, 12, 'g');
    fill(38, 13, 38, 20, 'G'); fill(38, 15, 38, 19, 'g');
    fill(25, 21, 32, 22, 'g'); fill(34, 21, 37, 22, 'g');
    [[33, 21], [33, 22], [38, 21], [38, 22]].forEach(([x, y]) => set(x, y, 'G'));
    [[26, 12], [28, 12], [31, 12], [38, 20]].forEach(([x, y]) => set(x, y, 'T'));
    return g;
  }
  function mapGrid() { if (!MAP_GRID_CACHE) MAP_GRID_CACHE = buildMapGrid(); return MAP_GRID_CACHE; }
  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 'T';
    return mapGrid()[y][x];
  }
  function walkable(x, y) { return WALKABLE.includes(tileAt(x, y)); }
  function zoneAt(x, y) {
    if (y < 12) return x < 20 ? 'home' : 'street';
    return x < 20 ? 'park' : 'lake';
  }
  function zoneDef(id) { return ZONES[id] || { id, name: id || '附近', emoji: '📍' }; }
  function zoneOrder() { return ZONE_ORDER.length ? ZONE_ORDER : ['home', 'street', 'park', 'lake']; }
  function zoneOfPlayer(m) { return zoneAt((m.map || DEFAULT_MAP()).x, (m.map || DEFAULT_MAP()).y); }
  function seedMapStart(m) {
    const sp = DEFAULT_SPAWNS.home;
    m.map = { x: sp[0], y: sp[1], dir: 'down', seeded: true };
  }
  function zoneTiles(zone, chars) {
    const out = [];
    const ok = chars || 'g';
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      if (zoneAt(x, y) === zone && ok.includes(tileAt(x, y))) out.push({ x, y });
    }
    return out;
  }
  function freeTile(x, y, m, extra) {
    if (!walkable(x, y)) return false;
    if (m && m.map && m.map.x === x && m.map.y === y) return false;
    if (m && Array.isArray(m.wilds) && m.wilds.some((w) => w.x === x && w.y === y)) return false;
    if (extra && extra.some((o) => o.x === x && o.y === y)) return false;
    return true;
  }
  function pickGrassTile(zone, m, extra) {
    const tiles = zoneTiles(zone, 'g');
    if (!tiles.length) {
      const any = zoneTiles(zone, 'GgFPSC');
      return pick(any.length ? any : [{ x: 7, y: 6 }]);
    }
    const free = tiles.filter((t) => freeTile(t.x, t.y, m, extra));
    return pick(free.length ? free : tiles);
  }
  function pickPersonality(h, w) {
    const pool = ['bold', 'shy', 'glutton', 'clingy', 'sleepy', 'calm'];
    const weights = { bold: 18, shy: 17, glutton: 18, clingy: 16, sleepy: 15, calm: 16 };
    if (h >= 22 || h < 6) { weights.sleepy += 22; weights.shy += 6; }
    if (w && (w.rain || w.snow)) { weights.shy += 15; weights.calm += 10; }
    if (h >= 6 && h < 10) { weights.bold += 8; weights.clingy += 8; }
    let total = 0; Object.keys(weights).forEach((k) => { total += weights[k]; });
    let r = Math.random() * total;
    for (const k of Object.keys(weights)) { r -= weights[k]; if (r <= 0) return k; }
    return pick(pool);
  }
  function pickWildSpecies(zoneId, h, w) {
    const weights = {};
    Object.keys(SPECIES).forEach((id) => {
      const sp = SPECIES[id];
      let wt = Number((sp.habitat || {})[zoneId]) || 0;
      if (wt <= 0) return;
      if ((h >= 21 || h < 6) && id === 'dynamy') wt += 16;
      if ((h >= 21 || h < 6) && id === 'shoto_cat') wt += 10;
      if (h >= 6 && h < 11 && id === 'deku_sheep') wt += 14;
      if (h >= 6 && h < 18 && id === 'kirishima_dog') wt += 8;
      if ((h >= 21 || h < 6) && id === 'bakudog') wt += 12;
      if ((h >= 21 || h < 6) && id === 'chimi_bakugo') wt += 14;
      if (h >= 6 && h < 18 && id === 'chimi_deku') wt += 10;
      if (w && (w.rain || w.snow) && id === 'shoto_cat') wt += 22;
      if (w && (w.rain || w.snow) && id === 'chimi_shoto') wt += 18;
      weights[id] = wt;
    });
    let ids = Object.keys(weights);
    if (!ids.length) {
      ids = Object.keys(SPECIES).filter((id) => SPECIES[id] && SPECIES[id].stats);
      if (!ids.length) return null;
      return pick(ids);
    }
    let total = 0; ids.forEach((k) => { total += weights[k]; });
    let r = Math.random() * total;
    for (const k of ids) { r -= weights[k]; if (r <= 0) return k; }
    return ids[0];
  }
  function makeWildEntity(s, m, zoneId, pos) {
    const w = weatherInfo(); const h = new Date(s.clock).getHours();
    const sp = pickWildSpecies(zoneId, h, w) || Object.keys(SPECIES)[0];
    if (!sp) return null;
    const p = pos || pickGrassTile(zoneId, m);
    const pers = pickPersonality(h, w);
    const boss = Math.random() < ((h >= 20 || h < 5 || (w && (w.rain || w.snow))) ? 0.16 : 0.1);
    const lvl = clamp(topLevel(m) + rand(-1, 2) + (boss ? 3 : 0), 3, 30);
    return {
      id: 'wild_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 9999).toString(36),
      sp, lvl, pers, boss,
      mood: (PERSONALITIES[pers] || PERSONALITIES.calm).mood,
      catchBoost: 0, fedCount: 0, reaction: null,
      placeId: zoneId, placeName: zoneDef(zoneId).name, zone: zoneId,
      x: p.x, y: p.y, homeX: p.x, homeY: p.y, createdAt: s.clock
    };
  }
  function ensureWilds(s, m) {
    if (!s || !m) return;
    if (m.wildSeeded) {
      // 旧档或中途清空后，不在这里绕过冷却补满；spawnWild 负责补充。
      return;
    }
    if (m.wild && typeof m.wild === 'object' && SPECIES[m.wild.sp]) {
      const zone = zoneOfPlayer(m);
      const p = pickGrassTile(zone, m);
      const ent = Object.assign({}, m.wild, { zone, placeId: zone, placeName: zoneDef(zone).name, x: p.x, y: p.y, homeX: p.x, homeY: p.y });
      m.wilds.push(ent); m.wild = ent;
    }
    const haveZones = new Set(m.wilds.map((w) => w.zone || zoneAt(w.x, w.y)));
    zoneOrder().forEach((z) => {
      if (!m.wilds.some((w) => (w.zone || zoneAt(w.x, w.y)) === z)) {
        const ent = makeWildEntity(s, m, z);
        if (ent) m.wilds.push(ent);
      }
    });
    m.wildSeeded = true;
  }
  function spawnWild(force, zoneOverride) {
    const s = st(); const m = ensure(s); if (!s || !m) return null;
    if (battle) return null;
    if (m.wilds.length >= 5) return null;
    if (!force && s.clock < (m.nextSearchAt || 0)) return null;
    const zone = zoneOverride || pick(zoneOrder());
    const ent = makeWildEntity(s, m, zone);
    if (!ent) return null;
    m.wilds.push(ent);
    save();
    return ent;
  }
  function clearWild(m) {
    const s = st(); if (!m) return;
    const id = m.wild && m.wild.id;
    if (id) m.wilds = (m.wilds || []).filter((w) => w.id !== id);
    m.wild = null;
    m.nextSearchAt = (s ? s.clock : Date.now()) + 2 * 60000;
  }
  function engageWild(m, id) {
    const w = (m.wilds || []).find((x) => x.id === id); if (!w) return null;
    m.wild = w;
    if (SPECIES[w.sp]) {
      m.dex[w.sp] = m.dex[w.sp] || { seen: 0, caught: 0 };
      m.dex[w.sp].seen = (m.dex[w.sp].seen || 0) + 1;
    }
    save();
    return w;
  }
  function wildHint(zone) {
    const z = zone || zoneOfPlayer(ensure(st()));
    const h = new Date(st().clock).getHours();
    const lines = [];
    if (z === 'home') lines.push('1-A宿舍楼下和楼侧的草丛最容易藏着伙伴');
    else if (z === 'park') lines.push('后山林间的空地和小池塘边常能听见动静');
    else if (z === 'street') lines.push('主校舍两侧的花坛草丛里有动静');
    else lines.push('体育场跑道边和看台后面的草丛里总有小家伙');
    if (h >= 21 || h < 6) lines.push('深夜更容易遇到爆炸蛋子');
    else if (h >= 6 && h < 11) lines.push('清晨的绿谷羊比较活跃');
    return lines.join('；') + '。';
  }
  function wildMood(w) {
    if (!w) return '';
    if (w.fedCount > 0) return '放松了一点';
    return (PERSONALITIES[w.pers] || PERSONALITIES.calm).mood;
  }
  function catchChance(w, ballKey, inBattle) {
    if (!w) return 0;
    const sp = SPECIES[w.sp]; const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
    let hpRatio = 1;
    if (inBattle && battle) { const foe = currentFoe(); if (foe) hpRatio = clamp(foe.hp / foe.maxHp, 0, 1); }
    let p = sp.catchRate;
    p -= Math.max(0, w.lvl - 5) * 0.012;
    p += (1 - hpRatio) * 0.34;
    p += (w.catchBoost || 0);
    p += (pr.catch || 0);
    if (ballKey === 'great') p += 0.18;
    if (w.boss) p *= 0.84;
    return clamp(p, 0.08, 0.94);
  }

  /* ================= 投喂小反应 ================= */
  const LOCAL_REACTIONS = {
    dynamy: {
      berry: ['凑过去闻了闻，一口把饼叼走，头顶的引信都翘起来了。', '用脸蹭了蹭小饼，吃得腮帮子一鼓一鼓，像在给尾巴上发条。', '先把饼藏在身后看了两秒，确认没人抢才咔嚓咔嚓吃掉。'],
      fish: ['整颗身子往前一扑，差点把小碟子撞翻，尾巴拉环晃个不停。', '叼住小鱼干甩了两下头，像在跟谁较劲，最后心满意足地吞了。', '闻见咸香味就滚了半圈，停下来时正好停在你脚边。'],
      honey: ['舔了一口蜂蜜冻，整个人定住了一秒，然后头顶冒出一小撮更翘的金发。', '吃得嘴角黏糊糊的，还试图用脸去蹭你的袖口。', '先警惕地戳了戳，发现是甜的，立刻把整块抱进怀里。']
    },
    deku_sheep: {
      berry: ['小口小口地啃着，吃两口就抬头看你一眼，眼神亮亮的。', '把饼叼到前脚之间，四只红鞋并得整整齐齐，认认真真吃完。', '耳朵抖了抖，低下头吃得很快，吃完还用鼻尖把碎屑拱到一起。'],
      fish: ['先闻了闻，耳朵向后贴了一下，又忍不住凑近咬了一小口。', '一边吃一边轻轻甩尾巴，羊毛跟着一颤一颤。', '把鱼干叼起来，换了个背风的位置才慢慢吃掉。'],
      honey: ['舔到甜味后眼睛睁大了，耳朵都竖起来，吃完还舔了舔鼻尖。', '把蜂蜜冻小心地放在鞋边，一口一口吃得极慢，像在舍不得。', '吃完后围着你转了半圈，用额头轻轻顶了顶你的手。']
    },
    shoto_cat: {
      berry: ['先伸出爪子碰了碰，确认不烫，才低头小口吃起来；半边尾巴安静地卷着。', '吃了一口，红白两半脸的表情不太一样，但尾巴尖明显松下来了。', '把饼拨到面前，慢条斯理地吃完，还抬眼看了你一下。'],
      fish: ['叼起小鱼干，跳到一旁才吃，吃完又若无其事地走回来。', '闻见腥味时耳朵动了动，吃相很安静，只有尾巴尖在一下一下点地。', '咬住小鱼干，喉咙里发出很轻的咕噜声，自己似乎也没察觉。'],
      honey: ['舔了一口，冰的那半边眯起眼，火的那半边尾巴尖亮了一下。', '把蜂蜜冻按在爪下慢慢舔，吃完还认真地擦了两下脸。', '吃得很专心，连你靠近了一步都没躲。']
    },
    kirishima_dog: {
      berry: ['尾巴先甩了起来，一口吞掉半块，吃完还意犹未尽地舔鼻子。', '用鼻子把饼顶起来接住，嚼得咔嚓响，看起来特别满足。', '吃得很快，吃完转了个圈，背上的小岩片都跟着晃。'],
      fish: ['眼睛一下亮了，叼起鱼干三两口吃完，尾巴把地面拍得啪啪响。', '凑过来一口叼走，吃完还抬头盯着你，像在问“还有吗”。', '嚼得津津有味，脖子上的 R 字领牌跟着一颠一颠。'],
      honey: ['先舔了一口，整只狗愣住，然后尾巴甩成了残影。', '吃得很小心，生怕滴到领牌上，吃完还低头检查了一遍。', '吃完用脑袋拱了拱你的手心，力气大得差点把你拱退一步。']
    },
    bakudog: {
      berry: ['用鼻尖顶了顶小饼，确认没毒才咔嚓咬开，粉色大耳朵跟着一抖。', '叼着饼退到墙角，吃得腮帮子鼓鼓的，还警惕地斜眼看你。', '一口吞掉半块，吃完舔了舔锯齿嘴边，喉咙里发出一声很轻的哼。'],
      fish: ['扑上去按住小鱼干，像在制服什么对手，然后才低头啃起来。', '咬得咔嚓响，绿色护手在地上蹭了两下，尾巴翘得老高。', '吃完还用鼻尖把碟子往前推了推，一副“再来点”的架势。'],
      honey: ['舔了一口，橙色眼罩下的眼睛猛地睁圆，尾巴一下竖了起来。', '吃得嘴边黏糊糊的，想摆出凶脸又没忍住晃了晃尾巴。', '把蜂蜜冻护在两只前爪之间，一口一口认真舔干净。']
    },
    chimi_deku: {
      berry: ['两只小短手捧着饼，小口小口啃，吃两口就抬头看看你。', '低头认真吃完，连掉在连体衣上的碎屑都想伸手拍掉。', '先把饼举到眼前研究了半天，才小心地咬下去。'],
      fish: ['闻到咸香味，眼睛一下亮了，凑近时头上的猫耳轻轻抖了一下。', '小口撕着鱼干吃，吃完还下意识擦了擦嘴角。', '把鱼干叼到一边慢慢吃，耳朵一直留意着你的动静。'],
      honey: ['舔了一口，眼睛弯起来，连帽上的猫耳都像跟着放松了。', '吃得很珍惜，一小口一小口，最后还把碟子边都舔干净。', '吃完后有点不好意思地看了你一眼，轻轻点了点头。']
    },
    chimi_bakugo: {
      berry: ['皱着脸闻了闻，还是叼走吃了，吃完立刻板起脸装作不在意。', '一口咬掉大半，边嚼边瞥你，像是怕你觉得它好打发。', '吃得很快，小尾巴甩来甩去，最后还用小手抹了下嘴。'],
      fish: ['眼睛一亮，张嘴就咬，边吃边发出护食的低哼。', '叼起鱼干转过身去，几口吃完又若无其事地转回来。', '一口接一口嚼得咔嚓响，吃完还扬起下巴哼了一声。'],
      honey: ['舔了一口，红色眼睛瞪圆，随即别过脸假装什么都没发生。', '吃得嘴角亮晶晶的，想擦又嫌麻烦，尾巴却诚实地晃快了。', '把蜂蜜冻捧起来舔了两下，表情明显松动了些。']
    },
    chimi_shoto: {
      berry: ['安静地低头咬了一口，吃完看一眼你，又看一眼剩下的。', '小口吃完，左右两半连体衣像一边放松、一边还端着。', '用鼻尖碰了碰饼，确认温度刚好，才慢吞吞吃起来。'],
      fish: ['吃相很安静，只有半白半红的尾巴尖轻轻动了一下。', '低头闻了闻，然后不紧不慢地吃完，连碎屑都没剩下。', '咬住鱼干慢慢嚼，异色的两只眼睛偶尔抬起来看你。'],
      honey: ['舔了一口，冰的那半边眯起眼，红的那半边尾巴尖暖了一些。', '吃得很慢，像在分辨甜味，吃完还安静地舔了舔嘴角。', '把蜂蜜冻按在爪子下，小口小口舔干净，神情柔和了一点。']
    }
  };
  const PERS_REACTIONS = {
    shy: ['犹豫了好一会儿，才飞快地叼走，退到两步外才吃。', '耳朵贴着脑袋看了你很久，直到你把手收回去，才慢慢凑近。'],
    glutton: ['整张嘴都快埋进食物里了，吃完还把碟子舔了一遍。', '不等你放稳就凑上来，吃得头也不抬。'],
    bold: ['叼走之前还先瞪你一眼，像在说“算你识相”。', '一口抢过去，吃完挺起胸口，仿佛这顿饭是它赢来的。'],
    clingy: ['吃完不肯走，绕着你脚边转了两圈，最后干脆蹲在你鞋边。', '吃两口就蹭一下你的手，确认你还在，再继续吃。'],
    sleepy: ['吃到一半打了个小哈欠，嚼着嚼着又精神了一点。', '迷迷糊糊地凑过来，吃完直接在原地团成一团。'],
    calm: ['安静地吃完，抬头看了你一会儿，眼神比刚才柔和了些。', '不紧不慢地吃完，还用爪子把碟子往你那边推了推。']
  };
  function localFeedReaction(ctx) {
    const sp = SPECIES[ctx.sp]; if (!sp) return '它凑过来吃了一口，尾巴轻轻晃了晃。';
    const mealReactions = {
      cutlet_rice: ['凑近闻了闻炸猪排的香味，一口咬下去，连尾巴都翘起来了。', '先小心舔了一下酥脆的外皮，然后大口大口吃了起来。'],
      mapo_tofu: ['刚吃一口就猛地吸了口气，辣得直甩头，但又忍不住凑回来再吃。', '辣得耳朵都抖了，还是把整份吃得干干净净。'],
      soba: ['低头吸溜了一大口面，细细嚼完，舒服地眯起了眼。', '闻了闻清爽的汤香，不紧不慢地把面条吃完了。']
    };
    const pr = PERSONALITIES[ctx.pers] || PERSONALITIES.calm;
    if (ctx.context === 'wild' && ctx.firstFeed && !likesFood(ctx.sp, ctx.foodKey) && Math.random() < 0.72) {
      return pick(PERS_REACTIONS[ctx.pers] || PERS_REACTIONS.calm);
    }
    if (mealReactions[ctx.foodKey]) return pick(mealReactions[ctx.foodKey]);
    return pick((LOCAL_REACTIONS[ctx.sp] && LOCAL_REACTIONS[ctx.sp][ctx.foodKey]) || ['它凑过来闻了闻，小口吃了起来。']);
  }
  function cleanReaction(t) {
    let s = String(t || '').replace(/\r/g, '').replace(/\n+/g, ' ').trim();
    s = s.replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim();
    if (s.length > 52) s = s.slice(0, 50) + '…';
    return s;
  }
  async function generateFeedReaction(ctx) {
    const local = localFeedReaction(ctx);
    const s = st();
    if (!s || !(s.settings && s.settings.useLLM) || typeof host.llmComplete !== 'function') return { text: local, source: 'local' };
    const sp = SPECIES[ctx.sp]; const pr = PERSONALITIES[ctx.pers] || PERSONALITIES.calm;
    const liked = likesFood(ctx.sp, ctx.foodKey);
    const sys = `你在一部模拟手机里扮演一只「${sp.name}」。它的种类是「${sp.kind}」，性格是「${pr.name}」：${pr.desc.replace(/[。；].*$/, '')}。现在有人递给它一份「${ctx.food.name}」${liked ? '，这是它最爱吃的食物' : ''}。请只写它闻到或吃完后的一个细小反应，一句话，20~42个汉字。要像小动物，不要写成人台词，不要引号，不要解释，不要提“玩家”“AI”或游戏系统。`;
    const user = ctx.context === 'wild' ? '它第一次在野外遇到这个人，还有点警惕。写出它此刻的小反应。' : ctx.context === 'battle' ? '它正在和对方交手，却被这份食物分了神。写出它此刻的小反应。' : '这是养它的人递来的加餐，它已经很熟悉对方。写出它此刻的小反应。';
    try {
      const txt = await withTimeout(host.llmComplete(sys, user, 70), 6500);
      const clean = cleanReaction(txt);
      if (clean) return { text: clean, source: 'ai' };
    } catch (e) { /* 本地兜底 */ }
    return { text: local, source: 'local' };
  }

  /* ================= 地图角色对话（可选 LLM + 本地兜底） ================= */
  const WILD_CHAT_LINES = {
    dynamy: ['引信轻轻晃了晃，它仰头盯着你，像在判断你有没有威胁。', '它往草丛里缩了半颗，又忍不住探出来看你。', '喉咙里发出低低的咕噜声，尾巴上的拉环叮了一下。', '它绕着你转了半圈，停了下来，明显是在等你先开口。'],
    deku_sheep: ['它把耳朵转向你，咩了一声，声音很轻。', '它往你脚边挪了半步，又有点不好意思地低下头。', '羊毛抖了抖，它抬头看你，眼睛亮亮的。', '它用鼻尖碰了碰你的鞋尖，然后退回去站好。'],
    shoto_cat: ['它安静地看着你，尾巴尖一半冒冷气一半冒小火苗。', '它眨了眨异色的眼睛，没有躲开。', '它歪了歪头，像是在认真听你说话。', '它把尾巴收回来，慢条斯理地舔了一下爪子。'],
    kirishima_dog: ['它尾巴先甩了起来，又努力摆出一副很硬气的样子。', '它往前凑了一步，脖子上的领牌轻轻碰响。', '它低低地汪了一声，背上的岩片抖了抖。', '它围着你转了一圈，最后在你面前坐下。'],
    bakudog: ['它把粉色大耳朵转向你，喉咙里滚出一声不服气的低哼。', '它咧开锯齿嘴冲你呲了呲牙，绿色的小护手在身侧轻轻碰了一下。', '它绕着你的脚边走了半圈，尾巴绷得直直的。', '它仰起头盯着你，橙色眼罩下的眼睛一眨不眨。'],
    chimi_deku: ['它把小短手贴在身侧，仰着脸认真看你。', '它头上的猫耳轻轻抖了抖，眼睛里写满了认真。', '它往你脚边挪了一小步，又停下来攥了攥小拳头。', '它飞快地看了你一眼，脸颊上的雀斑跟着动了动。'],
    chimi_bakugo: ['它从橙色猫耳连体衣里瞪着你，嘴角明显撇着。', '它的小尾巴绷得直直的，喉咙里咕哝了一声，像是在嫌你慢。', '它哼了一声别过脸，过了一秒又偷偷瞟回来。', '它抬起小短手冲你比划了一下，一副随时要炸毛的样子。'],
    chimi_shoto: ['它半白半红的连体衣下，尾巴尖一边冒着凉气一边透着暖意。', '它用异色的两只眼睛安静地看着你，表情没什么变化。', '它歪了歪头，左眼旁的旧伤疤在毛绒帽檐下露了一点。', '它慢吞吞地眨了下眼，像是在等你先开口。']
  };
  const WILD_FOOD_REPLIES = ['听到“吃的”，它的耳朵一下竖了起来。', '它往你手边看了看，又假装不在意地移开视线。', '它咽了一下口水，尾巴明显晃快了。'];
  const WILD_BATTLE_REPLIES = ['它压低身子，尾巴绷紧，摆出了迎战的姿势。', '它往后退了半步，又有点不服气地看回来。', '它轻轻叫了一声，像是在说“来就来”。'];
  const WILD_FOLLOW_REPLIES = ['它看了看你，又看了看草丛，犹豫着没有动。', '它歪着头打量你，像是在掂量你靠不靠得住。', '它往前走了半步，又停下来观察你的反应。'];

  function chatTargetInfo(m, key) {
    if (!key) return null;
    if (key.startsWith('trainer:')) {
      const tr = TRAINERS.find((t) => t.id === key.slice(8));
      return tr ? { kind: 'trainer', tr } : null;
    }
    if (key.startsWith('wild:')) {
      const id = key.slice(5);
      const w = (m.wilds || []).find((x) => x.id === id) || (m.wild && m.wild.id === id ? m.wild : null);
      return w ? { kind: 'wild', w } : null;
    }
    return null;
  }
  function chatLogOf(m, key) {
    if (!m.chats || typeof m.chats !== 'object') m.chats = {};
    if (!Array.isArray(m.chats[key])) m.chats[key] = [];
    return m.chats[key];
  }
  function cleanChatText(t, max) {
    let x = String(t || '').replace(/\r/g, '').replace(/\n+/g, ' ').trim();
    x = x.replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim();
    x = x.replace(/^([\u4e00-\u9fa5A-Za-z]{1,8})[：:]\s*/, '');
    x = x.replace(/\s{2,}/g, ' ');
    const lim = max || 64;
    if (x.length > lim) x = x.slice(0, lim - 1) + '…';
    return x;
  }
  function localTrainerReply(m, tr, text) {
    const t = String(text || '');
    const rec = (m.trainers && m.trainers[tr.id]) || {};
    let pool = (tr.chatLines || []).slice();
    if (rec.lastMsg && rec.lastMsg === tr.winLine) pool = (tr.afterWinLines || []).concat(pool);
    else if (rec.lastMsg && rec.lastMsg === tr.loseLine) pool = (tr.afterLoseLines || []).concat(pool);
    if (!pool.length) pool = ['……嗯。'];
    if (/新秀杯|比赛|冠军|杯/.test(t)) {
      if (tr.id === 'bakugo') return pick(['新秀杯？赢下来不是理所当然的吗。', '那种比赛，一场一场炸过去就行了。']);
      if (tr.id === 'shoto') return pick(['新秀杯的对手不弱。我想看看自己能走到哪。', '五连胜……需要每一轮都保持冷静。']);
      return pick(['新秀杯我报名了！我想和更多人对战。', '我还在准备新秀杯，笔记已经写了半本了。']);
    }
    if (/打|挑战|来一场|切磋|比试|比一场/.test(t)) {
      if (tr.id === 'bakugo') return pick(['行啊，别磨蹭，准备好了就点挑战。', '想打？我随时奉陪。']);
      if (tr.id === 'shoto') return pick(['可以。正好试试新的打法。', '嗯，来一场吧。']);
      return pick(['好、好啊！我随时都可以！', '我准备好了，请多指教！']);
    }
    if (/招式|技能|练|训练/.test(t)) {
      if (tr.id === 'bakugo') return pick(['先把最顺手的那招练到闭着眼都能用。', '招式不在多，打中才有用。']);
      if (tr.id === 'shoto') return pick(['看对面的属性，留一招换气的余地。', '冷却长的招式，要在关键回合用。']);
      return pick(['我最近在练换招的时机，有时候还是会犹豫……', '我记了好几页笔记，还在慢慢学。']);
    }
    if (/伙伴|队伍|猫|羊|狗|蛋|兽/.test(t)) {
      if (tr.id === 'deku') return pick(['我的绿谷羊和切岛狗都很努力，我也不能拖后腿。', '它们有时候比我还勇敢。']);
      if (tr.id === 'bakugo') return pick(['爆炸蛋子？还行吧，至少跟得上我。', '伙伴只要够强就行，别拖后腿。']);
      return pick(['轰猫今天很安静。它喜欢湖边。', '它不太爱动，但出手的时候很准。']);
    }
    if (/你好|嗨|在吗|哈喽/.test(t)) {
      if (tr.id === 'bakugo') return pick(['有话就说。', '嗯，在。']);
      if (tr.id === 'shoto') return pick(['嗯，你好。', '我在。']);
      return pick(['你、你好！今天也来附近走走吗？', '啊，你好！我正好在带伙伴散步。']);
    }
    return pick(pool);
  }
  function localWildReply(w, text) {
    const t = String(text || '');
    if (/吃|饿|零食|饼|鱼|蜂蜜|喂|饭|面|豆腐|猪排|麻婆|荞麦/.test(t)) return pick(WILD_FOOD_REPLIES);
    if (/打|挑战|来一场|比/.test(t)) return pick(WILD_BATTLE_REPLIES);
    if (/跟我走|收服|一起|球|带走/.test(t)) return pick(WILD_FOLLOW_REPLIES);
    const sp = w.sp;
    return pick((WILD_CHAT_LINES[sp] || ['它歪着头看了你一会儿，像是在认真听。']).concat(PERSONALITIES[w.pers] && PERSONALITIES[w.pers].mood ? [] : []));
  }
  function localChatReply(m, key, text) {
    const info = chatTargetInfo(m, key);
    if (!info) return '……';
    if (info.kind === 'trainer') return localTrainerReply(m, info.tr, text);
    return localWildReply(info.w, text);
  }
  function trainerHistoryText(m, key, text) {
    const log = chatLogOf(m, key).slice(-5);
    const rows = log.map((x) => `${x.role === 'me' ? '对方' : '你'}：${x.text}`);
    rows.push(`对方：${text}`);
    return rows.join('\n');
  }
  async function generateChatReply(m, key, text) {
    const info = chatTargetInfo(m, key);
    const local = localChatReply(m, key, text);
    const s = st();
    if (!info || !s || !(s.settings && s.settings.useLLM) || typeof host.llmComplete !== 'function') return { text: local, source: 'local' };
    const w = weatherInfo(); const zone = zoneDef(zoneOfPlayer(m));
    let sys = '', user = trainerHistoryText(m, key, text);
    if (info.kind === 'trainer') {
      const tr = info.tr; const rec = (m.trainers && m.trainers[tr.id]) || {};
      const wl = `${rec.wins || 0}胜${rec.losses || 0}负`;
      let mems = '';
      try { if (typeof host.mhaNpcMemories === 'function') mems = host.mhaNpcMemories(tr.name, 4) || ''; } catch (e) {}
      const lastRes = rec.lastResult && rec.lastResult.text ? `最近一场：${rec.lastResult.text}。` : '';
      const team = teamOf(m).map((c) => `${c.name} Lv.${c.lvl}`).join('、') || '（没带伙伴）';
      const titles = [];
      if (m.cup && m.cup.champCount) titles.push('拿过新秀杯冠军');
      if (m.fest && m.fest.count) titles.push('拿过雄英体育祭冠军');
      if (m.dexTitle) titles.push('拥有称号「' + m.dexTitle + '」');
      const knows = `你知道的事：你本人的记忆：${mems || '（暂时没有特别记录）'}。${lastRes}你看得到玩家身边的伙伴：${team}；图鉴已收服 ${caughtCount(m)}/${Object.keys(SPECIES).length} 种${titles.length ? '；' + titles.join('，') : ''}。`;
      const relCtx = (() => { try { return (typeof host.lorePersonRelationPrompt === 'function' && host.lorePersonRelationPrompt(tr.name, tr.name)) || ''; } catch (e) { return ''; } })();
      sys = `你在模拟手机游戏《口袋柜柜》里扮演雄英高中 1年A组的学生「${tr.name}」。性格：${tr.persona || tr.title}。你现在在雄英高中的「${zone.name}」附近，时间是${timeLabel(s.clock)}，天气是${weatherText(w)}。你俩在游戏里的对战记录：${wl}。${knows}${relCtx ? '\n' + relCtx : ''} 请用第一人称中文口语回复，1~2 句，不超过 48 个字；符合角色口吻；只使用上面这些你真正知道的信息，不要编造没发生过的对局或玩家没告诉你的私事，不要替玩家行动，不要提 AI、提示词或游戏系统。只输出台词，不加名字前缀。`;
    } else {
      const ent = info.w; const sp = SPECIES[ent.sp]; const pr = PERSONALITIES[ent.pers] || PERSONALITIES.calm;
      sys = `你在模拟手机游戏《口袋柜柜》里扮演一只野生的「${sp.name}」。它的样子：${sp.kind}；性格：${pr.name}，${pr.desc.replace(/[。；].*$/, '')}。现在它在「${zone.name}」的草丛里遇到这个人，之前被投喂过 ${ent.fedCount || 0} 次。请只写它此刻的一个细小动作或声音反应，一句话，15~42 个汉字；像小动物，不要写成人台词，不要引号，不要解释，不要提玩家、AI 或游戏系统。`;
    }
    try {
      const txt = await withTimeout(host.llmComplete(sys, user, 90), 7000);
      const clean = cleanChatText(txt, info.kind === 'trainer' ? 62 : 48);
      if (clean) return { text: clean, source: 'ai' };
    } catch (e) { /* 本地兜底 */ }
    return { text: local, source: 'local' };
  }

  /* ================= 运行期 UI 状态 ================= */
  let battle = null;
  let busy = false;
  let lastBattleConfig = null;
  let mapRuntime = null;
  let npcRuntime = null;
  let mapSaveTimer = null;
  let ui = { tab: 'explore', sheet: null, starterPick: 'dynamy', starterPickTouched: false, starterPhase: 'story', starterStep: 0, starterReveal: null, pendingFeed: false, moveSlot: 0, chatBusy: false };

  /* ================= 渲染：通用小件 ================= */
  function chip(text, cls) { return `<span class="mha-chip ${cls || ''}">${text}</span>`; }
  function teamOf(m) { return m.team.map((id) => creatureById(m, id)).filter(Boolean); }
  function caughtCount(m) { return Object.keys(m.dex || {}).filter((k) => m.dex[k] && m.dex[k].caught > 0).length; }
  function seenCount(m) { return Object.keys(m.dex || {}).filter((k) => m.dex[k] && m.dex[k].seen > 0).length; }
  function artStyle(m) { return m && m.artStyle === 'mono' ? 'mono' : 'color'; }
  function headerHtml(m, subtitle) {
    const z = zoneDef(zoneOfPlayer(m));
    const sub = subtitle || `${z.emoji} ${z.name} · ${timeLabel(st().clock)} · 图鉴 ${caughtCount(m)}/${Object.keys(SPECIES).length}`;
    const mono = artStyle(m) === 'mono';
    return `<div class="mha-top">
      <button class="mha-back" data-mha-action="close" aria-label="返回桌面">←</button>
      <div class="mha-head"><div class="mha-head-title">🐾 口袋柜柜</div><div class="mha-head-sub" id="mha-head-sub">${esc(sub)}</div></div>
      <button class="mha-style-btn ${mono ? 'mono' : ''}" data-mha-action="toggle-style" title="切换彩色/黑白画风">${mono ? '黑白' : '彩色'}</button>
      <button class="mha-bag" data-mha-action="shop">🎒 补给</button>
    </div>`;
  }
  function tabbarHtml() {
    const tabs = [['explore', '地图', '🧭'], ['party', '伙伴', '🐾'], ['dex', '图鉴', '📖'], ['battle', '对战', '🏆']];
    return `<nav class="mha-tabs">${tabs.map((t) => `<button class="mha-tab ${ui.tab === t[0] ? 'active' : ''}" data-mha-action="tab" data-tab="${t[0]}"><i>${t[2]}</i><span>${t[1]}</span></button>`).join('')}</nav>`;
  }

  /* ================= 渲染：开局剧情与选择 ================= */
  function playerStarterKey() {
    const s = st();
    const nm = String((s && s.player && s.player.name) || '').replace(/\s+/g, '');
    if (nm === '绿谷出久') return 'deku';
    if (nm === '爆豪胜己') return 'bakugo';
    if (nm === '轰焦冻') return 'todoroki';
    return 'default';
  }
  function defaultStarterPick() {
    const key = playerStarterKey();
    return key === 'deku' ? 'deku_sheep' : (key === 'todoroki' ? 'shoto_cat' : 'dynamy');
  }
  const STARTER_STORIES = {
    default: {
      kicker: 'POCKET CABINET · 序章',
      accent: '#5eead4',
      sprite: '',
      beats: [
        { loc: '雄英高中 · 海茨同盟宿舍', text: '开学第一周，雄英高中给每位新生发了一台「口袋柜柜」登记器。\n屏幕亮起，跳出一行字：「欢迎来到雄英高中。请选择你的第一位英雄兽搭档。」' },
        { loc: '宿舍书桌 · 登记终端', text: '终端嗡嗡震了一下，玻璃屏里挤着八只小家伙：有的炸着毛瞪回来，有的抱着尾巴打哈欠，还有两只已经贴在屏幕边上看你了。' },
        { loc: '登记终端', text: '「搭档不是选最强的，是选你愿意一起变强的。」\n出发之后，可以在草丛里遇到更多英雄兽，用精灵球收服，喂它们爱吃的食物，再一起去新秀杯和雄英体育祭。' }
      ],
      cta: '打开柜柜，选第一只伙伴',
      pickTitle: '选一只伙伴，开始记录',
      pickDesc: (n) => `旧掌机里亮起 ${n} 只小家伙。它们会跟着你走进像素地图，在草丛里遇到野生伙伴，用精灵球收服、投喂，再一起上场。`,
      pickBtn: (sp) => `就选${sp.name}，出发`,
      revealTitle: '搭档登记完成',
      epilogue: (sp) => `登记器「咔哒」一声合上。${sp.name}从屏幕里探出头，凑近看了看你，像已经在等出发了。`,
      memory: (c) => `在口袋柜柜里选了${c.name}作为第一只伙伴`
    },
    deku: {
      kicker: 'SPECIAL STORY · 绿谷出久',
      accent: '#34d399',
      sprite: 'mha/pixel/trainer_deku_down_0.svg',
      beats: [
        { loc: '雄英高中 · 1-A宿舍', text: '绿谷出久把桌上的「英雄分析笔记」翻到空白的一页。兜里的口袋柜柜突然震了一下——今天是新生领取第一只英雄兽的日子。' },
        { loc: '1-A宿舍 · 书桌', text: '屏幕里挤着八只小家伙。他下意识地开始记：「爆炸蛋子，蓄爆；绿谷羊，继承……」写到爆炸蛋子时，他莫名想起小胜炸毛的脸，笔尖在页边停了半拍。' },
        { loc: '英雄分析笔记 · 新的一页', text: '他想起欧尔麦特那句「你也能成为英雄」，深吸一口气，把笔夹在本子上，看向屏幕。' }
      ],
      cta: '翻开新的一页，选出伙伴',
      pickTitle: '把第一只伙伴写进笔记',
      pickDesc: () => '绿谷出久把英雄分析笔记翻到新的一页——先记下来，再一起变强。',
      pickBtn: (sp) => `就选${sp.name}，写进笔记`,
      revealTitle: '第一页，写好了',
      epilogue: (sp) => `绿谷出久在新的一页写下「${sp.name}」，又在旁边补了一行小字：「第一个搭档」。${sp.name}凑过来盯着本子看，他忍不住笑了。`,
      reactions: {
        dynamy: '那个……爆炸蛋子，手榴弹一样的身体，还有拉环尾巴，跟小胜的个性好像啊。……啊、我、我只是在分析，不是在打什么奇怪的主意！',
        deku_sheep: '绿谷羊……蓬松的羊毛和这撮绿头发，看起来好软。……那个，不知道是不是我的错觉，总觉得它炸毛的时候会有点像小胜。啊、我不是说小胜像羊！',
        shoto_cat: '轰猫……一半冷一半热，和轰君的个性一样呢。……那个，看到它，就有点想起轰君和小胜在训练场上的样子。……诶，我在说什么啊？',
        kirishima_dog: '切岛狗！和切岛君一样，看起来就特别可靠。……说起来，切岛君好像总是和小胜待在一起。……真好啊。',
        bakudog: '爆吉……奶白色的大耳朵，嗓门和爱吃辣这点跟小胜一模一样。那个，要是我把它养好的话，说不定可以……带去给小胜看看？',
        chimi_deku: '麻chimi 会学人念招式名，念错了还会自己捂住嘴……啊，总觉得，要是小胜在这里，一定会先骂一句『笨死了』，然后再教它。',
        chimi_bakugo: '猴chimi……这、这个炸毛的表情和瞪人的样子，简直和小胜小时候一模一样。……啊！我、我只是猜的，不是真的见过！',
        chimi_shoto: '轰chimi 安安静静的，配色也和轰君很像。……那个，要是有一天，我也能和小胜这样并肩站在一起就好了。'
      },
      memory: (c) => `在雄英高中领取了第一只英雄兽${c.name}，并在英雄分析笔记里写下了它的名字`
    },
    bakugo: {
      kicker: 'SPECIAL STORY · 爆豪胜己',
      accent: '#fb923c',
      sprite: 'mha/pixel/trainer_bakugo_down_0.svg',
      beats: [
        { loc: '雄英高中 · 主校舍走廊', text: '爆豪胜己单手插兜，另一只手把口袋柜柜往桌上一拍。\n「领个搭档还搞得跟入学考试一样，麻烦死了。」' },
        { loc: '主校舍走廊 · 终端', text: `屏幕里八只英雄兽被${gword('爆豪胜己','他','她')}这一下吓得缩了缩，只有几只还瞪了回来。那只绿油油的羊和半边白红的猫偏偏没躲，看着${gword('爆豪胜己','他','她')}像在等什么。「行啊，有点胆子。」` },
        { loc: '雄英高中 · 主校舍', text: `「听好了，选了你，就别拖老子后腿。」\n${gword('爆豪胜己','他','她')}把终端转过来，嘴角往上一挑，「新秀杯、体育祭——全都得赢。」` }
      ],
      cta: '少废话，挑一只',
      pickTitle: '挑一只不拖后腿的',
      pickDesc: () => '爆豪胜己把终端往桌上一放：「听好了，选了就别掉链子。」',
      pickBtn: (sp) => `就你了，${sp.name}`,
      revealTitle: '行，就你了',
      epilogue: (sp) => `爆豪胜己扫了一眼${sp.name}，哼了一声：「别让我失望。」${sp.name}毫不示弱地瞪了回去，${gword('爆豪胜己','他','她')}反倒勾起了嘴角。`,
      reactions: {
        dynamy: '切，这只看起来倒是不赖。',
        deku_sheep: '什么啊…长得真蠢…简直和那家伙一模一样。',
        shoto_cat: '…根本就是半边混蛋吧。',
        kirishima_dog: '啧，跟切岛一个德行，傻乎乎的……行，至少不弱。',
        bakudog: '哼，眼光倒是不错。跟老子一样，看着就顺眼。',
        chimi_deku: '……连小不点都跟废久一个样。别用那种眼神看我。',
        chimi_bakugo: '……怎么连这种东西都长得像老子。算了，挺顺眼的。',
        chimi_shoto: '……半边混蛋的缩小版？冷着一张脸。……也行吧。'
      },
      memory: (c) => `挑了${c.name}作为第一只英雄兽搭档，放话要拿下新秀杯和体育祭`
    },
    todoroki: {
      kicker: 'SPECIAL STORY · 轰焦冻',
      accent: '#7dd3fc',
      sprite: 'mha/pixel/trainer_shoto_down_0.svg',
      beats: [
        { loc: '雄英高中 · 体育场看台', text: '轰焦冻在看台边停下脚步。左手有点凉，右手微微发热。口袋里的终端震了一下。' },
        { loc: '体育场看台 · 风里', text: `屏幕亮起，八只英雄兽安安静静地看着${gword('轰焦冻','他','她')}，没有吵闹，也没有催促。看到爆炸蛋子时，${gword('轰焦冻','他','她')}想起爆豪在训练场上炸开的那片烟尘——有点吵，但让人移不开眼。` },
        { loc: '体育场看台', text: '「……先看看谁愿意跟我走。」\n他把终端转了半圈，让屏幕背对风，声音很轻，「慢慢选就好。」' }
      ],
      cta: '抬起头，选一位搭档',
      pickTitle: '选一位愿意同行的搭档',
      pickDesc: () => '轰焦冻把终端转了半圈，让屏幕背对风：「慢慢选，不急。」',
      pickBtn: (sp) => `和${sp.name}一起出发`,
      revealTitle: '以后请多指教',
      epilogue: (sp) => `轰焦冻把${sp.name}的名字轻轻念了一遍，点了点头。看台的风还没停，他把围巾往上拉了拉：「以后请多指教。」`,
      reactions: {
        dynamy: '爆炸蛋子。很像爆豪。……脾气大概也一样。',
        deku_sheep: '绿谷羊。毛色很软。……绿谷站在爆豪旁边的时候，也是这种紧张又认真的样子。',
        shoto_cat: '轰猫。跟我很像。……不过爆豪大概会觉得我们两个都很麻烦。',
        kirishima_dog: `切岛狗。很结实。……爆豪很信任${gword('切岛锐儿郎','他','她')}。我不讨厌这一点。`,
        bakudog: `是爆吉。……拿给爆豪看的话，${gword('爆豪胜己','他','她')}大概会直接抢过去吧。`,
        chimi_deku: '麻chimi。绿谷的缩小版。……爆豪平时也是这样对小不点的吧。',
        chimi_bakugo: '猴chimi。很像爆豪。……这副不服输的样子，我不讨厌。',
        chimi_shoto: '轰chimi。跟我很像。……要是爆豪在，大概会说『选它干嘛』吧。'
      },
      memory: (c) => `在雄英体育场看台边选了${c.name}作为第一只英雄兽搭档`
    }
  };
  function starterStoryHtml() {
    const key = playerStarterKey(); const story = STARTER_STORIES[key];
    const step = clamp(Number(ui.starterStep) || 0, 0, story.beats.length - 1);
    const beat = story.beats[step];
    const dots = story.beats.map((_, i) => `<span class="mha-story-dot ${i === step ? 'on' : ''}"></span>`).join('');
    const art = story.sprite
      ? `<img class="mha-story-char" src="${esc(story.sprite)}" alt="">`
      : `<div class="mha-story-console"><div class="mha-story-console-screen"><img src="mha/pixel/dynamy.svg" alt=""><img src="mha/pixel/deku_sheep.svg" alt=""><img src="mha/pixel/shoto_cat.svg" alt=""></div><div class="mha-story-console-row"><span></span><span class="mha-story-console-led"></span></div><div class="mha-story-console-brand">POCKET CABINET</div></div>`;
    const paragraphs = esc(beat.text).split('\n').map((p) => `<p>${p}</p>`).join('');
    return `<div class="mha-starter-overlay mha-story-overlay" style="--mha-story-accent:${story.accent}">
      <div class="mha-story-top"><span class="mha-story-kicker">${esc(story.kicker)}</span><button class="mha-story-skip" data-mha-action="story-skip">跳过剧情 ›</button></div>
      <div class="mha-story-dots">${dots}</div>
      <div class="mha-story-art ${story.sprite ? 'has-char' : 'has-console'}">
        <span class="mha-story-ring r1"></span><span class="mha-story-ring r2"></span>
        ${art}
        <div class="mha-story-loc">📍 ${esc(beat.loc)}</div>
      </div>
      <div class="mha-story-card">
        <div class="mha-story-no">${String(step + 1).padStart(2, '0')} / ${String(story.beats.length).padStart(2, '0')}</div>
        ${paragraphs}
      </div>
      <button class="mha-btn primary wide mha-story-next" data-mha-action="story-next">${step < story.beats.length - 1 ? '继续 ›' : esc(story.cta)}</button>
    </div>`;
  }
  function starterHtml(m) {
    if (ui.starterPhase === 'story') return starterStoryHtml();
    const key = playerStarterKey(); const story = STARTER_STORIES[key];
    const ids = Object.keys(SPECIES);
    let picked = ui.starterPick || defaultStarterPick();
    if (!SPECIES[picked]) picked = ids[0] || 'dynamy';
    const sp = SPECIES[picked]; const chosenPr = PERSONALITIES.calm;
    const stat = statsOf(picked, 5, 'calm');
    const favs = likedFoodNames(picked);
    const cards = ids.map((k) => {
      const x = SPECIES[k];
      return `<button class="mha-starter-card ${k === picked ? 'sel' : ''}" data-mha-action="select-starter" data-sp="${k}">
        ${imgOf(k)}
        <div class="nm">${esc(x.name)}</div>
        <div style="margin-top:4px">${typeBadge(x.type)}</div>
        <div class="ds">${esc(x.kind)}</div>
        <div class="ab">特性 · ${esc(x.abilityName)}</div>
      </button>`;
    }).join('');
    const specialBanner = key !== 'default'
      ? `<div class="mha-starter-special"><img src="${esc(story.sprite)}" alt=""><div><b>${esc(story.kicker.replace('SPECIAL STORY · ', ''))}</b><span>专属开局剧情 · 选你的第一只伙伴</span></div></div>`
      : '';
    return `<div class="mha-starter-overlay ${key !== 'default' ? 'mha-starter-special-overlay' : ''}" style="--mha-story-accent:${story.accent}">
      ${specialBanner}
      <div class="mha-starter-kicker">${esc(key === 'default' ? 'POCKET CABINET' : story.kicker)}</div>
      <div class="mha-starter-title">${esc(story.pickTitle)}</div>
      <div class="mha-starter-desc">${esc(story.pickDesc(ids.length))}</div>
      <div class="mha-starter-grid">${cards}</div>
      <div class="mha-starter-detail">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b>${esc(sp.name)}</b> ${typeBadge(sp.type)} <span class="mha-mini-tag">Lv.5</span> <span class="mha-mini-tag">性格 · ${esc(chosenPr.name)}</span></div>
        <div style="margin-top:6px">${esc(sp.intro)}</div>
        <div style="margin-top:7px;color:#5eead4;font-weight:700">${esc(sp.abilityName)}</div>
        <div>${esc(sp.abilityDesc)}</div>
        <div style="margin-top:6px;color:#fbbf24">爱吃 · ${esc(favs.length ? favs.join('、') : '不挑食')}</div>
        <div style="margin-top:6px;color:#93a8c2">体力 ${stat.hp} · 攻击 ${stat.atk} · 防御 ${stat.def} · 速度 ${stat.spd}</div>
      </div>
      <button class="mha-btn primary wide mha-starter-go" data-mha-action="confirm-starter">${esc(story.pickBtn(sp))}</button>
      <div style="font-size:10.5px;color:#7389a3;text-align:center;line-height:1.65;margin-top:9px">出发会获得 6 个精灵球、1 个高级球和一份初始饲料。之后可以在补给站补充。</div>
      <button class="mha-story-replay" data-mha-action="starter-replay">重看开场剧情</button>
    </div>`;
  }
  function starterRevealHtml() {
    const s = st(); const m = ensure(s);
    const r = ui.starterReveal;
    if (!r || !SPECIES[r.sp]) return starterHtml(m);
    const key = r.key || 'default'; const story = STARTER_STORIES[key];
    const sp = SPECIES[r.sp];
    const c = (m.creatures || []).find((x) => x.id === r.cid) || m.creatures[m.creatures.length - 1];
    const lv = c ? c.lvl : 5; const pr = PERSONALITIES[(c && c.pers) || 'calm'] || PERSONALITIES.calm;
    const stat = statsOf(r.sp, lv, (c && c.pers) || 'calm');
    const reactionLine = story.reactions && story.reactions[r.sp];
    const epi = reactionLine || story.epilogue(sp, r.sp);
    const specialBanner = key !== 'default'
      ? `<div class="mha-starter-special"><img src="${esc(story.sprite)}" alt=""><div><b>${esc(story.kicker.replace('SPECIAL STORY · ', ''))}</b><span>专属剧情 · 第一只搭档</span></div></div>`
      : '';
    return `<div class="mha-starter-overlay mha-reveal-overlay" style="--mha-story-accent:${story.accent}">
      ${specialBanner}
      <div class="mha-starter-kicker">${esc(key === 'default' ? 'STARTER REGISTERED' : story.kicker)}</div>
      <div class="mha-starter-title">${esc(story.revealTitle)}</div>
      <div class="mha-reveal-art">
        <span class="mha-story-ring r1"></span><span class="mha-story-ring r2"></span>
        ${imgOf(r.sp, 'mha-reveal-img')}
      </div>
      <div class="mha-reveal-name"><b>${esc(c ? c.name : sp.name)}</b>${typeBadge(sp.type)}<span class="mha-mini-tag">Lv.${lv}</span><span class="mha-mini-tag">性格 · ${esc(pr.name)}</span></div>
      <div class="mha-starter-detail">
        <div>${esc(reactionLine ? `「${epi}」` : epi)}</div>
        <div style="margin-top:8px;color:#5eead4;font-weight:700">${esc(sp.abilityName)}</div>
        <div>${esc(sp.abilityDesc)}</div>
        <div style="margin-top:6px;color:#93a8c2">体力 ${stat.hp} · 攻击 ${stat.atk} · 防御 ${stat.def} · 速度 ${stat.spd}</div>
      </div>
      <button class="mha-btn primary wide mha-starter-go" data-mha-action="starter-reveal-go">带${esc(sp.name)}出发</button>
      <div style="font-size:10.5px;color:#7389a3;text-align:center;line-height:1.65;margin-top:9px">背包里已放好：精灵球 ×6、高级球 ×1、初始饲料。点地图草丛就能遇到野生伙伴。</div>
    </div>`;
  }

  /* ================= 渲染：像素地图 ================= */
  function mapHudHtml(m) {
    const z = zoneDef(zoneOfPlayer(m)); const wi = weatherInfo();
    return `<span id="mha-hud-zone">${z.emoji} ${esc(z.name)}</span><span>🕒 ${timeLabel(st().clock)}</span><span>🌤️ ${esc(weatherText(wi))}</span>`;
  }
  function wildCardHtml(m) {
    const w = m.wild; if (!w) return '';
    const sp = SPECIES[w.sp]; const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
    const reaction = w.reaction ? `<div class="mha-wild-card-reaction"><span class="mha-reaction-tag">小反应</span>${esc(w.reaction.text)}</div>` : '';
    return `<div class="mha-wild-card">
      <button class="mha-wild-close" data-mha-action="close-wild" aria-label="离开">×</button>
      <div class="mha-wild-card-top">
        ${pixelImgOf(w.sp, 'mha-wild-pixel')}
        <div class="mha-wild-card-info">
          <div class="mha-wild-name">${w.boss ? '<span class="mha-boss-tag">👑 头目</span>' : ''}${esc(sp.name)} <span>Lv.${w.lvl}</span> ${typeBadge(sp.type)}</div>
          <div class="mha-wild-sub">${esc(pr.name)} · ${esc(wildMood(w))}${w.fedCount ? ` · 已投喂 ${w.fedCount}/2` : ''}</div>
          ${reaction}
        </div>
      </div>
      <div class="mha-wild-card-actions">
        <button class="mha-btn primary" data-mha-action="start-battle">⚔️ 开打</button>
        <button class="mha-btn orange" data-mha-action="open-balls" data-ctx="wild">🔴 精灵球</button>
        <button class="mha-btn blue" data-mha-action="open-feed" data-target="wild">🍃 投喂</button>
        <button class="mha-btn purple" data-mha-action="chat-open" data-target="wild:${esc(w.id)}">💬 聊聊</button>
      </div>
    </div>`;
  }
  function zoneLabelsHtml() {
    const labels = [
      ['home', 1, 1], ['street', 24, 1], ['park', 1, 12], ['lake', 20, 13]
    ];
    return labels.map(([z, x, y]) => {
      const d = zoneDef(z);
      return `<span class="mha-zone-label" style="left:${x * TILE}px;top:${y * TILE}px">${d.emoji} ${esc(d.name)}</span>`;
    }).join('');
  }
  function exploreHtml(m) {
    return `<div class="mha-map-page">
      <div class="mha-map-viewport" id="mha-map-viewport">
        <div class="mha-map-world" id="mha-map-world">
          <canvas id="mha-map-canvas" width="${MAP_PX_W}" height="${MAP_PX_H}" aria-label="口袋柜柜地图"></canvas>
          <div class="mha-map-entities" id="mha-map-entities"></div>
        </div>
        <div class="mha-map-hud" id="mha-map-hud">${mapHudHtml(m)}</div>
        <div class="mha-map-dpad" aria-label="方向键">
          <button class="mha-dpad-up" data-mha-dir="up" aria-label="上">▲</button>
          <button class="mha-dpad-left" data-mha-dir="left" aria-label="左">◀</button>
          <button class="mha-dpad-right" data-mha-dir="right" aria-label="右">▶</button>
          <button class="mha-dpad-down" data-mha-dir="down" aria-label="下">▼</button>
        </div>
        <div class="mha-map-hint" id="mha-map-hint">点地面走过去 · 靠近草丛里的伙伴</div>
        <div id="mha-wild-slot">${wildCardHtml(m)}</div>
      </div>
    </div>`;
  }

  /* ================= 像素地图：绘制与操作 ================= */
  const DIRS = { up: { dx: 0, dy: -1 }, down: { dx: 0, dy: 1 }, left: { dx: -1, dy: 0 }, right: { dx: 1, dy: 0 } };
  const TILE_CACHE = {};
  function tileCanvas(ch, variant) {
    const key = ch + ':' + variant;
    if (TILE_CACHE[key]) return TILE_CACHE[key];
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
    const ctx = cv.getContext('2d');
    const dot = (x, y, c, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w || 1, h || 1); };
    const fill = (c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 16, 16); };
    const v = variant || 0;
    const lawn = v % 2 ? '#77ba59' : '#7dc05e';

    if (ch === 'G' || ch === 'F' || ch === 'L') {
      /* 草坪：用整列割草条纹代替棋盘格，相邻格之间没有色块接缝 */
      fill(v % 2 ? '#77ba59' : '#7dc05e');
      dot(v % 2 ? 4 : 9, 5, '#6eb253', 2, 1);
      dot(v % 2 ? 11 : 3, 11, '#86c867', 2, 1);
      dot(v % 2 ? 8 : 12, 14, '#6eb253', 1, 1);
      if (ch === 'F') {
        const cols = ['#f472b6', '#fde047', '#f8fafc', '#fb923c'];
        dot(2, 5, '#33743a', 1, 6); dot(2, 3, '#33743a', 1, 2);
        dot(1, 2, cols[v % 4], 3, 3); dot(2, 3, '#fef9c3', 1, 1);
        dot(10, 10, '#33743a', 1, 5); dot(9, 9, cols[(v + 2) % 4], 3, 2); dot(8, 8, cols[(v + 1) % 4], 2, 2);
        dot(12, 4, cols[(v + 3) % 4], 1, 1);
      }
      if (ch === 'L') {
        dot(7, 6, '#3f3a34', 2, 8); dot(6, 13, '#2f2b26', 4, 2);
        dot(5, 2, '#fde68a', 6, 4); dot(6, 1, '#fef9c3', 4, 1); dot(5, 6, '#b48a2f', 6, 1);
        dot(3, 3, '#a9d684', 2, 1); dot(11, 3, '#a9d684', 2, 1); dot(6, 3, '#fffbeb', 2, 1);
      }
    } else if (ch === 'g') {
      /* 野生草丛：密集高草，三套错位 */
      fill('#478f46');
      dot(0, 12, '#37793a', 16, 4);
      const off = v * 2;
      [1, 5, 9, 13].forEach((bx0, i) => {
        const bx = (bx0 + off + i) % 12;
        const top = 2 + ((i + v) % 3) * 2;
        dot(bx + 1, top, '#93d47d', 1, 2);
        dot(bx, top + 2, '#6dbb64', 1, 5);
        dot(bx + 2, top + 3, '#3d8541', 1, 6);
        dot(bx + 1, top + 5, '#2f6f38', 1, 9 - Math.min(4, top));
        dot(bx, 13, '#2f6f38', 1, 2);
      });
      dot(7, 15, '#2c6532', 4, 1);
      dot(3, 4, '#7fc872', 1, 1); dot(11, 6, '#7fc872', 1, 1);
    } else if (ch === 'P') {
      /* 校园石板步道 */
      fill('#d8c8a4');
      dot(0, 0, '#e5d8ba', 16, 1); dot(0, 0, '#e5d8ba', 1, 16);
      dot(0, 15, '#bda87f', 16, 1); dot(15, 0, '#bda87f', 1, 16);
      if (v % 2) { dot(3, 5, '#cdbb95', 2, 1); dot(10, 10, '#eadec1', 2, 1); dot(7, 13, '#cdbb95', 1, 1); }
      else { dot(11, 4, '#cdbb95', 2, 1); dot(4, 10, '#eadec1', 2, 1); dot(12, 12, '#cdbb95', 1, 1); }
    } else if (ch === 'X') {
      /* 广场米白地砖：2×2 大砖，对缝工整 */
      fill('#e9e1cd');
      dot(0, 0, '#f5efe0', 7, 1); dot(0, 0, '#f5efe0', 1, 7);
      dot(8, 0, '#f2ebdb', 7, 1); dot(8, 0, '#f2ebdb', 1, 7);
      dot(0, 8, '#e3dac4', 7, 1); dot(0, 8, '#eae2ce', 1, 7);
      dot(0, 7, '#c8bda2', 16, 1); dot(0, 15, '#c8bda2', 16, 1);
      dot(7, 0, '#c8bda2', 1, 16); dot(15, 0, '#c8bda2', 1, 16);
      if (v % 2) dot(3, 3, '#d9cfb7', 2, 1); else dot(11, 11, '#d9cfb7', 2, 1);
    } else if (ch === 'S') {
      fill('#717985');
      dot(3, 4, '#7f8793', 2, 1); dot(10, 9, '#5f6772', 2, 1); dot(6, 12, '#7f8793', 1, 1); dot(12, 2, '#5f6772', 1, 1);
    } else if (ch === 'W') {
      fill('#4695cf');
      dot(2, 4, '#84c4ea', 5, 1); dot(9, 9, '#2f78b0', 5, 1); dot(4, 12, '#84c4ea', 2, 1); dot(11, 2, '#2f78b0', 3, 1); dot(6, 7, '#6ab2dd', 2, 1);
    } else if (ch === 'C') {
      fill('#b07a3f');
      dot(0, 3, '#875526', 16, 1); dot(0, 8, '#875526', 16, 1); dot(0, 13, '#875526', 16, 1); dot(2, 5, '#d3a061', 2, 1); dot(11, 10, '#d3a061', 2, 1); dot(v % 2 ? 7 : 4, 0, '#875526', 1, 16);
    } else if (ch === 'T') {
      if (v === 2) {
        /* 针叶树 */
        fill(v % 2 ? '#77ba59' : '#7dc05e');
        dot(4, 12, 'rgba(15,35,20,.28)', 8, 3);
        dot(7, 11, '#5b3d24', 2, 5); dot(7, 11, '#7a5634', 1, 5);
        dot(6, 0, '#1f5230', 4, 2); dot(5, 2, '#245a32', 6, 2); dot(7, 1, '#2f7a3c', 2, 3);
        dot(4, 4, '#1f5230', 8, 2); dot(3, 5, '#2b6f36', 10, 3); dot(5, 5, '#3f8b45', 4, 2); dot(8, 5, '#62b35d', 2, 1);
        dot(2, 8, '#1f5230', 12, 2); dot(2, 9, '#2b6f36', 12, 3); dot(4, 9, '#3f8b45', 5, 2); dot(5, 9, '#74c56a', 2, 1);
        dot(3, 12, '#1f5230', 10, 1); dot(6, 13, '#163f25', 4, 1);
      } else {
        /* 阔叶树（两套配色 / 高光左右错开） */
        fill(v % 2 ? '#77ba59' : '#7dc05e');
        const edge = v === 1 ? '#1f5230' : '#245a32';
        const mid = v === 1 ? '#2b6f36' : '#2f7a3c';
        const light = v === 1 ? '#3f8b45' : '#4a9a4b';
        const hi = v === 1 ? '#62b35d' : '#74c56a';
        dot(3, 12, 'rgba(15,35,20,.28)', 10, 3);
        dot(7, 10, '#5b3d24', 2, 6); dot(7, 10, '#7a5634', 1, 6);
        dot(4, 1, edge, 8, 1); dot(2, 2, edge, 12, 1); dot(1, 3, edge, 14, 2); dot(1, 5, edge, 14, 5); dot(2, 10, edge, 12, 2); dot(4, 12, edge, 8, 1);
        dot(3, 3, mid, 10, 1); dot(2, 4, mid, 12, 2); dot(2, 6, mid, 12, 4); dot(3, 10, mid, 10, 1);
        dot(v ? 8 : 3, 4, light, v ? 5 : 6, 2); dot(v ? 9 : 4, 6, light, 4, 2);
        dot(v ? 10 : 5, 4, hi, 2, 1); dot(v ? 9 : 4, 5, hi, 2, 1);
      }
    } else if (ch === 'Q') {
      fill(v % 2 ? '#c2543c' : '#c95b42');
      dot(0, 3, '#e9b6a4', 16, 1); dot(0, 11, '#e9b6a4', 16, 1);
      dot(3, 6, '#b0452e', 2, 1); dot(10, 14, '#b0452e', 2, 1); dot(11, 1, '#d97a60', 2, 1);
    } else if (ch === 'A') {
      fill(v % 2 ? '#5aa552' : '#60ad57');
      dot(0, 7, '#e8f3e4', 16, 1); dot(7, 0, '#e8f3e4', 1, 7); dot(11, 8, '#e8f3e4', 1, 8);
    } else if (ch === 'B' || ch === 'R' || ch === 'D' || ch === 'U') {
      /* 建筑占地：由 drawCampusArt 整块重绘，底图用草地兜底 */
      fill(v % 2 ? '#77ba59' : '#7dc05e');
      dot(3, 5, '#6eb253', 2, 1); dot(10, 11, '#86c867', 2, 1);
    } else {
      fill(v % 2 ? '#77ba59' : '#7dc05e');
    }
    return (TILE_CACHE[key] = cv);
  }

  /* ================= 雄英校园大地图：建筑与地标像素绘制（逻辑像素 640×384） ================= */
  const MINI_FONT = {
    'A': ['010', '101', '111', '101', '101'], 'B': ['110', '101', '110', '101', '110'], 'C': ['011', '100', '100', '100', '011'],
    'D': ['110', '101', '101', '101', '110'], 'E': ['111', '100', '110', '100', '111'], 'F': ['111', '100', '110', '100', '100'],
    'G': ['011', '100', '101', '101', '011'], 'H': ['101', '101', '111', '101', '101'], 'I': ['111', '010', '010', '010', '111'],
    'L': ['100', '100', '100', '100', '111'], 'M': ['101', '111', '111', '101', '101'], 'N': ['110', '101', '101', '101', '101'],
    'O': ['010', '101', '101', '101', '010'], 'P': ['110', '101', '110', '100', '100'], 'R': ['110', '101', '110', '101', '101'],
    'S': ['011', '100', '010', '001', '110'], 'T': ['111', '010', '010', '010', '010'], 'U': ['101', '101', '101', '101', '111'],
    'V': ['101', '101', '101', '101', '010'], 'Y': ['101', '101', '010', '010', '010'], '1': ['010', '110', '010', '010', '111'],
    '2': ['110', '001', '010', '100', '111'], '-': ['000', '000', '111', '000', '000'], ' ': ['000', '000', '000', '000', '000']
  };
  function miniTextW(text, scale, gap) {
    scale = scale || 1; gap = gap == null ? 1 : gap;
    return String(text).length * (3 + gap) * scale - gap * scale;
  }
  function drawMiniText(ctx, text, x, y, color, scale, gap) {
    scale = scale || 1; gap = gap == null ? 1 : gap;
    ctx.fillStyle = color;
    let cx = x;
    for (const ch of String(text).toUpperCase()) {
      const g = MINI_FONT[ch];
      if (g) {
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
      }
      cx += (3 + gap) * scale;
    }
  }
  function aRect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function ellipseRows(cx, cy, rx, ry) {
    const rows = [];
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const dy = (y + 0.5 - cy) / ry;
      if (Math.abs(dy) >= 1) continue;
      const hw = rx * Math.sqrt(1 - dy * dy);
      rows.push({ y: y, x0: Math.round(cx - hw), x1: Math.round(cx + hw) - 1 });
    }
    return rows;
  }
  function fillEllipse(ctx, cx, cy, rx, ry, color) {
    ctx.fillStyle = color;
    for (const r of ellipseRows(cx, cy, rx, ry)) ctx.fillRect(r.x0, r.y, Math.max(1, r.x1 - r.x0 + 1), 1);
  }
  function ringEllipse(ctx, cx, cy, rx, ry, thick, color) {
    for (const r of ellipseRows(cx, cy, rx, ry)) {
      const w = r.x1 - r.x0 + 1;
      const edge = Math.round(Math.min(thick, w / 2));
      ctx.fillStyle = color;
      ctx.fillRect(r.x0, r.y, edge, 1); ctx.fillRect(r.x1 - edge + 1, r.y, edge, 1);
    }
  }

  /* 海茨同盟宿舍楼：奶油色五层楼、棕色屋檐、成排蓝窗、门牌 1-A / 1-B */
  function drawDorm(ctx, tx, ty, tw, th, label, floors, cols) {
    const x = tx * 16, y = ty * 16, w = tw * 16, h = th * 16;
    aRect(ctx, x, y, w, h, '#6ea758');
    const bx = x + 4, by = y + 2, bw = w - 8, bh = h - 4;
    aRect(ctx, bx + 2, by + bh - 1, bw - 2, 3, 'rgba(18,38,24,.28)');
    // 屋顶
    aRect(ctx, bx - 2, by - 2, bw + 4, 6, '#9c6a43');
    aRect(ctx, bx - 2, by - 2, bw + 4, 1, '#c18c5c');
    aRect(ctx, bx - 2, by + 3, bw + 4, 1, '#6f4729');
    aRect(ctx, bx + 12, by - 1, 16, 3, '#b8b3a6'); aRect(ctx, bx + 12, by - 1, 16, 1, '#dedacf');
    aRect(ctx, bx + bw - 26, by - 1, 11, 3, '#8d877a'); aRect(ctx, bx + bw - 24, by, 7, 1, '#c4bfb3');
    // 墙身
    aRect(ctx, bx, by + 4, bw, bh - 4, '#efe3c9');
    aRect(ctx, bx, by + 4, 3, bh - 4, '#d9c7a6');
    aRect(ctx, bx + bw - 3, by + 4, 3, bh - 4, '#cdb993');
    const top = by + 7, bottom = by + bh - 3;
    const fh = (bottom - top) / floors;
    for (let f = 0; f < floors; f++) {
      const fy = top + f * fh;
      if (f > 0) aRect(ctx, bx + 2, Math.round(fy) - 1, bw - 4, 1, '#cbb896');
      if (f === floors - 1) {
        // 一楼公共区大窗
        const gy = Math.round(fy) + 3, gh = Math.max(6, Math.round(fh) - 7);
        for (const wx of [bx + 8, bx + bw - 34]) {
          aRect(ctx, wx - 1, gy - 1, 28, gh + 2, '#fbf7ec');
          aRect(ctx, wx, gy, 26, gh, '#7ea6c5');
          aRect(ctx, wx, gy, 26, 2, '#b9d9ec');
          aRect(ctx, wx + 12, gy, 1, gh, '#f8f3e6');
        }
        continue;
      }
      const ww = 9, gapW = (bw - 6 - cols * ww) / (cols + 1);
      for (let c = 0; c < cols; c++) {
        const wx = Math.round(bx + 3 + gapW + c * (ww + gapW));
        const wy = Math.round(fy) + 3, wh = Math.max(5, Math.min(7, Math.round(fh) - 5));
        aRect(ctx, wx - 1, wy - 1, ww + 2, wh + 2, '#fbf7ea');
        aRect(ctx, wx, wy, ww, wh, f === 1 ? '#6b94b6' : '#7ea6c5');
        aRect(ctx, wx + 1, wy + 1, 3, 2, '#b9d9ec');
        aRect(ctx, wx + ww - 2, wy + 1, 1, wh - 2, '#e5f2fa');
        aRect(ctx, wx - 1, wy + wh + 1, ww + 2, 1, '#b29d7a');
      }
    }
    // 门厅
    const doorW = 24, dx = Math.round(bx + bw / 2 - doorW / 2), dy = by + bh - 17;
    aRect(ctx, dx - 5, dy - 5, doorW + 10, 4, '#f9f5e9');
    aRect(ctx, dx - 5, dy - 1, doorW + 10, 1, '#8f7b5d');
    aRect(ctx, dx, dy + 1, doorW, 15, '#543c2a');
    aRect(ctx, dx + 2, dy + 2, doorW - 4, 13, '#7ea6c5');
    aRect(ctx, dx + 2, dy + 2, doorW - 4, 2, '#b9d9ec');
    aRect(ctx, dx + doorW / 2 - 1, dy + 2, 2, 13, '#543c2a');
    aRect(ctx, dx + 4, dy + 9, 2, 1, '#f5e7c8'); aRect(ctx, dx + doorW - 6, dy + 9, 2, 1, '#f5e7c8');
    aRect(ctx, dx - 6, by + bh - 1, doorW + 12, 2, '#d7d1c2');
    aRect(ctx, dx - 9, by + bh + 1, doorW + 18, 2, '#c4bdab');
    // 门牌
    const sw = miniTextW(label, 1, 1) + 6, sx = Math.round(bx + bw / 2 - sw / 2);
    aRect(ctx, sx - 1, dy - 15, sw + 2, 9, '#1e3556');
    aRect(ctx, sx, dy - 14, sw, 7, '#24426b');
    drawMiniText(ctx, label, sx + 3, dy - 12, '#fef3c7', 1, 1);
    // 花槽
    aRect(ctx, bx + 4, by + bh - 4, 8, 2, '#4c8a45'); aRect(ctx, bx + bw - 12, by + bh - 4, 8, 2, '#4c8a45');
    aRect(ctx, bx + 5, by + bh - 5, 2, 1, '#f472b6'); aRect(ctx, bx + bw - 9, by + bh - 5, 2, 1, '#fde047');
  }

  /* 雄英主校舍：四座玻璃塔拼成 H 形，中间是横廊与 UA 入口 */
  function drawGlassTower(ctx, x, y, w, h, side) {
    aRect(ctx, x, y, w, h, '#e8eef2');
    aRect(ctx, x, y, w, 5, '#f6f9fb');
    aRect(ctx, x, y + 5, w, 2, '#8fa7b5');
    aRect(ctx, x, y, 2, h, '#f5f8fa'); aRect(ctx, x + w - 2, y, 2, h, '#c7d6de');
    for (let yy = y + 8, row = 0; yy < y + h - 12; yy += 5, row++) {
      aRect(ctx, x + 2, yy, w - 4, 4, row % 2 ? '#3f7ea5' : '#4a89ae');
      aRect(ctx, x + 2, yy + 4, w - 4, 1, '#bcd3df');
      if ((row + side) % 3 === 0) aRect(ctx, x + 8 + side * 26, yy + 1, 8, 2, '#8fc6e3');
      if ((row + side) % 4 === 2) aRect(ctx, x + 18 + side * 22, yy, 5, 3, '#6ba7c8');
    }
    for (let xx = x + 8; xx < x + w - 3; xx += 6) aRect(ctx, xx, y + 8, 1, h - 20, '#a7c5d6');
    aRect(ctx, x + 2, y + h - 11, w - 4, 9, '#274f6b');
    for (let xx = x + 6; xx < x + w - 4; xx += 6) aRect(ctx, xx, y + h - 11, 1, 9, '#7fa3b8');
    if (side === 0) {
      aRect(ctx, x + 12, y - 4, 1, 4, '#5d6f7c'); aRect(ctx, x + 12, y - 5, 1, 1, '#ef4444');
      aRect(ctx, x + w - 20, y - 3, 9, 3, '#b9c6ce'); aRect(ctx, x + w - 20, y - 3, 9, 1, '#e1e9ed');
    } else {
      aRect(ctx, x + w - 14, y - 4, 1, 4, '#5d6f7c'); aRect(ctx, x + w - 14, y - 5, 1, 1, '#ef4444');
      aRect(ctx, x + 10, y - 3, 11, 3, '#b9c6ce'); aRect(ctx, x + 10, y - 3, 11, 1, '#e1e9ed');
    }
  }
  function drawMainBuilding(ctx) {
    const x = 22 * 16, y = 1 * 16, w = 14 * 16, h = 6 * 16; // 352,16,224,96
    aRect(ctx, x, y, w, h, '#6a9a59');
    // 两座塔之间的内院：天空镂空处露出的树梢与草地
    const cx0 = x + 72, cw = 80; // 424..504
    aRect(ctx, x + 10, y + 2, w - 20, h - 4, '#78ad63');
    aRect(ctx, x + 10, y + 2, w - 20, 1, '#92c27c');
    // 楼前花坛
    for (const fx of [x + 18, x + 40, x + 124, x + 150, x + 180]) {
      aRect(ctx, fx, y + h - 11, 12, 3, '#4c8a45'); aRect(ctx, fx + 2, y + h - 12, 2, 1, '#f472b6'); aRect(ctx, fx + 7, y + h - 12, 2, 1, '#fde047');
    }
    const base = y + h - 10; // 102
    aRect(ctx, x + 8, base + 1, w - 16, 4, 'rgba(15,30,25,.30)');
    // 缺口里的树梢
    aRect(ctx, cx0 + 14, y + 12, 10, 8, '#2f7a3c'); aRect(ctx, cx0 + 16, y + 10, 6, 3, '#3f8b45'); aRect(ctx, cx0 + 17, y + 11, 2, 1, '#74c56a');
    aRect(ctx, cx0 + 56, y + 15, 10, 7, '#2a6f38'); aRect(ctx, cx0 + 58, y + 13, 6, 3, '#3f8b45'); aRect(ctx, cx0 + 59, y + 14, 2, 1, '#62b35d');
    // 左右玻璃塔（各 62 宽，顶端对齐，底端落地）
    const ty = y + 4, th = base - ty;
    drawGlassTower(ctx, x + 10, ty, 62, th, 0);
    drawGlassTower(ctx, x + w - 72, ty, 62, th, 1);
    // 中间 H 横廊：比双塔矮一截
    const cy0 = y + 30, chh = base - cy0; // 46..102, 56 高
    aRect(ctx, cx0 + 1, cy0 + 2, cw, chh, 'rgba(15,30,25,.22)');
    aRect(ctx, cx0, cy0, cw, chh, '#dfe8ed');
    aRect(ctx, cx0, cy0, cw, 4, '#f5f8fa');
    aRect(ctx, cx0, cy0 + 4, cw, 1, '#a4bac7');
    aRect(ctx, cx0 + 3, cy0 + 7, cw - 6, chh - 25, '#3c7398');
    for (let yy = cy0 + 7; yy < cy0 + chh - 19; yy += 4) aRect(ctx, cx0 + 3, yy, cw - 6, 1, '#9fc0d5');
    for (let xx = cx0 + 8; xx < cx0 + cw - 3; xx += 6) aRect(ctx, xx, cy0 + 7, 1, chh - 25, '#b9d2e0');
    aRect(ctx, cx0 + 10, cy0 + 9, 14, 5, '#8ec7e3'); aRect(ctx, cx0 + 48, cy0 + 18, 20, 4, '#72b1d2');
    // 入口玻璃厅
    const ey = base - 22;
    aRect(ctx, cx0 + 2, ey, cw - 4, 18, '#244b66');
    aRect(ctx, cx0 + 4, ey + 2, cw - 8, 16, '#5c96bb');
    for (let xx = cx0 + 4; xx <= cx0 + cw - 4; xx += 8) aRect(ctx, xx, ey + 2, 1, 16, '#e7f0f5');
    aRect(ctx, cx0 + cw / 2 - 1, ey + 2, 2, 16, '#f5f9fb');
    aRect(ctx, cx0 + cw / 2 - 10, ey + 8, 20, 1, '#cfe2ed');
    // 雨棚与红白 UA 大招牌
    aRect(ctx, cx0 - 4, ey - 3, cw + 8, 3, '#f2f5f6');
    aRect(ctx, cx0 - 4, ey, cw + 8, 1, '#8fa6b4');
    aRect(ctx, cx0 + cw / 2 - 17, cy0 + 18, 34, 14, '#b91c1c');
    aRect(ctx, cx0 + cw / 2 - 16, cy0 + 19, 32, 12, '#fbf8ef');
    drawMiniText(ctx, 'UA', cx0 + cw / 2 - 7, cy0 + 22, '#b91c1c', 2, 1);
    // 台阶
    aRect(ctx, cx0 + 12, base, cw - 24, 3, '#e3e6e6');
    aRect(ctx, cx0 + 8, base + 3, cw - 16, 3, '#cfd5d8');
    aRect(ctx, cx0 + 4, base + 6, cw - 8, 3, '#bcc4c9');
  }

  /* 南校门：石砌门墙 + 敞开的铁门 + UA 校徽 */
  function drawCampusGate(ctx) {
    const x = 17 * 16, y = 21 * 16; // 272,336
    const wall = (wx) => {
      aRect(ctx, wx, y + 4, 32, 44, '#cfc4ab');
      aRect(ctx, wx, y + 4, 32, 4, '#e9e0cc');
      aRect(ctx, wx, y + 4, 2, 44, '#b3a78c'); aRect(ctx, wx + 30, y + 4, 2, 44, '#9e9278');
      for (let yy = y + 12; yy < y + 48; yy += 8) aRect(ctx, wx + 2, yy, 28, 1, '#b8ad93');
      for (let yy = y + 8, k = 0; yy < y + 46; yy += 8, k++) for (let xx = wx + (k % 2 ? 9 : 4); xx < wx + 30; xx += 11) aRect(ctx, xx, yy, 1, 7, '#b8ad93');
      aRect(ctx, wx - 1, y + 1, 34, 4, '#8f8878'); aRect(ctx, wx - 1, y + 1, 34, 1, '#d8d1bf');
      aRect(ctx, wx + 14, y - 3, 4, 4, '#fde68a'); aRect(ctx, wx + 15, y - 2, 2, 2, '#fffbeb');
    };
    wall(x); wall(x + 64);
    // 两侧门墙上的红底 UA 圆徽
    for (const cx of [x + 16, x + 80]) {
      const cy = y + 20;
      fillEllipse(ctx, cx, cy, 10, 10, '#f1ece0');
      fillEllipse(ctx, cx, cy, 9, 9, '#b91c1c');
      drawMiniText(ctx, 'UA', cx - 3, cy - 2, '#fff7e6', 1, 1);
    }
    // 两扇向内拉开的铁门
    for (const gx of [x + 31, x + 60]) {
      aRect(ctx, gx, y + 18, 5, 2, '#3f4f60'); aRect(ctx, gx, y + 28, 5, 2, '#3f4f60');
      for (let k = 0; k < 3; k++) aRect(ctx, gx + 1 + k * 2, y + 16, 1, 18, '#3f4f60');
      aRect(ctx, gx + 2, y + 15, 1, 2, '#facc15');
    }
    // 细门楣横梁（不挡门洞）
    aRect(ctx, x + 12, y + 3, 72, 8, '#e6dcc6');
    aRect(ctx, x + 12, y + 3, 72, 2, '#f7f1e2');
    aRect(ctx, x + 12, y + 11, 72, 1, '#948b76');
    drawMiniText(ctx, 'UA', x + 46, y + 4, '#b91c1c', 1, 1);
    aRect(ctx, x + 28, y + 5, 12, 2, '#b91c1c'); aRect(ctx, x + 56, y + 5, 12, 2, '#b91c1c');
    // 门洞地面斑马线
    for (let i = 0; i < 3; i++) aRect(ctx, x + 35, y + 22 + i * 8, 26, 3, 'rgba(248,250,252,.42)');
  }

  /* 雄英体育场：看台、跑道、草坪、校庆横幅 */
  function drawStadium(ctx) {
    const x = 25 * 16, y = 13 * 16, w = 13 * 16, h = 8 * 16; // 400,208,208,128
    aRect(ctx, x, y, w, h, '#d6cfbc');
    for (let xx = x; xx <= x + w; xx += 16) aRect(ctx, xx, y, 1, h, 'rgba(120,110,90,.16)');
    for (let yy = y; yy <= y + h; yy += 16) aRect(ctx, x, yy, w, 1, 'rgba(120,110,90,.16)');
    const cx = x + w / 2, cy = y + h / 2 + 2; // 504, 274
    fillEllipse(ctx, cx, cy + 4, 102, 58, 'rgba(20,30,25,.28)');
    fillEllipse(ctx, cx, cy, 101, 59, '#33434f');
    fillEllipse(ctx, cx, cy - 1, 98, 56, '#5d7284');
    fillEllipse(ctx, cx, cy, 93, 52, '#8094a7');
    fillEllipse(ctx, cx, cy + 1, 87, 47, '#6a7d90');
    // 看台彩色观众点阵
    const crowd = ['#f8fafc', '#fbbf24', '#f97316', '#38bdf8', '#f87171', '#a78bfa', '#34d399'];
    for (const r of ellipseRows(cx, cy + 1, 89, 49)) {
      const band = Math.abs(r.y - (cy + 1));
      if (band < 40 || band > 47) continue;
      for (let xx = r.x0 + 2; xx < r.x1 - 1; xx += 4) aRect(ctx, xx, r.y, 1, 1, crowd[(xx * 7 + r.y * 13) % crowd.length]);
    }
    // 跑道
    fillEllipse(ctx, cx, cy + 1, 76, 39, '#f1e4da');
    fillEllipse(ctx, cx, cy + 1, 74, 37, '#c75b43');
    ringEllipse(ctx, cx, cy + 1, 68, 32, 1, '#f4dfd2');
    ringEllipse(ctx, cx, cy + 1, 62, 28, 1, '#f4dfd2');
    // 内场条纹草坪
    for (const r of ellipseRows(cx, cy + 1, 56, 25)) {
      aRect(ctx, r.x0, r.y, r.x1 - r.x0 + 1, 1, (Math.floor((r.y - (cy - 24)) / 4) % 2) ? '#63ae58' : '#57a14f');
    }
    // 球场白线：中线 + 中心舞台（体育祭 1v1 擂台）
    aRect(ctx, cx, cy - 22, 1, 46, 'rgba(238,247,233,.85)');
    aRect(ctx, cx - 50, cy + 1, 100, 1, 'rgba(238,247,233,.45)');
    fillEllipse(ctx, cx, cy + 1, 16, 8, '#eef3ea');
    fillEllipse(ctx, cx, cy + 1, 14, 7, '#c9c2ae');
    fillEllipse(ctx, cx, cy + 1, 10, 5, '#d9d3c2');
    aRect(ctx, cx - 2, cy, 4, 1, '#b91c1c'); aRect(ctx, cx, cy - 1, 1, 3, '#b91c1c');
    // 西侧入口和红毯
    aRect(ctx, x + 2, 262, 22, 3, '#f3f6f8'); aRect(ctx, x + 2, 265, 22, 1, '#8d9aa6');
    aRect(ctx, x, 266, 14, 18, '#d9e0e6'); aRect(ctx, x + 2, 268, 10, 16, '#26465e');
    for (let i = 0; i < 4; i++) aRect(ctx, x + 4 + i * 3, 268, 1, 16, '#7fa9c4');
    aRect(ctx, x - 1, 274, 4, 4, '#c0392b');
    // 顶部记分牌
    aRect(ctx, cx - 29, y + 1, 58, 12, '#102a43');
    aRect(ctx, cx - 28, y + 2, 56, 10, '#163a5c');
    aRect(ctx, cx - 26, y + 4, 8, 6, '#f8f4e8'); drawMiniText(ctx, 'UA', cx - 25, y + 3, '#b91c1c', 1, 0);
    drawMiniText(ctx, 'SPORTS', cx - 14, y + 5, '#fde68a', 1, 1);
    aRect(ctx, cx - 26, y + 12, 52, 1, '#0a1a2b');
    // 四角照明灯
    for (const [lx, ly] of [[x + 6, y + 8], [x + w - 12, y + 8], [x + 6, y + h - 16], [x + w - 12, y + h - 16]]) {
      aRect(ctx, lx + 2, ly + 3, 2, 12, '#4b5563');
      aRect(ctx, lx - 1, ly, 8, 4, '#334155'); aRect(ctx, lx, ly + 1, 6, 2, '#fde68a'); aRect(ctx, lx + 1, ly + 1, 2, 1, '#fffbeb');
    }
  }

  /* 运动场γ：混凝土地、集装箱、水泥管、障碍矮墙与警示条 */
  function drawContainer(ctx, x, y, w, h, color) {
    aRect(ctx, x + 1, y + 1, w, h, 'rgba(0,0,0,.25)');
    aRect(ctx, x, y, w, h, color);
    aRect(ctx, x, y, w, 2, 'rgba(255,255,255,.28)');
    aRect(ctx, x, y + h - 2, w, 2, 'rgba(0,0,0,.28)');
    aRect(ctx, x + 1, y + 2, 1, h - 4, 'rgba(255,255,255,.22)');
    aRect(ctx, x + w - 2, y + 2, 1, h - 4, 'rgba(0,0,0,.22)');
    for (let xx = x + 4; xx < x + w - 3; xx += 4) aRect(ctx, xx, y + 2, 1, h - 4, 'rgba(0,0,0,.18)');
  }
  function drawTrainingGround(ctx) {
    const x = 3 * 16, y = 15 * 16, w = 6 * 16, h = 4 * 16; // 48,240,96,64
    aRect(ctx, x, y, w, h, '#8e959d');
    for (let xx = x + 16; xx < x + w; xx += 16) aRect(ctx, xx, y, 1, h, '#7c848c');
    for (let yy = y + 16; yy < y + h; yy += 16) aRect(ctx, x, yy, w, 1, '#7c848c');
    for (let xx = x + 2; xx < x + w - 2; xx += 8) { aRect(ctx, xx, y + 1, 4, 2, '#facc15'); aRect(ctx, xx + 4, y + 1, 4, 2, '#1f2937'); aRect(ctx, xx, y + h - 3, 4, 2, '#facc15'); aRect(ctx, xx + 4, y + h - 3, 4, 2, '#1f2937'); }
    aRect(ctx, x, y, 2, h, '#4b5563'); aRect(ctx, x + w - 2, y, 2, h, '#4b5563');
    aRect(ctx, x + 6, y + 26, w - 12, 1, '#d7dde3'); aRect(ctx, x + w / 2, y + 8, 1, h - 16, '#d7dde3');
    drawContainer(ctx, x + 8, y + 13, 26, 11, '#c05643');
    drawContainer(ctx, x + 54, y + 31, 28, 12, '#3f6ea8');
    for (const [px, py] of [[x + 39, y + 11], [x + 45, y + 10], [x + 51, y + 11]]) { aRect(ctx, px, py, 6, 6, '#aab2ba'); aRect(ctx, px + 1, py + 1, 4, 2, '#d4dae0'); aRect(ctx, px + 2, py + 4, 2, 1, '#6f7880'); }
    aRect(ctx, x + 12, y + 36, 20, 3, '#d9dde1'); aRect(ctx, x + 12, y + 36, 20, 1, '#f3f5f7'); aRect(ctx, x + 14, y + 39, 2, 5, '#6b7280'); aRect(ctx, x + 28, y + 39, 2, 5, '#6b7280');
    aRect(ctx, x + 74, y + 14, 8, 8, '#2f3338'); aRect(ctx, x + 75, y + 15, 6, 2, '#5a6068'); aRect(ctx, x + 78, y + 17, 2, 4, '#1e2126');
    aRect(ctx, x + 66, y + 23, 5, 7, '#e07a2f'); aRect(ctx, x + 66, y + 24, 5, 1, '#f7b267'); aRect(ctx, x + 75, y + 23, 5, 7, '#e07a2f');
    drawContainer(ctx, x + 5, y + 43, 12, 10, '#a07c4d');
    drawContainer(ctx, x + 18, y + 47, 10, 9, '#8f6d42');
    for (const [tx, ty] of [[x + 31, y + 48], [x + 40, y + 48], [x + 35, y + 54]]) { aRect(ctx, tx, ty, 8, 8, '#2f3338'); aRect(ctx, tx + 1, ty + 1, 6, 2, '#5a6068'); aRect(ctx, tx + 3, ty + 3, 2, 3, '#1e2126'); }
    for (let k = 0; k < 4; k++) aRect(ctx, x + 8 + k * 8, y + 56, 5, 2, '#facc15');
    aRect(ctx, x + 28, y - 1, 40, 9, '#e8edf1'); aRect(ctx, x + 29, y, 38, 7, '#ffffff');
    drawMiniText(ctx, 'GAMMA', x + 28 + Math.round((40 - miniTextW('GAMMA', 1, 1)) / 2), y + 1, '#b91c1c', 1, 1);
    aRect(ctx, x + 88, y + 4, 2, 10, '#374151'); aRect(ctx, x + 84, y + 2, 8, 4, '#fde68a'); aRect(ctx, x + 86, y + 3, 4, 1, '#fffbeb');
  }

  /* 校训碑（Plus Ultra） */
  function drawPlaque(ctx) {
    const cx = 21 * 16 + 8;
    aRect(ctx, cx - 10, 126, 20, 4, 'rgba(15,25,20,.25)');
    aRect(ctx, cx - 9, 123, 18, 4, '#b8ae97');
    aRect(ctx, cx - 7, 104, 14, 20, '#d9d2c0');
    aRect(ctx, cx - 7, 104, 2, 20, '#f1ebdc'); aRect(ctx, cx + 5, 104, 2, 20, '#a69c84');
    aRect(ctx, cx - 8, 102, 16, 3, '#8e8573'); aRect(ctx, cx - 8, 102, 16, 1, '#cfc7b5');
    fillEllipse(ctx, cx, 110, 4, 4, '#b91c1c');
    drawMiniText(ctx, 'UA', cx - 4, 115, '#b91c1c', 1, 0);
    aRect(ctx, cx - 5, 121, 10, 1, '#7c7361');
    aRect(ctx, cx - 13, 126, 3, 2, '#3f8b45'); aRect(ctx, cx + 10, 126, 3, 2, '#3f8b45');
    aRect(ctx, cx - 13, 125, 1, 1, '#f472b6'); aRect(ctx, cx + 12, 125, 1, 1, '#fde047');
  }

  /* 林间小池塘 */
  function drawPond(ctx) {
    const x = 15 * 16, y = 17 * 16, w = 3 * 16, h = 2 * 16;
    aRect(ctx, x, y, w, h, '#7cbf5d');
    const cx = x + w / 2, cy = y + h / 2;
    fillEllipse(ctx, cx, cy, 24, 15, '#c9b789');
    fillEllipse(ctx, cx, cy, 22, 13, '#3f88c2');
    fillEllipse(ctx, cx, cy - 1, 19, 10, '#4b9bd6');
    fillEllipse(ctx, cx - 2, cy - 2, 13, 6, '#5aa9de');
    aRect(ctx, cx - 10, cy - 3, 8, 1, '#a6d8f4'); aRect(ctx, cx + 2, cy + 3, 9, 1, '#2f78b0'); aRect(ctx, cx - 2, cy + 6, 5, 1, '#8cc9ea');
    aRect(ctx, cx - 10, cy + 1, 4, 2, '#3f8b45'); aRect(ctx, cx - 9, cy, 2, 1, '#6fc06a');
    aRect(ctx, cx + 6, cy - 5, 4, 2, '#3f8b45'); aRect(ctx, cx + 7, cy - 6, 2, 1, '#6fc06a');
    for (const rx of [x + 4, x + 8, x + w - 9]) { aRect(ctx, rx, cy - 10, 1, 8, '#3a7a42'); aRect(ctx, rx, cy - 11, 1, 2, '#7cc46b'); aRect(ctx, rx + 2, cy - 8, 1, 6, '#4a8f4c'); }
    aRect(ctx, cx - 16, cy + 8, 3, 2, '#9da5ad'); aRect(ctx, cx + 13, cy - 9, 3, 2, '#8f979f'); aRect(ctx, cx + 18, cy + 4, 2, 2, '#aab2ba');
  }

  /* 校园小装饰：花丛、长椅、石墩（纯装饰，不改变碰撞） */
  function drawCampusDecor(ctx) {
    const dots = [
      [2 * 16 + 3, 7 * 16 + 5, '#f472b6'], [11 * 16 + 6, 6 * 16 + 9, '#fde047'], [17 * 16 + 8, 6 * 16 + 4, '#f8fafc'],
      [12 * 16 + 4, 8 * 16 + 10, '#f472b6'], [27 * 16 + 5, 11 * 16 + 4, '#f8fafc'], [35 * 16 + 7, 11 * 16 + 9, '#fde047'],
      [25 * 16 + 6, 12 * 16 + 8, '#fb923c'], [8 * 16 + 5, 19 * 16 + 6, '#f472b6'], [16 * 16 + 6, 21 * 16 + 5, '#f8fafc'],
      [22 * 16 + 7, 12 * 16 + 5, '#fde047'], [30 * 16 + 9, 22 * 16 + 7, '#f472b6'], [37 * 16 + 5, 21 * 16 + 5, '#fde047']
    ];
    for (const [fx, fy, fc] of dots) { aRect(ctx, fx, fy, 2, 2, fc); aRect(ctx, fx, fy + 2, 1, 2, '#3a7a42'); }
    // 主大道两侧长椅
    for (const bx of [5 * 16 + 4, 10 * 16 + 4, 28 * 16 + 4, 33 * 16 + 4]) {
      aRect(ctx, bx, 8 * 16 + 11, 10, 2, '#8a5a33'); aRect(ctx, bx, 8 * 16 + 11, 10, 1, '#b9814f');
      aRect(ctx, bx + 1, 8 * 16 + 13, 1, 2, '#4b3524'); aRect(ctx, bx + 8, 8 * 16 + 13, 1, 2, '#4b3524');
    }
  }

  function drawCampusArt(ctx) {
    drawDorm(ctx, 3, 1, 9, 5, '1-A', 5, 6);
    drawDorm(ctx, 14, 2, 5, 3, '1-B', 4, 4);
    drawMainBuilding(ctx);
    drawPlaque(ctx);
    drawPond(ctx);
    drawTrainingGround(ctx);
    drawStadium(ctx);
    drawCampusGate(ctx);
    drawCampusDecor(ctx);
  }

  function drawMapCanvas(cv) {
    const ctx = cv.getContext('2d'); if (!ctx) return;
    if (cv.width !== MAP_PX_W) cv.width = MAP_PX_W;
    if (cv.height !== MAP_PX_H) cv.height = MAP_PX_H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const ch = tileAt(x, y);
      let variant = (x * 3 + y * 5) % 2;
      if (ch === 'G') variant = x % 2;
      else if (ch === 'T' || ch === 'g' || ch === 'F') variant = (x * 5 + y * 7) % 3;
      ctx.drawImage(tileCanvas(ch, variant), x * 16, y * 16);
    }
    drawCampusArt(ctx);
  }

  function ensureNpcRuntime() {
    if (!npcRuntime) npcRuntime = {};
    TRAINERS.forEach((t) => {
      if (!t.mapPos) return;
      if (!npcRuntime[t.id]) npcRuntime[t.id] = { x: t.mapPos.x, y: t.mapPos.y, homeX: t.mapPos.x, homeY: t.mapPos.y, dir: 'down', frame: 0 };
    });
  }
  function npcSpriteSrc(t, dir, frame) {
    const base = (t.pixelImg || ('mha/pixel/trainer_' + t.id)).replace(/\.svg$/, '');
    return `${base}_${dir}_${frame}.svg`;
  }
  function playerSpriteSrc(dir, frame) { return `mha/pixel/player_${dir}_${frame}.svg`; }
  function entityAt(m, x, y) {
    if (m && m.wilds && m.wilds.some((w) => w.x === x && w.y === y)) return true;
    if (npcRuntime) {
      for (const id of Object.keys(npcRuntime)) { const r = npcRuntime[id]; if (r.x === x && r.y === y) return true; }
    }
    if (EASTER_NPCS.some((e) => e.mapPos && e.mapPos.x === x && e.mapPos.y === y)) return true;
    if (LANDMARKS.some((l) => l.x === x && l.y === y)) return true;
    if (m && m.pickups && Array.isArray(m.pickups.list) && m.pickups.list.some((p) => p.x === x && p.y === y)) return true;
    return false;
  }
  function trainerAt(exceptId, x, y) {
    if (EASTER_NPCS.some((e) => e.mapPos && e.mapPos.x === x && e.mapPos.y === y)) return true;
    if (!npcRuntime) return false;
    return Object.keys(npcRuntime).some((id) => id !== exceptId && npcRuntime[id].x === x && npcRuntime[id].y === y);
  }
  function saveMapSoon() {
    if (mapSaveTimer) clearTimeout(mapSaveTimer);
    mapSaveTimer = setTimeout(() => { mapSaveTimer = null; try { save(); } catch (e) {} }, 350);
  }
  function updateMapHud() {
    if (!mapRuntime) return;
    const m = ensure(st()); if (!m) return;
    const z = zoneDef(zoneOfPlayer(m));
    const hz = document.getElementById('mha-hud-zone');
    if (hz) hz.textContent = `${z.emoji} ${z.name}`;
    const hs = document.getElementById('mha-head-sub');
    if (hs) hs.textContent = `${z.emoji} ${z.name} · ${timeLabel(st().clock)} · 图鉴 ${caughtCount(m)}/${Object.keys(SPECIES).length}`;
  }
  const MAP_SPEED = 172; // 像素/秒（32px 一格，约 5.4 格/秒）
  function updateCamera() {
    if (!mapRuntime || !mapRuntime.viewport) return;
    const vw = mapRuntime.viewport.clientWidth, vh = mapRuntime.viewport.clientHeight;
    if (!vw || !vh) return;
    const px = mapRuntime.rx == null ? 0 : mapRuntime.rx;
    const py = mapRuntime.ry == null ? 0 : mapRuntime.ry;
    const camX = clamp(px + TILE / 2 - vw / 2, 0, Math.max(0, MAP_PX_W - vw));
    const camY = clamp(py + TILE / 2 - vh / 2, 0, Math.max(0, MAP_PX_H - vh));
    mapRuntime.camX = camX; mapRuntime.camY = camY;
    mapRuntime.world.style.transform = `translate3d(${-camX}px, ${-camY}px, 0)`;
  }
  function positionEntity(el, x, y) {
    if (!el) return;
    el.style.transform = `translate3d(${x * TILE}px, ${y * TILE}px, 0)`;
    el.style.zIndex = String(20 + y);
  }
  function setPlayerFrame(frame) {
    if (!mapRuntime || !mapRuntime.playerEl) return;
    const f = frame ? 1 : 0;
    if (mapRuntime.playerFrame === f) return;
    mapRuntime.playerFrame = f;
    const m = ensure(st()); if (!m) return;
    const im = mapRuntime.playerEl.querySelector('img');
    if (im) im.src = playerSpriteSrc(m.map.dir, f);
  }
  function drawPlayerAt(rx, ry) {
    if (!mapRuntime || !mapRuntime.playerEl) return;
    mapRuntime.rx = rx; mapRuntime.ry = ry;
    mapRuntime.playerEl.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    mapRuntime.playerEl.style.zIndex = String(20 + Math.floor((ry + TILE / 2) / TILE));
    updateCamera();
  }
  function refreshPlayerDom(frame) {
    if (!mapRuntime) return;
    const m = ensure(st()); if (!m) return;
    if (!mapRuntime.step) drawPlayerAt(m.map.x * TILE, m.map.y * TILE);
    setPlayerFrame(frame || 0);
    updateCamera(); updateMapHud();
  }
  function refreshNpcDom(id) {
    if (!mapRuntime || !npcRuntime || !npcRuntime[id]) return;
    const t = TRAINERS.find((x) => x.id === id); const r = npcRuntime[id]; const el = mapRuntime.npcEls[id];
    if (!t || !r || !el) return;
    positionEntity(el, r.x, r.y);
    const im = el.querySelector('img'); if (im) im.src = npcSpriteSrc(t, r.dir, r.frame);
  }
  function stopMap() {
    if (mapRuntime) {
      if (mapRuntime.rafId) cancelAnimationFrame(mapRuntime.rafId);
      if (mapRuntime.npcTimer) clearInterval(mapRuntime.npcTimer);
      mapRuntime = null;
    }
  }
  function mountMap() {
    stopMap();
    const m = ensure(st()); if (!m) return;
    const viewport = document.getElementById('mha-map-viewport');
    const world = document.getElementById('mha-map-world');
    const entities = document.getElementById('mha-map-entities');
    const cv = document.getElementById('mha-map-canvas');
    if (!viewport || !world || !entities || !cv) return;
    drawMapCanvas(cv);
    ensureNpcRuntime();
    const wilds = (m.wilds || []).filter((w) => SPECIES[w.sp]);
    const trainers = TRAINERS.filter((t) => t.mapPos && npcRuntime[t.id]);
    entities.innerHTML = `
      <div class="mha-entity mha-entity-player" id="mha-player-sprite"><img class="mha-art mha-pixel-img" src="${playerSpriteSrc(m.map.dir, 0)}" alt="你" draggable="false"></div>
      ${wilds.map((w) => `<button class="mha-entity mha-entity-wild ${w.boss ? 'boss' : ''} ${m.wild && m.wild.id === w.id ? 'selected' : ''}" data-mha-action="wild-tap" data-id="${esc(w.id)}" style="transform:translate(${w.x * TILE}px,${w.y * TILE}px)">${pixelImgOf(w.sp, 'mha-entity-img')}<span class="mha-entity-tag">${w.boss ? '👑头目 ' : ''}Lv.${w.lvl}</span></button>`).join('')}
      ${trainers.map((t) => `<button class="mha-entity mha-entity-trainer" data-mha-action="trainer-tap" data-id="${esc(t.id)}">${`<img class="mha-art mha-pixel-img" src="${npcSpriteSrc(t, npcRuntime[t.id].dir, npcRuntime[t.id].frame)}" alt="${esc(t.name)}" draggable="false">`}<span class="mha-entity-tag">${esc(t.name)}</span></button>`).join('')}
      ${EASTER_NPCS.map((e) => `<button class="mha-entity mha-entity-easter" data-mha-action="easter-tap" data-id="${esc(e.id)}" style="transform:translate(${e.mapPos.x * TILE}px,${e.mapPos.y * TILE}px)"><img class="mha-art mha-pixel-img" src="${esc(e.pixelImg)}" alt="${esc(e.name)}" draggable="false"><span class="mha-entity-tag">${esc(e.name)}</span></button>`).join('')}
      ${LANDMARKS.map((l) => `<button class="mha-entity mha-entity-landmark" data-mha-action="landmark-tap" data-id="${esc(l.id)}" style="transform:translate(${l.x * TILE}px,${l.y * TILE}px)"><span class="mha-entity-icon">${l.icon}</span></button>`).join('')}
      ${(m.pickups.list || []).map((p) => { const lb = pickupLabel(p); return `<button class="mha-entity mha-entity-pickup" data-mha-action="pickup-tap" data-id="${esc(p.id)}" style="transform:translate(${p.x * TILE}px,${p.y * TILE}px)"><span class="mha-entity-icon">${lb.emoji}</span></button>`; }).join('')}
    `;
    const playerEl = entities.querySelector('.mha-entity-player');
    const npcEls = {};
    trainers.forEach((t) => { npcEls[t.id] = entities.querySelector(`.mha-entity-trainer[data-id="${t.id}"]`); });
    mapRuntime = {
      m, viewport, world, entities, playerEl, npcEls, camX: 0, camY: 0,
      rx: m.map.x * TILE, ry: m.map.y * TILE, playerFrame: 0,
      step: null, path: [], holdDir: null, kbDir: null, rafId: null, lastTs: 0, animDist: 0,
      npcTimer: null, lastZone: zoneOfPlayer(m)
    };
    refreshPlayerDom(0);
    trainers.forEach((t) => refreshNpcDom(t.id));
    mapRuntime.npcTimer = setInterval(tickNpcs, 820);
    if (m.wild) { const el = entities.querySelector(`.mha-entity-wild[data-id="${m.wild.id}"]`); if (el) el.classList.add('selected'); }
  }
  function tickNpcs() {
    if (!mapRuntime || !npcRuntime) return;
    if (ui.sheet || (mapRuntime.m && mapRuntime.m.wild) || busy || battle) return;
    const m = ensure(st()); if (!m) return;
    const dirs = ['down', 'up', 'left', 'right'];
    TRAINERS.forEach((t) => {
      if (!t.mapPos) return;
      const r = npcRuntime[t.id]; if (!r) return;
      if (Math.random() < 0.42) return; // 停一停
      const dir = pick(dirs); const d = DIRS[dir];
      const nx = r.x + d.dx, ny = r.y + d.dy;
      const dist = Math.abs(nx - r.homeX) + Math.abs(ny - r.homeY);
      if (dist <= 2 && walkable(nx, ny) && !(nx === m.map.x && ny === m.map.y) && !trainerAt(t.id, nx, ny) && !(m.wilds || []).some((w) => w.x === nx && w.y === ny)) {
        r.x = nx; r.y = ny; r.dir = dir; r.frame = 1; refreshNpcDom(t.id);
        setTimeout(() => { if (npcRuntime && npcRuntime[t.id] && mapRuntime) { npcRuntime[t.id].frame = 0; refreshNpcDom(t.id); } }, 240);
      } else {
        r.dir = dir; r.frame = 0; refreshNpcDom(t.id);
      }
    });
  }
  function mapInputBlocked() {
    const m = ensure(st());
    return !mapRuntime || !m || ui.sheet || m.wild || busy || battle || (ui.chatBusy === true);
  }
  function facePlayer(dir) {
    const m = ensure(st()); if (!m) return;
    if (m.map.dir !== dir) { m.map.dir = dir; saveMapSoon(); }
  }
  function ensureMapLoop() {
    if (!mapRuntime || mapRuntime.rafId) return;
    mapRuntime.lastTs = 0;
    mapRuntime.rafId = requestAnimationFrame(mapFrame);
  }
  function stopPath() {
    if (!mapRuntime) return;
    mapRuntime.path = [];
  }
  function tryStartStep(rt, dir, pathStep) {
    const m = ensure(st()); if (!m) return false;
    const d = DIRS[dir]; if (!d) return false;
    const nx = m.map.x + d.dx, ny = m.map.y + d.dy;
    if (!walkable(nx, ny) || entityAt(m, nx, ny)) {
      if (pathStep) rt.path = [];
      return false;
    }
    facePlayer(dir);
    rt.step = { fx: m.map.x, fy: m.map.y, tx: nx, ty: ny, dist: 0, pathStep: !!pathStep };
    return true;
  }
  function nextStepInput(rt, m) {
    if (rt.holdDir) return { dir: rt.holdDir, pathStep: false };
    if (rt.kbDir) return { dir: rt.kbDir, pathStep: false };
    if (rt.path.length) {
      const n = rt.path[0];
      const dx = n.x - m.map.x, dy = n.y - m.map.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1) { rt.path = []; return null; }
      const dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
      return { dir, pathStep: true };
    }
    return null;
  }
  function mapFrame(ts) {
    const rt = mapRuntime; if (!rt) return;
    rt.rafId = null;
    if (!rt.lastTs) rt.lastTs = ts;
    let budget = Math.min(0.05, Math.max(0, (ts - rt.lastTs) / 1000));
    rt.lastTs = ts;
    let guard = 0;
    while (budget > 0.00001 && guard++ < 8) {
      if (!rt.step) {
        if (mapInputBlocked()) break;
        const m = ensure(st()); if (!m) break;
        const nd = nextStepInput(rt, m);
        if (!nd) break;
        if (!tryStartStep(rt, nd.dir, nd.pathStep)) break;
      }
      const sp = rt.step;
      const remain = TILE - sp.dist;
      const move = Math.min(remain, MAP_SPEED * budget);
      sp.dist += move;
      budget -= move / MAP_SPEED;
      rt.animDist += move;
      const f = sp.dist / TILE;
      drawPlayerAt((sp.fx + (sp.tx - sp.fx) * f) * TILE, (sp.fy + (sp.ty - sp.fy) * f) * TILE);
      setPlayerFrame(sp.dist >= TILE - 0.0001 ? 0 : (Math.floor(rt.animDist / 14) % 2));
      if (sp.dist >= TILE - 0.0001) {
        const m = ensure(st());
        m.map.x = sp.tx; m.map.y = sp.ty;
        if (sp.pathStep && rt.path.length && rt.path[0].x === sp.tx && rt.path[0].y === sp.ty) rt.path.shift();
        rt.step = null;
        saveMapSoon();
        updateMapHud();
      }
    }
    if (rt.step || rt.path.length || rt.holdDir || rt.kbDir) {
      rt.rafId = requestAnimationFrame(mapFrame);
    } else {
      rt.lastTs = 0;
      setPlayerFrame(0);
      updateMapHud();
      try { save(); } catch (e) {}
    }
  }
  function stepPlayer(dir) {
    if (!mapRuntime) return false;
    const m = ensure(st()); if (!m) return false;
    mapRuntime.path = [];
    mapRuntime.kbDir = dir;
    ensureMapLoop();
    return true;
  }
  function bfsPath(sx, sy, tx, ty) {
    if (!walkable(tx, ty) || (sx === tx && sy === ty)) return [];
    const key = (x, y) => y * MAP_W + x;
    const prev = new Int32Array(MAP_W * MAP_H).fill(-1);
    const seen = new Uint8Array(MAP_W * MAP_H);
    const q = [[sx, sy]]; seen[key(sx, sy)] = 1;
    let head = 0;
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    while (head < q.length) {
      const [x, y] = q[head++];
      if (x === tx && y === ty) break;
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const k = key(nx, ny);
        if (seen[k] || !walkable(nx, ny)) continue;
        seen[k] = 1; prev[k] = key(x, y); q.push([nx, ny]);
      }
    }
    const endK = key(tx, ty); if (!seen[endK]) return [];
    const path = []; let cur = endK;
    while (cur !== key(sx, sy)) {
      if (cur < 0) return [];
      path.push({ x: cur % MAP_W, y: Math.floor(cur / MAP_W) });
      cur = prev[cur];
    }
    path.reverse();
    return path;
  }
  function startPath(tx, ty) {
    if (mapInputBlocked() || !mapRuntime) return;
    const m = ensure(st()); if (!m) return;
    const rt = mapRuntime;
    const sx = rt.step ? rt.step.tx : m.map.x;
    const sy = rt.step ? rt.step.ty : m.map.y;
    rt.holdDir = null; rt.kbDir = null;
    rt.path = bfsPath(sx, sy, tx, ty);
    if (!rt.path.length) return;
    ensureMapLoop();
  }
  function handleMapTap(e) {
    if (!mapRuntime || mapInputBlocked()) return;
    if (e.target.closest('.mha-entity, .mha-map-dpad, .mha-wild-card, .mha-map-hud, .mha-map-hint')) return;
    const vp = mapRuntime.viewport; const rect = vp.getBoundingClientRect();
    const tx = Math.floor((e.clientX - rect.left + mapRuntime.camX) / TILE);
    const ty = Math.floor((e.clientY - rect.top + mapRuntime.camY) / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;
    startPath(tx, ty);
  }
  function beginHold(dir) {
    if (mapInputBlocked() || !mapRuntime) return;
    mapRuntime.path = [];
    mapRuntime.holdDir = dir;
    ensureMapLoop();
  }
  function endHold() {
    if (!mapRuntime) return;
    mapRuntime.holdDir = null;
  }
  function wildTap(id) {
    if (busy || battle || ui.sheet) return;
    const m = ensure(st()); const w = engageWild(m, id); if (!w) return;
    ui.sheet = null; render();
  }
  function closeWild() {
    const m = ensure(st()); if (!m) return;
    m.wild = null; save(); render();
  }

  /* ================= 渲染：训练家与聊天弹层 ================= */
  function trainerReward(t) { return Number(t && t.reward) || (t && t.id === 'bakugo' ? 80 : (t && t.id === 'shoto' ? 70 : 60)); }
  function trainerRec(m, id) {
    if (!m.trainers[id] || typeof m.trainers[id] !== 'object') m.trainers[id] = { wins: 0, losses: 0, lastRewardDay: '', lastMsg: '', lastMomentDay: '' };
    const r = m.trainers[id];
    if (typeof r.wins !== 'number') r.wins = 0;
    if (typeof r.losses !== 'number') r.losses = 0;
    if (typeof r.lastRewardDay !== 'string') r.lastRewardDay = '';
    if (typeof r.lastMsg !== 'string') r.lastMsg = '';
    if (typeof r.lastMomentDay !== 'string') r.lastMomentDay = '';
    return r;
  }
  function trainerLine(m, tr) {
    const rec = trainerRec(m, tr.id);
    if (!rec.lastMsg) return tr.intro || tr.quote;
    return rec.lastMsg;
  }
  function trainerSheetHtml(m, id) {
    const tr = TRAINERS.find((t) => t.id === id); if (!tr) return '';
    const rec = trainerRec(m, id);
    const line = trainerLine(m, tr);
    const lastRes = rec.lastResult && rec.lastResult.text ? `<div class="mha-trainer-title">上一场：${esc(rec.lastResult.text)}</div>` : '';
    const relLine = (() => {
      try {
        const arr = (typeof host.loreRelationsForPerson === 'function' && host.loreRelationsForPerson(tr.name, tr.name)) || [];
        if (!arr.length) return '';
        return `<div class="mha-trainer-title">关系：${arr.slice(0, 3).map(r => `${esc(r.other)}（${esc(r.role || '熟人')}）`).join('、')}</div>`;
      } catch (e) { return ''; }
    })();
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">${esc(tr.name)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-trainer-meet">
        <img class="mha-art mha-trainer-pixel" src="${npcSpriteSrc(tr, 'down', 0)}" alt="${esc(tr.name)}">
        <div class="mha-trainer-meet-main">
          <div class="mha-trainer-name">${esc(tr.name)} <span class="mha-mini-tag">${esc(tr.title)}</span></div>
          <div class="mha-trainer-title">战绩 ${rec.wins || 0}胜${rec.losses || 0}负</div>
          ${relLine}
          ${lastRes}
          <div class="mha-trainer-dialogue">“${esc(line)}”</div>
        </div>
      </div>
      <div class="mha-trainer-actions">
        <button class="mha-btn primary" data-mha-action="trainer-battle" data-id="${esc(tr.id)}">⚔️ 挑战</button>
        <button class="mha-btn purple" data-mha-action="chat-open" data-target="trainer:${esc(tr.id)}">💬 聊聊</button>
        <button class="mha-btn ghost" data-mha-action="close-sheet">离开</button>
      </div>`;
  }
  function chatSheetHtml(m, sheet) {
    const key = sheet.target; const info = chatTargetInfo(m, key);
    if (!info) return `<div class="mha-sheet-head"><div class="mha-sheet-title">聊天</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div><div class="mha-panel-note">对方已经不在附近了。</div>`;
    const isTrainer = info.kind === 'trainer';
    const tr = info.tr; const w = info.w;
    const title = isTrainer ? tr.name : SPECIES[w.sp].name;
    const sub = isTrainer ? tr.title : `${(PERSONALITIES[w.pers] || PERSONALITIES.calm).name} · ${wildMood(w)}`;
    const log = chatLogOf(m, key);
    const welcome = isTrainer ? (tr.intro || tr.quote) : '它抬头看了看你，像是在等你先开口。';
    const bubbles = [];
    if (!log.length) bubbles.push(`<div class="mha-chat-msg them"><span class="mha-chat-who">${esc(title)}</span>${esc(welcome)}</div>`);
    log.forEach((msg) => {
      const who = msg.role === 'me' ? '你' : title;
      bubbles.push(`<div class="mha-chat-msg ${msg.role === 'me' ? 'me' : 'them'}"><span class="mha-chat-who">${esc(who)}</span>${esc(msg.text)}</div>`);
    });
    if (ui.chatBusy) bubbles.push(`<div class="mha-chat-msg them typing"><span class="mha-chat-who">${esc(title)}</span><i></i><i></i><i></i></div>`);
    const quick = isTrainer ? (tr.quick || []) : ['饿了吗？', '想不想跟我走？', '来打一场？'];
    const quickHtml = quick.map((q) => `<button class="mha-chat-quick" data-mha-action="chat-send" data-text="${esc(q)}">${esc(q)}</button>`).join('');
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">💬 ${esc(title)} <span class="mha-mini-tag">${esc(sub)}</span></div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-chat-log" id="mha-chat-log">${bubbles.join('')}</div>
      <div class="mha-chat-quick-row">${quickHtml}</div>
      <div class="mha-chat-form">
        <input id="mha-chat-input" class="mha-chat-input" maxlength="60" placeholder="说点什么…" autocomplete="off" ${ui.chatBusy ? 'disabled' : ''}>
        <button class="mha-btn primary" data-mha-action="chat-send" ${ui.chatBusy ? 'disabled' : ''}>发送</button>
      </div>
      <div class="mha-panel-note" style="margin-top:6px">${isTrainer ? '聊聊不影响战绩；想切磋点上面的“挑战”。' : '它说的话只是当下反应，不会改变捕捉率和战斗数值。'}</div>`;
  }
  function focusChatInput() {
    setTimeout(() => { try { const inp = document.getElementById('mha-chat-input'); if (inp && !inp.disabled) inp.focus(); } catch (e) {} }, 60);
  }
  function openChatFor(target) {
    const m = ensure(st()); const info = chatTargetInfo(m, target);
    if (!info) { toast('对方已经不在附近了'); return; }
    ui.sheet = { type: 'chat', target }; render(); focusChatInput();
  }
  async function sendChat(m, textOverride) {
    if (!ui.sheet || ui.sheet.type !== 'chat' || ui.chatBusy || busy) return;
    const key = ui.sheet.target; const info = chatTargetInfo(m, key);
    if (!info) return;
    const inp = document.getElementById('mha-chat-input');
    let text = (textOverride != null && textOverride !== '') ? String(textOverride) : (inp ? inp.value : '');
    text = text.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!text) return;
    const log = chatLogOf(m, key);
    const lastMe = log.length && log[log.length - 1].role === 'me' ? log[log.length - 1] : null;
    if (lastMe && lastMe.text === text && Date.now() - (lastMe.ts || 0) < 900) return;
    log.push({ role: 'me', text, ts: Date.now() });
    if (log.length > 12) m.chats[key] = log.slice(-12);
    ui.chatBusy = true;
    save(); render();
    let rep = null;
    try { rep = await generateChatReply(m, key, text); } catch (e) { rep = null; }
    if (!rep || !rep.text) rep = { text: localChatReply(m, key, text), source: 'local' };
    const log2 = chatLogOf(m, key);
    log2.push({ role: 'them', text: rep.text, source: rep.source, ts: Date.now() });
    if (log2.length > 12) m.chats[key] = log2.slice(-12);
    ui.chatBusy = false;
    save(); render(); focusChatInput();
  }
  function equipMove(m, moveId) {
    const c = creatureById(m, ui.sheet && ui.sheet.id); if (!c) return;
    ensureCreatureMoves(c);
    if (!(c.learned || []).includes(moveId) || c.moves.includes(moveId)) return;
    const idx = clamp(Number(ui.moveSlot) || 0, 0, 3);
    const old = c.moves[idx];
    c.moves[idx] = moveId;
    if (old && !c.learned.includes(old)) c.learned.push(old);
    save(); render();
    toast(`${c.name}换上了「${(MOVES[moveId] || {}).name || '新招'}」`, 1800);
  }

  /* ================= 渲染：伙伴 ================= */
  function creatureCardHtml(m, c) {
    const sp = SPECIES[c.sp]; const pr = PERSONALITIES[c.pers] || PERSONALITIES.calm;
    const inTeam = m.team.includes(c.id);
    const last = (c.reactions || [])[0];
    return `<div class="mha-creature-card ${inTeam ? 'team' : ''}" data-mha-action="creature-detail" data-id="${esc(c.id)}">
      ${imgOf(c.sp, '', c.skin)}
      <div class="mha-creature-main">
        <div class="mha-creature-name">${esc(c.name)} <span style="font-size:11px;color:#9fb2ca;font-weight:600">Lv.${c.lvl}</span> ${typeBadge(sp.type)}</div>
        <div class="mha-creature-meta">${esc(pr.name)} · ${esc(c.mood || pr.mood)}</div>
        <div class="mha-creature-tags"><span class="mha-mini-tag ${inTeam ? 'team' : ''}">${inTeam ? '队伍中' : '盒子里'}</span>${c.boss ? '<span class="mha-mini-tag boss">👑 头目</span>' : ''}${skinTag(c)}<span class="mha-mini-tag">${esc(sp.abilityName)}</span>${last ? `<span class="mha-mini-tag">“${esc(last.text.slice(0, 16))}${last.text.length > 16 ? '…' : ''}”</span>` : ''}</div>
      </div>
      <span class="mha-creature-arrow">›</span>
    </div>`;
  }
  function partyHtml(m) {
    const team = teamOf(m);
    const rest = m.creatures.filter((c) => !m.team.includes(c.id));
    return `<div class="mha-panel">
        <div class="mha-panel-head"><div class="mha-panel-title">🏅 出战队伍 <span class="mha-mini-tag">${team.length}/3</span></div><button class="mha-btn ghost" style="padding:5px 9px;font-size:10.5px" data-mha-action="open-sheet" data-sheet="help">规则</button></div>
        <div class="mha-panel-note" style="margin-bottom:8px">最多带 3 只上场。训练家对战可以换人；每场结束后伙伴会自动恢复体力。点伙伴可以投喂、换上场或查看招式。</div>
        ${team.length ? team.map((c) => creatureCardHtml(m, c)).join('') : '<div class="mha-empty">队伍里还没有伙伴</div>'}
      </div>
      <div class="mha-panel">
        <div class="mha-panel-head"><div class="mha-panel-title">📦 盒子里 <span class="mha-mini-tag">${rest.length}</span></div></div>
        ${rest.length ? rest.map((c) => creatureCardHtml(m, c)).join('') : '<div class="mha-empty" style="padding:14px 6px">暂时没有更多伙伴。去附近用精灵球收服新的小家伙吧。</div>'}
      </div>
      <div class="mha-panel">
        <div class="mha-panel-title" style="margin-bottom:6px">🍃 今天的投喂</div>
        <div class="mha-panel-note">每只伙伴每天可以投喂一次。投喂不会显示好感度数字，只会留下它当时的小反应；过几天翻看，能看到它一点点熟悉你的痕迹。</div>
      </div>`;
  }

  /* ================= 渲染：图鉴 ================= */
  function dexHtml(m) {
    const cards = Object.keys(SPECIES).map((k) => {
      const x = SPECIES[k]; const d = m.dex[k] || {}; const seen = (d.seen || 0) > 0, caught = (d.caught || 0) > 0;
      return `<button class="mha-dex-card ${caught ? 'caught' : ''} ${seen ? '' : 'unseen'}" data-mha-action="species-detail" data-sp="${k}">
        <span class="mha-dex-no">NO.${x.no}</span>
        ${imgOf(k)}
        <div class="mha-dex-name">${seen ? esc(x.name) : '？？？'}</div>
        <div class="mha-dex-state">${caught ? `已收服${(d.caught || 0) > 1 ? ' ×' + d.caught : ''}` : seen ? '见过，还没收服' : '尚未遇见'}</div>
      </button>`;
    }).join('');
    const caughtN = caughtCount(m);
    const totalN = Object.keys(SPECIES).length;
    const rewardRows = DEX_REWARDS.map((r) => {
      const done = caughtN >= r.n;
      const claimed = (m.dexClaimed || []).includes(r.n);
      const parts = [];
      if (r.money) parts.push('¥' + r.money);
      if (r.ball) parts.push('精灵球×' + r.ball);
      if (r.great) parts.push('高级球×' + r.great);
      let btn = `<span class="mha-quest-pill">${done ? '已达成' : caughtN + '/' + r.n}</span>`;
      if (claimed) btn = '<span class="mha-quest-pill done">已领取</span>';
      else if (done) btn = `<button class="mha-btn primary" style="padding:6px 10px;font-size:11px" data-mha-action="claim-dex" data-n="${r.n}">领取</button>`;
      return `<div class="mha-quest-row"><div class="mha-quest-main"><div class="mha-quest-text">${esc(r.label)}${r.title ? ' · 称号「' + esc(r.title) + '」' : ''}</div><div class="mha-quest-sub">${esc(parts.join(' + '))}</div></div>${btn}</div>`;
    }).join('');
    const qRows = (m.quests.list || []).map((q) => {
      const done = q.prog >= q.need;
      let btn = `<span class="mha-quest-pill">${q.prog}/${q.need}</span>`;
      if (q.claimed) btn = '<span class="mha-quest-pill done">已完成</span>';
      else if (done) btn = `<button class="mha-btn primary" style="padding:6px 10px;font-size:11px" data-mha-action="claim-quest" data-id="${esc(q.id)}">领取</button>`;
      return `<div class="mha-quest-row"><div class="mha-quest-main"><div class="mha-quest-text">${esc(q.text)}</div><div class="mha-quest-sub">奖励：${esc(questRewardText(q))}</div></div>${btn}</div>`;
    }).join('');
    return `<div class="mha-panel">
        <div class="mha-panel-head"><div class="mha-panel-title">📖 英雄兽图鉴</div><span class="mha-mini-tag">已收服 ${caughtN}/${totalN}</span></div>
        <div class="mha-panel-note">见过一面就会留在这里。图鉴不排强弱，只记录习性和它们自己的小脾气。${m.dexTitle ? `<br><b style="color:#fde68a">🎖️ 雄英研究所认证：${esc(m.dexTitle)}</b>` : ''}</div>
      </div>
      <div class="mha-dex-grid">${cards}</div>
      <div class="mha-panel" style="margin-top:12px">
        <div class="mha-panel-head"><div class="mha-panel-title">🎖️ 雄英研究所 · 图鉴里程碑</div><span class="mha-mini-tag">收齐 ${totalN} 种</span></div>
        ${rewardRows}
      </div>
      <div class="mha-panel">
        <div class="mha-panel-head"><div class="mha-panel-title">📋 雄英研究所 · 今日委托</div><span class="mha-mini-tag">每天刷新</span></div>
        ${qRows || '<div class="mha-panel-note">今天没有委托。</div>'}
      </div>
      <div class="mha-panel" style="margin-top:12px">
        <div class="mha-panel-head"><div class="mha-panel-title">⚖️ 属性克制</div><button class="mha-btn ghost" style="padding:5px 9px;font-size:10.5px" data-mha-action="open-sheet" data-sheet="help">完整规则</button></div>
        <div class="mha-type-chart">
          ${Object.keys(BEATS).map((t) => `<div class="mha-type-row">${typeBadge(t)}<span>克制</span>${BEATS[t].map((x) => typeBadge(x)).join('')}</div>`).join('')}
        </div>
        <div class="mha-panel-note" style="margin-top:7px">克制 ×1.35，被抵抗 ×0.75；同属性招式还有额外加成。</div>
      </div>`;
  }

  /* ================= 渲染：对战 ================= */
  function trainerTeam(def) {
    const m = ensure(st()); const top = topLevel(m);
    const bonus = Math.max(0, Math.floor((top - 5) * 0.75));
    return def.team.map((t) => ({ sp: t[0], lvl: clamp(t[1] + bonus, 3, 30), pers: t[2] }));
  }
  function cupTeam(def) {
    const m = ensure(st()); const top = topLevel(m);
    return def.team.map((t) => ({ sp: t[0], lvl: clamp(top + (def.scale || 0), 3, 30), pers: t[2] }));
  }
  function battleTabHtml(m) {
    const today = dayKey(st().clock);
    const cup = m.cup;
    const cupClaimed = cup.day === today;
    const cupDone = cup.wins || 0;
    const cupDots = [0, 1, 2, 3, 4].map((i) => `<span class="mha-cup-dot ${i < cupDone ? 'done' : (cup.active && i === cupDone ? 'now' : '')}"></span>`).join('');
    const fest = m.fest || { active: false, stage: 0, day: '', count: 0 };
    const stages = FESTIVAL.stages || [];
    const festClaimed = fest.day === today;
    const festDots = stages.map((st, i) => `<span class="mha-cup-dot ${i < (fest.active ? fest.stage : (festClaimed ? stages.length : 0)) ? 'done' : (fest.active && i === fest.stage ? 'now' : '')}"></span>`).join('');
    const festCard = `<div class="mha-cup-card mha-fest-card">
      <div class="mha-cup-title">🏅 ${esc(FESTIVAL.title)} · 三项赛事</div>
      <div class="mha-cup-sub">${stages.map((st) => `${st.icon} ${esc(st.name)}`).join(' → ')}。三项依次通关就是体育祭冠军；中途退出保留进度，输掉任意一项要从头再来。${festClaimed ? '今日冠军奖励已领，仍可再打。' : '今日首冠奖励：¥300 + 高级球 ×2 + 称号「雄英体育祭冠军」。'}</div>
      <div class="mha-cup-dots">${festDots}</div>
      <button class="mha-btn ${fest.active ? 'primary' : 'orange'} wide" data-mha-action="fest-start">${fest.active ? `继续体育祭 · ${esc((stages[fest.stage] || {}).name || '下一项')}` : (festClaimed ? '再报名雄英体育祭' : '报名雄英体育祭')}</button>
    </div>`;
    const cupCard = `<div class="mha-cup-card">
      <div class="mha-cup-title">🏆 新秀杯 · 5 连胜挑战</div>
      <div class="mha-cup-sub">连续击败 5 位对手就能拿下新秀杯。中途退出会保留进度；输掉任意一轮要从第一轮重来。${cupClaimed ? '今日冠军奖励已领，仍可再打。' : '今日首冠奖励：¥260 + 高级球 ×2。'}</div>
      <div class="mha-cup-dots">${cupDots}</div>
      <button class="mha-btn ${cup.active ? 'primary' : 'orange'} wide" data-mha-action="cup-start">${cup.active ? `继续新秀杯 · 第 ${Math.min(5, cupDone + 1)} 轮` : (cupClaimed ? '再报名新秀杯' : '报名新秀杯')}</button>
    </div>`;
    const cards = TRAINERS.map((t) => {
      const rec = m.trainers[t.id] || {};
      const done = rec.lastRewardDay === today;
      const team = trainerTeam(t);
      const pills = team.map((x) => `<span class="mha-team-pill">${imgOf(x.sp)}${esc(SPECIES[x.sp].name)} Lv.${x.lvl}</span>`).join('');
      const quote = rec.lastMsg || t.quote;
      const wl = rec.wins || 0, ll = rec.losses || 0;
      return `<div class="mha-trainer-card">
        <div class="mha-trainer-head"><div class="mha-avatar" style="background:${t.color}">${esc(t.avatar)}</div><div style="flex:1;min-width:0"><div class="mha-trainer-name">${esc(t.name)}</div><div class="mha-trainer-title">${esc(t.title)} · 战绩 ${wl}胜${ll}负</div></div><span class="mha-chip ${done ? '' : 'orange'}">${done ? '今日奖励已领' : '今日奖励 ¥' + trainerReward(t)}</span></div>
        <div class="mha-trainer-quote">“${esc(quote)}”</div>
        <div class="mha-trainer-team">${pills}</div>
        <div class="mha-trainer-actions"><button class="mha-btn ${done ? 'ghost' : 'primary'}" data-mha-action="trainer-battle" data-id="${t.id}">${done ? '再切磋（无奖励）' : '挑战'}</button></div>
      </div>`;
    }).join('');
    return `${festCard}${cupCard}${cards}
      <div class="mha-panel"><div class="mha-panel-note">训练家和你在同一所雄英高中里玩《口袋柜柜》。他们会在朋友圈发动态，也可能在手机通知里约你打一场；赢了之后当天首次获胜有奖金，钱会进支付宝余额和账单。输赢只记在对手本人心里（绿谷出久、爆豪胜己、轰焦冻），别人不会莫名其妙全知道。</div></div>`;
  }

  /* ================= 渲染：弹层 ================= */
  function typeChartHtml() {
    return Object.keys(BEATS).map((t) => `<div class="mha-type-row">${typeBadge(t)}<span>克制</span>${BEATS[t].map((x) => typeBadge(x)).join('')}</div>`).join('');
  }
  function helpSheetHtml() {
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">📖 怎么玩口袋柜柜</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-help-list">
        <p><b>地图</b>：点地面会自动走过去，也可以按住左下方向键。四个区域连在一起：1-A宿舍、雄英主校舍、后山林间、雄英体育场。草丛里能看到野生的像素伙伴，靠近后点它就能投喂、聊聊、扔球或开打；校园地上每天还会刷出 4 个可拾取的补给，点一下就能捡。</p>
        <p><b>头目</b>：野生伙伴偶尔会是「👑 头目」——等级更高、血更厚、更难抓，但打赢或收服后经验更多，收服到的头目会带「头目」标记。</p>
        <p><b>训练家</b>：绿谷出久在后山林间，爆豪胜己在雄英主校舍前的广场，轰焦冻在雄英体育场。他们会在附近慢慢走动；点一下可以对话、聊天或挑战，赢了当天首次有奖金，输赢还会被对方记在心里。</p>
        <p><b>雄英彩蛋</b>：校舍广场有校训碑、1年A组教室和食堂「午餐英雄」，体育场有体育祭公告板，后山林间入口有相泽消太，主校舍广场上有欧尔麦特——点一下可以看看他们说什么。</p>
        <p><b>招式</b>：每只伙伴有 7 个可学招式，初始 4 个，Lv.8 / 12 / 16 各学 1 个；出战时带 4 个招式，可以在伙伴详情里随时调整。招式描述都只有一句话。</p>
        <p><b>状态</b>：战斗里只有 5 种简单状态——蓄爆、护盾、灼烧、迟缓、破甲；血条下方会显示图标。没有 PP、命中率、努力值这些复杂数值。</p>
        <p><b>对战</b>：1v1，队伍最多 3 只。每回合可以出招、换人、扔球、投喂或逃跑；训练家对战是 3v3，伙伴倒下后可以免费换下一只。深度来自属性克制、4 个特性、换人、状态和 0~2 回合冷却。</p>
        <p><b>属性克制</b></p>
        <div class="mha-type-chart">${typeChartHtml()}</div>
        <p style="margin-top:8px">克制 ×1.35，被抵抗 ×0.75；使用和自己属性相同的招式有 1.15 倍加成。</p>
        <p><b>特性</b>：爆炸蛋子「蓄爆」叠满 3 层后下一发爆破技增伤；绿谷羊「继承」在队友倒下时接住其最后一招并加攻；轰猫「半冷半燃」在冷静/燃烧形态间切换；切岛狗「硬化」先手减伤反伤，但下一回合会慢半拍。</p>
        <p><b>投喂与精灵球</b>：野生伙伴最多喂 2 次，每次提高捕捉率并触发小反应；不同的食物加成和反应都不一样。高级球比普通球多 18% 捕捉率。伙伴每天也能喂一次。</p>
        <p><b>画风</b>：右上角可以在彩色/黑白之间切换；黑白模式下地图、像素小人、野生伙伴、战斗高精度 SVG 和图鉴都会一起变灰。</p>
        <p><b>雄英体育祭</b>：对战页可以报名雄英体育祭，依次挑战障碍赛跑、骑马战、1对1淘汰战（决赛对手是爆豪胜己）；三项全部赢下就是冠军，有奖金和称号。</p>
        <p><b>皮肤</b>：每只伙伴可以单独换皮肤——原色、雄英校服（累计投喂 5 次解锁）、夜间训练（夜里收服伙伴解锁）、新秀杯冠军（夺冠解锁）。皮肤只变外观，不影响属性。</p>
        <p><b>图鉴与委托</b>：收服到 2/4/6/8 种可以在图鉴页领「雄英研究所」的里程碑奖励和称号；图鉴页还有每天刷新的研究所委托，完成后领球和奖金。</p>
        <p><b>恢复与奖励</b>：战斗结束后队伍自动回满。训练家每天首次获胜有奖金；新秀杯 5 连胜有冠军奖励；看「看 TA 的手机」时，也能在别人的手机里看到口袋柜柜。</p>
      </div>`;
  }
  function shopSheetHtml(m) {
    const s = st();
    const items = [
      { key: 'ball', kind: 'ball', name: '精灵球', emoji: '🔴', price: BALLS.ball.price, desc: '标准捕捉球，初始 6 个，用完来补。' },
      { key: 'great', kind: 'great', name: '高级球', emoji: '🔵', price: BALLS.great.price, desc: '捕捉率 +18%，球壳带一圈蓝色反光。' },
      ...Object.keys(FOODS).map((k) => {
        const f = FOODS[k];
        return { key: k, kind: 'food', name: f.name, emoji: f.emoji, price: f.price, desc: f.desc };
      })
    ];
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">🎒 补给站</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-wallet"><span>支付宝余额</span><b>¥${(Number(s.money) || 0).toFixed(2)}</b></div>
      <div class="mha-shop-grid">${items.map((it) => {
        const count = it.kind === 'food' ? m.items.food[it.key] : m.items[it.kind];
        return `<div class="mha-shop-item"><div class="nm">${it.emoji} ${esc(it.name)} <span style="font-size:10px;color:#9fb2ca;font-weight:600">×${count}</span></div><div class="ds">${esc(it.desc)}</div><div class="ft"><span class="pr">¥${it.price}</span><button data-mha-action="buy" data-item="${it.key}" data-kind="${it.kind}">购买</button></div></div>`;
      }).join('')}</div>
      <div class="mha-panel-note" style="margin-top:9px">购买会从支付宝余额扣款，并记进账单。余额不够时先去兼职或看看钱包。</div>`;
  }
  function feedSheetHtml(m, sheet) {
    const isWild = sheet.target === 'wild';
    const s = st(); const w = m.wild;
    let title = isWild ? '🍃 投喂野生伙伴' : '🍃 给伙伴加餐';
    let note = '';
    let disabledAll = false;
    if (isWild) {
      if (!w) return '';
      if ((w.fedCount || 0) >= 2) { note = '它已经吃得差不多了，再喂也吃不下；现在扔球或开打吧。'; disabledAll = true; }
      else {
        const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
        const lk = likedFoodNames(w.sp);
        note = `${esc(SPECIES[w.sp].name)}（${pr.name}）现在${esc(wildMood(w))}。最多还能喂 ${2 - (w.fedCount || 0)} 次；每喂一次都会提高捕捉率，也会触发它的小反应。${lk.length ? `它最爱吃：${esc(lk.join('、'))}。` : ''}`;
      }
    } else {
      const c = creatureById(m, sheet.id);
      if (!c) return '';
      title = `🍃 给 ${esc(c.name)} 加餐`;
      const today = dayKey(s.clock);
      const lk = likedFoodNames(c.sp);
      if (c.fedDay === today) { note = `${esc(c.name)}今天已经吃过了，明天再喂吧。它的小反应还留在伙伴页里。`; disabledAll = true; }
      else note = `今天还没喂过。每个伙伴每天只能喂一次，吃什么会决定它留下怎样的小反应。${lk.length ? `它最爱吃：${esc(lk.join('、'))}。` : ''}`;
    }
    const targetSp = isWild ? (w && w.sp) : (creatureById(m, sheet.id) || {}).sp;
    const rows = Object.keys(FOODS).map((k) => {
      const f = FOODS[k]; const count = m.items.food[k] || 0; const fav = likesFood(targetSp, k);
      return `<button class="mha-option" data-mha-action="${sheet.ctx === 'battle' ? 'battle-feed' : 'feed'}" data-food="${k}" ${sheet.ctx === 'battle' ? '' : (isWild ? 'data-target="wild"' : `data-target="owned" data-id="${esc(sheet.id || '')}"`)} ${disabledAll || count <= 0 ? 'disabled' : ''}>
        <div class="mha-option-emoji">${f.emoji}</div>
        <div class="mha-option-main"><div class="mha-option-title">${esc(f.name)} <span class="mha-mini-tag">×${count}</span>${fav ? '<span class="mha-mini-tag">爱吃</span>' : ''}</div><div class="mha-option-desc">${esc(f.desc)}</div></div>
        <div class="mha-option-side">${count > 0 ? '喂它' : '没有了'}</div>
      </button>`;
    }).join('');
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">${title}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-panel-note" style="margin-bottom:9px">${note}</div>
      ${rows}
      <button class="mha-btn ghost wide" data-mha-action="shop" style="margin-top:4px">去补给站买饲料</button>`;
  }
  function ballsSheetHtml(m, sheet) {
    const w = m.wild; const inBattle = sheet.ctx === 'battle';
    if (!w) return '';
    const sp = SPECIES[w.sp]; const hpPct = inBattle && battle && currentFoe() ? Math.round(currentFoe().hp / currentFoe().maxHp * 100) : 100;
    const rows = Object.keys(BALLS).map((k) => {
      const b = BALLS[k]; const count = m.items[k] || 0; const pct = Math.round(catchChance(w, k, inBattle) * 100);
      return `<button class="mha-option" data-mha-action="${inBattle ? 'battle-ball' : 'ball'}" data-ball="${k}" ${count <= 0 ? 'disabled' : ''}>
        <div class="mha-option-emoji">${b.emoji}</div>
        <div class="mha-option-main"><div class="mha-option-title">${esc(b.name)} <span class="mha-mini-tag">×${count}</span></div><div class="mha-option-desc">${esc(b.desc)}</div></div>
        <div class="mha-option-side">约 ${pct}%<br><span style="font-size:9px;color:#8fa3bd;font-weight:500">当前估算</span></div>
      </button>`;
    }).join('');
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">🔴 投出精灵球</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-panel-note" style="margin-bottom:9px">目标：<b>${esc(sp.name)} Lv.${w.lvl}</b> · 体力 ${hpPct}% ${w.catchBoost > 0 ? `· 投喂加成 +${Math.round(w.catchBoost * 100)}%` : ''}<br>球扔出去后如果没抓住，它会受惊；也可能直接跑掉。${inBattle ? '战斗中扔球会消耗一回合。' : ''}</div>
      ${rows}
      <div class="mha-panel-note" style="margin-top:4px">估算值只是参考；命中的那一刻会实际结算。</div>`;
  }
  function statBarsHtml(sp, lvl, pers) {
    const stt = statsOf(sp, lvl, pers);
    const rows = [['体力', stt.hp, 260], ['攻击', stt.atk, 60], ['防御', stt.def, 60], ['速度', stt.spd, 60]];
    return `<div class="mha-stat-bars">${rows.map((r) => `<div class="mha-stat-line"><span>${r[0]}</span><div class="mha-stat-track"><i style="width:${clamp(Math.round(r[1] / r[2] * 100), 4, 100)}%"></i></div><span>${r[1]}</span></div>`).join('')}</div>`;
  }
  function moveRowHtml(id, tag) {
    const mv = MOVES[id]; if (!mv) return '';
    return `<div class="mha-move-row"><div class="mha-move-main"><div class="mha-move-name">${esc(mv.name)} ${mv.type === 'status' ? '<span class="mha-type-badge status">变化</span>' : typeBadge(mv.type)} ${mv.cd > 0 ? `<span class="mha-mini-tag">冷却 ${mv.cd} 回合</span>` : ''}${tag ? `<span class="mha-mini-tag">${esc(tag)}</span>` : ''}</div><div class="mha-move-desc">${esc(mv.desc)}</div></div><div class="mha-move-power">${mv.power ? `威力 ${mv.power}${mv.hits ? '×' + mv.hits : ''}` : '—'}${mv.priority ? '<br>先手' : ''}</div></div>`;
  }
  function movesHtml(sp) {
    const x = SPECIES[sp] || {};
    const base = (x.moves || []).slice();
    const rows = [];
    base.forEach((id) => rows.push([id, '初始']));
    (x.learn || []).forEach((pair) => { if (Array.isArray(pair) && MOVES[pair[1]]) rows.push([pair[1], `Lv.${pair[0]} 学会`]); });
    return rows.map(([id, tag]) => moveRowHtml(id, tag)).join('');
  }
  function creatureMovesHtml(c) {
    ensureCreatureMoves(c);
    return c.moves.map((id) => moveRowHtml(id)).join('');
  }
  function movesSheetHtml(m, sheet) {
    const c = creatureById(m, sheet.id); if (!c) return '';
    ensureCreatureMoves(c);
    const idx = clamp(Number(ui.moveSlot) || 0, 0, 3);
    const slots = c.moves.map((id, i) => {
      const mv = MOVES[id];
      return `<button class="mha-move-slot ${i === idx ? 'sel' : ''}" data-mha-action="move-slot" data-idx="${i}">
        <span class="mha-move-slot-no">招式 ${i + 1}${i === idx ? ' · 待替换' : ''}</span>
        <span class="mha-move-slot-name">${esc(mv ? mv.name : '—')} ${mv && mv.type !== 'status' ? typeBadge(mv.type) : (mv ? '<span class="mha-type-badge status">变化</span>' : '')}</span>
        <span class="mha-move-slot-desc">${esc(mv ? mv.desc : '')}</span>
      </button>`;
    }).join('');
    const bench = (c.learned || []).filter((id) => !c.moves.includes(id) && MOVES[id]);
    const next = (SPECIES[c.sp].learn || []).filter((p) => Number(p[0]) > c.lvl).sort((a, b) => a[0] - b[0])[0];
    const benchHtml = bench.length ? bench.map((id) => {
      const mv = MOVES[id];
      return `<button class="mha-option" data-mha-action="equip-move" data-move="${esc(id)}">
        <div class="mha-option-emoji">${mv.type === 'status' ? '✦' : (TYPES[mv.type] ? TYPES[mv.type].emoji : '⚔️')}</div>
        <div class="mha-option-main"><div class="mha-option-title">${esc(mv.name)} ${mv.type === 'status' ? '<span class="mha-type-badge status">变化</span>' : typeBadge(mv.type)} ${mv.cd > 0 ? `<span class="mha-mini-tag">冷却 ${mv.cd} 回合</span>` : ''}</div><div class="mha-option-desc">${esc(mv.desc)}</div></div>
        <div class="mha-option-side">换上<br><span style="font-size:9px;color:#8fa3bd">替换招式 ${idx + 1}</span></div>
      </button>`;
    }).join('') : `<div class="mha-panel-note">没有可换上的新招式。${next ? `升到 Lv.${next[0]} 会学会「${esc((MOVES[next[1]] || {}).name || '新招')}」。` : '已经学会全部招式。'}</div>`;
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">⚔️ 调整招式 · ${esc(c.name)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-panel-note" style="margin-bottom:8px">先点一个要换下的招式位，再从下面挑一个已学会的招式换上。出战时只会带这 4 个招式。</div>
      <div class="mha-move-slots">${slots}</div>
      <div class="mha-panel-title" style="margin:10px 0 6px">其他已学会的招式</div>
      ${benchHtml}`;
  }
  function speciesDetailHtml(sp, owned) {
    const x = SPECIES[sp]; const d = ensure(st()).dex[sp] || {}; const seen = (d.seen || 0) > 0, caught = (d.caught || 0) > 0;
    if (!seen) {
      return `<div class="mha-detail-hero" style="filter: grayscale(1);opacity:.7">${imgOf(sp)}</div>
        <div class="mha-detail-name" style="text-align:center">？？？</div>
        <div class="mha-detail-kicker" style="text-align:center">NO.${x.no} · 尚未遇见</div>
        <div class="mha-panel" style="margin-top:10px"><div class="mha-panel-note">在地图上遇到它之后，图鉴才会记下它的名字、属性和习性。<br>出没线索：${esc((x.hints || []).join('；'))}。</div></div>`;
    }
    return `<div class="mha-detail-hero">${imgOf(sp)}<div class="mha-detail-name">${esc(x.name)}</div><div class="mha-detail-kicker">NO.${x.no} · ${esc(x.alias || '')} · ${typeBadge(x.type)}</div></div>
      <div class="mha-panel"><div class="mha-panel-note">${esc(x.intro || '')}</div></div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">📊 Lv.5 基础能力</div></div>${statBarsHtml(sp, 5, 'calm')}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">✨ 特性 · ${esc(x.abilityName || '')}</div></div><div class="mha-panel-note">${esc(x.abilityDesc || '')}</div>${likedFoodNames(sp).length ? `<div class="mha-panel-note" style="margin-top:6px">🍽️ 最爱吃：${esc(likedFoodNames(sp).join('、'))}</div>` : ''}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">⚔️ 招式 <span class="mha-mini-tag">${(x.moves || []).length + (x.learn || []).length} 个</span></div></div>${movesHtml(sp)}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">🗺️ 常出没</div></div><div class="mha-panel-note">${esc((x.hints || []).join('；'))}。</div></div>
      ${x.egg ? `<div class="mha-panel mha-egg-panel"><div class="mha-panel-head"><div class="mha-panel-title">🥚 雄英小彩蛋</div></div><div class="mha-panel-note">${esc(x.egg)}</div></div>` : ''}
      ${caught ? `<div class="mha-panel-note" style="text-align:center;color:#5eead4">已收服 ${d.caught} 只</div>` : ''}`;
  }
  function creatureDetailHtml(m, c) {
    const sp = SPECIES[c.sp]; const pr = PERSONALITIES[c.pers] || PERSONALITIES.calm; const inTeam = m.team.includes(c.id);
    ensureCreatureMoves(c);
    const today = dayKey(st().clock); const fed = c.fedDay === today;
    const reactions = c.reactions || [];
    const next = (sp.learn || []).filter((p) => Number(p[0]) > c.lvl).sort((a, b) => a[0] - b[0])[0];
    return `<div class="mha-detail-hero">${imgOf(c.sp, '', c.skin)}<div class="mha-detail-name">${esc(c.name)}${c.boss ? ' <span class="mha-mini-tag boss">👑 头目</span>' : ''}</div><div class="mha-detail-kicker">Lv.${c.lvl} · ${typeBadge(sp.type)} <span class="mha-mini-tag">${esc(pr.name)}</span>${skinTag(c)}</div></div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">现在</div><span class="mha-mini-tag">${inTeam ? '队伍中' : '盒子里'}</span></div>
        <div class="mha-panel-note">${esc(pr.desc)}<br>它现在的样子：<b>${esc(c.mood || pr.mood)}</b>${fed ? ' · 今天已经喂过' : ' · 今天还没喂'}</div>
        ${statBarsHtml(c.sp, c.lvl, c.pers)}
      </div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">✨ 特性 · ${esc(sp.abilityName)}</div></div><div class="mha-panel-note">${esc(sp.abilityDesc)}</div>${likedFoodNames(c.sp).length ? `<div class="mha-panel-note" style="margin-top:6px">🍽️ 最爱吃：${esc(likedFoodNames(c.sp).join('、'))}</div>` : ''}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">⚔️ 出战招式 <span class="mha-mini-tag">${c.moves.length}/4</span></div><button class="mha-btn ghost" style="padding:5px 9px;font-size:10.5px" data-mha-action="edit-moves" data-id="${esc(c.id)}">调整招式</button></div>
        ${creatureMovesHtml(c)}
        <div class="mha-panel-note" style="margin-top:6px">${next ? `下一招：Lv.${next[0]} 学会「${esc((MOVES[next[1]] || {}).name || '新招')}」。` : '已经学会全部招式。'}</div>
      </div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">🎨 皮肤 <span class="mha-mini-tag">${esc(skinDef(c.skin).icon + ' ' + skinDef(c.skin).name)}</span></div></div>
        <div class="mha-skin-grid">${SKINS.map((sk) => {
          const unlocked = sk.id === 'default' || !!(m.skins.unlocked && m.skins.unlocked[sk.id]);
          const active = (c.skin || 'default') === sk.id;
          return `<button class="mha-skin-btn ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-mha-action="set-skin" data-skin="${esc(sk.id)}" data-id="${esc(c.id)}">
            <span class="mha-skin-ico">${sk.icon}</span>
            <span class="mha-skin-nm">${esc(sk.name)}</span>
            <span class="mha-skin-ds">${unlocked ? esc(sk.desc) : '🔒 ' + esc(sk.unlockText)}</span>
          </button>`;
        }).join('')}</div>
        <div class="mha-panel-note" style="margin-top:6px">皮肤只是外观，不影响属性和对战；每只伙伴可以单独换。</div>
      </div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">🍃 它的小反应</div></div>
        ${reactions.length ? reactions.slice(0, 4).map((r) => `<div class="mha-reaction" style="margin-top:6px"><span class="mha-reaction-tag">小反应</span>${esc(r.text)}</div>`).join('') : '<div class="mha-panel-note">还没有投喂记录。喂它一次，它会留下一个小反应。</div>'}
      </div>
      <div style="display:flex;gap:8px;margin-bottom:8px">
        <button class="mha-btn blue" style="flex:1" data-mha-action="open-feed" data-target="${esc(c.id)}">🍃 ${fed ? '今天喂过了' : '投喂'}</button>
        <button class="mha-btn ${inTeam ? 'ghost' : 'primary'}" style="flex:1" data-mha-action="toggle-team" data-id="${esc(c.id)}">${inTeam ? '换下队伍' : '放上队伍'}</button>
      </div>
      <button class="mha-btn danger wide" data-mha-action="release" data-id="${esc(c.id)}">放回野外</button>`;
  }
  function sheetHtml(m) {
    const sheet = ui.sheet; if (!sheet) return '';
    let title = '', body = '';
    if (sheet.type === 'help') { title = '怎么玩'; body = helpSheetHtml(); }
    else if (sheet.type === 'shop') { title = '补给站'; body = shopSheetHtml(m); }
    else if (sheet.type === 'feed') {
      if (sheet.ctx === 'battle') return battleSheetHtml(m);
      body = feedSheetHtml(m, sheet);
    }
    else if (sheet.type === 'balls') {
      if (sheet.ctx === 'battle') return battleSheetHtml(m);
      body = ballsSheetHtml(m, sheet);
    }
    else if (sheet.type === 'detail') {
      const c = creatureById(m, sheet.id);
      if (!c) { ui.sheet = null; return ''; }
      title = esc(c.name); body = `<div class="mha-sheet-head"><div class="mha-sheet-title">${title}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>${creatureDetailHtml(m, c)}`;
    }
    else if (sheet.type === 'moves') {
      body = movesSheetHtml(m, sheet);
    }
    else if (sheet.type === 'trainer') {
      body = trainerSheetHtml(m, sheet.id);
    }
    else if (sheet.type === 'landmark') {
      const l = LANDMARKS.find((x) => x.id === sheet.id); if (!l) { ui.sheet = null; return ''; }
      title = l.title || l.name;
      body = `<div class="mha-sheet-head"><div class="mha-sheet-title">${l.icon} ${esc(l.title || l.name)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
        <div class="mha-landmark-body">${(l.lines || []).map((x) => `<p>${esc(x)}</p>`).join('')}</div>
        <button class="mha-btn ghost wide" data-mha-action="close-sheet">离开</button>`;
    }
    else if (sheet.type === 'easter') {
      const e = EASTER_NPCS.find((x) => x.id === sheet.id); if (!e) { ui.sheet = null; return ''; }
      title = e.name;
      body = `<div class="mha-sheet-head"><div class="mha-sheet-title">${esc(e.name)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
        <div class="mha-trainer-meet">
          <img class="mha-art mha-trainer-pixel" src="${esc(e.pixelImg)}" alt="${esc(e.name)}">
          <div class="mha-trainer-meet-main">
            <div class="mha-trainer-name">${esc(e.name)} <span class="mha-mini-tag">${esc(e.title)}</span></div>
            <div class="mha-trainer-title">${esc(e.note || '')}</div>
            <div class="mha-trainer-dialogue">“${esc(e.lines[Math.floor(Math.random() * e.lines.length)])}”</div>
          </div>
        </div>
        <button class="mha-btn primary wide" data-mha-action="easter-tap" data-id="${esc(e.id)}">再说一句</button>
        <button class="mha-btn ghost wide" style="margin-top:7px" data-mha-action="close-sheet">离开</button>`;
    }
    else if (sheet.type === 'chat') {
      body = chatSheetHtml(m, sheet);
    }
    else if (sheet.type === 'species') {
      const x = SPECIES[sheet.sp]; if (!x) { ui.sheet = null; return ''; }
      title = (m.dex[sheet.sp] && m.dex[sheet.sp].seen) ? x.name : '？？？';
      body = `<div class="mha-sheet-head"><div class="mha-sheet-title">${esc(title)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>${speciesDetailHtml(sheet.sp)}`;
    }
    else if (sheet.type === 'confirmRelease') {
      const c = creatureById(m, sheet.id); if (!c) { ui.sheet = null; return ''; }
      body = `<div class="mha-sheet-head"><div class="mha-sheet-title">放回野外？</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
        <div class="mha-panel-note" style="margin-bottom:10px">${esc(c.name)} 会离开你的队伍，之后再遇到它时，它不会记得你。确定要放它走吗？</div>
        <div style="display:flex;gap:8px"><button class="mha-btn ghost" style="flex:1" data-mha-action="close-sheet">再想想</button><button class="mha-btn danger" style="flex:1" data-mha-action="confirm-release" data-id="${esc(c.id)}">确定放回</button></div>`;
    }
    else if (sheet.type === 'confirmForfeit') {
      body = `<div class="mha-sheet-head"><div class="mha-sheet-title">要认输吗？</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
        <div class="mha-panel-note" style="margin-bottom:10px">认输会直接结束这场比赛；新秀杯和雄英体育祭会从第一项重来。</div>
        <div style="display:flex;gap:8px"><button class="mha-btn ghost" style="flex:1" data-mha-action="close-sheet">继续打</button><button class="mha-btn danger" style="flex:1" data-mha-action="confirm-forfeit">认输</button></div>`;
    }
    else if (sheet.type === 'battleMoves' || sheet.type === 'battleSwitch' || sheet.type === 'battleFeed' || sheet.type === 'battleBalls') {
      return battleSheetHtml(m);
    }
    if (!body) return '';
    const cls = sheet.type === 'chat' ? 'mha-sheet mha-chat-sheet' : 'mha-sheet';
    return `<div class="mha-overlay"><div class="${cls}">${body.indexOf('mha-sheet-head') >= 0 ? body : `<div class="mha-sheet-head"><div class="mha-sheet-title">${esc(title)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>${body}`}</div></div>`;
  }

  /* ================= 渲染：主入口 ================= */
  function renderMhaApp() {
    const app = document.getElementById('app-mha'); if (!app) return;
    const s = st(); if (!s) return;
    const m = ensure(s);
    app.classList.toggle('mha-mono', artStyle(m) === 'mono');
    if (!m.starterChosen) { stopMap(); app.innerHTML = starterHtml(m); return; }
    if (ui.starterReveal) { stopMap(); app.innerHTML = starterRevealHtml(); return; }
    if (battle) {
      stopMap();
      app.innerHTML = battleHtml() + `<div id="mha-sheet-root">${sheetHtml(m)}</div>`;
      const log = $('#mha-battle-log'); if (log) log.scrollTop = log.scrollHeight;
      return;
    }
    // 地图已挂载时只更新弹层/野怪卡片，避免重建地图导致 NPC 立绘闪一下
    if (ui.tab === 'explore' && mapRuntime && document.getElementById('mha-map-viewport')) {
      const expectedWilds = (m.wilds || []).filter((w) => SPECIES[w.sp]).map((w) => w.id).join(',');
      const domWilds = Array.from(document.querySelectorAll('#mha-map-entities .mha-entity-wild')).map((el) => el.dataset.id).join(',');
      if (expectedWilds === domWilds) {
        const slot = document.getElementById('mha-wild-slot');
        if (slot) slot.innerHTML = wildCardHtml(m);
        document.querySelectorAll('#mha-map-entities .mha-entity-wild.selected').forEach((el) => el.classList.remove('selected'));
        if (m.wild) { const sel = document.querySelector(`#mha-map-entities .mha-entity-wild[data-id="${m.wild.id}"]`); if (sel) sel.classList.add('selected'); }
        let root = document.getElementById('mha-sheet-root');
        if (!root) { root = document.createElement('div'); root.id = 'mha-sheet-root'; app.appendChild(root); }
        root.innerHTML = sheetHtml(m);
        mapRuntime.m = m;
        const chatLog = document.getElementById('mha-chat-log'); if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
        return;
      }
    }
    let content = '';
    if (ui.tab === 'party') content = partyHtml(m);
    else if (ui.tab === 'dex') content = dexHtml(m);
    else if (ui.tab === 'battle') content = battleTabHtml(m);
    else content = exploreHtml(m);
    const mapMode = ui.tab === 'explore';
    if (!mapMode) stopMap();
    app.innerHTML = `<div class="mha-shell">
      ${headerHtml(m)}
      <div class="mha-content ${mapMode ? 'mha-content-map' : ''}">${content}</div>
      ${tabbarHtml()}
    </div><div id="mha-sheet-root">${sheetHtml(m)}</div>`;
    if (mapMode) mountMap();
    const chatLog = document.getElementById('mha-chat-log');
    if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
  }
  function render() { try { renderMhaApp(); } catch (e) { console.warn('[mha] render error', e); } }

  /* ================= 战斗：单位与状态 ================= */
  function makeUnit(c, isWild) {
    const sp = c.sp; const lvl = c.lvl;
    const stt = statsOf(sp, lvl, c.pers);
    const unitMoves = ((c.moves && c.moves.length ? c.moves : defaultMoves(sp)) || []).filter((id) => MOVES[id]).slice(0, 4);
    if (!unitMoves.length) unitMoves.push('struggle');
    return {
      id: c.id, sp, name: c.name || SPECIES[sp].name, lvl, pers: c.pers || 'calm', isWild: !!isWild,
      skin: c.skin || 'default', boss: !!c.boss,
      side: isWild ? 'foe' : 'ally', stats: { ...stt }, hp: stt.hp, maxHp: stt.hp, moves: unitMoves,
      charge: 0, form: abilityKeyOf(sp) === 'form' ? 'ice' : '', formSwitched: false,
      hardened: false, shield: 0, burnTurns: 0, armorTurns: 0, slowedTurn: -1, inherited: null, lastMove: null, cd: {}, used: {}
    };
  }
  function currentAlly() { return battle ? battle.allyTeam[battle.allyIdx] : null; }
  function currentFoe() { return battle ? battle.foeTeam[battle.foeIdx] : null; }
  function aliveAllyIdx(exclude) {
    if (!battle) return -1;
    return battle.allyTeam.findIndex((u, i) => i !== exclude && u.hp > 0);
  }
  function addLog(html, cls) {
    if (!battle) return;
    battle.log.push(cls ? `<span class="${cls}">${html}</span>` : html);
    if (battle.log.length > 36) battle.log = battle.log.slice(-36);
  }
  function statusChips(u) {
    if (!u) return '';
    const arr = [];
    if (abilityKeyOf(u) === 'charge') arr.push(`<span class="mha-status hot">蓄爆 ${u.charge || 0}/3</span>`);
    if (abilityKeyOf(u) === 'form') arr.push(`<span class="mha-status ${u.form === 'burn' ? 'hot' : 'cold'}">${u.form === 'burn' ? '燃烧形态' : '冷静形态'}</span>`);
    if (u.hardened) arr.push('<span class="mha-status pink">硬化中</span>');
    if (u.shield > 0) arr.push('<span class="mha-status cold">护盾</span>');
    if (u.burnTurns > 0) arr.push(`<span class="mha-status hot">灼烧 ${u.burnTurns}</span>`);
    if (u.armorTurns > 0) arr.push(`<span class="mha-status">破甲 ${u.armorTurns}</span>`);
    if (u.inherited) arr.push(`<span class="mha-status">继承 · ${esc(u.inherited.name)}</span>`);
    if (u.slowedTurn === (battle ? battle.turn : -1)) arr.push('<span class="mha-status">迟缓</span>');
    return arr.join('');
  }
  function hpClass(u) { const r = u.hp / u.maxHp; return r <= 0.28 ? 'low' : r <= 0.55 ? 'mid' : ''; }
  function unitCardHtml(u, side) {
    if (!u) return '';
    const sp = SPECIES[u.sp]; const pr = PERSONALITIES[u.pers] || PERSONALITIES.calm;
    const hpPct = clamp(Math.round(u.hp / u.maxHp * 100), 0, 100);
    const hp = `<div class="mha-hp ${hpClass(u)}"><i style="width:${hpPct}%"></i></div><div class="mha-hp-num">${Math.max(0, u.hp)} / ${u.maxHp}</div>`;
    if (side === 'foe') {
      return `<div class="mha-foe-card">${imgOf(u.sp, 'mha-foe-img')}<div class="mha-foe-info"><div class="mha-unit-name">${u.boss ? '<span class="mha-boss-tag">👑 头目</span>' : ''}${esc(u.name)} <span style="font-size:10.5px;color:#9fb2ca;font-weight:600">Lv.${u.lvl}</span> ${typeBadge(sp.type)}</div><div class="mha-unit-sub">${esc(pr.name)}${u.isWild ? ' · 野生' : ' · 训练家的伙伴'}</div>${hp}<div class="mha-statuses">${statusChips(u)}</div></div></div>`;
    }
    return `<div class="mha-ally-card">${imgOf(u.sp, 'mha-ally-img', u.skin)}<div class="mha-ally-info"><div class="mha-unit-name">${u.boss ? '<span class="mha-boss-tag">👑 头目</span>' : ''}${esc(u.name)} <span style="font-size:10.5px;color:#9fb2ca;font-weight:600">Lv.${u.lvl}</span> ${typeBadge(sp.type)}</div><div class="mha-unit-sub">${esc(pr.name)} · 你的伙伴</div>${hp}<div class="mha-statuses">${statusChips(u)}</div></div></div>`;
  }
  function pixelIntroSrc(sp) {
    const x = SPECIES[sp] || {};
    return (x.pixelImg || ('mha/pixel/' + sp + '.svg'));
  }
  function clearBattleIntro() {
    if (battle) battle.introSp = null;
    const el = document.querySelector('.mha-pixel-intro'); if (el) el.remove();
    const b = document.querySelector('.mha-battle'); if (b) b.classList.remove('mha-battle-intro');
  }
  function scheduleClearBattleIntro() { setTimeout(clearBattleIntro, 920); }
  function battleTitle() {
    if (!battle) return '';
    if (battle.kind === 'wild') return `野生 · ${SPECIES[battle.foeTeam[battle.foeIdx].sp].name}`;
    if (battle.kind === 'cup') return `新秀杯 · 第 ${battle.cupRound + 1}/5 轮`;
    if (battle.kind === 'fest') { const stg = (FESTIVAL.stages || [])[battle.festStage || 0] || {}; return `${FESTIVAL.title} · ${stg.name || '赛事'}`; }
    return `训练家 · ${battle.trainer ? battle.trainer.name : '对战'}`;
  }
  function battleHtml() {
    if (!battle) return '';
    if (battle.over && battle.result) return battleResultHtml();
    const ally = currentAlly(), foe = currentFoe();
    if (!ally || !foe) return '';
    const logHtml = battle.log.slice(-14).map((l) => `<p>${l}</p>`).join('');
    const reactionHtml = battle.reaction ? `<div class="mha-battle-reaction"><b>${battle.reactionSource === 'ai' ? '它的反应' : '它的小反应'}</b>：${esc(battle.reaction)}</div>` : '';
    const needSwitch = battle.needSwitch;
    const foot = needSwitch
      ? `<div class="mha-battle-tip">${esc(ally ? ally.name : '伙伴')}倒下了，选一位还能战斗的伙伴上场。</div><div class="mha-battle-bar" style="grid-template-columns:1fr"><button class="mha-btn primary" data-mha-action="battle-open-switch"><i>🔄</i>换人上场</button></div>`
      : `<div class="mha-battle-bar">
          <button class="mha-btn primary" data-mha-action="battle-open-moves"><i>⚔️</i>技能</button>
          <button class="mha-btn blue" data-mha-action="battle-open-switch"><i>🔄</i>换人</button>
          <button class="mha-btn orange" data-mha-action="battle-open-balls"><i>🔴</i>精灵球</button>
          <button class="mha-btn purple" data-mha-action="battle-open-feed"><i>🍃</i>投喂</button>
        </div>
        <div class="mha-battle-tip">${battle.canRun === false ? '' : '打不过可以点右上角认输/逃跑。'}</div>`;
    const introHtml = battle.introSp ? `<div class="mha-pixel-intro"><img class="mha-intro-img" src="${pixelIntroSrc(battle.introSp)}" alt=""></div>` : '';
    return `<div class="mha-battle ${battle.introSp ? 'mha-battle-intro' : ''}">
      ${introHtml}
      <div class="mha-battle-head">
        <button data-mha-action="battle-run" aria-label="离开">${battle.kind === 'wild' ? '🏃' : '🏳️'}</button>
        <div class="mha-battle-title">${esc(battleTitle())} · 第 ${battle.turn} 回合</div>
        <button data-mha-action="battle-open-help" aria-label="规则">?</button>
      </div>
      <div class="mha-arena">
        ${unitCardHtml(foe, 'foe')}
        ${unitCardHtml(ally, 'ally')}
        <div class="mha-battle-log" id="mha-battle-log">${logHtml || '<p>风从场地中间吹过去，双方都在等你先动。</p>'}</div>
        ${reactionHtml}
      </div>
      <div class="mha-battle-foot">${foot}</div>
    </div>`;
  }
  function battleSheetHtml(m) {
    const sheet = ui.sheet; if (!battle || !sheet) return '';
    const ally = currentAlly(); const foe = currentFoe();
    let inner = '';
    if (sheet.type === 'battleMoves' && ally) {
      const normalIds = (ally.moves || defaultMoves(ally.sp)).filter((id) => MOVES[id]);
      const anyUsable = normalIds.some((id) => (ally.cd[id] || 0) <= 0);
      const moveIds = anyUsable ? normalIds : ['struggle'];
      inner = `<div class="mha-sheet-head"><div class="mha-sheet-title">⚔️ 选一招</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
        <div class="mha-move-grid">${moveIds.map((id) => {
          const mv = MOVES[id]; const cd = ally.cd[id] || 0; const eff = mv.type === 'status' ? 1 : typeMul(mv.type, SPECIES[foe.sp].type);
          const effText = mv.type === 'status' ? '' : eff > 1.01 ? ' · 效果拔群' : eff < 0.99 ? ' · 效果一般' : '';
          return `<button class="mha-move-btn" data-mha-action="battle-move" data-move="${id}" ${cd > 0 ? 'disabled' : ''}>
            <div class="nm">${esc(mv.name)} ${mv.type === 'status' ? '<span class="mha-type-badge status">变化</span>' : typeBadge(mv.type)}</div>
            <div class="ds">${esc(mv.desc)}</div>
            <div class="pw">${mv.power ? `威力 ${mv.power}${mv.hits ? '×' + mv.hits : ''}` : '变化'} · 命中 ${mv.acc}%${cd > 0 ? ` · 冷却 ${cd}` : ''}${effText}</div>
          </button>`;
        }).join('')}</div>
        <button class="mha-btn ghost wide" data-mha-action="close-sheet" style="margin-top:8px">再想想</button>`;
      return `<div class="mha-overlay"><div class="mha-sheet">${inner}</div></div>`;
    }
    if (sheet.type === 'battleSwitch' && battle) {
      inner = `<div class="mha-sheet-head"><div class="mha-sheet-title">🔄 换谁上场</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
        ${battle.allyTeam.map((u, i) => `<button class="mha-option" data-mha-action="battle-switch" data-idx="${i}" ${u.hp <= 0 || i === battle.allyIdx ? 'disabled' : ''}>
          <div class="mha-option-emoji">${u.hp > 0 ? imgOf(u.sp, '', u.skin) : '💤'}</div>
          <div class="mha-option-main"><div class="mha-option-title">${esc(u.name)} <span class="mha-mini-tag">Lv.${u.lvl}</span> ${i === battle.allyIdx ? '<span class="mha-mini-tag team">当前</span>' : ''}</div><div class="mha-option-desc">体力 ${Math.max(0, u.hp)}/${u.maxHp}${u.hp <= 0 ? ' · 已倒下' : ''}${i === battle.allyIdx ? '' : (battle.needSwitch ? ' · 免费换上' : ' · 换人会消耗一回合')}</div></div>
          <div class="mha-option-side">${u.hp > 0 ? (i === battle.allyIdx ? '在场' : '上场') : '不能'}</div>
        </button>`).join('')}`;
      return `<div class="mha-overlay"><div class="mha-sheet">${inner}</div></div>`;
    }
    if (sheet.type === 'battleBalls') {
      if (battle.kind !== 'wild') return `<div class="mha-overlay"><div class="mha-sheet"><div class="mha-sheet-head"><div class="mha-sheet-title">🔴 精灵球</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div><div class="mha-panel-note">训练家的伙伴不能捕捉。想收服新伙伴，去地图的草丛里找野生的英雄兽吧。</div></div></div>`;
      ui.sheet = { type: 'balls', ctx: 'battle' }; // 复用弹层内容
      const html = ballsSheetHtml(m, ui.sheet);
      ui.sheet = { type: 'battleBalls' };
      return `<div class="mha-overlay"><div class="mha-sheet">${html}</div></div>`;
    }
    if (sheet.type === 'battleFeed') {
      const temp = { type: 'feed', target: 'wild', ctx: 'battle' };
      const html = feedSheetHtml(m, temp);
      return `<div class="mha-overlay"><div class="mha-sheet">${html}</div></div>`;
    }
    if (sheet.type === 'battleHelp') {
      return `<div class="mha-overlay"><div class="mha-sheet">${helpSheetHtml()}</div></div>`;
    }
    return '';
  }
  function battleResultHtml() {
    const r = battle.result || {}; const m = ensure(st());
    const rewards = (r.rewards || []).map((x) => typeof x === 'string' ? x : chip(x.text, x.cls || 'orange')).join('');
    let buttons = '';
    if (r.nextCup) buttons = `<button class="mha-btn primary" data-mha-action="result-continue">先收下这场胜利</button><button class="mha-btn orange" data-mha-action="result-cup-next">继续下一轮 →</button>`;
    else if (r.nextFest) buttons = `<button class="mha-btn primary" data-mha-action="result-continue">先收下这场胜利</button><button class="mha-btn orange" data-mha-action="result-fest-next">进入下一项 →</button>`;
    else if (r.retryFest) buttons = `<button class="mha-btn ghost" data-mha-action="result-continue">返回</button><button class="mha-btn primary" data-mha-action="result-retry">从障碍赛跑重新挑战</button>`;
    else if (r.retryCup) buttons = `<button class="mha-btn ghost" data-mha-action="result-continue">返回</button><button class="mha-btn primary" data-mha-action="result-retry">从第一轮重新挑战</button>`;
    else if (r.retryTrainer) buttons = `<button class="mha-btn ghost" data-mha-action="result-continue">返回</button><button class="mha-btn primary" data-mha-action="result-retry">再打一场</button>`;
    else buttons = `<button class="mha-btn primary wide" data-mha-action="result-continue">继续探索</button>`;
    return `<div class="mha-battle">
      <div class="mha-battle-head"><button data-mha-action="result-continue">←</button><div class="mha-battle-title">战斗记录</div><button style="opacity:0;pointer-events:none">·</button></div>
      <div class="mha-arena">
        <div class="mha-result">
          <div class="mha-result-kicker">${esc(r.kicker || '')}</div>
          <div class="mha-result-title">${esc(r.title || '')}</div>
          ${r.art ? imgOf(r.art) : ''}
          <div class="mha-result-line">${(r.lines || []).map((l) => esc(l)).join('<br>')}</div>
          ${rewards ? `<div class="mha-result-rewards">${rewards}</div>` : ''}
          ${r.trainerLine ? `<div class="mha-result-line" style="color:#fbd38d;margin-top:6px">“${esc(r.trainerLine)}”</div>` : ''}
          <div class="mha-result-actions">${buttons}</div>
        </div>
      </div>
    </div>`;
  }

  /* ================= 战斗：开始 ================= */
  function startWildBattle() {
    const m = ensure(st()); if (!m.wild) { toast('附近没有野生伙伴'); return; }
    if (busy || battle) return;
    const team = teamOf(m);
    if (!team.length) { toast('队伍里没有伙伴'); return; }
    const w = m.wild;
    const foe = makeUnit({ id: w.id, sp: w.sp, name: SPECIES[w.sp].name, lvl: w.lvl, pers: w.pers }, true);
    foe.maxHp = foe.hp = statsOf(w.sp, w.lvl, w.pers).hp;
    if (w.boss) {
      foe.boss = true;
      foe.maxHp = foe.hp = Math.round(foe.maxHp * 1.22);
      foe.stats.atk = Math.round(foe.stats.atk * 1.08);
      foe.stats.def = Math.round(foe.stats.def * 1.06);
    }
    const allies = team.map((c) => makeUnit(c, false));
    battle = {
      kind: 'wild', trainer: null, cupRound: 0, foeTeam: [foe], foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now(), introSp: w.sp
    };
    ui.sheet = null; ui.tab = 'explore';
    if (w.boss) addLog(`<b>👑 头目</b>的<b>${esc(foe.name)}</b>（Lv.${foe.lvl}）气势汹汹地挡在了路中间！`);
    else addLog(`野生的<b>${esc(foe.name)}</b>（Lv.${foe.lvl}）跳了出来！`);
    save(); render(); scheduleClearBattleIntro();
  }
  function startFestFlow(forceRestart) {
    const m = ensure(st()); if (busy || battle) return;
    if (!FESTIVAL.stages.length) { toast('体育祭还没准备好'); return; }
    if (forceRestart || !m.fest.active) { m.fest.active = true; m.fest.stage = 0; }
    save(); startFestBattle();
  }
  function startFestBattle() {
    const m = ensure(st()); const idx = clamp(m.fest.stage || 0, 0, FESTIVAL.stages.length - 1);
    const stg = FESTIVAL.stages[idx]; const team = teamOf(m); if (!team.length) { toast('队伍里没有伙伴'); return; }
    const tl = cupTeam(stg.foe);
    const foeTeam = tl.map((x) => { const u = makeUnit({ id: 'fest_' + x.sp + Math.random(), sp: x.sp, name: SPECIES[x.sp].name, lvl: x.lvl, pers: x.pers }, true); u.isWild = false; return u; });
    const allies = team.map((c) => makeUnit(c, false));
    lastBattleConfig = { type: 'fest', stage: idx };
    const tr = { id: 'fest_' + stg.id, name: stg.foe.name, title: stg.foe.title, avatar: stg.foe.avatar, color: stg.foe.color, intro: stg.intro, winLine: stg.winLine, loseLine: stg.loseLine, reward: 0 };
    battle = {
      kind: 'fest', trainer: tr, festStage: idx, cupRound: 0, foeTeam, foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now(), introSp: foeTeam[0].sp
    };
    ui.sheet = null; ui.tab = 'battle';
    addLog(`<b>${esc(FESTIVAL.title)}</b> · ${esc(stg.name)}：<b>${esc(stg.foe.name)}</b> 走上场！`);
    addLog(`规则：${esc(stg.rule)}`);
    addLog(`<b>${esc(stg.foe.name)}</b>：「${esc(stg.intro)}」`);
    save(); render(); scheduleClearBattleIntro();
  }
  function startTrainerBattle(id) {
    const m = ensure(st()); const tr = TRAINERS.find((t) => t.id === id); if (!tr) return;
    if (busy || battle) return;
    const team = teamOf(m); if (!team.length) { toast('队伍里没有伙伴'); return; }
    const foeTeam = trainerTeam(tr).map((x) => { const u = makeUnit({ id: 'foe_' + x.sp + Math.random(), sp: x.sp, name: SPECIES[x.sp].name, lvl: x.lvl, pers: x.pers }, true); u.isWild = false; return u; });
    const allies = team.map((c) => makeUnit(c, false));
    lastBattleConfig = { type: 'trainer', id };
    battle = {
      kind: 'trainer', trainer: tr, cupRound: 0, foeTeam, foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now(), introSp: foeTeam[0].sp
    };
    ui.sheet = null; ui.tab = 'explore';
    addLog(`${tr.name}向你发起了挑战！`);
    addLog(`<b>${esc(tr.name)}</b>：「${esc(tr.intro)}」`);
    save(); render(); scheduleClearBattleIntro();
  }
  function startCupFlow(forceRestart) {
    const m = ensure(st()); if (busy || battle) return;
    if (forceRestart || !m.cup.active) { m.cup.active = true; m.cup.wins = 0; }
    save(); startCupBattle();
  }
  function startCupBattle() {
    const m = ensure(st()); const idx = clamp(m.cup.wins || 0, 0, 4); const def = CUP_FOES[idx];
    const team = teamOf(m); if (!team.length) { toast('队伍里没有伙伴'); return; }
    const tl = cupTeam(def);
    const foeTeam = tl.map((x) => { const u = makeUnit({ id: 'cup_' + x.sp + Math.random(), sp: x.sp, name: SPECIES[x.sp].name, lvl: x.lvl, pers: x.pers }, true); u.isWild = false; return u; });
    const allies = team.map((c) => makeUnit(c, false));
    lastBattleConfig = { type: 'cup', round: idx };
    const tr = { id: 'cup_' + idx, name: def.name, title: def.title, avatar: def.avatar, color: def.color, intro: def.intro, winLine: def.winLine, loseLine: def.loseLine, moment: def.moment, reward: 0 };
    battle = {
      kind: 'cup', trainer: tr, cupRound: idx, foeTeam, foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now(), introSp: foeTeam[0].sp
    };
    ui.sheet = null; ui.tab = 'battle';
    addLog(`新秀杯第 ${idx + 1} 轮：<b>${esc(def.name)}</b> 站到了对面！`);
    addLog(`<b>${esc(def.name)}</b>：「${esc(def.intro)}」`);
    save(); render(); scheduleClearBattleIntro();
  }

  /* ================= 战斗：出招与结算 ================= */
  function speedOf(u) { return u.stats.spd * (u.slowedTurn === battle.turn ? 0.5 : 1); }
  function usableMoves(u) {
    const all = ((u.moves && u.moves.length ? u.moves : defaultMoves(u.sp)) || []).concat('struggle');
    return all.filter((id, i, arr) => MOVES[id] && arr.indexOf(id) === i && (u.cd[id] || 0) <= 0);
  }
  function aiChoose() {
    const foe = currentFoe(), ally = currentAlly();
    if (!foe || !ally) return { type: 'move', moveId: 'struggle' };
    const pr = PERSONALITIES[foe.pers] || PERSONALITIES.calm;
    const usable = usableMoves(foe).filter((id) => id !== 'struggle' || usableMoves(foe).length === 1);
    if (!usable.length) return { type: 'move', moveId: 'struggle' };
    if (pr.doze && Math.random() < pr.doze) return { type: 'doze' };
    const hpR = foe.hp / foe.maxHp;
    const has = (id) => usable.includes(id);
    if (abilityKeyOf(foe) === 'inherit' && has('heal_wool') && hpR < 0.46 && Math.random() < 0.72) return { type: 'move', moveId: 'heal_wool' };
    if (abilityKeyOf(foe) === 'harden' && has('harden') && !foe.hardened && hpR < 0.72 && Math.random() < 0.68) return { type: 'move', moveId: 'harden' };
    if (abilityKeyOf(foe) === 'form' && has('breathe') && !foe.formSwitched && battle.turn >= 2 && Math.random() < 0.42) return { type: 'move', moveId: 'breathe' };
    if (abilityKeyOf(foe) === 'charge' && has('fuse') && (foe.charge || 0) < 2 && Math.random() < 0.28) return { type: 'move', moveId: 'fuse' };
    if (!foe.shield && hpR < 0.66) {
      const shieldMove = usable.find((id) => MOVES[id] && MOVES[id].effect === 'shield');
      if (shieldMove && Math.random() < 0.24) return { type: 'move', moveId: shieldMove };
    }
    if (ally.burnTurns <= 0) {
      const burnMove = usable.find((id) => MOVES[id] && MOVES[id].effect === 'burn');
      if (burnMove && Math.random() < 0.34) return { type: 'move', moveId: burnMove };
    }
    if (ally.armorTurns <= 0) {
      const brk = usable.find((id) => MOVES[id] && MOVES[id].effect === 'armorBreak');
      if (brk && Math.random() < 0.3) return { type: 'move', moveId: brk };
    }
    const dmg = usable.filter((id) => MOVES[id] && MOVES[id].power > 0);
    if (!dmg.length) return { type: 'move', moveId: usable[0] };
    const scored = dmg.map((id) => {
      const mv = MOVES[id]; const eff = typeMul(mv.type, SPECIES[ally.sp].type);
      const stab = mv.type === SPECIES[foe.sp].type ? 1.12 : 1;
      let sc = (mv.power * (mv.hits || 1)) * eff * stab * (mv.acc / 100);
      if (abilityKeyOf(foe) === 'form' && foe.form === 'burn') sc *= 1.1;
      if (abilityKeyOf(foe) === 'charge' && (foe.charge || 0) >= 3 && mv.type === 'blast') sc *= 1.5;
      return { id, sc };
    }).sort((a, b) => b.sc - a.sc);
    if (pr.ai === 'aggr') return { type: 'move', moveId: scored[0].id };
    if (pr.ai === 'smart') return { type: 'move', moveId: Math.random() < 0.86 ? scored[0].id : pick(scored).id };
    return { type: 'move', moveId: Math.random() < 0.68 ? scored[0].id : pick(scored).id };
  }
  function addCharge(u, n, why) {
    if (!u || abilityKeyOf(u) !== 'charge' || u.hp <= 0) return;
    const before = u.charge || 0;
    u.charge = Math.min(3, before + n);
    if (before < 3 && u.charge >= 3) addLog(`<b>${esc(u.name)}</b>的引信亮了起来——蓄爆已满！`, 'good');
  }
  function dealDamage(attacker, defender, move, mvId) {
    let typeEff = typeMul(move.type, SPECIES[defender.sp].type);
    let stab = move.type === SPECIES[attacker.sp].type ? 1.15 : 1;
    let abilityMul = 1;
    let burst = false;
    if (abilityKeyOf(attacker) === 'form') {
      if (attacker.form === 'burn') abilityMul *= 1.22;
      if (attacker.form === 'ice' && move.type === 'ice') abilityMul *= 1.2;
    }
    if (abilityKeyOf(attacker) === 'charge' && move.type === 'blast' && (attacker.charge || 0) >= 3) {
      attacker.charge = 0; abilityMul *= 1.65; burst = true;
    }
    if (attacker.inherited && attacker.inherited.moveId === mvId) abilityMul *= 1.3;
    if (abilityKeyOf(defender) === 'form') {
      if (defender.form === 'ice') abilityMul *= 0.82;
      else abilityMul *= 1.08;
    }
    if (defender.hardened) abilityMul *= 0.5;
    const blocked = (defender.shield || 0) > 0;
    if (blocked) abilityMul *= 0.5;
    const defStat = Math.max(1, defender.stats.def * (defender.armorTurns > 0 ? 0.75 : 1));
    const crit = Math.random() < 0.08 ? 1.5 : 1;
    const variance = 0.9 + Math.random() * 0.2;
    const base = ((2 * attacker.lvl / 5 + 2) * (move.power || 30) * attacker.stats.atk / defStat) / 50 + 2;
    let dmg = Math.max(1, Math.round(base * typeEff * stab * crit * variance * abilityMul));
    if (burst) addLog(`<b>${esc(attacker.name)}</b>把三层蓄爆全压进了这一招！`, 'good');
    defender.hp = Math.max(0, defender.hp - dmg);
    const effText = typeEff > 1.01 ? '，效果拔群' : typeEff < 0.99 ? '，效果一般' : '';
    addLog(`<b>${esc(attacker.name)}</b>的「${esc(move.name)}」命中 <b>${esc(defender.name)}</b> <span class="hit">-${dmg}</span>${effText}${crit > 1 ? '（会心）' : ''}。`);
    if (blocked) {
      defender.shield = 0;
      addLog(`<b>${esc(defender.name)}</b>的护盾碎掉，挡下了这一下的大半伤害。`, 'good');
    }
    if (move.power > 0 && abilityKeyOf(defender) === 'charge' && defender.hp > 0) addCharge(defender, 1, '受击');
    if (move.power > 0 && abilityKeyOf(attacker) === 'charge' && move.type === 'blast' && attacker.hp > 0) addCharge(attacker, 1, '爆破');
    if (move.power > 0 && defender.hardened && attacker.hp > 0) {
      const reflect = Math.max(1, Math.round(dmg * 0.3));
      attacker.hp = Math.max(0, attacker.hp - reflect);
      addLog(`<b>${esc(defender.name)}</b>的硬化外壳反震了 <b>${esc(attacker.name)}</b> <span class="hit">-${reflect}</span>。`, 'bad');
    }
    return dmg;
  }
  function execMove(attacker, moveId) {
    if (!attacker || attacker.hp <= 0) return;
    const move = MOVES[moveId] || MOVES.struggle;
    const defender = attacker.side === 'ally' ? currentFoe() : currentAlly();
    if (!defender || defender.hp <= 0) return;
    const pr = PERSONALITIES[attacker.pers] || PERSONALITIES.calm;
    if (move.acc < 100 && Math.random() * 100 > move.acc) { addLog(`<b>${esc(attacker.name)}</b>的「${esc(move.name)}」落空了。`, 'bad'); return; }
    if (move.type === 'status') {
      if (move.effect === 'fuse') { addCharge(attacker, 1, '引信'); addLog(`<b>${esc(attacker.name)}</b>拉了一下引信，蓄爆 ${attacker.charge || 0}/3。`); }
      else if (move.effect === 'heal') {
        const heal = Math.max(1, Math.round(attacker.maxHp * 0.26)); attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        addLog(`<b>${esc(attacker.name)}</b>把自己裹进羊毛里，恢复了 <span class="good">+${heal}</span> 体力。`);
      } else if (move.effect === 'form') {
        attacker.form = attacker.form === 'ice' ? 'burn' : 'ice'; attacker.formSwitched = true;
        addLog(`<b>${esc(attacker.name)}</b>换了口气——进入${attacker.form === 'burn' ? '<span class="hit">燃烧形态</span>' : '<span class="good">冷静形态</span>'}。`);
      } else if (move.effect === 'harden') {
        attacker.hardened = true; attacker.slowedTurn = battle.turn + 1;
        addLog(`<b>${esc(attacker.name)}</b>把全身硬化成了岩块，本回合减伤并反震，下一回合会慢半拍。`, 'good');
      } else if (move.effect === 'shield') {
        if ((attacker.shield || 0) > 0) addLog(`<b>${esc(attacker.name)}</b>的护盾还在，稳稳挡着。`);
        else { attacker.shield = 0.5; addLog(`<b>${esc(attacker.name)}</b>撑起了一层护盾，下一次挨打只受一半伤害。`, 'good'); }
      }
      return;
    }
    const hits = move.hits || 1;
    for (let i = 0; i < hits; i++) {
      if (defender.hp <= 0) break;
      dealDamage(attacker, defender, move, moveId);
    }
    if (move.power > 0) attacker.lastMove = moveId;
    if (defender.hp <= 0) return;
    if (move.effect === 'slow' && Math.random() < (move.effectChance || 0.25)) {
      defender.slowedTurn = battle.turn + 1;
      addLog(`<b>${esc(defender.name)}</b>被绊住了，下一回合会慢半拍。`);
    }
    if (move.effect === 'burn' && Math.random() < (move.effectChance || 0.3)) {
      defender.burnTurns = 2;
      addLog(`<b>${esc(defender.name)}</b>被烫伤了——接下来 2 回合每回合末掉一点体力。`, 'bad');
    }
    if (move.effect === 'armorBreak' && Math.random() < (move.effectChance || 0.35)) {
      defender.armorTurns = 2;
      addLog(`<b>${esc(defender.name)}</b>的防御被敲裂了——接下来 2 回合防御下降。`, 'bad');
    }
  }
  async function execFoeTurn(action) {
    const foe = currentFoe(), ally = currentAlly();
    if (!foe || foe.hp <= 0 || !ally || ally.hp <= 0) return;
    if (action.type === 'doze' || battle.foeSkip) {
      battle.foeSkip = false;
      const pr = PERSONALITIES[foe.pers] || PERSONALITIES.calm;
      addLog(`<b>${esc(foe.name)}</b>${action.type === 'doze' ? '打了个哈欠，漏掉了这一回合。' : '还在嚼东西，没顾上出招。'}`, 'bad');
      return;
    }
    if (action.type !== 'move') return;
    await sleep(360);
    execMove(foe, action.moveId);
    await sleep(260);
  }
  function onAllyFaint(dead) {
    if (!battle || !dead || dead.side !== 'ally') return;
    const deku = battle.allyTeam.find((u) => abilityKeyOf(u) === 'inherit' && u.hp > 0 && u.id !== dead.id);
    if (!deku || deku.inherited) return;
    const mvId = dead.lastMove;
    if (!mvId || !MOVES[mvId] || !MOVES[mvId].power) return;
    deku.inherited = { moveId: mvId, name: MOVES[mvId].name };
    deku.stats.atk = Math.round(deku.stats.atk * 1.2);
    addLog(`<b>${esc(deku.name)}</b>接住了${esc(dead.name)}留下的「${esc(MOVES[mvId].name)}」——继承发动，攻击提升了！`, 'good');
  }
  function resolveFaints() {
    if (!battle || battle.over) return null;
    const foe = currentFoe();
    if (foe && foe.hp <= 0) {
      addLog(`<b>${esc(foe.name)}</b>倒下了。`, 'bad');
      const nextIdx = battle.foeTeam.findIndex((u, i) => i > battle.foeIdx && u.hp > 0);
      if (nextIdx < 0) { finishBattle('win'); return 'win'; }
      battle.foeIdx = nextIdx;
      const nf = currentFoe();
      addLog(`对手派出了 <b>${esc(nf.name)}</b>（Lv.${nf.lvl}）！`);
    }
    const ally = currentAlly();
    if (ally && ally.hp <= 0) {
      addLog(`<b>${esc(ally.name)}</b>倒下了。`, 'bad');
      onAllyFaint(ally);
      const nextAlive = aliveAllyIdx(battle.allyIdx);
      if (nextAlive < 0) { finishBattle('lose'); return 'lose'; }
      battle.needSwitch = true;
      addLog('轮到你了——换一位还能战斗的伙伴上场。');
      return 'switch';
    }
    return null;
  }
  function tickCds() {
    if (!battle) return;
    [currentAlly(), currentFoe()].forEach((u) => {
      if (!u) return;
      Object.keys(u.cd).forEach((k) => { if (u.cd[k] > 0) u.cd[k] -= 1; });
    });
  }
  function tickStatuses() {
    if (!battle || battle.over) return;
    [currentAlly(), currentFoe()].forEach((u) => {
      if (!u || u.hp <= 0) return;
      if ((u.burnTurns || 0) > 0) {
        const d = Math.max(1, Math.round(u.maxHp * 0.06));
        u.hp = Math.max(0, u.hp - d); u.burnTurns -= 1;
        addLog(`<b>${esc(u.name)}</b>被灼烧着，失去了 <span class="hit">${d}</span> 点体力。`, 'bad');
      }
      if ((u.armorTurns || 0) > 0) u.armorTurns -= 1;
    });
  }
  function cleanupRound() {
    if (!battle) return;
    [currentAlly(), currentFoe()].forEach((u) => { if (u) u.hardened = false; });
  }
  async function resolveRound(myAction, foeAction) {
    if (!battle || battle.over) return;
    const ally = currentAlly(), foe = currentFoe();
    if (!ally || !foe) return;
    const prio = (a) => a.type === 'move' ? (MOVES[a.moveId]?.priority || 0) : 6;
    const pA = prio(myAction), pF = prio(foeAction);
    let allyFirst = pA > pF || (pA === pF && (speedOf(ally) > speedOf(foe) || (speedOf(ally) === speedOf(foe) && Math.random() < 0.5)));
    if (myAction.type === 'switch') {
      // 换人：直接换，再让对手行动
      battle.allyIdx = myAction.idx; battle.needSwitch = false; battle.participants.push(currentAlly().id);
      addLog(`你换上了 <b>${esc(currentAlly().name)}</b>。`);
      render();
      await sleep(420);
      await execFoeTurn(foeAction);
      tickStatuses();
      cleanupRound();
      battle.turn++;
      const ft = resolveFaints();
      if (!battle.over) { battle.busy = false; save(); render(); }
      return;
    }
    if (myAction.type === 'ball') {
      const ended = await attemptCapture(myAction.ball, true);
      if (!ended && battle && !battle.over) {
        await execFoeTurn(foeAction);
        tickStatuses();
        cleanupRound();
        battle.turn++;
        resolveFaints();
      }
      if (battle && !battle.over && !battle.needSwitch) battle.busy = false;
      save(); render();
      return;
    }
    if (myAction.type === 'feed') {
      await execFeedInBattle(myAction.food);
      if (battle && !battle.over) {
        await execFoeTurn(foeAction);
        tickStatuses();
        cleanupRound();
        battle.turn++;
        resolveFaints();
      }
      if (battle && !battle.over && !battle.needSwitch) battle.busy = false;
      save(); render();
      return;
    }
    // 普通出招
    if (!allyFirst) {
      await execFoeTurn(foeAction);
      const r1 = resolveFaints();
      if (battle.over || r1 === 'switch') { cleanupRound(); battle.turn++; if (battle && !battle.over) battle.busy = false; save(); render(); return; }
      await sleep(380);
      if (currentAlly() && currentAlly().hp > 0) { execMove(currentAlly(), myAction.moveId); currentAlly().cd[myAction.moveId] = MOVES[myAction.moveId].cd + (MOVES[myAction.moveId].cd > 0 ? 1 : 0); }
    } else {
      execMove(ally, myAction.moveId);
      ally.cd[myAction.moveId] = MOVES[myAction.moveId].cd + (MOVES[myAction.moveId].cd > 0 ? 1 : 0);
      await sleep(300);
      const r1 = resolveFaints();
      if (battle.over) { battle.busy = false; save(); render(); return; }
      if (r1 === 'switch') { cleanupRound(); battle.turn++; battle.busy = false; save(); render(); return; }
      if (currentFoe() && currentFoe().hp > 0) { await execFoeTurn(foeAction); tickStatuses(); resolveFaints(); }
    }
    if (battle && battle.over) { battle.busy = false; save(); render(); return; }
    cleanupRound();
    battle.turn++;
    if (battle && !battle.over) battle.busy = false;
    save(); render();
  }
  /* CD 规则：在回合开始 tickCds 减 1，出招后设为 cd+1，避免“刚用完就能用” */

  /* ================= 战斗：玩家动作 ================= */
  async function playerMove(moveId) {
    if (!battle || battle.busy || battle.over || battle.needSwitch) return;
    const ally = currentAlly(); const mv = MOVES[moveId]; if (!ally || !mv) return;
    if ((ally.cd[moveId] || 0) > 0) { toast('这招还在冷却'); return; }
    if (moveId === 'struggle' && usableMoves(ally).some((x) => x !== 'struggle')) { toast('还有招式可以用'); return; }
    battle.busy = true; ui.sheet = null; tickCds(); render();
    const foeAction = aiChoose();
    await sleep(240);
    await resolveRound({ type: 'move', moveId }, foeAction);
  }
  async function playerSwitch(idx) {
    if (!battle || battle.busy || battle.over) return;
    const u = battle.allyTeam[idx]; if (!u || u.hp <= 0 || idx === battle.allyIdx) return;
    if (battle.needSwitch) {
      battle.allyIdx = idx; battle.needSwitch = false; battle.participants.push(u.id);
      addLog(`你换上了 <b>${esc(u.name)}</b>。`);
      ui.sheet = null; save(); render(); return;
    }
    battle.busy = true; ui.sheet = null; tickCds(); render();
    const foeAction = aiChoose();
    await sleep(200);
    await resolveRound({ type: 'switch', idx }, foeAction);
  }
  async function playerThrow(ballKey) {
    if (!battle || battle.busy || battle.over || battle.needSwitch) return;
    if (battle.kind !== 'wild') { toast('训练家的伙伴不能捕捉'); return; }
    if ((ensure(st()).items[ballKey] || 0) <= 0) { toast('这种球用完了'); return; }
    battle.busy = true; ui.sheet = null; tickCds(); render();
    const foeAction = aiChoose();
    await sleep(180);
    await resolveRound({ type: 'ball', ball: ballKey }, foeAction);
  }
  async function playerFeed(foodKey) {
    if (!battle || battle.busy || battle.over || battle.needSwitch) return;
    const m = ensure(st()); const w = m.wild;
    if (battle.kind !== 'wild' || !w) { toast('训练家的伙伴不吃野外的投喂'); return; }
    if ((w.fedCount || 0) >= 2) { toast('它已经吃饱了'); return; }
    if ((m.items.food[foodKey] || 0) <= 0) { toast('这种饲料没有了'); return; }
    battle.busy = true; ui.sheet = null; tickCds(); render();
    const foeAction = aiChoose();
    await sleep(180);
    await resolveRound({ type: 'feed', food: foodKey }, foeAction);
  }
  async function fleeWild() {
    if (!battle || battle.busy || battle.over) return;
    const m = ensure(st());
    addLog('你收起精灵球，退出了这场遭遇。');
    battle.over = true; battle.busy = false; battle.result = null;
    clearWild(m); m.nextSearchAt = st().clock + 2 * 60000;
    battle = null; ui.tab = 'explore'; ui.sheet = null; save(); render();
    toast('你离开了，野生伙伴也钻进了草丛');
  }
  function forfeitBattle() {
    if (!battle || battle.busy || battle.over) return;
    ui.sheet = null;
    const m = ensure(st());
    if (battle.kind === 'wild') { fleeWild(); return; }
    addLog('你选择了认输。', 'bad');
    finishBattle('lose', { forfeit: true });
  }

  /* ================= 战斗：投喂 ================= */
  async function execFeedInBattle(foodKey) {
    const s = st(); const m = ensure(s); const w = m.wild; if (!w) return;
    const food = FOODS[foodKey];
    m.items.food[foodKey] = Math.max(0, (m.items.food[foodKey] || 0) - 1);
    w.fedCount = (w.fedCount || 0) + 1;
    m.skins.feedTotal = (m.skins.feedTotal || 0) + 1; questOn('feed', 1); if (likesFood(w.sp, foodKey)) questOn('feed_liked', 1); refreshSkinUnlocks(m);
    const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
    w.catchBoost = Math.min(0.5, (w.catchBoost || 0) + 0.11 * (pr.feedMul || 1) * (food.boost || 1) * (likesFood(w.sp, foodKey) ? 1.35 : 1));
    w.mood = '放松了一点'; w.lastFeedTs = s.clock;
    battle.reaction = '它凑过来闻了闻……'; battle.reactionSource = 'local';
    addLog(`你把「${esc(food.name)}」递向 <b>${esc(SPECIES[w.sp].name)}</b>。`);
    render();
    const ctx = { sp: w.sp, pers: w.pers, foodKey, food, context: 'battle', firstFeed: w.fedCount === 1 };
    const reaction = await generateFeedReaction(ctx);
    w.reaction = reaction;
    if (battle) { battle.reaction = reaction.text; battle.reactionSource = reaction.source; }
    const skipP = pr.skipAfterFeed || 0.28;
    battle.foeSkip = Math.random() < skipP;
    save(); render();
    await sleep(420);
  }
  async function attemptCapture(ballKey, inBattle) {
    const s = st(); const m = ensure(s); const w = m.wild; if (!w) return true;
    if ((m.items[ballKey] || 0) <= 0) { toast('精灵球不够了'); return false; }
    m.items[ballKey] = Math.max(0, (m.items[ballKey] || 0) - 1);
    save();
    const p = catchChance(w, ballKey, inBattle);
    const roll = Math.random(); const ok = roll < p;
    const q = ok ? 0 : (roll - p) / Math.max(0.001, 1 - p);
    const shakes = ok ? 3 : (q < 0.33 ? 2 : q < 0.66 ? 1 : 0);
    await runBallAnimation(ok, shakes);
    if (ok) {
      const c = makeCreature(w.sp, w.lvl, w.pers, null);
      c.boss = !!w.boss;
      m.creatures.push(c);
      questOn('catch', 1);
      if (w.boss) questOn('boss', 1);
      const hr = new Date(s.clock).getHours();
      if (hr >= 19 || hr < 5) m.skins.nightCatch = true;
      refreshSkinUnlocks(m);
      let inTeam = false;
      if (m.team.length < 3) { m.team.push(c.id); inTeam = true; }
      m.dex[w.sp] = m.dex[w.sp] || { seen: 0, caught: 0 }; m.dex[w.sp].caught = (m.dex[w.sp].caught || 0) + 1;
      const place = w.placeName || placeInfo().name;
      clearWild(m);
      try { if (host.addMemoryEvent) host.addMemoryEvent(`在口袋柜柜里收服了一只${c.name}`); } catch (e) {}
      if (inBattle && battle) {
        const exp = Math.round((18 + (w.lvl || 5) * 6) * (w.boss ? 1.5 : 1)); const active = currentAlly();
        let ups = 0; if (active) ups = grantExp(creatureById(m, active.id) || c, exp);
        battle.over = true; battle.busy = false;
        battle.result = {
          outcome: 'caught', kicker: 'CAUGHT', title: '收服成功', art: c.sp,
          lines: [`精灵球晃了三下，停住了。`, `${c.name}（Lv.${c.lvl} · ${(PERSONALITIES[c.pers] || PERSONALITIES.calm).name}）从球里钻出来，看了看你。`, inTeam ? '它已经放进你的出战队伍。' : '队伍满了，它先待在盒子里。', `获得 ${exp} 点经验${ups ? `，升了 ${ups} 级` : ''}。`],
          rewards: [chip(`🔴 捕获于 ${place}`, 'teal')]
        };
      } else {
        const ups = 0;
        battle = null;
        toast(`${c.name} 收服成功！${inTeam ? '已加入队伍' : '已放进盒子里'}`, 3200);
        ui.tab = 'party'; ui.sheet = null;
        save(); render();
        return true;
      }
      save(); render();
      return true;
    }
    // 失败
    if (inBattle && battle) {
      addLog(`精灵球晃了 ${shakes || 1} 下，被 <b>${esc(SPECIES[w.sp].name)}</b>弹开了……`, 'bad');
      if (Math.random() < 0.16) {
        addLog(`${esc(SPECIES[w.sp].name)}受惊钻进了草丛，不见了。`, 'bad');
        clearWild(m);
        finishBattle('fled');
        return true;
      }
      save(); render();
      return false;
    } else {
      if (Math.random() < 0.2) {
        clearWild(m);
        toast(`${SPECIES[w.sp].name}受惊跑开了`, 2200);
      } else {
        w.mood = '警觉'; w.catchBoost = Math.max(0, (w.catchBoost || 0) - 0.03);
        toast(`球被弹开了，${SPECIES[w.sp].name}还在原地看着你`, 2200);
      }
      save(); render();
      return true;
    }
  }
  async function runBallAnimation(captured, shakes) {
    const app = document.getElementById('app-mha'); if (!app) return;
    const layer = document.createElement('div');
    layer.className = 'mha-ball-layer';
    layer.innerHTML = `<div class="mha-ball-stage"><div class="mha-ball-pulse"></div><div class="mha-ball"></div></div><div class="mha-ball-text">你投出了精灵球！</div>`;
    app.appendChild(layer);
    const ball = layer.querySelector('.mha-ball'); const text = layer.querySelector('.mha-ball-text'); const pulse = layer.querySelector('.mha-ball-pulse');
    await sleep(30);
    ball.classList.add('throw');
    await sleep(650);
    pulse.classList.add('go');
    for (let i = 0; i < shakes; i++) {
      ball.classList.remove('shake'); void ball.offsetWidth; ball.classList.add('shake');
      text.textContent = ['球晃了一下…', '球又晃了一下…', '只差一点点…'][i] || '球晃了一下…';
      await sleep(540);
    }
    if (captured) {
      ball.classList.remove('shake'); ball.classList.add('catch'); layer.classList.add('win');
      text.textContent = '咔哒——收进球里了！';
    } else {
      ball.classList.remove('shake'); ball.classList.add('pop');
      text.textContent = '球被弹开了！';
    }
    await sleep(920);
    layer.remove();
  }

  /* ================= 战斗：结束与奖励 ================= */
  function trainerRecord(m, id) {
    if (!m.trainers[id] || typeof m.trainers[id] !== 'object') m.trainers[id] = { wins: 0, losses: 0, lastRewardDay: '', lastMsg: '', lastMomentDay: '' };
    const r = m.trainers[id];
    if (typeof r.wins !== 'number') r.wins = 0;
    if (typeof r.losses !== 'number') r.losses = 0;
    if (typeof r.lastRewardDay !== 'string') r.lastRewardDay = '';
    if (typeof r.lastMsg !== 'string') r.lastMsg = '';
    if (typeof r.lastMomentDay !== 'string') r.lastMomentDay = '';
    return r;
  }
  function postNpcMoment(author, text, emoji, color) {
    const s = st(); if (!s) return;
    if (!Array.isArray(s.moments)) s.moments = [];
    const now = s.clock;
    s.moments.unshift({
      author, avatar: String(author).slice(0, 1), color: color || '#0d9488', text,
      time: hm(now), ts: now, image: { grad: 'linear-gradient(135deg,#0f766e,#1d4ed8)', emoji: emoji || '🐾' },
      likes: 3 + Math.floor(Math.random() * 12), liked: false, comments: []
    });
    if (s.moments.length > 80) s.moments.length = 80;
  }
  function participantsExp() {
    if (!battle) return [];
    const m = ensure(st()); const out = [];
    battle.participants.forEach((id) => {
      const c = creatureById(m, id); if (!c) return;
      const unit = battle.allyTeam.find((u) => u.id === id);
      const bossMul = (battle.foeTeam && battle.foeTeam[battle.foeIdx] && battle.foeTeam[battle.foeIdx].boss) ? 1.5 : 1;
      const base = Math.round((16 + (unit ? unit.lvl : c.lvl) * 8) * bossMul);
      const ups = grantExp(c, base);
      out.push({ c, exp: base, ups });
    });
    return out;
  }
  function memToday(s) { const d = new Date(s.clock); return `${d.getMonth() + 1}月${d.getDate()}日`; }
  function lastAllyDesc() {
    if (!battle) return '';
    const u = battle.allyTeam[battle.allyIdx] || battle.allyTeam[0];
    return u ? `${u.name} Lv.${u.lvl}` : '';
  }
  function rememberBattleOutcome(trainerName, playerWon, s, extra) {
    if (!TRAINER_NPC_WHITELIST.includes(trainerName)) return;
    const last = lastAllyDesc();
    const text = `${memToday(s)}在《口袋柜柜》里${playerWon ? '输给了玩家' : '赢了玩家'}${last ? `（玩家最后派出的是${last}）` : ''}${extra ? '，' + extra : ''}。`;
    try {
      if (typeof host.mhaNpcBattleMemory === 'function') host.mhaNpcBattleMemory(trainerName, text, playerWon ? 2 : 1);
    } catch (e) {}
  }
  function finishBattle(outcome, opts) {
    if (!battle || battle.over) return;
    const o = opts || {};
    const s = st(); const m = ensure(s); const today = dayKey(s.clock);
    battle.over = true; battle.busy = false; battle.needSwitch = false;
    let title = '', kicker = 'BATTLE', lines = [], rewards = [], trainerLine = '', art = '', retryCup = false, retryTrainer = false, nextCup = false, nextFest = false, retryFest = false;
    if (outcome === 'win') {
      const expRes = participantsExp();
      const ups = expRes.filter((x) => x.ups > 0);
      if (battle.kind === 'wild') {
        title = '战斗胜利'; kicker = 'WIN';
        art = battle.foeTeam[0].sp;
        lines = ['野生的伙伴退到了一边，喘着气看着你。', `出战的伙伴共获得 ${expRes.reduce((a, b) => a + b.exp, 0)} 点经验。`];
        if (ups.length) lines.push(ups.map((x) => `${x.c.name} 升到了 Lv.${x.c.lvl}`).join('，') + '。');
        if (battle.foeTeam[0] && battle.foeTeam[0].boss) { lines.push('头目被你打服了，它退进草丛里，没有再冲上来。'); questOn('boss', 1); }
        if (Math.random() < 0.36) { m.items.food.berry = (m.items.food.berry || 0) + 1; rewards.push(chip('🫐 树莓小饼 ×1', 'teal')); }
        questOn('win_wild', 1);
        clearWild(m);
      } else if (battle.kind === 'trainer') {
        const tr = battle.trainer; const rec = trainerRecord(m, tr.id);
        rec.wins += 1; rec.lastMsg = tr.winLine;
        rec.lastResult = { playerWon: true, day: today, text: `你击败了 ${tr.name}（最后上场：${lastAllyDesc()}）` };
        rememberBattleOutcome(tr.name, true, s);
        questOn('win_trainer', 1);
        let reward = 0; const firstToday = rec.lastRewardDay !== today;
        if (firstToday) { reward = trainerReward(tr); rec.lastRewardDay = today; addMoney(reward, `口袋柜柜 · 击败${tr.name}`, '🏆'); rewards.push(chip(`💰 ¥${reward}`, 'orange')); }
        if (rec.lastMomentDay !== today) {
          rec.lastMomentDay = today;
          postNpcMoment(tr.name, tr.moment, '🐾', tr.color);
        }
        title = '挑战成功'; kicker = 'WIN'; art = tr.team[0][0]; trainerLine = tr.winLine;
        lines = [`你战胜了 ${tr.name}。`, `出战的伙伴获得经验${ups.length ? '，' + ups.map((x) => `${x.c.name} 升到 Lv.${x.c.lvl}`).join('，') : ''}。`];
        if (!firstToday) lines.push('今天已经领过这位训练家的奖励，这场只算切磋。');
        retryTrainer = true;
      } else if (battle.kind === 'cup') {
        m.cup.wins = Math.min(5, battle.cupRound + 1);
        if (m.cup.wins >= 5) {
          m.cup.active = false;
          m.cup.champCount = (m.cup.champCount || 0) + 1;
          m.skins.champion = true; refreshSkinUnlocks(m);
          rememberBattleOutcome('爆豪胜己', true, s, '新秀杯决赛');
          title = '新秀杯冠军'; kicker = 'CHAMPION'; art = battle.foeTeam[0].sp; trainerLine = battle.trainer.loseLine;
          lines = [`五连胜！你拿下了这一届新秀杯。`, `出战的伙伴获得经验${ups.length ? '，' + ups.map((x) => `${x.c.name} 升到 Lv.${x.c.lvl}`).join('，') : ''}。`];
          if (m.cup.day !== today) {
            m.cup.day = today; addMoney(260, '口袋柜柜 · 新秀杯冠军奖金', '🏆'); m.items.great = (m.items.great || 0) + 2;
            rewards.push(chip('💰 ¥260', 'orange')); rewards.push(chip('🔵 高级球 ×2', 'blue'));
          } else {
            lines.push('今天的冠军奖金已经领过了，这次只记录战绩。');
            rewards.push(chip('🏅 已夺冠', 'teal'));
          }
          if (m.cup.day === today) postNpcMoment('新秀杯主办方', '新一届新秀杯冠军诞生了。奖杯上又多了一个名字。', '🏆', '#b45309');
        } else {
          m.cup.active = true;
          title = `第 ${m.cup.wins} 轮通过`; kicker = `ROUND ${m.cup.wins}/5`; art = battle.foeTeam[0].sp; trainerLine = battle.trainer.loseLine;
          lines = [`你击败了 ${battle.trainer.name}。`, `出战的伙伴获得经验${ups.length ? '，' + ups.map((x) => `${x.c.name} 升到 Lv.${x.c.lvl}`).join('，') : ''}。`];
          rewards.push(chip(`🏆 新秀杯 ${m.cup.wins}/5`, 'orange')); nextCup = true;
        }
      } else if (battle.kind === 'fest') {
        const stages = FESTIVAL.stages || []; const idx = battle.festStage || 0; const stg = stages[idx] || {};
        questOn('win_trainer', 1);
        if (idx >= stages.length - 1) {
          m.fest.active = false; m.fest.stage = 0; m.fest.count = (m.fest.count || 0) + 1;
          title = `${FESTIVAL.title}冠军`; kicker = 'CHAMPION'; art = battle.foeTeam[0].sp; trainerLine = stg.winLine;
          lines = [`${stages.map((x) => x.name).join('、')}全部通过！你拿下了这届${FESTIVAL.title}的冠军。`, `出战的伙伴获得经验${ups.length ? '，' + ups.map((x) => `${x.c.name} 升到 Lv.${x.c.lvl}`).join('，') : ''}。`];
          rememberBattleOutcome('爆豪胜己', true, s, `${FESTIVAL.title}1对1决赛`);
          if (m.fest.day !== today) {
            m.fest.day = today; addMoney(300, `口袋柜柜 · ${FESTIVAL.title}冠军奖金`, '🏆'); m.items.great = (m.items.great || 0) + 2;
            rewards.push(chip('💰 ¥300', 'orange')); rewards.push(chip('🔵 高级球 ×2', 'blue')); rewards.push(chip('🏅 称号：雄英体育祭冠军', 'teal'));
            postNpcMoment('爆豪胜己', '这届体育祭……冠军先让给你。下次不会了。', '🏅', '#f97316');
            try { if (host.pushPhoneNotif) host.pushPhoneNotif('mha', '欧尔麦特', 'PLUS ULTRA！体育祭冠军，干得漂亮！', '口袋柜柜'); } catch (e) {}
          } else {
            lines.push('今天的冠军奖励已经领过了，这次只记录战绩。');
            rewards.push(chip('🏅 已夺冠', 'teal'));
          }
        } else {
          m.fest.active = true; m.fest.stage = idx + 1;
          title = `${stg.name} · 通过`; kicker = `EVENT ${idx + 1}/${stages.length}`; art = battle.foeTeam[0].sp; trainerLine = stg.winLine;
          lines = [`你赢下了${stg.name}！下一项是${(stages[idx + 1] || {}).name || '下一项'}。`, `出战的伙伴获得经验${ups.length ? '，' + ups.map((x) => `${x.c.name} 升到 Lv.${x.c.lvl}`).join('，') : ''}。`];
          rewards.push(chip(`🏅 ${FESTIVAL.title} ${idx + 1}/${stages.length}`, 'orange')); nextFest = true;
        }
      }
    } else if (outcome === 'lose') {
      title = o.forfeit ? '已认输' : '战斗失败'; kicker = o.forfeit ? 'FORFEIT' : 'LOSE';
      if (battle.kind === 'wild') {
        art = battle.foeTeam[0].sp; lines = ['你和伙伴们退出了这场遭遇，在路边喘了口气。', '队伍已经恢复，下次可以把对方体力压低再捕捉。'];
        clearWild(m);
      } else if (battle.kind === 'trainer') {
        const tr = battle.trainer; const rec = trainerRecord(m, tr.id);
        rec.losses += 1; rec.lastMsg = tr.loseLine;
        rec.lastResult = { playerWon: false, day: today, text: `你输给了 ${tr.name}（最后上场：${lastAllyDesc()}）` };
        rememberBattleOutcome(tr.name, false, s);
        trainerLine = tr.loseLine; art = tr.team[0][0];
        lines = [`${tr.name} 赢下了这场切磋。`, '队伍已经恢复，可以再挑战一次。'];
        retryTrainer = true;
      } else if (battle.kind === 'cup') {
        m.cup.active = false; m.cup.wins = 0; trainerLine = battle.trainer.loseLine; art = battle.foeTeam[0].sp;
        if (battle.cupRound === 4) rememberBattleOutcome('爆豪胜己', false, s, '新秀杯决赛');
        lines = [`新秀杯的挑战停在了这一轮。`, '下次要从第一轮重新开始，队伍已经恢复。'];
        retryCup = true;
      } else if (battle.kind === 'fest') {
        const stg = (FESTIVAL.stages || [])[battle.festStage || 0] || {};
        m.fest.active = false; m.fest.stage = 0; trainerLine = stg.loseLine; art = battle.foeTeam[0].sp;
        if (battle.festStage === (FESTIVAL.stages || []).length - 1) rememberBattleOutcome('爆豪胜己', false, s, `${FESTIVAL.title}1对1决赛`);
        lines = [`${FESTIVAL.title}的挑战停在了「${stg.name || '这一项'}」。`, '下次要从障碍赛跑重新开始，队伍已经恢复。'];
        retryFest = true;
      }
    } else if (outcome === 'fled') {
      title = '它跑掉了'; kicker = 'ESCAPED'; art = battle.foeTeam[0].sp;
      lines = ['野生伙伴受惊钻进了草丛，这次没有收服成功。', '等一会儿再去地图上找找吧。'];
      clearWild(m);
    }
    battle.result = { outcome, title, kicker, lines, rewards, trainerLine, art, nextCup, retryCup, retryTrainer, nextFest, retryFest };
    save();
    render();
  }
  function handleResultContinue() {
    const r = battle && battle.result;
    if (!battle) return;
    const outcome = r && r.outcome;
    battle = null; ui.sheet = null;
    if (ui.tab !== 'party' && ui.tab !== 'dex' && ui.tab !== 'battle') ui.tab = 'explore';
    save(); render();
  }
  function handleResultRetry() {
    if (!battle) return;
    const kind = battle.kind; const trId = battle.trainer && battle.trainer.id;
    battle = null; ui.sheet = null;
    if (kind === 'cup') startCupFlow(true);
    else if (kind === 'fest') startFestFlow(true);
    else if (kind === 'trainer' && trId) startTrainerBattle(trId);
    else { ui.tab = 'explore'; render(); }
  }
  function handleResultCupNext() {
    if (!battle) return;
    battle = null; ui.sheet = null;
    const m = ensure(st()); m.cup.active = true;
    save(); startCupBattle();
  }
  function handleResultFestNext() {
    if (!battle) return;
    battle = null; ui.sheet = null;
    const m = ensure(st()); m.fest.active = true;
    save(); startFestBattle();
  }

  /* ================= 非战斗动作 ================= */
  function chooseStarter(sp) {
    const s = st(); const m = ensure(s); if (m.starterChosen) return;
    if (!SPECIES[sp]) sp = 'dynamy';
    const key = playerStarterKey(); const story = STARTER_STORIES[key];
    const pn = String((s.player && s.player.name) || '').replace(/\s+/g, '');
    const c = makeCreature(sp, 5, 'calm', null);
    c.mood = '正好奇地打量四周';
    m.creatures.push(c); m.team = [c.id];
    m.dex[sp] = { seen: 1, caught: 1 };
    if (!m.starterGiven) { ensureStarterStock(s, m); m.starterGiven = true; }
    m.starterChosen = true; m.nextSearchAt = 0;
    m.starterIntroSeen = true; m.starterStoryKey = key;
    ensureWilds(s, m);
    try { if (host.addMemoryEvent) host.addMemoryEvent(story.memory(c)); } catch (e) {}
    maybeSeedMoments(m);
    if (pn !== '爆豪胜己') postNpcMoment('爆豪胜己', '新秀杯的报名表我填了。别让我在半路碰到太弱的对手。', '💥', '#f97316');
    if (pn !== '轰焦冻') postNpcMoment('轰焦冻', '今天给轰猫换了冰形态。训练场的风很冷，它倒是很自在。', '❄️', '#3b82f6');
    if (pn !== '绿谷出久') postNpcMoment('绿谷出久', `刚领到第一只英雄兽${c.name}，回去要把它的习惯好好记进笔记里。`, '📓', '#10b981');
    save();
    maybeDailyNpcNotice();
    ui.tab = 'explore'; ui.sheet = null;
    ui.starterReveal = { sp, cid: c.id, key };
    render();
  }
  function finishStarterReveal() {
    if (!ui.starterReveal) return;
    const r = ui.starterReveal; ui.starterReveal = null;
    ui.tab = 'explore'; ui.sheet = null;
    render();
    const m = ensure(st());
    const c = r && (creatureById(m, r.cid) || m.creatures[0]);
    const nm = c ? c.name : (r && SPECIES[r.sp] ? SPECIES[r.sp].name : '伙伴');
    toast(`你和${nm}搭档了！去地图草丛里找找野生伙伴吧`, 3200);
  }
  function maybeSeedMoments(m) {
    if (m.seededMoments) return;
    m.seededMoments = true;
  }
  function searchWild() {
    const s = st(); const m = ensure(s);
    if (busy) return;
    if ((m.wilds || []).length >= 5) { toast('附近已经够热闹了，先去找地图上的伙伴吧'); return; }
    if (s.clock < (m.nextSearchAt || 0)) { toast('附近刚安静下来，再等一会儿'); return; }
    const ent = spawnWild(true, zoneOfPlayer(m));
    if (!ent) { toast('附近暂时没有新的动静'); return; }
    ui.sheet = null; save(); render();
  }
  async function doOverworldFeed(foodKey, target, id) {
    if (busy) return;
    const s = st(); const m = ensure(s);
    const food = FOODS[foodKey]; if (!food) return;
    if ((m.items.food[foodKey] || 0) <= 0) { toast('这种饲料没有了'); return; }
    if (target === 'wild') {
      const w = m.wild; if (!w) return;
      if ((w.fedCount || 0) >= 2) { toast('它已经吃饱了'); return; }
      busy = true; m.items.food[foodKey]--; w.fedCount = (w.fedCount || 0) + 1;
      m.skins.feedTotal = (m.skins.feedTotal || 0) + 1; questOn('feed', 1); if (likesFood(w.sp, foodKey)) questOn('feed_liked', 1); refreshSkinUnlocks(m);
      const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
      w.catchBoost = Math.min(0.5, (w.catchBoost || 0) + 0.11 * (pr.feedMul || 1) * (food.boost || 1) * (likesFood(w.sp, foodKey) ? 1.35 : 1));
      w.mood = '放松了一点'; w.lastFeedTs = s.clock;
      w.reaction = { text: '它凑过来闻了闻……', source: 'local' };
      ui.sheet = null; render();
      const reaction = await generateFeedReaction({ sp: w.sp, pers: w.pers, foodKey, food, context: 'wild', firstFeed: w.fedCount === 1 });
      w.reaction = reaction; busy = false; save(); render();
      return;
    }
    const c = creatureById(m, id); if (!c) return;
    const today = dayKey(s.clock);
    if (c.fedDay === today) { toast(`${c.name}今天已经吃过了`); return; }
    busy = true; m.items.food[foodKey]--; c.fedDay = today; c.lastFeedTs = s.clock; c.mood = '满足';
    m.skins.feedTotal = (m.skins.feedTotal || 0) + 1; questOn('feed', 1); if (likesFood(c.sp, foodKey)) questOn('feed_liked', 1); refreshSkinUnlocks(m);
    c.reactions = c.reactions || [];
    c.reactions.unshift({ text: '它凑过来闻了闻……', source: 'local', ts: s.clock, food: food.name });
    ui.sheet = { type: 'detail', id: c.id }; render();
    const reaction = await generateFeedReaction({ sp: c.sp, pers: c.pers, foodKey, food, context: 'owned', firstFeed: false });
    c.reactions[0] = { text: reaction.text, source: reaction.source, ts: s.clock, food: food.name };
    c.reactions = c.reactions.slice(0, 8);
    busy = false; save(); render();
  }
  function buyItem(key, kind) {
    const s = st(); const m = ensure(s);
    const info = kind === 'food' ? FOODS[key] : BALLS[kind];
    if (!info) return;
    if (!spendMoney(info.price, `口袋柜柜 · ${info.name}`, '🐾')) { toast(`余额不够，还差 ¥${(info.price - (Number(s.money) || 0)).toFixed(2)}`); return; }
    if (kind === 'food') m.items.food[key] = (m.items.food[key] || 0) + 1;
    else m.items[kind] = (m.items[kind] || 0) + 1;
    save(); render();
    toast(`买了一份${info.name}`, 1600);
  }
  function toggleTeam(id) {
    const s = st(); const m = ensure(s); const c = creatureById(m, id); if (!c) return;
    if (m.team.includes(id)) {
      if (m.team.length <= 1) { toast('队伍里至少要留一只伙伴'); return; }
      m.team = m.team.filter((x) => x !== id);
      toast(`${c.name}回到了盒子里`, 1800);
    } else {
      if (m.team.length >= 3) { toast('队伍最多带 3 只，先换下一只'); return; }
      m.team.push(id);
      toast(`${c.name}加入了出战队伍`, 1800);
    }
    save(); render();
  }
  function releaseCreature(id) {
    const s = st(); const m = ensure(s); const c = creatureById(m, id); if (!c) return;
    m.creatures = m.creatures.filter((x) => x.id !== id);
    m.team = m.team.filter((x) => x !== id);
    if (!m.creatures.length) { m.starterChosen = false; ui.starterPick = c.sp; }
    if (m.creatures.length && !m.team.length) m.team = [m.creatures[0].id];
    ui.sheet = null; save();
    toast(`${c.name}回到了野外`, 2200);
    render();
  }

  /* ================= NPC 通知与动态 ================= */
  function maybeDailyNpcNotice() {
    const s = st(); const m = ensure(s); if (!s || !m) return;
    const today = dayKey(s.clock);
    if (m.noticeDay === today) return;
    const h = new Date(s.clock).getHours();
    if (h < 8 || h > 23) return;
    m.noticeDay = today;
    const y = dayKey(s.clock - 86400000);
    let recent = null;
    TRAINERS.some((t) => {
      const r = m.trainers && m.trainers[t.id];
      if (r && r.lastResult && r.lastResult.day === y) { recent = { tr: t, won: !!r.lastResult.playerWon }; return true; }
      return false;
    });
    const tr = recent ? recent.tr : pick(TRAINERS);
    let msg;
    if (recent && recent.won) {
      msg = tr.id === 'bakugo' ? '昨天那场不算数。今天再来。' : (tr.id === 'deku' ? '昨天输给你了……我又想到新打法了！今天再来一场吧！' : '昨天那场，我想再打一次。');
    } else if (recent) {
      msg = tr.id === 'bakugo' ? '上次的结果，今天还想重温一遍吗？' : (tr.id === 'deku' ? '昨天谢谢指教！今天也来一场吧！' : '上次的打法，今天再试一次。');
    } else {
      msg = tr.id === 'bakugo' ? '新秀杯开打了。别让我等太久。' : (tr.id === 'deku' ? '今天也一起来切磋一下吧！我在新秀杯等你。' : '新秀杯报名了。想打的话，随时来。');
    }
    try { if (host.pushPhoneNotif) host.pushPhoneNotif('mha', tr.name, msg, '口袋柜柜'); } catch (e) {}
    save();
  }
  function onOpen() {
    const s = st(); if (!s) return;
    const m = ensure(s);
    if (!m.starterChosen) {
      ui.tab = 'explore'; ui.sheet = null;
      ui.starterPhase = m.starterIntroSeen ? 'pick' : 'story';
      if (ui.starterPhase === 'story') ui.starterStep = 0;
      ui.starterPick = defaultStarterPick(); ui.starterPickTouched = false; ui.starterReveal = null;
      render(); return;
    }
    refreshSkinUnlocks(m);
    maybeDailyNpcNotice();
    ensureWilds(s, m);
    render();
  }

  /* ================= 事件绑定 ================= */
  function bind() {
    const app = document.getElementById('app-mha');
    if (!app || app.__mhaBound) return;
    app.__mhaBound = true;
    app.addEventListener('click', async (e) => {
      if (mapRuntime && !e.target.closest('[data-mha-action], .mha-overlay, .mha-map-hud, .mha-wild-card, .mha-map-hint')) {
        handleMapTap(e); return;
      }
      const overlay = e.target.closest('.mha-overlay');
      if (overlay && e.target === overlay) {
        if (busy || (battle && battle.busy)) return;
        ui.sheet = null; render(); return;
      }
      const btn = e.target.closest('[data-mha-action]'); if (!btn) return;
      const action = btn.getAttribute('data-mha-action');
      if (action !== 'close' && action !== 'close-sheet' && action !== 'select-starter' && action !== 'confirm-starter' && action !== 'story-next' && action !== 'story-skip' && action !== 'starter-replay' && action !== 'starter-reveal-go' && action !== 'battle-open-help' && action !== 'result-continue' && action !== 'result-cup-next' && action !== 'result-retry' && action !== 'chat-send') {
        if (busy || (battle && battle.busy)) return;
      }
      switch (action) {
        case 'close': if (host.closeAllApps) host.closeAllApps(); else app.classList.remove('open'); return;
        case 'close-sheet': ui.sheet = null; render(); return;
        case 'select-starter': ui.starterPick = btn.dataset.sp; ui.starterPickTouched = true; render(); return;
        case 'confirm-starter': chooseStarter(ui.starterPick); return;
        case 'story-next': {
          const s = st(); const m = ensure(s); const story = STARTER_STORIES[playerStarterKey()];
          if ((Number(ui.starterStep) || 0) < story.beats.length - 1) { ui.starterStep = (Number(ui.starterStep) || 0) + 1; render(); return; }
          ui.starterPhase = 'pick'; m.starterIntroSeen = true; save(); render(); return;
        }
        case 'story-skip': {
          const s = st(); const m = ensure(s);
          ui.starterPhase = 'pick'; m.starterIntroSeen = true; save(); render(); return;
        }
        case 'starter-replay': ui.starterPhase = 'story'; ui.starterStep = 0; render(); return;
        case 'starter-reveal-go': finishStarterReveal(); return;
        case 'tab': ui.tab = btn.dataset.tab || 'explore'; ui.sheet = null; render(); return;
        case 'search': searchWild(); return;
        case 'start-battle': startWildBattle(); return;
        case 'open-balls': ui.sheet = { type: 'balls', ctx: btn.dataset.ctx || 'wild' }; render(); return;
        case 'open-feed': {
          const target = btn.dataset.target || 'wild';
          ui.sheet = target === 'wild' ? { type: 'feed', target: 'wild' } : { type: 'feed', target: 'owned', id: target };
          render(); return;
        }
        case 'open-sheet': {
          const sh = btn.dataset.sheet;
          if (sh === 'shop') ui.sheet = { type: 'shop' };
          else if (sh === 'help') ui.sheet = { type: 'help' };
          else ui.sheet = { type: sh, ctx: 'wild' };
          render(); return;
        }
        case 'shop': ui.sheet = { type: 'shop' }; render(); return;
        case 'feed': await doOverworldFeed(btn.dataset.food, btn.dataset.target || 'wild', btn.dataset.id); return;
        case 'ball': ui.sheet = null; busy = true; render(); await attemptCapture(btn.dataset.ball, false); busy = false; save(); render(); return;
        case 'buy': buyItem(btn.dataset.item, btn.dataset.kind); return;
        case 'creature-detail': ui.sheet = { type: 'detail', id: btn.dataset.id }; render(); return;
        case 'species-detail': ui.sheet = { type: 'species', sp: btn.dataset.sp }; render(); return;
        case 'toggle-team': toggleTeam(btn.dataset.id); return;
        case 'release': ui.sheet = { type: 'confirmRelease', id: btn.dataset.id }; render(); return;
        case 'confirm-release': releaseCreature(btn.dataset.id); return;
        case 'trainer-battle': startTrainerBattle(btn.dataset.id); return;
        case 'cup-start': startCupFlow(false); return;
        case 'battle-open-moves': ui.sheet = { type: 'battleMoves' }; render(); return;
        case 'battle-open-switch': ui.sheet = { type: 'battleSwitch' }; render(); return;
        case 'battle-open-balls': ui.sheet = { type: 'battleBalls' }; render(); return;
        case 'battle-open-feed': ui.sheet = { type: 'battleFeed' }; render(); return;
        case 'battle-open-help': ui.sheet = { type: 'battleHelp' }; render(); return;
        case 'battle-move': ui.sheet = null; await playerMove(btn.dataset.move); return;
        case 'battle-switch': {
          const idx = Number(btn.dataset.idx);
          ui.sheet = null; await playerSwitch(idx); return;
        }
        case 'battle-ball': ui.sheet = null; await playerThrow(btn.dataset.ball); return;
        case 'battle-feed': ui.sheet = null; await playerFeed(btn.dataset.food); return;
        case 'battle-run': if (battle && battle.kind === 'wild') { await fleeWild(); } else { ui.sheet = { type: 'confirmForfeit' }; render(); } return;
        case 'confirm-forfeit': forfeitBattle(); return;
        case 'result-continue': handleResultContinue(); return;
        case 'result-cup-next': handleResultCupNext(); return;
        case 'result-fest-next': handleResultFestNext(); return;
        case 'result-retry': handleResultRetry(); return;
        case 'set-skin': setSkin(ensure(st()), btn.dataset.id, btn.dataset.skin); return;
        case 'claim-quest': claimQuest(ensure(st()), btn.dataset.id); return;
        case 'claim-dex': claimDexReward(ensure(st()), Number(btn.dataset.n)); return;
        case 'pickup-tap': pickupTap(btn.dataset.id); return;
        case 'landmark-tap': ui.sheet = { type: 'landmark', id: btn.dataset.id }; render(); return;
        case 'easter-tap': ui.sheet = { type: 'easter', id: btn.dataset.id }; render(); return;
        case 'fest-start': startFestFlow(false); return;
        case 'toggle-style': {
          const m = ensure(st()); m.artStyle = artStyle(m) === 'mono' ? 'color' : 'mono';
          save(); render(); toast(m.artStyle === 'mono' ? '已切换为黑白画风' : '已切换为彩色画风', 1600); return;
        }
        case 'wild-tap': wildTap(btn.dataset.id); return;
        case 'close-wild': closeWild(); return;
        case 'trainer-tap': ui.sheet = { type: 'trainer', id: btn.dataset.id }; render(); return;
        case 'chat-open': openChatFor(btn.dataset.target); return;
        case 'chat-send': {
          const m2 = ensure(st());
          const txt = btn.dataset.text != null ? btn.dataset.text : '';
          await sendChat(m2, txt); return;
        }
        case 'edit-moves': ui.moveSlot = 0; ui.sheet = { type: 'moves', id: btn.dataset.id }; render(); return;
        case 'move-slot': ui.moveSlot = clamp(Number(btn.dataset.idx) || 0, 0, 3); render(); return;
        case 'equip-move': equipMove(ensure(st()), btn.dataset.move); return;
        default: break;
      }
    });
    /* 方向键：按住连续走 */
    app.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('[data-mha-dir]'); if (!btn) return;
      e.preventDefault();
      if (busy || battle || ui.sheet) return;
      try { btn.setPointerCapture && btn.setPointerCapture(e.pointerId); } catch (err) {}
      beginHold(btn.getAttribute('data-mha-dir'));
    });
    const endHoldEv = () => { endHold(); };
    app.addEventListener('pointerup', endHoldEv);
    app.addEventListener('pointercancel', endHoldEv);
    app.addEventListener('pointerleave', endHoldEv, true);
    /* 键盘：方向键/WASD 按住连续走，聊天框回车发送 */
    const keyDir = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      return ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' })[k] || null;
    };
    document.addEventListener('keydown', (e) => {
      if (!app.classList.contains('open')) return;
      const tgt = e.target;
      if (tgt && tgt.id === 'mha-chat-input') {
        if (e.key === 'Enter') { e.preventDefault(); const m = ensure(st()); sendChat(m, tgt.value || ''); }
        return;
      }
      if (battle || ui.sheet || !mapRuntime) return;
      const dir = keyDir(e);
      if (!dir) return;
      e.preventDefault(); stepPlayer(dir);
    });
    document.addEventListener('keyup', (e) => {
      if (!app.classList.contains('open') || !mapRuntime) return;
      const dir = keyDir(e);
      if (dir && mapRuntime.kbDir === dir) mapRuntime.kbDir = null;
    });
    window.addEventListener('blur', () => {
      if (mapRuntime) { mapRuntime.holdDir = null; mapRuntime.kbDir = null; }
    });
  }

  /* ================= 对外 ================= */
  window.renderMhaApp = function () { onOpen(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();