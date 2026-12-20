'use strict';
/* 別班 ― 表と裏  作り込み：分析、兆候、相関図、伝手、協力者、掟、出資 */

/* ---------- 記録の形を合わせる ---------- */
function rasInit(a) { const ks = Object.keys(RAS); a.resp = pick(ks); a.avoid = pick(ks.filter(k => k !== a.resp)); a.tried = []; a.vet = 0; a.respK = 0; }
function syncContacts(g) { const nw = []; for (const k in CONTACTS) if (CONTACTS[k].rank <= g.bp.rank && !g.bp.contacts[k]) { g.bp.contacts[k] = { rel: k === 'police' ? 45 : 30, fav: 0, cd: 0, met: g.day }; nw.push(k); } return nw; }
function migrate3(g) {
  if (!g.flags) g.flags = {};
  if (!g.rules) g.rules = { route: false, ties: false, plain: false };
  const bp = g.bp, co = g.co;
  if (!bp.contacts) bp.contacts = {};
  syncContacts(g);
  if (bp.nextAsk == null) bp.nextAsk = g.day + rnd(7, 11);
  if (!co.invs) { co.invs = []; co.iseq = 0; co.nextInv = g.day; }
  g.cases.forEach(c => { if (!c.sat) c.sat = {}; if (!c.seen) c.seen = {}; if (!c.ind) c.ind = IND.map(() => rnd(0, 2)); if (!c.decoy) c.decoy = { who: -1, where: -1 }; });
  g.assets.forEach(a => { if (!a.resp) rasInit(a); });
  g.team.forEach(m => { if (m.bond == null) { m.bond = 0; m.bx = 0; m.burn = 0; m.talkW = 0; } });
  co.deals.forEach(d => { if (d.inco == null) d.inco = 1; });
  return g;
}
function init3() {
  G.flags = {}; G.rules = { route: true, ties: true, plain: true };
  G.bp.contacts = {}; syncContacts(G); G.bp.nextAsk = rnd(8, 12);
  G.co.invs = []; G.co.iseq = 0; G.co.nextInv = 0;
}

/* ---------- 暦 ---------- */
let CALD = null;
function calList() {
  if (CALD) return CALD; CALD = [];
  for (let y = 2027; y <= 2032; y++) CAL.forEach((e, i) => { const d = Math.round((new Date(y, e.m - 1, e.d) - START) / 86400000); if (d >= 0) CALD.push({ i, day: d, n: e.n }); });
  CALD.sort((a, b) => a.day - b.day); return CALD;
}
function calIn(lo, hi) { return calList().filter(e => e.day >= lo && e.day <= hi); }

/* ---------- 都市と現場 ---------- */
function cityAdj(city) { const I = CITY_INFO[city]; if (!I) return 0; return Math.max(0, [0, 0, 1, 2][I.ci] - (G.gear.legend ? 1 : 0)); }
function optOk(o) { const n = o[9]; if (!n) return true; if (n === 'sup') return !!S && S.sup.length >= 1; if (n.indexOf('gear:') === 0) return !!G.gear[n.slice(5)]; return true; }
function optNeed(o) { const n = o[9]; if (!n) return ''; if (n === 'sup') return '支援の班員が要る'; const g = GEAR.find(x => x.id === n.slice(5)); return (g ? g.n : '装備') + 'が要る'; }
function polNeed(c) { return c.polEase ? 5 : 7; }

/* ---------- 案件の仕込み：陽動、兆候、暦、相関図の影響 ---------- */
function caseInit3(c) {
  const T = TYPES[c.type]; c.sat = {}; c.seen = {}; c.ind = IND.map(() => rnd(0, 2)); c.decoy = { who: -1, where: -1 };
  if (T.special) return;
  const not = (arr, k) => arr.map((_, i) => i).filter(i => i !== k);
  if (Math.random() < (c.sev >= 3 ? 0.4 : 0.25)) c.decoy.where = pick(not(c.tg, c.where));
  if (Math.random() < 0.2) c.decoy.who = pick(not(c.sus, c.who));
  let shift = 0;
  if (netOut(c.org, 'fin')) shift += 3;
  if (netOut(c.org, 'log') && c.sev > 1) c.sev--;
  if (netOut(c.org, 'com') && !c.leads[0].done) { c.leads[0].done = true; c.ev += 2; }
  /* 行事の日に合わせて決行されることがある */
  const ev = calIn(c.dl + shift - 3, c.dl + shift + 3).filter(e => e.day > G.day + 8);
  if (ev.length && Math.random() < 0.6) { const e = pick(ev); shift += e.day - (c.dl + shift); c.cal = e.i; }
  if (shift) { c.dl += shift; c.eLo += shift; c.eHi += shift; }
}
/* 偽情報が指す先。陽動があれば、そこへ集まる */
function fakeTarget(c, cat, others) { const d = c.decoy ? c.decoy[cat] : -1; return d >= 0 && Math.random() < 0.8 ? d : pick(others); }

