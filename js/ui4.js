'use strict';
/* 別班 ― 表と裏  画面の追加（章、地域ごとの新規開拓） */

/* ---------- 章の終わり ---------- */
function showChEnd(n) {
  if (!G.chs[n]) return flush();
  const C = CHAPTERS[n], S2 = G.chs[n], i = S2.end === 'win' ? 0 : S2.end === 'part' ? 1 : 2, b = G.bp, last = n >= CH_MAX;
  let h = '<p>' + C.end[i] + '</p>';
  if (S2.promo) h += '<p>司令はあなたを<b>' + BP_RANK[b.rank] + '</b>に任じた。傍受の承認枠と、定期の工作資金が増える。</p>';
  h += '<dl class="kv"><dt>この章で止めた計画</dt><dd>' + (b.won + b.police - S2.base) + ' 件</dd><dt>この章にかかった日数</dt><dd>' + (S2.endDay - S2.start) + ' 日</dd>';
  if (last) h += '<dt>止めた計画の合計</dt><dd>' + (b.won + b.police) + ' 件</dd><dt>防げなかった</dt><dd>' + b.lost + ' 件</dd><dt>無力化した組織</dt><dd>' + Object.keys(G.orgs).filter(k => G.orgs[k].dead).length + '</dd><dt>表の役職</dt><dd>' + CO_RANK[G.co.rank] + '</dd><dt>裏の役職</dt><dd>' + BP_RANK[b.rank] + '</dd><dt>経過</dt><dd>' + (G.day + 1) + ' 日</dd>';
  h += '</dl>' + (last ? '<p>六つの章が終わった。記録には何も残らない。月曜日、あなたはいつもの時間に出社する。</p><p class="hint">このあとも任務は続けられる。</p>' : '<p class="hint">任務は続く。十日ほどで、次の動きがある。</p>');
  modal({ t: '第' + KAN[n] + '章　' + C.n + ' ― ' + ['阻止', '未遂', '失敗'][i], cls: 'ura ' + (i === 0 ? 'ok' : 'ng'), h, btns: [{ l: '任務を続ける', c: 'pri' }] });
}

/* ---------- 章の進み具合（記録の「経過」の上に出す） ---------- */
function chapTitle(n) { return '第' + KAN[n] + '章　' + (n === 1 ? orgN('gento') : CHAPTERS[n].n); }
function vChapBox() {
  const n = chNow(), st = G.story, S2 = G.chs[n], R0 = G.bp.won + G.bp.police; let s, R, goal;
  if (!G.cfg.story) s = '物語を進めない設定で始めている。';
  else if (n === 1) { R = R0; goal = 8; s = st.endShown ? '章は終わった。' + (n < CH_MAX ? '次の動きを待っている。' : '') : st.final ? '最後の案件が動いている。' : st.mole && !st.moleDone ? '内通者を追っている。' : st.a ? '幻燈の輪郭を追っている。' : '計画を止めるうちに、全体が見えてくる。'; }
  else { R = R0 - S2.base; goal = 7; s = S2.done ? '章は終わった。' + (n < CH_MAX ? '次の動きを待っている。' : '') : S2.fin ? '最後の案件が動いている。' : S2.rev ? orgN(CHAPTERS[n].org) + 'の輪郭を追っている。' : '計画を止めるうちに、全体が見えてくる。'; }
  let h = '<div class="row chap"><div class="r1"><b>' + esc(chapTitle(n)) + '</b><small>全' + CH_MAX + '章</small></div><p>' + esc(s) + '</p>';
  if (goal) h += '<div class="mini"><span>この章で止めた計画</span>' + bar(Math.min(R, goal), goal) + '<span>' + R + '</span></div>';
  h += '<p class="hint">行ける地域：' + openRegs().map(r => REGIONS[r][0]).join('、') + '（' + openCities().length + '都市）　動いている組織：' + liveOrgs().length + '</p></div>';
  return h;
}

/* ---------- 新規開拓：地域から都市を選ぶ ---------- */
A.newbiz = () => {
  const cc = caseCities(), open = openCities(), hot = Object.keys(cc).filter(k => open.includes(k));
  const lab = k => CITIES[k] + '<small>語学　成功率 ' + selfPct('la', 4, 0) + '%' + (cc[k] ? '　「' + cc[k] + '」の手がかりがある' : '') + '　防諜は' + ['', '緩い', '厳しい', '非常に厳しい'][CITY_INFO[k].ci] + '</small>';
  const reg = r => modal({ t: REGIONS[r][0], cls: 'omote', h: '<p>都市を選ぶ。</p>', btns: regCities(r).map(k => ({ l: lab(k), f: () => actNewBiz(k) })).concat([{ l: '地域の一覧に戻る', c: 'lnk', f: A.newbiz }]) });
  modal({
    t: '新規開拓', cls: 'omote', h: '<p>どこで商談を探すか。海外の商談ができれば、その都市へ出張できる。</p>',
    btns: [{ l: '国内<small>対人　成功率 ' + selfPct('hu', 4, 0) + '%</small>', f: () => actNewBiz('jp') }]
      .concat(hot.map(k => ({ l: lab(k), f: () => actNewBiz(k) })))
      .concat(openRegs().map(r => ({ l: REGIONS[r][0] + '<small>' + regCities(r).length + '都市から選ぶ</small>', f: () => reg(r) })))
      .concat([{ l: '戻る', c: 'lnk' }])
  });
};
