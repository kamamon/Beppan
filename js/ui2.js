'use strict';
/* 別班 ― 表と裏  画面（行動、会社、特命） */

/* ---- 行動 ---- */
function vAct() {
  const wk = isWorkSlot(), we = isWeekend(G.day), sl = G.slot, co = G.co, al = alertsList();
  const office = !G.trip && !we && !G.leaveToday;
  const mine = co.tasks.filter(t => !t.by); const soon = mine.filter(t => !t.deal).map(t => t.dl - G.day); const near = soon.length ? Math.min.apply(null, soon) : null;
  let h = vToday() + (al.length ? '<ul class="alerts">' + al.map(x => '<li class="' + (x.crit ? 'crit' : '') + '">' + x.t + '</li>').join('') + '</ul>' : '');
  h += '<section class="sec omote"><h2><span class="fk">表</span>' + esc(coN()) + '<small>' + (G.trip ? CITIES[G.trip.city] + 'に出張中' : wk ? '勤務時間' : sl >= 2 ? '勤務時間外' : we ? '休日' : '休暇中') + '</small></h2>';
  if (sl < 2) {
    h += '<div class="acts">' +
      btn('tasks', null, '業務を片づける', mine.length ? mine.length + '件' + (near != null ? '。期限は最短であと' + near + '日' : '') : '手持ちの業務はない', !mine.length) +
      btn('deals', null, '商談を進める', co.deals.length + '件が進行中', !co.deals.length) +
      btn('work', null, G.trip ? '現地で報告をまとめる' : office ? '通常業務をする' : '休日出勤して働く', '評価が少し上がり、疑念が下がる') +
      (office ? btn('meeting', null, '会議と根回しに出る', '課長との関係が上がり、疑念が下がる') : '') +
      btn('clients', null, '取引先を回る', '新規開拓と、得意先への訪問') +
      (office ? btn('mentor', null, esc(colS('hayama')) + 'を指導する', '仕事の腕 ' + co.hay.lv + '。育てば業務を任せられる') : '') +
      (office ? btn('cotrain', null, '社内研修を受ける', '技能が伸びる。今週あと' + Math.max(0, 2 - co.trainW) + '回', co.trainW >= 2) : '') +
      (!G.trip ? btn('trip', null, '出張に出る', '3日間、現地で動く') : '') +
      (wk && !G.trip ? btn('leave', null, '有給休暇を取る', '残り' + co.leave + '日。今日の勤務が自由になる', co.leave <= 0) : '') + '</div>';
  } else if (sl === 2 && !G.trip) {
    h += '<div class="acts">' + btn('ot', null, '残業する', mine.length ? '業務を片づけるか、ただ働く' : '評価が上がる。疲れる') + btn('party', null, '同僚と飲みに行く', '疑念が大きく下がる') +
      btn('settai', null, '取引先を接待する', '次の商談が進めやすくなる', !co.deals.length) + '</div>';
  } else h += '<p class="empty">' + (G.trip ? '現地の夜。会社の目は届かない。' : 'この時間、会社に用はない。') + '</p>';
  const nMis = G.bp.missions.length;
  h += '</section><section class="sec ura"><h2><span class="fk">裏</span>別班<small>' + (wk && !G.trip ? '勤務中に動けば疑われる' : '資金 ' + G.bp.funds + '万円') + '</small></h2><div class="acts">' +
    btn('tab', 'case', '案件に取り組む', activeCases().length + '件が進行中' + (nMis ? '。特命 ' + nMis + '件' : '')) +
    btn('contact', null, '司令と連絡を取る', '前回から' + (G.day - G.bp.lastC) + '日') +
    btn('sdr', null, '点検して尾行を切る', '露見度が少し下がる') +
    btn('counter', null, '逆監視をかける', '尾行者を突き止め、露見度を大きく下げる') +
    btn('goteam', 'asset', '協力者を作る・会う', '運用中 ' + G.assets.filter(a => a.stage === 3).length + '人') +
    btn('goteam', 'con', '伝手に当たる', '関係機関に ' + Object.keys(G.bp.contacts).length + '人') +
    btn('orgnet', '', '組織の相関図を見る', '中枢の人物を狙う') +
    btn('goteam', 'self', '訓練する', '自分の技能を伸ばす') +
    btn('goteam', 'gear', '装備を調達する', '時間は使わない') + '</div></section>' +
    '<section class="sec rest"><h2>休む</h2><div class="acts">' + btn('sleep', null, sl === 3 ? '朝まで眠る' : '仮眠を取る', sl === 3 ? '体力 +38' : '体力 +16') + btn('rest', null, '休養する', 'ストレス -15　体力 +12') + '</div></section>';
  return h;
}

