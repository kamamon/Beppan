'use strict';
/* 別班 ― 表と裏  画面（分析、兆候、相関図、伝手、掟、暦、資料室、記録の持ち出し） */

/* ---- 案件：兆候と計画の段階 ---- */
function vCycle(c) {
  if (TYPES[c.type].special || !c.ind) return '';
  const st = cycleOf(c); const cal = calIn(c.eLo, c.eHi);
  let h = '';
  if (cal.length) h += '<p class="hint" style="margin-top:6px">この期間の行事：' + cal.map(e => e.n + '（' + fmtDate(e.day) + '）').join('、') + '</p>';
  h += '<h2 class="h3">兆候<small>計画がどこまで進んだか</small></h2><div class="stage cyc">' + CYCLE.map((n, i) => '<i class="' + (st >= 0 && i < st ? 'on' : i === st ? 'cur' : '') + '">' + n + '</i>').join('') + '</div>' +
    (st < 0 ? '<p class="hint">まだ兆候を掴めていない。段階は分からない。</p>' : '') + '<ul class="inds">' + IND.map(I => {
    const seen = c.seen[I.li] != null, watch = c.leads[I.li].done;
    return '<li class="' + (seen ? 'seen' : watch ? 'watch' : 'off') + '"><span class="ls">' + (seen ? '観' : watch ? '張' : '―') + '</span><span>' + I.n + '<small>' + (seen ? fmtDate(c.seen[I.li]) + 'に観測' : watch ? '見張っている。まだ現れていない' : '「' + c.leads[I.li].n + '」を済ませると見張れる') + '</small></span></li>';
  }).join('') + '</ul>';
  return h;
}
/* ---- 案件：分析を深める ---- */
function vSat(c) {
  if (!c.leads[0].done) return '';
  const row = (kind, cat, label) => { const no = satOk(c, kind, cat); return btn('sat', c.id + '|' + kind + '|' + (cat || ''), label, no || SAT[kind].d.split('。')[0], !!no); };
  const mole = c.type === 'mole';
  return '<h2 class="h3">分析を深める<small>偽情報と陽動を見抜く</small></h2><div class="acts one">' + row('qic', '', SAT.qic.n) + row('kac', '', SAT.kac.n) +
    row('da', 'who', SAT.da.n + '（' + (mole ? '人物' : '実行役') + '）') + row('da', 'where', SAT.da.n + '（' + (mole ? '経路' : '標的') + '）') + row('red', '', SAT.red.n) + '</div>';
}
A.sat = p => {
  const a = p.split('|'), c = caseById(a[0]), kind = a[1], cat = a[2] || ''; if (!c || satOk(c, kind, cat)) return;
  let ex = '';
  if (kind === 'da') { const arr = cat === 'who' ? c.sus : c.tg; ex = '<p>いま最も有力な見立て：<b>' + arr[leaderOf(c, cat)].n + '</b></p>'; }
  modal({
    t: SAT[kind].n, cls: 'ura', h: '<p>' + SAT[kind].d + '</p>' + ex + wkWarn(),
    btns: [{ l: '自分でやる<small>分析 ' + G.sk.an + '　この時間帯を使う</small>', f: () => actSat(c.id, kind, cat) }]
      .concat(G.team.map(m => ({ l: mdef(m.id).n + 'に任せる<small>' + (m.inj ? '負傷中' : m.task ? '別の任務中' : '分析 ' + m.sk.an + '　4枠で終わる') + '</small>', d: !!m.task || m.inj > 0, f: () => { actSatMember(c.id, kind, cat, m.id); toast(mdef(m.id).n + 'に任せた'); } })))
      .concat([{ l: '戻る', c: 'lnk' }])
  });
};

