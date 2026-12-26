/* ============================================================
   口袋柜柜 · 内容数据与扩展接口
   想追加新的宝可梦/伙伴，只需要在本文件末尾调用：
     MHA.registerMove('move_id', {...});
     MHA.registerSpecies('species_id', {...});
   并准备好两张图：
     mha/pixel/<id>.svg  —— 地图上的低精度像素图
     mha/<id>.svg 或 battleImg —— 战斗/图鉴里的高精度彩色图
   物种的 habitat 写区域权重：{ home, street, park, lake }
   ============================================================ */
(function () {
  'use strict';
  const M = window.MHA = window.MHA || {};
  M.moves = M.moves || {};
  M.species = M.species || {};
  M.zones = M.zones || {};
  M.registerMove = function (id, def) {
    if (!id) return null;
    M.moves[id] = Object.assign({ id: id, acc: 100, cd: 0, power: 0 }, def || {});
    return M.moves[id];
  };
  M.registerSpecies = function (id, def) {
    if (!id) return null;
    const d = Object.assign({ id: id, moves: [], learn: [], habitat: {}, hints: [] }, def || {});
    if (!d.img) d.img = d.battleImg || ('mha/' + id + '.svg');
    if (!d.battleImg) d.battleImg = d.img;
    if (!d.pixelImg) d.pixelImg = 'mha/pixel/' + id + '.svg';
    if (!d.no) d.no = String(Object.keys(M.species).length + 1).padStart(3, '0');
    M.species[id] = d;
    return d;
  };
  M.registerZone = function (id, def) {
    if (!id) return null;
    M.zones[id] = Object.assign({ id: id, name: id, emoji: '📍', phonePlaces: [] }, def || {});
    return M.zones[id];
  };

  M.types = {
    blast: { name: '爆破', emoji: '💥' },
    grass: { name: '草', emoji: '🌿' },
    ice: { name: '冰', emoji: '❄️' },
    rock: { name: '岩', emoji: '🪨' },
    fight: { name: '格斗', emoji: '🥊' }
  };
  /* 5 属性首尾克制环：爆破→冰/草；冰→草/岩；草→岩/格斗；岩→格斗/爆破；格斗→爆破/冰 */
  M.beats = {
    blast: ['ice', 'grass'],
    ice: ['grass', 'rock'],
    grass: ['rock', 'fight'],
    rock: ['fight', 'blast'],
    fight: ['blast', 'ice']
  };
  M.personalities = {
    bold: { name: '好胜', desc: '出招更凶，喜欢挑效果拔群的技能。', atkMul: 1.06, mood: '跃跃欲试', ai: 'aggr' },
    shy: { name: '怕生', desc: '警戒心重，先投喂更容易放下戒心。', catch: -0.06, feedMul: 1.15, mood: '缩在一边', ai: 'random' },
    glutton: { name: '贪吃', desc: '一看到吃的就挪不动步，投喂效果更好，也更容易在吃时分神。', hpMul: 1.05, feedMul: 1.4, skipAfterFeed: 0.5, mood: '盯着你的口袋', ai: 'random' },
    clingy: { name: '粘人', desc: '爱跟在人脚边，喂过一次就会记住你。', spdMul: 1.05, feedMul: 1.1, mood: '歪头打量你', ai: 'status' },
    sleepy: { name: '爱睡', desc: '容易打瞌睡，偶尔会漏掉一回合。', defMul: 1.04, spdMul: 0.96, doze: 0.1, mood: '眼皮打架', ai: 'random' },
    calm: { name: '慢热', desc: '刚见面有点拘谨，熟了之后很稳。', defMul: 1.04, feedMul: 1.0, mood: '安静地看着你', ai: 'smart' }
  };

  /* ================= 招式：每只 7 招，描述一句话 ================= */
  M.registerMove('blast_burst', { name: '小爆破', type: 'blast', power: 42, desc: '弹出一小簇火花，稳定的小招。' });
  M.registerMove('double_pop', { name: '双响炮', type: 'blast', power: 26, hits: 2, acc: 95, cd: 1, desc: '连续炸两下，每一下都会让蓄爆涨一点。' });
  M.registerMove('grenade_roll', { name: '手雷滚', type: 'blast', power: 68, acc: 88, cd: 2, desc: '滚过去炸开，威力很高，但容易滚偏。' });
  M.registerMove('fuse', { name: '引信', type: 'status', cd: 2, effect: 'fuse', desc: '拉一下引信，蓄爆 +1。' });
  M.registerMove('smoke_bomb', { name: '烟雾弹', type: 'status', cd: 2, effect: 'shield', desc: '放出烟雾护住自己，挡下下一次伤害的一半。' });
  M.registerMove('chain_bomb', { name: '连环轰炸', type: 'blast', power: 20, hits: 3, acc: 90, cd: 2, desc: '连续炸三下，每一下都会叠蓄爆。' });
  M.registerMove('big_bang', { name: '大爆炸', type: 'blast', power: 90, acc: 85, cd: 3, desc: '点燃全身引信的大招，威力很高，但冷却要 3 回合。' });

  M.registerMove('wool_charge', { name: '羊毛冲撞', type: 'fight', power: 52, desc: '团起蓬松的羊毛撞过去。' });
  M.registerMove('vine_wrap', { name: '藤蔓缠绕', type: 'grass', power: 40, effect: 'slow', effectChance: 0.3, desc: '用藤蔓绊住对手，有机会让它下一回合慢半拍。' });
  M.registerMove('heal_wool', { name: '治愈羊毛', type: 'status', cd: 3, effect: 'heal', desc: '把自己裹进暖乎乎的羊毛里，恢复约四分之一的体力。' });
  M.registerMove('relay_leap', { name: '接力一跃', type: 'grass', power: 64, acc: 95, cd: 1, desc: '带着队友的那一份跃出去，继承来的招式会更痛。' });
  M.registerMove('leaf_guard', { name: '草叶护身', type: 'status', cd: 2, effect: 'shield', desc: '用草叶护住自己，挡下下一次伤害的一半。' });
  M.registerMove('root_bind', { name: '根须缠绕', type: 'grass', power: 38, cd: 2, effect: 'slow', effectChance: 1, desc: '根须缠住对手，让它下一回合慢半拍。' });
  M.registerMove('leap_kick', { name: '飞跃踢', type: 'fight', power: 70, acc: 92, cd: 2, desc: '跳起来重重踢下去，威力很高，但容易落空。' });

  M.registerMove('ice_claw', { name: '冰晶爪', type: 'ice', power: 44, desc: '爪尖结出一层薄冰，干净利落。' });
  M.registerMove('flame_tail', { name: '冷焰尾', type: 'blast', power: 48, desc: '尾巴尖一半冷一半烫，燃烧形态下更凶。' });
  M.registerMove('frost_breath', { name: '霜冻吐息', type: 'ice', power: 62, acc: 92, cd: 1, effect: 'slow', effectChance: 0.28, desc: '吐出一口白霜，有机会冻慢对手。' });
  M.registerMove('breathe', { name: '换气', type: 'status', cd: 1, effect: 'form', desc: '在冷静/燃烧形态间切换，消耗一回合。' });
  M.registerMove('ice_wall', { name: '冰墙', type: 'status', cd: 2, effect: 'shield', desc: '立起一道冰墙，挡下下一次伤害的一半。' });
  M.registerMove('heat_wave', { name: '热浪', type: 'blast', power: 58, acc: 95, cd: 1, effect: 'burn', effectChance: 0.35, desc: '吹出一阵热风，有机会让对手灼烧。' });
  M.registerMove('ice_shard', { name: '冰锥', type: 'ice', power: 30, hits: 2, acc: 95, cd: 1, desc: '连续射出两枚冰锥。' });

  M.registerMove('rock_wall', { name: '岩壁撞', type: 'rock', power: 50, desc: '把身体压成一块硬邦邦的岩壁撞过去。' });
  M.registerMove('rock_fist', { name: '碎岩拳', type: 'fight', power: 55, acc: 95, cd: 1, desc: '硬碰硬的一拳，打完自己也有点震手。' });
  M.registerMove('harden', { name: '硬化', type: 'status', cd: 1, priority: 1, effect: 'harden', desc: '先手硬化：本回合减伤并反伤，下一回合会慢半拍。' });
  M.registerMove('rend', { name: '撕裂', type: 'fight', power: 70, acc: 90, cd: 2, desc: '用硬化的爪子狠狠撕开，威力很大。' });
  M.registerMove('skull_crush', { name: '碎骨击', type: 'fight', power: 65, acc: 95, cd: 2, effect: 'armorBreak', effectChance: 0.5, desc: '一记重拳，有机会打裂对手的防御。' });
  M.registerMove('double_tackle', { name: '双重冲撞', type: 'rock', power: 32, hits: 2, cd: 1, desc: '结实利落地撞两下。' });
  M.registerMove('boulder_drop', { name: '落石', type: 'rock', power: 78, acc: 88, cd: 2, desc: '砸下一块大石头，威力很高，但容易落空。' });

  M.registerMove('dizzy_bite', { name: '炸毛咬', type: 'fight', power: 56, acc: 95, cd: 1, desc: '扑上去凶巴巴地咬一口，个子小但牙口很硬。' });
  M.registerMove('note_smash', { name: '笔记重拳', type: 'fight', power: 60, acc: 94, cd: 1, desc: '把记下来的要点全压进一拳，简单直接。' });
  M.registerMove('spicy_spark', { name: '辣味火花', type: 'blast', power: 54, acc: 95, cd: 1, effect: 'burn', effectChance: 0.25, desc: '带辣味的火星溅出去，有机会让对手灼烧。' });
  M.registerMove('frost_slide', { name: '冰面滑步', type: 'ice', power: 54, acc: 95, cd: 1, effect: 'slow', effectChance: 0.25, desc: '踩着薄冰滑过去撞一下，有机会让对手慢半拍。' });

  M.registerMove('struggle', { name: '挣扎', type: 'fight', power: 32, desc: '实在没招了，只能硬来一下。' });

  /* ================= 伙伴物种 ================= */
  M.registerSpecies('dynamy', {
    no: '001', name: '爆炸蛋子', alias: 'だいなまちゃん', type: 'blast', kind: '手榴弹身体的小家伙',
    battleImg: 'mha/dynamy.svg', pixelImg: 'mha/pixel/dynamy.svg', catchRate: 0.44, abilityKey: 'charge', owner: 'bakugo', likes: ['spicy'],
    stats: { hp: 68, atk: 17, def: 10, spd: 15 },
    abilityName: '蓄爆', abilityDesc: '每次受到攻击或使用爆破技会叠 1 层蓄爆（最多 3 层）；满层后下一发爆破技会消耗层数并大幅增伤。',
    moves: ['blast_burst', 'double_pop', 'grenade_roll', 'fuse'],
    learn: [[8, 'smoke_bomb'], [12, 'chain_bomb'], [16, 'big_bang']],
    habitat: { home: 22, street: 28, park: 8, lake: 8 },
    intro: '整颗绿色的手榴弹身子，金色刺猬头，黑色眼罩，尾巴是一截灰色拉环。没有四肢，但移动起来一点也不慢。',
    hints: ['深夜的雄英主校舍、1-A宿舍附近草丛', '阴雨或下雪天也容易遇到'],
    chatLines: ['引信别乱碰，会炸的。', '哼，今天看起来挺有精神嘛。', '别一直盯着我的拉环看。', '要出门？那我跟着。']
  });
  M.registerSpecies('deku_sheep', {
    no: '002', name: '绿谷羊', alias: 'Deku Sheep', type: 'grass', kind: '四足蓬松羊毛羊',
    battleImg: 'mha/deku_sheep.svg', pixelImg: 'mha/pixel/deku_sheep.svg', catchRate: 0.48, abilityKey: 'inherit', owner: 'deku', likes: ['cutlet_rice'],
    stats: { hp: 76, atk: 14, def: 13, spd: 12 },
    abilityName: '继承', abilityDesc: '队伍里有伙伴倒下时，会接住它最后一招并获得加攻；之后使用继承来的招式伤害更高。',
    moves: ['wool_charge', 'vine_wrap', 'heal_wool', 'relay_leap'],
    learn: [[8, 'leaf_guard'], [12, 'root_bind'], [16, 'leap_kick']],
    habitat: { home: 14, street: 10, park: 34, lake: 27 },
    intro: '整身蓝绿色的蓬松羊毛，大团炸毛绿发，垂着两只内侧粉色的长耳，四只脚上穿着红色高帮球鞋。',
    hints: ['清晨与白天的后山林间、雄英体育场边', '林间空地和花坛附近'],
    chatLines: ['咩……这里风很舒服。', '刚才那场，我记下来了。', '你走前面，我跟着。', '草叶沙沙响的时候，我就想打滚。']
  });
  M.registerSpecies('shoto_cat', {
    no: '003', name: '轰猫', alias: 'Shortcat', type: 'ice', kind: '半冷半燃的异色瞳猫',
    battleImg: 'mha/shoto_cat.svg', pixelImg: 'mha/pixel/shoto_cat.svg', catchRate: 0.42, abilityKey: 'form', owner: 'shoto', likes: ['soba'],
    stats: { hp: 64, atk: 16, def: 10, spd: 17 },
    abilityName: '半冷半燃', abilityDesc: '可在冷静/燃烧形态间切换：冷静形态更耐打、冰系技能更强；燃烧形态攻击更凶，但自己也会更脆。切换消耗一回合。',
    moves: ['ice_claw', 'flame_tail', 'frost_breath', 'breathe'],
    learn: [[8, 'ice_wall'], [12, 'heat_wave'], [16, 'ice_shard']],
    habitat: { home: 24, street: 14, park: 8, lake: 32 },
    intro: '一半红一半白的脸，异色瞳，尾尖一跳一跳地闪着冰晶和火苗。它睡觉时总要占两个位置。',
    hints: ['1-A宿舍附近、食堂后门、雄英体育场边', '下雨或下雪时更常出现'],
    chatLines: ['别碰尾巴，冷的那边会结霜。', '这里的水声很轻。', '你走太快了。', '……我在听。']
  });
  M.registerSpecies('kirishima_dog', {
    no: '004', name: '切岛狗', alias: 'Red Riot Dog', type: 'rock', kind: '把身体硬化成岩块的狗',
    battleImg: 'mha/kirishima_dog.svg', pixelImg: 'mha/pixel/kirishima_dog.svg', catchRate: 0.46, abilityKey: 'harden', owner: 'kirishima', likes: [],
    stats: { hp: 82, atk: 14, def: 16, spd: 9 },
    abilityName: '硬化', abilityDesc: '主动使用「硬化」时先手减伤并在本回合反伤，但下一回合速度会减半。越挨打越站得住。',
    moves: ['rock_wall', 'rock_fist', 'harden', 'rend'],
    learn: [[8, 'skull_crush'], [12, 'double_tackle'], [16, 'boulder_drop']],
    habitat: { home: 12, street: 30, park: 20, lake: 14 },
    intro: '红色刺猬头，颈圈上挂着 R 字领牌，背和肩头长着几块小岩片。看起来凶，其实很容易被夸得尾巴停不下来。',
    hints: ['白天的雄英主校舍前、后山林间', '跑步或走动多的地方'],
    chatLines: ['汪！今天也要硬气一点！', '岩石味道的风，闻着就踏实。', '你夸我一句，我能走快两步。', '有我在，别怕。']
  });

  M.registerSpecies('bakudog', {
    no: '005', name: '爆吉', alias: '爆豪吉娃娃', type: 'blast', kind: '奶白色的大耳吉娃娃',
    battleImg: 'mha/bakudog.svg?v=6', pixelImg: 'mha/pixel/bakudog.svg?v=6', catchRate: 0.38, abilityKey: 'charge', owner: 'bakugo', likes: ['spicy'],
    stats: { hp: 62, atk: 17, def: 11, spd: 18 },
    abilityName: '爆脾气', abilityDesc: '每次受到攻击或使用爆破技会叠 1 层蓄爆（最多 3 层）；满层后下一发爆破技会消耗层数并大幅增伤。',
    moves: ['blast_burst', 'dizzy_bite', 'double_pop', 'fuse'],
    learn: [[8, 'smoke_bomb'], [12, 'chain_bomb'], [16, 'big_bang']],
    habitat: { home: 20, street: 30, park: 12, lake: 8 },
    intro: '奶白色的吉娃娃，一对粉色大耳朵几乎竖到头顶，橙色眼罩纹配锯齿嘴，前腿套着绿色手榴弹护具，后脚是黑橙小靴。个子小，脾气很大。',
    hints: ['雄英主校舍后侧、1-A宿舍附近', '夜里更容易遇到'],
    chatLines: ['汪！看什么看，想打架吗？', '别摸头，会炸的。', '这么点路就累了？跟紧我。', '哼，今天心情还行。']
  });
  M.registerSpecies('chimi_deku', {
    no: '006', name: '麻chimi', alias: 'Midoriya Chimi', type: 'grass', kind: '穿绿色猫耳连体衣的小绿谷',
    battleImg: 'mha/chimi_deku.svg?v=9', pixelImg: 'mha/pixel/chimi_deku.svg?v=9', catchRate: 0.46, abilityKey: 'inherit', owner: 'deku', likes: ['cutlet_rice'],
    stats: { hp: 72, atk: 14, def: 12, spd: 13 },
    abilityName: '笔记继承', abilityDesc: '队伍里有伙伴倒下时，会接住它最后一招并获得加攻；之后使用继承来的招式伤害更高。',
    moves: ['note_smash', 'wool_charge', 'vine_wrap', 'relay_leap'],
    learn: [[8, 'leaf_guard'], [12, 'root_bind'], [16, 'leap_kick']],
    habitat: { home: 12, street: 8, park: 32, lake: 20 },
    intro: '一整只裹在青绿色猫耳连体衣里的小绿谷，蓬松的深绿头发从帽檐下探出来，圆眼睛、小雀斑、腼腆的笑，短短的胳膊和腿，身后还翘着一条圆滚滚的小尾巴。',
    hints: ['后山林间、雄英体育场边', '清晨和白天更容易遇到'],
    chatLines: ['我、我会努力的！', '刚才那个对手，我记下来了。', '你走前面，我跟着你。', '唔……有点饿，想吃猪排饭。']
  });
  M.registerSpecies('chimi_bakugo', {
    no: '007', name: '猴chimi', alias: 'Bakugo Chimi', type: 'blast', kind: '穿橙色猫耳连体衣的小爆豪',
    battleImg: 'mha/chimi_bakugo.svg?v=9', pixelImg: 'mha/pixel/chimi_bakugo.svg?v=9', catchRate: 0.40, abilityKey: 'charge', owner: 'bakugo', likes: ['spicy'],
    stats: { hp: 64, atk: 17, def: 10, spd: 17 },
    abilityName: '炸毛引信', abilityDesc: '每次受到攻击或使用爆破技会叠 1 层蓄爆（最多 3 层）；满层后下一发爆破技会消耗层数并大幅增伤。',
    moves: ['blast_burst', 'spicy_spark', 'double_pop', 'fuse'],
    learn: [[8, 'dizzy_bite'], [12, 'chain_bomb'], [16, 'big_bang']],
    habitat: { home: 18, street: 30, park: 10, lake: 8 },
    intro: '橙色猫耳连体衣裹得圆滚滚，两只圆角猫耳立在帽顶两侧，金色刺猬头和红眼睛露在外面，嘴角往下撇着，身后还翘着一条圆滚滚的小尾巴。',
    hints: ['雄英主校舍附近、1-A宿舍后侧', '夜里更容易遇到'],
    chatLines: ['哈？连体衣怎么了，很暖和啊。', '别揪我的尾巴，会炸。', '要打就打，别磨蹭。', '辣的东西才够劲。']
  });
  M.registerSpecies('chimi_shoto', {
    no: '008', name: '轰chimi', alias: 'Todoroki Chimi', type: 'ice', kind: '半白半红的猫耳连体衣小轰',
    battleImg: 'mha/chimi_shoto.svg?v=9', pixelImg: 'mha/pixel/chimi_shoto.svg?v=9', catchRate: 0.38, abilityKey: 'form', owner: 'shoto', likes: ['soba'],
    stats: { hp: 66, atk: 15, def: 12, spd: 15 },
    abilityName: '半冷半燃', abilityDesc: '可在冷静/燃烧形态间切换：冷静形态更耐打、冰系技能更强；燃烧形态攻击更凶，但自己也会更脆。切换消耗一回合。',
    moves: ['ice_claw', 'flame_tail', 'frost_slide', 'breathe'],
    learn: [[8, 'ice_wall'], [12, 'heat_wave'], [16, 'ice_shard']],
    habitat: { home: 18, street: 8, park: 10, lake: 32 },
    intro: '左边连体衣雪白、右边深红，帽子上的两只猫耳也是一白一红；白发垂在灰蓝眼睛旁，红发下露出带旧痕的蓝眼，安安静静地坐着，尾巴一半凉一半暖。',
    hints: ['雄英体育场边、1-A宿舍附近', '下雨下雪天更容易遇到'],
    chatLines: ['……这里风很轻。', '一半冷，一半暖，习惯了。', '荞麦面，还不错。', '你在看什么？']
  });

  /* ================= 地图区域（雄英高中校园，四个连通区块；内部 id 沿用旧名保证旧档兼容） ================= */
  M.registerZone('home', { name: '1-A宿舍', emoji: '🏠', order: 1 });
  M.registerZone('street', { name: '雄英主校舍', emoji: '🏫', order: 2 });
  M.registerZone('park', { name: '后山林间', emoji: '🌳', order: 3 });
  M.registerZone('lake', { name: '雄英体育场', emoji: '🏟️', order: 4 });
  M.zoneOrder = ['home', 'street', 'park', 'lake'];

  /* ================= 训练家（原名） ================= */
  M.trainers = [
    {
      id: 'deku', name: '绿谷出久', title: '1-A · 训练家', avatar: '谷', color: '#16a34a',
      pixelImg: 'mha/pixel/trainer_deku.svg', mapPos: { zone: 'park', x: 12, y: 16 }, team: [['deku_sheep', 5, 'shy'], ['kirishima_dog', 4, 'bold']],
      quote: '我叫绿谷出久！这是我第一次和别人认真对战，请多指教！',
      intro: '我叫绿谷出久！这是我第一次和别人认真对战，请多指教！',
      winLine: '白线之外……你真的很强。我会把今天记在笔记本里，下次带着新搭档再来！',
      loseLine: '太好了！我会把今天记在笔记本里！',
      persona: '绿谷出久，认真、礼貌、容易紧张，但一聊到伙伴和对战就会变得很专注；会记笔记，尊敬对手。',
      chatLines: ['在雄英训练的时候，我总觉得还能再努力一点。', '我、我有点紧张……不过我会认真打的！', '刚才我记了好多笔记，原来还可以这样换人。', '你的伙伴们看起来都很信赖你。', '下一次，我想试试新的招式搭配。', '新秀杯里有很多厉害的人，我想多学一点。'],
      afterWinLines: ['输给你之后，我把每一回合都记下来了。下次不会一样。', '你真的好强……不过我不会放弃的！', '我会回去再练的，下次再打一场吧！'],
      afterLoseLines: ['太好了！今天学到好多，谢谢你认真和我打。', '我会把这场记在笔记本里的。下次再来！'],
      quick: ['最近在练什么？', '新秀杯准备得怎么样？', '你的伙伴呢？']
    },
    {
      id: 'bakugo', name: '爆豪胜己', title: '1-A · 训练家', avatar: '爆', color: '#f97316',
      pixelImg: 'mha/pixel/trainer_bakugo.svg', mapPos: { zone: 'street', x: 28, y: 8 }, team: [['dynamy', 6, 'bold'], ['shoto_cat', 5, 'calm']],
      quote: '别磨蹭。要打就快点，我可没耐心等人。',
      intro: '别磨蹭。要打就快点，我可没耐心等人。',
      winLine: '哈？我居然输了？……行吧，下次绝对把你炸飞。',
      loseLine: '就这点本事？回去再练练吧。',
      persona: '爆豪胜己，脾气冲、嘴硬好胜，说话短促直接，输了会不服气，但其实很在意自己的伙伴和训练。',
      chatLines: ['有事说事，别绕弯子。', '训练？当然得练到赢为止。', '新秀杯那种东西，赢下来不是理所当然的吗。', '爆炸蛋子那家伙，今天状态还行。', '你倒是比我想的能打一点。'],
      afterWinLines: ['……这次算你走运。下次我把你炸飞。', '别得意。我很快就会赢回来。', '哼，至少这场打得不算无聊。'],
      afterLoseLines: ['就这点本事？回去再练练吧。', '哈，结果不是早就摆在那了吗。', '不服就再来，我随时奉陪。'],
      quick: ['你最近在练什么招式？', '新秀杯你参加吗？', '爆炸蛋子听你的吗？']
    },
    {
      id: 'shoto', name: '轰焦冻', title: '1-A · 训练家', avatar: '轰', color: '#3b82f6',
      pixelImg: 'mha/pixel/trainer_shoto.svg', mapPos: { zone: 'lake', x: 24, y: 19 }, team: [['shoto_cat', 6, 'calm'], ['deku_sheep', 5, 'shy']],
      quote: '你的队伍搭配……有点意思。来一场吧。',
      intro: '你的队伍搭配……有点意思。来一场吧。',
      winLine: '我输了。你的判断比我快。',
      loseLine: '承让。下次我会换一种打法。',
      persona: '轰焦冻，冷静、直白、话少，不怎么说客套话；对强弱和战术看得很清楚，提到猫会稍微柔和。',
      chatLines: ['体育场的风很冷，轰猫倒是很自在。', '你的换人时机不错。', '我在想，下一场要不要先换气。', '……嗯，今天状态可以。', '有空的话，再打一场。'],
      afterWinLines: ['你的判断比我快。下次我会换一种打法。', '这场我记下了。回去重新想一遍。', '输了就是输了。下次再打。'],
      afterLoseLines: ['承让。下次我会换一种打法。', '打得不错。不过还没结束。', '……你的队伍，比看起来更难对付。'],
      quick: ['你的轰猫最近怎么样？', '新秀杯你怎么看？', '有什么对战建议吗？']
    }
  ];

  /* ================= 新秀杯 ================= */
  M.cupFoes = [
    { name: '小森', title: '新秀杯 · 第一轮', avatar: '森', color: '#16a34a', scale: -1, team: [['deku_sheep', 5, 'shy']], intro: '我、我是小森！第一轮请多指教！', winLine: '呜……第一轮就结束了。', loseLine: '居然赢了！我手都在抖。', moment: '新秀杯第一轮赢了，手还在抖。' },
    { name: '阿铁', title: '新秀杯 · 第二轮', avatar: '铁', color: '#b45309', scale: 0, team: [['kirishima_dog', 5, 'bold'], ['dynamy', 5, 'glutton']], intro: '别看我这样，我和切岛狗可硬了！', winLine: '哎呀，撞到铁板了。', loseLine: '嘿嘿，赢了！', moment: '新秀杯第二轮，硬碰硬拿下了。' },
    { name: '凛', title: '新秀杯 · 第三轮', avatar: '凛', color: '#0284c7', scale: 0, team: [['shoto_cat', 6, 'calm'], ['deku_sheep', 5, 'clingy']], intro: '冷静一点，把每一回合都算清楚。', winLine: '算漏了一步。', loseLine: '嗯，打得不错。', moment: '新秀杯第三轮，冰系的手感找回来了。' },
    { name: '炎司', title: '新秀杯 · 第四轮', avatar: '炎', color: '#dc2626', scale: 1, team: [['dynamy', 7, 'bold'], ['kirishima_dog', 6, 'glutton']], intro: '第四轮了，来点真的。', winLine: '炸得漂亮……我输了。', loseLine: '这才是我想看的比赛。', moment: '新秀杯第四轮，爆炸声隔着屏幕都响。' },
    { name: '爆豪胜己', title: '新秀杯 · 决赛', avatar: '爆', color: '#f97316', scale: 1, team: [['dynamy', 7, 'bold'], ['shoto_cat', 6, 'calm']], intro: '决赛？终于来了个能看的。别让我失望。', winLine: '……决赛输给你？行，给我记住。', loseLine: '哈，冠军还是我的。', moment: '新秀杯决赛拿下了。没什么好得意的，正常发挥。' }
  ];

  M.foods = {
    berry: { name: '树莓小饼', emoji: '🫐', price: 6, desc: '酸甜的小饼，几乎谁都爱吃。', boost: 1 },
    fish: { name: '小鱼干', emoji: '🐟', price: 8, desc: '咸香耐嚼，适合嘴馋的伙伴。', boost: 1.05 },
    honey: { name: '蜂蜜冻', emoji: '🍯', price: 8, desc: '甜丝丝的，吃完心情会变好。', boost: 1.05 },
    cutlet_rice: { name: '猪排饭', emoji: '🍛', price: 16, desc: '现炸猪排盖在热米饭上，分量很足，香味老远就闻得到。', boost: 1.25 },
    mapo_tofu: { name: '麻婆豆腐', emoji: '🌶️', price: 13, desc: '麻辣烫口，吃完忍不住吸气，但越辣越想吃。', boost: 1.2, spicy: true },
    soba: { name: '荞麦面', emoji: '🍜', price: 14, desc: '清爽的荞麦面，吸溜一口，连心情都跟着静下来。', boost: 1.15 }
  };
  M.balls = {
    ball: { name: '精灵球', emoji: '🔴', price: 20, desc: '标准捕捉球，野外遇到伙伴时使用。' },
    great: { name: '高级球', emoji: '🔵', price: 60, desc: '捕捉率更高的球，球壳上有一圈蓝色反光。' }
  };
  /* ================= 皮肤（每个伙伴独立换装，不改变物种与数值） ================= */
  M.skins = [
    { id: 'default', name: '原色', icon: '✨', desc: '它原本的样子。', unlock: 'free', unlockText: '默认拥有' },
    { id: 'ua', name: '雄英校服', icon: '🎓', desc: '白蓝校服配色，像刚放学就赶来训练。', unlock: 'feedTotal', unlockText: '累计投喂 5 次解锁' },
    { id: 'night', name: '夜间训练', icon: '🌙', desc: '夜训场的深蓝配色，安静又专注。', unlock: 'night', unlockText: '在夜里（19:00~5:00）收服一只伙伴解锁' },
    { id: 'champion', name: '新秀杯冠军', icon: '👑', desc: '金色冠军配色，带着奖杯的反光。', unlock: 'champion', unlockText: '拿下一次新秀杯冠军解锁' }
  ];

  /* ================= 图鉴里程碑奖励（雄英研究所发放） ================= */
  M.dexRewards = [
    { n: 2, money: 60, ball: 3, title: '', label: '收服 2 种' },
    { n: 4, money: 120, great: 2, title: '', label: '收服 4 种' },
    { n: 6, money: 200, great: 2, title: '雄英图鉴·见习研究员', label: '收服 6 种' },
    { n: 8, money: 400, great: 5, title: '雄英图鉴·研究员', label: '收服全部 8 种' }
  ];

  /* ================= 雄英研究所 · 每日委托模板 ================= */
  M.questTemplates = [
    { kind: 'feed', need: 3, text: '给伙伴投喂 3 次', money: 40, ball: 1 },
    { kind: 'catch', need: 1, text: '收服 1 只野生英雄兽', money: 50, ball: 2 },
    { kind: 'win_trainer', need: 1, text: '战胜 1 位训练家或体育祭对手', money: 60, ball: 1 },
    { kind: 'win_wild', need: 2, text: '赢下 2 场野生对战', money: 35, food: { key: 'berry', n: 2 } },
    { kind: 'feed_liked', need: 2, text: '喂 2 次伙伴最爱吃的食物', money: 45, great: 1 },
    { kind: 'boss', need: 1, text: '收服或打赢 1 只头目英雄兽', money: 120, great: 1 }
  ];

  /* ================= 雄英小彩蛋 NPC（校园里的老师，只聊天不战斗） ================= */
  M.easterNpcs = [
    {
      id: 'allmight', name: '欧尔麦特', title: '雄英教师', avatar: '麦', color: '#eab308',
      mapPos: { x: 35, y: 8 }, pixelImg: 'mha/pixel/npc_allmight.svg',
      note: '雄英高中的老师，曾经是被称为“和平的象征”的职业英雄。',
      lines: ['已经没事了！要问为什么？因为我来了！', 'Plus Ultra！——哈哈，雄英的校训，就是这样。', '少年，训练也好，对战也好，都别停下脚步！']
    },
    {
      id: 'aizawa', name: '相泽消太', title: '1年A组班主任', avatar: '相', color: '#475569',
      mapPos: { x: 11, y: 15 }, pixelImg: 'mha/pixel/npc_aizawa.svg',
      note: '1年A组的班主任，英雄名“橡皮头”，个性是抹消。',
      lines: ['……别堵在路口，讲点合理性。', '睡眠不足的时候，判断力会下降。你也一样。', '做该做的事，别浪费时间。']
    }
  ];

  /* ================= 校园地标（点一下看一段雄英的日常） ================= */
  M.landmarks = [
    { id: 'dorm', name: '1年A组宿舍', icon: '🏠', x: 7, y: 5, title: '1年A组宿舍',
      lines: ['海茨同盟（Heights Alliance）的 1 年 A 组宿舍，一栋地上五层、带地下层的宿舍楼，旁边那栋是 1-B。', '一楼是公共区：厨房、澡堂、洗衣房和客厅；二楼到五楼才是每个人的房间。', '厨房冰箱上贴着便签：“夜宵做完记得把锅洗了。”'] },
    { id: 'plaque', name: '校训碑', icon: '📜', x: 21, y: 7, title: '雄英校训碑',
      lines: ['主校舍广场一侧立着校训碑，上面一行校训：Plus Ultra。', '意思是“更进一步”——不要停在原地，继续向前。', '碑侧刻着校长的署名：根津。'] },
    { id: 'class1a', name: '1年A组', icon: '🚪', x: 25, y: 6, title: '1年A组教室',
      lines: ['门牌上写着：1年A组。', '主校舍是四座玻璃塔拼成的 H 形建筑，从哪个方向看都是一个“H”——Hero 的 H。', '班主任是相泽消太；班长是饭田天哉，副班长是八百万百。', '教室里整整齐齐摆着二十张桌子。'] },
    { id: 'cafeteria', name: '食堂', icon: '🍱', x: 32, y: 6, title: '食堂「午餐英雄」',
      lines: ['食堂掌勺的是职业英雄「午餐英雄」。', '他做饭的动作快到眼睛跟不上，味道却一点不含糊。', '今日特餐：猪排饭、麻婆豆腐、荞麦面。'] },
    { id: 'sportsboard', name: '体育祭公告', icon: '🏆', x: 23, y: 16, title: '雄英体育祭公告板',
      lines: ['雄英体育祭，一年级的三项赛事：障碍赛跑、骑马战、1对1淘汰战。', '公告栏最下面贴着一行往届成绩：冠军——爆豪胜己。', '“想参加的人，去对战页报名。”'] },
    { id: 'usj', name: 'USJ 指示牌', icon: '🚌', x: 23, y: 21, title: 'USJ 灾害训练场',
      lines: ['校门旁的班车站牌：「灾害训练场 USJ」——坐上大巴，去校外参加救援演习。', '13号老师会在这里教大家如何在灾害现场优先救人。'] }
  ];

  /* ================= 雄英体育祭（动漫三项赛事：障碍赛跑 → 骑马战 → 1对1淘汰战） ================= */
  M.festival = {
    title: '雄英体育祭',
    stages: [
      { id: 'obstacle', name: '障碍赛跑', icon: '🏃', rule: '4 公里绕校跑，窄路、障碍都拦不住要冲线的人。',
        intro: '先跑过第一道障碍的人先走！', winLine: '……被超了。下一项目不会输。', loseLine: '脚程不错。后面还有骑马战。',
        foe: { name: '小森', title: '体育祭 · 障碍赛跑', avatar: '森', color: '#16a34a', scale: 0, team: [['dynamy', 5, 'bold'], ['deku_sheep', 5, 'shy']] } },
      { id: 'cavalry', name: '骑马战', icon: '🐎', rule: '两到四人组队，骑手头上系着分值头巾。抢走对面的头巾，同时别让自己的掉下来。',
        intro: '骑马战开始——盯紧对面的头巾！', winLine: '头巾被抢走了……可恶。', loseLine: '好！头巾是我们的了！',
        foe: { name: '阿铁 & 凛', title: '体育祭 · 骑马战', avatar: '铁', color: '#b45309', scale: 1, team: [['kirishima_dog', 6, 'bold'], ['shoto_cat', 6, 'calm']] } },
      { id: 'tournament', name: '1对1淘汰战', icon: '🏆', rule: '最后的 1对1 淘汰战。赢了这场，你就是这届雄英体育祭的冠军。',
        intro: '决赛了。全校都在看，别让我失望。', winLine: '……这届的冠军，先让给你。下次我赢回来。', loseLine: '冠军还是我的。你还差远了。',
        foe: { name: '爆豪胜己', title: '体育祭 · 1对1决赛', avatar: '爆', color: '#f97316', scale: 2, team: [['dynamy', 7, 'bold'], ['shoto_cat', 7, 'calm']] } }
    ]
  };
})();