/* ---- 会社 ---- */
function creditTxt(d) { return d.cr ? RISK_N[d.risk] : '未調査'; }
function vCo() {
  const co = G.co, tb = UI.coTab;
  let h = '<div class="ph"><h1>' + esc(coN()) + '</h1><small>' + esc(G.ed.co.dept) + '</small></div><div class="seg">' + [['sum', '概要'], ['task', '業務'], ['deal', '商談'], ['client', '取引先'], ['people', '同僚']].map(x => '<button data-a="cotab" data-p="' + x[0] + '" class="' + (tb === x[0] ? 'on' : '') + '">' + x[1] + (x[0] === 'task' && co.tasks.length ? ' ' + co.tasks.length : x[0] === 'deal' && co.deals.length ? ' ' + co.deals.length : '') + '</button>').join('') + '</div>';
  if (tb === 'sum') {
    h += '<dl class="kv"><dt>役職</dt><dd>' + CO_RANK[co.rank] + '</dd><dt>社内評価</dt><dd>' + Math.round(co.ev) + '　<small>80以上で月末に昇進、0で解雇</small></dd><dt>今月の成約</dt><dd>' + co.sales + ' / 目標 ' + co.target + ' 百万円</dd><dt>成約した商談</dt><dd>' + co.closed + ' 件</dd><dt>有給休暇</dt><dd>残り ' + co.leave + ' 日</dd><dt>今週、席を外した回数</dt><dd>' + co.skipW + ' 回</dd><dt>今週の付き合い</dt><dd>' + (co.socialW ? '会議や飲み会に ' + co.socialW + ' 回' : 'まだ顔を出していない') + '</dd></dl>';
    const acc = Object.keys(co.acc).filter(k => co.acc[k] >= G.day);
    h += '<h2 class="h3">仕事で得た伝手<small>その分野の手がかりの成功率 +12%</small></h2>' + (acc.length ? '<p>' + acc.map(k => '<span class="chip">' + TAGS[k] + '　あと' + (co.acc[k] - G.day) + '日</span>').join(' ') + '</p>' : '<p class="empty">いまは無い。商談を成約させると、その分野の内情に通じる。</p>');
    h += vInvs() + '<h2 class="h3">評価の仕組み</h2><p class="hint">評価は、業務と商談で上がり、週明けに' + G.cfg.evDecay + '下がる。期限切れ、失注、代金の焦げ付き、勤務中の離席で下がる。月末には、成約額と目標の差が反映される。</p>';
  } else if (tb === 'task') {
    h += '<p class="hint" style="margin-bottom:10px">週明けに' + esc(nm('{boss}')) + '課長から回ってくる仕事。終えると評価が上がり、期限を過ぎると下がる。夜に残業して片づけることもできる。</p>';
    if (!co.tasks.length) h += '<p class="empty">手持ちの業務はない。</p>';
    co.tasks.forEach(t => {
      const D = taskDef(t), r = t.dl - G.day, d = t.deal ? co.deals.find(x => x.id === t.deal) : null;
      h += '<div class="row"><div class="r1"><b>' + D.n + '</b><span class="st">' + (d ? '商談の期限まで' : r <= 0 ? '<b>今日まで</b>' : 'あと' + r + '日') + '</span></div><p>' + D.d + (d ? '　商談「' + d.n + '」を進めるのに必要。' : '') + (t.by ? '　<b>' + esc(colS('hayama')) + 'が取り組んでいる。</b>' : '') + '</p>' +
        '<div class="mini"><span>進み具合</span>' + bar(t.pt, D.need * 2) + '<span>評価 +' + D.ev + '</span></div><div class="rb">' + btn('task', t.id, '開く') + '</div></div>';
    });
  } else if (tb === 'deal') {
    h += '<p class="hint" style="margin-bottom:10px">引合いから履行まで5段階。契約の前に相手の与信を調べておかないと、代金を回収できないことがある。</p>';
    if (!co.deals.length) h += '<p class="empty">進行中の商談はない。「取引先を回る」で新しい話を探すか、週明けの引合いを待つ。</p>';
    co.deals.forEach(d => {
      const r = d.dl - G.day, gate = dealGate(d);
      h += '<div class="row"><div class="r1"><b>' + d.n + '</b><span class="st">' + dealAmt(d) + ' 百万円</span></div><p>' + esc(d.cl) + '（' + (d.city === 'jp' ? '国内' : CITIES[d.city]) + '）　期限まであと' + r + '日　与信：' + creditTxt(d) + (d.fk ? '　<b>' + esc(orgN(d.front)) + 'の窓口</b>' : '') + '</p>' + stageBar(d) +
        (gate ? '<p style="margin-top:4px"><b>' + gate + '</b></p>' : '') + '<div class="rb">' + btn('deal', d.id, '開く') + '</div></div>';
    });
  } else if (tb === 'client') {
    h += '<p class="hint" style="margin-bottom:10px">成約した相手はここに載る。関係が60を超えると、訪ねたときに追加の引合いをもらえることがあり、商談も進めやすくなる。関係は週に3ずつ冷める。</p>';
    if (!co.clients.length) h += '<p class="empty">まだ成約した取引先がない。</p>';
    co.clients.forEach(c => {
      h += '<div class="row"><div class="r1"><b>' + esc(c.n) + '</b><small>' + (c.city === 'jp' ? '国内' : CITIES[c.city]) + '</small><span class="chip">' + TAGS[c.tag] + '</span></div><p>取引 ' + c.cnt + ' 回　与信：' + (c.cr ? RISK_N[c.risk] : '未調査') + (c.fk ? '　<b>' + esc(orgN(c.front)) + 'の窓口</b>' : '') + '</p>' +
        '<div class="mini"><span>関係</span>' + bar(c.rel, 100) + '<span>' + c.rel + '</span></div><div class="rb">' + btn('visit', c.id, c.city === 'jp' || (G.trip && G.trip.city === c.city) ? '訪ねる' : '電話で近況を聞く', '', G.slot >= 2) + '</div></div>';
    });
  } else {
    const hay = co.hay;
    h += '<p class="hint" style="margin-bottom:10px">関係が良いほど、席を外しても疑われにくい。</p>';
    Object.keys(COLLEAGUES).forEach(k => {
      const e = G.ed.col[k];
      h += '<div class="row"><div class="r1"><b>' + esc(e.n) + '</b></div><p>' + esc(e.d) + '</p><div class="mini"><span>関係</span>' + bar(co.rel[k], 100) + '<span>' + co.rel[k] + '</span></div>' +
        (k === 'hayama' ? '<div class="mini"><span>仕事の腕</span>' + pips(hay.lv, 5) + '<span>' + (hay.task ? '業務中' : '手が空いている') + '</span></div><p>腕が上がるほど、任せた業務を手戻りなく仕上げる。指導すると伸びる。任せすぎると関係が冷える。</p>' : '') + '</div>';
    });
  }
  return h;
}

