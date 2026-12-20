'use strict';
/* 別班 ― 表と裏  追加データの生成
   tools/src/ にある手書きの部品を組み合わせて、js/pack/ のデータを書き出す。
   使い方:  node tools/gen.js
   同じ部品からは、いつも同じ結果が出る（乱数は種を固定している）。 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const T = require('./src/types.js'), SCN = require('./src/scenes.js'), EV = require('./src/events.js'), W = require('./src/world.js');
const SCN2 = require('./src/scenes2.js');
for (const k in SCN2.ADD) { SCN.SC[k].co.push.apply(SCN.SC[k].co, SCN2.ADD[k].co); SCN.SC[k].st.push.apply(SCN.SC[k].st, SCN2.ADD[k].st); }
Object.assign(SCN.SC, SCN2.SC);

/* もとのデータを読む（脅威の種類の土台と、分野の名前に使う） */
const ctx = vm.createContext({});
['data.js', 'data2.js', 'data3.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f }));
const B = n => vm.runInContext(n, ctx);
const TYPES = B('TYPES'), TAGS = B('TAGS'), CITIES0 = B('CITIES'), ORGS0 = B('ORGS'), TEAM0 = B('TEAM_DEF'), CONTACTS = B('CONTACTS'), CAL = B('CAL'), CLIENTS0 = B('CLIENTS'), GOODS0 = B('GOODS');

/* 種を固定した乱数 */
let seed = 20261220;
function rand() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const rint = (a, b) => Math.floor(rand() * (b - a + 1)) + a;
const rpick = a => a[Math.floor(rand() * a.length)];
const rsample = (a, n) => { const c = a.slice(), r = []; while (r.length < n && c.length) r.push(c.splice(Math.floor(rand() * c.length), 1)[0]); return r; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const J = x => JSON.stringify(x);
const HEAD = n => "'use strict';\n/* 別班 ― 表と裏  " + n + "\n   このファイルは tools/gen.js が tools/src/ の部品から書き出したものです。直接書き換えても動きますが、\n   作り直すと上書きされます。この作品はフィクションです。登場する人物・団体・国名・事件はすべて架空です。 */\n";
const stat = {};
function write(name, body) { const p = path.join(ROOT, 'js', 'pack', name); fs.writeFileSync(p, body); stat[name] = Buffer.byteLength(body); }

/* ---------- 脅威の種類 ---------- */
function genTypes() {
  let out = HEAD('脅威の種類（分野ごと）') + 'Object.assign(TYPES, {\n'; const fams = {}; let n = 0; const lines = [];
  for (const fam in T.FAM) {
    const F = T.FAM[fam], base = TYPES[fam]; if (!base) throw new Error('no base type ' + fam);
    const vars = [];
    if (F.src === 'v' || F.src === 's') F.secs.split(' ').forEach(sec => { const p = T.INFRA[sec].split('|'); vars.push({ key: fam + '_' + sec, sec, L: p[0], tg: p[F.src === 'v' ? 1 : 2].split('/'), near: p[3], ins: p[4] }); });
    else if (F.src === 'ind') Object.keys(T.IND).forEach(sec => { const p = T.IND[sec].split('|'); vars.push({ key: fam + '_' + sec, sec, L: p[0], tg: p[2].split('/').map(a => p[1] + 'の' + a), owner: p[1] }); });
    else T.SETS[fam].forEach((s, i) => { const p = s.split('|'); vars.push({ key: fam + '_' + (i + 1), sec: 's' + (i + 1), L: p[0], tg: p[1].split('/') }); });
    fams[fam] = vars.map(v => v.key);
    vars.forEach(v => {
      const ld = base.ld.slice();
      if (v.near) ld[3] += '拠点は、' + v.near + 'に置かれている可能性がある。';
      if (v.ins) ld[5] += '鍵を握るのは、' + v.ins + 'だ。';
      if (v.owner) ld[5] += v.owner + 'の周辺が、聞き込みの中心になる。';
      const o = { fam, sec: v.sec, n: base.n + '（' + v.L + '）', sev: base.sev, fail: base.fail, brief: base.brief + F.add.replace('{L}', v.L), tg: v.tg, ln: base.ln, ld, proof: base.proof.concat([F.proof.replace('{L}', v.L)]) };
      if (base.tags) o.tags = base.tags; if (base.abroad) o.abroad = base.abroad; if (base.ic) o.ic = base.ic;
      lines.push('  ' + v.key + ': ' + J(o)); n++;
    });
  }
  out += lines.join(',\n') + '\n});\n/* 系統ごとの一覧（系統の記号 → 分野別の種類） */\nconst TYPE_VARS = ' + J(fams) + ';\n';
  write('p_types.js', out); stat.types = n;
}

/* ---------- 現場の場面 ---------- */
function genScenes() {
  let out = HEAD('現場の場面（場所や相手 × 状況 × 手）') + '/* 場面: p 場所や相手, t 状況, o 選べる手, c 状況の番号, s 場所の番号, h 場所や相手の癖。手は [文, 技能, 難度の増減, 成功の進み, 成功の察知, 失敗の進み, 失敗の察知, 成功の文, 失敗の文, 条件] */\n';
  let total = 0; stat.scenes = {};
  for (const type in SCN.SC) {
    const D = SCN.SC[type], mv = {};
    for (const id in D.mv) { const p = D.mv[id].split('|'); mv[id] = { l: p[0], sk: p[1], tag: p[2], n: p[3].split(',').map(Number), s: p[4], f: p[5], need: p[6] || '' }; if (mv[id].n.length !== 5 || !p[5]) throw new Error('bad move ' + type + '.' + id); }
    const beats = [];
    D.st.forEach((st, si) => {
      const sp = st.split('|'), pre = sp[1] ? sp[1].split(',') : [], cls = sp[2] || '';
      pre.forEach(k => { if (!SCN.MODS[k]) throw new Error('no preset ' + k); });
      D.co.forEach((co, ci) => {
        const cp = co.split('|');
        if (cp[2]) { const hit = cp[2].slice(1).split('').some(x => cls.includes(x)); if (cp[2][0] === '+' ? !hit : hit) return; }
        const o = cp[1].split(',').map(ref => {
          const m = /^([a-z])([+-]\d+)$/.exec(ref); if (!m || !mv[m[1]]) throw new Error('bad ref ' + type + ' ' + ref);
          const M = mv[m[1]]; let sm = 0; pre.forEach(k => { sm += SCN.MODS[k][M.tag] || 0; });
          const a = [M.l, M.sk, clamp(M.n[0] + (+m[2]) + clamp(sm, -2, 2), -4, 4), M.n[1], M.n[2], M.n[3], M.n[4], M.s, M.f]; if (M.need) a.push(M.need); return a;
        });
        beats.push({ p: sp[0], t: cp[0], o, c: ci, s: si, h: pre.map(k => SCN.MODS[k].n) });
      });
    });
    out += 'SC.' + type + '.g = [\n' + beats.map(b => '  ' + J(b)).join(',\n') + '\n];\n';
    stat.scenes[type] = beats.length; total += beats.length;
  }
  write('p_scenes.js', out); stat.scenesTotal = total;
}

/* ---------- 出来事 ---------- */
/* 効果の書き方 'str-3 rel.boss+2 dealBonus' を、ゲームが読む形にする。sub は当てはめ先（同僚、伝手、組織、班員） */
function fxOf(s, sub) {
  const e = {}; if (!s) return e;
  s.split(' ').forEach(tok => {
    const m = /^([A-Za-z.]+?)([+-]\d+)?$/.exec(tok); if (!m) throw new Error('bad fx ' + tok);
    let k = m[1]; const v = m[2] == null ? 1 : +m[2]; if (m[2] != null && !v) return;
    if (k === 'rel' && sub.col) { e.rel = e.rel || {}; e.rel[sub.col] = v; }
    else if (k === 'fav' || k === 'conRel') { e[k] = {}; e[k][sub.con] = v; }
    else if (k === 'ko') { e.knowOrg = {}; e.knowOrg[sub.org] = v; }
    else if (k === 'memberRest') e.memberRest = sub.m;
    else if (k.indexOf('.') > 0) { const p = k.split('.'); e[p[0]] = e[p[0]] || {}; e[p[0]][p[1]] = v; }
    else e[k] = v;
  });
  return e;
}
function optOf(o, sub, fill) {
  if (o.length === 3) return { l: fill(o[0]), fx: fxOf(o[1], sub), tx: fill(o[2]) };
  const c = o[1].split(' '); return { l: fill(o[0]), ck: [c[0], +c[1]], ok: fxOf(o[2], sub), ng: fxOf(o[3], sub), to: fill(o[4]), tn: fill(o[5]) };
}
function genEvents(world) {
  const evs = []; const cnt = {};
  const add = (kind, id, w, q, t, opts, sub, fill) => { evs.push({ id: 'g_' + id, w, gen: 1, q, t: fill(t), o: opts.map(o => optOf(o, sub || {}, fill)) }); cnt[kind] = (cnt[kind] || 0) + 1; };
  /* 出張先 */
  world.cities.forEach(c => {
    const fill = s => s.replace(/\{c\}/g, c.n);
    c.tr.forEach(tr => { const E = EV.TRIP_TRAIT[tr]; if (!E) throw new Error('no trait ' + tr); add('出張先（街の特徴）', 'tr_' + c.k + '_' + tr, 'trip', { city: c.k }, E[0], E[1], {}, fill); });
    EV.TRIP_GEN.forEach((E, i) => add('出張先（共通）', 'tg_' + c.k + '_' + i, 'trip', { city: c.k, sl: E[0] }, E[1], E[2], {}, fill));
  });
  /* 商談の揉めごと */
  Object.keys(EV_TAGS()).forEach(tag => EV.DEAL.forEach((E, i) => add('商談', 'dl_' + tag + '_' + i, 'work', { deal: tag }, E[0], E[1], {}, s => s.replace(/\{tag\}/g, TAGS[tag]))));
  /* 班員 */
  world.team.forEach(m => EV.MEMBER.forEach((E, i) => {
    const q = { m: m.id }; let x; if ((x = /m\.fat>=(\d+)/.exec(E[1]))) q.fatMin = +x[1]; if ((x = /m\.fat<(\d+)/.exec(E[1]))) q.fatMax = +x[1]; if (/activeCases/.test(E[1])) q.cases = 1;
    add('班員', 'mb_' + m.id + '_' + i, 'night', q, E[0], E[2], { m: m.id }, s => s.replace(/\{m\}/g, '{' + m.id + '}'));
  }));
  /* 関係機関 */
  Object.keys(CONTACTS).forEach(k => EV.AGENCY.forEach((E, i) => add('関係機関', 'ag_' + k + '_' + i, 'night', { con: k }, E[0], E[1], { con: k }, s => s.replace(/\{p\}/g, '{p_' + k + '}').replace(/\{org\}/g, '{a_' + k + '}'))));
  /* 同僚の雑談（同じ立場の同僚だけ） */
  ['miyoshi', 'zaizen', 'narumi', 'sakaki', 'kuga'].forEach(k => EV.COL.forEach((E, i) => add('同僚', 'cl_' + k + '_' + i, 'work', {}, E[0], E[1], { col: k }, s => s.replace(/\{col\}/g, '{' + k + '}'))));
  /* 夜の街 */
  EV.PLACES.split('/').forEach((pl, pi) => EV.NIGHT.forEach((E, i) => { const q = {}; const x = /G\.st\.exp>=(\d+)/.exec(E[1]); if (x) q.exp = +x[1]; add('夜の街', 'nt_' + pi + '_' + i, 'night', q, E[0], E[2], {}, s => s.replace(/\{pl\}/g, pl)); }));
  /* 休日 */
  const offs = EV.OFF.map(s => s.split('|')); const intro = ['休日の朝。予定は何もない。', '久しぶりに、何の連絡もない休日だ。', '休日。目覚ましをかけずに起きた。', '休日の昼前。窓の外は、よく晴れている。', '休日。洗濯を済ませると、時間が余った。'];
  for (let i = 0; i < 40; i++) { const pk = rsample(offs, 3); const tail = ['気づけば、日が傾いていた。', '月曜のことは、考えなかった。', '誰にも会わなかった。それでよかった。', '夕方には、肩が少し軽くなっていた。', '何も起きない一日だった。']; add('休日', 'of_' + i, 'off', {}, intro[i % intro.length], pk.map((p, j) => [p[0].replace(/。$/, ''), p[1], p[0] + tail[(i + j) % tail.length]]), {}, s => s); }
  /* 行事 */
  CAL.forEach((c, ci) => EV.CAL.forEach((E, i) => add('行事', 'ca_' + ci + '_' + i, E[0], { cal: ci }, E[1], E[2], {}, s => s.replace(/\{ev\}/g, c.n))));
  /* 協力者 */
  Object.keys(TAGS).forEach(tag => EV.ASSET.forEach((E, i) => add('協力者', 'as_' + tag + '_' + i, 'night', { asset: tag }, E[0], E[1], {}, s => s.replace(/\{tag\}/g, TAGS[tag]))));
  /* 組織の噂 */
  world.orgKeys.forEach(k => EV.ORG.forEach((E, i) => add('組織', 'og_' + k + '_' + i, 'night', { org: k }, E[0], E[1], { org: k }, s => s.replace(/\{on\}/g, '{o_' + k + '}'))));
  const out = HEAD('出来事（出張先、商談、班員、関係機関、同僚、夜の街、休日、行事、協力者、組織）') +
    '/* q は起きる条件: city 出張先, sl 時間帯, deal 商談の分野, m 班員, con 伝手, exp 露見度の下限, cal 行事, asset 協力者の分野, org 組織 */\nEVENTS.push(\n' + evs.map(e => '  ' + J(e)).join(',\n') + '\n);\n';
  write('p_events.js', out); stat.events = evs.length; stat.eventKinds = cnt;
}
function EV_TAGS() { const t = {}; GOODS0.forEach(g => { t[g.tag] = 1; }); return t; }

/* ---------- 世界（都市、組織、章、班員、会社、特命、語彙） ---------- */
function genWorld() {
  const L = []; const world = { cities: [], team: TEAM0.map(t => ({ id: t.id })), orgKeys: Object.keys(ORGS0).filter(k => !ORGS0[k].hidden) };
  /* 都市 */
  const cityN = {}, cityI = {}, reg = {}, tr = {};
  for (const r in W.CITIES) W.CITIES[r].split(' ').forEach(s => {
    const p = s.split(':'); const k = p[0], traits = p[3].split(',');
    reg[k] = r; tr[k] = traits; world.cities.push({ k, n: p[1], tr: traits, reg: r });
    if (!CITIES0[k]) { cityN[k] = p[1]; cityI[k] = { ci: +p[2], n: traits.map(x => W.TRAIT[x]).join('') + W.CI[+p[2]] }; }
  });
  Object.keys(CITIES0).forEach(k => { if (!reg[k]) throw new Error('no region for ' + k); });
  L.push('/* ---------- 都市 ---------- */', 'Object.assign(CITIES, ' + J(cityN) + ');', 'Object.assign(CITY_INFO, {\n' + Object.keys(cityI).map(k => '  ' + k + ': ' + J(cityI[k])).join(',\n') + '\n});',
    '/* 地域（名前と、開く章） */', 'const REGIONS = ' + J(W.REGIONS) + ';', 'const CITY_REG = ' + J(reg) + ';', 'const CITY_TR = ' + J(tr) + ';', 'const TRAIT_N = ' + J(W.TRAIT) + ';');
  /* 組織 */
  const orgs = {}, nets = {}; const FRONT = ['hakua', 'kardia', 'ginrin', 'nord', 'sekidou', 'zahara', 'minami', 'orizon', 'keisho'];
  W.ORGS.forEach(s => {
    const p = s.split('|'); const o = { n: p[1], kind: p[2], d: p[3], types: p[4].split(','), ch: +p[5] };
    if (p[6] === '-') o.hidden = true; else { nets[p[0]] = p[6].split(','); world.orgKeys.push(p[0]); o.types.forEach(t => { if (!TYPES[t]) throw new Error('org type ' + t); }); }
    if (FRONT.includes(p[0])) o.front = 1; orgs[p[0]] = o;
  });
  L.push('/* ---------- 組織（ch: 現れる章） ---------- */', 'Object.assign(ORGS, {\n' + Object.keys(orgs).map(k => '  ' + k + ': ' + J(orgs[k])).join(',\n') + '\n});', 'Object.assign(NET_NAMES, ' + J(nets) + ');',
    "['ash', 'verna', 'rinne', 'kurogane', 'gento', 'soukyu', 'zero'].forEach(k => { ORGS[k].ch = 1; });", "['kurogane', 'verna', 'zero'].forEach(k => { ORGS[k].front = 1; });");
  /* 章と、章の最後の案件 */
  const chs = {}, fins = {};
  for (const n in W.CHAPTERS) {
    const C = W.CHAPTERS[n], t = C.type;
    chs[n] = { n: C.n, end: C.end, reg: C.reg, org: C.org, intro: C.intro, rev: C.rev, fin: C.fin, type: 'final' + n };
    const o = { n: t.n, sev: [5, 5], special: true, fin: +n, ic: 'star', fail: t.fail, brief: t.brief, tg: t.tg, ln: t.ln, ld: t.ld, tags: t.tags, proof: t.proof }; if (t.sus) o.sus = t.sus; if (t.okT) o.okT = t.okT; if (t.mitT) o.mitT = t.mitT;
    fins['final' + n] = o;
  }
  L.push('/* ---------- 章 ---------- */', 'const CHAPTERS = {\n' + Object.keys(chs).map(k => '  ' + k + ': ' + J(chs[k])).join(',\n') + '\n};', 'Object.assign(TYPES, {\n' + Object.keys(fins).map(k => '  ' + k + ': ' + J(fins[k])).join(',\n') + '\n});', 'TYPES.final.fin = 1;');
  /* 班員 */
  const SKO = ['an', 'hu', 'sv', 'te', 'la', 'cb', 'cv']; const tdef = [], bond = {};
  W.TEAM.forEach(a => { const p = a[0].split('|'); const sk = {}; p[4].split(',').forEach((v, i) => { sk[SKO[i]] = +v; }); tdef.push({ id: p[0], n: p[1], role: p[2], d: p[3], sk, at: 99, ch: +p[5] }); bond[p[0]] = a.slice(1); world.team.push({ id: p[0] }); });
  L.push('/* ---------- 班員（ch: 加わる章） ---------- */', 'TEAM_DEF.push(\n' + tdef.map(t => '  ' + J(t)).join(',\n') + '\n);', 'Object.assign(BOND_TXT, {\n' + Object.keys(bond).map(k => '  ' + k + ': ' + J(bond[k])).join(',\n') + '\n});');
  /* 会社 */
  const cols = {}; W.COLLEAGUES.forEach(s => { const p = s.split('|'); cols[p[0]] = { n: p[1], d: p[2] }; });
  L.push('/* ---------- 会社 ---------- */', 'Object.assign(COLLEAGUES, ' + J(cols) + ');', 'CO_RANK.push(' + W.CO_RANK.map(J).join(', ') + ');', 'BP_RANK.push(' + W.BP_RANK.map(J).join(', ') + ');');
  const goods = []; const have = {}; GOODS0.forEach(g => { have[g.n] = 1; });
  for (const tag in W.GOODS) W.GOODS[tag].split('/').forEach(s => { const g = { n: s.replace(/[*^_]/g, ''), tag }; if (have[g.n]) return; have[g.n] = 1; if (s.includes('*')) g.ctl = 1; if (s.includes('^')) g.ab = 1; if (s.includes('_')) g.jp = 1; goods.push(g); });
  L.push('GOODS.push(\n' + goods.map(g => '  ' + J(g)).join(',\n') + '\n);');
  const cl = {};
  for (const tag in W.CL_SUF) {
    const jp = [], ab = [], hv = {}; CLIENTS0[tag].jp.concat(CLIENTS0[tag].ab).forEach(n => { hv[n] = 1; });
    const pre = W.CL_JP.split('/'), suf = W.CL_SUF[tag].split('/'), pa = W.CL_AB.split('/'), sa = W.CL_ABN[tag].split('/');
    for (let i = 0; i < 60 && jp.length < 14; i++) { const n = rpick(pre) + rpick(suf); if (!hv[n]) { hv[n] = 1; jp.push(n); } }
    for (let i = 0; i < 60 && ab.length < 12; i++) { const n = rpick(pa) + rpick(sa); if (!hv[n]) { hv[n] = 1; ab.push(n); } }
    cl[tag] = { jp, ab };
  }
  L.push('/* 取引先 */', 'const CLIENTS_ADD = {\n' + Object.keys(cl).map(k => '  ' + k + ': ' + J(cl[k])).join(',\n') + '\n};', 'for (const k in CLIENTS_ADD) { CLIENTS[k].jp.push.apply(CLIENTS[k].jp, CLIENTS_ADD[k].jp); CLIENTS[k].ab.push.apply(CLIENTS[k].ab, CLIENTS_ADD[k].ab); }');
  const tasks = W.TASKS.map(s => { const p = s.split('|'); const t = { k: p[0], n: p[1], d: p[2], sk: p[3], diff: +p[4], need: +p[5], ev: +p[6] }; if (p[7] && +p[7]) t.rank = +p[7]; if (p[8]) { t.syn = p[8].split(','); t.syn.forEach(x => { if (!TYPES[x]) throw new Error('syn ' + x); }); } return t; });
  L.push('/* 業務 */', 'TASKS.push(\n' + tasks.map(t => '  ' + J(t)).join(',\n') + '\n);');
  const invs = []; const byReg = {}; world.cities.forEach(c => { (byReg[c.reg] = byReg[c.reg] || []).push(c.k); });
  for (const tag in W.INV) W.INV[tag].split('/').forEach(n => {
    const places = ['jp'].concat(Object.keys(byReg).map(r => rpick(byReg[r])));
    rsample(places, 3).forEach(city => { const amt = rint(18, 52) * 10; invs.push({ n, tag, city, amt, mon: Math.round(amt * (0.075 + rand() * 0.02)) }); });
  });
  L.push('/* 出資先 */', 'INV_POOL.push(\n' + invs.map(t => '  ' + J(t)).join(',\n') + '\n);');
  /* 特命 */
  const mis = {}; let mi = 0;
  const eff = s => { const e = {}; s.split(',').forEach(x => { const p = x.split(':'); e[p[0]] = +p[1]; }); return e; };
  W.MISSIONS.forEach(s => { const p = s.split('|'); p[8].split('/').forEach((x, i) => { const f = t => t.replace(/\{x\}/g, x); mis['g_' + p[0] + '_' + i] = { n: f(p[1]), sc: p[0], days: +p[7], d: f(p[2]), okT: f(p[3]), ngT: f(p[4]), ok: eff(p[5]), ng: eff(p[6]), gen: 1 }; mi++; }); });
  L.push('/* ---------- 特命 ---------- */', 'Object.assign(MISSIONS, {\n' + Object.keys(mis).map(k => '  ' + k + ': ' + J(mis[k])).join(',\n') + '\n});');
  const gear = W.GEAR.map(s => { const p = s.split('|'); return { id: p[0], n: p[1], cost: +p[2], sc: p[3].split(','), d: p[4] }; });
  L.push('/* ---------- 装備 ---------- */', 'GEAR.push(\n' + gear.map(g => '  ' + J(g)).join(',\n') + '\n);');
  /* 語彙 */
  const sp = s => s.split('/');
  L.push('/* ---------- 語彙 ---------- */', 'OPNAMES.push.apply(OPNAMES, ' + J([...new Set(sp(W.OPNAMES))]) + ');', 'SUS_NAMES.push.apply(SUS_NAMES, ' + J(sp(W.SUS_NAMES).map(x => '〈' + x + '〉')) + ');', 'SUS_DESC.push.apply(SUS_DESC, ' + J(sp(W.SUS_DESC)) + ');',
    'ASSET_CODES.push.apply(ASSET_CODES, ' + J([...new Set(sp(W.ASSET_CODES))]) + ');');
  const jobs = {}; for (const k in W.ASSET_JOBS) jobs[k] = sp(W.ASSET_JOBS[k]);
  L.push('const ASSET_JOBS_ADD = ' + J(jobs) + ';', 'for (const k in ASSET_JOBS_ADD) ASSET_JOBS[k].push.apply(ASSET_JOBS[k], ASSET_JOBS_ADD[k]);',
    'INTEL_TXT.who.p.push.apply(INTEL_TXT.who.p, ' + J(sp(W.INTEL.wp)) + ');', 'INTEL_TXT.who.n.push.apply(INTEL_TXT.who.n, ' + J(sp(W.INTEL.wn)) + ');', 'INTEL_TXT.where.p.push.apply(INTEL_TXT.where.p, ' + J(sp(W.INTEL.tp)) + ');', 'INTEL_TXT.where.n.push.apply(INTEL_TXT.where.n, ' + J(sp(W.INTEL.tn)) + ');',
    'const WORK_TXT = ' + J(sp(W.WORK_TXT)) + ';', 'const REST_TXT = ' + J(sp(W.REST_TXT)) + ';',
    'KIM.push(\n' + W.KIM.map(s => { const p = s.split('|'); return '  ' + J({ s: p[0], q: p[1], o: p[2].split('/') }); }).join(',\n') + '\n);',
    '/* ---------- 用語 ---------- */', 'GLOSSARY.push(\n' + W.GLOSSARY.map(s => { const i = s.indexOf('|'); return '  ' + J([s.slice(0, i), s.slice(i + 1)]); }).join(',\n') + '\n);');
  L.push('/* ---------- 手引 ---------- */', 'HOWTO.push(\n' + W.HOWTO.map(s => { const i = s.indexOf('|'); return '  ' + J([s.slice(0, i), s.slice(i + 1)]); }).join(',\n') + '\n);');
  write('p_world.js', HEAD('世界（都市、組織、章、班員、会社、特命、語彙、用語）') + L.join('\n') + '\n');
  stat.world = { 都市の追加: Object.keys(cityN).length, 都市の合計: world.cities.length, 組織の追加: Object.keys(orgs).length, 班員の追加: tdef.length, 商材の追加: goods.length, 業務の追加: tasks.length, 出資先の追加: invs.length, 特命の追加: mi, 装備の追加: gear.length, 用語の追加: W.GLOSSARY.length, 作戦名: new Set(sp(W.OPNAMES)).size, 候補者の呼び名: sp(W.SUS_NAMES).length };
  return world;
}

genTypes(); genScenes(); const world = genWorld(); genEvents(world);
console.log(JSON.stringify(stat, null, 1));