/* ---------- 見込みと確度 ---------- */
function probOf(c, cat) { const s = tally(c, cat); const e = s.map(v => Math.exp(v / 2.5)); const t = e.reduce((a, b) => a + b, 0); return e.map(v => v / t * 100); }
function likeWord(p) { return LIKE.find(x => p < x[0])[1]; }
function leaderOf(c, cat) { const s = tally(c, cat); let b = 0; s.forEach((v, i) => { if (v > s[b]) b = i; }); return b; }
function hasAn(c, cat) { return c.intel.some(i => i.cat === cat && i.an && !i.flag); }
/* 根拠の質：有力な候補を支える、確かな情報の重み */
function basisOf(c, cat) {
  if (!hasAn(c, cat)) return 0; const b = leaderOf(c, cat); let q = 0;
  c.intel.forEach(i => { if (i.cat === cat && i.an && !i.flag && i.k === b && i.sign > 0) q += i.def ? 6 : (i.src === 'A' || i.src === 'B') ? SRC_W[i.src] : 0.5; });
  return q >= 6 ? 3 : q >= 3 ? 2 : 1;
}

/* ---------- 分析を深める ---------- */
function satKey(kind, cat) { return kind + (cat || ''); }
function satBusy(c, kind, cat) { return G.team.some(m => m.task && m.task.k === 'sat' && m.task.cid === c.id && m.task.kind === kind && (m.task.cat || '') === (cat || '')); }
/* できない理由を返す（できるなら空） */
function satOk(c, kind, cat, noBusy) {
  if (!c.leads[0].done) return '端緒の裏取りが先';
  if (!noBusy && satBusy(c, kind, cat)) return '班員が取り組んでいる';
  const an = c.intel.filter(i => i.an && (i.cat === 'who' || i.cat === 'where'));
  if (kind === 'qic') return an.some(i => !i.q && !i.def) ? '' : '見直す情報がない';
  if (c.sat[satKey(kind, cat)]) return '済んでいる';
  if (kind === 'kac') return an.length >= 2 ? '' : '分析済みの情報が2件要る';
  if (kind === 'da') { const b = leaderOf(c, cat); return c.intel.filter(i => i.cat === cat && i.an && !i.flag && i.k === b && i.sign > 0).length >= 2 ? '' : '有力な候補を支える情報が2件要る'; }
  if (kind === 'red') {
    if (c.type === 'mole') return 'この案件では使えない';
    if (!ORGS[c.org].hidden && G.orgs[c.org].know < 30) return '組織の解明度が30要る';
    return c.tg.some((_, i) => i !== c.where && !c.intel.some(it => it.cat === 'where' && it.def && it.k === i)) ? '' : '絞り込む余地がない';
  }
  return '';
}
function mkNote(c, cat, k, sign, text) { return { id: c.intel.length, cat, src: 'B', cred: 2, fake: false, an: true, flag: false, day: G.day, raw: '検討の記録', text, k, sign, q: 1 }; }
/* 手法を実行し、結果の文を返す */
function satRun(c, kind, cat, skill) {
  const hit = (b, m) => Math.random() * 100 < clamp(b + skill * m, 5, 92);
  if (kind === 'qic') {
    const its = c.intel.filter(i => i.an && !i.q && !i.def && (i.cat === 'who' || i.cat === 'where')); let n = 0;
    its.forEach(i => { i.q = 1; if (i.fake && !i.flag && hit(30, 6)) { i.flag = true; n++; } });
    const by = {}; c.intel.forEach(i => { if (i.an && !i.flag && !i.def && (i.cat === 'who' || i.cat === 'where')) by[i.src] = (by[i.src] || 0) + 1; });
    return '<p>' + its.length + ' 件を、出どころと裏づけから見直した。</p>' + (n ? '<p><b>' + n + ' 件に欺瞞の疑いが見つかった。</b>集計から外した。</p>' : '<p>新たに疑わしいものは見つからなかった。</p>') +
      '<p class="hint">集計に入っている情報の内訳：' + (Object.keys(by).sort().map(k => k + ' ' + by[k] + '件').join('、') || 'なし') + '。AとBが少ないうちは、見立ての根拠は弱い。</p>';
  }
  if (kind === 'kac') {
    const ok = hit(40, 6); let h = '<p>判断の土台にしている前提を書き出し、一つずつ確かめた。</p>';
    if (c.eHi > c.eLo) { addIntel(c, 'when', 'B', { raw: '前提の点検' }); h += '<p>時期の前提を見直した。決行時期の推定は「' + estTxt(c) + '」。</p>'; }
    if (!ok) return h + '<p>陽動の有無までは、見極められなかった。もう一度やり直せる。</p>';
    c.sat.kac = 1;
    [['where', c.tg, c.type === 'mole' ? '経路' : '標的'], ['who', c.sus, c.type === 'mole' ? '人物' : '実行役']].forEach(x => {
      const d = c.decoy[x[0]];
      if (d < 0) { h += '<p>' + x[2] + 'の候補に、こちらに見せるために用意されたものはない。</p>'; return; }
      h += '<p><b>' + x[2] + 'の候補のうち一つは、こちらに見せるために用意された陽動だ。</b>';
      if (Math.random() < 0.5 && !c.intel.some(it => it.cat === x[0] && it.def && it.k === d)) { addIntel(c, x[0], 'B', { definite: d, raw: '前提の点検', text: '前提の点検：' + x[1][d].n + 'を指す動きは、見せるために作られた陽動とみられる' }); h += 'それは「' + x[1][d].n + '」とみられる。'; }
      else h += 'どれがそうかは、まだ分からない。同じ候補に集まる情報を疑え。';
      h += '</p>';
    });
    return h;
  }
  if (kind === 'da') {
    const arr = cat === 'who' ? c.sus : c.tg, truth = cat === 'who' ? c.who : c.where, b = leaderOf(c, cat), n = arr[b].n;
    c.sat[satKey(kind, cat)] = 1;
    if (!hit(35, 7)) return '<p>「' + n + '」という見立てに、反対の立場から当たってみた。決め手になる反証も、裏づけも得られなかった。</p>';
    if (b !== truth) {
      let f = 0; c.intel.forEach(i => { if (i.cat === cat && i.an && !i.flag && i.k === b && i.sign > 0 && i.fake) { i.flag = true; f++; } });
      c.intel.push(mkNote(c, cat, b, -1, '悪魔の代弁者：' + n + 'を指す情報は、辿ると同じ出どころに行き着く。作られた筋とみるべきだ'));
      return '<p><b>見立てが崩れた。</b>「' + n + '」を指す情報は、辿ると同じ出どころに行き着いた。' + (f ? f + ' 件を欺瞞の疑いとして集計から外した。' : '') + '</p>';
    }
    c.intel.push(mkNote(c, cat, b, 1, '悪魔の代弁者：反対の立場から崩そうとしたが、' + n + 'という見立ては崩れなかった'));
    return '<p><b>見立ては崩れなかった。</b>反対の立場からどう組み立てても、「' + n + '」に戻ってくる。</p>';
  }
  /* red */
  c.sat.red = 1; const know = ORGS[c.org].hidden ? 40 : G.orgs[c.org].know;
  const cand = c.tg.map((_, i) => i).filter(i => i !== c.where && !c.intel.some(it => it.cat === 'where' && it.def && it.k === i));
  if (!cand.length || Math.random() * 100 >= clamp(30 + skill * 5 + know / 5, 5, 92)) return '<p>相手の立場で計画を組み直してみたが、標的を絞る決め手は出なかった。</p>';
  const k = cand.includes(c.decoy.where) && Math.random() < 0.5 ? c.decoy.where : pick(cand);
  addIntel(c, 'where', 'B', { definite: k, raw: '机上の検討', text: 'レッドチーム：' + orgN(c.org) + 'のやり方で計画を組むと、' + c.tg[k].n + 'は選ばない' });
  return '<p>' + orgN(c.org) + 'の資金、人数、これまでの手口で計画を組み直した。<b>「' + c.tg[k].n + '」は、彼らなら選ばない。</b>候補から外せる。</p>';
}
function actSat(cid, kind, cat) {
  const c = caseById(cid); if (!c || satOk(c, kind, cat)) return; skipWork();
  ch({ sta: -7, str: 3 }); gainXp('an', 2);
  result(SAT[kind].n, satRun(c, kind, cat, G.sk.an)); endSlot('分析', 'ura');
}
function actSatMember(cid, kind, cat, mid) {
  const c = caseById(cid), m = member(mid); if (!c || !m || m.task || m.inj || satOk(c, kind, cat)) return;
  m.task = { k: 'sat', cid: c.id, kind, cat: cat || '', left: 4 };
  logAdd(mdef(mid).n + 'に「' + c.op + '」の' + SAT[kind].n + 'を任せた。', 'ura'); save(); if (typeof afterAction === 'function') afterAction();
}
function satDone(m, t) {
  const c = caseById(t.cid); if (!c || c.st !== 'active') return;
  const no = satOk(c, t.kind, t.cat, true);
  REPORTS.push('<b>' + mdef(m.id).n + '</b>　「' + c.op + '」' + SAT[t.kind].n + (no ? '<p>取りかかったが、' + no + '。</p>' : satRun(c, t.kind, t.cat, m.sk.an)));
}

