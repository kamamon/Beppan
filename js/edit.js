'use strict';
/* 別班 ― 表と裏  カスタムスタートと編集 */

function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function setPath(o, p, v) { const ks = p.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; }

/* ---------- 入力欄の部品 ---------- */
function eRoot(r) { return r === 'S' ? UI.setup.c : G; }
function eAttr(p, r) { return ' data-e="' + p + '"' + (r ? ' data-r="S"' : ''); }
function eNum(l, p, mn, mx, r) { const v = getPath(eRoot(r), p); return '<label class="erow"><span>' + l + '</span><input type="number" inputmode="numeric" data-t="num"' + eAttr(p, r) + ' min="' + mn + '" max="' + mx + '" value="' + Math.round(v || 0) + '"></label>'; }
function eTxt(l, p, len, r, wide) { const v = getPath(eRoot(r), p); return '<label class="erow' + (wide ? ' wide' : '') + '"><span>' + l + '</span><input type="text" data-t="txt"' + eAttr(p, r) + ' maxlength="' + (len || 16) + '" value="' + esc(v == null ? '' : v) + '"></label>'; }
function eSel(l, p, opts, num, r) { const v = getPath(eRoot(r), p); return '<label class="erow"><span>' + l + '</span><select data-t="' + (num ? 'seln' : 'sel') + '"' + eAttr(p, r) + '>' + opts.map(o => '<option value="' + o[0] + '"' + (String(o[0]) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>'; }
function eChk(l, p, r) { const v = getPath(eRoot(r), p); return '<label class="erow chk"><span>' + l + '</span><input type="checkbox" data-t="chk"' + eAttr(p, r) + (v ? ' checked' : '') + '></label>'; }
function eXNum(l, x, g, v, mn, mx) { return '<label class="erow"><span>' + l + '</span><input type="number" inputmode="numeric" data-t="num" data-x="' + x + '" data-g="' + g + '" min="' + mn + '" max="' + mx + '" value="' + v + '"></label>'; }
function eXChk(l, x, g, v) { return '<label class="erow chk"><span>' + l + '</span><input type="checkbox" data-t="chk" data-x="' + x + '" data-g="' + g + '"' + (v ? ' checked' : '') + '></label>'; }
function eGrp(id, title, sub, body) { return '<details class="egrp" data-d="' + id + '"' + (UI.edOpen[id] ? ' open' : '') + '><summary><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</summary>' + body + '</details>'; }
function eSkills(base, r) { return Object.keys(SKN).map(k => eNum(SKN[k], base + '.' + k, 1, 10, r)).join(''); }
const O_CITY = () => [['jp', '国内']].concat(Object.keys(CITIES).map(k => [k, CITIES[k]]));
const O_TAG = () => Object.keys(TAGS).map(k => [k, TAGS[k]]);
const O_ORG = () => Object.keys(ORGS).filter(k => !ORGS[k].hidden && (G ? orgOn(k) : (ORGS[k].ch || 1) === 1)).map(k => [k, G ? orgN(k) : ORGS[k].n]);
const O_IDX = a => a.map((n, i) => [i, n]);

/* 特別な書き込み */
const EDX = {
  casedl(id, v) { const c = caseById(id); c.dl = G.day + v; if (c.eLo > c.dl) c.eLo = c.dl; if (c.eHi < c.dl) c.eHi = c.dl; if (c.eLo < G.day) c.eLo = Math.min(c.dl, G.day); },
  dealdl(id, v) { const d = G.co.deals.find(x => x.id === +id); if (d) d.dl = G.day + v; },
  taskdl(id, v) { const t = G.co.tasks.find(x => x.id === +id); if (t) t.dl = G.day + v; },
  misdl(id, v) { const m = G.bp.missions.find(x => x.id === +id); if (m) m.dl = G.day + v; },
  acc(tag, v) { if (v <= 0) delete G.co.acc[tag]; else G.co.acc[tag] = G.day + v; },
  orgstr(k, v) { G.orgs[k].str = v; if (v > 0) delete G.orgs[k].dead; else G.orgs[k].dead = 1; },
  member(id, on) { const m = member(id); if (on && !m) addMember(TEAM_DEF.find(t => t.id === id)); if (!on && m) { if (m.task && m.task.k === 'lead') { const c = caseById(m.task.cid); if (c) c.leads[m.task.li].busy = null; } G.team = G.team.filter(x => x !== m); } },
  gear(id, on) { if (on) G.gear[id] = 1; else delete G.gear[id]; },
  astage(id, on) { const a = assetById(id); if (!a) return; a.stage = on ? 3 : 0; if (on) { if (!a.code) a.code = pick(ASSET_CODES.filter(n => !G.assets.some(x => x.code === n)).concat(['無名'])); a.lastMeet = G.day; a.as = 2; } }
};
/* 書き換えのあと、つじつまの合わない組み合わせを直す */
function edFix() {
  G.co.deals.forEach(d => { if (!d.front) { d.front = null; d.fk = false; d.probe = false; } if (d.fk) d.cr2 = true; if (d.cr2) d.cr = true; if (!d.ctl) d.exp = false; d.stg = clamp(d.stg, 0, 4); dealTasks(d); });
  G.co.clients.forEach(c => { if (!c.front) { c.front = null; c.fk = false; } });
  const cf = G.cfg; if (cf.paceHi < cf.paceLo) cf.paceHi = cf.paceLo;
  G.cases.forEach(c => { c.who = clamp(c.who, 0, c.sus.length - 1); c.where = clamp(c.where, 0, c.tg.length - 1); if (c.decoy && c.decoy.where === c.where) c.decoy.where = -1; });
}
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || (!t.dataset.e && !t.dataset.x)) return;
  const setup = t.dataset.r === 'S'; let v;
  if (t.type === 'checkbox') v = t.checked;
  else if (t.dataset.t === 'num') { v = Math.round(+t.value); if (isNaN(v)) v = 0; if (t.min !== '') v = Math.max(+t.min, v); if (t.max !== '') v = Math.min(+t.max, v); t.value = v; }
  else if (t.dataset.t === 'seln') v = +t.value;
  else if (t.dataset.t === 'txt') { v = t.value.replace(/[<>]/g, '').trim(); t.value = v; if (!v) { t.value = getPath(eRoot(setup ? 'S' : ''), t.dataset.e) || ''; return; } }
  else v = t.value;
  if (t.dataset.x) EDX[t.dataset.x](t.dataset.g, v); else setPath(eRoot(setup ? 'S' : ''), t.dataset.e, v);
  if (setup) return;
  edFix(); save(); const hd = document.querySelector('.hd'); if (hd) hd.outerHTML = vHeader(faceNow());
  if (t.dataset.x === 'member' || t.dataset.x === 'astage') render();
});
document.addEventListener('toggle', e => { const d = e.target.dataset && e.target.dataset.d; if (d) UI.edOpen[d] = e.target.open; }, true);

