'use strict';
/* 別班 ― 表と裏  ゲーム進行 */

const SAVE_KEY = 'beppan_save_v1';
let G = null;          // ゲームの状態
let S = null;          // 進行中の現場の場面
const Q = [];          // 表示待ちの通知
let RB = [];           // 結果に添える数値の変化
let REPORTS = [];      // 班員・協力者からの報告

const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sample = (a, n) => { const c = a.slice(), r = []; while (r.length < n && c.length) r.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]); return r; };
const sgn = v => (v > 0 ? '+' : '') + v;

const START = new Date(2027, 3, 5);
const DOWN = ['月', '火', '水', '木', '金', '土', '日'];
const SLOTN = ['午前', '午後', '夜', '深夜'];
function dateOf(d) { const t = new Date(START); t.setDate(t.getDate() + d); return t; }
function dow(d) { return ((d % 7) + 7) % 7; }
function fmtDate(d) { const t = dateOf(d); return (t.getMonth() + 1) + '月' + t.getDate() + '日'; }
function fmtDateW(d) { return fmtDate(d) + '（' + DOWN[dow(d)] + '）'; }
function isWeekend(d) { return dow(d) >= 5; }
function isWorkSlot() { return !isWeekend(G.day) && G.slot < 2 && !G.leaveToday; }

function mdef(id) { const t = TEAM_DEF.find(x => x.id === id); return G && G.ed && G.ed.team[id] ? Object.assign({}, t, G.ed.team[id]) : t; }
function member(id) { return G.team.find(m => m.id === id); }
function caseById(id) { return G.cases.find(c => c.id === +id); }
function activeCases() { return G.cases.filter(c => c.st === 'active'); }
function assetById(id) { return G.assets.find(a => a.id === +id); }
function accOk(tag) { return !!tag && ((G.co.acc[tag] || -1) >= G.day || invTag(tag)); }
function logAdd(t, k) { G.log.unshift({ d: G.day, s: G.slot, t, k: k || '' }); if (G.log.length > 150) G.log.length = 150; }

/* ---------- 保存 ---------- */
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { /* 保存できない環境では何もしない */ } }
function load() { try { const s = localStorage.getItem(SAVE_KEY); if (!s) return false; const g = JSON.parse(s); if (!g || g.v !== 1) return false; G = migrate(g); return true; } catch (e) { return false; } }

/* ---------- 規則と名前（編集できる） ---------- */
function defCfg(hard) { return { nCand: hard ? 4 : 3, maxActive: hard ? 4 : 3, paceLo: hard ? 3 : 4, paceHi: hard ? 5 : 7, spanAdj: hard ? -2 : 0, diffAdj: hard ? 1 : 0, ambAdj: hard ? 1 : 0, failAdj: hard ? 2 : 0, evDecay: 4, story: true, missions: true, label: hard ? '熟練' : '標準' }; }
function defEd() {
  const ed = { co: { name: CO.name, dept: CO.dept }, col: {}, orgs: {}, team: {}, shirei: '九条' };
  for (const k in COLLEAGUES) ed.col[k] = { n: COLLEAGUES[k].n, d: COLLEAGUES[k].d };
  for (const k in ORGS) ed.orgs[k] = { n: ORGS[k].n, kind: ORGS[k].kind, d: ORGS[k].d };
  TEAM_DEF.forEach(t => { ed.team[t.id] = { n: t.n, role: t.role, d: t.d }; });
  return ed;
}
function coN() { return G.ed.co.name; }
function colN(k) { return G.ed.col[k].n; }
function colS(k) { return G.ed.col[k].n.split(/[ 　]/)[0]; }
function orgN(k) { return G.ed.orgs[k].n; }
/* 文中の {boss} {hayama} {co} などを、いまの名前に差し替える */
function nm(s) { return String(s).replace(/\{(\w+)\}/g, (m, k) => k === 'co' ? G.ed.co.name : k === 'shirei' ? G.ed.shirei : G.ed.col[k] ? colS(k) : G.ed.team[k] ? G.ed.team[k].n.split(/[ 　]/)[0] : nmX(m, k)); }
/* 以前の版で保存した記録を、いまの形に合わせる */
function migrate(g) {
  if (!g.cfg) g.cfg = defCfg(!!g.hard);
  if (g.cfg.missions == null) g.cfg.missions = true;
  if (g.cfg.evDecay == null) g.cfg.evDecay = 4;
  const d = defEd();
  if (!g.ed) g.ed = d;
  else { ['col', 'orgs', 'team'].forEach(sec => { if (!g.ed[sec]) g.ed[sec] = {}; for (const k in d[sec]) if (!g.ed[sec][k]) g.ed[sec][k] = d[sec][k]; }); if (!g.ed.co) g.ed.co = d.co; if (!g.ed.shirei) g.ed.shirei = d.shirei; }
  for (const k in ORGS) if (!g.orgs[k]) g.orgs[k] = (ORGS[k].ch || 1) > (g.ch || 1) ? { str: 0, know: 0, off: 1 } : { str: ORGS[k].hidden ? 1 : 3, know: 0 };
  const co = g.co;
  if (!co.tasks) { co.tasks = []; co.tseq = 0; }
  if (!co.clients) { co.clients = []; co.clseq = 0; }
  if (!co.crisk) co.crisk = {};
  if (!co.hay) co.hay = { lv: 1, xp: 0, task: null, delW: 0 };
  if (co.trainW == null) co.trainW = 0;
  co.deals.forEach(x => { if (x.risk == null) { x.risk = 0; x.cr = false; x.cr2 = false; x.front = null; x.fk = false; x.terms = 1; x.ringi = x.stg >= 3; x.exp = x.stg >= 4; x.probe = false; x.ctl = 0; } });
  const bp = g.bp;
  if (!bp.missions) { bp.missions = []; bp.mseq = 0; bp.nextMis = g.day + 4; bp.safe = 0; }
  return migrate4(migrate3(g));
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function wipeSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 同上 */ } }

/* ---------- 開始 ---------- */
function newGame(o) {
  const bg = BACKGROUNDS.find(b => b.id === o.bg) || BACKGROUNDS[0];
  G = {
    v: 1, name: o.name || '真壁 遼', code: o.code || '鴉', bg: bg.id, hard: !!o.hard, cfg: defCfg(!!o.hard), ed: defEd(), day: 0, slot: 0,
    st: { sta: 85, str: 15, exp: 5, sus: 8 },
    sk: { an: 4, hu: 4, sv: 4, te: 3, la: 3, cb: 3, cv: 4 }, xp: { an: 0, hu: 0, sv: 0, te: 0, la: 0, cb: 0, cv: 0 },
    co: { rank: 0, ev: 50, sales: 0, target: 240, leave: 10, deals: [], rel: { boss: 50, miyoshi: 45, hayama: 50, zaizen: 25 }, acc: {}, skipW: 0, leaveW: 0, socialW: 1, seq: 0, bonus: 0, closed: 0, tasks: [], tseq: 0, clients: [], clseq: 0, crisk: {}, hay: { lv: 1, xp: 0, task: null, delW: 0 }, trainW: 0 },
    bp: { rank: 0, trust: 40, funds: 150, warrants: 1, lastC: 0, lastFund: -7, won: 0, lost: 0, police: 0, mitig: 0, missions: [], mseq: 0, nextMis: 8, safe: 0 },
    threat: 30,
    orgs: { ash: { str: 4, know: 0 }, verna: { str: 4, know: 0 }, rinne: { str: 3, know: 0 }, kurogane: { str: 4, know: 0 }, gento: { str: 1, know: 0 }, soukyu: { str: 4, know: 0 }, zero: { str: 3, know: 0 } },
    team: [], assets: [], aseq: 0, gear: {},
    cases: [], cseq: 0, nextCase: 5,
    today: [null, null, null, null], leaveToday: false, forceOT: false, forceParty: false, trip: null, fieldToday: false, skipToday: false,
    log: [], story: {}, over: null, evCd: {}
  };
  init4();
  for (const k in bg.sk) G.sk[k] += bg.sk[k];
  TEAM_DEF.filter(t => t.at === 0).forEach(addMember);
  if (o.custom) applyCustom(o.custom);
  init3();
  G.co.deals.push(mkDeal('jp'));
  G.co.deals.push(mkDeal());
  assignTasks(2);
  firstCase(o.custom);
  logAdd('着任。表は' + coN() + 'の' + CO_RANK[G.co.rank] + '、裏は別班の' + BP_RANK[G.bp.rank] + '。');
}
function firstCase(c) {
  const keys = Object.keys(ORGS).filter(k => !ORGS[k].hidden && G.orgs[k].str > 0);
  if (!keys.length) return;
  let type = c && c.first ? c.first : 'smuggle';
  let org = keys.includes('kurogane') && ORGS.kurogane.types.includes(type) ? 'kurogane' : keys.find(k => ORGS[k].types.includes(type));
  if (!org) { org = pick(keys); type = pick(ORGS[org].types); }
  genCase({ type, org, sev: c ? 0 : 2, span: 17 + G.cfg.spanAdj });
}
function addMember(t) { G.team.push({ id: t.id, sk: Object.assign({}, t.sk), fat: 0, task: null, inj: 0, bond: 0, bx: 0, burn: 0, talkW: 0 }); }

/* ---------- 判定 ---------- */
function pct(skill, diff, bonus) { return clamp(Math.round(50 + (skill - diff) * 11 + (bonus || 0)), 5, 95); }
function selfPen() { const s = G.st; let p = 0; if (s.sta < 25) p -= 15; else if (s.sta < 45) p -= 6; if (s.str > 75) p -= 12; else if (s.str > 55) p -= 5; return p; }
function selfPct(sk, diff, bonus) { return pct(G.sk[sk], diff, (bonus || 0) + selfPen()); }
function gainXp(sk, n) {
  if (G.sk[sk] >= 10) return;
  G.xp[sk] += n; const need = 5 + G.sk[sk] * 4;
  if (G.xp[sk] >= need) { G.xp[sk] -= need; G.sk[sk]++; RB.push(SKN[sk] + 'の技能が ' + G.sk[sk] + ' に上がった'); logAdd(SKN[sk] + 'の技能が' + G.sk[sk] + 'に上がった。'); }
}
function rollGrade(p, risky) {
  const r = Math.random() * 100;
  if (r < p * 0.22) return 3;
  if (r < p) return 2;
  if (r < p + (100 - p) * 0.35) return 1;
  if (risky && r > 100 - (100 - p) * 0.2) return -1;
  return 0;
}
function susMul() {
  const r = G.co.rel; const avg = (r.miyoshi + r.hayama + r.boss) / 3; let m = 1;
  if (avg >= 65) m = 0.7; else if (avg < 35) m = 1.25;
  if (G.co.rank >= 1) m *= 0.85; if (G.co.rank >= 2) m *= 0.85;
  if (G.flags && G.flags.ally) m *= 0.88;
  return m;
}