/* ---------- 兆候 ---------- */
function indCheck(c) {
  const out = []; if (c.st !== 'active' || TYPES[c.type].special || !c.ind) return out;
  IND.forEach((I, i) => {
    if (c.seen[I.li] != null || !c.leads[I.li].done) return;
    const at = c.dl - I.thr + Math.min(c.ind[i], I.thr - 1); if (G.day < at) return;
    c.seen[I.li] = G.day;
    c.eHi = Math.max(c.dl, Math.min(c.eHi, G.day + I.thr));
    if (G.day === at) c.eLo = Math.min(c.dl, Math.max(c.eLo, G.day + I.thr - 2));
    if (c.eLo > c.eHi) c.eLo = c.eHi;
    out.push('<b>「' + c.op + '」</b>　' + I.n + '。決行は' + (c.eLo >= c.eHi ? fmtDate(c.eLo) : fmtDate(c.eLo) + '〜' + fmtDate(c.eHi)) + 'とみられる。');
    logAdd('「' + c.op + '」兆候：' + I.n, 'ura');
  });
  return out;
}
/* 兆候から分かる、計画の段階（分からなければ -1） */
function cycleOf(c) { let s = -1; IND.forEach(I => { if (c.seen && c.seen[I.li] != null && I.st > s) s = I.st; }); return s; }