/* ================= 雄英小彩蛋（物种页） ================= */
(function () {
  const M = window.MHA = window.MHA || {};
  const EGG = {
    dynamy: '爆豪胜己嘴上嫌它吵、嫌它炸得满身烟灰，每次对战却总第一个把它派上场。',
    deku_sheep: '绿谷出久随身带着一本写满英雄分析的笔记，给绿谷羊顺毛时也会顺手记上两页。',
    shoto_cat: '轰焦冻偏爱凉的东西，给轰猫点荞麦面时会先把面吹凉再推过去。',
    kirishima_dog: '切岛锐儿郎的个性是「硬化」，总把“够爷们”挂在嘴边；切岛狗也爱挺起胸口等人夸。',
    bakudog: '爆吉个子小嗓门大，一炸毛，爆豪胜己就一边嫌它吵一边丢过去一块麻婆豆腐。',
    chimi_deku: '麻chimi 会学着绿谷出久的样子小声念招式名，念错了会自己捂住嘴。',
    chimi_bakugo: '猴chimi 一被夸就炸毛嘴硬，和爆豪胜己一个脾气。',
    chimi_shoto: '轰chimi 左边怕热右边怕冷，递荞麦面得摆正中间才肯动筷子。'
  };
  Object.keys(EGG).forEach(function (id) { if (M.species && M.species[id]) M.species[id].egg = EGG[id]; });
})();
