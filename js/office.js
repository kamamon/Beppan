'use strict';
/* 別班 ― 表と裏  会社の業務（商談、与信、業務、取引先、後輩） */

/* ---------- 商談 ---------- */
function ckey(n, city) { return n + '@' + city; }
function mkDeal(city, cl) {
  let c = city;
  if (!c) c = Math.random() < 0.55 ? pick(openCities()) : 'jp';
  let pool = GOODS.filter(x => c === 'jp' ? !x.ab : !x.jp);
  if (cl) { const p2 = pool.filter(x => x.tag === cl.tag); if (p2.length) pool = p2; }
  const g = pick(pool);
  const name = cl ? cl.n : pick(CLIENTS[g.tag][c === 'jp' ? 'jp' : 'ab']);
  const known = G.co.crisk[ckey(name, c)];
  let risk, front, cr = false, cr2 = false, fk = false;
  if (cl) { risk = cl.risk; front = cl.front || null; cr = !!cl.cr; cr2 = !!cl.cr2; fk = !!cl.fk; }
  else if (known) { risk = known.risk; front = known.front; cr = !!known.cr; cr2 = !!known.cr2; fk = !!known.fk; }
  else {
    risk = Math.random() < 0.6 ? 0 : Math.random() < 0.7 ? 1 : 2;
    const fronts = frontOrgs();
    front = risk >= 1 && fronts.length && Math.random() < 0.3 ? pick(fronts) : null;
    G.co.crisk[ckey(name, c)] = { risk, front, cr: false, cr2: false, fk: false };
  }
  return { id: ++G.co.seq, n: g.n, tag: g.tag, ctl: c !== 'jp' && g.ctl ? 1 : 0, cl: name, city: c, amt: rnd(4, 14) * 10 + (cl ? 20 : 0), stg: cl ? 1 : 0, dl: G.day + rnd(22, 34), mult: 1, risk, cr, cr2, front, fk, terms: 1, ringi: false, exp: false, probe: false, inco: 1 };
}
function noteClient(d) { const k = ckey(d.cl, d.city); G.co.crisk[k] = { risk: d.risk, front: d.front, cr: d.cr, cr2: d.cr2, fk: d.fk }; const c = G.co.clients.find(x => x.n === d.cl && x.city === d.city); if (c) { c.risk = d.risk; c.cr = d.cr; c.cr2 = d.cr2; c.fk = d.fk; c.front = d.front; } }
function dealAmt(d) { return Math.round(d.amt * d.mult); }
function dealPct(d, o) {
  let b = 0; if (G.trip && G.trip.city === d.city) b += 15; if (G.co.bonus) b += 10;
  if (o[1] === 'cv' && d.stg === 1) b += Math.round((G.co.rel.boss - 50) / 3);
  const c = G.co.clients.find(x => x.n === d.cl && x.city === d.city); if (c && c.rel >= 60) b += 8;
  if (d.stg === 3 && G.co.rel.sakaki >= 60) b += 6;
  return selfPct(o[1], o[2] + (d.stg === 4 && d.city !== 'jp' ? INCO[d.inco == null ? 1 : d.inco].diff : 0), b);
}
/* いまの段階を進められない理由（なければ空） */
function dealGate(d) {
  if (d.stg === 3 && dealAmt(d) >= 100 && !d.ringi) return '稟議の決裁が下りていない。「業務」にある稟議書の起案を先に終える。';
  if (d.stg === 4 && d.ctl && !d.exp) return '輸出管理の該非判定が済んでいない。「業務」にある判定を先に終える。';
  return '';
}
function dealTasks(d) {
  if (d.stg === 3 && dealAmt(d) >= 100 && !d.ringi && !G.co.tasks.some(t => t.deal === d.id && t.k === 'ringi')) addTask('ringi', { deal: d.id, dl: d.dl });
  if (d.stg === 4 && d.ctl && !d.exp && !G.co.tasks.some(t => t.deal === d.id && t.k === 'export')) addTask('export', { deal: d.id, dl: d.dl });
}
function actDeal(id, i) {
  const d = G.co.deals.find(x => x.id === +id); if (!d || dealGate(d)) return;
  const o = STG_O[d.stg][i]; const ok = Math.random() * 100 < dealPct(d, o); const tz = tired();
  G.co.bonus = 0; ch({ sta: -7, str: 3 }); gainXp(o[1], ok ? 1 : 0.5);
  let h, cls = ok ? 'ok' : 'ng';
  if (ok) {
    d.mult *= o[3]; if (o[4] != null) d.terms = o[4]; if (d.stg === 3 && d.city !== 'jp') d.mult *= INCO[d.inco == null ? 1 : d.inco].mult; d.stg++;
    if (d.probe && d.front) { const og = G.orgs[d.front]; og.know = clamp(og.know + 4, 0, 100); RB.push(orgN(d.front) + 'の解明度 +4'); }
    if (d.stg >= 5) { h = dealClose(d); if (d.bad) cls = 'ng'; }
    else {
      dealTasks(d); const gate = dealGate(d);
      h = '<p>' + o[0] + '。話は「' + STG[d.stg] + '」の段階へ進んだ。</p>' + (d.stg === 4 ? '<p>支払条件は「' + TERMS_N[d.terms] + '」で結んだ。</p>' : '') + (gate ? '<p class="hint">' + gate + '</p>' : '');
    }
  } else { ch({ ev: -1 }); h = '<p>' + o[0] + '。だが相手の反応は鈍く、話は進まなかった。</p>'; }
  result('商談：' + d.n, h + tz, cls); endSlot('商談', 'omote');
}
function dealClose(d) {
  const amt = dealAmt(d); G.co.deals = G.co.deals.filter(x => x !== d); G.co.closed++;
  const pDef = [0, 0.12, 0.45][d.risk] * [0, 1, 1.6][d.terms]; let h;
  if (Math.random() < pDef) {
    d.bad = 1; ch({ ev: -6, rel: { boss: -4 } });
    h = '<p>納入は終えた。だが、代金が入らない。' + d.cl + 'は支払いを止め、連絡もつかなくなった。<b>' + amt + ' 百万円が焦げ付いた。</b></p>' + (d.cr ? '<p>危うい相手だと分かっていた。条件を緩めたのは自分だ。</p>' : '<p>契約の前に与信調査をしていれば、防げたかもしれない。</p>');
    logAdd('商談「' + d.n + '」の代金が焦げ付いた。', 'bad');
  } else {
    G.co.sales += amt; G.co.acc[d.tag] = G.day + 30; ch({ ev: 3 + Math.round(amt / 50) }); addClient(d);
    h = '<p>「' + d.n + '」が完了した。成約額 <b>' + amt + '</b> 百万円。</p><p>この取引を通じて、<b>' + TAGS[d.tag] + '</b>分野の内情に通じた。30日間、この分野の手がかりの成功率が上がる。</p>';
    logAdd('商談「' + d.n + '」成約（' + amt + '百万円）', 'good');
  }
  if (d.front && G.orgs[d.front]) {
    if (d.probe) {
      const og = G.orgs[d.front]; og.know = clamp(og.know + 10, 0, 100);
      const c = d.swim ? null : activeCases().find(x => x.org === d.front && x.leads[0].done); if (c) sureIntel(c, '取引書類の写し');
      h += '<p>取引の書類を通じて、' + orgN(d.front) + 'の金と物の流れが見えた（解明度 +10）。' + (c ? '進行中の「' + c.op + '」の裏づけも一件取れた。' : '') + '</p>';
      if (Math.random() * 100 >= selfPct('cv', 5, 0)) { ch({ sus: 10, ev: -4 }); h += '<p>ただ、審査部がこの取引先の素性に気づいた。なぜ担当者が見抜けなかったのか、と問われている。</p>'; }
    } else if (!d.fk && Math.random() < 0.45) G.co.scandal = { day: G.day + rnd(4, 10), cl: d.cl, org: d.front };
  }
  h += swimClose(d);
  return h;
}
function actNewBiz(city) {
  const ok = Math.random() * 100 < selfPct(city === 'jp' ? 'hu' : 'la', 4, 0); const tz = tired(); ch({ sta: -6, str: 3, sus: -1 });
  if (ok && G.co.deals.length < 5) { const d = mkDeal(city); G.co.deals.push(d); ch({ ev: 1 }); result('新規開拓', '<p>' + (city === 'jp' ? '国内' : CITIES[city]) + 'で引合いを得た：「' + d.n + '」（' + d.cl + '）。</p>' + tz, 'ok'); }
  else result('新規開拓', '<p>' + (G.co.deals.length >= 5 ? '手持ちの商談が多すぎて、新しい話を受けられなかった。' : '何社かに当たったが、話にはならなかった。') + '</p>' + tz, 'ng');
  endSlot('新規開拓', 'omote');
}
/* 与信調査（deep: 出資者まで洗う） */
function actCredit(id, deep) {
  const d = G.co.deals.find(x => x.id === +id); if (!d) return;
  const g = rollGrade(selfPct('an', deep ? 5 : 4, (accOk('bank') ? 12 : 0) + (G.co.rel.kuga >= 60 ? 6 : 0)), false); const tz = tired();
  ch({ sta: -7, str: 2, sus: -1 }); gainXp('an', g >= 2 ? 1 : 0.5); let h;
  if (!deep) {
    if (g >= 1) { d.cr = true; h = '<p>' + d.cl + 'の与信：<b>' + RISK_N[d.risk] + '</b>。' + RISK_D[d.risk] + '</p>' + (d.risk >= 1 ? '<p class="hint">出資者まで洗えば、資金の出どころが分かるかもしれない。</p>' : ''); }
    else h = '<p>決算書の数字は整っていた。それ以上のことは掴めなかった。もう一度調べる必要がある。</p>';
  } else if (g >= 2) {
    d.cr2 = true;
    if (d.front) { d.fk = true; ch({ trust: 1 }); h = '<p><b>出資者を辿ると、' + orgN(d.front) + 'に行き着いた。</b>この会社は、組織が表の取引に使う窓口だ。</p><p>取引を打ち切るか、気づかないふりで続けて内情を探るかを、商談の画面で決める。</p>'; logAdd(d.cl + 'は' + orgN(d.front) + 'の窓口だった。', 'ura'); }
    else h = '<p>出資者に不審な点は出なかった。資金繰りが苦しいだけの、普通の会社だ。</p>';
  } else h = '<p>登記を三つ遡ったところで、糸が切れた。もう一度調べる必要がある。</p>';
  noteClient(d);
  result((deep ? '出資者の調査：' : '与信調査：') + d.cl, h + tz, g >= 1 ? 'ok' : ''); endSlot('与信調査', 'omote');
}
function actDropDeal(id) {
  const d = G.co.deals.find(x => x.id === +id); if (!d) return;
  G.co.deals = G.co.deals.filter(x => x !== d); G.co.tasks = G.co.tasks.filter(t => t.deal !== d.id);
  if (d.fk) { fx({ trust: 1 }); favGain('meti', 1); RB = []; logAdd('「' + d.n + '」の取引を打ち切った。相手は' + orgN(d.front) + 'の窓口だった。', 'omote'); }
  else { fx({ ev: -2 }); logAdd('「' + d.n + '」の商談から降りた。', 'omote'); }
  save(); if (typeof afterAction === 'function') afterAction();
}
function actProbe(id) { const d = G.co.deals.find(x => x.id === +id); if (!d || !d.fk) return; d.probe = !d.probe; logAdd(d.probe ? '「' + d.n + '」を続けながら、相手の内情を探ることにした。' : '「' + d.n + '」で内情を探るのをやめた。', 'ura'); save(); if (typeof afterAction === 'function') afterAction(); }