/* =========================================================
   カスタムスタート
   ========================================================= */
const C_PACE = [[7, 10, 'ゆっくり（7〜10日ごと）'], [4, 7, '標準（4〜7日ごと）'], [3, 5, '速い（3〜5日ごと）'], [2, 3, '激しい（2〜3日ごと）']];
const C_SPAN = [[4, '長い（4日延びる）'], [0, '標準'], [-2, '短い（2日縮む）'], [-4, 'とても短い（4日縮む）']];
const C_DIFF = [[-1, '易しい'], [0, '標準'], [1, '難しい'], [2, '至難']];
function defCustom() {
  return { coName: CO.name, dept: CO.dept, corank: 0, ev: 50, bprank: 0, trust: 40, funds: 150, threat: 30, sk: { an: 4, hu: 4, sv: 4, te: 3, la: 3, cb: 3, cv: 4 },
    team: { takami: true, ibuki: true, ushio: true, kogami: false, asahina: false }, gear: false, orgs: { ash: 4, verna: 4, rinne: 3, kurogane: 4, soukyu: 4, zero: 3 },
    nCand: 3, maxActive: 3, pace: 1, span: 1, diff: 1, story: true, missions: true, first: '', ch: 1 };
}
function applyCustom(c) {
  const co = G.co, bp = G.bp;
  G.ed.co.name = (c.coName || '').trim() || CO.name; G.ed.co.dept = (c.dept || '').trim() || CO.dept;
  co.rank = c.corank; co.ev = c.ev; co.target = Math.round(240 * Math.pow(1.3, c.corank) / 10) * 10;
  bp.rank = c.bprank; bp.trust = c.trust; bp.funds = c.funds; bp.warrants = 1 + c.bprank;
  G.threat = c.threat; for (const k in c.sk) G.sk[k] = c.sk[k];
  G.team = []; TEAM_DEF.forEach(t => { if (c.team[t.id]) addMember(t); });
  if (c.gear) GEAR.forEach(g => { G.gear[g.id] = 1; });
  for (const k in c.orgs) { G.orgs[k].str = c.orgs[k]; if (!c.orgs[k]) G.orgs[k].dead = 1; }
  if (c.ch > 1) jumpChapter(+c.ch);
  const d = C_DIFF[c.diff][0];
  G.cfg = { nCand: c.nCand, maxActive: c.maxActive, paceLo: C_PACE[c.pace][0], paceHi: C_PACE[c.pace][1], spanAdj: C_SPAN[c.span][0], diffAdj: d, ambAdj: d > 0 ? 1 : 0, failAdj: d > 0 ? 2 : 0, evDecay: 4, story: !!c.story, missions: !!c.missions, label: 'カスタム' };
}
function vSetup() {
  const s = UI.setup; if (!s.c) s.c = defCustom();
  let h = '<div class="setup"><h1>着任の届け</h1><p class="hint">名前と数値は、始めたあとも「記録」の「編集」で変えられる。</p>' +
    '<div class="formrow" style="margin-top:14px"><label for="in-name">表の名前（商社の社員として）</label><input id="in-name" data-k="name" maxlength="12" value="' + esc(s.name) + '"></div>' +
    '<div class="formrow"><label for="in-code">裏の名前（別班での呼び名）</label><input id="in-code" data-k="code" maxlength="8" value="' + esc(s.code) + '"></div>' +
    '<div class="formrow"><label>別班に来る前の経歴</label><div class="choice">' + BACKGROUNDS.map(b => '<button data-a="setbg" data-p="' + b.id + '" class="' + (s.bg === b.id ? 'on' : '') + '"><b>' + b.n + '</b><small>' + b.d + '　' + Object.keys(b.sk).map(k => SKN[k] + '+' + b.sk[k]).join('　') + '</small></button>').join('') + '</div></div>' +
    '<div class="formrow"><label>始め方</label><div class="choice three">' + [['std', '標準', '候補は3つ'], ['hard', '熟練', '候補は4つ。期限が短い'], ['custom', 'カスタム', '条件を自分で決める']].map(m => '<button data-a="setmode" data-p="' + m[0] + '" class="' + (s.mode === m[0] ? 'on' : '') + '"><b>' + m[1] + '</b><small>' + m[2] + '</small></button>').join('') + '</div></div>';
  if (s.mode === 'custom') {
    const types = Object.keys(TYPES).filter(k => !TYPES[k].special && !TYPES[k].fam);
    h += '<div class="formrow"><label>カスタムスタートの条件</label>' +
      eGrp('c-co', '表の顔', '会社と役職', eTxt('会社の名前', 'coName', 12, 'S') + eTxt('部署', 'dept', 24, 'S', true) + eSel('役職', 'corank', O_IDX(CO_RANK), true, 'S') + eNum('社内評価', 'ev', 10, 95, 'S')) +
      eGrp('c-bp', '裏の顔', '別班での立場と資金', eSel('役職', 'bprank', O_IDX(BP_RANK), true, 'S') + eNum('別班の信頼', 'trust', 10, 95, 'S') + eNum('工作資金（万円）', 'funds', 0, 3000, 'S') + eChk('装備を全て持って始める', 'gear', 'S')) +
      eGrp('c-sk', '技能', '1〜10。経歴の補正は付かない', eSkills('sk', 'S')) +
      eGrp('c-tm', '班員', '最初からいる顔ぶれ', TEAM_DEF.map(t => eChk(t.n + '（' + t.role + '）', 'team.' + t.id, 'S')).join('')) +
      eGrp('c-org', '敵対組織', '活動力 0〜6。0にすると登場しない', eNum('国家脅威度の初期値', 'threat', 0, 90, 'S') + Object.keys(ORGS).filter(k => !ORGS[k].hidden && (ORGS[k].ch || 1) === 1).map(k => eNum(ORGS[k].n, 'orgs.' + k, 0, 6, 'S')).join('')) +
      eGrp('c-rule', '規則', '案件の出方と難しさ', eSel('候補の数', 'nCand', [[3, '3つ'], [4, '4つ'], [5, '5つ']], true, 'S') + eSel('同時に抱える案件の上限', 'maxActive', [[1, '1件'], [2, '2件'], [3, '3件'], [4, '4件'], [5, '5件']], true, 'S') +
        eSel('案件の出る間隔', 'pace', C_PACE.map((x, i) => [i, x[2]]), true, 'S') + eSel('決行までの期限', 'span', C_SPAN.map((x, i) => [i, x[1]]), true, 'S') + eSel('手がかりの難しさ', 'diff', C_DIFF.map((x, i) => [i, x[1]]), true, 'S') +
        eSel('始める章', 'ch', [1, 2, 3, 4, 5, 6].map(n => [n, '第' + KAN[n] + '章　' + (n === 1 ? ORGS.gento.n : CHAPTERS[n].n)]), true, 'S') + eSel('最初の案件', 'first', [['', 'おまかせ']].concat(types.map(k => [k, TYPES[k].n])), false, 'S') + eChk('幻燈をめぐる物語を進める', 'story', 'S') + eChk('司令からの特命が届く', 'missions', 'S')) + '</div>';
  }
  return h + '<button class="btn pri" data-a="start">着任する</button> <button class="lnk" data-a="totitle">戻る</button></div>';
}
A.setmode = p => { UI.setup.mode = p; render(); };
A.start = () => {
  const s = UI.setup; const cl = x => String(x || '').replace(/[<>]/g, '').trim(); const o = { name: cl(s.name) || '真壁 遼', code: cl(s.code) || '鴉', bg: s.bg, hard: s.mode === 'hard' };
  if (s.mode === 'custom') o.custom = s.c;
  newGame(o);
  const c = G.cases[0]; Q.length = 0;
  Q.push({ t: '二つの名刺', cls: 'ura', h: '<p>' + esc(G.name) + '。' + esc(coN()) + '、' + esc(G.ed.co.dept) + 'の' + CO_RANK[G.co.rank] + '。同僚の誰もが、あなたをそう知っている。</p><p>もう一つの名は「' + esc(G.code) + '」。陸上自衛隊の、存在しないことになっている部隊、<b>別班</b>の一員だ。</p><p>昼は商社員として働き、その合間と夜に、この国に向けられた脅威を事が起きる前に潰す。どちらの顔が欠けても、任務は続けられない。</p>' });
  Q.push({ t: '一日の使い方', cls: 'omote', h: '<p>一日は<b>午前・午後・夜・深夜</b>の4つの時間帯。行動を一つ選ぶたびに時間が進む。</p><p>平日の午前と午後は勤務時間。課長から回ってくる業務と商談をこなさなければ、評価が落ちる。会社を抜けて動けば疑われる。任せられる仕事は班員と後輩に任せ、自分は夜と休日に動くのが基本になる。</p><p>眠らなければ体力は戻らない。詳しい説明は「記録」の「手引き」にある。</p>' });
  if (c) Q.push({ t: '最初の案件', cls: 'ura', h: '<p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p><p>' + c.brief + '</p><p>推定される決行時期：' + estTxt(c) + '</p><p class="hint">画面の下の「案件」を開き、まず<b>端緒の裏取り</b>から始める。班員に任せれば、あなたは会社の仕事を続けられる。</p>' });
  Q.push({ t: '深く調べ、広く手を回す', cls: 'ura', h: '<p>案件の画面には、計画の進み具合を示す<b>兆候</b>と、偽情報や陽動を見抜く<b>分析を深める</b>がある。</p><p>「班」には、関係機関への<b>伝手</b>と、私生活の<b>掟</b>。「記録」の「組織」からは<b>相関図</b>が開け、中枢の人物を狙える。</p><p class="hint">下敷きにした現実の資料は、「記録」の「資料」にまとめてある。</p>' });
  UI.screen = 'game'; UI.tab = 'act'; UI.caseId = null; UI.orgK = null; UI.coTab = 'sum'; save(); render(); scrollTo(0, 0); flush();
};