/* ---------- 相関図 ---------- */
function netOf(k) { const og = G.orgs[k]; if (!og.net) og.net = NET_ORDER.map((r, i) => ({ r, n: (NET_NAMES[k] || [])[i] || '不詳', st: 0, out: 0, cd: 0 })); return og.net; }
function netNode(k, r) { return netOf(k).find(x => x.r === r); }
function netOut(k, r) { const og = G.orgs[k]; return !!(og && og.net && og.net.some(x => x.r === r && x.out)); }
/* 解明度と手がかりから、見えている範囲を広げる */
function netSync(k) {
  if (ORGS[k].hidden) return []; const og = G.orgs[k], out = [];
  netOf(k).forEach(nd => {
    const R = NET_ROLES[nd.r]; let st = og.know >= R.t2 ? 2 : og.know >= R.t1 ? 1 : 0;
    if (st < 1 && R.lead != null && G.cases.some(c => c.org === k && c.leads[R.lead] && c.leads[R.lead].done)) st = 1;
    if (st > nd.st) { nd.st = st; out.push(nd); }
  });
  return out;
}
/* 聴取で、役割だけ分かっていた人物の身元が割れる */
function netIdentify(k) {
  if (ORGS[k].hidden) return ''; netSync(k);
  const c = netOf(k).filter(x => x.st === 1 && !x.out && x.r !== 'head'); if (!c.length) return '';
  const nd = pick(c); nd.st = 2; logAdd(orgN(k) + 'の' + NET_ROLES[nd.r].n + '「' + nd.n + '」の身元を特定した。', 'ura');
  return '<p>供述から、' + NET_ROLES[nd.r].n + '<b>「' + nd.n + '」</b>の身元が割れた。相関図から、この人物を狙う作戦を立てられる。</p>';
}
function nodeOpOk(k, nd) {
  if (nd.out) return '押さえた'; if (nd.st < 2) return '身元を特定できていない';
  if (G.orgs[k].dead) return '組織はすでに力を失っている';
  if (nd.cd > G.day) return '潜っている。動きが戻るまで、あと' + (nd.cd - G.day) + '日';
  if (nd.r === 'head') { if (netOf(k).filter(x => x.r !== 'head' && x.out).length < 2) return '側近を二人以上押さえるまで、表に出てこない'; if (G.bp.trust < 60) return '司令の承認が要る（別班の信頼60以上）'; }
  if (G.trip) return '出張中は国内で動けない';
  return '';
}
function nodeOpPct(k, r) { const fs = G.bp.contacts.fsa; return selfPct('an', NET_ROLES[r].base + G.cfg.diffAdj - (fs && fs.fav >= 1 ? 2 : 0), G.gear.ws ? 8 : 0); }
function actNodeOp(k, r) {
  const nd = netNode(k, r), R = NET_ROLES[r]; if (nodeOpOk(k, nd)) return; skipWork();
  if (!R.sc) {
    const fs = G.bp.contacts.fsa, p = nodeOpPct(k, r); if (fs && fs.fav >= 1) fs.fav--;
    ch({ sta: -9, str: 3 }); gainXp('an', 2); nodeResult(k, nd, rollGrade(p, false), 0); endSlot('中枢作戦', 'ura'); return;
  }
  startScene({ type: R.sc, base: R.base + G.cfg.diffAdj + expPen(), name: '中枢作戦', title: orgN(k) + '　' + R.n + '「' + nd.n + '」' }, (g, det) => {
    ch({ sta: -18, str: g > 0 ? 3 : 6 }); gainXp(r === 'head' ? 'cb' : r === 'rec' ? 'cv' : 'sv', 2);
    nodeResult(k, nd, g, det); endSlot('中枢作戦', 'ura');
  });
}
function nodeResult(k, nd, g, det) {
  const R = NET_ROLES[nd.r], og = G.orgs[k], field = !!R.sc; let h;
  if (g >= 2) {
    nd.out = G.day + 1;
    ch({ trust: nd.r === 'head' ? 5 : 2, threat: nd.r === 'head' ? -10 : -3, exp: field ? 3 + det * 2 : 0 });
    h = '<p>' + orgN(k) + 'の' + R.n + '<b>「' + nd.n + '」</b>を押さえた。' + (field ? '身柄は、出どころを伏せて公安に渡した。' : '口座は凍結され、名義人には捜査の手が伸びた。') + '</p><p>' + R.fx + '</p>';
    if (nd.r === 'rec') og.str = Math.max(0, og.str - 1);
    if (nd.r === 'head') og.str = 0;
    if (og.str <= 0 && !og.dead) { og.dead = 1; h += '<p><b>' + orgN(k) + 'は、国内で動く力を失った。</b></p>'; logAdd(orgN(k) + 'を無力化。', 'good'); }
    favGain('police', 1); logAdd('中枢作戦：' + orgN(k) + 'の' + R.n + 'を押さえた。', 'good');
  } else if (g === 1) {
    nd.cd = G.day + 6; og.know = clamp(og.know + 5, 0, 100); ch({ exp: field ? 4 + det * 2 : 1 });
    h = '<p>あと一歩で取り逃がした。「' + nd.n + '」は身を潜めたが、残していった物から、組織の内側が少し見えた（解明度 +5）。</p>';
  } else {
    nd.cd = G.day + 10; ch({ exp: field ? (g < 0 ? 12 : 6) : 3, trust: -1 });
    activeCases().filter(c => c.org === k).forEach(alertAll);
    h = '<p>「' + nd.n + '」は、こちらの動きを察して姿を消した。組織は警戒を強め、進行中の案件の手がかりが難しくなった。</p>';
    logAdd('中枢作戦：' + orgN(k) + 'の' + R.n + 'を取り逃がした。', 'bad');
  }
  result('中枢作戦 ― ' + R.n, h, g >= 2 ? 'ok' : 'ng'); rankCheck();
}