/* 数値の変化を適用し、表示用の文字列を返す */
function fx(e) {
  const out = []; const s = G.st;
  const ap = (obj, key, v, label, lo, hi) => { v = Math.round(v); if (!v) return; const b = obj[key]; obj[key] = clamp(b + v, lo, hi); const d = obj[key] - b; if (d) out.push(label + ' ' + sgn(d)); };
  if (e.sta) ap(s, 'sta', e.sta, '体力', 0, 100);
  if (e.str) ap(s, 'str', e.str, 'ストレス', 0, 100);
  if (e.exp) ap(s, 'exp', e.exp > 0 && G.rules && G.rules.ties ? e.exp * 0.85 : e.exp, '露見度', 0, 100);
  if (e.sus) ap(s, 'sus', e.sus > 0 ? e.sus * susMul() : e.sus, '社内の疑念', 0, 100);
  if (e.ev) ap(G.co, 'ev', e.ev, '社内評価', 0, 100);
  if (e.trust) ap(G.bp, 'trust', e.trust, '別班の信頼', 0, 100);
  if (e.funds) ap(G.bp, 'funds', e.funds, '工作資金(万円)', 0, 99999);
  if (e.threat) ap(G, 'threat', e.threat, '国家脅威度', 0, 100);
  if (e.rel) for (const k in e.rel) ap(G.co.rel, k, e.rel[k], colS(k) + 'との関係', 0, 100);
  return out;
}
/* 出来事用の特殊な効果を含めて適用 */
function fxEx(e) {
  const out = fx(e);
  if (e.forceOT) G.forceOT = true;
  if (e.forceParty) G.forceParty = true;
  if (e.dealBonus) G.co.bonus = 1;
  if (e.newDealAbroad) { const d = mkDeal(pick(openCities())); G.co.deals.push(d); out.push('新規商談「' + d.n + '」（' + CITIES[d.city] + '）'); }
  if (e.know) { const ac = activeCases().filter(c => !TYPES[c.type].special); const k = ac.length ? pick(ac).org : pickOrg(); G.orgs[k].know = clamp(G.orgs[k].know + e.know, 0, 100); out.push(orgN(k) + 'の解明度 +' + e.know); }
  if (e.evCase) { const ac = activeCases(); if (ac.length) { const c = pick(ac); c.ev += e.evCase; out.push('「' + c.op + '」の証拠 +' + e.evCase); } }
  if (e.anonIntel) { const ac = activeCases().filter(c => c.leads[0].done); if (ac.length) { const c = pick(ac); addIntel(c, Math.random() < 0.5 ? 'who' : 'where', 'E', { raw: '差出人不明の文面' }); out.push('「' + c.op + '」に未分析の情報が1件'); } }
  if (e.assetRel) { const as = G.assets.filter(a => a.stage === 3); if (as.length) { const a = pick(as); a.rel = clamp(a.rel + e.assetRel, 0, 100); a.lastMeet = G.day; out.push('協力者「' + a.code + '」との関係 ' + sgn(e.assetRel)); } }
  if (e.task) { addTask(e.task); out.push('業務「' + TASKS.find(t => t.k === e.task).n + '」が加わった'); }
  if (e.hayXp) hayGain(e.hayXp);
  if (e.walkin) { const a = mkCand(pick(Object.keys(TAGS))); a.rel = 35; a.double = Math.random() < 0.35; out.push('協力者の候補：' + a.job + '（' + TAGS[a.tag] + '）'); }
  if (e.sureIntel) { const ac = activeCases().filter(c => c.leads[0].done); if (ac.length) { const c = pick(ac); sureIntel(c, '友好機関の資料'); out.push('「' + c.op + '」に確かな情報が1件'); } }
  if (e.memberRest) { const m = member(e.memberRest); if (m && !m.inj) { if (m.task && m.task.k === 'lead') { const c = caseById(m.task.cid); if (c) c.leads[m.task.li].busy = null; } m.task = { k: 'rest', left: 8 }; } }
  if (e.teamFat) { G.team.forEach(m => { m.fat = clamp(m.fat + e.teamFat, 0, 100); }); out.push('班員の疲労 ' + sgn(e.teamFat)); }
  if (e.flag) Object.assign(G.flags, e.flag);
  if (e.line) G.flags.line = (G.flags.line || 0) + e.line;
  if (e.warr) { G.bp.warrants += e.warr; out.push('傍受の承認枠 +' + e.warr); }
  if (e.knowOrg) for (const k in e.knowOrg) { if (G.orgs[k]) { G.orgs[k].know = clamp(G.orgs[k].know + e.knowOrg[k], 0, 100); out.push(orgN(k) + 'の解明度 +' + e.knowOrg[k]); } }
  fxScale(e, out);
  if (e.euCheck) { const d = G.co.deals.find(x => x.city !== 'jp' && x.stg >= 1 && !x.fk); if (d) { d.cr = true; d.cr2 = true; if (d.front) { d.fk = true; out.push('「' + d.n + '」の相手は、' + orgN(d.front) + 'の窓口だった'); logAdd(d.cl + 'は' + orgN(d.front) + 'の窓口だった。', 'ura'); } else out.push('「' + d.n + '」の需要者と用途に、不審な点はなかった'); noteClient(d); } }
  return out;
}
function ch(e) { RB.push.apply(RB, fxEx(e)); }
function mergeRB() {
  const sum = {}, order = [], rest = [];
  RB.forEach(x => { const m = /^(.+) ([+-]\d+)$/.exec(x); if (!m) { rest.push(x); return; } if (!(m[1] in sum)) { sum[m[1]] = 0; order.push(m[1]); } sum[m[1]] += +m[2]; });
  RB = []; return order.filter(k => sum[k]).map(k => k + ' ' + sgn(sum[k])).concat(rest);
}
function result(t, h, cls) { const r = mergeRB(); Q.push({ t, h: h + (r.length ? '<p class="chg">' + r.join('　') + '</p>' : ''), cls: cls || '' }); }

/* ---------- 案件の生成 ---------- */
function freeOp() { const f = OPNAMES.filter(n => !G.cases.some(x => x.op === n)); return f.length ? pick(f) : pick(OPNAMES) + '・' + (G.cseq + 1); }
function genCase(o) {
  o = o || {};
  const org = o.org; const typeKey = o.type || varPick(pick(ORGS[org].types)); const T = TYPES[typeKey];
  const nC = T.sus ? T.sus.length : chCand();
  const descs = sample(SUS_DESC, nC);
  const sus = T.sus ? T.sus.map(x => ({ n: x.n, d: x.d })) : sample(SUS_NAMES, nC).map((n, i) => ({ n, d: descs[i] }));
  const tg = (T.sus ? T.tg.slice() : sample(T.tg, Math.min(nC, T.tg.length))).map(n => ({ n }));
  const sev = o.sev || rnd(T.sev[0], T.sev[1]);
  const span = o.span || (rnd(13, 17) + G.cfg.spanAdj + chSpan());
  const dl = G.day + span;
  const know = ORGS[org].hidden ? 0 : G.orgs[org].know;
  const adj = (sev >= 4 ? 1 : 0) + G.cfg.diffAdj - (know >= 60 ? 1 : 0) + (T.fin ? 1 : 0) + chAdj();
  const city = (T.abroad || (!T.special && Math.random() < 0.3)) ? pick(openCities()) : null;
  const c = {
    id: ++G.cseq, code: 'B-' + String(100 + (G.cseq * 37) % 900), op: freeOp(),
    type: typeKey, org, sev, start: G.day, dl, eLo: dl - rnd(3, 5), eHi: dl + rnd(3, 5), sus, tg,
    who: rnd(0, sus.length - 1), where: rnd(0, tg.length - 1), city,
    leads: [], intel: [], ev: 0, auth: false, st: 'active', delayed: 0, guard: -1, capt: 0, endDay: 0, endTxt: ''
  };
  c.brief = T.brief.replace('{org}', orgN(org)).replace('{city}', city ? CITIES[city] : '');
  T.ln.forEach((n, i) => {
    const B = LEAD_BASE[i]; const m = {};
    for (const k in B.m) m[k] = clamp(B.m[k] + adj, 1, 9);
    let tag = B.tag || null; if (T.tags && i in T.tags) tag = T.tags[i];
    if (!tag && m.asset) delete m.asset;
    c.leads.push({ i, n, d: T.ld[i], m, tag, y: B.y.slice(), req: B.req, done: false, alert: 0, busy: null, abroad: null, pick: null, picked: [] });
  });
  c.leads.push({ i: 6, n: '実行役候補の行動確認', d: '候補を一人選んで行動を追い、関与の有無をはっきりさせる。', m: { tail: clamp(6 + adj, 1, 9) }, tag: null, y: [], req: 3, done: false, alert: 0, busy: null, abroad: null, pick: 'sus', picked: [] });
  c.leads.push({ i: 7, n: '標的候補の現地確認', d: '候補を一つ選んで現地を調べ、下見や準備の痕跡があるかを確かめる。', m: { stake: clamp(6 + adj, 1, 9), osint: clamp(7 + adj, 1, 9) }, tag: null, y: [], req: 3, done: false, alert: 0, busy: null, abroad: null, pick: 'tg', picked: [] });
  if (typeKey === 'mole') { c.leads[6].n = '候補者の行動確認'; c.leads[7].n = '漏洩経路の点検'; c.leads[7].d = '経路を一つ選び、持ち出しの痕跡があるかを確かめる。'; }
  if (city) { (T.abroad || [4]).forEach(i => { c.leads[i].abroad = city; }); if (T.abroad) { c.leads[6].abroad = city; c.leads[7].abroad = city; } }
  if (know >= 60 && !T.special) { c.leads[0].done = true; c.ev += 2; }
  caseInit3(c);
  G.cases.push(c);
  logAdd('新たな案件「' + c.op + '」：' + T.n, 'ura');
  return c;
}

