(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, H = window.Hantei, D = {}, CH = [['kim', 'キム'], ['goro', '大門五郎']], V = '?v=3';
  var JN = { vj: '垂直ジャンプ', vh: '垂直小ジャンプ', fj: '前ジャンプ', fb: '前大ジャンプ', fh: '前小ジャンプ', fm: '前中ジャンプ', bj: '後ろジャンプ', bb: '後ろ大ジャンプ', bh: '後ろ小ジャンプ', bm: '後ろ中ジャンプ' };
  var GR = [['stance', '立ち・しゃがみ'], ['move', '移動'], ['normal', '通常技・特殊技'], ['throw', '投げ'], ['special', '必殺技'], ['airsp', '空中の必殺技'], ['super', '超必殺技（通常版）']];
  var EX = [
    ['連係に割り込む', '50;kim;cB~cA.0.1~hanB.0.1;goro;gc.1~cA'],
    ['飛び込みから下段', '110;kim;fj_D.20~cB;goro;gs.5'],
    ['対空', '130;goro;fj_D.20;kim;cC.26'],
    ['地雷震を跳んでかわす', '120;goro;jiraiA;kim;fj_D.28']
  ];
  var S = { t: 1, d: 50, p: [], o: [-1, -1] }, R = null, N = 1, timer = null, map = null, Q = [{ a: 'cC', f: 11, h: 0 }, { a: 'fj_D', f: 30, h: 0 }], qd = 90;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function lim(v, a, b) { v = Math.round(+v) || 0; return Math.max(a, Math.min(b, v)); }
  // ---- 動作の並び ----
  // 1つの動作：a=動作, v=数値（攻撃を出すF／続けるF／ガード回数）, w=遅らせるF, x=キャンセル
  function jp(a) { var m = /^([vfb][jhbm])(?:_(.+))?$/.exec(a); return m ? { j: m[1], b: m[2] || '' } : null; }
  function kind(c, a) { var A; return jp(a) ? 'jump' : /^g[sca]$/.test(a) ? 'guard' : /^5/.test(a) ? 'normal' : (A = H.find(D[c], a)) && (A.loop || A.hold) ? 'keep' : 'act'; }
  function toSim(c, s, last) {
    var j = jp(s.a), k = kind(c, s.a), o = { wait: s.w || 0, cx: s.x ? 1 : 0 };
    if (j) { o.jump = j.j; if (j.b) { o.btn = j.b; o.at = s.v; } } else if (k === 'guard') { o.guard = { gs: 1, gc: 2, ga: 3 }[s.a]; o.times = last ? 99 : s.v; } else { o.id = s.a; if (k === 'keep') o.len = s.v; }
    return o;
  }
  function steps(i) { var p = S.p[i]; return p.s.map(function (s, k) { return toSim(p.c, s, k === p.s.length - 1); }); }
  function base(c, s) { var j = jp(s.a); if (j || /^g/.test(s.a)) return { jump: 1 }; return H.action(D[c], { id: s.a }, 40); }
  function canCx(c, prev, s) {
    var n = jp(s.a) || /^g/.test(s.a) ? { jump: 1 } : /^5/.test(s.a) ? { id: s.a, g: 'normal' } : H.find(D[c], s.a), a = base(c, prev), r;
    if (!n || a.jump) return null; r = H.cancel(a, n);
    if (/^5/.test(prev.a) && !r) { a = H.action(D[c], { id: prev.a }, 200); r = H.cancel(a, n); }
    return r;
  }
  function range(c, s) { // 数値の範囲と初期値
    var j = jp(s.a), k = kind(c, s.a), l;
    if (j && j.b) { l = D[c].ja[s.a]; return [l[0][0], l[l.length - 1][0], 20]; }
    if (k === 'guard') return [1, 8, 1]; if (k === 'keep') return [s.a === 'run' ? 8 : 1, 60, s.a === 'run' ? 16 : 10]; return null;
  }
  function fix(p) {
    p.s.forEach(function (s, k) {
      var r = range(p.c, s), x; if (r) s.v = s.v ? lim(s.v, r[0], r[1]) : r[2]; else s.v = 0;
      if (k) { x = canCx(p.c, p.s[k - 1], s); if (!x) s.x = 0; else if (s.x) s.w = Math.min(s.w, x[1] - x[0]); } else s.x = 0;
    });
  }
  function valid(c, a) { var j = jp(a); return j ? !!D[c].jumps[j.j] && (!j.b || !!D[c].ja[a]) : /^(g[sca]|5[ABCD])$/.test(a) || !!H.find(D[c], a); }
  function aname(c, a) { var j = jp(a), A; if (j) return JN[j.j] + (j.b ? '→' + j.b : ''); if (a === 'gs') return '立ちガード'; if (a === 'gc') return 'しゃがみガード'; if (a === 'ga') return '正しくガード'; if (/^5/.test(a)) return '立ち' + a[1]; A = H.find(D[c], a); return A ? A.n : a; }
  function opts(c, cur, still) {
    var d = D[c], h = '', j = jp(cur);
    function g(l, a) { h += '<optgroup label="' + l + '">' + a.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur || j && x[0] === j.j ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</optgroup>'; }
    if (!still) g('ガード', [['gs', '立ちガード'], ['gc', 'しゃがみガード'], ['ga', '正しくガード（上段も下段も）']]);
    GR.forEach(function (G) {
      var l = d.acts.filter(function (a) { return a.g === G[0] && (still || !/^[nf][ABCD]$/.test(a.id)); }).map(function (a) { return [a.id, a.n]; });
      if (G[0] === 'normal' && !still) l = ['A', 'B', 'C', 'D'].map(function (b) { return ['5' + b, '立ち' + b + '（近・遠は距離で決まる）']; }).concat(l);
      if (l.length) g(G[1], l); if (G[0] === 'move') g('ジャンプ', Object.keys(JN).map(function (k) { return [k, JN[k]]; }));
    });
    return h;
  }
  function slider(i, k, f, lab, v, a, b, unit) { return '<label>' + lab + ' <output>' + v + unit + '</output><input type="range" data-u="' + unit + '" data-i="' + i + '" data-k="' + k + '" data-f="' + f + '" min="' + a + '" max="' + b + '" value="' + v + '"></label>'; }
  function air(i, k, a) { var j = jp(a); return j ? '<label>空中で出す攻撃<select data-i="' + i + '" data-k="' + k + '" data-f="b">' + ['', 'A', 'B', 'C', 'D', 'CD'].map(function (b) { return '<option value="' + b + '"' + (b === j.b ? ' selected' : '') + '>' + (b || '出さない') + '</option>'; }).join('') + '</select></label>' : ''; }
  // ジャンプ攻撃を出す時点の目安（跳んですぐ・早め・頂点・遅め・着地ぎりぎり）
  function tiers(c, a) {
    var j = jp(a), d = D[c], l = d.ja[a], lo = l[0][0], hi = lo, ap = 0, y = -1, i;
    d.jumps[j.j].f.forEach(function (f, n) { if (f[2] > y) { y = f[2]; ap = n + 1; } });
    for (i = l.length - 1; i >= 0; i--) if (H.action(d, { jump: j.j, btn: j.b, at: l[i][0] }, 0).f.some(function (f) { return f[2] > 0 && d.poses[f[0]].a.length; })) { hi = l[i][0]; break; }
    var m = function (a, b) { return Math.round((a + b) / 2); };
    return ap > lo + 1 && ap < hi - 1 ? [['最速', lo], ['早め', m(lo, ap)], ['頂点', ap], ['遅め', m(ap, hi)], ['ぎりぎり', hi]] : [['最速', lo], ['早め', m(lo, hi)], ['ぎりぎり', hi]];
  }
  function brief(i, k) { // 閉じているときの一言
    var p = S.p[i], s = p.s[k], kd = kind(p.c, s.a), last = k === p.s.length - 1, a = [], r = range(p.c, s);
    if (k) a.push(s.x ? (s.w ? 'キャンセル・' + s.w + 'F遅らせる' : 'キャンセル') : s.w ? s.w + 'F待って' : 'すぐ'); else if (s.w) a.push(s.w + 'F遅らせる');
    if (kd === 'jump' && r) a.push(s.v + 'F目に攻撃'); if (kd === 'guard') a.push(last ? '最後まで' : s.v + '回'); if (kd === 'keep' && !last) a.push(s.v + 'F'); return a.join('・');
  }
  function editor(i) {
    var p = S.p[i], h = '<label>キャラ<select data-i="' + i + '" data-f="c">' + CH.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === p.c ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>';
    p.s.forEach(function (s, k) {
      var last = k === p.s.length - 1, r = range(p.c, s), kd = kind(p.c, s.a), on = S.o[i] === k, x;
      h += '<div class="st' + (on ? ' on' : '') + '"><button type="button" class="row" aria-expanded="' + on + '" data-i="' + i + '" data-k="' + k + '" data-f="open"><b>' + (k + 1) + '</b><span>' + esc(aname(p.c, s.a)) + '<small>' + brief(i, k) + '</small></span><i>' + (on ? '閉じる' : '変える') + '</i></button>';
      if (!on) { h += '</div>'; return; }
      h += '<div class="bd">';
      if (k) {
        x = canCx(p.c, p.s[k - 1], s); var g = kind(p.c, p.s[k - 1].a) === 'guard';
        h += (x ? '<label>つなぎ方<select data-i="' + i + '" data-k="' + k + '" data-f="x"><option value="1"' + (s.x ? ' selected' : '') + '>キャンセルして出す</option><option value="0"' + (s.x ? '' : ' selected') + '>前の動作が終わってから出す</option></select></label>' : '') +
          slider(i, k, 'w', g ? 'ガード硬直が解けてから待つ' : s.x ? 'キャンセルを遅らせる' : '前の動作が終わってから待つ', s.w, 0, s.x ? x[1] - x[0] : 40, 'F');
      }
      h += '<label>動作<select data-i="' + i + '" data-k="' + k + '" data-f="a">' + opts(p.c, s.a) + '</select></label>' + air(i, k, s.a);
      if (kd === 'jump' && r) h += '<div class="seg" role="group" aria-label="攻撃を出す時点">' + tiers(p.c, s.a).map(function (t) { return '<button type="button" data-i="' + i + '" data-k="' + k + '" data-f="tm" data-v="' + t[1] + '" aria-pressed="' + (t[1] === s.v) + '">' + t[0] + '</button>'; }).join('') + '</div>' + slider(i, k, 'v', '攻撃を出すタイミング（ジャンプの', s.v, r[0], r[1], 'F目）');
      if (kd === 'keep') h += last ? '<p>最後の動作なので、そのまま続けます。</p>' : slider(i, k, 'v', '続ける長さ', s.v, r[0], r[1], 'F');
      if (kd === 'guard') h += last ? '<p>最後までガードし続けます。</p>' : slider(i, k, 'v', 'ガードする回数', s.v, r[0], r[1], '回');
      if (!k && kd !== 'guard') h += slider(i, k, 'w', '動き出しを遅らせる', s.w, 0, 60, 'F');
      h += (p.s.length > 1 ? '<button type="button" data-i="' + i + '" data-k="' + k + '" data-f="del">この動作を消す</button>' : '') + '</div></div>';
    });
    if (p.s.length < 6) h += '<button type="button" data-i="' + i + '" data-f="add">＋ 続けて出す動作を足す</button>';
    $('e' + i).innerHTML = h;
  }
  function onEdit(e) {
    var el = e.target.closest('[data-f]'); if (!el) return; var f = el.dataset.f, btn = /^(add|del|open|tm)$/.test(f);
    if (btn !== (e.type === 'click') || (el.type === 'range') !== (e.type === 'input')) return;
    var i = +el.dataset.i, k = +el.dataset.k, p = S.p[i], s = p.s[k], j, n;
    if (f === 'open') { S.o[i] = S.o[i] === k ? -1 : k; editor(i); $('e' + i).querySelectorAll('.row')[k].focus({ preventScroll: true }); return; }
    if (f === 'c') { p.c = el.value; p.s.forEach(function (s) { if (!valid(p.c, s.a)) { s.a = 'cA'; s.v = 0; } }); }
    else if (f === 'a') { s.a = JN[el.value] ? el.value + '_D' : el.value; s.v = 0; }
    else if (f === 'b') { j = jp(s.a); s.a = j.j + (el.value ? '_' + el.value : ''); }
    else if (f === 'x') { s.x = +el.value; s.w = 0; }
    else if (f === 'del') { p.s.splice(k, 1); S.o[i] = -1; } else if (f === 'tm') s.v = +el.dataset.v;
    else if (f === 'add') { n = { a: 'cA', v: 0, w: 0, x: 0 }; n.x = canCx(p.c, p.s[p.s.length - 1], n) ? 1 : 0; p.s.push(n); S.o[i] = p.s.length - 1; }
    else { s[f] = +el.value; el.previousElementSibling.textContent = el.value + el.dataset.u; el.closest('.st').querySelector('small').textContent = brief(i, k); if (f === 'v') [].forEach.call(el.closest('.st').querySelectorAll('[data-f=tm]'), function (b) { b.setAttribute('aria-pressed', +b.dataset.v === s.v); }); change(true); return; }
    fix(p); editor(i); change(true);
    if (f === 'add') $('e' + i).querySelector('.st.on select[data-f=a]').focus({ preventScroll: true });
  }
  // ---- 計算 ----
  function segOf(i, t) { var g = null; R.seg[i].forEach(function (x) { if (x.t <= t) g = x; }); return g; }
  function nm(i, k) { // 実際に出た動作の名前
    var s = S.p[i].s[k], g = R.seg[i].filter(function (x) { return x.k === k; })[0], j = jp(s.a), a;
    if (j) { a = s.a; if (k && S.p[i].s[k - 1].a === 'run' && /^f[jh]/.test(a)) a = a.replace('fj', 'fb').replace('fh', 'fm'); return aname(S.p[i].c, a); }
    return g && g.a.n ? g.a.n : aname(S.p[i].c, s.a);
  }
  function span(a, c) { // 攻撃判定が出ている最初と最後のF
    if (a.sp) return a.sp; var f = 0, l = 0;
    a.f.forEach(function (x, n) { var p = D[c].poses[x[0]]; if (p.a.length || p.t || p.q || p.g) { if (!f) f = n + 1; l = n + 1; } }); return a.sp = [f, l];
  }
  function phase(i, o) { // 帯の色分け
    if (!o) return 'non'; if (o.st === 'stop') return 'stp'; if (o.st === 'stun') return 'gst'; if (o.st === 'guard') return 'grd';
    if (o.st === 'idle') return o.done ? 'grd' : 'non'; if (o.st !== 'act' || !o.a) return 'non';
    var p = D[S.p[i].c].poses[o.pi], sp = span(o.a, S.p[i].c);
    if (o.live && (p.a.length || p.q) || p.t || p.g) return 'atk';
    if (!sp[0]) return o.a.hold || o.a.loop || o.a.jump || o.a.g === 'move' ? 'mov' : 'rec';
    return o.n < sp[0] ? (o.a.jump && o.n < (o.a.at || 0) ? 'mov' : 'pre') : o.n > sp[1] ? 'rec' : 'pre';
  }
  function calc() { stop(); R = H.run(D[S.p[0].c], steps(0), D[S.p[1].c], steps(1), S.d, 420); N = R.log.length; S.t = lim(S.t, 1, N); }
  function freeDiff(e) { // ガード後、どちらが何F早く動けるか（キャンセルしたときは出さない）
    var a = e.w - 1, b = 1 - a, ta = 0, tb = 0, t, o, nx = R.ev.filter(function (x) { return x.t > e.t; })[0];
    for (t = e.t + 1; t <= N; t++) { o = R.log[t - 1]; if (!ta && o[a].st !== 'stop' && (o[a].k !== e.k || o[a].done || o[a].wait > 0)) ta = t; if (!tb && o[b].st !== 'stop' && o[b].st !== 'stun') tb = t; }
    if (!ta || !tb || nx && nx.t < Math.max(ta, tb)) return ''; var g = segOf(a, ta); if (g && g.k === e.k + 1 && S.p[a].s[g.k].x) return '';
    return ta === tb ? '2人は同時に動けるようになります。' : ((ta < tb ? a : b) + 1) + 'Pが' + Math.abs(ta - tb) + 'F早く動けます。';
  }
  function verdict() {
    var r = R.res, o = R.log[N - 1], w, v, st = '', p, ph, L;
    if (!r) return R.ev.length ? ['ok', '攻撃は全部ガードされます', R.ev.length + '回ガードして、どちらにも当たりません。'] : ['none', 'どちらの攻撃も届きません', N + 'F目まで見ました。'];
    if (r.w === 'trade') return ['trade', '相打ちです', N + 'F目に、1Pの「' + nm(0, o[0].k) + '」と2Pの「' + nm(1, o[1].k) + '」が同時に当たります。'];
    if (r.w === 'clash') return ['trade', '投げが同時に成立します', N + 'F目です。'];
    if (r.how === 'lock') return ['ok', r.by + 'Pの「' + nm(r.by - 1, o[r.by - 1].k) + '」をガードします', '乱舞技なので、ここで終わります。'];
    w = r.w - 1; v = 1 - w; p = o[v]; ph = phase(v, v === 0 ? p : p); L = (v + 1) + 'P';
    if (r.how === 'parry') return ['w' + r.w, r.w + 'Pの当て身が成立します', N + 'F目に、' + L + 'の打撃を取ります。'];
    if (p.st === 'guard' || p.st === 'stun') st = L + 'は' + (p.gd === 1 ? '立ちガードなので、下段をガードできません' : 'しゃがみガードなので、中段をガードできません');
    else if (p.st === 'act' && p.a.jump && ph !== 'pre' && ph !== 'atk') st = L + 'は空中（' + nm(v, p.k) + '）です';
    else if (p.st === 'act') st = L + 'の「' + nm(v, p.k) + '」' + (ph === 'pre' ? 'は、まだ攻撃判定が出ていません' : ph === 'rec' ? 'の硬直中です' : ph === 'atk' ? 'は、攻撃判定が届いていません' : 'の途中です');
    else st = L + 'は何もしていません（ガードしていません）';
    if (r.how === 'quake' && p.st === 'guard') st = L + 'は立ちガードなので、地震をガードできません';
    if (r.how === 'throw') st = p.st === 'act' ? L + 'は「' + nm(v, p.k) + '」の途中です' : L + 'は投げられる状態です';
    return ['w' + r.w, r.w + 'Pの「' + nm(w, o[w].k) + '」が' + (r.how === 'throw' ? '決まります' : '当たります'), N + 'F目。' + st + '。'];
  }
  function story() {
    var a = R.ev.map(function (e) { return [e.t, (3 - e.w) + 'Pが、' + e.w + 'Pの「' + nm(e.w - 1, e.k) + '」をガードします。' + freeDiff(e)]; }), v = verdict();
    if (R.res) a.push([N, v[1] + '。']);
    $('story').innerHTML = a.map(function (x) { return '<li><button type="button" data-t="' + x[0] + '"><b>' + x[0] + 'F目</b><span>' + esc(x[1]) + '</span></button></li>'; }).join('');
    $('vd').className = 'vd ' + v[0]; $('vt').textContent = v[1]; $('vs').textContent = v[2];
  }
  // ---- 絵 ----
  function css(n) { return getComputedStyle($('tool')).getPropertyValue(n).trim(); }
  function size(cv, W, h) { var K = window.devicePixelRatio || 1, g; cv.width = W * K; cv.height = h * K; cv.style.height = h + 'px'; g = cv.getContext('2d'); g.scale(K, K); return g; }
  function stage(cv, P, lab, fx0) {
    var W = cv.clientWidth, x1 = P[0].x / 256, x2 = P[1].x / 256; if (!W) return;
    var hh = Math.round(Math.max(230, Math.min(420, W * .56))), z = W / Math.max(270, Math.abs(x1 - x2) + 150), top = Math.max(146, P[0].y / 256 + 142, P[1].y / 256 + 142);
    z = Math.min(z, (hh - 70) / top);
    var g = size(cv, W, hh), mid = (x1 + x2) / 2, fx = function (x) { return W / 2 + (x - mid) * z; }, fy = function (y) { return hh - 22 + y * z; };
    g.fillStyle = css('--stage'); g.fillRect(0, 0, W, hh); g.strokeStyle = css('--grid'); g.lineWidth = 1; g.beginPath();
    for (var gx = Math.ceil((mid - W / 2 / z) / 32) * 32; fx(gx) < W; gx += 32) { g.moveTo(Math.round(fx(gx)) + .5, 0); g.lineTo(Math.round(fx(gx)) + .5, fy(0)); }
    g.stroke(); g.strokeStyle = css('--floor'); g.lineWidth = 2; g.beginPath(); g.moveTo(0, fy(0)); g.lineTo(W, fy(0)); g.stroke();
    function rc(o, b) { var cx = Math.floor(o.x / 256) + (o.face > 0 ? -b[0] : b[0]), cy = -Math.floor(o.y / 256) + b[1]; return [fx(cx - b[2]), fy(cy - b[3]), 2 * b[2] * z, 2 * b[3] * z]; }
    function box(o, b, col, a, dash) {
      var r = rc(o, b); g.setLineDash(dash || []); if (a) { g.globalAlpha = a; g.fillStyle = col; g.fillRect(r[0], r[1], r[2], r[3]); g.globalAlpha = 1; }
      g.strokeStyle = col; g.lineWidth = dash ? 1 : 2; g.strokeRect(r[0], r[1], r[2], r[3]); g.setLineDash([]);
    }
    var tops = [];
    P.forEach(function (o, i) {
      var col = css(i ? '--h2' : '--h1'), up = null; o.p.h.forEach(function (b) { box(o, b, col, .3); var r = rc(o, b); if (!up || r[1] < up[1]) up = r; });
      if ($('pb').checked && o.p.p) box(o, o.p.p, css('--push'), 0, [4, 3]);
      if (up) { g.fillStyle = col; g.beginPath(); g.arc(up[0] + up[2] * (o.face > 0 ? .74 : .26), up[1] + Math.min(up[3] * .4, 12 * z), Math.max(2.5, 2.4 * z), 0, 7); g.fill(); } // 向きが分かる目印
      tops[i] = up ? up[1] : fy(-o.y / 256 - 90);
    });
    P.forEach(function (o, i) {
      (o.p.g || []).forEach(function (b) { box(o, b, css('--parry'), .35); });
      if (o.live !== false) o.p.a.forEach(function (b) { box(o, b, css('--atk'), .5); });
      if (o.p.t) { box(o, o.p.t, css('--thr'), .4); if (!(P[1 - i].p.s & 1) && P[1 - i].p.i !== 1) box(P[1 - i], P[1 - i].p.v, css('--thr'), 0, [5, 3]); }
      if (o.p.q && o.live !== false) { g.fillStyle = css('--atk'); g.globalAlpha = .6; g.fillRect(0, fy(0), W, 6); g.globalAlpha = 1; }
    });
    g.textAlign = 'center'; var X = P.map(function (o) { return fx(o.x / 256); }), lw = Math.min(W * .46, 190);
    if (Math.abs(X[0] - X[1]) < lw + 6) { var m = (X[0] + X[1]) / 2, s = X[0] <= X[1] ? 1 : -1; X = [m - s * (lw / 2 + 3), m + s * (lw / 2 + 3)]; }
    X = X.map(function (x) { return Math.max(lw / 2 + 2, Math.min(W - lw / 2 - 2, x)); });
    P.forEach(function (o, i) { // 名札：いま何をしているか
      var col = css(i ? '--h2' : '--h1'), y = 6; g.fillStyle = css('--stage'); g.globalAlpha = .85; g.fillRect(X[i] - lw / 2, y, lw, 38); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 1.5; g.strokeRect(X[i] - lw / 2, y, lw, 38);
      g.fillStyle = css('--txt'); g.font = '700 13px system-ui,sans-serif'; g.fillText((i + 1) + 'P ' + lab[i][0], X[i], y + 16, lw - 8); g.fillStyle = css(lab[i][2] || '--txt'); g.font = '700 12px system-ui,sans-serif'; g.fillText(lab[i][1], X[i], y + 32, lw - 8);
      g.fillStyle = col; g.font = '700 13px system-ui,sans-serif'; g.fillText((i ? '2P' : '1P') + (o.face > 0 ? '→' : '←'), fx(o.x / 256), hh - 5);
    });
    if (fx0) { // 触れた瞬間の合図
      var v = P[fx0.v], t = fx0.hit, y = Math.max(74, Math.min(hh - 40, tops[fx0.v] + 24)), bk = P[1 - fx0.v].x <= v.x ? 1 : -1, xx = Math.max(60, Math.min(W - 60, fx(v.x / 256) + bk * (58 + 20 * z))), c = css(t ? '--atk' : '--gst'), k, r1 = t ? 44 : 34;
      g.fillStyle = c; g.beginPath(); for (k = 0; k < 20; k++) { var q = k % 2 ? r1 * .74 : r1; g.lineTo(xx + Math.cos(k * Math.PI / 10) * q * 1.25, y + Math.sin(k * Math.PI / 10) * q * .72); } g.fill();
      g.fillStyle = '#fff'; g.font = '800 ' + (t ? 17 : 15) + 'px system-ui,sans-serif'; g.textBaseline = 'middle'; g.fillText(fx0.txt, xx, y); g.textBaseline = 'alphabetic';
    }
  }
  var PH = { pre: ['攻撃が出る前', ''], atk: ['攻撃判定あり', '--atk'], rec: ['硬直中', ''], mov: ['移動中', ''], stp: ['ヒットストップ', ''], gst: ['ガード硬直', '--gst'], grd: ['ガードしている', '--gst'], non: ['待ち', ''] };
  function draw() {
    var l = R.log[S.t - 1], P = l.map(function (o, i) { return { p: D[S.p[i].c].poses[o.pi], x: o.x, y: o.y, face: o.face, live: o.live }; }), e, f = null;
    var lab = l.map(function (o, i) {
      var h = phase(i, o), a = o.k >= 0 && !o.done ? nm(i, o.k) : o.done ? '動作が全部終わった' : '動き出す前', q = PH[h].slice();
      if (h === 'mov' && o.y > 0) q[0] = '空中'; if (o.st === 'act' && o.n && o.a && !o.a.loop && !o.a.hold) q[0] = o.n + 'F目・' + q[0]; if (o.st === 'idle' && !o.done && o.k >= 0) q[0] = '待ち（次の動作まで' + o.wait + 'F）';
      return [a, q[0], q[1]];
    });
    R.ev.forEach(function (x) { if (S.t >= x.t && S.t < x.t + 8) e = x; });
    if (R.res && S.t === N && R.res.how !== 'lock') { var w = R.res.w; f = { v: w === 1 ? 1 : 0, hit: 1, txt: w === 'trade' ? '相打ち' : w === 'clash' ? '同時' : R.res.how === 'throw' ? '投げ' : R.res.how === 'parry' ? '当て身' : 'ヒット' }; }
    else if (e) f = { v: 2 - e.w, hit: 0, txt: 'ガード' };
    stage($('cv'), P, lab, f); meter(); $('tv').textContent = S.t + 'F目／' + N + 'F';
    [].forEach.call($('story').querySelectorAll('button'), function (b) { b.setAttribute('aria-current', +b.dataset.t === S.t); });
  }
  function meter() {
    var w = $('mw').clientWidth, l = 34, cw = Math.max(7, Math.min(16, (w - l - 4) / N)), W = Math.max(w, l + cw * N + 4), cv = $('mt'), g, row = [20, 66], h = 104; if (!w) return;
    cv.style.width = W + 'px'; g = size(cv, W, h); g.fillStyle = css('--txt'); g.textBaseline = 'middle';
    [0, 1].forEach(function (i) {
      g.font = '800 13px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = css(i ? '--h2' : '--h1'); g.fillText((i + 1) + 'P', 6, row[i] + 12);
      R.log.forEach(function (o, t) { g.fillStyle = css('--' + phase(i, o[i])); g.fillRect(l + t * cw, row[i], cw - (cw > 5 ? 1 : 0), 24); });
      R.seg[i].forEach(function (s, k) { // 動作の名前と切れ目
        var x = l + (s.t - 1) * cw, n = R.seg[i][k + 1], e = l + ((n ? n.t - 1 : N)) * cw; g.fillStyle = css('--txt'); g.fillRect(x - 1, row[i] - 15, 1.5, 39);
        g.save(); g.beginPath(); g.rect(x, row[i] - 18, e - x - 2, 18); g.clip(); g.font = '600 12px system-ui,sans-serif'; g.fillText(nm(i, s.k), x + 3, row[i] - 8); g.restore();
      });
    });
    g.textAlign = 'center'; g.font = '11px system-ui,sans-serif'; g.fillStyle = css('--txt'); for (var t = 10; t <= N; t += 10) g.fillText(t, l + (t - .5) * cw, h - 6);
    R.ev.concat(R.res && R.res.how !== 'lock' ? [{ t: N, hit: 1 }] : []).forEach(function (e) { var x = l + (e.t - .5) * cw; g.strokeStyle = css(e.hit ? '--atk' : '--gst'); g.lineWidth = 2; g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 90); g.stroke(); });
    var X = l + (S.t - 1) * cw; g.strokeStyle = css('--txt'); g.lineWidth = 2; g.strokeRect(X - 1, 18, cw + 1, 75); cv.cw = cw;
    var b = $('mw'); if (W > w) { if (X < b.scrollLeft + l) b.scrollLeft = X - l - 20; else if (X > b.scrollLeft + w - 40) b.scrollLeft = X - w * .5; }
  }
  function stop() { if (timer) { clearTimeout(timer); timer = null; } $('pl').textContent = '再生'; }
  function play() {
    if (timer) return stop(); if (S.t >= N) S.t = 1; $('pl').textContent = '停止'; draw();
    (function tick() {
      var s = +$('sp').value, hold = R.ev.some(function (e) { return e.t === S.t; }) ? 350 : 0;
      timer = setTimeout(function () { if (S.t >= N) return stop(); S.t++; draw(); if (S.t >= N) return stop(); tick(); }, 1000 / 60 * s + hold);
    })();
  }
  function go(t) { stop(); S.t = lim(t, 1, N); draw(); }
  // ---- 止めて比べる ----
  function qa(i) { var j = jp(Q[i].a), c = D[S.p[i].c]; return H.action(c, j ? { jump: j.j, btn: j.b, at: Q[i].v } : { id: Q[i].a }, 0); }
  function qedit(i) {
    var c = S.p[i].c, q = Q[i], j = jp(q.a), r; if (!valid(c, q.a) || /^(5|g[sca]$)/.test(q.a)) q.a = 'cC'; r = jp(q.a) && jp(q.a).b ? range(c, q) : null; if (r) q.v = q.v ? lim(q.v, r[0], r[1]) : r[2];
    var n = qa(i).f.length; q.f = lim(q.f, 1, n);
    $('q' + i).innerHTML = '<p>' + esc(D[c].name) + '</p><label>動作<select data-i="' + i + '" data-f="a">' + opts(c, q.a, true) + '</select></label>' + air(i, 0, q.a) + (r ? slider(i, 0, 'v', '攻撃を出すタイミング（ジャンプの', q.v, r[0], r[1], 'F目）') : '') + slider(i, 0, 'f', 'コマ（全' + n + 'F）', q.f, 1, n, 'F目') + slider(i, 0, 'h', '高さを足す', q.h, 0, 120, 'ドット');
  }
  function qon(e) {
    var el = e.target.closest('[data-f]'); if (!el || (el.type === 'range') !== (e.type === 'input')) return; var i = +el.dataset.i, q = Q[i], f = el.dataset.f;
    if (f === 'a') { q.a = JN[el.value] ? el.value + '_D' : el.value; q.f = 1; q.v = 0; qedit(i); } else if (f === 'b') { q.a = jp(q.a).j + (el.value ? '_' + el.value : ''); q.v = 0; qedit(i); }
    else { q[f] = +el.value; el.previousElementSibling.textContent = el.value + el.dataset.u; } qdraw();
  }
  function qdraw() {
    if (!$('still').open) return; var P = [0, 1].map(function (i) { var q = Q[i], a = qa(i).f, r = a[lim(q.f, 1, a.length) - 1], dir = i ? -1 : 1; return { p: D[S.p[i].c].poses[r[0]], x: i ? qd * 256 : 0, y: r[2] + q.h * 256, face: r[3] ? -dir : dir }; }), b = [-1e9, -1e9], i;
    for (i = 0; i < 2; i++) P[i].p.a.forEach(function (a) { P[1 - i].p.h.forEach(function (h) { b[i] = Math.max(b[i], H.gap(P[i], a, P[1 - i], h)); }); });
    var h1 = b[0] > 0, h2 = b[1] > 0, v = h1 && h2 ? ['trade', '相打ちの形です'] : h1 ? ['w1', '1Pの攻撃が2Pに重なっています'] : h2 ? ['w2', '2Pの攻撃が1Pに重なっています'] : ['none', '攻撃は重なっていません'];
    $('vd2').className = 'vd ' + v[0]; $('vt2').textContent = v[1];
    $('vs2').textContent = [0, 1].filter(function (i) { return b[i] > -1e8; }).map(function (i) { return (i + 1) + 'Pの攻撃：' + (b[i] > 0 ? b[i] + 'ドット重なる' : b[i] ? -b[i] + 'ドット離れている' : '接しているだけで当たらない'); }).join('／') || 'どちらのコマにも攻撃判定がありません。';
    $('dv2').textContent = qd + 'ドット'; $('d2').value = qd;
    stage($('cv2'), P, [0, 1].map(function (i) { return [aname(S.p[i].c, Q[i].a), Q[i].f + 'F目']; }), null);
  }
  // ---- タイミングの幅 ----
  function side() { return +$('mx').value; }
  function col(v) { return ['--non', '--h1', '--h2', '--trade', '--gst'][v]; }
  function fr(a, b, z) { return (a ? a + 'F' : '最速') + (b > a ? '〜' + b + 'F' : '') + (z && b === z ? '以上' : ''); }
  function margin() {
    var w = side(), p = S.p[w], k = p.s.length - 1, s = p.s[k], a = [steps(0), steps(1)], x, n, q = [], g = [], t, r, kd = kind(p.c, s.a), T = ['どちらの攻撃も届かない', '1Pの攻撃が当たる', '2Pの攻撃が当たる', '相打ち', '全部ガードになる'];
    $('mgh').textContent = (w + 1) + 'Pの最後の動作「' + aname(p.c, s.a) + '」を出すタイミング';
    if (kd === 'guard') { $('mgs').textContent = '最後の動作がガードなので、ずらすタイミングはありません。'; $('mgc').innerHTML = $('mgl').innerHTML = ''; return; }
    x = s.x ? canCx(p.c, p.s[k - 1], s) : null; n = x ? x[1] - x[0] : k ? 40 : 60;
    for (t = 0; t <= n; t++) { a[w][k].wait = t; r = H.run(D[S.p[0].c], a[0], D[S.p[1].c], a[1], S.d, 420); q.push(r.res ? r.res.w === 'trade' || r.res.w === 'clash' ? 3 : r.res.w || 4 : r.ev.length ? 4 : 0); }
    q.forEach(function (v, i) { var l = g[g.length - 1]; if (l && l.v === v) l.b = i; else g.push({ v: v, a: i, b: i }); });
    var c = g.filter(function (z) { return z.a <= s.w && s.w <= z.b; })[0] || g[0], early = s.w - c.a, late = c.b - s.w;
    $('mgs').textContent = g.length === 1 ? 'どのタイミングで出しても、結果は同じです。' : 'いまの結果になるのは、' + (x ? 'キャンセルを' : k ? '前の動作から' : '動き出しを') + fr(c.a, c.b, n) + (c.b ? (x || !k ? '遅らせた' : '待った') + 'とき' : 'のとき') + 'です（' + (c.b - c.a + 1) + 'F幅）。いまの位置から、' + (early ? early + 'F早く' : '早くはできず') + (early ? 'ても、' : '、') + (c.b === n ? '遅くしても' : late ? late + 'F遅くても' : '1Fでも遅いと') + (c.b === n || late ? '変わりません。' : '変わります。');
    $('mgc').innerHTML = q.map(function (v, i) { return '<i data-w="' + i + '" style="background:var(' + col(v) + ')"' + (i === s.w ? ' class="now"' : '') + '></i>'; }).join('');
    $('mgl').innerHTML = g.length > 1 ? g.map(function (z) { return '<button type="button" data-w="' + (z === c ? s.w : z.a) + '" aria-pressed="' + (z === c) + '"><i style="background:var(' + col(z.v) + ')"></i><b>' + fr(z.a, z.b, n) + '</b><span>' + T[z.v] + '（' + (z.b - z.a + 1) + 'F幅）</span></button>'; }).join('') : '';
  }
  function setW(e) { var b = e.target.closest('[data-w]'); if (!b) return; var i = side(), p = S.p[i].s; p[p.length - 1].w = +b.dataset.w; stop(); editor(i); change(true); }
  // ---- 割り込み・反撃を探す ----
  var F = null, WM = 24;
  function cands(c, free) { // [UIの動作, 種類]
    var l = []; ['5A', '5B', '5C', '5D'].forEach(function (a) { l.push([{ a: a }, 'g']); });
    D[c].acts.forEach(function (a) { if (/^(normal|special|super|throw|airsp)$/.test(a.g) && !/^[nf][ABCD]$/.test(a.id)) l.push([{ a: a.id }, a.g === 'airsp' || /_f[jhb]_/.test(a.id) ? 'j' : 'g']); });
    Object.keys(JN).forEach(function (j) { ['A', 'B', 'C', 'D', 'CD'].forEach(function (b) { var n = j + '_' + b; if (D[c].ja[n]) tiers(c, n).forEach(function (t) { l.push([{ a: n, v: t[1], tn: t[0] }, 'j']); }); }); });
    if (!free) ['rollf', 'rollb', 'bstep', 'vj', 'bj', 'bb', 'fj', 'fb'].forEach(function (a) { l.push([{ a: a }, 'm']); });
    return l;
  }
  function label(c, a) { return aname(c, a.a) + (a.tn ? '（' + a.tn + '）' : ''); }
  function seek() {
    var w = side(), me = F = { w: w, c: S.p[w].c, d: S.d, ps: JSON.parse(JSON.stringify(S.p[w].s)), out: [] }, Z = { c: [D[S.p[0].c], D[S.p[1].c]], s: [steps(0), steps(1)], d: S.d, w: w }, P = H.plan(Z), fo = S.p[1 - w].c;
    me.free = !!P.free; me.gi = H.guardAt(Z.s[w]); me.res = P.res; me.foe = function (k) { return aname(fo, S.p[1 - w].s[k].a); }; 
    me.names = P.spots.map(function (s) { return s.k >= 0 ? me.foe(s.k) : ''; });
    var L = cands(me.c, P.free), jobs = []; P.spots.slice(0, 8).forEach(function (s, n) { me.out.push({ s: s, l: [] }); if (s.gap !== 0) L.forEach(function (c) { if (c[1] !== 'm' || s.gap > 0) jobs.push([n, c]); }); });
    me.bad = P.res && P.res.w === 2 - w ? P : null; if (me.bad && me.out.length) me.bt = me.foe(Math.max(0, H.run(Z.c[0], w ? Z.s[0] : Z.s[0].slice(0, me.gi + 1), Z.c[1], w ? Z.s[1].slice(0, me.gi + 1) : Z.s[1], Z.d, 420).log[P.res.t - 1][1 - w].k));
    $('sr').innerHTML = ''; var i = 0, all = jobs.length;
    (function part() {
      if (F !== me) return; var end = performance.now() + 30;
      while (i < all && performance.now() < end) {
        var j = jobs[i++], sp = me.out[j[0]], c = j[1], q, b, v, u = c[0];
        q = H.tries(Z, sp.s, toSim(me.c, { a: u.a, v: u.v || 0, w: 0, x: 0 }, false), 0, me.free ? 40 : sp.s.gap > 0 ? Math.min(WM, sp.s.gap + 1) : WM);
        v = c[1] === 'm' ? 'n' : q.indexOf('w') >= 0 ? 'w' : 't'; b = H.best(q, v); if (b) sp.l.push({ u: u, t: c[1], v: v, a: b[0], b: b[1], z: q.length - 1, n: b[1] - b[0] + 1, nm: label(me.c, u) });
      }
      $('sg').textContent = i < all ? '探しています… ' + Math.round(i / all * 100) + '%' : sbtn(); if (i < all) return setTimeout(part, 0); found(me);
    })();
  }
  function sbtn() { var w = side(); return (w + 1) + 'P' + (H.guardAt(steps(w)) < 0 ? 'が勝てる技を探す' : 'が割り込める技・反撃できる技を探す'); }
  function item(me, n, z, k) { return '<button type="button" data-n="' + n + '" data-q="' + k + '"><span>' + esc(z.nm) + '</span><small>' + (z.b === z.a ? (z.a ? z.a + 'F' + (me.free ? '遅らせた' : '待った') + 'とき' : '最速') + 'だけ（1F幅）' : fr(z.a, z.b, z.z) + '（' + z.n + 'F幅）') + '</small></button>'; }
  function found(me) {
    var h = '';
    if (me.gi >= 0 && !me.out.length) h += '<p>' + (me.bad ? '最初の攻撃をガードできないので、割り込む場面がありません。' : 'ガードする場面がありません。距離を近づけるか、相手の動作を変えてください。') + '</p>';
    me.out.forEach(function (o, n) {
      var s = o.s, nm = me.names[n], head = me.free ? '' : s.gap < 0 ? '「' + nm + '」をガードした後の反撃' : s.g + '回目の「' + nm + '」をガードした後' + (s.gap ? '（次の攻撃まで' + s.gap + 'F動ける）' : '');
      if (head) h += '<h3>' + esc(head) + '</h3>'; if (s.gap === 0) { h += '<p>連続ガードなので、割り込めません。</p>'; return; }
      o.l.sort(function (a, b) { return (a.v === 'w' ? 0 : 1) - (b.v === 'w' ? 0 : 1) || b.n - a.n || a.a - b.a; });
      var g = [], e = [], t = [], m = []; o.l.forEach(function (z, k) { var x = item(me, n, z, k); if (z.t === 'm') m.push(x); else if (z.v === 't') t.push(x); else if (z.t === 'g' && g.length < 6) g.push(x); else e.push(x); });
      h += g.length ? '<div class="rs">' + g.join('') + '</div>' : '<p>' + (e.length ? '地上の技では勝てません。' : s.gap < 0 ? '反撃できる技は見つかりません。' : '勝てる技は見つかりません。') + '</p>';
      if (e.length) h += '<details><summary>ほかに当たる技（' + e.length + '通り、ジャンプ攻撃を含む）</summary><div class="rs">' + e.join('') + '</div></details>';
      if (t.length) h += '<details><summary>相打ちになる技（' + t.length + '通り）</summary><div class="rs">' + t.join('') + '</div></details>';
      if (m.length) h += '<details><summary>当たらずによける動作（' + m.length + '通り）</summary><div class="rs">' + m.join('') + '</div></details>';
    });
    if (me.bad) h += '<p>このガードでは、次の「' + esc(me.bt || '') + '」' + (me.bad.res.how === 'throw' ? 'に投げられます。' : 'をガードできません。') + (me.bad.res.how !== 'throw' && me.ps[me.gi].a !== 'ga' ? '「正しくガード」に変えると、続きも調べられます。</p><button type="button" data-ga="1">「正しくガード」に変えて探す</button>' : '</p>');
    if (me.out.length) h += '<p class="sm">F数は、' + (me.free ? '動き出し（2つ目以降の動作なら前の動作の終わり）' : 'ガード硬直が解けたところ') + 'から待つ長さです。幅が広いほど、タイミングがずれても当たります。押すと、上の画面で動きを見られます。</p>';
    $('sr').innerHTML = h;
  }
  function choose(e) {
    var b = e.target.closest('button'), me = F, o, z, p, s; if (!b || !me) return;
    if (b.dataset.ga) { S.p[me.w].s[me.gi].a = 'ga'; fix(S.p[me.w]); editor(me.w); change(true); $('sg').click(); return; }
    o = me.out[+b.dataset.n]; z = o.l[+b.dataset.q]; p = S.p[me.w]; s = { a: z.u.a, v: z.u.v || 0, w: z.a, x: 0 };
    p.s = JSON.parse(JSON.stringify(me.free ? me.ps.slice(0, -1) : me.ps.slice(0, me.gi + 1))); if (!me.free) p.s[me.gi].v = o.s.g; p.s.push(s);
    S.o[me.w] = -1; fix(p); me.hold = true; editor(me.w); change(true); me.hold = false;
    [].forEach.call($('sr').querySelectorAll('.rs button'), function (x) { x.setAttribute('aria-pressed', x === b); }); S.t = 1; play();
  }
  // ---- 早見図 ----
  var MX = { d0: 34, dn: 34, ds: 6, yn: 41 };
  function mapkey() { return enc().split(';').slice(1).join(';') + $('mx').value; }
  function mkmap() {
    if (!$('mapsec').open) return; var w = +$('mx').value, a = [steps(0), steps(1)], s = a[w][a[w].length - 1], key = mapkey(), i = 0, m = []; s.cx = 0;
    (function part() {
      if (key !== mapkey()) return; var end = performance.now() + 30;
      while (i < MX.yn && performance.now() < end) { var row = [], x; s.wait = i; for (x = 0; x < MX.dn; x++) { var r = H.run(D[S.p[0].c], a[0], D[S.p[1].c], a[1], MX.d0 + x * MX.ds, 260).res; row.push(r ? r.w : 0); } m.push(row); i++; }
      if (i < MX.yn) return setTimeout(part, 0); map = m; map.key = key; drawmap();
    })();
  }
  function geo() { var W = $('mp').clientWidth, l = 42, cw = (W - l - 4) / MX.dn, c = Math.max(6, Math.min(10, cw * .8)); return { W: W, l: l, cw: cw, ch: c, t: 8, H: 8 + c * MX.yn + 30 }; }
  function drawmap() {
    var q = geo(), g, w = +$('mx').value, p = S.p[w].s, s = p[p.length - 1]; if (!q.W) return; g = size($('mp'), q.W, q.H);
    g.fillStyle = css('--non'); g.fillRect(q.l, q.t, q.cw * MX.dn, q.ch * MX.yn);
    if (map && map.key === mapkey()) map.forEach(function (r, y) { r.forEach(function (v, x) { if (!v) return; g.fillStyle = css(v === 1 ? '--h1' : v === 2 ? '--h2' : '--trade'); g.fillRect(q.l + x * q.cw, q.t + y * q.ch, q.cw - .6, q.ch - .6); }); });
    g.fillStyle = css('--txt'); g.font = '11px system-ui,sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; for (var y = 0; y < MX.yn; y += 10) g.fillText(y + 'F', q.l - 4, q.t + (y + .5) * q.ch);
    g.textAlign = 'center'; for (var x = 1; x < MX.dn; x += 5) g.fillText(MX.d0 + x * MX.ds, q.l + (x + .5) * q.cw, q.t + q.ch * MX.yn + 10); g.fillText('距離（ドット）', q.l + q.cw * MX.dn / 2, q.t + q.ch * MX.yn + 23);
    var cx = (S.d - MX.d0) / MX.ds; if (!s.x && cx >= -.5 && cx < MX.dn && s.w < MX.yn) { g.strokeStyle = css('--txt'); g.lineWidth = 2; g.strokeRect(q.l + cx * q.cw - 2, q.t + s.w * q.ch - 2, q.cw + 3, q.ch + 3); }
  }
  // ---- リンク ----
  function enc() { return [S.d].concat(S.p.map(function (p) { return p.c + ';' + p.s.map(function (s) { var r = range(p.c, s), a = [s.a].concat(r ? [s.v] : []), t = s.x ? [s.w, 1] : s.w ? [s.w] : []; return a.concat(t).join('.'); }).join('~'); })).join(';'); }
  function dec(h) {
    var a = h.split(';'), ps; if (a.length !== 5) return false;
    ps = [[a[1], a[2]], [a[3], a[4]]].map(function (x) {
      if (!D[x[0]]) return null; var p = { c: x[0], s: [] };
      x[1].split('~').slice(0, 6).forEach(function (q) { var v = q.split('.'), s = { a: v.shift(), v: 0, w: 0, x: 0 }; if (!valid(p.c, s.a)) return; if (range(p.c, s)) s.v = +v.shift() || 0; s.w = lim(v[0], 0, 60); s.x = +v[1] ? 1 : 0; p.s.push(s); });
      fix(p); return p.s.length ? p : null;
    });
    if (!ps[0] || !ps[1]) return false; S.d = lim(a[0], 30, 300); S.p = ps; return true;
  }
  function presets() { // 距離のボタン
    var l = [['密着', 32], ['開幕', 160]], i, m;
    for (i = 0; i < 2; i++) if ((m = jp(S.p[i].s[0].a)) && m.j[0] === 'f') [['fh', '小'], ['fm', '中'], ['fj', '通常'], ['fb', '大']].forEach(function (j) { var f = D[S.p[i].c].jumps[j[0]].f; l.push([(i + 1) + 'Pの' + j[1] + 'ジャンプで密着', Math.min(300, Math.floor(f[f.length - 1][1] / 256) + 32)]); });
    $('dp').innerHTML = l.map(function (x) { return '<button type="button" data-d="' + x[1] + '" aria-pressed="' + (x[1] === S.d) + '">' + x[0] + '<small>' + x[1] + '</small></button>'; }).join('');
  }
  function change(keep) {
    calc(); S.t = R.res || !R.ev.length ? N : R.ev[R.ev.length - 1].t; if (!R.res && !R.ev.length) S.t = 1;
    $('d').value = S.d; $('dv').textContent = S.d + 'ドット' + (S.d === 160 ? '（開幕の距離）' : ''); story(); draw(); history.replaceState(null, '', '#' + enc());
    if (!(F && F.hold)) { F = null; $('sr').innerHTML = ''; } $('sg').textContent = sbtn(); margin(); presets();
    clearTimeout(change.q); change.q = setTimeout(mkmap, 250); drawmap(); if (!keep) { qedit(0); qedit(1); } qdraw();
  }
  function load(h) { if (!dec(h)) return false; var l = S.p[1].s; $('mx').value = /^g/.test(l[l.length - 1].a) ? '0' : '1'; S.o = [-1, -1]; editor(0); editor(1); change(); return true; }
  function bind() {
    EX.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.onclick = function () { load(x[1]); S.t = 1; play(); $('vd').scrollIntoView({ block: 'nearest' }); }; $('ex').appendChild(b); });
    [0, 1].forEach(function (i) { ['input', 'change', 'click'].forEach(function (t) { $('e' + i).addEventListener(t, onEdit); if (t !== 'click') $('q' + i).addEventListener(t, qon); }); });
    $('d').oninput = function () { S.d = +this.value; change(true); }; $('d2').oninput = function () { qd = +this.value; qdraw(); };
    $('pl').onclick = play; $('nx').onclick = function () { go(S.t + 1); }; $('pv').onclick = function () { go(S.t - 1); }; $('pb').onchange = function () { draw(); qdraw(); };
    $('mt').onclick = function (e) { go(Math.floor((e.clientX - this.getBoundingClientRect().left - 34) / this.cw) + 1); };
    $('story').onclick = function (e) { var b = e.target.closest('button'); if (b) go(+b.dataset.t); };
    $('sw').onclick = function () { S.p.reverse(); Q.reverse(); editor(0); editor(1); change(); };
    $('ln').onclick = function () {
      var b = this, u = location.href, ok = function () { b.textContent = 'コピーしました'; setTimeout(function () { b.textContent = 'この組み合わせのリンクをコピー'; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function () { window.prompt('リンク', u); }); else window.prompt('リンク', u);
    };
    $('mx').onchange = function () { F = null; $('sr').innerHTML = ''; $('sg').textContent = sbtn(); margin(); mkmap(); drawmap(); };
    $('mgc').onclick = $('mgl').onclick = setW; $('sg').onclick = seek; $('sr').onclick = choose; $('dp').onclick = function (e) { var b = e.target.closest('button'); if (b) { S.d = +b.dataset.d; change(true); } }; $('mapsec').ontoggle = function () { mkmap(); drawmap(); }; $('still').ontoggle = qdraw;
    $('mp').onclick = function (e) {
      var q = geo(), b = this.getBoundingClientRect(), x = Math.floor((e.clientX - b.left - q.l) / q.cw), y = Math.floor((e.clientY - b.top - q.t) / q.ch), w = +$('mx').value, p = S.p[w].s, s = p[p.length - 1];
      if (x < 0 || y < 0 || x >= MX.dn || y >= MX.yn) return; S.d = MX.d0 + x * MX.ds; s.w = y; s.x = 0; editor(w); change(true); $('cv').scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('resize', function () { draw(); drawmap(); qdraw(); });
    window.addEventListener('hashchange', function () { load(decodeURIComponent(location.hash.slice(1))); });
  }
  Promise.all(CH.map(function (c) { return fetch('/research/kof98/hitbox-checker/' + c[0] + '.json' + V).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { D[c[0]] = j; }); })).then(function () {
    bind(); $('ld').hidden = true; $('tool').hidden = false; if (!load(decodeURIComponent(location.hash.slice(1)))) load(EX[0][1]);
  }).catch(function (e) { $('ld').textContent = '読み込めませんでした。時間をおいて開き直してください。'; if (window.console) console.log(e); });
})();