/* ---- 商談 ---- */
A.deals = () => {
  const ds = G.co.deals;
  modal({ t: '商談を進める', cls: 'omote', h: '<p class="hint">' + (G.trip ? CITIES[G.trip.city] + 'の商談は、現地にいる間は進めやすい（成功率 +15%）。' : '段階を一つ進めるごとに、一つの時間帯を使う。') + '</p>', btns: ds.map(d => ({ l: d.n + '<small>' + esc(d.cl) + '（' + (d.city === 'jp' ? '国内' : CITIES[d.city]) + '）　' + STG[d.stg] + 'の段階　あと' + (d.dl - G.day) + '日　与信：' + creditTxt(d) + '</small>', f: () => dealSheet(d.id) })).concat([{ l: '戻る', c: 'lnk' }]) });
};
A.deal = p => dealSheet(+p);
function dealSheet(id) {
  const d = G.co.deals.find(x => x.id === id); if (!d) return; const day = G.slot < 2, gate = dealGate(d);
  let h = '<dl class="kv"><dt>相手</dt><dd>' + esc(d.cl) + '（' + (d.city === 'jp' ? '国内' : CITIES[d.city]) + '）</dd><dt>金額</dt><dd>' + dealAmt(d) + ' 百万円' + (dealAmt(d) >= 100 ? '　<small>100以上は稟議が要る</small>' : '') + '</dd><dt>期限</dt><dd>' + fmtDate(d.dl) + '（あと' + (d.dl - G.day) + '日）</dd><dt>与信</dt><dd>' + (d.cr ? '<b>' + RISK_N[d.risk] + '</b>　' + RISK_D[d.risk] : '未調査') + '</dd>' +
    (d.stg >= 4 ? '<dt>支払条件</dt><dd>' + TERMS_N[d.terms] + '</dd>' : '') + (d.stg >= 4 && d.city !== 'jp' ? '<dt>引渡条件</dt><dd>' + INCO[d.inco].k + '（' + INCO[d.inco].n + '）</dd>' : '') + (d.ctl ? '<dt>輸出管理</dt><dd>' + (d.exp ? '該非判定は済んでいる' : '履行の前に該非判定が要る') + '</dd>' : '') + '</dl>' + stageBar(d);
  if (d.fk) h += '<p class="warn-t">この会社は' + esc(orgN(d.front)) + 'の窓口だ。' + (d.probe ? '気づかないふりで取引を続け、内情を探っている。' : '打ち切るか、気づかないふりで続けて内情を探るかを決める。') + '</p>';
  if (d.swim) h += '<p class="hint">泳がせている。履行まで進めると、案件の裏づけが取れる。</p>';
  if (gate) h += '<p class="warn-t">' + gate + '</p>';
  h += vInco(d);
  if (!day) h += '<p class="hint" style="margin-top:8px">商談と調査は、昼の時間帯にしか進められない。</p>';
  else h += '<p class="hint" style="margin-top:8px">いまは「' + STG[d.stg] + '」の段階。' + (d.stg === 3 ? '支払条件を決める。危うい相手に後払いを認めると、代金を回収できなくなる恐れがある。' : 'どう進めるか。') + (G.co.bonus ? '（先方の内情を掴んでいる：成功率 +10%）' : '') + '</p>';
  const b = STG_O[d.stg].map((o, i) => ({ l: o[0] + '<small>' + SKN[o[1]] + '　成功率 ' + dealPct(d, o) + '%' + (o[3] > 1 ? '　成約額が増える' : o[3] < 1 ? '　成約額が減る' : '') + '</small>', d: !day || !!gate, f: () => actDeal(d.id, i) }));
  if (!d.cr) b.push({ l: '与信調査をする<small>分析　成功率 ' + Math.min(95, selfPct('an', 4, accOk('bank') ? 12 : 0) + 15) + '%　この時間帯を使う</small>', d: !day, f: () => actCredit(d.id, false) });
  else if (d.risk >= 1 && !d.cr2) b.push({ l: '出資者まで洗う<small>分析　成功率 ' + selfPct('an', 5, accOk('bank') ? 12 : 0) + '%　この時間帯を使う</small>', d: !day, f: () => actCredit(d.id, true) });
  if (d.fk && !d.swim && G.orgs[d.front] && !G.orgs[d.front].dead) b.push({ l: '泳がせて、案件として追う<small>相手の調達を、別班の案件にする</small>', f: () => A.swim(d.id) });
  if (d.fk && !d.swim) b.push({ l: d.probe ? '内情を探るのをやめる' : '気づかないふりで続け、内情を探る<small>進めるたびに組織の解明が進む。社内で問題になる危険がある</small>', f: () => { actProbe(d.id); toast(d.probe ? '内情を探りながら続ける' : '探るのをやめた'); } });
  b.push({ l: d.fk ? '取引を打ち切る' : 'この商談から降りる<small>社内評価 -2</small>', c: 'danger', f: () => modal({ t: d.fk ? '取引を打ち切る' : '商談から降りる', cls: 'omote', h: '<p>「' + d.n + '」（' + esc(d.cl) + '）をやめる。元には戻せない。</p>', btns: [{ l: 'やめる', c: 'danger', f: () => { actDropDeal(d.id); toast('商談をやめた'); } }, { l: '戻る', c: 'lnk' }] }) });
  b.push({ l: '戻る', c: 'lnk' });
  modal({ t: '商談：' + d.n, cls: 'omote', h, btns: b });
}