function leadState(c, l) {
  if (l.done) return 'done';
  if (l.i > 0 && !c.leads[0].done) return 'locked';
  const cnt = c.leads.filter(x => x.i >= 1 && x.i <= 5 && x.done).length;
  if (cnt < l.req) return 'locked';
  if (l.busy) return 'busy';
  return 'open';
}
function gearBonus(scene) { let n = 0; GEAR.forEach(g => { if (G.gear[g.id] && g.sc && g.sc.includes(scene)) n++; }); return n >= 2 ? 12 : n ? 8 : 0; }
function expPen() { return G.st.exp >= 75 ? 2 : G.st.exp >= 50 ? 1 : 0; }
function leadPct(c, l, method, actor) {
  const M = METHODS[method]; const diff = l.m[method] + l.alert + expPen() + (l.abroad && M.exp >= 3 ? cityAdj(l.abroad) : 0); let b = 0;
  if (accOk(l.tag)) b += 12;
  if (M.desk && method !== 'asset' && G.gear.ws) b += 8;
  if (actor === 'self') return selfPct(M.sk, diff, b);
  if (actor.sk) return pct(actor.sk[M.sk], diff, b - Math.floor(actor.fat / 7) + (M.scene ? gearBonus(M.scene) : 0));
  return clamp(48 + ({ A: 22, B: 14, C: 6, D: -4 })[actor.relb] + Math.floor(actor.rel / 5) - diff * 5 + b, 8, 92);
}

/* ---------- 情報 ---------- */
function downSrc(s) { return ({ A: 'B', B: 'C', C: 'D', D: 'E', E: 'E' })[s]; }
function estTxt(c) { return c.eLo >= c.eHi ? fmtDate(c.eLo) : fmtDate(c.eLo) + '〜' + fmtDate(c.eHi); }
function addIntel(c, cat, src, o) {
  o = o || {};
  const T = TYPES[c.type];
  const it = { id: c.intel.length, cat, src, cred: 2, fake: false, an: false, flag: false, day: G.day, raw: o.raw || '収集した資料', text: '', k: -1, sign: 0 };
  if (cat === 'who' || cat === 'where') {
    const arr = cat === 'who' ? c.sus : c.tg; const truth = cat === 'who' ? c.who : c.where;
    const others = arr.map((_, i) => i).filter(i => i !== truth);
    if (o.definite != null) {
      it.k = o.definite; it.sign = it.k === truth ? 1 : -1; it.an = true; it.cred = 1; it.def = true;
      const nm = arr[it.k].n;
      if (c.type === 'mole') it.text = cat === 'who'
        ? (it.sign > 0 ? nm + 'の行動を確認。勤務外に、敵側の人間と会っている。内通者とみてよい' : nm + 'の行動を確認。不審な接触は見られなかった')
        : (it.sign > 0 ? nm + 'を点検。持ち出された痕跡がはっきり残っていた' : nm + 'を点検。持ち出された痕跡はなかった');
      else it.text = cat === 'who'
        ? (it.sign > 0 ? nm + 'の行動を確認。組織の人間と接触し、準備に関わっている。実行役とみてよい' : nm + 'の行動を確認。計画につながる動きは見られなかった')
        : (it.sign > 0 ? nm + 'を確認。下調べと準備の痕跡がはっきり残っていた' : nm + 'を確認。狙われている形跡は見つからなかった');
    } else {
      it.fake = o.sure ? false : o.double ? true : Math.random() < SRC_FAKE[src];
      if (!it.fake) { if (Math.random() < 0.6) { it.k = truth; it.sign = 1; } else { it.k = pick(others); it.sign = -1; } }
      else if (Math.random() < 0.65) { it.k = fakeTarget(c, cat, others); it.sign = 1; } else { it.k = truth; it.sign = -1; }
      it.cred = it.fake ? rnd(2, 4) : rnd(1, 3);
      it.text = pick(INTEL_TXT[cat][it.sign > 0 ? 'p' : 'n']).replace('{x}', arr[it.k].n);
    }
    if (o.text) it.text = o.text;
    if (o.sure) { it.an = true; it.cred = 1; }
    c.ev += 1;
  } else if (cat === 'when') {
    const w = c.eHi - c.eLo;
    if (w > 0) {
      const nw = Math.floor(w / 3); const lo = c.dl - rnd(0, nw);
      c.eLo = Math.max(c.eLo, lo); c.eHi = Math.min(c.eHi, c.eLo + nw);
      if (c.eLo > c.dl) c.eLo = c.dl; if (c.eHi < c.dl) c.eHi = c.dl;
      it.text = '決行時期の手がかり。推定は「' + estTxt(c) + '」に絞られた';
    } else it.text = '決行日を裏づける情報を重ねて得た';
    it.an = true; c.ev += 1;
  } else {
    it.text = pick(T.proof); it.an = true; c.ev += 2;
  }
  c.intel.push(it);
  return it;
}
function analyze(c, skill) {
  const items = c.intel.filter(i => !i.an); const n = Math.min(items.length, 2 + Math.floor(skill / 2)); let flagged = 0;
  items.slice(0, n).forEach(it => { it.an = true; if (it.fake && Math.random() * 100 < 25 + skill * 7) { it.flag = true; flagged++; } });
  return { n, flagged, left: items.length - n };
}
function tally(c, cat) {
  const arr = cat === 'who' ? c.sus : c.tg; const s = arr.map(() => 0);
  c.intel.forEach(i => { if (i.cat === cat && i.an && !i.flag) s[i.k] += i.sign * (i.def ? 6 : SRC_W[i.src]); });
  return s;
}
function confOf(s) { const o = s.slice().sort((a, b) => b - a); const d = o[0] - o[1]; return d >= 6 ? 3 : d >= 3.5 ? 2 : d > 0 ? 1 : 0; }

/* 手がかりの結果を反映する。who: 'self' | 'member' | 'asset' */
function applyLead(c, l, method, grade, pk, who, obj, det) {
  const M = METHODS[method]; const self = who === 'self';
  const actor = self ? 'あなた' : who === 'member' ? mdef(obj.id).n : '協力者「' + obj.code + '」';
  const expMul = self ? 1 : who === 'member' ? 0.6 : 0.3;
  const out = []; let head, body;
  if (M.exp >= 3) G.fieldToday = true;
  if (grade <= 0) {
    l.alert = Math.min(3, l.alert + (grade < 0 ? 2 : 1));
    const e = Math.round((grade < 0 ? M.exp * 2 : Math.ceil(M.exp / 2)) * expMul) + (self && det ? det * 2 : 0);
    out.push.apply(out, fx({ exp: e, str: self ? 4 : 0 }));
    if (who === 'asset') obj.risk = Math.min(100, obj.risk + (grade < 0 ? 30 : 10));
    if (who === 'member' && grade < 0 && M.exp >= 5 && Math.random() < 0.4) { obj.inj = 3; out.push(mdef(obj.id).n + 'が負傷（3日間動けない）'); }
    head = grade < 0 ? '気づかれた' : '成果なし';
    body = '<p>' + actor + 'の' + M.n + 'は' + (grade < 0 ? '相手に気づかれた。' : '成果を得られなかった。') + 'この手がかりは警戒され、次は難しくなる。</p>';
  } else {
    let src = who === 'asset' ? obj.relb : M.src; if (grade === 1) src = downSrc(src);
    const got = [];
    if (l.pick) {
      const cat = l.pick === 'sus' ? 'who' : 'where'; const arr = l.pick === 'sus' ? c.sus : c.tg; const truth = l.pick === 'sus' ? c.who : c.where;
      got.push(addIntel(c, cat, grade === 1 ? 'B' : 'A', { definite: pk, raw: M.raw }));
      if (!l.picked.includes(pk)) l.picked.push(pk);
      if (pk === truth || l.picked.length >= arr.length - 1) l.done = true;
    } else {
      (grade === 1 ? l.y.slice(0, 1) : l.y).forEach(cat => got.push(addIntel(c, cat, src, { raw: M.raw, double: who === 'asset' && obj.double })));
      if (grade === 3) got.push(addIntel(c, c.eHi > c.eLo ? 'when' : 'proof', src, { raw: M.raw }));
      l.done = true;
    }
    if (self && M.scene) out.push.apply(out, fx({ exp: 2 + (det || 0) * 2 }));
    if (who === 'member' && M.exp >= 3) out.push.apply(out, fx({ exp: 1 }));
    if (who === 'asset') { obj.risk = Math.min(100, obj.risk + 12); if (obj.double) out.push.apply(out, fx({ exp: 3 })); }
    head = grade === 3 ? '大きな成果' : grade === 2 ? '成功' : '一部のみ成功';
    body = '<p>' + actor + 'の' + M.n + 'は' + (grade === 1 ? '途中で切り上げたが、一部を持ち帰った。' : '成果を上げた。') + '</p><ul class="got">' +
      got.map(it => '<li>' + (it.an ? it.text : '<b>' + it.raw + '</b>（未分析）') + '</li>').join('') + '</ul>';
    if (l.i === 0) body += '<p>計画は実在する。<b>実行役の候補</b>と<b>標的の候補</b>が浮かび上がった。</p>';
    if (got.some(it => !it.an)) body += '<p class="hint">未分析の情報は、「分析」を行うと内容と信頼性が分かる。</p>';
    if (self) gainXp(M.sk, 1);
  }
  l.busy = null;
  if (l.done) { const ind = indCheck(c); if (ind.length) body += '<ul class="got">' + ind.map(x => '<li>' + x + '</li>').join('') + '</ul>'; }
  logAdd('「' + c.op + '」' + l.n + '：' + head + '（' + actor + '）', 'ura');
  if (self) { RB.push.apply(RB, out); result(l.n + ' ― ' + head, body, grade > 0 ? 'ok' : 'ng'); }
  else REPORTS.push('<b>' + actor + '</b>　「' + c.op + '」' + l.n + ' ― ' + head + (out.length ? '<span class="chg">' + out.join('　') + '</span>' : '') + body);
}

