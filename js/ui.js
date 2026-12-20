'use strict';
/* 別班 ― 表と裏  画面 */

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const UI = { screen: 'title', tab: 'act', caseId: null, teamTab: 'team', recTab: 'log', setup: { name: '真壁 遼', code: '鴉', bg: 'ana', hard: false }, op: null, stamped: '' };
let MODAL = null;
const A = {};
const TYPE_MK = { bomb: '爆', assassin: '襲', cyber: '電', chem: '毒', tech: '技', smuggle: '密', kidnap: '拉', drone: '機', mole: '内', final: '終' };
const svg = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const IC = {
  act: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>'),
  case: svg('<path d="M3.5 7h6l2 2.2h9V19h-17z"/><path d="M3.5 11.5h17"/>'),
  team: svg('<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="8.2" r="2.3"/><path d="M16.2 13.2c2.4 0 3.9 1.5 4.4 4.3"/>'),
  co: svg('<path d="M5 20.5v-16h9v16M14 9.5h5v11M3.5 20.5h17M8 8h3M8 11.5h3M8 15h3"/>'),
  rec: svg('<path d="M5 4.5h11.5a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2z"/><path d="M5 17.5a2 2 0 0 1 2-2h11.5M9 8.5h6"/>')
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.p, b); }
});
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k; if (k) UI.setup[k] = e.target.value; });

function btn(a, p, t, sub, dis, cls) { return '<button class="btn ' + (cls || '') + '" data-a="' + a + '"' + (p != null ? ' data-p="' + p + '"' : '') + (dis ? ' disabled' : '') + '>' + t + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; }
function pips(n, total, cls) { let h = '<span class="pips ' + (cls || '') + '">'; for (let i = 0; i < total; i++) h += '<i' + (i < n ? ' class="on"' : '') + '></i>'; return h + '</span>'; }
function bar(v, max) { return '<span class="bar"><i style="width:' + clamp(v / max * 100, 0, 100) + '%"></i></span>'; }
function fmtS(v) { const r = Math.round(v * 10) / 10; return (r > 0 ? '+' : '') + r; }
function wkWarn() { return isWorkSlot() && !G.trip ? '<p class="warn-t">いまは勤務時間。自分で動くと、社内の疑念が上がり評価が下がる。</p>' : ''; }
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; el.className = 'show'; clearTimeout(toast.tm); toast.tm = setTimeout(() => { el.hidden = true; }, 2200); }

/* ---------- 通知 ---------- */
function modal(o) {
  MODAL = o; const el = $('#modal'); const cls = o.cls || '';
  const face = cls.includes('omote') ? 'omote' : cls.includes('ura') ? 'ura' : (UI.screen === 'game' ? faceNow() : 'ura');
  const prev = el.querySelector('.sheet'); const keep = o.keepScroll && prev ? prev.scrollTop : 0;
  el.hidden = false;
  el.innerHTML = '<div class="sheet ' + face + ' ' + (cls.includes('ok') ? 'ok' : cls.includes('ng') ? 'ng' : '') + '" role="dialog" aria-modal="true"><h2>' + (o.t || '') + '</h2><div class="mbody">' + o.h + '</div><div class="mbtns">' +
    (o.btns || [{ l: '確認', c: 'pri' }]).map((b, i) => '<button class="' + (b.c === 'lnk' ? 'lnk' : 'btn ' + (b.c || '')) + '" data-a="mb" data-p="' + i + '"' + (b.d ? ' disabled' : '') + '>' + b.l + '</button>').join('') + '</div></div>';
  if (!o.btns) MODAL.btns = [{ l: '確認', c: 'pri' }];
  if (keep) el.querySelector('.sheet').scrollTop = keep;
  document.body.classList.add('noscroll');
}
function closeModal() { MODAL = null; $('#modal').hidden = true; if (!S) document.body.classList.remove('noscroll'); }
A.mb = p => { const b = MODAL.btns[+p]; closeModal(); if (b.f) b.f(); if (!MODAL && !S) flush(); };
function flush() {
  if (MODAL || S) return;
  const q = Q.shift();
  if (!q) { if (G && G.over && UI.screen === 'game') { UI.screen = 'over'; render(); scrollTo(0, 0); } return; }
  if (q.ev) return showEvent(q.ev);
  if (q.ending) return showEnding();
  modal({ t: q.t, h: q.h, cls: q.cls });
}
function afterAction() { render(); flush(); }

function showEvent(id) {
  const e = EVENTS.find(x => x.id === id);
  const opts = e.o.map((o, i) => ({ o, i })).filter(x => !x.o.c || x.o.c());
  modal({
    t: '', cls: e.w === 'work' ? 'omote' : 'ura', h: '<p class="evt">' + e.t + '</p>',
    btns: opts.map(x => ({
      l: x.o.l + (x.o.ck ? '<small>' + SKN[x.o.ck[0]] + '　成功率 ' + selfPct(x.o.ck[0], x.o.ck[1], 0) + '%</small>' : ''),
      f: () => { const use = evResolve(id, x.i); Q.unshift(Q.pop()); if (use) endSlot('私用', 'rest'); else { checkOver(); save(); afterAction(); } }
    }))
  });
}
function showEnding() {
  const e = G.story.end, sc = scoreOf(), b = G.bp;
  const rk = sc >= 175 ? '甲' : sc >= 135 ? '乙' : sc >= 100 ? '丙' : '丁';
  const txt = e === 'win' ? '<p>その日、首都は何事もなく朝を迎えた。通勤電車は定刻に走り、誰も、何も知らない。</p><p>幻燈の灯りは消えた。影絵を映していた者の名は、どの記録にも残らない。あなたの名も同じだ。</p><p>月曜日。あなたはいつもの時間に出社し、大河内課長に見積書を出した。</p>'
    : e === 'part' ? '<p>計画は実行されたが、被害は抑えられた。報道は「不審な事案が相次いだ一日」と伝えた。</p><p>幻燈の中枢は姿を消した。灯りは、まだどこかで点いている。</p>'
      : '<p>その日は来てしまった。止められなかった。</p><p>それでも任務は終わらない。次を止めるために、あなたは明日も二つの顔で出勤する。</p>';
  modal({
    t: e === 'win' ? '幻燈は消えた' : e === 'part' ? '灯りは、まだどこかで' : 'その日は来てしまった', cls: 'ura ' + (e === 'win' ? 'ok' : 'ng'),
    h: txt + '<dl class="kv"><dt>総合評価</dt><dd><b>' + rk + '</b>（' + sc + '点）</dd><dt>制圧</dt><dd>' + b.won + ' 件</dd><dt>検挙</dt><dd>' + b.police + ' 件</dd><dt>未遂にとどめた</dt><dd>' + b.mitig + ' 件</dd><dt>防げなかった</dt><dd>' + b.lost + ' 件</dd><dt>表の役職</dt><dd>' + CO_RANK[G.co.rank] + '</dd><dt>裏の役職</dt><dd>' + BP_RANK[b.rank] + '</dd><dt>経過</dt><dd>' + (G.day + 1) + ' 日</dd></dl><p class="hint">このあとも任務は続けられる。</p>',
    btns: [{ l: '任務を続ける', c: 'pri' }]
  });
}

/* ---------- 現場 ---------- */
function showScene() {
  const el = $('#scene'); el.hidden = false; document.body.classList.add('noscroll');
  const gn = { 3: '完全な成功', 2: '成功', 1: '一部成功', 0: '失敗', '-1': '露見' };
  let h = '<div class="scn ura"><header><span class="sname">' + S.name + '</span><b>' + S.title + '</b></header><p class="pv">' + S.pv + '</p>' +
    '<div class="meters"><div><span>' + S.pl + '　' + S.prog + ' / ' + S.goal + '</span>' + pips(S.prog, S.goal) + '</div><div><span>' + S.dl + '　' + S.det + ' / ' + S.limit + '</span>' + pips(S.det, S.limit, 'd') + '</div></div>' +
    (S.sup.length ? '<p class="sup">支援：' + S.sup.map(id => mdef(id).n).join('、') + '（成功率が上がる）</p>' : '') +
    (S.last ? '<div class="last ' + (S.last.ok ? 'ok' : 'ng') + '"><small>' + S.last.label + '</small><p>' + S.last.txt + '</p></div>' : '');
  if (S.done) h += '<div class="fin ' + (S.grade >= 1 ? 'ok' : 'ng') + '"><h3>' + gn[S.grade] + '</h3><button class="btn pri" data-a="scEnd">結果を確認する</button></div>';
  else {
    const b = S.beats[S.r];
    h += '<div class="beat"><small>場面 ' + (S.r + 1) + ' / ' + S.beats.length + '</small><p>' + b.t + '</p></div><div class="opts">' +
      b.o.map((o, i) => '<button class="btn" data-a="sc" data-p="' + i + '">' + o[0] + '<small>' + SKN[o[1]] + '　' + (b.hide ? '相手の動機に合えば通る' : '成功率 ' + sceneOptPct(o) + '%') + '</small></button>').join('') +
      '</div><button class="lnk" data-a="scAbort">ここで切り上げる</button>';
  }
  el.innerHTML = h + '</div>'; el.scrollTop = 0;
}
function hideScene() { $('#scene').hidden = true; document.body.classList.remove('noscroll'); }
A.sc = p => sceneChoose(+p);
A.scAbort = () => sceneAbort();
A.scEnd = () => sceneEnd();