/* ---- 業務 ---- */
function taskList(title, extra) {
  const ts = G.co.tasks;
  modal({ t: title, cls: 'omote', h: '<p class="hint">一つ選ぶ。' + (G.slot === 2 ? '夜は残業になり、体力をより多く使う。' : '') + '</p>', btns: ts.map(t => { const D = taskDef(t), r = t.dl - G.day; return { l: D.n + '<small>' + (t.by ? esc(colS('hayama')) + 'が取り組んでいる' : (t.deal ? '商談に必要' : r <= 0 ? '今日まで' : 'あと' + r + '日') + '　残り 時間帯' + taskLeft(t) + 'つ　評価 +' + D.ev) + '</small>', f: () => taskSheet(t.id) }; }).concat(extra || []).concat([{ l: '戻る', c: 'lnk' }]) });
}
A.tasks = () => taskList('業務を片づける');
A.task = p => taskSheet(+p);
function taskSheet(id) {
  const t = G.co.tasks.find(x => x.id === id); if (!t) return; const D = taskDef(t), hay = G.co.hay, who = esc(colS('hayama'));
  modal({
    t: '業務：' + D.n, cls: 'omote',
    h: '<p>' + D.d + '</p><dl class="kv"><dt>期限</dt><dd>' + (t.deal ? '商談の期限まで' : fmtDate(t.dl) + '（あと' + (t.dl - G.day) + '日）') + '</dd><dt>残り</dt><dd>時間帯 ' + taskLeft(t) + ' つぶんほど</dd><dt>終えると</dt><dd>社内評価 +' + D.ev + '</dd></dl>' + (t.by ? '<p class="hint">' + who + 'が取り組んでいる。</p>' : ''),
    btns: [{ l: (G.slot === 2 ? '残業して進める' : '自分で進める') + '<small>' + SKN[D.sk] + '　成功率 ' + selfPct(D.sk, D.diff, 0) + '%　この時間帯を使う</small>', d: !!t.by || G.slot === 3, f: () => actTask(t.id) },
      { l: who + 'に任せる<small>' + (t.by ? '任せてある' : hay.task ? '別の業務を抱えている' : '成功率 ' + hayPct(t) + '%　勤務時間で2日かかる。あなたの時間は使わない') + '</small>', d: !!t.by || !!hay.task, f: () => { actDelegate(t.id); toast(colS('hayama') + 'に任せた'); } },
      { l: '戻る', c: 'lnk' }]
  });
}
A.ot = () => { if (G.co.tasks.some(t => !t.by)) taskList('残業する', [{ l: '業務は決めずに、ただ残業する<small>社内評価 +2</small>', f: () => actOvertime() }]); else actOvertime(); };
A.mentor = () => actMentor();
A.cotrain = () => modal({ t: '社内研修を受ける', cls: 'omote', h: '<p>会社の制度で受ける研修。勤務として扱われ、席を外しても疑われない。週に2回まで。</p>', btns: CO_TRAIN.map(c => ({ l: c[1] + '<small>' + SKN[c[0]] + '（いま ' + G.sk[c[0]] + '）が伸びる</small>', d: G.sk[c[0]] >= 10, f: () => actCoTrain(c[0]) })).concat([{ l: '戻る', c: 'lnk' }]) });