/* ---------- 伝手 ---------- */
function conName(k) { const C = CONTACTS[k]; return G.flags.himuroOut && C.alt ? C.alt : C.p; }
function favTxt(c) { return c.fav > 0 ? '貸し ' + c.fav : c.fav < 0 ? '借り ' + (-c.fav) : '貸し借りなし'; }
function favGain(k, n) { const c = G.bp.contacts[k]; if (!c) return; const b = c.fav; c.fav = clamp(c.fav + n, -2, 5); c.rel = clamp(c.rel + n * 3, 0, 100); if (c.fav !== b) RB.push(CONTACTS[k].org + 'への貸し ' + sgn(c.fav - b)); }
function favOk(fk) {
  const F = FAVORS[fk], c = G.bp.contacts[F.c];
  if (!c) return '伝手がない'; if (c.rel < 40) return '関係が浅い（40以上で頼める）';
  if (c.cd > G.day) return '頼んだばかりだ（あと' + (c.cd - G.day) + '日）';
  if (c.fav - F.cost < (c.rel >= 60 ? -1 : 0)) return '貸しが足りない（' + F.cost + '要る。' + (c.rel >= 60 ? '借りにできるのは1まで' : '関係60以上なら、1までは借りにできる') + '）';
  if (F.need && !favTargets(fk).length) return '頼める対象がない';
  return '';
}
function favTargets(fk) {
  const F = FAVORS[fk], ac = activeCases();
  if (F.need === 'org') return Object.keys(ORGS).filter(k => !ORGS[k].hidden && orgOn(k) && !G.orgs[k].dead && G.orgs[k].know < 100).map(k => ({ id: k, l: orgN(k), s: '解明度 ' + G.orgs[k].know }));
  if (F.need === 'deal') return G.co.deals.filter(d => !d.fk && !d.cr2).map(d => ({ id: d.id, l: d.n, s: d.cl }));
  let cs = [];
  if (fk === 'pol') cs = ac.filter(c => c.leads[0].done && !c.polEase);
  else if (F.lead != null) cs = ac.filter(c => (fk === 'acct' || !TYPES[c.type].special) && leadState(c, c.leads[F.lead]) === 'open');
  else if (fk === 'post') cs = ac.filter(c => c.leads.some(l => l.abroad && !l.done && !l.busy));
  else if (fk === 'sea') cs = ac.filter(c => SEA_TYPES.includes(famOf(c.type)) && !c.seaD);
  else if (fk === 'fusion') cs = ac.filter(c => c.leads[0].done);
  return cs.map(c => ({ id: c.id, l: '「' + c.op + '」', s: TYPES[c.type].n + (F.lead != null ? '　' + c.leads[F.lead].n : '') }));
}
function actFavor(fk, arg) {
  const F = FAVORS[fk], con = G.bp.contacts[F.c]; if (favOk(fk)) return;
  con.fav -= F.cost; con.cd = G.day + 4; let h = '<p>' + conName(F.c) + '（' + CONTACTS[F.c].org + '）に頼んだ。</p>';
  const c = F.need === 'case' ? caseById(arg) : null;
  if (fk === 'pol') { c.polEase = 1; h += '<p>「' + c.op + '」について、公安は内偵の下準備を始めた。証拠が5あれば、通報で動いてくれる。</p>'; }
  else if (fk === 'dossier') { h += '<p>' + orgN(arg) + 'について、団体の成り立ちと人の系譜をまとめた資料が届いた。</p>' + orgKnow(arg, 8); netSync(arg); }
  else if (fk === 'sig') { G.bp.warrants++; h += '<p>傍受の承認枠が1件増えた（残り' + G.bp.warrants + '件）。</p>'; }
  else if (F.lead != null) {
    const l = c.leads[F.lead]; l.y.forEach(cat => addIntel(c, cat, 'B', { raw: F.raw })); l.done = true; l.busy = null;
    h += '<p>「' + c.op + '」の<b>' + l.n + '</b>は、' + F.raw + 'で片がついた。届いた資料は、分析すると集計に入る。</p>';
    const ind = indCheck(c); if (ind.length) h += '<ul class="got">' + ind.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  } else if (fk === 'post') {
    const l = c.leads.find(x => x.abroad && !x.done && !x.busy); const city = l.abroad; l.abroad = null;
    h += '<p>「' + c.op + '」の<b>' + l.n + '</b>は、' + CITIES[city] + 'の公館が現地の事情を集めてくれる。国内から取り組めるようになった。</p>';
  } else if (fk === 'sea') { c.seaD = 1; c.dl += 3; c.eLo += 3; c.eHi += 3; h += '<p>巡視船が沖合の警戒を強めた。「' + c.op + '」の相手は動きを控え、決行は3日遅れる。</p>'; }
  else if (fk === 'enduser') {
    const d = G.co.deals.find(x => x.id === +arg); d.cr = true; d.cr2 = true;
    if (d.front) { d.fk = true; h += '<p><b>' + d.cl + 'の背後には、' + orgN(d.front) + 'がいる。</b>懸念のある需要者として、照会に名前が挙がった。取引を打ち切るか、泳がせるかを商談の画面で決める。</p>'; logAdd(d.cl + 'は' + orgN(d.front) + 'の窓口だった。', 'ura'); }
    else h += '<p>' + d.cl + 'について、懸念のある需要者との繋がりは見つからなかった。</p>';
    noteClient(d);
  } else if (fk === 'fusion') {
    let n = 0; c.intel.forEach(i => { if (i.an && i.fake && !i.flag && Math.random() < 0.7) { i.flag = true; n++; } });
    sureIntel(c, '国家情報局の評価資料');
    h += '<p>「' + c.op + '」の情報を、各機関の手持ちと突き合わせた。' + (n ? '<b>' + n + ' 件が、他の機関の情報と食い違った。</b>欺瞞の疑いとして集計から外した。' : '食い違うものは無かった。') + '裏づけの取れた情報が1件加わった。</p>';
  }
  if (F.c === 'police' && !G.flags.himuroOut && activeCases().some(x => x.type === 'mole' && /氷室/.test(x.sus[x.who].n))) ch({ exp: 3 });
  logAdd(CONTACTS[F.c].org + 'に頼んだ：' + F.n, 'ura');
  result('伝手 ― ' + F.n, h + '<p class="hint">' + CONTACTS[F.c].org + '：' + favTxt(con) + '</p>', 'ok');
  save(); if (typeof afterAction === 'function') afterAction();
}
function actConMeet(k) {
  const c = G.bp.contacts[k]; if (!c) return; skipWork();
  const ok = Math.random() * 100 < selfPct('hu', 4, 0); const cost = Math.min(5, G.bp.funds); G.bp.funds -= cost;
  ch({ sta: -6, str: -2 }); gainXp('hu', ok ? 1 : 0.5); c.met = G.day; c.rel = clamp(c.rel + (ok ? 12 : 5), 0, 100);
  let h = '<p>' + conName(k) + 'と会った。' + (ok ? '仕事の話は半分、あとは互いの古巣の愚痴だった。' : '当たり障りのない話で終わった。') + '関係 ' + c.rel + '</p>';
  if (ok && c.rel >= 60 && Math.random() < 0.35) h += '<p>帰りぎわに、相手が一つ教えてくれた。</p>' + orgKnow(pickOrg(), 3);
  result('伝手と会う', h, ok ? 'ok' : ''); endSlot('伝手と会う', 'ura');
}
/* 相手からの頼みに応える */
function askOpts(k) {
  const m = G.team.find(x => !x.task && !x.inj);
  return [
    { k: 'info', l: '手持ちの情報を渡す', s: '貸し +1。こちらの動きが少し外に漏れる（露見度 +2）' },
    { k: 'lend', l: '班員を二日貸す', s: m ? mdef(m.id).n + 'が8枠のあいだ動けなくなる。貸し +2' : '手の空いている班員がいない', d: !m },
    { k: 'fund', l: '費用を持つ', s: '工作資金 20万円。貸し +1', d: G.bp.funds < 20 },
    { k: 'no', l: '断る', s: '関係が少し冷える' }
  ];
}
function askResolve(k, mode) {
  const c = G.bp.contacts[k]; if (!c) return; let h;
  if (mode === 'info') { ch({ exp: 2 }); favGain(k, 1); h = '<p>差し支えのない範囲で、記録を渡した。' + conName(k) + 'は短く礼を言った。</p>'; }
  else if (mode === 'lend') { const m = G.team.find(x => !x.task && !x.inj); if (!m) return; m.task = { k: 'lend', left: 8 }; favGain(k, 2); h = '<p>' + mdef(m.id).n + 'を二日、貸し出した。「助かります。この借りは返します」</p>'; }
  else if (mode === 'fund') { ch({ funds: -20 }); favGain(k, 1); h = '<p>費用は、こちらの工作資金から出した。</p>'; }
  else { c.rel = clamp(c.rel - 5, 0, 100); h = '<p>いまは手が回らない、と断った。' + conName(k) + 'は「そうですか」とだけ言った。</p>'; }
  c.met = G.day;
  result(CONTACTS[k].org, h, mode === 'no' ? '' : 'ok'); Q.unshift(Q.pop());
  save(); if (typeof afterAction === 'function') afterAction();
}