/* ---------- 業務 ---------- */
function taskDef(t) { return TASKS.find(x => x.k === t.k); }
function addTask(k, o) { o = o || {}; const t = { id: ++G.co.tseq, k, pt: 0, dl: o.dl || G.day + rnd(4, 8), deal: o.deal || 0, by: null }; G.co.tasks.push(t); return t; }
function assignTasks(n) {
  const pool = TASKS.filter(x => !x.auto && (x.rank || 0) <= G.co.rank); const got = [];
  for (let i = 0; i < n; i++) {
    if (G.co.tasks.filter(t => !t.deal).length >= 6) break;
    const have = G.co.tasks.map(t => t.k); const p2 = pool.filter(x => !have.includes(x.k));
    got.push(addTask(pick(p2.length ? p2 : pool).k));
  }
  return got;
}
function taskLeft(t) { return Math.max(1, Math.ceil((taskDef(t).need * 2 - t.pt) / 2)); }
function taskDone(t) {
  const D = taskDef(t); G.co.tasks = G.co.tasks.filter(x => x !== t); let h = '';
  if (t.deal) { const d = G.co.deals.find(x => x.id === t.deal); if (d) { if (t.k === 'ringi') d.ringi = true; if (t.k === 'export') d.exp = true; h += '<p>商談「' + d.n + '」を先へ進められる。</p>'; } }
  if (t.k === 'invplan') h += invStart(t.inv);
  if (t.k === 'invcheck') h += invCheck(t.inv);
  if (D.syn) { const c = activeCases().find(x => D.syn.includes(famOf(x.type)) && x.leads[0].done); if (c) { c.ev += 1; h += '<p>書類を読むうちに、追っている「' + c.op + '」の手口に通じる点に気づいた（証拠 +1）。</p>'; } }
  return h;
}
function actTask(id) {
  const t = G.co.tasks.find(x => x.id === +id); if (!t || t.by) return; const D = taskDef(t); const night = G.slot >= 2;
  const g = rollGrade(selfPct(D.sk, D.diff, 0), false); const tz = tired();
  ch({ sta: night ? -10 : -7, str: night ? 5 : 3, sus: -1 }); gainXp(D.sk, g >= 2 ? 1 : 0.5);
  t.pt += g === 3 ? 3 : g === 2 ? 2 : g === 1 ? 1 : 0; let h, cls = '';
  if (t.pt >= D.need * 2) { ch({ ev: D.ev }); h = '<p>「' + D.n + '」を仕上げた。</p>' + taskDone(t); cls = 'ok'; }
  else h = '<p>' + (g >= 2 ? '作業は進んだ。' : g === 1 ? '少しだけ進んだ。数字の裏取りに手間取った。' : '手戻りになった。今日の作業は、ほとんど無駄になった。') + '残りは時間帯 ' + taskLeft(t) + ' つぶんほど。</p>';
  result('業務：' + D.n, h + tz, cls); endSlot(night ? '残業' : '業務', 'omote');
}
function hayPct(t) { return clamp(40 + G.co.hay.lv * 10 - taskDef(t).diff * 5 + Math.round((G.co.rel.hayama - 50) / 5), 10, 92); }
function hayGain(n) { const hay = G.co.hay; if (hay.lv >= 5) return; hay.xp += n; if (hay.xp >= hay.lv * 4) { hay.xp -= hay.lv * 4; hay.lv++; logAdd(colS('hayama') + 'が成長した（仕事の腕 ' + hay.lv + '）。', 'good'); RB.push(colS('hayama') + 'の仕事の腕が ' + hay.lv + ' に上がった'); } }
function actDelegate(id) {
  const t = G.co.tasks.find(x => x.id === +id), hay = G.co.hay; if (!t || t.by || hay.task) return;
  t.by = 'hayama'; hay.task = { id: t.id, left: 4 }; hay.delW++;
  if (hay.delW > 2) fx({ rel: { hayama: -4 } });
  logAdd(colS('hayama') + 'に「' + taskDef(t).n + '」を任せた。', 'omote'); save(); if (typeof afterAction === 'function') afterAction();
}
function actMentor() { const tz = tired(); ch({ ev: 1, rel: { hayama: 5 }, sta: -6, str: 2, sus: -1 }); hayGain(2); result('後輩の指導', '<p>' + colS('hayama') + 'の作った資料を一緒に見直し、どこをどう直すかを伝えた。育てば、任せられる業務が増える。</p>' + tz); endSlot('後輩の指導', 'omote'); }
function actCoTrain(sk) { if (G.co.trainW >= 2) return; const tz = tired(); G.co.trainW++; ch({ sta: -6, str: 2, sus: -1 }); gainXp(sk, 2); const c = CO_TRAIN.find(x => x[0] === sk); result(c[1], '<p>' + c[2] + '会社の金で受ける研修だ。席を外しても、誰も不思議に思わない。</p>' + tz); endSlot('社内研修', 'omote'); }