/* ---------- 案件の終結 ---------- */
function closeCase(c, st, o) {
  o = o || {}; const T = TYPES[c.type]; const org = G.orgs[c.org]; const tgN = c.tg[c.where].n; const whoN = c.sus[c.who].n;
  c.st = st; c.endDay = G.day; let t, h, cls = 'ok';
  c.leads.forEach(l => { l.busy = null; });
  G.team.forEach(m => { if (m.task && m.task.cid === c.id) m.task = null; });
  G.assets.forEach(a => { if (a.task && a.task.cid === c.id) a.task = null; });
  if (st === 'won') {
    G.bp.won++; ch({ threat: -(c.sev + 1), trust: 2 + Math.ceil(c.sev / 2), str: -6 });
    org.str = Math.max(0, org.str - 1); org.know = clamp(org.know + 15, 0, 100);
    if (!o.nocapt) c.capt = G.day + 5;
    t = '阻止成功'; h = (T.okT ? '<p>' + T.okT.replace('{w}', whoN).replace('{t}', tgN) + '</p>' : c.type === 'mole' ? '<p>接触の現場を押さえた。言い逃れのできない形で。</p>' : '<p>' + whoN + 'らを押さえ、' + tgN + 'を狙った計画は実行前に潰えた。報道には何も出ない。それが成功の証だ。</p>') + (o.nocapt ? '<p>ただし身柄は確保できなかった。</p>' : '<p>確保した相手は、5日以内なら聴取できる。</p>');
  } else if (st === 'police') {
    G.bp.police++; ch({ threat: -c.sev, trust: 2, str: -4 });
    org.str = Math.max(0, org.str - 1); org.know = clamp(org.know + 8, 0, 100);
    t = '検挙'; h = c.type === 'mole' ? '<p>証拠を司令に上げた。翌朝、' + whoN + 'の席は空になっていた。</p>' : '<p>公安部が「独自の捜査」として動き、' + whoN + 'らを検挙した。別班の名はどこにも残らない。</p>';
  } else if (st === 'mitig') {
    G.bp.mitig++; ch({ threat: c.sev * 2, trust: -3, str: 5 }); cls = 'ng';
    t = '未遂'; h = T.mitT ? '<p>' + T.mitT.replace('{w}', whoN).replace('{t}', tgN) + '</p>' : c.type === 'mole' ? '<p>経路は塞いだ。だが内通者は、塞がれたことに気づいて姿を消した。</p>' : '<p>' + tgN + 'を狙った計画は実行されたが、強められた警備が効いて、被害は最小限にとどまった。実行役は逃げ、組織は残った。</p>';
  } else {
    G.bp.lost++; ch({ threat: c.sev * 5 + G.cfg.failAdj, trust: -10, str: 12 }); cls = 'ng';
    if (!netOut(c.org, 'rec')) org.str = Math.min(6, org.str + 1);
    t = c.type === 'mole' ? '取り逃がした' : '事件発生'; h = '<p>' + fmtDate(G.day) + '。' + T.fail.replace('{t}', tgN) + (c.type === 'mole' ? '' : '止められなかった。') + '</p>' + (c.type === 'mole' ? '' : '<p>実行役は' + whoN + 'だった。</p>');
  }
  if (c.type === 'mole') {
    G.story.moleDone = 1;
    if (st === 'won' || st === 'police') { ch({ exp: -20, trust: 6 }); h += '<p>内通者は' + whoN + '。漏洩が止まり、こちらの動きが敵に読まれることはなくなった。</p>'; }
    else { ch({ exp: 18 }); h += '<p>内通者は' + whoN + 'だった。こちらの顔ぶれと手口は、敵の手に渡ったとみるべきだ。</p>'; }
  }
  if (T.fin === 1) {
    G.story.end = (st === 'won' || st === 'police') ? 'win' : st === 'mitig' ? 'part' : 'lose';
    if (st === 'failed') ch({ threat: 15 });
  } else if (T.fin) chapterClose(c, st);
  const isFinal = !!T.fin;
  c.endTxt = t; deepClose(c, st);
  logAdd('案件「' + c.op + '」：' + t, cls === 'ok' ? 'good' : 'bad');
  result('作戦「' + c.op + '」 ― ' + t, h, cls);
  if (!ORGS[c.org].hidden && org.str <= 0 && !org.dead) {
    org.dead = 1; ch({ threat: -6, trust: 4 });
    result(orgN(c.org) + 'の無力化', '<p>度重なる阻止で、' + orgN(c.org) + 'は国内での活動能力を失った。</p>', 'ok');
  }
  rankCheck();
  if (isFinal) { if (T.fin === 1) { G.story.endShown = 1; G.story.endDay = G.day; Q.push({ ending: 1 }); } else if (G.chs[T.fin] && G.chs[T.fin].done) Q.push({ chend: T.fin }); }
}
function rankCheck() {
  while (G.bp.rank < 3 && G.bp.trust >= BP_RANK_TRUST[G.bp.rank + 1]) {
    G.bp.rank++; G.bp.warrants++;
    let h = '<p>司令はあなたを<b>' + BP_RANK[G.bp.rank] + '</b>に任じた。傍受の承認枠と、定期の工作資金が増える。</p>';
    const nm = TEAM_DEF.find(t => t.at === G.bp.rank && !member(t.id));
    if (nm) { addMember(nm); h += '<p>新たに<b>' + nm.n + '</b>（' + nm.role + '）が班に加わった。</p>'; }
    const nc = syncContacts(G); if (nc.length) h += '<p>司令が、新しい伝手を引き合わせてくれた：' + nc.map(k => CONTACTS[k].org + 'の' + conName(k)).join('、') + '。</p>';
    result('昇任', h, 'ok'); logAdd('別班で' + BP_RANK[G.bp.rank] + 'に昇任。', 'good');
  }
}
function attack(c) { if (c.guard === c.where) closeCase(c, 'mitig'); else closeCase(c, 'failed'); }

function spawnCase() {
  let org = spawnOrg(); if (!org) return null;
  const act = activeCases(); let type = pick(ORGS[org].types);
  for (let i = 0; i < 8 && act.some(c => famOf(c.type) === type); i++) { org = spawnOrg(); type = pick(ORGS[org].types); }
  const c = genCase({ org, type: varPick(type) });
  Q.push({ t: '新たな端緒', cls: 'ura', h: '<p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p><p>' + c.brief + '</p><p>推定される決行時期：' + estTxt(c) + '</p>' + (c.city ? '<p>一部の手がかりは' + CITIES[c.city] + 'にある。出張するか、班員を派遣する必要がある。</p>' : '') });
  return c;
}
function storyCheck() {
  if (!G.cfg.story) return;
  const R = G.bp.won + G.bp.police; const st = G.story;
  if (!st.a && R >= 3) { st.a = 1; Q.push({ t: '司令からの伝言', cls: 'ura', h: '<p>「これまでに潰した三つの計画。組織も手口も違うが、資金の出どころを辿ると、同じ場所に行き着く」</p><p>「互いに無関係な連中に、同じ時期に金と情報を流している者がいる。我々はそれを<b>幻燈</b>と呼ぶことにした。影絵を映す灯りだ。映っている影を追っても、灯りには届かない」</p>' }); logAdd('幻燈の存在が浮かび上がった。', 'ura'); }
  if (!st.mole && (R >= 5 || G.day >= 70)) {
    st.mole = 1; const c = genCase({ type: 'mole', org: 'gento', span: 15 });
    Q.push({ t: '身内に、敵がいる', cls: 'ura', h: '<p>司令の声は低かった。「先週の作戦で、相手は我々が来ることを知っていた。偶然ではない」</p><p>「こちらの動きを流している者がいる。候補は三人。他の誰にも知らせず、お前の班だけで特定しろ」</p><p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p>' });
  }
  if (st.moleDone && !st.final && (R >= 8 || G.day >= 110)) {
    st.final = 1; const c = genCase({ type: 'final', org: 'gento', span: 18 });
    Q.push({ t: '幻燈が動く', cls: 'ura', h: '<p>「来たぞ」。司令は一枚の紙を置いた。複数の組織に宛てた、同じ文面の指示書だ。</p><p>「同じ日に、複数の場所で。これまでの全ては、この日のための稽古だった。中枢の人物と主標的を特定し、止めろ。これが最後だ」</p><p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p>' });
  }
}