/* ---------- 描画 ---------- */
function faceNow() { if (UI.tab === 'co') return 'omote'; if (UI.tab === 'case' || UI.tab === 'team') return 'ura'; return G.slot < 2 ? 'omote' : 'ura'; }
function render() {
  const app = $('#app');
  if (UI.screen === 'title') { document.body.className = 'ura'; app.innerHTML = vTitle(); return; }
  if (UI.screen === 'setup') { document.body.className = 'omote'; app.innerHTML = vSetup(); return; }
  if (UI.screen === 'over') { document.body.className = 'ura'; app.innerHTML = vOver(); return; }
  const f = faceNow(); const ns = document.body.classList.contains('noscroll');
  document.body.className = f + (ns ? ' noscroll' : '');
  app.innerHTML = vHeader(f) + '<main class="view">' + ({ act: vAct, case: vCase, team: vTeam, co: vCo, rec: vRec })[UI.tab]() + '</main>' + vTabs();
}
function vTitle() {
  return '<div class="title"><div class="half omote"><div class="idc">' + CO.name + '株式会社<b>社員証</b>エネルギー・インフラ事業本部</div><p class="lead">昼は商社員として働き、夜は別班として動く。会社の仕事をこなしながら、この国に向けられた脅威を、事が起きる前に止める。</p></div>' +
    '<div class="half ura"><div class="menu">' + (hasSave() ? '<button class="btn pri" data-a="cont">続きから</button><button class="btn" data-a="newgame" style="text-align:center">最初から</button>' : '<button class="btn pri" data-a="newgame">任務を始める</button>') + '</div><p class="note">この作品はフィクションです。登場する人物・団体・国名・事件はすべて架空のものです。</p></div>' +
    '<div class="mark" aria-hidden="true"><span class="t1">別班</span><span class="t2">別班</span></div><h1 style="position:absolute;left:-9999px">別班 ― 表と裏</h1></div>';
}
function vSetup() {
  const s = UI.setup;
  return '<div class="setup"><h1>着任の届け</h1><p class="hint">あとから変えることはできない。</p>' +
    '<div class="formrow" style="margin-top:14px"><label for="in-name">表の名前（' + CO.name + 'の社員として）</label><input id="in-name" data-k="name" maxlength="12" value="' + esc(s.name) + '"></div>' +
    '<div class="formrow"><label for="in-code">裏の名前（別班での呼び名）</label><input id="in-code" data-k="code" maxlength="8" value="' + esc(s.code) + '"></div>' +
    '<div class="formrow"><label>別班に来る前の経歴</label><div class="choice">' + BACKGROUNDS.map(b => '<button data-a="setbg" data-p="' + b.id + '" class="' + (s.bg === b.id ? 'on' : '') + '"><b>' + b.n + '</b><small>' + b.d + '　' + Object.keys(b.sk).map(k => SKN[k] + '+' + b.sk[k]).join('　') + '</small></button>').join('') + '</div></div>' +
    '<div class="formrow"><label>難しさ</label><div class="choice two"><button data-a="sethard" data-p="0" class="' + (!s.hard ? 'on' : '') + '"><b>標準</b><small>候補は3つ</small></button><button data-a="sethard" data-p="1" class="' + (s.hard ? 'on' : '') + '"><b>熟練</b><small>候補は4つ。期限が短い</small></button></div></div>' +
    '<button class="btn pri" data-a="start">着任する</button> <button class="lnk" data-a="totitle">戻る</button></div>';
}
function gauge(label, v, bad) {
  const cls = bad ? (v >= 75 ? 'crit' : v >= 50 ? 'warn' : '') : (v < 25 ? 'crit' : v < 45 ? 'warn' : '');
  return '<div class="g ' + cls + '">' + label + '<b>' + Math.round(v) + '</b>' + bar(v, 100) + '</div>';
}
function vHeader(f) {
  const s = G.st;
  return '<header class="hd"><div class="faces"><div class="face omote ' + (f === 'omote' ? 'on' : '') + '"><span class="fk">表</span><span class="fn">' + CO.name + '　' + CO_RANK[G.co.rank] + '</span><span class="fv">評価 <b>' + Math.round(G.co.ev) + '</b></span></div>' +
    '<div class="face ura ' + (f === 'ura' ? 'on' : '') + '"><span class="fk">裏</span><span class="fn">別班　' + BP_RANK[G.bp.rank] + '</span><span class="fv">信頼 <b>' + Math.round(G.bp.trust) + '</b></span></div></div>' +
    '<div class="when"><b>' + fmtDateW(G.day) + '</b><span class="slot">' + SLOTN[G.slot] + '</span>' + (G.trip ? '<span class="chip">' + CITIES[G.trip.city] + 'に出張中</span>' : '') + '<span class="dayn">' + (G.day + 1) + '日目</span></div>' +
    '<div class="gs">' + gauge('体力', s.sta, false) + gauge('ストレス', s.str, true) + gauge('露見度', s.exp, true) + gauge('疑念', s.sus, true) + gauge('脅威度', G.threat, true) + '</div></header>';
}
function vTabs() {
  const n = activeCases().length; const hot = activeCases().some(c => c.eLo - G.day <= 2);
  const t = [['act', '行動'], ['case', '案件'], ['team', '班'], ['co', '会社'], ['rec', '記録']];
  return '<nav class="tabs"><div>' + t.map(x => '<button data-a="tab" data-p="' + x[0] + '" class="' + (UI.tab === x[0] ? 'on' : '') + '">' + IC[x[0]] + x[1] + (x[0] === 'case' && n ? '<span class="bd">' + (hot ? '!' : n) + '</span>' : '') + '</button>').join('') + '</div></nav>';
}