/* ---- 取引先 ---- */
A.clients = () => {
  const cs = G.co.clients;
  modal({ t: '取引先を回る', cls: 'omote', h: '<p class="hint">新しい相手を探すか、付き合いのある相手を訪ねる。</p>', btns: [{ l: '新規開拓をする<small>国内か海外の都市を選んで、新しい引合いを探す</small>', f: () => A.newbiz() }].concat(cs.map(c => ({ l: esc(c.n) + 'を' + (c.city === 'jp' || (G.trip && G.trip.city === c.city) ? '訪ねる' : '電話で訪ねる') + '<small>' + (c.city === 'jp' ? '国内' : CITIES[c.city]) + '　関係 ' + c.rel + '</small>', f: () => actVisit(c.id) }))).concat([{ l: '戻る', c: 'lnk' }]) });
};
A.visit = p => actVisit(+p);
A.settai = () => modal({ t: '取引先を接待する', cls: 'omote', h: '<p>進行中の商談の相手を、夜の席に招く。次に商談を進めるとき、成功率が10%上がる。</p>', btns: G.co.deals.map(d => ({ l: esc(d.cl) + '<small>' + d.n + '　' + STG[d.stg] + 'の段階</small>', f: () => actSettai(d.id) })).concat([{ l: '戻る', c: 'lnk' }]) });