/* ---------- 時間の進行 ---------- */
function endSlot(label, face) {
  G.today[G.slot] = { l: label, f: face };
  step();
  if (REPORTS.length) { Q.push({ t: '報告', cls: 'ura', h: '<div class="reps">' + REPORTS.map(r => '<div class="rep">' + r + '</div>').join('') + '</div>' }); REPORTS = []; }
  save();
  if (typeof afterAction === 'function') afterAction();
}
function tickAll() { tickTeam(); tickAssets(); tickOffice(); }
function step() {
  tickAll();
  G.slot++;
  if (G.slot > 3) { G.slot = 0; dayStart(); }
  if (checkOver()) return;
  slotStart();
}
function slotStart() {
  if (G.st.sta <= 0) { collapse('sta'); return; }
  if (G.st.str >= 100) { collapse('str'); return; }
  if (G.slot === 2 && G.forceOT) { G.forceOT = false; ch({ ev: 2, sus: -1, str: 6, sta: -10 }); result('残業', '<p>約束どおり、見積を仕上げた。オフィスを出たのは終電の間際だった。</p>'); G.today[2] = { l: '残業', f: 'omote' }; step(); return; }
  if (G.slot === 2 && G.forceParty) { G.forceParty = false; G.co.socialW++; ch({ sus: -5, str: -4, sta: -8, rel: { hayama: 5, miyoshi: 4 } }); result('送別会', '<p>二次会まで付き合った。普通の会社員の、普通の夜だ。</p>'); G.today[2] = { l: '飲み会', f: 'omote' }; step(); return; }
  maybeEvent();
}
function collapse(k) {
  const wk = !isWeekend(G.day);
  for (let s = G.slot; s < 4; s++) G.today[s] = { l: '療養', f: 'rest' };
  G.st.sta = Math.max(G.st.sta, 55); G.st.str = k === 'str' ? 62 : Math.max(0, G.st.str - 10);
  if (wk) ch({ sus: 5, ev: -3 });
  result(k === 'sta' ? '過労で倒れた' : '心が限界を超えた', '<p>' + (k === 'sta' ? '体が動かない。' : '何も考えられない。') + '丸一日を寝て過ごした。その間も、敵は準備を進めている。</p>', 'ng');
  const n = 4 - G.slot; for (let i = 0; i < n; i++) tickAll();
  G.slot = 0; dayStart(); checkOver();
}
function dayStart() {
  G.day++; G.today = [null, null, null, null]; G.leaveToday = false;
  const s = G.st;
  if (!G.fieldToday) s.exp = Math.max(0, s.exp - (G.bp.safe ? 2 : 1)); G.fieldToday = false;
  G.skipToday = false;
  G.team.forEach(m => { if (m.inj > 0) m.inj--; });
  G.assets = G.assets.filter(a => {
    if (a.stage !== 3) return true;
    a.risk = Math.max(0, a.risk - 2);
    if (G.day - a.lastMeet > 10) a.rel -= 6;
    if (a.risk >= 100) { fx({ trust: -3, exp: 4 }); Q.push({ t: '協力者を失った', cls: 'ng', h: '<p>協力者「' + a.code + '」の動きが相手に知られた。連絡は途絶えた。頼りすぎた代償だ。</p>' }); logAdd('協力者「' + a.code + '」を失った。', 'bad'); return false; }
    if (a.rel < 15) { Q.push({ t: '協力者が離れた', cls: 'ng', h: '<p>協力者「' + a.code + '」は、接触に応じなくなった。長く放っておきすぎた。</p>' }); logAdd('協力者「' + a.code + '」が離反。', 'bad'); return false; }
    return true;
  });
  const gap = G.day - G.bp.lastC;
  if (gap === 11) Q.push({ t: '連絡が途絶えている', cls: 'ura', h: '<p>司令との連絡が10日以上空いている。このままでは別班の信頼を失う。</p>' });
  if (gap > 10 && gap % 2 === 1) fx({ trust: -2 });
  if (G.trip && G.day > G.trip.until) { Q.push({ t: '帰国', h: '<p>' + CITIES[G.trip.city] + 'から戻った。机には書類が積まれている。出張報告書を3日以内に出さなければならない。</p>' }); G.trip = null; addTask('tripreport', { dl: G.day + 3 }); }
  G.co.deals = G.co.deals.filter(d => { if (d.dl >= G.day) return true; fx({ ev: -5 }); Q.push({ t: '商談を失った', cls: 'ng', h: '<p>「' + d.n + '」（' + d.cl + '）は期限までにまとまらず、他社に流れた。社内評価 -5</p>' }); logAdd('商談「' + d.n + '」を失注。', 'bad'); return false; });
  officeDay(); opsDay(); deepDay();
  if (dow(G.day) === 0) weekly();
  if (dateOf(G.day).getDate() === 1) monthly();
  activeCases().forEach(c => { if (G.day >= c.dl) attack(c); });
  if (G.day >= G.nextCase) { if (activeCases().length < chMax()) spawnCase(); G.nextCase = G.day + chPace(); }
  storyCheck(); chapterCheck();
}
function weekly() {
  if (!G.co.socialW && !G.trip) { fx({ sus: 4, rel: { miyoshi: -3, hayama: -3, boss: -2 } }); Q.push({ t: '付き合いの悪い人', cls: 'omote', h: '<p>先週は一度も、会議にも飲み会にも顔を出さなかった。「あの人、最近どうしたんだろう」。給湯室でそんな声が聞こえた。社内の疑念が少し上がった。</p>' }); }
  G.co.skipW = 0; G.co.leaveW = 0; G.co.socialW = 0;
  const amb = ambient();
  G.threat = clamp(G.threat + amb, 0, 100); G.co.ev = clamp(G.co.ev - G.cfg.evDecay, 0, 100); G.bp.trust = clamp(G.bp.trust - 1, 0, 100);
  logAdd('週が明けた。敵対組織の活動で国家脅威度が' + amb + '上がった。先週の実績は、もう評価されない（社内評価 -' + G.cfg.evDecay + '）。');
  if (G.co.deals.length < 4) { const d = mkDeal(); G.co.deals.push(d); logAdd('新しい引合い：「' + d.n + '」（' + d.cl + '）', 'omote'); }
  officeWeek(); deepWeek(); scaleWeek();
}
function monthly() {
  const co = G.co; const inv = deepMonth(); const d = clamp(Math.round((co.sales / co.target - 0.8) * 15), -8, 10);
  co.ev = clamp(co.ev + d, 0, 100);
  let h = inv + '<p>先月の成約額　<b>' + co.sales + '</b> 百万円（目標 ' + co.target + ' 百万円）</p><p>評価への反映　' + sgn(d) + '</p>';
  if (co.ev >= 80 && co.rank < CO_RANK.length - 1) { co.rank++; co.ev = 58; co.target = Math.round(co.target * 1.3 / 10) * 10; h += '<p><b>' + CO_RANK[co.rank] + '</b>に昇進した。裁量が広がり、席を外しても怪しまれにくくなる。その分、目標額も上がる。</p>'; logAdd(CO_RANK[co.rank] + 'に昇進。', 'good'); }
  else if (co.ev < 20) { fx({ sus: 8 }); h += '<p>' + nm('{boss}') + '課長に呼ばれた。「このままだと、来期は席がないぞ」。勤務態度そのものが疑われ始めている。</p>'; }
  co.sales = 0; co.leave = Math.min(12, co.leave + 1);
  Q.push({ t: '月次の人事評価', cls: 'omote', h });
}
function checkOver() {
  if (G.over) return true;
  if (G.threat >= 100) G.over = 'threat'; else if (G.st.exp >= 100) G.over = 'exp'; else if (G.st.sus >= 100) G.over = 'sus'; else if (G.co.ev <= 0) G.over = 'fired'; else if (G.bp.trust <= 0) G.over = 'trust';
  if (G.over) { logAdd('終幕。', 'bad'); save(); }
  return !!G.over;
}

function maybeEvent() {
  if (G.day === 0) return;
  let w; if (G.slot >= 2) w = 'night'; else if (isWeekend(G.day)) w = 'off'; else w = (G.leaveToday || G.trip) ? null : 'work';
  if ((!w && !G.trip) || Math.random() > 0.17) return;
  const e = eventPick(w); if (!e) return;
  G.evCd[e.id] = G.day; Q.push({ ev: e.id });
}
function evResolve(id, i) {
  const e = EVENTS.find(x => x.id === id); const o = e.o[i]; let txt, f;
  if (o.ck) { const ok = Math.random() * 100 < selfPct(o.ck[0], o.ck[1], 0); gainXp(o.ck[0], ok ? 1 : 0.5); f = ok ? o.ok : o.ng; txt = ok ? o.to : o.tn; }
  else { f = o.fx; txt = o.tx; }
  ch(f); result('', '<p>' + nm(txt) + '</p>');
  return !!f.useSlot;
}

/* ---------- 班員 ---------- */
function supporters(n) { return G.team.filter(m => !m.task && !m.inj && m.fat < 80).slice(0, n); }
function tickTeam() {
  G.team.forEach(m => {
    if (m.inj > 0) { m.fat = Math.max(0, m.fat - 6); return; }
    const t = m.task;
    if (!t) { m.fat = Math.max(0, m.fat - 6); return; }
    if (t.k === 'rest') { m.fat = Math.max(0, m.fat - 16); if (--t.left <= 0) m.task = null; return; }
    m.fat = Math.min(100, m.fat + (m.bond >= 1 ? 4 : 5));
    if (--t.left > 0) return;
    m.task = null;
    const nm = mdef(m.id).n;
    if (t.k === 'lead') {
      const c = caseById(t.cid); if (!c || c.st !== 'active') return;
      const l = c.leads[t.li]; l.busy = null;
      if (l.done) return;
      const M = METHODS[t.m];
      applyLead(c, l, t.m, rollGrade(leadPct(c, l, t.m, m), M.exp >= 3), t.pk, 'member', m, 0);
    } else if (t.k === 'train') {
      m.sk[t.sk] = Math.min(9, m.sk[t.sk] + 1); REPORTS.push('<b>' + nm + '</b>　訓練を終えた。' + SKN[t.sk] + 'が ' + m.sk[t.sk] + ' になった。');
    } else if (t.k === 'sat') {
      satDone(m, t);
    } else if (t.k === 'ana') {
      const c = caseById(t.cid); if (!c || c.st !== 'active') return;
      const r = analyze(c, m.sk.an);
      REPORTS.push('<b>' + nm + '</b>　「' + c.op + '」の情報 ' + r.n + ' 件を分析した。' + (r.flagged ? '<b>欺瞞の疑いが ' + r.flagged + ' 件</b>見つかった。' : '') + (r.left ? '未分析が ' + r.left + ' 件残っている。' : ''));
    }
  });
}
function tickAssets() {
  G.assets.forEach(a => {
    const t = a.task; if (!t) return; if (--t.left > 0) return; a.task = null;
    const c = caseById(t.cid); if (!c || c.st !== 'active') return;
    const l = c.leads[t.li]; l.busy = null; if (l.done) return;
    applyLead(c, l, 'asset', rollGrade(leadPct(c, l, 'asset', a), false), t.pk, 'asset', a, 0);
  });
}
function assignMember(mid, task) { const m = member(mid); if (!m || m.task || m.inj) return false; m.task = task; return true; }

function injure(m, days) { if (m.task && m.task.k === 'lead') { const c = caseById(m.task.cid); if (c) c.leads[m.task.li].busy = null; } m.task = null; m.inj = days; }