/* ---- 行動 ---- */
function alertsList() {
  const a = [];
  activeCases().forEach(c => { const d = c.eLo - G.day; if (d <= 4) a.push({ t: '「' + c.op + '」の決行は、早ければ' + (d <= 0 ? '今日にも' : 'あと' + d + '日'), crit: d <= 2 }); });
  const gap = G.day - G.bp.lastC; if (gap >= 8) a.push({ t: '司令との連絡が' + gap + '日空いている', crit: gap >= 10 });
  G.assets.filter(x => x.stage === 3).forEach(x => { const g = G.day - x.lastMeet; if (g >= 8) a.push({ t: '協力者「' + x.code + '」と' + g + '日会っていない', crit: g >= 10 }); });
  G.co.deals.forEach(d => { const r = d.dl - G.day; if (r <= 3) a.push({ t: '商談「' + d.n + '」の期限まであと' + r + '日', crit: r <= 1 }); });
  G.cases.forEach(c => { if (c.capt && c.capt >= G.day) a.push({ t: '「' + c.op + '」の実行役を聴取できる（あと' + (c.capt - G.day + 1) + '日）' }); });
  if (G.st.sta < 30) a.push({ t: '体力が尽きかけている。眠らなければ倒れる', crit: true });
  if (G.st.str >= 80) a.push({ t: 'ストレスが限界に近い。休まなければ動けなくなる', crit: true });
  const un = activeCases().reduce((n, c) => n + c.intel.filter(i => !i.an).length, 0); if (un) a.push({ t: '未分析の情報が' + un + '件ある' });
  return a;
}
function vToday() {
  const key = G.day + '-' + G.slot; const fresh = UI.stamped !== key; UI.stamped = key;
  return '<div class="card4">' + [0, 1, 2, 3].map(i => {
    const t = G.today[i], cur = i === G.slot, wk = !isWeekend(G.day) && i < 2 && !G.leaveToday;
    return '<div class="cell ' + (cur ? 'cur' : '') + '"><span class="ct">' + SLOTN[i] + (wk ? '<i>勤務</i>' : '') + '</span>' +
      (t ? '<span class="stamp s-' + t.f + (fresh && i === G.slot - 1 ? ' new' : '') + '">' + (t.f === 'omote' ? '勤' : t.f === 'ura' ? '秘' : '休') + '</span><span class="cl">' + t.l + '</span>' : cur ? '<span class="now">いま</span>' : '') + '</div>';
  }).join('') + '</div>';
}
function vAct() {
  const wk = isWorkSlot(), we = isWeekend(G.day), sl = G.slot; const al = alertsList();
  let h = vToday() + (al.length ? '<ul class="alerts">' + al.map(x => '<li class="' + (x.crit ? 'crit' : '') + '">' + x.t + '</li>').join('') + '</ul>' : '');
  h += '<section class="sec omote"><h2><span class="fk">表</span>' + CO.name + '<small>' + (G.trip ? CITIES[G.trip.city] + 'に出張中' : wk ? '勤務時間' : sl >= 2 ? '勤務時間外' : we ? '休日' : '休暇中') + '</small></h2>';
  if (sl < 2) {
    h += '<div class="acts">' + btn('work', null, G.trip ? '現地で報告をまとめる' : (we || G.leaveToday) ? '休日出勤して働く' : '通常業務をする', '評価が上がり、疑念が下がる') +
      btn('deals', null, '商談を進める', G.co.deals.length + '件が進行中', !G.co.deals.length) +
      (!G.trip && !we && !G.leaveToday ? btn('meeting', null, '会議と根回しに出る', '課長との関係、疑念が下がる') : '') +
      btn('newbiz', null, '新規開拓をする', '新しい商談を探す') +
      (!G.trip ? btn('trip', null, '出張に出る', '3日間、現地で動く') : '') +
      (wk && !G.trip ? btn('leave', null, '有給休暇を取る', '残り' + G.co.leave + '日。今日の勤務が自由になる', G.co.leave <= 0) : '') + '</div>';
  } else if (sl === 2 && !G.trip) h += '<div class="acts">' + btn('ot', null, '残業する', '評価が上がる。疲れる') + btn('party', null, '同僚と飲みに行く', '疑念が大きく下がる') + '</div>';
  else h += '<p class="empty">' + (G.trip ? '現地の夜。会社の目は届かない。' : 'この時間、会社に用はない。') + '</p>';
  h += '</section><section class="sec ura"><h2><span class="fk">裏</span>別班<small>' + (wk && !G.trip ? '勤務中に動けば疑われる' : '資金 ' + G.bp.funds + '万円') + '</small></h2><div class="acts">' +
    btn('tab', 'case', '案件に取り組む', activeCases().length + '件が進行中') +
    btn('contact', null, '司令と連絡を取る', '前回から' + (G.day - G.bp.lastC) + '日') +
    btn('sdr', null, '点検して尾行を切る', '露見度が下がる') +
    btn('goteam', 'asset', '協力者を作る・会う', '運用中 ' + G.assets.filter(a => a.stage === 3).length + '人') +
    btn('goteam', 'self', '訓練する', '自分の技能を伸ばす') +
    btn('goteam', 'gear', '装備を調達する', '時間は使わない') + '</div></section>' +
    '<section class="sec rest"><h2>休む</h2><div class="acts">' + btn('sleep', null, sl === 3 ? '朝まで眠る' : '仮眠を取る', sl === 3 ? '体力 +38' : '体力 +16') + btn('rest', null, '休養する', 'ストレス -15　体力 +12') + '</div></section>';
  return h;
}

