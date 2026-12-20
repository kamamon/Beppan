'use strict';
/* 別班 ― 表と裏  特命と追加の任務 */

function pickOrg() {
  const ac = activeCases().filter(c => !ORGS[c.org].hidden); if (ac.length) return pick(ac).org;
  const keys = Object.keys(ORGS).filter(k => !ORGS[k].hidden && G.orgs[k].str > 0);
  return keys.length ? pick(keys) : pick(Object.keys(ORGS).filter(k => !ORGS[k].hidden));
}
/* 組織の解明を進める。全容が明らかになったら無力化する */
function orgKnow(k, v) {
  const og = G.orgs[k]; og.know = clamp(og.know + v, 0, 100); RB.push(orgN(k) + 'の解明度 +' + v);
  if (og.know >= 100 && !og.dead && !ORGS[k].hidden) { og.str = 0; og.dead = 1; ch({ threat: -8, trust: 5 }); logAdd(orgN(k) + 'の全容を解明。', 'good'); return '<p><b>' + orgN(k) + 'の全容が明らかになった。</b>公安と入管が一斉に動き、組織は国内の拠点を全て失った。</p>'; }
  return '';
}
/* 裏づけの取れた情報を1件加える（確度の低いほうの見立てを補う） */
function sureIntel(c, raw) { const cat = confOf(tally(c, 'who')) <= confOf(tally(c, 'where')) ? 'who' : 'where'; return addIntel(c, cat, 'B', { raw, sure: true }); }

/* ---------- 特命 ---------- */
function addMission(k, o) { o = o || {}; const m = { id: ++G.bp.mseq, k, dl: G.day + MISSIONS[k].days, aid: o.aid || 0 }; G.bp.missions.push(m); return m; }
function opsDay() {
  const bp = G.bp;
  bp.missions = bp.missions.filter(m => {
    if (m.dl >= G.day) return true; const M = MISSIONS[m.k];
    if (m.k === 'exfil') {
      const a = assetById(m.aid);
      if (a && a.risk >= 60) { G.assets = G.assets.filter(x => x !== a); if (a.task) { const c = caseById(a.task.cid); if (c) c.leads[a.task.li].busy = null; } fx({ trust: -3, exp: 4 }); Q.push({ t: '協力者を失った', cls: 'ng', h: '<p>退避は間に合わなかった。協力者「' + a.code + '」は、相手の手に落ちた。</p>' }); logAdd('協力者「' + a.code + '」を失った。', 'bad'); }
    } else { fx({ trust: -1 }); logAdd('特命「' + M.n + '」は期限切れになった。'); }
    return false;
  });
  G.assets.forEach(a => {
    if (a.stage === 3 && a.risk >= 70 && !bp.missions.some(m => m.k === 'exfil' && m.aid === a.id)) {
      addMission('exfil', { aid: a.id });
      Q.push({ t: '協力者が危ない', cls: 'ura', h: '<p>協力者「' + a.code + '」の動きが、相手に知られかけている。このまま使い続ければ失う。</p><p>国外へ逃がすなら、4日以内に動く（「案件」の画面の特命から）。使うのをやめて危険が下がるのを待つ手もある。</p>' });
    }
  });
  if (G.cfg.missions && G.day >= bp.nextMis) {
    bp.nextMis = G.day + rnd(6, 10);
    if (bp.missions.filter(m => m.k !== 'exfil').length < 2) {
      const ks = Object.keys(MISSIONS).filter(k => !MISSIONS[k].asset && !bp.missions.some(m => m.k === k) && !(MISSIONS[k].once && bp.safe));
      if (ks.length) {
        const m = addMission(pick(ks)), M = MISSIONS[m.k];
        Q.push({ t: '司令からの特命', cls: 'ura', h: '<p class="stampline">' + M.n + '</p><p>' + M.d + '</p><p>期限は' + fmtDate(m.dl) + 'まで。「案件」の画面から実行する。</p>' });
        logAdd('特命：' + M.n, 'ura');
      }
    }
  }
}
function actMission(id) {
  const m = G.bp.missions.find(x => x.id === +id); if (!m) return; const M = MISSIONS[m.k]; skipWork();
  const a = m.aid ? assetById(m.aid) : null;
  const cfg = { type: M.sc, name: M.n, title: a ? '協力者「' + a.code + '」' : '特命', base: 3 + G.cfg.diffAdj + expPen() + (m.k === 'escort' || m.k === 'exfil' ? 1 : 0) };
  if (m.k === 'cache') { cfg.pv = '尾行がないことを確かめてから、隠し場所へ向かう。'; cfg.noCtx = 1; }
  startScene(cfg, (g, det) => {
    ch({ sta: -16, str: g > 0 ? 2 : 6, exp: (det || 0) * 2 + 1 });
    G.bp.missions = G.bp.missions.filter(x => x !== m);
    const e = g >= 1 ? M.ok : M.ng; let h = '<p>' + (g >= 1 ? M.okT : M.ngT) + '</p>'; const f = {};
    ['trust', 'threat', 'exp', 'funds'].forEach(k => { if (e[k]) f[k] = g === 1 ? Math.round(e[k] / 2) : e[k]; });
    if (g === 3) f.trust = (f.trust || 0) + 1;
    ch(f); if (g >= 2 && m.k === 'coast') favGain('jcg', 1); if (g >= 2 && m.k === 'liaison') favGain('mofa', 1);
    if (e.know) h += orgKnow(pickOrg(), g === 1 ? Math.round(e.know / 2) : e.know + (g === 3 ? 4 : 0));
    if (e.intel && g >= 2) { const ac = activeCases().filter(c => c.leads[0].done); if (ac.length) { const c = pick(ac); sureIntel(c, '友好機関の資料'); h += '<p>「' + c.op + '」について、裏づけの取れた情報が一件加わった。</p>'; } }
    if (e.safe && g >= 1) { G.bp.safe = 1; h += '<p>これからは、現場に出ない日の露見度の下がり方が倍になる。</p>'; }
    if (m.k === 'exfil' && a) { if (a.task) { const c = caseById(a.task.cid); if (c) c.leads[a.task.li].busy = null; } G.assets = G.assets.filter(x => x !== a); logAdd('協力者「' + a.code + '」' + (g >= 1 ? 'を国外へ逃がした。' : 'を失った。'), g >= 1 ? 'good' : 'bad'); }
    if (g === 1) h += '<p class="hint">完全な成功ではなかった。得られたものは半分にとどまる。</p>';
    logAdd('特命「' + M.n + '」：' + (g >= 1 ? '達成' : '失敗'), g >= 1 ? 'good' : 'bad');
    result('特命 ― ' + M.n, h, g >= 1 ? 'ok' : 'ng'); rankCheck(); endSlot('特命', 'ura');
  });
}