/* ---- 相関図 ---- */
function vNetSvg(k) {
  const net = netOf(k), pos = { head: [170, 30], fin: [44, 104], log: [128, 104], com: [212, 104], rec: [296, 104] };
  const cells = activeCases().filter(c => c.org === k).slice(0, 4); const cx = i => Math.round(340 / (cells.length + 1) * (i + 1));
  let s = '<svg class="net" viewBox="0 0 340 ' + (cells.length ? 196 : 130) + '" role="img" aria-label="' + esc(orgN(k)) + 'の相関図">';
  ['fin', 'log', 'com', 'rec'].forEach(r => { s += '<path class="ln" d="M170 50V68H' + pos[r][0] + 'V84"/>'; });
  cells.forEach((c, i) => { s += '<path class="ln dash" d="M212 124V142H' + cx(i) + 'V158"/>'; });
  net.forEach(nd => {
    const p = pos[nd.r], R = NET_ROLES[nd.r]; const cls = nd.out ? 'out' : nd.st === 2 ? 'id' : nd.st === 1 ? 'kn' : 'un';
    s += '<g class="nd ' + cls + '" transform="translate(' + (p[0] - 38) + ',' + (p[1] - 20) + ')"><rect width="76" height="40" rx="2"/><text x="38" y="15" class="rl">' + (nd.st ? R.n : '不明') + '</text><text x="38" y="31" class="nm">' + (nd.st === 2 ? esc(nd.n) : nd.st === 1 ? '身元不明' : '？') + '</text>' +
      (nd.out ? '<circle cx="68" cy="7" r="9" class="sm"/><text x="68" y="10.5" class="sx">済</text>' : '') + '</g>';
  });
  cells.forEach((c, i) => { s += '<g class="nd cell" transform="translate(' + (cx(i) - 31) + ',158)"><rect width="62" height="34" rx="2"/><text x="31" y="13" class="rl">細胞</text><text x="31" y="27" class="nm">' + esc(c.op) + '</text></g>'; });
  return s + '</svg>';
}
function vNet(k) {
  const og = G.orgs[k], e = G.ed.orgs[k]; netSync(k);
  let h = '<button class="back" data-a="orgnet" data-p="">‹ 組織の一覧へ</button><div class="ph"><h1>' + esc(e.n) + '</h1><small>' + esc(e.kind) + '</small></div><p class="brief">' + esc(e.d) + '</p>' +
    '<div class="mini"><span>活動力</span>' + pips(og.str, 6, 'd') + (og.dead ? '<span>無力化</span>' : '') + '</div><div class="mini"><span>解明度</span>' + bar(og.know, 100) + '<span>' + og.know + '</span></div>' + vNetSvg(k) +
    '<p class="hint" style="margin-bottom:10px">解明度が上がると、役割の存在、次いで身元が分かる。資金・通信・調達・人の手がかりを済ませると、その役割の存在が先に掴める。確保した実行役の聴取でも、身元が割れる。</p>';
  netOf(k).forEach(nd => {
    const R = NET_ROLES[nd.r]; if (!nd.st) return; const no = nodeOpOk(k, nd);
    h += '<div class="row"><div class="r1"><b>' + R.n + '</b><small>' + (nd.st === 2 ? '「' + esc(nd.n) + '」' : '身元不明') + '</small><span class="st">' + (nd.out ? '押さえた' : nd.st === 2 ? '特定済み' : '解明度 ' + R.t2 + ' で特定') + '</span></div><p>' + R.d + '</p><p>押さえると：' + R.fx + '</p>' +
      (nd.out ? '' : '<div class="rb">' + btn('nodeop', k + '|' + nd.r, '押さえる', no || (R.sc ? SC[R.sc].n + 'の現場に出る' : '机上で口座と名義を洗う'), !!no) + '</div>') + '</div>';
  });
  if (!netOf(k).some(nd => nd.st)) h += '<p class="empty">この組織の内側は、まだ何も見えていない。</p>';
  return h;
}
A.orgnet = p => { UI.orgK = p || null; UI.tab = 'rec'; UI.recTab = 'org'; render(); scrollTo(0, 0); };
A.nodeop = p => {
  const a = p.split('|'), k = a[0], r = a[1], nd = netNode(k, r), R = NET_ROLES[r]; if (nodeOpOk(k, nd)) return;
  const fs = G.bp.contacts.fsa;
  guard(() => modal({
    t: '中枢作戦：' + R.n, cls: 'ura',
    h: '<p>' + esc(orgN(k)) + 'の' + R.n + '「' + esc(nd.n) + '」を押さえる。</p><p>成功すると：' + R.fx + '</p><p class="hint">' + (R.sc ? SC[R.sc].n + 'の現場に出る。失敗すると相手は身を潜め、組織は警戒を強める。' : '口座と名義を洗い、凍結に持ち込む。分析　成功率 ' + nodeOpPct(k, r) + '%' + (fs && fs.fav >= 1 ? '（金融庁への貸しを1使い、照会を通す）' : '（金融庁に貸しがあれば、楽になる）')) + '</p>',
    btns: [{ l: '実行する<small>この時間帯を使う</small>', c: 'pri', f: () => actNodeOp(k, r) }, { l: 'やめる', c: 'lnk' }]
  }), { noTrip: true });
};