/* =========================================================
   編集
   ========================================================= */
function vEdit() {
  const tb = UI.edTab, co = G.co, bp = G.bp;
  let h = '<p class="hint" style="margin-bottom:8px">進行中の数値や名前を、その場で書き換えられる。書き換えた内容はすぐに保存される。</p><div class="seg six">' + [['me', '自分'], ['co', '会社'], ['bp', '別班'], ['org', '敵'], ['case', '案件'], ['rule', '規則']].map(x => '<button data-a="edtab" data-p="' + x[0] + '" class="' + (tb === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>';
  if (tb === 'me') {
    h += eTxt('表の名前', 'name', 12) + eTxt('裏の名前', 'code', 8) + eNum('体力', 'st.sta', 1, 100) + eNum('ストレス', 'st.str', 0, 99) + eNum('露見度', 'st.exp', 0, 99) + eNum('社内の疑念', 'st.sus', 0, 99) +
      '<h2 class="h3">技能</h2>' + eSkills('sk') + '<h2 class="h3">掟</h2>' + Object.keys(RULES).map(k => eChk(RULES[k].n, 'rules.' + k)).join('');
  } else if (tb === 'co') {
    h += eTxt('会社の名前', 'ed.co.name', 12) + eTxt('部署', 'ed.co.dept', 24, '', true) + eSel('役職', 'co.rank', O_IDX(CO_RANK), true) + eNum('社内評価', 'co.ev', 1, 100) + eNum('今月の成約（百万円）', 'co.sales', 0, 9999) + eNum('月の目標（百万円）', 'co.target', 10, 9999) + eNum('有給休暇の残り', 'co.leave', 0, 40) + eNum(esc(colS('hayama')) + 'の仕事の腕', 'co.hay.lv', 1, 5);
    h += '<h2 class="h3">同僚</h2>' + Object.keys(COLLEAGUES).map(k => eGrp('col-' + k, colN(k), '関係 ' + co.rel[k], eTxt('名前', 'ed.col.' + k + '.n', 14) + eTxt('人物', 'ed.col.' + k + '.d', 60, '', true) + eNum('関係', 'co.rel.' + k, 0, 100))).join('');
    h += '<h2 class="h3">商談</h2>' + co.deals.map((d, i) => { const b = 'co.deals.' + i + '.'; return eGrp('deal-' + d.id, d.n, d.cl, eTxt('商材', b + 'n', 20, '', true) + eTxt('取引先', b + 'cl', 16) + eSel('場所', b + 'city', O_CITY()) + eSel('分野', b + 'tag', O_TAG()) + eNum('金額（百万円）', b + 'amt', 10, 9999) + eSel('段階', b + 'stg', O_IDX(STG), true) + eXNum('期限まで（日）', 'dealdl', d.id, d.dl - G.day, 1, 365) +
      eSel('与信（相手の危うさ）', b + 'risk', O_IDX(RISK_N), true) + eChk('与信調査を済ませた', b + 'cr') + eSel('支払条件', b + 'terms', O_IDX(TERMS_N), true) + eSel('背後にいる組織', b + 'front', [['', 'なし']].concat(O_ORG())) + eChk('背後の組織に気づいている', b + 'fk') + eChk('稟議の決裁が下りている', b + 'ringi') + eChk('該非判定が要る輸出', b + 'ctl') + eChk('該非判定を済ませた', b + 'exp') + '<div class="rb">' + btn('edDel', 'deal|' + d.id, 'この商談を消す', '', false, 'danger') + '</div>'); }).join('') + '<div class="rb">' + btn('edAdd', 'deal', '商談を追加する') + '</div>';
    h += '<h2 class="h3">業務</h2>' + co.tasks.map(t => eGrp('task-' + t.id, taskDef(t).n, t.deal ? '商談に必要' : 'あと' + (t.dl - G.day) + '日', (t.deal ? '' : eXNum('期限まで（日）', 'taskdl', t.id, t.dl - G.day, 0, 365)) + '<div class="rb">' + btn('edDel', 'task|' + t.id, 'この業務を消す', '', false, 'danger') + '</div>')).join('') + '<div class="rb">' + btn('edAdd', 'task', '業務を追加する') + '</div>';
    h += '<h2 class="h3">取引先</h2>' + co.clients.map((c, i) => { const b = 'co.clients.' + i + '.'; return eGrp('cl-' + c.id, c.n, '関係 ' + c.rel, eTxt('名前', b + 'n', 16) + eSel('場所', b + 'city', O_CITY()) + eSel('分野', b + 'tag', O_TAG()) + eNum('関係', b + 'rel', 0, 100) + eNum('取引の回数', b + 'cnt', 0, 99) + eSel('与信（相手の危うさ）', b + 'risk', O_IDX(RISK_N), true) + eChk('与信調査を済ませた', b + 'cr') + eSel('背後にいる組織', b + 'front', [['', 'なし']].concat(O_ORG())) + eChk('背後の組織に気づいている', b + 'fk') + '<div class="rb">' + btn('edDel', 'client|' + c.id, 'この取引先を消す', '', false, 'danger') + '</div>'); }).join('') + '<div class="rb">' + btn('edAdd', 'client', '取引先を追加する') + '</div>';
    h += '<h2 class="h3">出資先</h2>' + co.invs.map((x, i) => eGrp('inv-' + x.id, INV_POOL[x.i].n, '健全度 ' + x.hp, eNum('健全度', 'co.invs.' + i + '.hp', 0, 100) + '<div class="rb">' + btn('edDel', 'inv|' + x.id, 'この出資先を消す', '', false, 'danger') + '</div>')).join('') + '<div class="rb">' + btn('edAdd', 'inv', '出資先を追加する') + '</div>';
    h += '<h2 class="h3">仕事で得た伝手<small>残りの日数。0で無し</small></h2>' + Object.keys(TAGS).filter(k => k !== 'under').map(k => eXNum(TAGS[k], 'acc', k, Math.max(0, (co.acc[k] || 0) - G.day), 0, 365)).join('');
  } else if (tb === 'bp') {
    h += eSel('役職', 'bp.rank', O_IDX(BP_RANK), true) + eNum('別班の信頼', 'bp.trust', 1, 100) + eNum('工作資金（万円）', 'bp.funds', 0, 99999) + eNum('傍受の承認枠', 'bp.warrants', 0, 20) + eChk('安全拠点がある', 'bp.safe') + eTxt('司令の名前', 'ed.shirei', 8);
    h += '<h2 class="h3">班員</h2>' + TEAM_DEF.map(t => { const i = G.team.findIndex(m => m.id === t.id), e = G.ed.team[t.id]; return eGrp('tm-' + t.id, e.n, i >= 0 ? e.role : '班にいない', eXChk('班にいる', 'member', t.id, i >= 0) + eTxt('名前', 'ed.team.' + t.id + '.n', 12) + eTxt('役割', 'ed.team.' + t.id + '.role', 12) + eTxt('人物', 'ed.team.' + t.id + '.d', 60, '', true) + (i >= 0 ? eNum('疲労', 'team.' + i + '.fat', 0, 100) + eNum('負傷の残り日数', 'team.' + i + '.inj', 0, 30) + eNum('絆', 'team.' + i + '.bond', 0, 3) + '<h4>技能</h4>' + Object.keys(SKN).map(k => eNum(SKN[k], 'team.' + i + '.sk.' + k, 1, 9)).join('') : '')); }).join('');
    h += '<h2 class="h3">伝手</h2>' + Object.keys(bp.contacts).map(k => eGrp('con-' + k, conName(k), CONTACTS[k].org, eNum('関係', 'bp.contacts.' + k + '.rel', 0, 100) + eNum('貸し（マイナスは借り）', 'bp.contacts.' + k + '.fav', -2, 5))).join('');
    h += '<h2 class="h3">装備</h2>' + GEAR.map(g => eXChk(g.n, 'gear', g.id, !!G.gear[g.id])).join('');
    h += '<h2 class="h3">協力者と候補</h2>' + G.assets.map((a, i) => { const b = 'assets.' + i + '.'; return eGrp('as-' + a.id, a.stage === 3 ? '「' + a.code + '」' : a.job, a.stage === 3 ? '運用中' : '候補', eXChk('運用中の協力者にする', 'astage', a.id, a.stage === 3) + (a.stage === 3 ? eTxt('呼び名', b + 'code', 8) : '') + eTxt('職業', b + 'job', 20, '', true) + eSel('分野', b + 'tag', O_TAG()) + eSel('動機', b + 'mot', Object.keys(MICE).map(k => [k, MICE[k]])) + eSel('効く近づき方', b + 'resp', Object.keys(RAS).map(k => [k, RAS[k].p])) + eSel('情報源としての信頼性', b + 'relb', ['A', 'B', 'C', 'D', 'E'].map(k => [k, k + '　' + SRC_NAME[k]])) + eNum('関係', b + 'rel', 0, 100) + eNum('露見の危険', b + 'risk', 0, 99) + eChk('敵が送り込んだ人間', b + 'double') + eChk('不審な点に気づいている', b + 'odd') + '<div class="rb">' + btn('edDel', 'asset|' + a.id, 'この人物を消す', '', false, 'danger') + '</div>'); }).join('') + '<div class="rb">' + btn('edAdd', 'asset', '協力者の候補を追加する') + '</div>';
    h += '<h2 class="h3">特命</h2>' + bp.missions.map(m => eGrp('mis-' + m.id, MISSIONS[m.k].n, 'あと' + (m.dl - G.day) + '日', eXNum('期限まで（日）', 'misdl', m.id, m.dl - G.day, 0, 365) + '<div class="rb">' + btn('edDel', 'mis|' + m.id, 'この特命を消す', '', false, 'danger') + '</div>')).join('') + '<div class="rb">' + btn('edAdd', 'mis', '特命を追加する') + '</div>';
  } else if (tb === 'org') {
    h += eNum('国家脅威度', 'threat', 0, 99) + '<h2 class="h3">章</h2><p class="hint">いまは' + esc(chapTitle(chNow())) + '。章を進めると、新しい相手、班員、地域が加わる。</p>' + (chNow() < CH_MAX ? '<div class="rb">' + btn('edAdd', 'chapter', '次の章を始める') + '</div>' : '') + '<h2 class="h3">敵対組織<small>活動力0で無力化</small></h2>' + Object.keys(ORGS).filter(orgOn).map(k => { const b = 'ed.orgs.' + k + '.'; return eGrp('org-' + k, orgN(k), ORGS[k].hidden ? '物語の黒幕' : '活動力 ' + G.orgs[k].str, eTxt('名前', b + 'n', 20, '', true) + eTxt('種別', b + 'kind', 16) + eTxt('説明', b + 'd', 90, '', true) + (ORGS[k].hidden ? '' : eXNum('活動力', 'orgstr', k, G.orgs[k].str, 0, 6) + eNum('解明度', 'orgs.' + k + '.know', 0, 99) + '<h4>相関図</h4>' + netOf(k).map((nd, i) => eSel(NET_ROLES[nd.r].n + '「' + nd.n + '」', 'orgs.' + k + '.net.' + i + '.st', [[0, '不明'], [1, '存在を把握'], [2, '身元を特定']], true) + eChk(NET_ROLES[nd.r].n + 'を押さえた', 'orgs.' + k + '.net.' + i + '.out')).join(''))); }).join('');
  } else if (tb === 'case') {
    const act = G.cases.map((c, i) => ({ c, i })).filter(x => x.c.st === 'active');
    if (!act.length) h += '<p class="empty">進行中の案件はない。</p>';
    h += act.map(x => {
      const c = x.c, b = 'cases.' + x.i + '.', show = UI.edShow[c.id];
      return eGrp('case-' + c.id, '「' + c.op + '」', TYPES[c.type].n, eTxt('作戦名', b + 'op', 10) + eNum('重さ（1〜5）', b + 'sev', 1, 5) + eXNum('決行日まで（日）', 'casedl', c.id, c.dl - G.day, 1, 365) + eNum('証拠', b + 'ev', 0, 99) + eChk('制圧作戦の承認がある', b + 'auth') +
        '<h4>実行役の候補</h4>' + c.sus.map((s, j) => eTxt('候補 ' + (j + 1), b + 'sus.' + j + '.n', 16)).join('') + '<h4>標的の候補</h4>' + c.tg.map((s, j) => eTxt('候補 ' + (j + 1), b + 'tg.' + j + '.n', 30, '', true)).join('') +
        (show ? '<h4>真相</h4>' + eSel('本当の実行役', b + 'who', c.sus.map((s, j) => [j, s.n]), true) + eSel('本当の標的', b + 'where', c.tg.map((s, j) => [j, s.n]), true) + eSel('陽動の標的', b + 'decoy.where', [[-1, 'なし']].concat(c.tg.map((s, j) => [j, s.n])), true) : '') +
        '<div class="rb">' + btn('edShow', c.id, show ? '真相を隠す' : '真相を表示する') + btn('edLeads', c.id, '手がかりを全て済みにする') + btn('edDel', 'case|' + c.id, 'この案件を消す', '', false, 'danger') + '</div>');
    }).join('') + '<div class="rb">' + btn('edAdd', 'case', '案件を追加する') + '</div>';
  } else {
    h += eSel('候補の数（新しい案件から）', 'cfg.nCand', [[3, '3つ'], [4, '4つ'], [5, '5つ']], true) + eSel('同時に抱える案件の上限', 'cfg.maxActive', [[1, '1件'], [2, '2件'], [3, '3件'], [4, '4件'], [5, '5件']], true) + eNum('案件の間隔 最短（日）', 'cfg.paceLo', 1, 30) + eNum('案件の間隔 最長（日）', 'cfg.paceHi', 1, 30) +
      eSel('決行までの期限', 'cfg.spanAdj', [[6, '6日延びる'], [4, '4日延びる'], [2, '2日延びる'], [0, '標準'], [-2, '2日縮む'], [-4, '4日縮む']], true) + eSel('手がかりの難しさ', 'cfg.diffAdj', [[-2, 'とても易しい'], [-1, '易しい'], [0, '標準'], [1, '難しい'], [2, '至難']], true) +
      eSel('週ごとの脅威の上がり方', 'cfg.ambAdj', [[-2, 'とても緩やか'], [-1, '緩やか'], [0, '標準'], [1, '速い'], [2, 'とても速い']], true) + eNum('阻止に失敗したときの上乗せ', 'cfg.failAdj', 0, 10) + eNum('週明けに下がる社内評価', 'cfg.evDecay', 0, 15) + eChk('幻燈をめぐる物語を進める', 'cfg.story') + eChk('司令からの特命が届く', 'cfg.missions') +
      '<p class="hint" style="margin-top:10px">次の案件が出る日：' + fmtDate(Math.max(G.day + 1, G.nextCase)) + '</p><div class="rb">' + btn('edNow', null, '次の案件を明日出す') + btn('edHeal', null, '全員の疲労と負傷を消す') + '</div>';
  }
  return h;
}
A.edtab = p => { UI.edTab = p; render(); };
A.edShow = p => { UI.edShow[p] = !UI.edShow[p]; render(); };
A.edNow = () => { G.nextCase = G.day + 1; save(); render(); toast('明日、新しい案件が出る'); };
A.edHeal = () => { G.team.forEach(m => { m.fat = 0; m.inj = 0; }); G.st.sta = 100; G.st.str = 0; save(); render(); toast('回復した'); };
A.edLeads = p => { const c = caseById(p); if (!c) return; c.leads.forEach(l => { if (!l.done) { l.done = true; l.busy = null; if (!l.pick) l.y.forEach(cat => addIntel(c, cat, 'B', { raw: '編集で加えた資料' })); } }); G.team.forEach(m => { if (m.task && m.task.k === 'lead' && m.task.cid === c.id) m.task = null; }); G.assets.forEach(a => { if (a.task && a.task.cid === c.id) a.task = null; }); save(); render(); toast('手がかりを済みにした'); };
A.edDel = p => {
  const a = p.split('|'), k = a[0], id = +a[1];
  if (k === 'deal') { G.co.deals = G.co.deals.filter(x => x.id !== id); G.co.tasks = G.co.tasks.filter(t => t.deal !== id); }
  else if (k === 'task') { const t = G.co.tasks.find(x => x.id === id); if (t && t.by) G.co.hay.task = null; G.co.tasks = G.co.tasks.filter(x => x.id !== id); }
  else if (k === 'client') G.co.clients = G.co.clients.filter(x => x.id !== id);
  else if (k === 'inv') { G.co.invs = G.co.invs.filter(x => x.id !== id); G.co.tasks = G.co.tasks.filter(t => !(t.k === 'invcheck' && t.inv === id)); }
  else if (k === 'asset') { const x = assetById(id); if (x && x.task) { const c = caseById(x.task.cid); if (c) c.leads[x.task.li].busy = null; } G.assets = G.assets.filter(y => y.id !== id); G.bp.missions = G.bp.missions.filter(m => m.aid !== id); }
  else if (k === 'mis') G.bp.missions = G.bp.missions.filter(x => x.id !== id);
  else if (k === 'case') { G.team.forEach(m => { if (m.task && m.task.cid === id) m.task = null; }); G.assets.forEach(x => { if (x.task && x.task.cid === id) x.task = null; }); G.cases = G.cases.filter(x => x.id !== id); if (UI.caseId === id) UI.caseId = null; }
  save(); render(); toast('消した');
};
A.edAdd = p => {
  const done = () => { save(); render(); toast('追加した'); };
  if (p === 'deal') { G.co.deals.push(mkDeal()); done(); }
  else if (p === 'chapter') { jumpChapter(chNow() + 1); done(); }
  else if (p === 'client') { const g = pick(GOODS); G.co.clients.push({ id: ++G.co.clseq, n: pick(CLIENTS[g.tag].jp), city: 'jp', tag: g.tag, rel: 50, risk: 0, cr: true, cr2: false, front: null, fk: false, cnt: 1 }); done(); }
  else if (p === 'asset') { mkCand(pick(Object.keys(TAGS))); done(); }
  else if (p === 'inv') { const pool = INV_POOL.map((_, i) => i).filter(i => !G.co.invs.some(x => x.i === i)); if (pool.length) { invStart(pick(pool)); done(); } else toast('これ以上は出資できない'); }
  else if (p === 'task') modal({ t: '業務を追加する', cls: 'omote', h: '<p class="hint">加える業務を選ぶ。</p>', btns: TASKS.filter(t => !t.auto).map(t => ({ l: t.n + '<small>' + SKN[t.sk] + '　評価 +' + t.ev + '</small>', f: () => { addTask(t.k); done(); } })).concat([{ l: '戻る', c: 'lnk' }]) });
  else if (p === 'mis') modal({ t: '特命を追加する', cls: 'ura', h: '<p class="hint">加える特命を選ぶ。</p>', btns: Object.keys(MISSIONS).filter(k => !MISSIONS[k].asset).map(k => ({ l: MISSIONS[k].n, f: () => { addMission(k); done(); } })).concat([{ l: '戻る', c: 'lnk' }]) });
  else if (p === 'case') modal({
    t: '案件を追加する', cls: 'ura', h: '<p class="hint">脅威の種類を選ぶ。組織は、その種類を扱うものから自動で決まる。</p>',
    btns: Object.keys(TYPES).filter(k => !TYPES[k].fam).map(k => ({ l: TYPES[k].n, f: () => { let org = TYPES[k].fin > 1 ? CHAPTERS[TYPES[k].fin].org : 'gento'; if (!TYPES[k].special) { const ks = Object.keys(ORGS).filter(o => !ORGS[o].hidden && ORGS[o].types.includes(k)); const alive = ks.filter(o => G.orgs[o].str > 0); org = pick(alive.length ? alive : ks); } genCase({ type: TYPES[k].special ? k : varPick(k), org }); done(); } })).concat([{ l: '戻る', c: 'lnk' }])
  });
};

/* ---------- 起動 ---------- */
render();