/* ---------- 協力者の査定 ---------- */
function actVet(id) {
  const a = assetById(id); if (!a || a.stage !== 3) return; skipWork();
  const g = rollGrade(selfPct('an', 4, G.gear.ws ? 8 : 0), false); ch({ sta: -6, str: 2 }); gainXp('an', g >= 2 ? 1.5 : 0.5); let h, cls = '';
  if (g >= 2) {
    if (a.double) { a.odd = true; cls = 'ng'; h = '<p>こちらがすでに掴んでいる事実を、知らないふりで尋ねさせた。<b>「' + a.code + '」の答えは、事実と食い違った。</b>それも、相手に都合のよい向きに。敵が送り込んだ人間とみるべきだ。</p>'; logAdd('協力者「' + a.code + '」に不審な点。', 'bad'); }
    else {
      a.vet = (a.vet || 0) + 1; cls = 'ok'; const up = { D: 'C', C: 'B' }[a.relb];
      h = '<p>こちらがすでに掴んでいる事実を、知らないふりで尋ねさせた。「' + a.code + '」の答えは、事実と合っていた。</p>';
      if (a.vet === 1 && up) { a.relb = up; h += '<p>情報源としての信頼性を「' + up + '（' + SRC_NAME[up] + '）」に引き上げた。</p>'; }
    }
  } else if (g === 1) h = '<p>試す問いは投げたが、答えは曖昧で、どちらとも言えなかった。</p>';
  else { a.rel = clamp(a.rel - 8, 0, 100); h = '<p>試されていることに、「' + a.code + '」は気づいた。信用されていない、と感じたようだ（関係 -8）。</p>'; }
  result('協力者の査定', h, cls); endSlot('査定', 'ura');
}