/* ---- 伝手 ---- */
function vContacts() {
  const cs = G.bp.contacts;
  let h = '<p class="hint" style="margin-bottom:10px">関係機関にいる相手。貸しを使って頼みごとができる。頼みごとに時間は使わない。手柄や情報を渡すと貸しが増える。10日会わずにいると、関係は冷えていく。</p>';
  Object.keys(CONTACTS).forEach(k => {
    const C = CONTACTS[k], c = cs[k];
    if (!c) { h += '<div class="row"><div class="r1"><b>' + C.org + '</b><span class="st">伝手がない</span></div><p>別班での役職が「' + BP_RANK[C.rank] + '」になると、司令が引き合わせてくれる。</p></div>'; return; }
    h += '<div class="row"><div class="r1"><b>' + conName(k) + '</b><small>' + C.org + '</small><span class="st">' + favTxt(c) + '</span></div><p>' + C.d + '</p><div class="mini"><span>関係</span>' + bar(c.rel, 100) + '<span>' + c.rel + '</span></div><div class="rb">' +
      Object.keys(FAVORS).filter(f => FAVORS[f].c === k).map(f => { const no = favOk(f); return btn('favor', f, FAVORS[f].n, no || '貸しを ' + FAVORS[f].cost + ' 使う', !!no); }).join('') + btn('conmeet', k, '会う', 'この時間帯を使う') + '</div></div>';
  });
  return h;
}
A.favor = fk => {
  const F = FAVORS[fk]; if (favOk(fk)) return;
  const head = '<p>' + F.d + '</p><p class="hint">' + CONTACTS[F.c].org + '　' + conName(F.c) + '。貸しを ' + F.cost + ' 使う。次に頼めるのは4日後。</p>';
  if (!F.need) return modal({ t: F.n, cls: 'ura', h: head, btns: [{ l: '頼む', c: 'pri', f: () => actFavor(fk) }, { l: 'やめる', c: 'lnk' }] });
  modal({ t: F.n, cls: 'ura', h: head, btns: favTargets(fk).map(t => ({ l: esc(t.l) + '<small>' + esc(t.s) + '</small>', f: () => actFavor(fk, t.id) })).concat([{ l: 'やめる', c: 'lnk' }]) });
};
A.conmeet = p => guard(() => actConMeet(p), { noTrip: true });
function showAsk(k) {
  const c = G.bp.contacts[k]; if (!c) return flush();
  modal({ t: CONTACTS[k].org + 'からの頼み', cls: 'ura', h: '<p class="evt">' + conName(k) + 'から連絡が来た。' + ASKS[k] + '</p><p class="hint">応じると貸しになり、あとで頼みごとができる。いまは「' + favTxt(c) + '」。</p>', btns: askOpts(k).map(o => ({ l: o.l + '<small>' + o.s + '</small>', d: !!o.d, f: () => askResolve(k, o.k) })) });
}

