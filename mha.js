/* ============================================================
   英雄兽录 · MHA 动物伙伴收集对战
   依赖 window.__simPhone（app.js 末尾导出）
   ============================================================ */
(() => {
  'use strict';
  const host = window.__simPhone || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const hm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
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

  /* ================= 数据 ================= */
  const TYPES = {
    blast: { name: '爆破', emoji: '💥' },
    grass: { name: '草', emoji: '🌿' },
    ice: { name: '冰', emoji: '❄️' },
    rock: { name: '岩', emoji: '🪨' },
    fight: { name: '格斗', emoji: '🥊' }
  };
  /* 5 属性首尾克制环：爆破→冰/草；冰→草/岩；草→岩/格斗；岩→格斗/爆破；格斗→爆破/冰 */
  const BEATS = {
    blast: ['ice', 'grass'],
    ice: ['grass', 'rock'],
    grass: ['rock', 'fight'],
    rock: ['fight', 'blast'],
    fight: ['blast', 'ice']
  };
  const PERSONALITIES = {
    bold: { name: '好胜', desc: '出招更凶，喜欢挑效果拔群的技能。', atkMul: 1.06, mood: '跃跃欲试', ai: 'aggr' },
    shy: { name: '怕生', desc: '警戒心重，先投喂更容易放下戒心。', catch: -0.06, feedMul: 1.15, mood: '缩在一边', ai: 'random' },
    glutton: { name: '贪吃', desc: '一看到吃的就挪不动步，投喂效果更好，也更容易在吃时分神。', hpMul: 1.05, feedMul: 1.4, skipAfterFeed: 0.5, mood: '盯着你的口袋', ai: 'random' },
    clingy: { name: '粘人', desc: '爱跟在人脚边，喂过一次就会记住你。', spdMul: 1.05, feedMul: 1.1, mood: '歪头打量你', ai: 'status' },
    sleepy: { name: '爱睡', desc: '容易打瞌睡，偶尔会漏掉一回合。', defMul: 1.04, spdMul: 0.96, doze: 0.1, mood: '眼皮打架', ai: 'random' },
    calm: { name: '慢热', desc: '刚见面有点拘谨，熟了之后很稳。', defMul: 1.04, feedMul: 1.0, mood: '安静地看着你', ai: 'smart' }
  };
  const MOVES = {
    blast_burst: { name: '小爆破', type: 'blast', power: 42, acc: 100, cd: 0, desc: '弹出一小簇火花，稳定的小招。' },
    double_pop: { name: '双响炮', type: 'blast', power: 26, hits: 2, acc: 95, cd: 1, desc: '连续炸两下，每一下都可能叠蓄爆。' },
    grenade_roll: { name: '手雷滚', type: 'blast', power: 68, acc: 88, cd: 2, desc: '滚过去炸开，威力很高，但容易滚偏。' },
    fuse: { name: '引信', type: 'status', power: 0, acc: 100, cd: 2, effect: 'fuse', desc: '拉一下引信，蓄爆层数 +1。' },
    wool_charge: { name: '羊毛冲撞', type: 'fight', power: 52, acc: 100, cd: 0, desc: '团起蓬松的羊毛撞过去。' },
    vine_wrap: { name: '藤蔓缠绕', type: 'grass', power: 40, acc: 100, cd: 0, effect: 'slow', effectChance: 0.3, desc: '用藤蔓绊住对手，有机会让它下一回合慢半拍。' },
    heal_wool: { name: '治愈羊毛', type: 'status', power: 0, acc: 100, cd: 3, effect: 'heal', desc: '把自己裹进暖乎乎的羊毛里，恢复约四分之一的体力。' },
    relay_leap: { name: '接力一跃', type: 'grass', power: 64, acc: 95, cd: 1, desc: '带着队友的那一份跃出去；继承来的招式会更痛。' },
    ice_claw: { name: '冰晶爪', type: 'ice', power: 44, acc: 100, cd: 0, desc: '爪尖结出一层薄冰，干净利落。' },
    flame_tail: { name: '冷焰尾', type: 'blast', power: 48, acc: 100, cd: 0, desc: '尾巴尖一半冷一半烫；燃烧形态下更凶。' },
    frost_breath: { name: '霜冻吐息', type: 'ice', power: 62, acc: 92, cd: 1, effect: 'slow', effectChance: 0.28, desc: '吐出一口白霜，有机会冻慢对手。' },
    breathe: { name: '换气', type: 'status', power: 0, acc: 100, cd: 1, effect: 'form', desc: '在冷静/燃烧形态间切换；切换会消耗一回合。' },
    rock_wall: { name: '岩壁撞', type: 'rock', power: 50, acc: 100, cd: 0, desc: '把身体压成一块硬邦邦的岩壁撞过去。' },
    rock_fist: { name: '碎岩拳', type: 'fight', power: 55, acc: 95, cd: 1, desc: '硬碰硬的一拳，打完自己也有点震手。' },
    harden: { name: '硬化', type: 'status', power: 0, acc: 100, cd: 1, priority: 1, effect: 'harden', desc: '先手硬化：本回合减伤并反伤，下一回合会慢半拍。' },
    rend: { name: '撕裂', type: 'fight', power: 70, acc: 90, cd: 2, desc: '用硬化的爪子狠狠撕开，威力很大。' },
    struggle: { name: '挣扎', type: 'fight', power: 32, acc: 100, cd: 0, desc: '实在没招了，只能硬来一下。' }
  };
  const SPECIES = {
    dynamy: {
      no: '001', name: '爆炸蛋子', alias: 'だいなまちゃん', type: 'blast', kind: '手榴弹身体的小家伙',
      img: 'mha/dynamy.svg', catchRate: 0.44,
      stats: { hp: 68, atk: 17, def: 10, spd: 15 },
      abilityName: '蓄爆',
      abilityDesc: '每次受到攻击或使用爆破技会叠 1 层蓄爆（最多 3 层）；满层后下一发爆破技会消耗层数并大幅增伤。',
      moves: ['blast_burst', 'double_pop', 'grenade_roll', 'fuse'],
      intro: '整颗绿色的手榴弹身子，金色刺猬头，黑色眼罩，尾巴是一截灰色拉环。没有四肢，但移动起来一点也不慢。',
      hints: ['深夜的家里、河坊街', '阴雨或下雪天也容易遇到']
    },
    deku_sheep: {
      no: '002', name: '绿谷羊', alias: 'Deku Sheep', type: 'grass', kind: '四足蓬松羊毛羊',
      img: 'mha/deku_sheep.svg', catchRate: 0.48,
      stats: { hp: 76, atk: 14, def: 13, spd: 12 },
      abilityName: '继承',
      abilityDesc: '队伍里有伙伴倒下时，会接住它最后一招并获得加攻；之后使用继承来的招式伤害更高。',
      moves: ['wool_charge', 'vine_wrap', 'heal_wool', 'relay_leap'],
      intro: '整身蓝绿色的蓬松羊毛，大团炸毛绿发，垂着两只内侧粉色的长耳，四只脚上穿着红色高帮球鞋。',
      hints: ['清晨与白天的孤山公园、西湖', '咖啡馆、旧书店和画室附近']
    },
    shoto_cat: {
      no: '003', name: '轰猫', alias: 'Shortcat', type: 'ice', kind: '半冷半燃的异色瞳猫',
      img: 'mha/shoto_cat.svg', catchRate: 0.42,
      stats: { hp: 64, atk: 16, def: 10, spd: 17 },
      abilityName: '半冷半燃',
      abilityDesc: '可在冷静/燃烧形态间切换：冷静形态更耐打、冰系技能更强；燃烧形态攻击更凶，但自己也会更脆。切换消耗一回合。',
      moves: ['ice_claw', 'flame_tail', 'frost_breath', 'breathe'],
      intro: '一半红一半白的脸，异色瞳，尾尖一跳一跳地闪着冰晶和火苗。它睡觉时总要占两个位置。',
      hints: ['家里、咖啡馆、西湖边', '下雨或下雪时更常出现']
    },
    kirishima_dog: {
      no: '004', name: '切岛狗', alias: 'Red Riot Dog', type: 'rock', kind: '把身体硬化成岩块的狗',
      img: 'mha/kirishima_dog.svg', catchRate: 0.46,
      stats: { hp: 82, atk: 14, def: 16, spd: 9 },
      abilityName: '硬化',
      abilityDesc: '主动使用「硬化」时先手减伤并在本回合反伤，但下一回合速度会减半。越挨打越站得住。',
      moves: ['rock_wall', 'rock_fist', 'harden', 'rend'],
      intro: '红色刺猬头，颈圈上挂着 R 字领牌，背和肩头长着几块小岩片。看起来凶，其实很容易被夸得尾巴停不下来。',
      hints: ['白天的河坊街、孤山公园', '跑步或走动多的地方']
    }
  };
  const FOODS = {
    berry: { name: '树莓小饼', emoji: '🫐', price: 6, desc: '酸甜的小饼，几乎谁都爱吃。' },
    fish: { name: '小鱼干', emoji: '🐟', price: 8, desc: '咸香耐嚼，适合嘴馋的伙伴。' },
    honey: { name: '蜂蜜冻', emoji: '🍯', price: 8, desc: '甜丝丝的，吃完心情会变好。' }
  };
  const BALLS = {
    ball: { name: '精灵球', emoji: '🔴', price: 20, desc: '标准捕捉球，野外遇到伙伴时使用。' },
    great: { name: '高级球', emoji: '🔵', price: 60, desc: '捕捉率更高的球，球壳上有一圈蓝色反光。' }
  };
  const TRAINERS = [
    {
      id: 'deku', name: '绿谷久', title: '新人训练家', avatar: '谷', color: '#16a34a',
      quote: '我、我叫绿谷久！这是我的第一支队伍，请多指教！',
      intro: '我、我叫绿谷久！这是我的第一支队伍，请多指教！',
      winLine: '白线之外……你真的很强。下次我会带着新搭档再来！',
      loseLine: '太好了！我会把今天记在笔记本里！',
      team: [['deku_sheep', 5, 'shy'], ['kirishima_dog', 4, 'bold']],
      reward: 40,
      moment: '今天和一位新训练家打了一场，虽然输了，但学到了好多。'
    },
    {
      id: 'bakugo', name: '爆豪胜', title: '锋锐训练家', avatar: '爆', color: '#f97316',
      quote: '别磨蹭。要打就快点，我可没耐心等人。',
      intro: '别磨蹭。要打就快点，我可没耐心等人。',
      winLine: '哈？我居然输了？……行吧，下次绝对把你炸飞。',
      loseLine: '就这点本事？回去再练练吧。',
      team: [['dynamy', 6, 'bold'], ['shoto_cat', 5, 'calm']],
      reward: 65,
      moment: '今天有人来挑战我。结果？当然是我赢了。'
    },
    {
      id: 'shoto', name: '轰焦冻', title: '冷静训练家', avatar: '轰', color: '#3b82f6',
      quote: '你的队伍搭配……有点意思。来一场吧。',
      intro: '你的队伍搭配……有点意思。来一场吧。',
      winLine: '我输了。你的判断比我快。',
      loseLine: '承让。下次我会换一种打法。',
      team: [['shoto_cat', 6, 'calm'], ['deku_sheep', 5, 'shy']],
      reward: 55,
      moment: '今天给轰猫换了冰形态。训练场的风很冷，它倒是很自在。'
    }
  ];
  const CUP_FOES = [
    { name: '小森', title: '新秀杯 · 第一轮', avatar: '森', color: '#16a34a', scale: -1, team: [['deku_sheep', 5, 'shy']], intro: '我、我是小森！第一轮请多指教！', winLine: '呜……第一轮就结束了。', loseLine: '居然赢了！我手都在抖。', moment: '新秀杯第一轮赢了，手还在抖。' },
    { name: '阿铁', title: '新秀杯 · 第二轮', avatar: '铁', color: '#b45309', scale: 0, team: [['kirishima_dog', 5, 'bold'], ['dynamy', 5, 'glutton']], intro: '别看我这样，我和切岛狗可硬了！', winLine: '哎呀，撞到铁板了。', loseLine: '嘿嘿，赢了！', moment: '新秀杯第二轮，硬碰硬拿下了。' },
    { name: '凛', title: '新秀杯 · 第三轮', avatar: '凛', color: '#0284c7', scale: 0, team: [['shoto_cat', 6, 'calm'], ['deku_sheep', 5, 'clingy']], intro: '冷静一点，把每一回合都算清楚。', winLine: '算漏了一步。', loseLine: '嗯，打得不错。', moment: '新秀杯第三轮，冰系的手感找回来了。' },
    { name: '炎司', title: '新秀杯 · 第四轮', avatar: '炎', color: '#dc2626', scale: 1, team: [['dynamy', 7, 'bold'], ['kirishima_dog', 6, 'glutton']], intro: '第四轮了，来点真的。', winLine: '炸得漂亮……我输了。', loseLine: '这才是我想看的比赛。', moment: '新秀杯第四轮，爆炸声隔着屏幕都响。' },
    { name: '爆豪胜', title: '新秀杯 · 决赛', avatar: '爆', color: '#f97316', scale: 1, team: [['dynamy', 7, 'bold'], ['shoto_cat', 6, 'calm']], intro: '决赛？终于来了个能看的。别让我失望。', winLine: '……决赛输给你？行，给我记住。', loseLine: '哈，冠军还是我的。', moment: '新秀杯决赛拿下了。没什么好得意的，正常发挥。' }
  ];

  /* ================= 存档 ================= */
  const DEFAULT_ITEMS = () => ({ ball: 0, great: 0, food: { berry: 0, fish: 0, honey: 0 } });
  function ensure(s) {
    if (!s) return null;
    if (!s.mha || typeof s.mha !== 'object') s.mha = {};
    const m = s.mha;
    if (!m.items || typeof m.items !== 'object') m.items = DEFAULT_ITEMS();
    if (!m.items.food || typeof m.items.food !== 'object') m.items.food = { berry: 0, fish: 0, honey: 0 };
    ['ball', 'great'].forEach((k) => { m.items[k] = Math.max(0, Number(m.items[k]) || 0); });
    ['berry', 'fish', 'honey'].forEach((k) => { m.items.food[k] = Math.max(0, Number(m.items.food[k]) || 0); });
    if (!Array.isArray(m.creatures)) m.creatures = [];
    if (!Array.isArray(m.team)) m.team = [];
    m.team = m.team.filter((id) => m.creatures.some((c) => c.id === id)).slice(0, 3);
    if (!m.dex || typeof m.dex !== 'object') m.dex = {};
    if (!m.trainers || typeof m.trainers !== 'object') m.trainers = {};
    if (!m.cup || typeof m.cup !== 'object') m.cup = { active: false, wins: 0, day: '' };
    if (typeof m.cup.active !== 'boolean') m.cup.active = false;
    if (typeof m.cup.wins !== 'number') m.cup.wins = 0;
    if (typeof m.cup.day !== 'string') m.cup.day = '';
    if (typeof m.nextSearchAt !== 'number') m.nextSearchAt = 0;
    if (typeof m.noticeDay !== 'string') m.noticeDay = '';
    if (typeof m.seededMoments === 'boolean') { /* keep */ } else m.seededMoments = false;
    if (!m.wild || typeof m.wild !== 'object' || !SPECIES[m.wild.sp]) m.wild = null;
    if (typeof m.starterChosen !== 'boolean') m.starterChosen = m.creatures.length > 0;
    if (typeof m.starterGiven !== 'boolean') m.starterGiven = m.creatures.length > 0;
    m.v = 1;
    return m;
  }
  function creatureById(m, id) { return m.creatures.find((c) => c.id === id) || null; }
  function topLevel(m) {
    if (!m || !m.creatures.length) return 5;
    return Math.max(...m.creatures.map((c) => Number(c.lvl) || 5));
  }
  function newCreatureId() { return 'mha_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 9999).toString(36); }
  function makeCreature(sp, lvl, pers, name) {
    return {
      id: newCreatureId(), sp, name: name || SPECIES[sp].name, lvl: clamp(Number(lvl) || 5, 1, 50),
      exp: 0, pers: PERSONALITIES[pers] ? pers : 'calm', mood: PERSONALITIES[pers] ? PERSONALITIES[pers].mood : '安静地看着你',
      fedDay: '', lastFeedTs: 0, reactions: [], capturedAt: st().clock
    };
  }
  function ensureStarterStock(s, m) {
    m.items = { ball: 6, great: 1, food: { berry: 3, fish: 2, honey: 1 } };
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
  function imgOf(sp, cls) {
    return `<img src="${SPECIES[sp].img}" class="${cls || ''}" alt="${esc(SPECIES[sp].name)}">`;
  }
  function expNeed(lvl) { return 28 + lvl * 14; }
  function grantExp(c, amount) {
    if (!c || amount <= 0) return 0;
    c.exp = (Number(c.exp) || 0) + amount;
    let ups = 0;
    while (c.lvl < 50 && c.exp >= expNeed(c.lvl)) { c.exp -= expNeed(c.lvl); c.lvl++; ups++; }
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

  /* ================= 野生与性格 ================= */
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
  function pickWildSpecies(placeId, h, w) {
    const weights = { dynamy: 22, deku_sheep: 26, shoto_cat: 24, kirishima_dog: 28 };
    if (placeId === 'gushan' || placeId === 'xihu') { weights.deku_sheep += 24; weights.kirishima_dog += 10; }
    if (placeId === 'home') { weights.shoto_cat += 24; weights.dynamy += 10; }
    if (placeId === 'street') { weights.kirishima_dog += 20; weights.dynamy += 18; }
    if (placeId === 'cafe' || placeId === 'bookstore' || placeId === 'studio') { weights.deku_sheep += 15; weights.shoto_cat += 10; }
    if (h >= 21 || h < 6) { weights.dynamy += 26; weights.shoto_cat += 14; weights.sleepy = 1; }
    if (h >= 6 && h < 11) { weights.deku_sheep += 16; weights.kirishima_dog += 10; }
    if (w && (w.rain || w.snow)) { weights.shoto_cat += 30; }
    let total = 0; Object.keys(weights).forEach((k) => { total += weights[k]; });
    let r = Math.random() * total;
    for (const k of Object.keys(weights)) { r -= weights[k]; if (r <= 0) return k; }
    return 'deku_sheep';
  }
  function spawnWild(force) {
    const s = st(); const m = ensure(s); if (!s || !m) return null;
    if (battle) return null;
    if (!force && s.clock < (m.nextSearchAt || 0)) return null;
    const info = placeInfo(); const w = weatherInfo(); const h = new Date(s.clock).getHours();
    const sp = pickWildSpecies(info.id, h, w);
    const top = topLevel(m);
    const lvl = clamp(top + rand(-1, 2), 3, 30);
    const pers = pickPersonality(h, w);
    m.wild = {
      id: 'wild_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 999),
      sp, lvl, pers, mood: (PERSONALITIES[pers] || PERSONALITIES.calm).mood,
      catchBoost: 0, fedCount: 0, reaction: null, placeId: info.id, placeName: info.name, createdAt: s.clock
    };
    m.dex[sp] = m.dex[sp] || { seen: 0, caught: 0 };
    m.dex[sp].seen = (m.dex[sp].seen || 0) + 1;
    save();
    return m.wild;
  }
  function wildHint() {
    const info = placeInfo(); const h = new Date(st().clock).getHours();
    const lines = [];
    if (info.id === 'home') lines.push('家里安静，晚上常能听见窗台有动静');
    else if (info.id === 'gushan' || info.id === 'xihu') lines.push('湖边和公园里，草丛和长椅后面最容易藏着伙伴');
    else if (info.id === 'street') lines.push('街上人多，有些小家伙会躲在灯笼和摊位后面');
    else lines.push('这附近偶尔会有野生英雄兽路过');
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
    const kinds = { berry: 'berry', fish: 'fish', honey: 'honey' };
    const foodKind = kinds[ctx.foodKey] || 'berry';
    const pr = PERSONALITIES[ctx.pers] || PERSONALITIES.calm;
    if (ctx.context === 'wild' && ctx.firstFeed && Math.random() < 0.72) {
      return pick(PERS_REACTIONS[ctx.pers] || PERS_REACTIONS.calm);
    }
    return pick((LOCAL_REACTIONS[ctx.sp] && LOCAL_REACTIONS[ctx.sp][foodKind]) || ['它凑过来闻了闻，小口吃了起来。']);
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
    const sys = `你在一部模拟手机里扮演一只「${sp.name}」。它的种类是「${sp.kind}」，性格是「${pr.name}」：${pr.desc.replace(/[。；].*$/, '')}。现在有人递给它一份「${ctx.food.name}」。请只写它闻到或吃完后的一个细小反应，一句话，20~42个汉字。要像小动物，不要写成人台词，不要引号，不要解释，不要提“玩家”“AI”或游戏系统。`;
    const user = ctx.context === 'wild' ? '它第一次在野外遇到这个人，还有点警惕。写出它此刻的小反应。' : ctx.context === 'battle' ? '它正在和对方交手，却被这份食物分了神。写出它此刻的小反应。' : '这是养它的人递来的加餐，它已经很熟悉对方。写出它此刻的小反应。';
    try {
      const txt = await withTimeout(host.llmComplete(sys, user, 70), 6500);
      const clean = cleanReaction(txt);
      if (clean) return { text: clean, source: 'ai' };
    } catch (e) { /* 本地兜底 */ }
    return { text: local, source: 'local' };
  }

  /* ================= 运行期 UI 状态 ================= */
  let battle = null;
  let busy = false;
  let ui = { tab: 'explore', sheet: null, starterPick: 'dynamy', pendingFeed: false };
  let lastBattleConfig = null;

  /* ================= 渲染：通用小件 ================= */
  function chip(text, cls) { return `<span class="mha-chip ${cls || ''}">${text}</span>`; }
  function sceneClass() {
    const w = weatherInfo(); const h = new Date(st().clock).getHours();
    if (w.rain || w.snow) return 'rain';
    if (h >= 21 || h < 6) return 'night';
    return 'wild';
  }
  function sceneIcon(scene) {
    const w = weatherInfo(); const h = new Date(st().clock).getHours();
    if (w.snow) return '❄️';
    if (w.rain) return '🌧️';
    if (scene === 'night' || h >= 21 || h < 6) return '🌙';
    return '✨';
  }
  function teamOf(m) { return m.team.map((id) => creatureById(m, id)).filter(Boolean); }
  function caughtCount(m) { return Object.keys(m.dex || {}).filter((k) => m.dex[k] && m.dex[k].caught > 0).length; }
  function seenCount(m) { return Object.keys(m.dex || {}).filter((k) => m.dex[k] && m.dex[k].seen > 0).length; }
  function headerHtml(m, subtitle) {
    const info = placeInfo();
    const sub = subtitle || `${info.emoji} ${info.name} · ${timeLabel(st().clock)} · 图鉴 ${caughtCount(m)}/4`;
    return `<div class="mha-top">
      <button class="mha-back" data-mha-action="close" aria-label="返回桌面">←</button>
      <div class="mha-head"><div class="mha-head-title">🐾 英雄兽录</div><div class="mha-head-sub">${esc(sub)}</div></div>
      <button class="mha-bag" data-mha-action="shop">🎒 补给</button>
    </div>`;
  }
  function tabbarHtml() {
    const tabs = [['explore', '探索', '🧭'], ['party', '伙伴', '🐾'], ['dex', '图鉴', '📖'], ['battle', '对战', '🏆']];
    return `<nav class="mha-tabs">${tabs.map((t) => `<button class="mha-tab ${ui.tab === t[0] ? 'active' : ''}" data-mha-action="tab" data-tab="${t[0]}"><i>${t[2]}</i><span>${t[1]}</span></button>`).join('')}</nav>`;
  }

  /* ================= 渲染：开局选择 ================= */
  function starterHtml() {
    const picked = ui.starterPick || 'dynamy';
    const sp = SPECIES[picked]; const chosenPr = PERSONALITIES.calm;
    const stat = statsOf(picked, 5, 'calm');
    const cards = Object.keys(SPECIES).map((k) => {
      const x = SPECIES[k]; const pr = PERSONALITIES.calm;
      return `<button class="mha-starter-card ${k === picked ? 'sel' : ''}" data-mha-action="select-starter" data-sp="${k}">
        ${imgOf(k)}
        <div class="nm">${esc(x.name)}</div>
        <div style="margin-top:4px">${typeBadge(x.type)}</div>
        <div class="ds">${esc(x.kind)}</div>
        <div class="ab">特性 · ${esc(x.abilityName)}</div>
      </button>`;
    }).join('');
    return `<div class="mha-starter-overlay">
      <div class="mha-starter-kicker">HERO BEAST RECORD</div>
      <div class="mha-starter-title">选一只伙伴，开始记录</div>
      <div class="mha-starter-desc">旧掌机里亮起四只小家伙。它们会跟着你去不同的地方，在附近遇到野生伙伴，用精灵球收服、投喂，再一起上场。</div>
      <div class="mha-starter-grid">${cards}</div>
      <div class="mha-starter-detail">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b>${esc(sp.name)}</b> ${typeBadge(sp.type)} <span class="mha-mini-tag">Lv.5</span> <span class="mha-mini-tag">性格 · ${esc(chosenPr.name)}</span></div>
        <div style="margin-top:6px">${esc(sp.intro)}</div>
        <div style="margin-top:7px;color:#5eead4;font-weight:700">${esc(sp.abilityName)}</div>
        <div>${esc(sp.abilityDesc)}</div>
        <div style="margin-top:6px;color:#93a8c2">体力 ${stat.hp} · 攻击 ${stat.atk} · 防御 ${stat.def} · 速度 ${stat.spd}</div>
      </div>
      <button class="mha-btn primary wide mha-starter-go" data-mha-action="confirm-starter">就选${esc(sp.name)}，出发</button>
      <div style="font-size:10.5px;color:#7389a3;text-align:center;line-height:1.65;margin-top:9px">出发会获得 6 个精灵球、1 个高级球和一份初始饲料。之后可以在补给站补充。</div>
    </div>`;
  }

  /* ================= 渲染：探索 ================= */
  function exploreHtml(m) {
    const s = st(); const w = m.wild; const info = placeInfo(); const wi = weatherInfo();
    const scene = sceneClass();
    const team = teamOf(m);
    let hero = '';
    if (w) {
      const sp = SPECIES[w.sp]; const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
      const reactionHtml = w.reaction ? `<div class="mha-reaction"><span class="mha-reaction-tag">${w.reaction.source === 'ai' ? 'AI 即兴' : '小反应'}</span>${esc(w.reaction.text)}</div>` : '';
      hero = `<div class="mha-hero ${scene}">
        <div class="mha-hero-head"><div class="mha-hero-title">${sceneIcon(scene)} 附近的动静</div><div class="mha-hero-meta">${info.emoji} ${esc(info.name)} · ${timeLabel(s.clock)} · ${esc(weatherText(wi))}</div></div>
        <div class="mha-wild-stage"><div class="mha-wild-glow"></div>${imgOf(w.sp, 'mha-wild-img')}</div>
        <div class="mha-wild-name-row">
          <div><div class="mha-wild-name">${esc(sp.name)} <span style="font-size:12px;color:#9fb2ca;font-weight:600">Lv.${w.lvl}</span></div>
          <div class="mha-wild-sub">${esc(pr.name)} · ${esc(wildMood(w))}${w.fedCount ? ` · 已投喂 ${w.fedCount}/2` : ''}</div></div>
          ${typeBadge(sp.type)}
        </div>
        ${reactionHtml}
      </div>
      <div class="mha-actions">
        <button class="mha-btn primary" data-mha-action="start-battle">⚔️ 开打</button>
        <button class="mha-btn orange" data-mha-action="open-balls" data-ctx="wild">🔴 精灵球</button>
        <button class="mha-btn blue" data-mha-action="open-feed" data-target="wild">🍃 投喂</button>
      </div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="mha-btn ghost" style="flex:1" data-mha-action="open-sheet" data-sheet="help">📖 怎么玩</button>
        <button class="mha-btn ghost" style="flex:1" data-mha-action="search" ${s.clock < (m.nextSearchAt || 0) ? 'disabled' : ''}>🔎 换一只</button>
      </div>`;
    } else {
      const waitMin = Math.ceil(Math.max(0, (m.nextSearchAt || 0) - s.clock) / 60000);
      hero = `<div class="mha-hero ${scene}">
        <div class="mha-hero-head"><div class="mha-hero-title">${sceneIcon(scene)} 附近的动静</div><div class="mha-hero-meta">${info.emoji} ${esc(info.name)} · ${timeLabel(s.clock)} · ${esc(weatherText(wi))}</div></div>
        <div class="mha-wild-empty"><b>附近静悄悄的</b>${esc(wildHint())}</div>
      </div>
      <div class="mha-actions" style="grid-template-columns:1fr 1fr">
        <button class="mha-btn primary" data-mha-action="search" ${s.clock < (m.nextSearchAt || 0) ? 'disabled' : ''}>🔎 ${s.clock < (m.nextSearchAt || 0) ? `再等等（${waitMin} 分钟）` : '四处找找'}</button>
        <button class="mha-btn ghost" data-mha-action="open-sheet" data-sheet="help">📖 怎么玩</button>
      </div>`;
    }
    const teamStrip = team.length
      ? `<div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">🐾 今天同行</div><button class="mha-chat-link" data-mha-action="tab" data-tab="party" style="border:0;background:none;color:#5eead4;font-family:inherit;font-size:11px;cursor:pointer">管理队伍 ›</button></div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">${team.map((c) => `<span class="mha-team-pill">${imgOf(c.sp)}${esc(c.name)} Lv.${c.lvl}</span>`).join('')}</div></div>`
      : '';
    return `<div class="mha-status-row">
        ${chip(`${info.emoji} ${esc(info.name)}`, 'teal')}
        ${chip(`${timeLabel(s.clock)}`, 'blue')}
        ${chip(`🌤️ ${esc(weatherText(wi))}`, (wi.rain || wi.snow) ? 'blue' : '')}
        ${chip(`🔴 精灵球 ×${m.items.ball}`)}${chip(`🔵 高级球 ×${m.items.great}`)}
      </div>
      ${hero}
      ${teamStrip}
      <div class="mha-panel">
        <div class="mha-panel-head"><div class="mha-panel-title">🧭 这时出门</div><span class="mha-mini-tag">1x 真实时间</span></div>
        <div class="mha-panel-note">野生伙伴会跟着你所在的地点、时间和天气变：深夜的河坊街、雨雪里的湖边，都可能遇到不一样的小家伙。<br>遇到后可以先投喂再扔球；开打把体力压低，捕捉率也会更高。</div>
      </div>`;
  }

  /* ================= 渲染：伙伴 ================= */
  function creatureCardHtml(m, c) {
    const sp = SPECIES[c.sp]; const pr = PERSONALITIES[c.pers] || PERSONALITIES.calm;
    const inTeam = m.team.includes(c.id);
    const last = (c.reactions || [])[0];
    return `<div class="mha-creature-card ${inTeam ? 'team' : ''}" data-mha-action="creature-detail" data-id="${esc(c.id)}">
      ${imgOf(c.sp)}
      <div class="mha-creature-main">
        <div class="mha-creature-name">${esc(c.name)} <span style="font-size:11px;color:#9fb2ca;font-weight:600">Lv.${c.lvl}</span> ${typeBadge(sp.type)}</div>
        <div class="mha-creature-meta">${esc(pr.name)} · ${esc(c.mood || pr.mood)}</div>
        <div class="mha-creature-tags"><span class="mha-mini-tag ${inTeam ? 'team' : ''}">${inTeam ? '队伍中' : '盒子里'}</span><span class="mha-mini-tag">${esc(sp.abilityName)}</span>${last ? `<span class="mha-mini-tag">“${esc(last.text.slice(0, 16))}${last.text.length > 16 ? '…' : ''}”</span>` : ''}</div>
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
    return `<div class="mha-panel">
        <div class="mha-panel-head"><div class="mha-panel-title">📖 英雄兽图鉴</div><span class="mha-mini-tag">已收服 ${caughtCount(m)}/4</span></div>
        <div class="mha-panel-note">见过一面就会留在这里。图鉴不排强弱，只记录习性和它们自己的小脾气。</div>
      </div>
      <div class="mha-dex-grid">${cards}</div>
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
        <div class="mha-trainer-head"><div class="mha-avatar" style="background:${t.color}">${esc(t.avatar)}</div><div style="flex:1;min-width:0"><div class="mha-trainer-name">${esc(t.name)}</div><div class="mha-trainer-title">${esc(t.title)} · 战绩 ${wl}胜${ll}负</div></div><span class="mha-chip ${done ? '' : 'orange'}">${done ? '今日奖励已领' : '今日奖励 ¥' + t.reward}</span></div>
        <div class="mha-trainer-quote">“${esc(quote)}”</div>
        <div class="mha-trainer-team">${pills}</div>
        <div class="mha-trainer-actions"><button class="mha-btn ${done ? 'ghost' : 'primary'}" data-mha-action="trainer-battle" data-id="${t.id}">${done ? '再切磋（无奖励）' : '挑战'}</button></div>
      </div>`;
    }).join('');
    return `${cupCard}${cards}
      <div class="mha-panel"><div class="mha-panel-note">训练家和你在同一座城市玩《英雄兽录》。他们会在朋友圈发动态，也可能在手机通知里约你打一场；赢了之后当天首次获胜有奖金，钱会进支付宝余额和账单。</div></div>`;
  }

  /* ================= 渲染：弹层 ================= */
  function typeChartHtml() {
    return Object.keys(BEATS).map((t) => `<div class="mha-type-row">${typeBadge(t)}<span>克制</span>${BEATS[t].map((x) => typeBadge(x)).join('')}</div>`).join('');
  }
  function helpSheetHtml() {
    return `<div class="mha-sheet-head"><div class="mha-sheet-title">📖 怎么玩英雄兽录</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>
      <div class="mha-help-list">
        <p><b>遇到野生伙伴</b>：进入「探索」时，附近会根据地点、时间和天气出现一只野生英雄兽。点「四处找找」可以换一只（有几分钟冷却）。</p>
        <p><b>投喂</b>：野生伙伴最多喂 2 次，每次都会提高捕捉率，并让它更放松。吃的够多以后，它可能不再第一时间攻击。每个伙伴每天也能在「伙伴」里喂一次，留下它的小反应。</p>
        <p><b>精灵球</b>：可以直接在探索页扔球，也可以开打后把对方体力压低再扔球。高级球比普通球多 18% 捕捉率。球用完可以在补给站用支付宝余额买。</p>
        <p><b>对战</b>：1v1，队伍最多 3 只。每回合可以出招、换人、扔球、投喂或逃跑。训练家对战是 3v3，伙伴倒下后可以免费换下一只。</p>
        <p><b>属性克制</b></p>
        <div class="mha-type-chart">${typeChartHtml()}</div>
        <p style="margin-top:8px">克制 ×1.35，被抵抗 ×0.75；使用和自己属性相同的招式有 1.15 倍加成。蓄爆等特性会在战斗里自动生效。</p>
        <p><b>特性</b>：爆炸蛋子「蓄爆」叠满 3 层后下一发爆破技增伤；绿谷羊「继承」在队友倒下时接住其最后一招并加攻；轰猫「半冷半燃」在冷静/燃烧形态间切换；切岛狗「硬化」先手减伤反伤，但下一回合会慢半拍。</p>
        <p><b>恢复与奖励</b>：战斗结束后队伍自动回满。训练家每天首次获胜有奖金和新秀杯奖励；看「看 TA 的手机」时，也能在别人的手机里看到兽录。</p>
      </div>`;
  }
  function shopSheetHtml(m) {
    const s = st();
    const items = [
      { key: 'ball', kind: 'ball', name: '精灵球', emoji: '🔴', price: BALLS.ball.price, desc: '标准捕捉球，初始 6 个，用完来补。' },
      { key: 'great', kind: 'great', name: '高级球', emoji: '🔵', price: BALLS.great.price, desc: '捕捉率 +18%，球壳带一圈蓝色反光。' },
      { key: 'berry', kind: 'food', name: '树莓小饼', emoji: '🫐', price: FOODS.berry.price, desc: '酸甜小饼，几乎所有伙伴都爱吃。' },
      { key: 'fish', kind: 'food', name: '小鱼干', emoji: '🐟', price: FOODS.fish.price, desc: '咸香耐嚼，贪吃的伙伴会眼睛发亮。' },
      { key: 'honey', kind: 'food', name: '蜂蜜冻', emoji: '🍯', price: FOODS.honey.price, desc: '甜丝丝的，吃完心情会变好。' }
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
        note = `${esc(SPECIES[w.sp].name)}（${pr.name}）现在${esc(wildMood(w))}。最多还能喂 ${2 - (w.fedCount || 0)} 次；每喂一次都会提高捕捉率，也会触发它的小反应。`;
      }
    } else {
      const c = creatureById(m, sheet.id);
      if (!c) return '';
      title = `🍃 给 ${esc(c.name)} 加餐`;
      const today = dayKey(s.clock);
      if (c.fedDay === today) { note = `${esc(c.name)}今天已经吃过了，明天再喂吧。它的小反应还留在伙伴页里。`; disabledAll = true; }
      else note = `今天还没喂过。每个伙伴每天只能喂一次，吃什么会决定它留下怎样的小反应。`;
    }
    const rows = Object.keys(FOODS).map((k) => {
      const f = FOODS[k]; const count = m.items.food[k] || 0;
      return `<button class="mha-option" data-mha-action="${sheet.ctx === 'battle' ? 'battle-feed' : 'feed'}" data-food="${k}" ${sheet.ctx === 'battle' ? '' : (isWild ? 'data-target="wild"' : `data-target="owned" data-id="${esc(sheet.id || '')}"`)} ${disabledAll || count <= 0 ? 'disabled' : ''}>
        <div class="mha-option-emoji">${f.emoji}</div>
        <div class="mha-option-main"><div class="mha-option-title">${esc(f.name)} <span class="mha-mini-tag">×${count}</span></div><div class="mha-option-desc">${esc(f.desc)}</div></div>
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
  function movesHtml(sp) {
    return SPECIES[sp].moves.map((id) => {
      const mv = MOVES[id]; const t = TYPES[mv.type];
      return `<div class="mha-move-row"><div class="mha-move-main"><div class="mha-move-name">${esc(mv.name)} ${mv.type === 'status' ? '<span class="mha-type-badge status">变化</span>' : typeBadge(mv.type)} ${mv.cd > 0 ? `<span class="mha-mini-tag">冷却 ${mv.cd} 回合</span>` : ''}</div><div class="mha-move-desc">${esc(mv.desc)}</div></div><div class="mha-move-power">${mv.power ? `威力 ${mv.power}${mv.hits ? '×' + mv.hits : ''}` : '—'}</div></div>`;
    }).join('');
  }
  function speciesDetailHtml(sp, owned) {
    const x = SPECIES[sp]; const d = ensure(st()).dex[sp] || {}; const seen = (d.seen || 0) > 0, caught = (d.caught || 0) > 0;
    if (!seen) {
      return `<div class="mha-detail-hero" style="filter: grayscale(1);opacity:.7">${imgOf(sp)}</div>
        <div class="mha-detail-name" style="text-align:center">？？？</div>
        <div class="mha-detail-kicker" style="text-align:center">NO.${x.no} · 尚未遇见</div>
        <div class="mha-panel" style="margin-top:10px"><div class="mha-panel-note">在探索里遇到它之后，图鉴才会记下它的名字、属性和习性。<br>出没线索：${esc(x.hints.join('；'))}。</div></div>`;
    }
    return `<div class="mha-detail-hero">${imgOf(sp)}<div class="mha-detail-name">${esc(x.name)}</div><div class="mha-detail-kicker">NO.${x.no} · ${esc(x.alias)} · ${typeBadge(x.type)}</div></div>
      <div class="mha-panel"><div class="mha-panel-note">${esc(x.intro)}</div></div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">📊 Lv.5 基础能力</div></div>${statBarsHtml(sp, 5, 'calm')}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">✨ 特性 · ${esc(x.abilityName)}</div></div><div class="mha-panel-note">${esc(x.abilityDesc)}</div></div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">⚔️ 招式</div></div>${movesHtml(sp)}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">🗺️ 常出没</div></div><div class="mha-panel-note">${esc(x.hints.join('；'))}。</div></div>
      ${caught ? `<div class="mha-panel-note" style="text-align:center;color:#5eead4">已收服 ${d.caught} 只</div>` : ''}`;
  }
  function creatureDetailHtml(m, c) {
    const sp = SPECIES[c.sp]; const pr = PERSONALITIES[c.pers] || PERSONALITIES.calm; const inTeam = m.team.includes(c.id);
    const today = dayKey(st().clock); const fed = c.fedDay === today;
    const reactions = c.reactions || [];
    return `<div class="mha-detail-hero">${imgOf(c.sp)}<div class="mha-detail-name">${esc(c.name)}</div><div class="mha-detail-kicker">Lv.${c.lvl} · ${typeBadge(sp.type)} <span class="mha-mini-tag">${esc(pr.name)}</span></div></div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">现在</div><span class="mha-mini-tag">${inTeam ? '队伍中' : '盒子里'}</span></div>
        <div class="mha-panel-note">${esc(pr.desc)}<br>它现在的样子：<b>${esc(c.mood || pr.mood)}</b>${fed ? ' · 今天已经喂过' : ' · 今天还没喂'}</div>
        ${statBarsHtml(c.sp, c.lvl, c.pers)}
      </div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">✨ 特性 · ${esc(sp.abilityName)}</div></div><div class="mha-panel-note">${esc(sp.abilityDesc)}</div></div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">⚔️ 招式</div></div>${movesHtml(c.sp)}</div>
      <div class="mha-panel"><div class="mha-panel-head"><div class="mha-panel-title">🍃 它的小反应</div></div>
        ${reactions.length ? reactions.slice(0, 4).map((r) => `<div class="mha-reaction" style="margin-top:6px"><span class="mha-reaction-tag">${r.source === 'ai' ? 'AI 即兴' : '小反应'}</span>${esc(r.text)}</div>`).join('') : '<div class="mha-panel-note">还没有投喂记录。喂它一次，它会留下一个小反应。</div>'}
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
    else if (sheet.type === 'species') {
      const x = SPECIES[sheet.sp];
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
        <div class="mha-panel-note" style="margin-bottom:10px">认输会直接结束这场比赛；新秀杯会从第一轮重来。</div>
        <div style="display:flex;gap:8px"><button class="mha-btn ghost" style="flex:1" data-mha-action="close-sheet">继续打</button><button class="mha-btn danger" style="flex:1" data-mha-action="confirm-forfeit">认输</button></div>`;
    }
    else if (sheet.type === 'battleMoves' || sheet.type === 'battleSwitch' || sheet.type === 'battleFeed' || sheet.type === 'battleBalls') {
      return battleSheetHtml(m);
    }
    if (!body) return '';
    return `<div class="mha-overlay"><div class="mha-sheet">${body.indexOf('mha-sheet-head') >= 0 ? body : `<div class="mha-sheet-head"><div class="mha-sheet-title">${esc(title)}</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div>${body}`}</div></div>`;
  }

  /* ================= 渲染：主入口 ================= */
  function renderMhaApp() {
    const app = document.getElementById('app-mha'); if (!app) return;
    const s = st(); if (!s) return;
    const m = ensure(s);
    if (!m.starterChosen) { app.innerHTML = starterHtml(); return; }
    if (battle) {
      app.innerHTML = battleHtml() + sheetHtml(m);
      const log = $('#mha-battle-log'); if (log) log.scrollTop = log.scrollHeight;
      return;
    }
    let content = '';
    if (ui.tab === 'party') content = partyHtml(m);
    else if (ui.tab === 'dex') content = dexHtml(m);
    else if (ui.tab === 'battle') content = battleTabHtml(m);
    else content = exploreHtml(m);
    app.innerHTML = `<div class="mha-shell">
      ${headerHtml(m)}
      <div class="mha-content">${content}</div>
      ${tabbarHtml()}
    </div>${sheetHtml(m)}`;
  }
  function render() { try { renderMhaApp(); } catch (e) { console.warn('[mha] render error', e); } }

  /* ================= 战斗：单位与状态 ================= */
  function makeUnit(c, isWild) {
    const sp = c.sp; const lvl = c.lvl;
    const stt = statsOf(sp, lvl, c.pers);
    return {
      id: c.id, sp, name: c.name || SPECIES[sp].name, lvl, pers: c.pers || 'calm', isWild: !!isWild,
      side: isWild ? 'foe' : 'ally', stats: { ...stt }, hp: stt.hp, maxHp: stt.hp,
      charge: 0, form: sp === 'shoto_cat' ? 'ice' : '', formSwitched: false,
      hardened: false, slowedTurn: -1, inherited: null, lastMove: null, cd: {}, used: {}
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
    if (u.sp === 'dynamy') arr.push(`<span class="mha-status hot">蓄爆 ${u.charge || 0}/3</span>`);
    if (u.sp === 'shoto_cat') arr.push(`<span class="mha-status ${u.form === 'burn' ? 'hot' : 'cold'}">${u.form === 'burn' ? '燃烧形态' : '冷静形态'}</span>`);
    if (u.hardened) arr.push('<span class="mha-status pink">硬化中</span>');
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
      return `<div class="mha-foe-card">${imgOf(u.sp, 'mha-foe-img')}<div class="mha-foe-info"><div class="mha-unit-name">${esc(u.name)} <span style="font-size:10.5px;color:#9fb2ca;font-weight:600">Lv.${u.lvl}</span> ${typeBadge(sp.type)}</div><div class="mha-unit-sub">${esc(pr.name)}${u.isWild ? ' · 野生' : ' · 训练家的伙伴'}</div>${hp}<div class="mha-statuses">${statusChips(u)}</div></div></div>`;
    }
    return `<div class="mha-ally-card">${imgOf(u.sp, 'mha-ally-img')}<div class="mha-ally-info"><div class="mha-unit-name">${esc(u.name)} <span style="font-size:10.5px;color:#9fb2ca;font-weight:600">Lv.${u.lvl}</span> ${typeBadge(sp.type)}</div><div class="mha-unit-sub">${esc(pr.name)} · 你的伙伴</div>${hp}<div class="mha-statuses">${statusChips(u)}</div></div></div>`;
  }
  function battleTitle() {
    if (!battle) return '';
    if (battle.kind === 'wild') return `野生 · ${SPECIES[battle.foeTeam[battle.foeIdx].sp].name}`;
    if (battle.kind === 'cup') return `新秀杯 · 第 ${battle.cupRound + 1}/5 轮`;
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
    return `<div class="mha-battle">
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
      const normalIds = SPECIES[ally.sp].moves;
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
          <div class="mha-option-emoji">${u.hp > 0 ? imgOf(u.sp) : '💤'}</div>
          <div class="mha-option-main"><div class="mha-option-title">${esc(u.name)} <span class="mha-mini-tag">Lv.${u.lvl}</span> ${i === battle.allyIdx ? '<span class="mha-mini-tag team">当前</span>' : ''}</div><div class="mha-option-desc">体力 ${Math.max(0, u.hp)}/${u.maxHp}${u.hp <= 0 ? ' · 已倒下' : ''}${i === battle.allyIdx ? '' : (battle.needSwitch ? ' · 免费换上' : ' · 换人会消耗一回合')}</div></div>
          <div class="mha-option-side">${u.hp > 0 ? (i === battle.allyIdx ? '在场' : '上场') : '不能'}</div>
        </button>`).join('')}`;
      return `<div class="mha-overlay"><div class="mha-sheet">${inner}</div></div>`;
    }
    if (sheet.type === 'battleBalls') {
      if (battle.kind !== 'wild') return `<div class="mha-overlay"><div class="mha-sheet"><div class="mha-sheet-head"><div class="mha-sheet-title">🔴 精灵球</div><button class="mha-sheet-close" data-mha-action="close-sheet">×</button></div><div class="mha-panel-note">训练家的伙伴不能捕捉。想收服新伙伴，去探索页找野生的英雄兽吧。</div></div></div>`;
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
    const allies = team.map((c) => makeUnit(c, false));
    battle = {
      kind: 'wild', trainer: null, cupRound: 0, foeTeam: [foe], foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now()
    };
    ui.sheet = null; ui.tab = 'explore';
    addLog(`野生的<b>${esc(foe.name)}</b>（Lv.${foe.lvl}）跳了出来！`);
    save(); render();
  }
  function startTrainerBattle(id) {
    const m = ensure(st()); const tr = TRAINERS.find((t) => t.id === id); if (!tr) return;
    if (busy || battle) return;
    const team = teamOf(m); if (!team.length) { toast('队伍里没有伙伴'); return; }
    const foeTeam = trainerTeam(tr).map((x) => makeUnit({ id: 'foe_' + x.sp + Math.random(), sp: x.sp, name: SPECIES[x.sp].name, lvl: x.lvl, pers: x.pers }, true));
    const allies = team.map((c) => makeUnit(c, false));
    lastBattleConfig = { type: 'trainer', id };
    battle = {
      kind: 'trainer', trainer: tr, cupRound: 0, foeTeam, foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now()
    };
    ui.sheet = null;
    addLog(`${tr.name}向你发起了挑战！`);
    addLog(`<b>${esc(tr.name)}</b>：「${esc(tr.intro)}」`);
    save(); render();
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
    const foeTeam = tl.map((x) => makeUnit({ id: 'cup_' + x.sp + Math.random(), sp: x.sp, name: SPECIES[x.sp].name, lvl: x.lvl, pers: x.pers }, true));
    const allies = team.map((c) => makeUnit(c, false));
    lastBattleConfig = { type: 'cup', round: idx };
    const tr = { id: 'cup_' + idx, name: def.name, title: def.title, avatar: def.avatar, color: def.color, intro: def.intro, winLine: def.winLine, loseLine: def.loseLine, moment: def.moment, reward: 0 };
    battle = {
      kind: 'cup', trainer: tr, cupRound: idx, foeTeam, foeIdx: 0, allyTeam: allies, allyIdx: 0,
      turn: 1, busy: false, over: false, needSwitch: false, log: [], reaction: '', reactionSource: 'local',
      result: null, participants: [allies[0].id], startedAt: Date.now()
    };
    ui.sheet = null; ui.tab = 'battle';
    addLog(`新秀杯第 ${idx + 1} 轮：<b>${esc(def.name)}</b> 站到了对面！`);
    addLog(`<b>${esc(def.name)}</b>：「${esc(def.intro)}」`);
    save(); render();
  }

  /* ================= 战斗：出招与结算 ================= */
  function speedOf(u) { return u.stats.spd * (u.slowedTurn === battle.turn ? 0.5 : 1); }
  function usableMoves(u) {
    const all = SPECIES[u.sp].moves.concat('struggle');
    return all.filter((id) => (u.cd[id] || 0) <= 0);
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
    if (foe.sp === 'deku_sheep' && has('heal_wool') && hpR < 0.46 && Math.random() < 0.72) return { type: 'move', moveId: 'heal_wool' };
    if (foe.sp === 'kirishima_dog' && has('harden') && !foe.hardened && hpR < 0.72 && Math.random() < 0.68) return { type: 'move', moveId: 'harden' };
    if (foe.sp === 'shoto_cat' && has('breathe') && !foe.formSwitched && battle.turn >= 2 && Math.random() < 0.42) return { type: 'move', moveId: 'breathe' };
    if (foe.sp === 'dynamy' && has('fuse') && (foe.charge || 0) < 2 && Math.random() < 0.28) return { type: 'move', moveId: 'fuse' };
    const dmg = usable.filter((id) => MOVES[id] && MOVES[id].power > 0);
    if (!dmg.length) return { type: 'move', moveId: usable[0] };
    const scored = dmg.map((id) => {
      const mv = MOVES[id]; const eff = typeMul(mv.type, SPECIES[ally.sp].type);
      const stab = mv.type === SPECIES[foe.sp].type ? 1.12 : 1;
      let sc = (mv.power * (mv.hits || 1)) * eff * stab * (mv.acc / 100);
      if (foe.sp === 'shoto_cat' && foe.form === 'burn') sc *= 1.1;
      if (foe.sp === 'dynamy' && (foe.charge || 0) >= 3 && mv.type === 'blast') sc *= 1.5;
      return { id, sc };
    }).sort((a, b) => b.sc - a.sc);
    if (pr.ai === 'aggr') return { type: 'move', moveId: scored[0].id };
    if (pr.ai === 'smart') return { type: 'move', moveId: Math.random() < 0.86 ? scored[0].id : pick(scored).id };
    return { type: 'move', moveId: Math.random() < 0.68 ? scored[0].id : pick(scored).id };
  }
  function addCharge(u, n, why) {
    if (!u || u.sp !== 'dynamy' || u.hp <= 0) return;
    const before = u.charge || 0;
    u.charge = Math.min(3, before + n);
    if (before < 3 && u.charge >= 3) addLog(`<b>${esc(u.name)}</b>的引信亮了起来——蓄爆已满！`, 'good');
  }
  function dealDamage(attacker, defender, move, mvId) {
    const prA = PERSONALITIES[attacker.pers] || PERSONALITIES.calm;
    let typeEff = typeMul(move.type, SPECIES[defender.sp].type);
    let stab = move.type === SPECIES[attacker.sp].type ? 1.15 : 1;
    let abilityMul = 1;
    let burst = false;
    if (attacker.sp === 'shoto_cat') {
      if (attacker.form === 'burn') abilityMul *= 1.22;
      if (attacker.form === 'ice' && move.type === 'ice') abilityMul *= 1.2;
    }
    if (attacker.sp === 'dynamy' && move.type === 'blast' && (attacker.charge || 0) >= 3) {
      attacker.charge = 0; abilityMul *= 1.65; burst = true;
    }
    if (attacker.inherited && attacker.inherited.moveId === mvId) abilityMul *= 1.3;
    if (defender.sp === 'shoto_cat') {
      if (defender.form === 'ice') abilityMul *= 0.82;
      else abilityMul *= 1.08;
    }
    if (defender.hardened) abilityMul *= 0.5;
    const crit = Math.random() < 0.08 ? 1.5 : 1;
    const variance = 0.9 + Math.random() * 0.2;
    const base = ((2 * attacker.lvl / 5 + 2) * (move.power || 30) * attacker.stats.atk / Math.max(1, defender.stats.def)) / 50 + 2;
    let dmg = Math.max(1, Math.round(base * typeEff * stab * crit * variance * abilityMul));
    if (burst) addLog(`<b>${esc(attacker.name)}</b>把三层蓄爆全压进了这一招！`, 'good');
    defender.hp = Math.max(0, defender.hp - dmg);
    const effText = typeEff > 1.01 ? '，效果拔群' : typeEff < 0.99 ? '，效果一般' : '';
    addLog(`<b>${esc(attacker.name)}</b>的「${esc(move.name)}」命中 <b>${esc(defender.name)}</b> <span class="hit">-${dmg}</span>${effText}${crit > 1 ? '（会心）' : ''}。`);
    if (move.power > 0 && defender.sp === 'dynamy' && defender.hp > 0) addCharge(defender, 1, '受击');
    if (move.power > 0 && attacker.sp === 'dynamy' && move.type === 'blast' && attacker.hp > 0) addCharge(attacker, 1, '爆破');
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
      }
      return;
    }
    const hits = move.hits || 1;
    for (let i = 0; i < hits; i++) {
      if (defender.hp <= 0) break;
      dealDamage(attacker, defender, move, moveId);
    }
    if (move.power > 0) attacker.lastMove = moveId;
    if (move.effect === 'slow' && defender.hp > 0 && Math.random() < (move.effectChance || 0.25)) {
      defender.slowedTurn = battle.turn + 1;
      addLog(`<b>${esc(defender.name)}</b>被绊住了，下一回合会慢半拍。`);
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
    const deku = battle.allyTeam.find((u) => u.sp === 'deku_sheep' && u.hp > 0 && u.id !== dead.id);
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
      if (currentFoe() && currentFoe().hp > 0) { await execFoeTurn(foeAction); resolveFaints(); }
    }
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
    m.wild = null; m.nextSearchAt = st().clock + 2 * 60000;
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
    const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
    w.catchBoost = Math.min(0.4, (w.catchBoost || 0) + 0.11 * (pr.feedMul || 1));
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
      m.creatures.push(c);
      let inTeam = false;
      if (m.team.length < 3) { m.team.push(c.id); inTeam = true; }
      m.dex[w.sp] = m.dex[w.sp] || { seen: 0, caught: 0 }; m.dex[w.sp].caught = (m.dex[w.sp].caught || 0) + 1;
      const place = w.placeName || placeInfo().name;
      m.wild = null; m.nextSearchAt = s.clock + 2 * 60000;
      try { if (host.addMemoryEvent) host.addMemoryEvent(`在英雄兽录里收服了一只${c.name}`); } catch (e) {}
      if (inBattle && battle) {
        const exp = 18 + (w.lvl || 5) * 6; const active = currentAlly();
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
        m.wild = null; m.nextSearchAt = s.clock + 2 * 60000;
        finishBattle('fled');
        return true;
      }
      save(); render();
      return false;
    } else {
      if (Math.random() < 0.2) {
        m.wild = null; m.nextSearchAt = s.clock + 2 * 60000;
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
      const base = 16 + (unit ? unit.lvl : c.lvl) * 8;
      const ups = grantExp(c, base);
      out.push({ c, exp: base, ups });
    });
    return out;
  }
  function finishBattle(outcome, opts) {
    if (!battle || battle.over) return;
    const o = opts || {};
    const s = st(); const m = ensure(s); const today = dayKey(s.clock);
    battle.over = true; battle.busy = false; battle.needSwitch = false;
    let title = '', kicker = 'BATTLE', lines = [], rewards = [], trainerLine = '', art = '', retryCup = false, retryTrainer = false, nextCup = false;
    if (outcome === 'win') {
      const expRes = participantsExp();
      const ups = expRes.filter((x) => x.ups > 0);
      if (battle.kind === 'wild') {
        title = '战斗胜利'; kicker = 'WIN';
        art = battle.foeTeam[0].sp;
        lines = ['野生的伙伴退到了一边，喘着气看着你。', `出战的伙伴共获得 ${expRes.reduce((a, b) => a + b.exp, 0)} 点经验。`];
        if (ups.length) lines.push(ups.map((x) => `${x.c.name} 升到了 Lv.${x.c.lvl}`).join('，') + '。');
        if (Math.random() < 0.36) { m.items.food.berry = (m.items.food.berry || 0) + 1; rewards.push(chip('🫐 树莓小饼 ×1', 'teal')); }
        m.wild = null; m.nextSearchAt = s.clock + 2 * 60000;
      } else if (battle.kind === 'trainer') {
        const tr = battle.trainer; const rec = trainerRecord(m, tr.id);
        rec.wins += 1; rec.lastMsg = tr.winLine;
        let reward = 0; const firstToday = rec.lastRewardDay !== today;
        if (firstToday) { reward = tr.reward; rec.lastRewardDay = today; addMoney(reward, `英雄兽录 · 击败${tr.name}`, '🏆'); rewards.push(chip(`💰 ¥${reward}`, 'orange')); }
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
          title = '新秀杯冠军'; kicker = 'CHAMPION'; art = battle.foeTeam[0].sp; trainerLine = battle.trainer.loseLine;
          lines = [`五连胜！你拿下了这一届新秀杯。`, `出战的伙伴获得经验${ups.length ? '，' + ups.map((x) => `${x.c.name} 升到 Lv.${x.c.lvl}`).join('，') : ''}。`];
          if (m.cup.day !== today) {
            m.cup.day = today; addMoney(260, '英雄兽录 · 新秀杯冠军奖金', '🏆'); m.items.great = (m.items.great || 0) + 2;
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
      }
    } else if (outcome === 'lose') {
      title = o.forfeit ? '已认输' : '战斗失败'; kicker = o.forfeit ? 'FORFEIT' : 'LOSE';
      if (battle.kind === 'wild') {
        art = battle.foeTeam[0].sp; lines = ['你和伙伴们退出了这场遭遇，在路边喘了口气。', '队伍已经恢复，下次可以把对方体力压低再捕捉。'];
        m.wild = null; m.nextSearchAt = s.clock + 2 * 60000;
      } else if (battle.kind === 'trainer') {
        const tr = battle.trainer; const rec = trainerRecord(m, tr.id);
        rec.losses += 1; rec.lastMsg = tr.loseLine; trainerLine = tr.loseLine; art = tr.team[0][0];
        lines = [`${tr.name} 赢下了这场切磋。`, '队伍已经恢复，可以再挑战一次。'];
        retryTrainer = true;
      } else if (battle.kind === 'cup') {
        m.cup.active = false; m.cup.wins = 0; trainerLine = battle.trainer.loseLine; art = battle.foeTeam[0].sp;
        lines = [`新秀杯的挑战停在了这一轮。`, '下次要从第一轮重新开始，队伍已经恢复。'];
        retryCup = true;
      }
    } else if (outcome === 'fled') {
      title = '它跑掉了'; kicker = 'ESCAPED'; art = battle.foeTeam[0].sp;
      lines = ['野生伙伴受惊钻进了草丛，这次没有收服成功。', '等一会儿再去附近找找吧。'];
      m.wild = null; m.nextSearchAt = s.clock + 2 * 60000;
    }
    battle.result = { outcome, title, kicker, lines, rewards, trainerLine, art, nextCup, retryCup, retryTrainer };
    save();
    render();
  }
  function handleResultContinue() {
    const r = battle && battle.result;
    if (!battle) return;
    const outcome = r && r.outcome;
    battle = null; ui.sheet = null;
    if (ui.tab !== 'party' && ui.tab !== 'dex' && ui.tab !== 'battle') ui.tab = 'explore';
    const m = ensure(st());
    if (ui.tab === 'explore' && !m.wild) {
      if (st().clock >= (m.nextSearchAt || 0)) spawnWild();
    }
    save(); render();
  }
  function handleResultRetry() {
    if (!battle) return;
    const kind = battle.kind; const trId = battle.trainer && battle.trainer.id;
    battle = null; ui.sheet = null;
    if (kind === 'cup') startCupFlow(true);
    else if (kind === 'trainer' && trId) startTrainerBattle(trId);
    else { ui.tab = 'explore'; render(); }
  }
  function handleResultCupNext() {
    if (!battle) return;
    battle = null; ui.sheet = null;
    const m = ensure(st()); m.cup.active = true;
    save(); startCupBattle();
  }

  /* ================= 非战斗动作 ================= */
  function chooseStarter(sp) {
    const s = st(); const m = ensure(s); if (m.starterChosen) return;
    if (!SPECIES[sp]) sp = 'dynamy';
    const c = makeCreature(sp, 5, 'calm', null);
    c.mood = '正好奇地打量四周';
    m.creatures.push(c); m.team = [c.id];
    m.dex[sp] = { seen: 1, caught: 1 };
    if (!m.starterGiven) { ensureStarterStock(s, m); m.starterGiven = true; }
    m.starterChosen = true; m.nextSearchAt = 0;
    try { if (host.addMemoryEvent) host.addMemoryEvent(`在英雄兽录里选了${c.name}作为第一只伙伴`); } catch (e) {}
    maybeSeedMoments(m);
    postNpcMoment('爆豪胜', '新秀杯的报名表我填了。别让我在半路碰到太弱的对手。', '💥', '#f97316');
    postNpcMoment('轰焦冻', '今天给轰猫换了冰形态。训练场的风很冷，它倒是很自在。', '❄️', '#3b82f6');
    save();
    maybeDailyNpcNotice();
    spawnWild(true);
    ui.tab = 'explore'; ui.sheet = null;
    render();
    toast(`你和${c.name}搭档了！先去附近看看有没有野生伙伴`, 3200);
  }
  function maybeSeedMoments(m) {
    if (m.seededMoments) return;
    m.seededMoments = true;
  }
  function searchWild() {
    const s = st(); const m = ensure(s);
    if (busy) return;
    if (s.clock < (m.nextSearchAt || 0)) { toast('附近刚安静下来，再等一会儿'); return; }
    const old = m.wild; m.wild = null;
    const w = spawnWild(true);
    if (!w) { m.wild = old; toast('附近暂时没有新的动静'); }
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
      const pr = PERSONALITIES[w.pers] || PERSONALITIES.calm;
      w.catchBoost = Math.min(0.4, (w.catchBoost || 0) + 0.11 * (pr.feedMul || 1));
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
    if (!spendMoney(info.price, `英雄兽录 · ${info.name}`, '🐾')) { toast(`余额不够，还差 ¥${(info.price - (Number(s.money) || 0)).toFixed(2)}`); return; }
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
    const tr = pick(TRAINERS);
    try {
      if (host.pushPhoneNotif) host.pushPhoneNotif('mha', tr.name, tr.id === 'bakugo' ? '新秀杯开打了。别让我等太久。' : (tr.id === 'deku' ? '今天也一起来切磋一下吧！我在新秀杯等你。' : '新秀杯报名了。想打的话，随时来。'), '英雄兽录');
    } catch (e) {}
    save();
  }
  function onOpen() {
    const s = st(); if (!s) return;
    const m = ensure(s);
    if (!m.starterChosen) { ui.tab = 'explore'; ui.sheet = null; render(); return; }
    maybeDailyNpcNotice();
    if (!battle) {
      if (!m.wild && s.clock >= (m.nextSearchAt || 0)) spawnWild(true);
      if (ui.tab === 'explore' && !m.wild && s.clock >= (m.nextSearchAt || 0)) spawnWild(true);
    }
    render();
  }

  /* ================= 事件绑定 ================= */
  function bind() {
    const app = document.getElementById('app-mha');
    if (!app || app.__mhaBound) return;
    app.__mhaBound = true;
    app.addEventListener('click', async (e) => {
      const overlay = e.target.closest('.mha-overlay');
      if (overlay && e.target === overlay) {
        if (busy || (battle && battle.busy)) return;
        ui.sheet = null; render(); return;
      }
      const btn = e.target.closest('[data-mha-action]'); if (!btn) return;
      const action = btn.getAttribute('data-mha-action');
      if (action !== 'close' && action !== 'close-sheet' && action !== 'select-starter' && action !== 'confirm-starter' && action !== 'battle-open-help' && action !== 'result-continue' && action !== 'result-cup-next' && action !== 'result-retry') {
        if (busy || (battle && battle.busy)) return;
      }
      switch (action) {
        case 'close': if (host.closeAllApps) host.closeAllApps(); else app.classList.remove('open'); return;
        case 'close-sheet': ui.sheet = null; render(); return;
        case 'select-starter': ui.starterPick = btn.dataset.sp; render(); return;
        case 'confirm-starter': chooseStarter(ui.starterPick); return;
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
        case 'result-retry': handleResultRetry(); return;
        default: break;
      }
    });
    /* 冷却倒计时刷新 */
    setInterval(() => {
      try {
        const s = st(); const m = s && ensure(s); if (!s || !m) return;
        const appEl = document.getElementById('app-mha');
        if (!appEl || !appEl.classList.contains('open')) return;
        if (busy || battle || ui.sheet || !m.starterChosen) return;
        if (ui.tab === 'explore' && !m.wild && s.clock >= (m.nextSearchAt || 0)) {
          const w = spawnWild(true); if (w) render();
        } else if (ui.tab === 'explore' && !m.wild) {
          const btn = appEl.querySelector('[data-mha-action="search"]');
          if (btn && !btn.disabled) render();
        }
      } catch (e) {}
    }, 5000);
  }

  /* ================= 对外 ================= */
  window.renderMhaApp = function () { onOpen(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();