/* ---------- 協力者 ---------- */
function mkCand(tag) {
  const a = { id: ++G.aseq, code: '', job: pick(ASSET_JOBS[tag]), tag, mot: pick(['M', 'M', 'I', 'C', 'E']), as: 0, alt: '', stage: 0, rel: 10, relb: pick(['B', 'B', 'C', 'C', 'D']), risk: 0, lastMeet: G.day, task: null, double: Math.random() < 0.1, odd: false };
  rasInit(a); G.assets.push(a); return a;
}
function recruitBeats(a) {
  return [
    { t: '切り出す場所を選ぶ。相手が落ち着いて話を聞ける場所でなければならない。', o: [
      ['個室のある料理屋で、時間をかけて話す', 'hu', 0, 1, 0, 0, 1, '周囲を気にせず話せる。相手は箸を置き、聞く姿勢になった。', '店員の出入りが多く、話が何度も途切れた。'],
      ['走る車の中で話す', 'cv', 0, 1, -1, 0, 1, '二人きりで、誰にも聞かれない。', '逃げ場のない状況に、相手は身を固くした。'],
      ['人の多い公園を歩きながら話す', 'sv', 0, 1, 0, 0, 0, '歩きながらのほうが、相手は本音を口にしやすい。', '人目が気になり、相手は上の空だった。']] },
    { hide: a.as !== 2, t: '本題に入る。何を理由に、協力を求めるか。' + (a.as === 2 ? '' : '（相手の動機は、まだ見極めきれていない）'), o: ['M', 'I', 'C', 'E'].map(k => {
      const hit = k === a.mot;
      return [MICE_PITCH[k], 'hu', hit ? -2 : 5, hit ? 2 : 0, 0, 0, hit ? 1 : 2, hit ? '相手の表情が変わった。その言葉を待っていたかのようだ。' : '言葉は届いたが、相手の心は動かなかった。', hit ? '言い方が性急すぎた。相手は目を伏せた。' : '相手の心には響かなかった。むしろ、不信の色が浮かんだ。'];
    }) },
    { t: '相手は迷っている。「もし、ばれたら私はどうなるんですか」', o: [
      ['連絡の方法と、いざという時の逃げ道を具体的に示す', 'an', 0, 1, -1, 0, 1, '手順の具体さが、相手を安心させた。', '説明が込み入りすぎ、相手はかえって怖くなったようだ。'],
      ['何があっても守る、と約束する', 'hu', 0, 1, 0, 0, 1, '相手はあなたの目を見て、頷いた。', '「口では何とでも言えますよ」。'],
      ['答えを急がせず、考える時間を与える', 'cv', -1, 1, -1, 0, 0, '翌日、相手のほうから連絡が来た。', '相手は返事を先延ばしにした。']] }
  ];
}

/* ---------- 現場の場面 ---------- */
function startScene(cfg, cb) {
  const D = SC[cfg.type] || {};
  const sup = supporters(cfg.type === 'raid' ? 3 : 2);
  const bonus = gearBonus(cfg.type) + sup.length * 4 + sup.filter(m => m.bond >= 3).length * 2;
  const rounds = cfg.rounds || D.rounds; const ca = cfg.city ? cityAdj(cfg.city) : 0;
  const pool = cfg.noCtx && D.b ? D.b.filter(b => !b.ctx) : D.b;
  S = {
    type: cfg.type, name: cfg.name || D.n, title: cfg.title || '', pv: (cfg.pv || D.pv) + (ca ? '（' + CITIES[cfg.city] + 'は防諜が厳しい。難度 +' + ca + '）' : ''), pl: cfg.pl || D.pl, dl: cfg.dl || D.dl,
    goal: cfg.goal || D.goal, limit: cfg.limit || D.limit, base: cfg.base + ca, bonus, sup: sup.map(m => m.id),
    beats: cfg.beats || pickBeats(D, pool, rounds), r: 0, prog: 0, det: 0, last: null, cb, done: false, grade: 0
  };
  if (cfg.type !== 'interro' && cfg.type !== 'recruit') G.fieldToday = true;
  if (typeof showScene === 'function') showScene();
}
function sceneOptPct(o) { return selfPct(o[1], S.base + o[2], S.bonus); }
function sceneChoose(i) {
  if (!S || S.done) return;
  const o = S.beats[S.r].o[i]; if (!optOk(o)) return; const ok = Math.random() * 100 < sceneOptPct(o);
  S.prog = Math.max(0, S.prog + (ok ? o[3] : o[5])); S.det = Math.max(0, S.det + (ok ? o[4] : o[6]));
  gainXp(o[1], ok ? 1 : 0.5);
  S.last = { ok, txt: ok ? o[7] : o[8], label: o[0] };
  S.r++;
  if (S.det >= S.limit) { S.done = true; S.grade = -1; }
  else if (S.prog >= S.goal) { S.done = true; S.grade = S.det === 0 ? 3 : 2; }
  else if (S.r >= S.beats.length) { S.done = true; S.grade = S.prog >= Math.ceil(S.goal * 0.6) ? 1 : 0; }
  if (typeof showScene === 'function') showScene();
}
function sceneAbort() { if (!S || S.done) return; S.done = true; S.grade = S.prog >= Math.ceil(S.goal * 0.6) ? 1 : 0; S.last = { ok: false, txt: 'ここで切り上げる。深追いは禁物だ。', label: '中止' }; if (typeof showScene === 'function') showScene(); }
function sceneEnd() {
  const cb = S.cb, g = S.grade, det = S.det, type = S.type, sup = S.sup; S = null;
  sup.forEach(id => { const m = member(id); if (m) m.fat = Math.min(100, m.fat + (type === 'raid' ? 20 : 10)); });
  if (typeof hideScene === 'function') hideScene();
  cb(g, det);
}

/* 勤務時間に別の行動をした場合の代償 */
function skipWork() {
  if (!isWorkSlot()) return;
  if (G.trip) { ch({ ev: -1 }); return; }
  ch({ sus: 5, ev: -2 }); G.co.skipW++; G.skipToday = true;
}

/* =========================================================
   プレイヤーの行動
   ========================================================= */

/* ---- 表の顔 ---- */
function tired() { if (G.st.sta < 35) { ch({ sus: 2 }); return '<p>疲れが顔に出ている。会議中に舟を漕いでいるのを、誰かに見られた。</p>'; } return ''; }
function actWork() { const tz = tired(); ch({ ev: 1, sus: -1, str: 3, sta: -7 }); result('通常業務', '<p>' + pick(['見積書を三本仕上げ、メールを四十通さばいた。', '午後いっぱい、契約書の文言を法務と詰めた。', '月次の報告資料をまとめ、課長の決裁を取った。', '取引先からの問い合わせに、一件ずつ答えていった。'].concat(WORK_TXT)) + '</p>' + tz); endSlot('通常業務', 'omote'); }
function actMeeting() { G.co.socialW++; const tz = tired(); ch({ ev: 1, sus: -2, rel: { boss: 5 }, str: 4, sta: -5 }); result('会議と根回し', '<p>課の定例に出て、進捗を報告した。席にいる姿を見せておくことも、仕事のうちだ。</p>' + tz); endSlot('会議', 'omote'); }
function actOvertime() { ch({ ev: 2, sus: -1, str: 6, sta: -10 }); result('残業', '<p>フロアの灯りが半分消えるまで、机に向かった。</p>'); endSlot('残業', 'omote'); }
function actParty() {
  G.co.socialW++;
  const k = pick(['miyoshi', 'hayama', 'zaizen', 'boss', 'narumi', 'sakaki', 'kuga'].concat(G.co.rank >= 3 ? ['shinonome'] : [])); const e = { sus: -5, str: -5, sta: -8, rel: {} }; e.rel[k] = 8; ch(e);
  let h = '<p>' + colN(k) + 'と飲みに出た。' + pick(['仕事の愚痴と、どうでもいい噂話。', '二軒目まで付き合った。', '終電の一本前で切り上げた。']) + '</p>';
  if (Math.random() < 0.35) { G.co.bonus = 1; h += '<p>取引先の内情について、役に立つ話が聞けた。次の商談が進めやすくなる。</p>'; }
  result('同僚と飲む', h); endSlot('飲み会', 'omote');
}
function actLeave() { if (G.co.leave <= 0 || !isWorkSlot()) return; G.co.leave--; G.co.leaveW++; G.leaveToday = true; if (G.co.leaveW > 1) ch({ sus: 3 }); result('有給休暇', '<p>休暇を届け出た。今日の勤務時間は自由に使える。' + (G.co.leaveW > 1 ? '「最近、休みが多いな」と課長がつぶやいた。' : '') + '</p>'); save(); if (typeof afterAction === 'function') afterAction(); }
function actTrip(city) {
  G.trip = { city, until: G.day + 3 };
  for (let s = G.slot; s < 4; s++) G.today[s] = { l: '移動', f: 'omote' };
  ch({ sta: -8 }); result('出張', '<p>' + CITIES[city] + 'へ発った。現地に3日間滞在する。昼は商談、夜は現地でしかできない仕事に使える。</p>');
  logAdd(CITIES[city] + 'へ出張。', 'omote');
  const n = 4 - G.slot; for (let i = 0; i < n; i++) tickAll();
  G.slot = 0; dayStart(); checkOver();
  if (REPORTS.length) { Q.push({ t: '報告', cls: 'ura', h: '<div class="reps">' + REPORTS.map(r => '<div class="rep">' + r + '</div>').join('') + '</div>' }); REPORTS = []; }
  save(); if (typeof afterAction === 'function') afterAction();
}

/* ---- 休息 ---- */
function actSleep() { skipWork(); const night = G.slot === 3; ch({ sta: night ? 38 : 16, str: night ? -8 : -4 }); result(night ? '睡眠' : '仮眠', '<p>' + (night ? '久しぶりに、朝まで眠った。' : '短い眠りでも、頭は少し軽くなった。') + '</p>'); endSlot(night ? '睡眠' : '仮眠', 'rest'); }
function actRest() { skipWork(); ch({ str: -15, sta: 12 }); result('休養', '<p>' + pick(['誰とも話さず、川沿いを歩いた。', '部屋を片づけ、溜まっていた洗濯を済ませた。', '映画を一本観た。筋はほとんど覚えていない。', '行きつけの定食屋で、ゆっくり飯を食った。'].concat(REST_TXT)) + '</p>'); endSlot('休養', 'rest'); }