/* ---- 特命 ---- */
function rwTxt(e) {
  const L = { trust: '別班の信頼', know: '組織の解明度', threat: '国家脅威度', exp: '露見度', funds: '工作資金' }; const a = [];
  for (const k in L) if (e[k]) a.push(L[k] + ' ' + sgn(e[k]) + (k === 'funds' ? '万円' : ''));
  if (e.intel) a.push('確かな情報 1件'); if (e.safe) a.push('現場に出ない日の露見度の下がり方が倍になる');
  return a.join('、') || '特になし';
}
function vMissions() {
  const ms = G.bp.missions; if (!ms.length) return '';
  return '<h2 class="h3">特命<small>案件とは別の、単発の任務</small></h2>' + ms.map(m => {
    const M = MISSIONS[m.k], a = m.aid ? assetById(m.aid) : null, r = m.dl - G.day;
    return '<button class="case" data-a="mission" data-p="' + m.id + '"><div class="c1"><span class="cls">特命</span><b>' + M.n + '</b><span class="dl ' + (r <= 1 ? 'crit' : '') + '">期限まで<br><b>' + (r <= 0 ? '今日' : 'あと' + r + '日') + '</b></span></div><div class="c2">' + (a ? '協力者「' + a.code + '」　' : '') + '成功すると：' + rwTxt(M.ok) + '</div></button>';
  }).join('');
}
A.mission = p => {
  const m = G.bp.missions.find(x => x.id === +p); if (!m) return; const M = MISSIONS[m.k];
  modal({
    t: '特命：' + M.n, cls: 'ura', h: '<p>' + M.d + '</p><dl class="kv"><dt>期限</dt><dd>' + fmtDate(m.dl) + '（あと' + (m.dl - G.day) + '日）</dd><dt>成功すると</dt><dd>' + rwTxt(M.ok) + '</dd><dt>失敗すると</dt><dd>' + rwTxt(M.ng) + '</dd></dl>' + (G.trip ? '<p class="warn-t">出張中は国内で動けない。</p>' : '') + wkWarn(),
    btns: [{ l: '実行する<small>現場に出る。この時間帯を使う</small>', c: 'pri', d: !!G.trip, f: () => actMission(m.id) }, { l: '戻る', c: 'lnk' }]
  });
};