/* ---------- 取引先 ---------- */
function addClient(d) {
  let c = G.co.clients.find(x => x.n === d.cl && x.city === d.city);
  if (!c) { c = { id: ++G.co.clseq, n: d.cl, city: d.city, tag: d.tag, rel: 35, risk: d.risk, cr: d.cr, cr2: d.cr2, front: d.front, fk: d.fk, cnt: 0 }; G.co.clients.push(c); if (G.co.clients.length > 10) G.co.clients.shift(); }
  c.rel = clamp(c.rel + 15, 0, 100); c.cnt++; c.cr = c.cr || d.cr; c.fk = c.fk || d.fk; return c;
}
function actVisit(id) {
  const c = G.co.clients.find(x => x.id === +id); if (!c) return;
  const face = c.city === 'jp' || (G.trip && G.trip.city === c.city); const ok = Math.random() * 100 < selfPct('hu', 3, 0); const tz = tired();
  ch({ sta: -6, str: 2, sus: -1, ev: ok ? 1 : 0 }); gainXp('hu', ok ? 1 : 0.5);
  c.rel = clamp(c.rel + (face ? (ok ? 18 : 8) : (ok ? 8 : 3)), 0, 100);
  let h = '<p>' + c.n + 'に' + (face ? '顔を出した。' : '電話で近況を聞いた。') + (ok ? '担当者は、次の計画の話までしてくれた。' : '当たり障りのない話で終わった。') + '関係 ' + c.rel + '</p>';
  if (ok && c.rel >= 60 && !c.fk && G.co.deals.length < 5 && Math.random() < 0.5) { const d = mkDeal(c.city, c); G.co.deals.push(d); h += '<p><b>追加の引合いをもらった。</b>「' + d.n + '」。付き合いのある相手なので、提案の段階から始められる。</p>'; logAdd(c.n + 'から追加の引合い：「' + d.n + '」', 'omote'); }
  result('取引先を訪ねる', h + tz, ok ? 'ok' : ''); endSlot('取引先訪問', 'omote');
}
function actSettai(id) {
  const d = G.co.deals.find(x => x.id === +id); if (!d) return; G.co.bonus = 1;
  const c = G.co.clients.find(x => x.n === d.cl && x.city === d.city); if (c) c.rel = clamp(c.rel + 12, 0, 100);
  ch({ sta: -9, str: -3, sus: -2 }); result('取引先の接待', '<p>' + d.cl + 'の担当者を料理屋に招いた。杯を重ねるうちに、相手の本音の予算と、社内の力関係が見えた。次に商談を進めるとき、成功率が上がる。</p>'); endSlot('接待', 'omote');
}

