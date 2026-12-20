'use strict';
/* 別班 ― 表と裏  規模の拡張（章、地域、組織の入れ替わり、分野別の脅威、生成した場面と出来事）
   この作品はフィクションです。登場する人物・団体・国名・事件はすべて架空です。 */

/* 最初から行ける都市（以前の版と同じ顔ぶれ） */
const CITY0 = ['sg', 'dxb', 'ist', 'ulb', 'lon', 'jkt', 'nbo', 'ala', 'waw', 'han'];
const COL_REL0 = { narumi: 45, sakaki: 45, kuga: 45, shinonome: 40 };
const KAN = ['', '一', '二', '三', '四', '五', '六'];
const CH_MAX = 6;

function chNow() { return G.ch || 1; }
/* 章が進むほど、手がかりは難しく、案件は多く、間隔は短くなる */
function chAdj() { return Math.min(3, Math.floor(chNow() / 2)); }
function chMax() { return G.cfg.maxActive + Math.floor((chNow() - 1) / 2); }
function chCand() { return Math.min(5, G.cfg.nCand + (chNow() >= 4 ? 1 : 0)); }
function chSpan() { return -Math.floor((chNow() - 1) / 2); }
function chPace() { return Math.max(2, rnd(G.cfg.paceLo, G.cfg.paceHi) - Math.floor((chNow() - 1) / 2)); }
/* 系統（爆破、サイバー攻撃…）と、その分野別の種類 */
function famOf(t) { const T = TYPES[t]; return (T && T.fam) || t; }
function varPick(f) { const v = TYPE_VARS[f]; return v && v.length && Math.random() < 0.85 ? pick(v) : f; }
function wpick(a, wf) { let t = 0; const w = a.map(x => { const v = wf(x); t += v; return v; }); let r = Math.random() * t; for (let i = 0; i < a.length; i++) { r -= w[i]; if (r < 0) return a[i]; } return a[a.length - 1]; }

/* ---------- 都市と地域 ---------- */
function openCities() { const r = G.reg || {}; return Object.keys(CITIES).filter(k => CITY0.includes(k) || r[CITY_REG[k]]); }
function regCities(r) { return openCities().filter(k => CITY_REG[k] === r); }
function openRegs() { return Object.keys(REGIONS).filter(r => regCities(r).length); }
function cityNote(k) { const I = CITY_INFO[k]; return '防諜は' + ['', '緩い', '厳しい', '非常に厳しい'][I.ci] + '。' + I.n; }

/* ---------- 組織 ---------- */
function orgOn(k) { const o = G.orgs[k]; return !!o && !o.off; }
function orgShown(k) { if (!orgOn(k)) return false; if (!ORGS[k].hidden) return true; const n = ORGS[k].ch || 1; return n === 1 ? !!G.story.a : !!(G.chs[n] && G.chs[n].rev); }
function liveOrgs() { return Object.keys(ORGS).filter(k => !ORGS[k].hidden && orgOn(k) && G.orgs[k].str > 0); }
/* 新しい案件を起こす組織。いまの章の相手が出やすい */
function spawnOrg() { const ks = liveOrgs(); if (!ks.length) return null; const n = chNow(); return wpick(ks, k => ((ORGS[k].ch || 1) === n ? 5 : 1)); }
/* 週ごとの脅威の上がり方。相手が増えても、平均で数える */
function ambient() {
  const ks = Object.keys(ORGS).filter(k => !ORGS[k].hidden && orgOn(k));
  const sum = ks.reduce((a, k) => a + Math.max(0, G.orgs[k].str - (netOut(k, 'fin') ? 1 : 0)), 0);
  return Math.round(sum / Math.max(6, ks.filter(k => G.orgs[k].str > 0).length)) + 1 + G.cfg.ambAdj + Math.floor((chNow() - 1) / 3);
}
function frontOrgs() { return liveOrgs().filter(k => ORGS[k].front); }

/* ---------- 始めるとき、以前の記録を読むとき ---------- */
function init4() {
  G.ch = 1; G.chs = {}; G.reg = { asia: 1 };
  for (const k in ORGS) if (!G.orgs[k]) G.orgs[k] = (ORGS[k].ch || 1) > 1 ? { str: 0, know: 0, off: 1 } : { str: ORGS[k].hidden ? 1 : 3, know: 0 };
  for (const k in COL_REL0) if (G.co.rel[k] == null) G.co.rel[k] = COL_REL0[k];
}
function migrate4(g) {
  if (!g.ch) g.ch = 1; if (!g.chs) g.chs = {}; if (!g.reg) g.reg = { asia: 1 };
  for (const k in COL_REL0) if (g.co.rel[k] == null) g.co.rel[k] = COL_REL0[k];
  if (g.story && g.story.endShown && g.story.endDay == null) g.story.endDay = g.day;
  return g;
}