/* ---- 裏の顔 ---- */
function actSdr() {
  skipWork(); const ok = Math.random() * 100 < selfPct('sv', 4, gearBonus('drop') + (G.rules.plain ? 8 : 0)); gainXp('sv', ok ? 1 : 0.5);
  ch({ exp: ok ? -10 : -3, sta: -8 }); result('点検', '<p>' + (ok ? '乗り換えと遠回りを重ね、後ろに誰もいないことを確かめた。張り付いていた目があったとしても、今は外れている。' : '確かめきれなかった。それでも、動きを抑えた分だけ気配は薄れた。') + '</p>', ok ? 'ok' : '');
  endSlot('点検', 'ura');
}
function actTrain(sk) { skipWork(); ch({ sta: -10, str: 2 }); gainXp(sk, 2.5); result('訓練', '<p>' + SKN[sk] + 'の訓練に時間を使った。' + SKD[sk] + '。</p>'); endSlot('訓練', 'ura'); }
function contactGain(full) {
  G.bp.lastC = G.day; let h = ''; const cap = 1 + G.bp.rank;
  if (G.day - G.bp.lastFund >= 7) { const f = 80 + G.bp.rank * 30 + (full ? 40 : 0); G.bp.lastFund = G.day; ch({ funds: f }); h += '<p>工作資金を受け取った。</p>'; }
  if (G.bp.warrants < cap) { G.bp.warrants = cap; h += '<p>傍受の承認枠が補充された（' + cap + '件）。</p>'; }
  if (full) {
    const ok = activeCases().filter(c => !c.auth && (c.ev >= 5 || (G.bp.trust >= 75 && c.ev >= 3)));
    ok.forEach(c => { c.auth = true; });
    if (ok.length) h += '<p>制圧作戦の承認：' + ok.map(c => '「' + c.op + '」').join('') + '</p>';
    const ng = activeCases().filter(c => !c.auth);
    if (ng.length) h += '<p class="hint">' + ng.map(c => '「' + c.op + '」').join('') + 'は証拠が足りず、制圧の承認は下りなかった（証拠5以上が目安）。</p>';
    ch({ trust: 1 });
  }
  rankCheck();
  return h;
}
function actContact(mode) {
  skipWork();
  if (mode === 'dd') {
    ch({ sta: -5 }); const h = contactGain(false);
    result('デッドドロップ', '<p>決められた場所に報告を残し、置かれていた包みを回収した。司令とは顔を合わせていない。</p>' + h); endSlot('連絡', 'ura'); return;
  }
  startScene({ type: 'drop', base: 2 + Math.floor(G.st.exp / 25), title: '司令との接触' }, (g, det) => {
    ch({ sta: -8 }); gainXp('sv', 1);
    if (g >= 1) { ch({ exp: det * 2 - (g >= 2 ? 4 : 0) }); const h = contactGain(true); result('司令との接触', '<p>喫茶店の奥の席。' + G.ed.shirei + '司令は新聞から目を上げずに言った。「報告を聞こう」</p>' + h, 'ok'); }
    else { ch({ exp: g < 0 ? 10 : 4 + det * 2 }); G.bp.lastC = G.day; result('接触を中止', '<p>' + (g < 0 ? '尾行が付いている。接触地点には近づかず、合図だけを残して離れた。' : '安全を確かめきれなかった。今日の接触は見送る。') + '</p>', 'ng'); }
    endSlot('司令と接触', 'ura');
  });
}
function actBuy(id) { const g = GEAR.find(x => x.id === id); if (!g || G.gear[id] || G.bp.funds < g.cost) return; G.bp.funds -= g.cost; G.gear[id] = 1; logAdd('装備を調達：' + g.n, 'ura'); save(); if (typeof afterAction === 'function') afterAction(); }

function actAnalyze(cid) {
  const c = caseById(cid); if (!c) return; skipWork();
  const r = analyze(c, G.sk.an); ch({ sta: -6, str: 2 }); gainXp('an', 2);
  result('分析', '<p>情報 ' + r.n + ' 件を突き合わせ、内容と信頼性を評価した。</p>' + (r.flagged ? '<p><b>' + r.flagged + ' 件に欺瞞の疑いがある。</b>集計から外した。</p>' : '') + (r.left ? '<p>未分析が ' + r.left + ' 件残っている。</p>' : ''));
  endSlot('分析', 'ura');
}
function actLeadSelf(cid, li, method, pk) {
  const c = caseById(cid), l = c.leads[li], M = METHODS[method];
  if (M.warrant) { if (G.bp.warrants <= 0) return; G.bp.warrants--; }
  if (M.cost) { if (G.bp.funds < M.cost) return; G.bp.funds -= M.cost; }
  skipWork();
  if (M.scene) {
    startScene({ type: M.scene, city: l.abroad, base: l.m[method] + l.alert + expPen() - 1 - (accOk(l.tag) ? 1 : 0), title: '「' + c.op + '」' + l.n + (pk != null ? '：' + (l.pick === 'sus' ? c.sus : c.tg)[pk].n : '') }, (g, det) => {
      ch({ sta: -18, str: g > 0 ? 3 : 5 }); applyLead(c, l, method, g, pk, 'self', null, det); endSlot(M.n, 'ura');
    });
  } else {
    ch({ sta: -9, str: 2 }); applyLead(c, l, method, rollGrade(leadPct(c, l, method, 'self'), M.exp >= 3), pk, 'self', null, 0); endSlot(M.n, 'ura');
  }
}
function actLeadMember(cid, li, method, mid, pk) {
  const c = caseById(cid), l = c.leads[li], M = METHODS[method], m = member(mid);
  if (!m || m.task || m.inj) return;
  if ((M.cost || 0) + (l.abroad ? 30 : 0) > G.bp.funds) return;
  if (M.warrant) { if (G.bp.warrants <= 0) return; G.bp.warrants--; }
  if (M.cost) G.bp.funds -= M.cost;
  let left = M.time; if (l.abroad) { G.bp.funds -= 30; left += 3; }
  m.task = { k: 'lead', cid: c.id, li, m: method, pk: pk == null ? null : pk, left }; l.busy = mdef(mid).n;
  logAdd(mdef(mid).n + 'に「' + c.op + '」' + l.n + '（' + M.n + '）を任せた。', 'ura'); save(); if (typeof afterAction === 'function') afterAction();
}
function actLeadAsset(cid, li, aid) {
  const c = caseById(cid), l = c.leads[li], a = assetById(aid); if (!a || a.task || a.stage !== 3) return;
  a.task = { cid: c.id, li, pk: null, left: METHODS.asset.time }; l.busy = '協力者「' + a.code + '」';
  logAdd('協力者「' + a.code + '」に「' + c.op + '」' + l.n + 'を探らせた。', 'ura'); save(); if (typeof afterAction === 'function') afterAction();
}
function actMemberTask(mid, k, arg) {
  const m = member(mid); if (!m || m.task || m.inj) return;
  if (k === 'rest') m.task = { k: 'rest', left: 4 };
  else if (k === 'train') m.task = { k: 'train', sk: arg, left: 6 };
  else if (k === 'ana') m.task = { k: 'ana', cid: +arg, left: 2 };
  save(); if (typeof afterAction === 'function') afterAction();
}
function actMemberCancel(mid) { const m = member(mid); if (!m || !m.task) return; const t = m.task; if (t.k === 'lead') { const c = caseById(t.cid); if (c) c.leads[t.li].busy = null; } m.task = null; save(); if (typeof afterAction === 'function') afterAction(); }

/* ---- 阻止 ---- */
function alertAll(c) { c.leads.forEach(l => { if (!l.done) l.alert = Math.min(3, l.alert + 1); }); }
function actPolice(cid, w, t) {
  const c = caseById(cid); skipWork(); const okW = w === c.who, okT = t === c.where; const p = okW && okT ? 92 : (okW || okT) ? 55 : 8;
  ch({ sta: -6 });
  if (Math.random() * 100 < p) closeCase(c, 'police');
  else { ch({ trust: -3 }); alertAll(c); c.ev = Math.max(0, c.ev - 2); result('空振り', '<p>公安は動いたが、何も出なかった。' + (okW || okT ? '読みの半分は当たっていたはずだが、決め手を欠いた。' : '読みが根本から違っていたのかもしれない。') + '相手は警戒を強めた。</p>', 'ng'); }
  endSlot('公安へ通報', 'ura');
}
function actGuard(cid, t) { const c = caseById(cid); skipWork(); c.guard = +t; ch({ sta: -4 }); result('警備強化を要請', '<p>司令を通じ、' + c.tg[t].n + 'の警備を強めるよう非公式に働きかけた。読みが正しければ、決行されても被害は抑えられる。</p>'); endSlot('警備強化の要請', 'ura'); }
function actDisrupt(cid) {
  const c = caseById(cid); skipWork(); const sk = G.sk.an >= G.sk.te ? 'an' : 'te';
  const ok = Math.random() * 100 < selfPct(sk, 3 + c.sev - 2 + c.delayed * 2, G.gear.ws ? 8 : 0); ch({ sta: -8, str: 3 }); gainXp(sk, 1);
  if (ok) { const d = rnd(3, 5); c.dl += d; c.eLo += d; c.eHi += d; c.delayed++; result('攪乱工作', '<p>資金と物資の流れに細工をした。送金は止まり、荷は別の港へ回された。相手の準備は <b>' + d + '日</b> 遅れる。</p>', 'ok'); }
  else { alertAll(c); ch({ exp: 3 }); result('攪乱工作', '<p>細工は見破られた。相手は経路を切り替え、警戒を強めた。</p>', 'ng'); }
  endSlot('攪乱工作', 'ura');
}
function actRaid(cid, w, t) {
  const c = caseById(cid); skipWork(); const okW = w === c.who, okT = t === c.where;
  if (!c.auth) ch({ trust: -6 });
  G.fieldToday = true;
  if (!okW && !okT) {
    ch({ exp: 8, trust: -4, sta: -14, str: 8 }); alertAll(c); c.dl = Math.max(G.day + 1, c.dl - 1); if (c.eLo > c.dl) c.eLo = c.dl;
    result('空振り', '<p>踏み込んだ先に、実行役はいなかった。標的の周辺にも動きはない。読みが、人も場所も外れていた。</p><p>相手はこちらの動きを察し、決行を早めるだろう。</p>', 'ng'); endSlot('制圧作戦', 'ura'); return;
  }
  startScene({ type: 'raid', city: TYPES[c.type].abroad ? c.city : null, base: c.sev + 1 + (okW && okT ? 0 : 2) + G.cfg.diffAdj, title: '作戦「' + c.op + '」', pv: okW && okT ? SC.raid.pv : '読みの半分は外れていた。準備の足りないまま踏み込むことになる。' }, (g, det) => {
    ch({ sta: -18, str: 6 }); gainXp('cb', 2);
    const hurt = () => { if (G.gear.vest) return; const m = pick(G.team.filter(x => !x.inj) .concat([null])); if (m) { injure(m, 5); RB.push(mdef(m.id).n + 'が負傷（5日間動けない）'); } };
    if (g >= 2) { ch({ exp: g === 3 ? 4 : 6 + det }); closeCase(c, 'won'); }
    else if (g === 1) { ch({ exp: 10 }); hurt(); closeCase(c, 'won', { nocapt: true }); }
    else {
      ch({ exp: g < 0 ? 16 : 10, trust: -3 }); hurt();
      if (Math.random() < 0.5) closeCase(c, 'mitig');
      else { c.dl = Math.min(c.dl, G.day + 2); if (c.eLo > c.dl) c.eLo = c.dl; c.eHi = Math.min(c.eHi, c.dl + 1); alertAll(c); result('制圧失敗', '<p>相手は拠点を捨てて逃げた。計画は生きている。決行は早まるだろう。</p>', 'ng'); }
    }
    endSlot('制圧作戦', 'ura');
  });
}
function actInterro(cid) {
  const c = caseById(cid); if (!c || !c.capt || c.capt < G.day) return; skipWork();
  startScene({ type: 'interro', base: 3 + Math.max(0, c.sev - 3), title: '「' + c.op + '」実行役の聴取' }, (g) => {
    ch({ sta: -8, str: 4 }); gainXp('hu', 2); c.capt = 0; const org = G.orgs[c.org];
    if (g >= 1) {
      const k = g === 3 ? 22 : g === 2 ? 15 : 7; org.know = clamp(org.know + k, 0, 100); ch({ trust: 2 });
      let h = '<p>実行役は、上の者の名と、資金の受け取り方を語った。' + orgN(c.org) + 'の解明度が <b>' + k + '</b> 上がった。</p>';
      const other = activeCases().find(x => x.org === c.org && x.leads[0].done);
      if (other) { addIntel(other, 'who', 'B', { definite: other.who, raw: '供述', text: '確保した実行役の供述：「' + other.op + '」を任されているのは' + other.sus[other.who].n + 'だ' }); h += '<p>さらに、進行中の「' + other.op + '」の実行役についても口を割った。</p>'; }
      if (g >= 2) h += netIdentify(c.org);
      if (org.know >= 100 && !org.dead && !ORGS[c.org].hidden) { org.str = 0; org.dead = 1; ch({ threat: -8, trust: 5 }); h += '<p><b>組織の全容が明らかになった。</b>公安と入管が一斉に動き、' + orgN(c.org) + 'は国内の拠点を全て失った。</p>'; }
      result('聴取', h, 'ok');
    } else result('聴取', '<p>実行役は最後まで口を開かなかった。' + (g < 0 ? '怒らせたことで、今後も協力は望めない。' : '') + '身柄は公安に引き渡した。</p>', 'ng');
    rankCheck(); endSlot('聴取', 'ura');
  });
}