/* ---- 協力者 ---- */
A.adevelop = p => guard(() => {
  const a = assetById(+p); if (!a) return;
  modal({
    t: '関係を深める', cls: 'ura',
    h: '<p>' + esc(a.job) + 'に、どう近づくか。相手の人柄に合ったやり方なら、関係は大きく深まる。合わないやり方は、逆効果になる。</p><p>人柄：' + (a.as >= 1 ? '<b>' + RAS[a.resp].t + '</b>' : 'まだ掴めていない（「評価する」で分かる）') + '</p>' + (a.respK ? '<p class="hint">この相手には「' + RAS[a.resp].p + '」が効く。</p>' : '') + '<p class="hint">対人　成功率 ' + selfPct('hu', 3, 0) + '%</p>',
    btns: Object.keys(RAS).map(k => {
      const R = RAS[k]; const mark = a.respK && k === a.resp ? '　手応えあり' : a.tried.includes(k) && k === a.avoid ? '　逆効果だった' : a.tried.includes(k) ? '　試した' : '';
      return { l: R.n + '<small>' + R.p + '　' + (R.cost || 5) + '万円' + mark + '</small>', f: () => actDevelop(a.id, k) };
    }).concat([{ l: 'やめる', c: 'lnk' }])
  });
}, { noTrip: true });
A.avet = p => guard(() => modal({ t: '協力者を査定する', cls: 'ura', h: '<p>こちらがすでに掴んでいる事実を、知らないふりで尋ねさせる。答えが事実と合えば、情報源としての信頼性を引き上げられる。食い違えば、敵が送り込んだ人間かもしれない。</p><p class="hint">分析　成功率 ' + selfPct('an', 4, G.gear.ws ? 8 : 0) + '%　しくじると、試されたことに気づかれる。</p>', btns: [{ l: '査定する<small>この時間帯を使う</small>', c: 'pri', f: () => actVet(+p) }, { l: 'やめる', c: 'lnk' }] }), { noTrip: true });

/* ---- 班員 ---- */
A.mtalk = p => guard(() => actTalk(p), { noTrip: true });

/* ---- 掟と訓練 ---- */
function vRules() {
  return '<h2 class="h3">掟<small>私生活の決まり</small></h2><p class="hint" style="margin-bottom:8px">守るほど露見しにくくなり、心と体は削られる。いつでも切り替えられる。</p>' + Object.keys(RULES).map(k => {
    const on = G.rules[k];
    return '<button class="rule ' + (on ? 'on' : '') + '" data-a="rule" data-p="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '"><span class="ls">' + (on ? '守' : '―') + '</span><span><b>' + RULES[k].n + '</b><small>' + RULES[k].d + '</small></span></button>';
  }).join('');
}
A.rule = k => { G.rules[k] = !G.rules[k]; save(); render(); toast(G.rules[k] ? '掟を守る' : '掟を緩める'); };
A.kim = () => guard(() => {
  const facts = sample(KIM, 7).map(f => ({ f, v: pick(f.o) })); const qs = sample(facts, 4); let i = 0, score = 0;
  const ask = () => {
    if (i >= qs.length) return actKim(score); const x = qs[i];
    modal({ t: '問い ' + (i + 1) + ' / ' + qs.length, cls: 'ura', h: '<p class="evt">' + x.f.q + '？</p>', btns: x.f.o.map(o => ({ l: o, f: () => { if (o === x.v) score++; i++; ask(); } })) });
  };
  modal({ t: '観察と記憶の訓練', cls: 'ura', h: '<p>' + pick(KIM_PLACE) + '。通り抜ける間に見えたものを、覚える。</p><ul class="kim">' + facts.map(x => '<li>' + x.f.s.replace('{v}', '<b>' + x.v + '</b>') + '</li>').join('') + '</ul><p class="hint">覚えたら進む。このあと4つ訊かれる。戻って見直すことはできない。</p>', btns: [{ l: '覚えた', c: 'pri', f: ask }, { l: 'やめる', c: 'lnk' }] });
});