/* ---------- 班員 ---------- */
function actTalk(mid) {
  const m = member(mid); if (!m || m.inj || m.talkW) return; skipWork();
  m.talkW = 1; m.fat = Math.max(0, m.fat - 12); m.bx++; ch({ sta: -5, str: -3 });
  let h = '<p>' + mdef(mid).n + 'と、仕事を離れた話をした。' + pick(['行きつけの店の話。', '昔いた部隊の話。', '休みの日に何をしているか。', '最近、眠れているかどうか。']) + '</p>';
  if (m.bond < 3 && m.bx >= [2, 3, 4][m.bond]) {
    m.bx = 0; m.bond++;
    if (m.bond === 2) { const top = Object.keys(m.sk).reduce((a, b) => (m.sk[b] > m.sk[a] ? b : a)); m.sk[top] = Math.min(9, m.sk[top] + 1); }
    h += '<p>' + nm(BOND_TXT[mid][m.bond - 1]) + '</p><p class="hint">絆が深まった（' + m.bond + ' / 3）。' + BOND_PERK[m.bond - 1] + '</p>';
    logAdd(mdef(mid).n + 'との絆が深まった。', 'good');
  }
  result('班員と話す', h); endSlot('班員と話す', 'ura');
}
/* 観察と記憶の訓練 */
function actKim(score) {
  skipWork(); ch({ sta: -8, str: 1 }); gainXp('sv', 1.2 + score * 0.6); gainXp('an', score * 0.4);
  result('観察と記憶の訓練', '<p>4問のうち <b>' + score + '</b> 問を当てた。' + (score === 4 ? '見たものが、そのまま頭に残っている。' : score >= 2 ? '見たつもりで、見ていないものがある。' : '眺めることと、観ることは違う。') + '</p>', score >= 3 ? 'ok' : '');
  endSlot('訓練', 'ura');
}

/* ---------- 会社：泳がせ、出資 ---------- */
function actSwim(id) {
  const d = G.co.deals.find(x => x.id === +id); if (!d || !d.fk || d.swim || !G.orgs[d.front] || G.orgs[d.front].dead) return;
  const ts = ORGS[d.front].types.filter(t => ['smuggle', 'arms', 'radio', 'tech', 'launder'].includes(t));
  const c = genCase({ org: d.front, type: varPick(ts.length ? pick(ts) : pick(ORGS[d.front].types)) });
  if (!c.leads[0].done) { c.leads[0].done = true; c.ev += 2; }
  if (!c.leads[4].done) { c.leads[4].done = true; addIntel(c, 'proof', 'A', { raw: '取引書類の写し' }); }
  d.swim = c.id; d.probe = true; c.swim = d.id;
  logAdd('「' + d.n + '」を泳がせ、案件「' + c.op + '」にした。', 'ura');
  Q.push({ t: '泳がせる', cls: 'ura', h: '<p>' + d.cl + 'との取引を、気づいていないふりで続ける。荷と金の行き先を、班が追う。</p><p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p><p>' + c.brief + '</p><p>調達の経路は、こちらの取引そのものだ。端緒と調達経路は、すでに押さえてある。商談を履行まで進めると、裏づけがもう一つ取れる。</p>' });
  save(); if (typeof afterAction === 'function') afterAction();
}
function swimClose(d) { const c = d.swim ? caseById(d.swim) : null; if (!c || c.st !== 'active') return ''; sureIntel(c, '納入の記録'); return '<p>泳がせていた荷の行き先を、班が最後まで追った。「' + c.op + '」の裏づけが一件取れた。</p>'; }
function invOf(id) { return G.co.invs.find(v => v.id === id); }
function invAccept(i) { const t = addTask('invplan', { dl: G.day + 14 }); t.inv = i; logAdd('出資の検討を始めた：' + INV_POOL[i].n, 'omote'); save(); if (typeof afterAction === 'function') afterAction(); }
function invStart(i) { const P = INV_POOL[i]; G.co.invs.push({ id: ++G.co.iseq, i, hp: 70, since: G.day }); logAdd('出資が決まった：' + P.n, 'good'); return '<p><b>「' + P.n + '」への出資が決まった。</b>毎月、業績に応じた利益が成約額に加わる。' + TAGS[P.tag] + '分野の内情に、出資が続くかぎり通じる。' + (P.city !== 'jp' ? CITIES[P.city] + 'へは、いつでも出張の名目が立つ。' : '') + '</p>'; }
function invCheck(id) { const v = invOf(id); if (!v) return ''; v.hp = Math.min(100, v.hp + 22); return '<p>出資先の数字を洗い、手を打った（健全度 ' + v.hp + '）。</p>'; }
function invLate(id) { const v = invOf(id); if (v) v.hp = Math.max(0, v.hp - 15); }
function invTag(tag) { return G.co.invs.some(v => INV_POOL[v.i].tag === tag); }