/* ---------- 時間の経過 ---------- */
function tickOffice() {
  const hay = G.co.hay; if (!hay.task) return;
  if (G.slot >= 2 || isWeekend(G.day)) return;           /* 後輩は勤務時間にだけ働く */
  if (--hay.task.left > 0) return;
  const t = G.co.tasks.find(x => x.id === hay.task.id); hay.task = null; if (!t) return;
  t.by = null; const D = taskDef(t); const who = colS('hayama');
  if (Math.random() * 100 < hayPct(t)) { fx({ ev: Math.max(1, D.ev - 1) }); const ex = taskDone(t); hayGain(1); REPORTS.push('<b>' + who + '</b>　任せていた「' + D.n + '」を仕上げてきた。' + ex); }
  else { t.pt += 1; hayGain(1); REPORTS.push('<b>' + who + '</b>　「' + D.n + '」は手戻りになった。「すみません、ここが分からなくて」。自分で引き取るか、もう一度任せるかだ。'); }
}
function officeDay() {
  const co = G.co, late = [];
  co.tasks = co.tasks.filter(t => {
    if (t.deal) return co.deals.some(d => d.id === t.deal);
    if (t.dl >= G.day) return true;
    if (t.by) co.hay.task = null;
    if (t.k === 'invcheck') invLate(t.inv);
    late.push(taskDef(t)); return false;
  });
  if (late.length) {
    const pen = late.reduce((a, D) => a + D.ev + 1, 0); const out = fx({ ev: -pen, rel: { boss: -3 * late.length } });
    Q.push({ t: '業務の期限切れ', cls: 'omote ng', h: '<p>' + late.map(D => '「' + D.n + '」').join('') + 'を期限までに出せなかった。' + nm('{boss}') + '課長は何も言わず、書類を別の者に回した。</p><p class="chg">' + out.join('　') + '</p>' });
    logAdd('業務の期限切れ：' + late.map(D => D.n).join('、'), 'bad');
  }
  if (co.scandal && G.day >= co.scandal.day) {
    const sc = co.scandal; co.scandal = null; const out = fx({ ev: -8, sus: 6 }); if (G.orgs[sc.org]) G.orgs[sc.org].know = clamp(G.orgs[sc.org].know + 6, 0, 100);
    Q.push({ t: '取引先の正体', cls: 'omote ng', h: '<p>審査部から呼び出しを受けた。先日取引を終えた' + sc.cl + 'は、' + orgN(sc.org) + 'が表の商売に使う窓口だった。</p><p>「担当者として、気づかなかったのか」。契約の前に出資者まで調べていれば、分かったはずだ。</p><p class="chg">' + out.join('　') + '　' + orgN(sc.org) + 'の解明度 +6</p>' });
    logAdd(sc.cl + 'は' + orgN(sc.org) + 'の窓口だった。', 'bad');
  }
}
function officeWeek() {
  const co = G.co; co.trainW = 0; co.hay.delW = 0;
  co.clients.forEach(c => { c.rel = Math.max(0, c.rel - 3); });
  const got = assignTasks(2 + (co.rank >= 1 ? 1 : 0));
  if (got.length) Q.push({ t: '今週の業務', cls: 'omote', h: '<p>' + nm('{boss}') + '課長から、今週の仕事が回ってきた。</p><ul class="got">' + got.map(t => '<li><b>' + taskDef(t).n + '</b>　' + fmtDate(t.dl) + 'まで</li>').join('') + '</ul><p class="hint">「会社」の「業務」から片づける。期限を過ぎると評価が下がる。</p>' });
}