/* ---- 案件 ---- */
function clsStamp(c) { return '<span class="cls">' + (c.sev >= 4 ? '機密' : c.sev === 3 ? '極秘' : '秘') + '</span>'; }
function vCase() {
  const c = UI.caseId ? caseById(UI.caseId) : null;
  if (c) return vCaseDetail(c);
  const act = activeCases(); const cl = G.cases.filter(x => x.st !== 'active').reverse();
  let h = '<div class="ph"><h1>案件</h1><small>傍受の承認枠 ' + G.bp.warrants + '件</small></div>';
  if (!act.length) h += '<p class="empty">進行中の案件はない。新しい端緒は、数日のうちに入ってくる。</p>';
  act.forEach(x => {
    const T = TYPES[x.type], d = x.eLo - G.day, done = x.leads.filter(l => l.done).length, un = x.intel.filter(i => !i.an).length;
    h += '<button class="case" data-a="opencase" data-p="' + x.id + '"><div class="c1">' + clsStamp(x) + '<b>「' + x.op + '」</b><span class="dl ' + (d <= 2 ? 'crit' : '') + '">早ければ<br><b>' + (d <= 0 ? '今日' : 'あと' + d + '日') + '</b></span></div>' +
      '<div class="c2">' + T.n + '　' + ORGS[x.org].n + (x.city ? '　' + CITIES[x.city] : '') + '</div>' +
      '<div class="c3"><span>手がかり ' + pips(done, x.leads.length) + '</span><span>証拠 ' + x.ev + '</span>' + (un ? '<span class="chip warn">未分析 ' + un + '</span>' : '') + (x.auth ? '<span class="chip">制圧の承認あり</span>' : '') + '</div></button>';
  });
  if (cl.length) {
    h += '<h2 class="h3">終結した案件</h2><ul class="closed">' + cl.map(x => '<li><span>「' + x.op + '」' + TYPES[x.type].n + '</span><span class="r ' + (x.st === 'won' || x.st === 'police' ? 'ok' : 'ng') + '">' + x.endTxt + '</span>' +
      (x.capt && x.capt >= G.day ? '<button class="btn" data-a="interro" data-p="' + x.id + '" style="min-height:40px;margin-top:4px">実行役を聴取する<small>あと' + (x.capt - G.day + 1) + '日。組織の解明が進む</small></button>' : '') + '</li>').join('') + '</ul>';
  }
  return h;
}
function vCands(c, cat) {
  const arr = cat === 'who' ? c.sus : c.tg; const s = tally(c, cat); const mx = Math.max.apply(null, s.map(Math.abs).concat([1])); const cf = confOf(s);
  const ttl = c.type === 'mole' ? (cat === 'who' ? '内通者の候補' : '漏洩経路の候補') : (cat === 'who' ? '実行役の候補' : '標的の候補');
  return '<h2 class="h3">' + ttl + '<small>確度　' + ['まだ判断できない', '低い', '中程度', '高い'][cf] + '</small></h2>' + arr.map((x, i) => {
    const v = s[i]; const def = c.intel.find(it => it.cat === cat && it.k === i && it.def);
    return '<div class="cand"><div class="cn"><b>' + x.n + '</b>' + (def ? '<span class="mk ' + (def.sign > 0 ? 'hit' : 'miss') + '">' + (def.sign > 0 ? '確認済み：クロ' : '確認済み：シロ') + '</span>' : '') + (cat === 'where' && c.guard === i ? '<span class="mk miss">警備強化を要請済み</span>' : '') + '</div>' +
      (x.d ? '<p>' + x.d + '</p>' : '') + '<div class="sc"><span class="scbar"><i class="' + (v < 0 ? 'n' : 'p') + '" style="width:' + (Math.abs(v) / mx * 100) + '%"></i></span><span class="scv">' + fmtS(v) + '</span></div></div>';
  }).join('');
}
function vCaseDetail(c) {
  const T = TYPES[c.type], known = c.leads[0].done, d = c.eLo - G.day, un = c.intel.filter(i => !i.an).length;
  let h = '<button class="back" data-a="opencase" data-p="0">‹ 案件の一覧へ</button><div class="ph">' + clsStamp(c) + '<h1>「' + c.op + '」</h1><small>' + c.code + '</small></div>' +
    '<dl class="kv"><dt>種別</dt><dd>' + T.n + '</dd><dt>組織</dt><dd>' + ORGS[c.org].n + '</dd><dt>証拠</dt><dd>' + c.ev + '　' + (c.auth ? '制圧の承認あり' : '制圧の承認なし') + '</dd></dl>' +
    '<p class="brief">' + c.brief + '</p>';
  if (c.st !== 'active') return h + '<p><b>' + c.endTxt + '</b>（' + fmtDate(c.endDay) + '）</p><p class="hint">実行役は' + c.sus[c.who].n + '、標的は' + c.tg[c.where].n + 'だった。</p>';
  h += '<div class="est"><small>推定される決行時期</small><div><b>' + estTxt(c) + '</b><span class="' + (d <= 2 ? 'crit' : '') + '">早ければ' + (d <= 0 ? '今日' : 'あと' + d + '日') + '</span></div></div>';
  if (known) h += vCands(c, 'who') + vCands(c, 'where') + '<p class="hint" style="margin-top:6px">数字は、分析済みの情報を信頼性で重みづけした集計。支持する情報は加点、否定する情報は減点。</p>';
  else h += '<p class="empty" style="margin-top:10px">実行役と標的の候補は、端緒の裏取りが済むと分かる。</p>';
  h += '<h2 class="h3">手がかり<small>押すと手段と実行者を選べる</small></h2><ul class="leads">' + c.leads.map(l => {
    const st = leadState(c, l); const arr = l.pick === 'sus' ? c.sus : c.tg;
    const sub = st === 'locked' ? (l.i > 0 && !c.leads[0].done ? '端緒の裏取りが先' : '他の手がかりを' + l.req + '件終えると着手できる') : st === 'busy' ? l.busy + 'が対応中' : st === 'done' ? '完了' : Object.keys(l.m).map(k => METHODS[k].n).join('、');
    const chips = (l.tag ? '<span class="chip">' + TAGS[l.tag] + '</span>' : '') + (l.abroad ? '<span class="chip">' + CITIES[l.abroad] + '</span>' : '') + (l.alert && st !== 'done' ? '<span class="chip warn">警戒 ' + l.alert + '</span>' : '');
    const inner = '<span class="ls">' + (st === 'done' ? '済' : st === 'busy' ? '進' : st === 'locked' ? '―' : '未') + '</span><span class="lb"><b>' + l.n + (l.pick && known ? '（' + l.picked.length + '/' + arr.length + '）' : '') + '</b><small>' + sub + '</small></span><span class="lc">' + chips + '</span>';
    return '<li>' + (st === 'open' ? '<button class="lead open" data-a="lead" data-p="' + c.id + '|' + l.i + '">' + inner + '</button>' : '<div class="lead ' + st + '">' + inner + '</div>') + '</li>';
  }).join('') + '</ul>';
  h += '<h2 class="h3">集めた情報<small>A〜E 情報源の信頼性　1〜5 内容の確かさ</small></h2>';
  if (un) h += btn('ana', c.id, '分析する', '未分析 ' + un + '件。内容と信頼性を確かめ、集計に反映する', false, 'pri') + '<div style="height:8px"></div>';
  if (!c.intel.length) h += '<p class="empty">まだ何もない。手がかりに取り組むと、ここに集まる。</p>';
  else h += '<ul class="intel">' + c.intel.slice().reverse().map(it => {
    if (!it.an) return '<li class="raw"><span class="rt">未分析</span><span>' + it.raw + '</span></li>';
    const lab = { when: '時期', proof: '証拠', who: c.type === 'mole' ? '人物' : '実行役', where: c.type === 'mole' ? '経路' : '標的' }[it.cat];
    return '<li class="' + (it.flag ? 'flag' : '') + '"><span class="rt" title="' + SRC_NAME[it.src] + '">' + it.src + it.cred + '</span><span><em>' + lab + '</em>' + it.text + (it.flag ? '<b class="fl">欺瞞の疑い</b>' : '') + '</span></li>';
  }).join('') + '</ul>';
  h += '<h2 class="h3">阻止する<small>決行日より前に動く</small></h2>';
  if (!known) h += '<p class="empty">端緒の裏取りが済むと、阻止の手段を選べる。</p>';
  else {
    const canDis = (c.leads[1].done || c.leads[4].done) && c.delayed < 2;
    h += '<div class="acts one">' + btn('op', c.id + '|raid', '別班で制圧する', c.auth ? '司令の承認あり。成果は最も大きいが、露見の危険がある' : '司令の承認がない。独断で動けば信頼を失う') +
      btn('op', c.id + '|police', '公安へ通報する', c.ev >= 7 ? '安全。証拠は足りている' : '証拠が足りない（' + c.ev + ' / 7）', c.ev < 7) +
      btn('op', c.id + '|guard', '警備強化を要請する', c.guard >= 0 ? '要請済み：' + c.tg[c.guard].n : '標的の読みが当たれば、決行されても被害を抑えられる') +
      btn('op', c.id + '|disrupt', '攪乱工作で時間を稼ぐ', canDis ? '決行を数日遅らせる' : c.delayed >= 2 ? 'これ以上は遅らせられない' : '資金か調達経路の手がかりが必要', !canDis) + '</div>';
  }
  return h;
}