/* ---- 暦 ---- */
function vCal() {
  const ac = activeCases();
  return '<p class="hint" style="margin-bottom:8px">人が集まる行事の日は、決行の日に選ばれやすい。推定の期間に行事が重なっていたら、その日を疑う。</p><ul class="log">' + calIn(G.day, G.day + 80).map(e => {
    const hit = ac.filter(c => e.day >= c.eLo && e.day <= c.eHi);
    return '<li class="' + (hit.length ? 'bad' : '') + '"><time>' + fmtDate(e.day) + '</time><span>' + e.n + '（' + (e.day === G.day ? '今日' : 'あと' + (e.day - G.day) + '日') + '）' + (hit.length ? '　' + hit.map(c => '「' + c.op + '」').join('') + 'の推定の期間に重なる' : '') + '</span></li>';
  }).join('') + '</ul>';
}

/* ---- 資料室 ---- */
function vLib() {
  return '<p class="hint" style="margin-bottom:8px">この作品の下敷きにした現実の資料を、項目ごとにまとめた。作中の出来事と人物は創作。</p>' + LIB.map((x, i) =>
    '<details class="egrp lib" data-d="lib-' + i + '"' + (UI.edOpen['lib-' + i] ? ' open' : '') + '><summary><b>' + x.t + '</b></summary>' + x.b.map(p => '<p>' + p + '</p>').join('') + '<p class="hint">もとにした資料：' + x.s + '</p></details>').join('');
}

/* ---- 会社：出資、引渡条件、泳がせ ---- */
function vInvs() {
  const co = G.co;
  let h = '<h2 class="h3">出資先<small>毎月、業績に応じた利益が加わる</small></h2>';
  if (!co.invs.length) return h + '<p class="empty">' + (co.rank >= 1 || co.closed >= 1 ? '出資先はまだない。月の初めに、課長から話が来ることがある。' : '商談を一つ成約させると、月の初めに出資の話が回ってくるようになる。') + '</p>';
  co.invs.forEach(v => { const P = INV_POOL[v.i]; h += '<div class="row"><div class="r1"><b>' + P.n + '</b><small>' + (P.city === 'jp' ? '国内' : CITIES[P.city]) + '</small><span class="chip">' + TAGS[P.tag] + '</span></div><p>出資 ' + P.amt + ' 百万円　月の利益 ' + Math.round(P.mon * v.hp / 100) + ' 百万円ほど</p><div class="mini"><span>健全度</span>' + bar(v.hp, 100) + '<span>' + v.hp + '</span></div><p>毎月の確認を怠ると傷む。30を下回ると減損になる。</p></div>'; });
  return h;
}
function showInvOffer(i) {
  const P = INV_POOL[i];
  modal({
    t: '出資の提案', cls: 'omote',
    h: '<p class="evt">' + nm('{boss}') + '課長に呼ばれた。「' + (P.city === 'jp' ? '国内' : CITIES[P.city]) + 'の' + P.n + 'に、出資の話が来ている。お前、担当するか」</p><dl class="kv"><dt>出資額</dt><dd>' + P.amt + ' 百万円</dd><dt>見込める利益</dt><dd>月に ' + P.mon + ' 百万円ほど（業績しだい）</dd><dt>分野</dt><dd>' + TAGS[P.tag] + '</dd></dl><p class="hint" style="margin-top:8px">引き受けると、まず「出資の稟議と事業計画」の業務が加わる（14日以内）。出資が決まると、毎月の確認の業務が増える。放っておくと業績が傷み、減損になる。</p>',
    btns: [{ l: '担当する', c: 'pri', f: () => invAccept(i) }, { l: '見送る', c: 'lnk' }]
  });
}
function vInco(d) {
  if (d.city === 'jp' || d.stg !== 3) return '';
  return '<h3 class="h3" style="margin-top:12px">引渡条件<small>契約の前に選ぶ</small></h3><div class="pickl">' + INCO.map((x, i) => '<button class="btn ' + (d.inco === i ? 'on' : '') + '" data-a="inco" data-p="' + d.id + '|' + i + '">' + x.k + '　' + x.n + '<small>' + x.d + '</small></button>').join('') + '</div>';
}
A.inco = p => { const a = p.split('|'), d = G.co.deals.find(x => x.id === +a[0]); if (!d) return; d.inco = +a[1]; save(); dealSheet(d.id); };
A.swim = p => {
  const d = G.co.deals.find(x => x.id === +p); if (!d) return;
  modal({ t: '泳がせる', cls: 'ura', h: '<p>' + esc(d.cl) + 'との取引を、気づいていないふりで履行まで進める。荷と金の行き先を班に追わせ、' + esc(orgN(d.front)) + 'の調達を一つの案件として扱う。</p><p class="hint">案件が一つ増える。同時に抱える上限を超えることがある。取引を続ける以上、社内で問題になる危険は残る。</p>', btns: [{ l: '泳がせる', c: 'pri', f: () => actSwim(d.id) }, { l: 'やめる', c: 'lnk' }] });
};