/* ---------- 逆監視 ---------- */
function actCounter() {
  skipWork();
  startScene({ type: 'counter', base: 3 + Math.floor(G.st.exp / 30) + G.cfg.diffAdj - (G.rules.plain ? 1 : 0), title: '自分を餌にする' }, (g) => {
    ch({ sta: -14, str: 3 }); gainXp('sv', 1); let h;
    if (g >= 2) { ch({ exp: -(g === 3 ? 24 : 18) }); const k = pickOrg(); h = '<p>付いていた者の顔と車を押さえた。素性を辿ると、' + orgN(k) + 'につながった。相手は、監視が割れたことを知って手を引いた。</p>' + orgKnow(k, 5); }
    else if (g === 1) { ch({ exp: -8 }); h = '<p>誰かが付いていたのは確かだ。顔までは押さえられなかったが、相手は一度離れた。</p>'; }
    else { ch({ exp: g < 0 ? 8 : 3 }); h = '<p>' + (g < 0 ? '逆に、こちらの班員の顔を相手に見せてしまった。' : '後ろには誰も現れなかった。今日は付いていなかったのか、相手が上手だったのか。') + '</p>'; }
    result('逆監視', h, g >= 1 ? 'ok' : 'ng'); endSlot('逆監視', 'ura');
  });
}

/* ---------- 送り込まれた人間の逆用 ---------- */
function actPlayback(id) {
  const a = assetById(id); if (!a || !a.odd) return; skipWork();
  const sk = G.sk.an >= G.sk.cv ? 'an' : 'cv'; const ok = Math.random() * 100 < selfPct(sk, 5, 0);
  ch({ sta: -8, str: 3 }); gainXp(sk, ok ? 2 : 1);
  if (a.task) { const c = caseById(a.task.cid); if (c) c.leads[a.task.li].busy = null; }
  G.assets = G.assets.filter(x => x !== a); let h;
  if (ok) {
    const cs = activeCases().slice().sort((x, y) => x.dl - y.dl); cs.forEach(c => c.leads.forEach(l => { l.alert = Math.max(0, l.alert - 1); }));
    const c = cs[0]; if (c) { c.dl += 3; c.eLo += 3; c.eHi += 3; }
    ch({ exp: -10, trust: 3 });
    h = '<p>気づいていないふりを続け、作り物の報告を一つ、相手に持ち帰らせた。相手はこちらの狙いを見誤り、警戒を緩めた。' + (c ? '「' + c.op + '」の決行は3日遅れる。' : '') + '</p>';
  } else { ch({ exp: 8 }); h = '<p>相手は、こちらが気づいたことに気づいた。送り込まれた人間は姿を消し、こちらの顔ぶれの一部は相手に渡った。</p>'; }
  logAdd('送り込まれた人間の逆用：' + (ok ? '成功' : '失敗'), ok ? 'good' : 'bad');
  result('逆用', h, ok ? 'ok' : 'ng'); endSlot('逆用', 'ura');
}