/* ---- 協力者 ---- */
function actSpot(tag) {
  skipWork(); const ok = Math.random() * 100 < selfPct('hu', 4, 0); ch({ sta: -7, exp: 1 }); gainXp('hu', ok ? 1 : 0.5);
  if (ok) { const a = mkCand(tag); result('協力者候補の発掘', '<p>' + TAGS[tag] + 'の分野で、近づけそうな人物を見つけた：<b>' + a.job + '</b>。まず動機と信頼性を見極める必要がある。</p>', 'ok'); }
  else result('協力者候補の発掘', '<p>何人かに当たりをつけたが、近づけそうな相手はいなかった。</p>', 'ng');
  endSlot('候補の発掘', 'ura');
}
function actAssess(id) {
  const a = assetById(id); if (!a) return; skipWork(); const sk = G.sk.an >= G.sk.hu ? 'an' : 'hu'; const g = rollGrade(selfPct(sk, 4, 0), false);
  ch({ sta: -6 }); gainXp(sk, g >= 2 ? 1 : 0.5); let h;
  if (g >= 2) {
    a.as = 2; h = '<p>動機が見えた：<b>' + MICE[a.mot] + '</b>。' + MICE_HINT[a.mot] + '</p><p>情報源としての信頼性は「' + a.relb + '（' + SRC_NAME[a.relb] + '）」と見積もった。</p><p>人柄：' + RAS[a.resp].t + '</p>';
    if (a.double && Math.random() * 100 < 40 + G.sk.an * 6) { a.odd = true; h += '<p><b>不審な点がある。</b>経歴の一部に、作られた形跡がある。こちらに近づくために用意された人物（ダングル）かもしれない。</p>'; }
  } else if (g === 1) { a.as = Math.max(a.as, 1); if (!a.alt) a.alt = pick(['M', 'I', 'C', 'E'].filter(k => k !== a.mot)); h = '<p>動機は <b>' + [a.mot, a.alt].sort().map(k => MICE[k]).join('</b> か <b>') + '</b> のどちらかだろう。まだ絞りきれない。</p><p>人柄：' + RAS[a.resp].t + '</p>'; }
  else h = '<p>相手の本心は読めなかった。</p>';
  result('候補の評価：' + a.job, h, g >= 1 ? 'ok' : 'ng'); endSlot('候補の評価', 'ura');
}
function actDevelop(id, ap) {
  const a = assetById(id); if (!a) return; skipWork(); const g = rollGrade(selfPct('hu', 3, 0), false);
  const R = ap ? RAS[ap] : null; const cost = Math.min((R && R.cost) || 5, G.bp.funds); G.bp.funds -= cost; ch({ sta: -6 }); gainXp('hu', 1);
  let d = g >= 2 ? rnd(22, 30) : g === 1 ? 12 : 4, ex = '';
  if (R) {
    if (!a.tried.includes(ap)) a.tried.push(ap);
    if (ap === a.resp) { d = Math.round(d * 1.5) + 6; a.respK = 1; ex = '<p><b>手応えがあった。</b>この相手には「' + R.p + '」が効く。</p>'; }
    else if (ap === a.avoid) { d = -8; ex = '<p><b>逆効果だった。</b>この相手に「' + R.p + '」は通じない。</p>'; }
    else d = Math.round(d * 0.7);
  }
  a.rel = clamp(a.rel + d, 0, 100);
  result('関係の醸成：' + a.job, '<p>' + (R ? R.n + '。' : '') + (d < 0 ? '相手は、身を引いた。' : g >= 2 ? '相手の話を最後まで聞いた。次に会う約束は、相手のほうから口にした。' : g === 1 ? '悪くない時間だったが、まだ壁がある。' : '話は弾まなかった。') + '関係 ' + sgn(d) + '（現在 ' + a.rel + '）</p>' + ex, d < 0 ? 'ng' : g >= 1 ? 'ok' : ''); endSlot('関係の醸成', 'ura');
}
function actRecruit(id) {
  const a = assetById(id); if (!a) return; skipWork();
  const base = 3 + (a.rel >= 70 ? -1 : a.rel >= 50 ? 0 : a.rel >= 30 ? 2 : 4) - (a.respK ? 1 : 0);
  startScene({ type: 'recruit', name: '協力者の獲得', title: a.job, pv: '相手の動機に合った理由で、協力を求める。関係が浅いうちに切り出せば、断られるだけでは済まない。', pl: '同意', dl: '不信', goal: 3, limit: 3, base, beats: recruitBeats(a) }, (g) => {
    ch({ sta: -8, str: 3 }); gainXp('hu', 2);
    if (g >= 2) { a.stage = 3; a.code = pick(ASSET_CODES.filter(n => !G.assets.some(x => x.code === n)).concat(['無名'])); a.lastMeet = G.day; a.rel = Math.max(a.rel, 60); result('協力者を獲得', '<p>相手は協力に同意した。今後は<b>「' + a.code + '」</b>の名で呼ぶ。' + TAGS[a.tag] + '分野の手がかりを探らせることができる。</p><p class="hint">10日以上接触しないと関係が冷える。使いすぎると相手に気づかれる。</p>', 'ok'); logAdd('協力者「' + a.code + '」を獲得。', 'good'); }
    else if (g === 1) { a.rel = clamp(a.rel + 5, 0, 100); result('返事は保留', '<p>相手は断りはしなかったが、頷きもしなかった。もう少し関係を深めてから、改めて切り出すことになる。</p>'); }
    else if (g === 0) { a.rel = clamp(a.rel - 25, 0, 100); ch({ exp: 5 }); result('断られた', '<p>相手は首を横に振った。関係は大きく後退した。</p>', 'ng'); }
    else { G.assets = G.assets.filter(x => x !== a); ch({ exp: 10, trust: -2 }); result('拒絶', '<p>相手は席を立ち、二度と連絡に応じなかった。こちらの素性を誰かに話す恐れがある。</p>', 'ng'); }
    endSlot('協力者の獲得', 'ura');
  });
}
function actMeet(id) {
  const a = assetById(id); if (!a) return; skipWork(); ch({ sta: -6 }); a.lastMeet = G.day; a.risk = Math.max(0, a.risk - 10); let h = '<p>協力者「' + a.code + '」と会い、近況を聞いた。</p>';
  if (a.mot === 'M') { if (G.bp.funds >= 15) { G.bp.funds -= 15; a.rel = clamp(a.rel + 10, 0, 100); h += '<p>約束の報酬（15万円）を渡した。</p>'; } else { a.rel = clamp(a.rel - 5, 0, 100); h += '<p>渡せる金がなかった。相手は不満を隠さなかった。</p>'; } }
  else a.rel = clamp(a.rel + 8, 0, 100);
  result('協力者との接触', h); endSlot('協力者と接触', 'ura');
}
function actDismiss(id) { const a = assetById(id); if (!a) return; if (a.task) { const c = caseById(a.task.cid); if (c) c.leads[a.task.li].busy = null; } G.assets = G.assets.filter(x => x !== a); save(); if (typeof afterAction === 'function') afterAction(); }

/* ---- 終幕の評価 ---- */
function scoreOf() {
  const b = G.bp; return b.won * 12 + b.police * 9 + b.mitig * 2 - b.lost * 10 + (100 - G.threat) + G.co.rank * 15 + Math.round(G.co.ev / 5) + Math.round(b.trust / 4) - Math.round(G.st.exp / 4) + Object.keys(G.orgs).filter(k => G.orgs[k].dead).length * 5;
}