/* ---------- 章 ---------- */
function chapterOrgs(n) { return Object.keys(ORGS).filter(k => (ORGS[k].ch || 1) === n && !ORGS[k].hidden); }
function openChapter(n, quiet) {
  const C = CHAPTERS[n]; if (!C) return false;
  G.ch = n; G.chs[n] = { start: G.day, base: G.bp.won + G.bp.police, rev: 0, fin: 0, done: 0 };
  for (const k in ORGS) if ((ORGS[k].ch || 1) === n) G.orgs[k] = { str: ORGS[k].hidden ? 1 : (G.hard ? 4 : rnd(3, 4)), know: 0 };
  if (C.reg) G.reg[C.reg] = 1;
  const mem = TEAM_DEF.filter(t => t.ch === n && !member(t.id)); mem.forEach(addMember);
  G.nextCase = Math.min(G.nextCase, G.day + 2);
  logAdd('第' + KAN[n] + '章「' + C.n + '」が始まった。', 'ura');
  if (!quiet) {
    const li = ['新しい相手：' + chapterOrgs(n).map(orgN).join('、')];
    if (mem.length) li.push('新しい班員：' + mem.map(t => mdef(t.id).n + '（' + t.role + '）').join('、'));
    if (C.reg) li.push('新しい地域：' + REGIONS[C.reg][0] + '（' + regCities(C.reg).length + '都市）');
    Q.push({ t: '第' + KAN[n] + '章　' + C.n, cls: 'ura', h: C.intro.map(x => '<p>' + x + '</p>').join('') + '<ul class="got">' + li.map(x => '<li>' + x + '</li>').join('') + '</ul>' });
  }
  return true;
}
/* 章の進み具合を見る。日が変わるたびに呼ばれる */
function chapterCheck() {
  if (!G.cfg.story) return;
  const n = chNow();
  if (n < CH_MAX) {
    const done = n === 1 ? G.story.endShown : (G.chs[n] && G.chs[n].done);
    const end = n === 1 ? (G.story.endDay || 0) : (G.chs[n] ? G.chs[n].endDay : 0);
    if (done && G.day >= end + 10) { openChapter(n + 1); return; }
  }
  const S2 = G.chs[n], C = CHAPTERS[n]; if (!S2 || !C || S2.done) return;
  const R = G.bp.won + G.bp.police - S2.base;
  if (!S2.rev && R >= 4) {
    S2.rev = 1; Q.push({ t: '司令からの伝言', cls: 'ura', h: C.rev.map(x => '<p>' + x + '</p>').join('') });
    logAdd(orgN(C.org) + 'の存在が浮かび上がった。', 'ura');
  }
  if (!S2.fin && (R >= 7 || G.day >= S2.start + 60)) {
    S2.fin = 1; S2.rev = 1; const c = genCase({ type: C.type, org: C.org, span: 18 });
    Q.push({ t: orgN(C.org) + 'が動く', cls: 'ura', h: C.fin.map(x => '<p>' + x + '</p>').join('') + '<p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p>' });
  }
}
/* 章の最後の案件が終わったとき */
function chapterClose(c, st) {
  const n = TYPES[c.type].fin, S2 = G.chs[n]; if (!S2) return;
  S2.done = 1; S2.endDay = G.day; S2.end = (st === 'won' || st === 'police') ? 'win' : st === 'mitig' ? 'part' : 'lose';
  if (st === 'failed') ch({ threat: 12 });
  if (S2.end === 'win') {
    ch({ threat: -8, trust: 4 });
    const wins = Object.keys(G.chs).filter(k => G.chs[k].end === 'win').length; const to = Math.min(BP_RANK.length - 1, wins >= 3 ? 5 : 4);
    if (G.bp.rank >= 3 && G.bp.rank < to) { G.bp.rank++; G.bp.warrants++; S2.promo = 1; logAdd('別班で' + BP_RANK[G.bp.rank] + 'に昇任。', 'good'); }
  }
}