/* ---------- 時間の経過 ---------- */
function deepDay() {
  const s = G.st, bp = G.bp;
  if (G.rules.route) { s.exp = Math.max(0, s.exp - 1); s.sta = Math.max(0, s.sta - 2); }
  const ind = []; activeCases().forEach(c => { indCheck(c).forEach(x => ind.push(x)); });
  if (ind.length) Q.push({ t: '兆候', cls: 'ura', h: '<p>見張っていた動きに、変化があった。</p><ul class="got">' + ind.map(x => '<li>' + x + '</li>').join('') + '</ul><p class="hint">兆候は、計画がどの段階まで進んだかを示す。</p>' });
  Object.keys(ORGS).filter(orgOn).forEach(k => {
    netSync(k).forEach(nd => {
      const R = NET_ROLES[nd.r];
      if (nd.st === 2) { logAdd(orgN(k) + 'の' + R.n + '「' + nd.n + '」の身元を特定した。', 'ura'); Q.push({ t: '身元の特定', cls: 'ura', h: '<p>' + orgN(k) + 'の<b>' + R.n + '</b>は、「' + nd.n + '」と呼ばれる人物だと分かった。</p><p>' + R.d + '</p><p class="hint">「記録」の「組織」から相関図を開くと、この人物を狙う作戦を立てられる。</p>' }); }
      else logAdd(orgN(k) + 'に' + R.n + 'がいることを掴んだ。', 'ura');
    });
  });
  if (G.day >= bp.nextAsk) { bp.nextAsk = G.day + rnd(8, 13); const ks = Object.keys(bp.contacts).filter(k => bp.contacts[k].fav < 3); if (ks.length) Q.push({ ask: pick(ks) }); }
}
function deepWeek() {
  const st = (G.rules.ties ? 3 : 0) + (G.rules.plain ? 1 : 0); if (st) G.st.str = clamp(G.st.str + st, 0, 100);
  for (const k in G.bp.contacts) { const c = G.bp.contacts[k]; if (G.day - c.met > 10) c.rel = Math.max(0, c.rel - 2); }
  G.team.forEach(m => {
    m.talkW = 0; if (m.inj || m.bond >= 3 || m.fat < 85) { m.burn = 0; return; }
    m.burn = (m.burn || 0) + 1; const n = mdef(m.id).n;
    if (m.burn >= 2) { m.burn = 0; injure(m, 10); m.fat = 40; Q.push({ t: '班員の離脱', cls: 'ura ng', h: '<p>' + n + 'が、任務に出てこなかった。限界まで働かせ続けた結果だ。医官は、10日の休養が要ると言っている。</p>' }); logAdd(n + 'が離脱（10日）。', 'bad'); }
    else Q.push({ t: '班員が限界に近い', cls: 'ura', h: '<p>' + n + 'の疲労が、抜けないまま週を越した。来週もこのままなら、動けなくなる。休ませるか、話を聞く時間を取る。</p>' });
  });
}
/* 月次の評価の前に呼ぶ。出資先の利益を成約額に加える */
function deepMonth() {
  const co = G.co; let h = '';
  co.invs = co.invs.filter(v => {
    const P = INV_POOL[v.i]; const y = Math.round(P.mon * v.hp / 100); co.sales += y;
    h += '<p>出資先「' + P.n + '」からの利益　<b>' + y + '</b> 百万円（健全度 ' + v.hp + '）</p>';
    v.hp = Math.max(0, v.hp - rnd(5, 12));
    if (v.hp < 30) { fx({ ev: -6 }); co.tasks = co.tasks.filter(t => !(t.k === 'invcheck' && t.inv === v.id)); h += '<p><b>「' + P.n + '」は業績が傷み、減損を計上した。</b>出資は引き揚げになった。社内評価 -6</p>'; logAdd('出資先「' + P.n + '」を減損処理。', 'bad'); return false; }
    if (!co.tasks.some(t => t.k === 'invcheck' && t.inv === v.id)) { const t = addTask('invcheck', { dl: G.day + 12 }); t.inv = v.id; }
    return true;
  });
  if ((co.rank >= 1 || co.closed >= 1) && co.invs.length < 3 && G.day >= co.nextInv && !co.tasks.some(t => t.k === 'invplan')) {
    const oc = openCities(); const pool = INV_POOL.map((_, i) => i).filter(i => !co.invs.some(v => v.i === i) && (INV_POOL[i].city === 'jp' || oc.includes(INV_POOL[i].city)));
    if (pool.length) { co.nextInv = G.day + 40; Q.push({ inv: pick(pool) }); }
  }
  return h;
}
/* 案件が終わったときの、伝手への影響 */
function deepClose(c, st) {
  const ok = st === 'won' || st === 'police';
  if (st === 'police') favGain('police', 2);
  if (st === 'won' && c.city) favGain('mofa', 1);
  if (ok && c.sev >= 4) favGain('nib', 1);
  if (ok && SEA_TYPES.includes(famOf(c.type))) favGain('jcg', 1);
  if (ok && c.swim) { favGain('meti', 1); favGain('customs', 1); }
  if (c.type === 'mole' && /氷室/.test(c.sus[c.who].n)) { G.flags.himuroOut = 1; const p = G.bp.contacts.police; if (p) { p.rel = 30; p.fav = 0; } }
}

/* ---------- 記録の書き出しと読み込み ---------- */
/* 読み込む記録の文字列から、タグになりうる記号を除く */
function scrub(o) { if (typeof o === 'string') return o.replace(/[<>]/g, ''); if (o && typeof o === 'object') for (const k in o) o[k] = scrub(o[k]); return o; }
function exportSave() { try { return btoa(unescape(encodeURIComponent(JSON.stringify(G)))); } catch (e) { return ''; } }
function importSave(txt) {
  try {
    const g = JSON.parse(decodeURIComponent(escape(atob(String(txt).replace(/\s+/g, '')))));
    if (!g || g.v !== 1 || !g.st || !g.co || !g.bp || !g.orgs || !Array.isArray(g.cases) || !Array.isArray(g.team)) return false;
    G = migrate(scrub(g)); save(); return true;
  } catch (e) { return false; }
}