/* ---- 班 ---- */
function memberStatus(m) {
  if (m.inj) return '負傷中（あと' + m.inj + '日）';
  const t = m.task; if (!t) return '待機中';
  if (t.k === 'lead') { const c = caseById(t.cid); return '「' + c.op + '」' + c.leads[t.li].n + '　あと' + t.left + '枠'; }
  if (t.k === 'train') return SKN[t.sk] + 'の訓練中　あと' + t.left + '枠';
  if (t.k === 'ana') return '「' + caseById(t.cid).op + '」を分析中　あと' + t.left + '枠';
  return '休養中　あと' + t.left + '枠';
}
function skLine(sk) { const mx = Math.max.apply(null, Object.values(sk)); return '<div class="sks">' + Object.keys(SKN).map(k => '<span class="' + (sk[k] === mx ? 'top' : '') + '">' + SKN[k] + '<b>' + sk[k] + '</b></span>').join('') + '</div>'; }
function vTeam() {
  const tb = UI.teamTab;
  let h = '<div class="ph"><h1>班</h1><small>工作資金 ' + G.bp.funds + '万円</small></div><div class="seg">' + [['team', '班員'], ['asset', '協力者'], ['gear', '装備'], ['self', '自分']].map(x => '<button data-a="teamtab" data-p="' + x[0] + '" class="' + (tb === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>';
  if (tb === 'team') {
    h += '<p class="hint" style="margin-bottom:10px">班員に任せた仕事は、あなたの時間を使わずに進む。待機中の班員は、あなたが現場に出るとき支援に付く。</p>';
    G.team.forEach(m => {
      const d = mdef(m.id); const idle = !m.task && !m.inj;
      h += '<div class="row"><div class="r1"><b>' + d.n + '</b><small>' + d.role + '</small><span class="st">' + memberStatus(m) + '</span></div><p>' + d.d + '</p>' + skLine(m.sk) +
        '<div class="mini"><span>疲労</span>' + bar(m.fat, 100) + '<span>' + m.fat + '</span></div><div class="rb">' +
        (idle ? btn('mrest', m.id, '休ませる') + btn('mtrain', m.id, '訓練させる') : m.task ? btn('mcancel', m.id, '任務を取り消す') : '') + '</div></div>';
    });
    const next = TEAM_DEF.find(t => !member(t.id));
    if (next) h += '<p class="empty">別班での役職が上がると、班員が増える。</p>';
  } else if (tb === 'asset') {
    const act = G.assets.filter(a => a.stage === 3), cand = G.assets.filter(a => a.stage !== 3);
    h += '<p class="hint" style="margin-bottom:10px">協力者は、自分の分野の手がかりを内側から探れる。発掘、評価、醸成、獲得の順に進める。</p><h2 class="h3" style="margin-top:0">運用中</h2>';
    if (!act.length) h += '<p class="empty">運用中の協力者はいない。</p>';
    act.forEach(a => {
      h += '<div class="row"><div class="r1"><b>「' + a.code + '」</b><small>' + a.job + '</small><span class="chip">' + TAGS[a.tag] + '</span></div><p>動機　' + MICE[a.mot] + '　／　信頼性　' + a.relb + '　／　最後の接触　' + (G.day - a.lastMeet) + '日前' + (a.task ? '　／　任務中' : '') + (a.odd ? '　／　<b>不審な点あり</b>' : '') + '</p>' +
        '<div class="mini"><span>関係</span>' + bar(a.rel, 100) + '<span>' + a.rel + '</span></div><div class="mini"><span>露見の危険</span>' + bar(a.risk, 100) + '<span>' + a.risk + '</span></div><div class="rb">' + btn('ameet', a.id, '会う') + btn('adismiss', a.id, '関係を切る') + '</div></div>';
    });
    h += '<h2 class="h3">候補</h2>';
    cand.forEach(a => {
      const mot = a.as === 2 ? MICE[a.mot] : a.as === 1 ? [a.mot, a.alt].sort().map(k => MICE[k]).join(' か ') : 'まだ見極めていない';
      h += '<div class="row"><div class="r1"><b>' + a.job + '</b><span class="chip">' + TAGS[a.tag] + '</span></div><p>動機　' + mot + (a.as === 2 ? '　／　信頼性　' + a.relb : '') + (a.odd ? '　／　<b>不審な点あり</b>' : '') + '</p>' +
        '<div class="mini"><span>関係</span>' + bar(a.rel, 100) + '<span>' + a.rel + '</span></div><div class="rb">' + btn('aassess', a.id, '評価する', '', a.as === 2) + btn('adevelop', a.id, '関係を深める') + btn('arecruit', a.id, '獲得を試みる') + btn('adismiss', a.id, '見送る') + '</div></div>';
    });
    h += btn('aspot', null, '協力者の候補を探す', 'この時間帯を使う。分野を選んで、近づけそうな人物を探す', cand.length >= 4, 'pri');
  } else if (tb === 'gear') {
    h += '<p class="hint" style="margin-bottom:10px">装備は班で共有する。調達に時間はかからない。</p>';
    GEAR.forEach(g => { const own = G.gear[g.id]; h += '<div class="row"><div class="r1"><b>' + g.n + '</b><span class="st">' + (own ? '保有' : g.cost + '万円') + '</span></div><p>' + g.d + '</p>' + (own ? '' : '<div class="rb">' + btn('buy', g.id, '調達する', '', G.bp.funds < g.cost) + '</div>') + '</div>'; });
  } else {
    const bg = BACKGROUNDS.find(b => b.id === G.bg);
    h += '<dl class="kv"><dt>表の名前</dt><dd>' + esc(G.name) + '（' + CO.name + '　' + CO_RANK[G.co.rank] + '）</dd><dt>裏の名前</dt><dd>「' + esc(G.code) + '」（別班　' + BP_RANK[G.bp.rank] + '）</dd><dt>経歴</dt><dd>' + bg.n + '</dd></dl><h2 class="h3">技能<small>使うほど伸びる。訓練は一つの時間帯を使う</small></h2>';
    Object.keys(SKN).forEach(k => { const need = 5 + G.sk[k] * 4; h += '<div class="skill"><span>' + SKN[k] + '</span><b class="lv">' + G.sk[k] + '</b><span><small>' + SKD[k] + '</small>' + bar(G.sk[k] >= 10 ? 1 : G.xp[k], G.sk[k] >= 10 ? 1 : need) + '</span>' + btn('train', k, '訓練', '', G.sk[k] >= 10) + '</div>'; });
  }
  return h;
}

/* ---- 会社 ---- */
function stageBar(d) { return '<div class="stage">' + STG.map((s, i) => '<i class="' + (i < d.stg ? 'on' : i === d.stg ? 'cur' : '') + '">' + s + '</i>').join('') + '</div>'; }
function vCo() {
  const co = G.co;
  let h = '<div class="ph"><h1>' + CO.name + '</h1><small>' + CO.dept + '</small></div><dl class="kv"><dt>役職</dt><dd>' + CO_RANK[co.rank] + '</dd><dt>社内評価</dt><dd>' + Math.round(co.ev) + '　<small>80以上で月末に昇進、0で解雇</small></dd><dt>今月の成約</dt><dd>' + co.sales + ' / 目標 ' + co.target + ' 百万円</dd><dt>有給休暇</dt><dd>残り ' + co.leave + ' 日</dd><dt>今週、席を外した回数</dt><dd>' + co.skipW + ' 回</dd></dl>';
  h += '<h2 class="h3">商談<small>' + (G.slot < 2 ? '昼の時間帯に進められる' : '夜は進められない') + '</small></h2>';
  if (!co.deals.length) h += '<p class="empty">進行中の商談はない。新規開拓をするか、週明けの引合いを待つ。</p>';
  co.deals.forEach(d => { const r = d.dl - G.day; h += '<div class="row"><div class="r1"><b>' + d.n + '</b><span class="st">' + d.amt + ' 百万円</span></div><p>' + d.cl + '（' + (d.city === 'jp' ? '国内' : CITIES[d.city]) + '）　期限 ' + fmtDate(d.dl) + '（あと' + r + '日）　成約すると' + TAGS[d.tag] + '分野の伝手ができる</p>' + stageBar(d) + '<div class="rb">' + btn('deal', d.id, '進める', '', G.slot >= 2) + '</div></div>'; });
  const acc = Object.keys(co.acc).filter(k => co.acc[k] >= G.day);
  h += '<h2 class="h3">仕事で得た伝手<small>その分野の手がかりの成功率 +12%</small></h2>' + (acc.length ? '<p>' + acc.map(k => '<span class="chip">' + TAGS[k] + '　あと' + (co.acc[k] - G.day) + '日</span>').join(' ') + '</p>' : '<p class="empty">いまは無い。商談を成約させると、その分野の内情に通じる。</p>');
  h += '<h2 class="h3">同僚<small>関係が良いほど、疑われにくい</small></h2>';
  Object.keys(COLLEAGUES).forEach(k => { h += '<div class="row"><div class="r1"><b>' + COLLEAGUES[k].n + '</b></div><p>' + COLLEAGUES[k].d + '</p><div class="mini"><span>関係</span>' + bar(co.rel[k], 100) + '<span>' + co.rel[k] + '</span></div></div>'; });
  return h;
}

/* ---- 記録 ---- */
function vRec() {
  const tb = UI.recTab;
  let h = '<div class="ph"><h1>記録</h1></div><div class="seg">' + [['log', '経過'], ['org', '組織'], ['gl', '用語'], ['how', '手引き'], ['set', '設定']].map(x => '<button data-a="rectab" data-p="' + x[0] + '" class="' + (tb === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>';
  if (tb === 'log') h += '<ul class="log">' + G.log.slice(0, 80).map(l => '<li class="' + l.k + '"><time>' + fmtDate(l.d) + ' ' + SLOTN[l.s] + '</time><span>' + l.t + '</span></li>').join('') + '</ul>';
  else if (tb === 'org') {
    Object.keys(ORGS).forEach(k => {
      const o = ORGS[k], s = G.orgs[k]; if (o.hidden && !G.story.a) return;
      h += '<div class="row"><div class="r1"><b>' + o.n + '</b><small>' + o.kind + '</small>' + (s.dead ? '<span class="st">無力化</span>' : '') + '</div><p>' + o.d + '</p>' +
        (o.hidden ? '' : '<div class="mini"><span>活動力</span>' + pips(s.str, 6, 'd') + '</div><div class="mini"><span>解明度</span>' + bar(s.know, 100) + '<span>' + s.know + '</span></div>') + '</div>';
    });
    h += '<p class="hint">阻止するたびに組織の活動力は落ち、解明度が上がる。確保した実行役を聴取すると、解明はさらに進む。解明度が60を超えた組織の案件は、候補が最初から分かる。</p>';
  } else if (tb === 'gl') h += '<dl class="gl">' + GLOSSARY.map(g => '<dt>' + g[0] + '</dt><dd>' + g[1] + '</dd>').join('') + '</dl>';
  else if (tb === 'how') h += '<dl class="gl">' + HOWTO.map(g => '<dt>' + g[0] + '</dt><dd>' + g[1] + '</dd>').join('') + '</dl>';
  else {
    const b = G.bp;
    h += '<dl class="kv"><dt>制圧</dt><dd>' + b.won + ' 件</dd><dt>検挙</dt><dd>' + b.police + ' 件</dd><dt>未遂にとどめた</dt><dd>' + b.mitig + ' 件</dd><dt>防げなかった</dt><dd>' + b.lost + ' 件</dd><dt>成約した商談</dt><dd>' + G.co.closed + ' 件</dd><dt>難しさ</dt><dd>' + (G.hard ? '熟練' : '標準') + '</dd></dl>' +
      '<p class="hint" style="margin:14px 0 8px">進行は、行動するたびにこの端末に自動で保存される。</p>' + btn('reset', null, '記録を消して最初からやり直す', '', false, 'danger') + '<p class="hint" style="margin-top:18px">この作品はフィクションです。登場する人物・団体・国名・事件はすべて架空のものです。</p>';
  }
  return h;
}
function vOver() {
  const m = {
    threat: ['この国は、守りきれなかった', 'ある朝、すべての局が同じ映像を流した。積み重なった見逃しが、取り返しのつかない一日になった。'],
    exp: ['正体を掴まれた', '自宅の前に、見知らぬ車が停まっていた。敵は、あなたの顔も名前も勤め先も知っている。別班はあなたの記録を消し、あなたは存在しなかったことになった。'],
    sus: ['表の顔を失った', '会議室に呼ばれた。人事部長と、見知らぬ男が二人。「君が勤務時間に何をしていたのか、説明してもらいたい」。商社員という顔がなければ、裏の仕事は続けられない。'],
    fired: ['解雇', '「君には、うちの仕事は向いていないようだ」。大河内課長は目を合わせなかった。社員証を返した瞬間、別班員としてのあなたも終わった。'],
    trust: ['別班からの除名', '司令からの連絡は、二度と来なかった。別班は、信頼できない者を抱えておかない。']
  }[G.over] || ['終幕', ''];
  const b = G.bp;
  return '<div class="over ura"><span class="cls">終幕</span><h1>' + m[0] + '</h1><p>' + m[1] + '</p><dl class="kv"><dt>経過</dt><dd>' + (G.day + 1) + ' 日（' + fmtDate(G.day) + '）</dd><dt>制圧</dt><dd>' + b.won + ' 件</dd><dt>検挙</dt><dd>' + b.police + ' 件</dd><dt>防げなかった</dt><dd>' + b.lost + ' 件</dd><dt>表の役職</dt><dd>' + CO_RANK[G.co.rank] + '</dd><dt>裏の役職</dt><dd>' + BP_RANK[b.rank] + '</dd></dl>' +
    '<button class="btn pri" data-a="restart">もう一度、最初から</button></div>';
}

/* =========================================================
   操作
   ========================================================= */
A.tab = p => { UI.tab = p; if (p === 'case') UI.caseId = null; render(); scrollTo(0, 0); };
A.goteam = p => { UI.tab = 'team'; UI.teamTab = p; render(); scrollTo(0, 0); };
A.teamtab = p => { UI.teamTab = p; render(); };
A.rectab = p => { UI.recTab = p; render(); };
A.opencase = p => { UI.caseId = +p || null; UI.tab = 'case'; render(); scrollTo(0, 0); };
A.newgame = () => { UI.screen = 'setup'; render(); scrollTo(0, 0); };
A.totitle = () => { UI.screen = 'title'; render(); };
A.cont = () => { if (!load()) return; UI.screen = G.over ? 'over' : 'game'; UI.tab = 'act'; render(); };
A.setbg = p => { UI.setup.bg = p; render(); };
A.sethard = p => { UI.setup.hard = p === '1'; render(); };
A.start = () => {
  const s = UI.setup; newGame({ name: (s.name || '').trim() || '真壁 遼', code: (s.code || '').trim() || '鴉', bg: s.bg, hard: s.hard });
  const c = G.cases[0];
  Q.length = 0;
  Q.push({ t: '二つの名刺', cls: 'ura', h: '<p>' + esc(G.name) + '。' + CO.name + '、' + CO.dept + 'の主任。入社八年目。同僚の誰もが、あなたをそう知っている。</p><p>もう一つの名は「' + esc(G.code) + '」。陸上自衛隊の、存在しないことになっている部隊、<b>別班</b>の一員だ。</p><p>昼は商社員として働き、その合間と夜に、この国に向けられた脅威を事が起きる前に潰す。どちらの顔が欠けても、任務は続けられない。</p>' });
  Q.push({ t: '一日の使い方', cls: 'omote', h: '<p>一日は<b>午前・午後・夜・深夜</b>の4つの時間帯。行動を一つ選ぶたびに時間が進む。</p><p>平日の午前と午後は勤務時間。会社を抜けて動けば疑われる。任せられる仕事は班員に任せ、自分は夜と休日に動くのが基本になる。</p><p>眠らなければ体力は戻らない。詳しい説明は「記録」の「手引き」にある。</p>' });
  Q.push({ t: '最初の案件', cls: 'ura', h: '<p class="stampline">作戦名「' + c.op + '」　' + c.code + '</p><p>' + c.brief + '</p><p>推定される決行時期：' + estTxt(c) + '</p><p class="hint">画面の下の「案件」を開き、まず<b>端緒の裏取り</b>から始める。班員に任せれば、あなたは会社の仕事を続けられる。</p>' });
  UI.screen = 'game'; UI.tab = 'act'; UI.caseId = null; save(); render(); scrollTo(0, 0); flush();
};
A.reset = () => modal({ t: '最初からやり直す', h: '<p>いまの記録は消える。元には戻せない。</p>', btns: [{ l: '記録を消してやり直す', c: 'danger', f: () => { wipeSave(); G = null; Q.length = 0; UI.screen = 'title'; render(); scrollTo(0, 0); } }, { l: 'やめる', c: 'lnk' }] });
A.restart = () => { wipeSave(); G = null; Q.length = 0; UI.screen = 'title'; render(); scrollTo(0, 0); };

/* 勤務時間や出張中の確認を挟む */
function guard(fn, o) {
  o = o || {};
  if (o.noTrip && G.trip) { modal({ t: '出張中はできない', h: '<p>いまは' + CITIES[G.trip.city] + 'にいる。これは帰国してからになる。</p>', btns: [{ l: '戻る' }] }); return; }
  if (isWorkSlot() && !G.trip) { modal({ t: '勤務時間中', cls: 'omote', h: '<p>いまは勤務時間。外回りを装って席を外すことになる。社内の疑念が上がり、評価が下がる。</p>', btns: [{ l: 'それでも実行する', c: 'pri', f: fn }, { l: 'やめる', c: 'lnk' }] }); return; }
  fn();
}

/* ---- 表 ---- */
A.work = () => actWork();
A.meeting = () => actMeeting();
A.ot = () => actOvertime();
A.party = () => actParty();
A.leave = () => modal({ t: '有給休暇を取る', cls: 'omote', h: '<p>今日の残りの勤務時間が自由になる。疑われずに動ける。残り ' + G.co.leave + ' 日。</p><p class="hint">同じ週に二度取ると、少し怪しまれる。</p>', btns: [{ l: '休暇を届け出る', c: 'pri', f: () => actLeave() }, { l: 'やめる', c: 'lnk' }] });
A.deals = () => {
  const ds = G.co.deals;
  modal({ t: '商談を進める', cls: 'omote', h: '<p class="hint">' + (G.trip ? CITIES[G.trip.city] + 'の商談は、現地にいる間は進めやすい（成功率 +15%）。' : '段階を一つ進めるごとに、一つの時間帯を使う。') + '</p>', btns: ds.map(d => ({ l: d.n + '<small>' + d.cl + '（' + (d.city === 'jp' ? '国内' : CITIES[d.city]) + '）　' + STG[d.stg] + 'の段階　あと' + (d.dl - G.day) + '日</small>', f: () => dealSheet(d.id) })).concat([{ l: '戻る', c: 'lnk' }]) });
};
A.deal = p => dealSheet(+p);
function dealSheet(id) {
  const d = G.co.deals.find(x => x.id === id); if (!d) return;
  modal({
    t: '商談：' + d.n, cls: 'omote',
    h: '<dl class="kv"><dt>相手</dt><dd>' + d.cl + '（' + (d.city === 'jp' ? '国内' : CITIES[d.city]) + '）</dd><dt>金額</dt><dd>' + Math.round(d.amt * d.mult) + ' 百万円</dd><dt>期限</dt><dd>' + fmtDate(d.dl) + '（あと' + (d.dl - G.day) + '日）</dd></dl>' + stageBar(d) + '<p class="hint" style="margin-top:8px">いまは「' + STG[d.stg] + '」の段階。どう進めるか。' + (G.co.bonus ? '（先方の内情を掴んでいる：成功率 +10%）' : '') + '</p>',
    btns: STG_O[d.stg].map((o, i) => ({ l: o[0] + '<small>' + SKN[o[1]] + '　成功率 ' + dealPct(d, o) + '%' + (o[3] > 1 ? '　成約額が増える' : o[3] < 1 ? '　成約額が減る' : '') + '</small>', f: () => actDeal(d.id, i) })).concat([{ l: '戻る', c: 'lnk' }])
  });
}
function caseCities() { const s = {}; activeCases().forEach(c => { if (c.city) s[c.city] = c.op; }); return s; }
A.newbiz = () => {
  const cc = caseCities();
  modal({ t: '新規開拓', cls: 'omote', h: '<p>どこで商談を探すか。海外の商談ができれば、その都市へ出張できる。</p>', btns: [{ l: '国内<small>対人　成功率 ' + selfPct('hu', 4, 0) + '%</small>', f: () => actNewBiz('jp') }].concat(Object.keys(CITIES).map(k => ({ l: CITIES[k] + '<small>語学　成功率 ' + selfPct('la', 4, 0) + '%' + (cc[k] ? '　「' + cc[k] + '」の手がかりがある' : '') + '</small>', f: () => actNewBiz(k) }))).concat([{ l: '戻る', c: 'lnk' }]) });
};
A.trip = () => {
  const cc = caseCities(); const cities = [...new Set(G.co.deals.map(d => d.city).filter(c => c !== 'jp').concat(G.co.rank >= 2 ? Object.keys(cc) : []))];
  if (!cities.length) return modal({ t: '出張に出る', cls: 'omote', h: '<p>出張の名目になる海外の商談がない。「新規開拓」で海外の引合いを作るか、課長から回ってくるのを待つ。</p>', btns: [{ l: '戻る' }] });
  modal({ t: '出張に出る', cls: 'omote', h: '<p>今日の残りは移動に使い、明日から3日間を現地で過ごす。その間、国内の現場には出られない。班員は国内で動き続ける。</p>', btns: cities.map(k => ({ l: CITIES[k] + (cc[k] ? '<small>「' + cc[k] + '」の手がかりがある</small>' : ''), f: () => actTrip(k) })).concat([{ l: 'やめる', c: 'lnk' }]) });
};

/* ---- 休 ---- */
A.sleep = () => guard(actSleep);
A.rest = () => guard(actRest);

/* ---- 裏 ---- */
A.sdr = () => guard(actSdr);
A.train = p => guard(() => actTrain(p));
A.buy = p => { actBuy(p); toast('調達した'); };
A.contact = () => {
  const gap = G.day - G.bp.lastC;
  modal({
    t: '司令と連絡を取る', cls: 'ura', h: '<p>前回の連絡から' + gap + '日。' + (G.day - G.bp.lastFund >= 7 ? '定期の工作資金を受け取れる。' : '次の工作資金は' + (7 - (G.day - G.bp.lastFund)) + '日後。') + '</p>' + wkWarn(),
    btns: [{ l: '対面で接触する<small>制圧作戦の承認が得られる。行き帰りの尾行に注意が要る</small>', d: !!G.trip, f: () => actContact('meet') },
      { l: 'デッドドロップで済ませる<small>安全。資金と傍受枠の補充だけ</small>', f: () => actContact('dd') }, { l: 'やめる', c: 'lnk' }]
  });
};
A.ana = p => {
  const c = caseById(p); const n = c.intel.filter(i => !i.an).length;
  modal({
    t: '分析', cls: 'ura', h: '<p>未分析の情報が ' + n + ' 件ある。分析すると内容と信頼性が分かり、候補の集計に反映される。偽の情報を見抜けることもある。</p>' + wkWarn(),
    btns: [{ l: '自分で分析する<small>この時間帯を使う。一度に' + (2 + Math.floor(G.sk.an / 2)) + '件まで</small>', f: () => actAnalyze(c.id) }]
      .concat(G.team.map(m => ({ l: mdef(m.id).n + 'に任せる<small>' + (m.inj ? '負傷中' : m.task ? '別の任務中' : '分析 ' + m.sk.an + '　2枠で終わる　一度に' + (2 + Math.floor(m.sk.an / 2)) + '件まで') + '</small>', d: !!m.task || m.inj > 0, f: () => { actMemberTask(m.id, 'ana', c.id); toast(mdef(m.id).n + 'に任せた'); } })))
      .concat([{ l: '戻る', c: 'lnk' }])
  });
};
A.interro = p => guard(() => actInterro(+p), { noTrip: true });

A.lead = p => { const a = p.split('|'); leadSheet(+a[0], +a[1], null); };
A.lpick = p => { const a = p.split('|'); leadSheet(+a[0], +a[1], +a[2]); };
function leadSheet(cid, li, pk) {
  const c = caseById(cid), l = c.leads[li]; const arr = l.pick === 'sus' ? c.sus : c.tg;
  if (l.pick && pk == null) {
    return modal({ t: l.n, cls: 'ura', h: '<p>' + l.d + '</p><div class="pickl">' + arr.map((x, i) => btn('lpick', cid + '|' + li + '|' + i, x.n, l.picked.includes(i) ? '確認済み' : '', l.picked.includes(i))).join('') + '</div>', btns: [{ l: '戻る', c: 'lnk' }] });
  }
  const here = G.trip && l.abroad === G.trip.city; const pks = pk == null ? '' : pk;
  let h = '<p>' + l.d + '</p>';
  if (pk != null) h += '<p>対象：<b>' + arr[pk].n + '</b></p>';
  if (l.alert) h += '<p class="warn-t">相手が警戒している（難度 +' + l.alert + '）</p>';
  if (expPen()) h += '<p class="warn-t">露見度が高く、相手はこちらの存在を前提に動いている（難度 +' + expPen() + '）</p>';
  if (accOk(l.tag)) h += '<p class="hint">商談で得た' + TAGS[l.tag] + '分野の伝手が使える（成功率 +12%）。</p>';
  if (l.abroad) h += '<p class="hint">この手がかりは' + CITIES[l.abroad] + 'にある。' + (here ? 'いま現地にいる。' : '自分で動くには出張が必要。班員の派遣には30万円と余分な日数がかかる。') + '</p>';
  if (isWorkSlot() && !G.trip) h += '<p class="warn-t">いまは勤務時間。自分で動くと社内の疑念が上がる。班員や協力者に任せれば、あなたの時間は使わない。</p>';
  Object.keys(l.m).forEach(k => {
    const M = METHODS[k]; const diff = l.m[k] + l.alert + expPen(); const noW = M.warrant && G.bp.warrants <= 0;
    h += '<div class="mth"><h3>' + M.n + '<small>難度 ' + diff + '　' + SKN[M.sk] + '</small></h3><p>' + M.d + (M.warrant ? '（承認枠 残り' + G.bp.warrants + '件）' : '') + '</p><div class="who">';
    if (k === 'asset') {
      const as = G.assets.filter(a => a.stage === 3 && a.tag === l.tag);
      if (!as.length) h += '</div><p class="hint">' + TAGS[l.tag] + '分野の協力者がいない。「班」の「協力者」から作れる。</p><div>';
      as.forEach(a => { h += btn('lgo', cid + '|' + li + '|asset|a:' + a.id + '|', '協力者「' + a.code + '」', a.task ? '別の件で動いている' : '成功率 ' + leadPct(c, l, 'asset', a) + '%　' + METHODS.asset.time + '枠', !!a.task); });
    } else {
      let dis = noW, sub;
      if (l.abroad && !here) { dis = true; sub = '現地にいない'; }
      else if (G.trip && !l.abroad && M.scene) { dis = true; sub = '出張中は国内の現場に出られない'; }
      else sub = M.scene ? '現場に出る。この時間帯を使う' : '成功率 ' + leadPct(c, l, k, 'self') + '%　この時間帯を使う';
      h += btn('lgo', cid + '|' + li + '|' + k + '|self|' + pks, '自分でやる', sub, dis);
      G.team.forEach(m => {
        let d2 = !!m.task || m.inj > 0 || noW; let s2 = m.inj ? '負傷中' : m.task ? '別の任務中' : '成功率 ' + leadPct(c, l, k, m) + '%　' + (M.time + (l.abroad ? 3 : 0)) + '枠' + (l.abroad ? '　派遣30万' : '');
        if (l.abroad && G.bp.funds < 30 && !d2) { d2 = true; s2 = '派遣費が足りない'; }
        h += btn('lgo', cid + '|' + li + '|' + k + '|m:' + m.id + '|' + pks, mdef(m.id).n, s2, d2);
      });
    }
    h += '</div></div>';
  });
  modal({ t: l.n, cls: 'ura', h, btns: [{ l: '戻る', c: 'lnk' }] });
}
A.lgo = p => {
  const a = p.split('|'); const cid = +a[0], li = +a[1], k = a[2], who = a[3], pk = a[4] === '' ? null : +a[4];
  closeModal();
  if (who === 'self') actLeadSelf(cid, li, k, pk);
  else if (who[0] === 'm') { actLeadMember(cid, li, k, who.slice(2), pk); toast(mdef(who.slice(2)).n + 'に任せた'); }
  else { actLeadAsset(cid, li, +who.slice(2)); toast('協力者に依頼した'); }
};

A.op = p => { const a = p.split('|'); UI.op = { cid: +a[0], k: a[1], w: -1, t: -1 }; opSheet(false); };
A.opw = p => { UI.op.w = +p; opSheet(true); };
A.opt = p => { UI.op.t = +p; opSheet(true); };
function opSheet(keep) {
  const o = UI.op, c = caseById(o.cid); const T = TYPES[c.type];
  if (o.k === 'disrupt') {
    const sk = G.sk.an >= G.sk.te ? 'an' : 'te';
    return modal({ t: '攪乱工作で時間を稼ぐ', cls: 'ura', h: '<p>掴んだ資金と物資の流れに細工をして、相手の準備を遅らせる。阻止にはならないが、決行を数日先へ延ばせる。</p><p class="hint">' + SKN[sk] + '　成功率 ' + selfPct(sk, 3 + c.sev - 2 + c.delayed * 2, G.gear.ws ? 8 : 0) + '%</p>' + wkWarn(), btns: [{ l: '実行する', c: 'pri', f: () => actDisrupt(c.id) }, { l: 'やめる', c: 'lnk' }] });
  }
  const needW = o.k !== 'guard'; const sw = tally(c, 'who'), st = tally(c, 'where');
  const name = { raid: '別班で制圧する', police: '公安へ通報する', guard: '警備強化を要請する' }[o.k];
  const desc = {
    raid: '実行の直前を押さえる。実行役と標的の読みが両方当たっていれば、準備の整った状態で踏み込める。片方だけなら難しくなり、両方外れれば空振りに終わる。',
    police: '集めた証拠を、出どころを伏せて公安に渡す。読みが両方当たっていれば、ほぼ確実に検挙される。別班が表に出ることはない。',
    guard: '標的とみた場所の警備を、非公式に強めさせる。読みが当たれば、決行されても被害は抑えられる。計画そのものは止まらない。'
  }[o.k];
  let h = '<p>' + desc + '</p>'; let block = '';
  if (needW) h += '<div class="pickl"><h3>' + (c.type === 'mole' ? '内通者は誰か' : '実行役は誰か') + '</h3>' + c.sus.map((x, i) => btn('opw', i, x.n, '分析の集計 ' + fmtS(sw[i]), false, o.w === i ? 'on' : '')).join('') + '</div>';
  h += '<div class="pickl"><h3>' + (c.type === 'mole' ? '漏洩の経路はどれか' : '標的はどこか') + '</h3>' + c.tg.map((x, i) => btn('opt', i, x.n, '分析の集計 ' + fmtS(st[i]), false, o.t === i ? 'on' : '')).join('') + '</div>';
  if (o.k === 'raid') {
    if (!c.auth) h += '<p class="warn-t">司令の承認がない。独断で動けば別班の信頼を失う（-6）。対面で司令と接触すれば、証拠5以上の案件は承認される。</p>';
    if (T.abroad && !(G.trip && G.trip.city === c.city)) block = CITIES[c.city] + 'に出張していなければ、現地で動けない。';
    else if (!T.abroad && G.trip) block = '出張中は国内で動けない。';
    if (block) h += '<p class="warn-t">' + block + '</p>';
    const sup = supporters(3); h += '<p class="hint">同行する班員：' + (sup.length ? sup.map(m => mdef(m.id).n).join('、') : 'なし（待機中の班員がいない）') + '</p>';
  }
  h += wkWarn();
  const ready = (!needW || o.w >= 0) && o.t >= 0 && !block;
  modal({ t: name, cls: 'ura', keepScroll: keep, h, btns: [{ l: '実行する<small>この時間帯を使う</small>', c: 'pri', d: !ready, f: () => { if (o.k === 'raid') actRaid(c.id, o.w, o.t); else if (o.k === 'police') actPolice(c.id, o.w, o.t); else actGuard(c.id, o.t); } }, { l: 'やめる', c: 'lnk' }] });
}

/* ---- 班員 ---- */
A.mrest = p => { actMemberTask(p, 'rest'); toast('休ませた'); };
A.mcancel = p => { actMemberCancel(p); toast('取り消した'); };
A.mtrain = p => {
  const m = member(p);
  modal({ t: mdef(p).n + 'を訓練させる', cls: 'ura', h: '<p>6枠（一日半）かけて、技能を一つ上げる。その間は他の仕事を任せられない。</p>', btns: Object.keys(SKN).map(k => ({ l: SKN[k] + '　' + m.sk[k] + ' → ' + Math.min(9, m.sk[k] + 1), d: m.sk[k] >= 9, f: () => { actMemberTask(p, 'train', k); toast('訓練を始めた'); } })).concat([{ l: '戻る', c: 'lnk' }]) });
};

/* ---- 協力者 ---- */
A.aspot = () => guard(() => {
  const need = {}; activeCases().forEach(c => c.leads.forEach(l => { if (l.tag && !l.done && l.m.asset) need[l.tag] = 1; }));
  modal({ t: '協力者の候補を探す', cls: 'ura', h: '<p>どの分野で探すか。その分野の手がかりを、協力者に探らせることができるようになる。</p><p class="hint">対人　成功率 ' + selfPct('hu', 4, 0) + '%</p>', btns: Object.keys(TAGS).map(k => ({ l: TAGS[k] + (need[k] ? '<small>進行中の案件に、この分野の手がかりがある</small>' : ''), f: () => actSpot(k) })).concat([{ l: 'やめる', c: 'lnk' }]) });
}, { noTrip: true });
A.aassess = p => guard(() => actAssess(+p), { noTrip: true });
A.adevelop = p => guard(() => actDevelop(+p), { noTrip: true });
A.arecruit = p => guard(() => {
  const a = assetById(+p);
  modal({ t: '獲得を試みる', cls: 'ura', h: '<p>' + a.job + 'に、協力を求める。</p><p>関係は ' + a.rel + '。' + (a.rel >= 70 ? '十分に深まっている。' : a.rel >= 50 ? '切り出せる程度には深まっている。' : '<b>まだ浅い。</b>断られる危険が高い。') + '</p><p>動機は' + (a.as === 2 ? '「' + MICE[a.mot] + '」と分かっている。' : a.as === 1 ? '二つまで絞れている。' : '<b>まだ見極めていない。</b>') + '</p>' + (a.odd ? '<p class="warn-t">この人物には不審な点がある。敵が送り込んだ人間かもしれない。</p>' : ''), btns: [{ l: '切り出す<small>この時間帯を使う</small>', c: 'pri', f: () => actRecruit(a.id) }, { l: 'まだ早い', c: 'lnk' }] });
}, { noTrip: true });
A.ameet = p => guard(() => actMeet(+p), { noTrip: true });
A.adismiss = p => { const a = assetById(+p); modal({ t: a.stage === 3 ? '協力者との関係を切る' : '候補を見送る', cls: 'ura', h: '<p>' + (a.stage === 3 ? '「' + a.code + '」との連絡を絶つ。元には戻せない。' : 'この人物への接近をやめる。') + '</p>', btns: [{ l: a.stage === 3 ? '関係を切る' : '見送る', c: 'danger', f: () => actDismiss(a.id) }, { l: 'やめる', c: 'lnk' }] }); };

/* ---------- 起動 ---------- */
render();