/* ---------- 現場の場面 ---------- */
/* 手書きの場面か、ひとつの場所で続く生成した場面かを選ぶ */
function pickBeats(D, pool, n) {
  const g = D.g; if (!g || !g.length || Math.random() < 0.35) return sample(pool, n);
  if (!D.gs) { D.gs = {}; g.forEach(b => { (D.gs[b.s] = D.gs[b.s] || []).push(b); }); }
  const ks = Object.keys(D.gs).filter(k => D.gs[k].length >= n); if (!ks.length) return sample(pool, n);
  return sample(D.gs[pick(ks)], n);
}

/* ---------- 出来事 ---------- */
/* 生成した出来事が起きる条件 */
function evQ(e) {
  const q = e.q || {};
  if (G.trip ? e.w !== 'trip' : e.w === 'trip') return false;
  if (q.city && !(G.trip && G.trip.city === q.city)) return false;
  if (q.sl && ((q.sl === 'night') !== (G.slot >= 2))) return false;
  if (q.deal && !G.co.deals.some(d => d.tag === q.deal)) return false;
  if (q.m) { const m = member(q.m); if (!m || m.inj || (q.fatMin && m.fat < q.fatMin) || (q.fatMax && m.fat >= q.fatMax)) return false; }
  if (q.cases && !activeCases().length) return false;
  if (q.con && !G.bp.contacts[q.con]) return false;
  if (q.exp && G.st.exp < q.exp) return false;
  if (q.cal != null && !calIn(G.day + 1, G.day + 7).some(x => x.i === q.cal)) return false;
  if (q.asset && !G.assets.some(a => a.stage === 3 && a.tag === q.asset)) return false;
  if (q.org) { const o = G.orgs[q.org]; if (!o || o.off || o.dead || o.str <= 0) return false; }
  return true;
}
/* いまの時間帯に起きうる出来事を一つ選ぶ。手書きのものと、生成したものが、ほぼ半々で出る */
function eventPick(w) {
  const ok = e => (G.evCd[e.id] == null || G.evCd[e.id] < G.day - 9) && (e.gen ? evQ(e) : (!e.c || e.c()));
  const pool = EVENTS.filter(e => (e.w === w || (G.trip && e.w === 'trip')) && ok(e));
  if (!pool.length) return null;
  const hand = pool.filter(e => !e.gen), gen = pool.filter(e => e.gen);
  return pick(hand.length && (!gen.length || Math.random() < 0.55) ? hand : gen);
}
/* 文中の {o_組織} {p_伝手} {a_機関} を、いまの名前に差し替える */
function nmX(m, k) {
  const p = k.slice(0, 2), r = k.slice(2);
  if (p === 'o_' && G.ed.orgs[r]) return orgN(r);
  if (p === 'p_' && CONTACTS[r]) return conName(r);
  if (p === 'a_' && CONTACTS[r]) return CONTACTS[r].org;
  return m;
}
/* 出来事の効果のうち、あとから加えたもの */
function fxScale(e, out) {
  if (e.fav) for (const k in e.fav) favGain(k, e.fav[k]);
  if (e.conRel) for (const k in e.conRel) { const c = G.bp.contacts[k]; if (c) { c.rel = clamp(c.rel + e.conRel[k], 0, 100); out.push(CONTACTS[k].org + 'との関係 ' + sgn(e.conRel[k])); } }
  if (e.xp) for (const k in e.xp) { gainXp(k, e.xp[k]); out.push(SKN[k] + 'の経験'); }
}

/* ---------- 週ごとの片づけ ---------- */
function scaleWeek() {
  for (const k in G.evCd) if (G.evCd[k] < G.day - 20) delete G.evCd[k];
  const cl = G.cases.filter(c => c.st !== 'active');
  cl.slice(0, Math.max(0, cl.length - 40)).forEach(c => { if (c.endDay < G.day - 14 && c.intel.length) c.intel = []; });
}

/* ---------- 章を飛ばす（カスタムスタートと編集から）。それまでの章は、終わったものとして扱う ---------- */
function jumpChapter(to) {
  to = Math.min(CH_MAX, to); const from = chNow(); if (to <= from) return false;
  const st = G.story; st.a = 1; st.mole = 1; st.moleDone = 1; st.final = 1;
  if (!st.endShown) { st.endShown = 1; st.end = st.end || 'win'; }
  if (st.endDay == null) st.endDay = G.day;
  for (let n = from; n <= to; n++) {
    if (n > from) openChapter(n, true);
    if (n >= 2 && n < to) { const S2 = G.chs[n]; S2.rev = 1; S2.fin = 1; S2.done = 1; S2.end = S2.end || 'win'; S2.endDay = G.day; }
  }
  return true;
}