/* ---- 記録の持ち出し ---- */
function vBackup() { return '<h2 class="h3">記録の持ち出し</h2><p class="hint" style="margin-bottom:8px">進行の記録を文字列にして、別の端末やブラウザへ移せる。</p><div class="rb">' + btn('expo', null, '記録を書き出す') + btn('impo', null, '記録を読み込む') + '</div>'; }
A.expo = () => modal({ t: '記録を書き出す', h: '<p>下の文字列を、全て写して保管する。読み込むときに貼り付ける。</p><textarea class="bk" id="bk-out" readonly rows="6">' + exportSave() + '</textarea><button class="btn" data-a="bkcopy" style="margin-top:8px;text-align:center">全て写し取る</button>', btns: [{ l: '閉じる', c: 'lnk' }] });
A.bkcopy = () => {
  const t = $('#bk-out'); if (!t) return; t.focus(); t.select();
  const done = ok => toast(ok ? '写し取った' : '写し取れなかった。長押しで選んで写す');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(() => done(true), () => { try { done(document.execCommand('copy')); } catch (e) { done(false); } });
  else { try { done(document.execCommand('copy')); } catch (e) { done(false); } }
};
A.impo = () => modal({ t: '記録を読み込む', h: '<p>書き出した文字列を、下に貼り付ける。' + (G ? '<b>いまの記録は、読み込んだ記録に置き換わる。</b>' : '') + '</p><textarea class="bk" id="bk-in" rows="6" placeholder="ここに貼り付ける"></textarea><button class="btn pri" data-a="bkload" style="margin-top:8px">読み込む</button>', btns: [{ l: 'やめる', c: 'lnk' }] });
A.bkload = () => {
  const t = $('#bk-in'); if (!t) return;
  if (!importSave(t.value)) return toast('読み込めなかった。文字列が欠けていないかを確かめる');
  closeModal(); Q.length = 0; UI.screen = G.over ? 'over' : 'game'; UI.tab = 'act'; UI.caseId = null; UI.orgK = null; render(); scrollTo(0, 0); toast('読み込んだ');
};

/* ---- 終幕に添える言葉 ---- */
function endExtra() {
  const dead = Object.keys(ORGS).filter(k => !ORGS[k].hidden && G.orgs[k].dead).length, bonds = G.team.filter(m => m.bond >= 3).length, line = G.flags.line || 0; let h = '';
  if (dead) h += '<p>' + dead + ' つの組織が、国内で動く力を失った。</p>';
  if (bonds) h += '<p>班員のうち ' + bonds + ' 人は、最後まであなたの隣にいた。</p>';
  if (line) h += '<p>記録に残らない仕事を、' + line + ' 度引き受けた。それを知るのは、司令とあなただけだ。</p>';
  else if (G.flags.s1 === 2) h += '<p>記録に残せない仕事は、一度も引き受けなかった。</p>';
  if (G.flags.ally) h += '<p>' + colS('miyoshi') + 'は、いまも何も訊かない。</p>';
  return h;
}
