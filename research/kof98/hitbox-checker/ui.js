(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, H = window.Hantei, D = {}, CH = [['kim', 'キム'], ['goro', '大門五郎']];
  var JN = { vj: '垂直ジャンプ', vh: '垂直小ジャンプ', fj: '前ジャンプ', fb: '前大ジャンプ', fh: '前小ジャンプ', fm: '前中ジャンプ', bj: '後ろジャンプ', bb: '後ろ大ジャンプ', bh: '後ろ小ジャンプ', bm: '後ろ中ジャンプ' };
  var GR = [['stance', '立ち・しゃがみ'], ['move', '移動'], ['normal', '通常技・特殊技'], ['throw', '投げ'], ['special', '必殺技'], ['airsp', '空中の必殺技'], ['super', '超必殺技（通常版）']];
  var S = { m: 0, t: 1, d: 142, p: [{ c: 'kim', a: 'cC', at: 20, w: 24, s: 0, f: 1, h: 0 }, { c: 'goro', a: 'fj_D', at: 20, w: 0, s: 0, f: 1, h: 0 }] };
  var R = null, timer = null, map = null;
  function sel(p) {
    var j = p.a.split('_'), o = { delay: p.w, pre: p.s ? 'crouch' : 'stand' };
    if (JN[j[0]]) { o.jump = j[0]; if (j[1]) { o.btn = j[1]; o.at = p.at; } } else o.id = p.a;
    return o;
  }
  function ch(i) { return D[S.p[i].c]; }
  function isJA(p) { return /^(v|f|b)[jhbm]_/.test(p.a); }
  function name(i) { var e = $('a' + i); return e.options[e.selectedIndex] ? e.options[e.selectedIndex].text : ''; }
  function fillActs(i) {
    var c = ch(i), h = '', e = $('a' + i);
    GR.forEach(function (g) {
      var l = c.acts.filter(function (a) { return a.g === g[0]; }); if (!l.length) return;
      h += '<optgroup label="' + g[1] + '">' + l.map(function (a) { return '<option value="' + a.id + '">' + a.n + '</option>'; }).join('') + '</optgroup>';
    });
    Object.keys(JN).forEach(function (k) {
      h += '<optgroup label="' + JN[k] + '"><option value="' + k + '">' + JN[k] + '（攻撃なし）</option>' + ['A', 'B', 'C', 'D', 'CD'].map(function (b) { return '<option value="' + k + '_' + b + '">' + JN[k] + b + '</option>'; }).join('') + '</optgroup>';
    });
    e.innerHTML = h; e.value = S.p[i].a; if (e.selectedIndex < 0) { S.p[i].a = 'stand'; e.value = 'stand'; }
  }
  function syncUI() {
    S.p.forEach(function (p, i) {
      $('c' + i).value = p.c; $('a' + i).value = p.a; $('w' + i).value = p.w; $('wv' + i).textContent = p.w + 'F'; $('s' + i).value = p.s;
      var ja = isJA(p); $('atr' + i).hidden = !ja;
      if (ja) {
        var l = ch(i).ja[p.a], lo = l[0][0], hi = l[l.length - 1][0]; $('at' + i).min = lo; $('at' + i).max = hi;
        p.at = Math.max(lo, Math.min(hi, p.at)); $('at' + i).value = p.at; $('atv' + i).textContent = p.at + 'F目';
      }
      var n = '', m = /^([nf])([ABCD])$/.exec(p.a), q = ch(i).near;
      if (m) n = '相手との距離がおよそ' + q[m[2]] + 'ドット以内なら近距離版、それより遠いと遠距離版が出ます。';
      var ac = ch(i).acts.filter(function (a) { return a.id === p.a; })[0];
      if (ac && ac.th) n = '投げ判定が出るのは1F目だけです。届かなければ、その先は立ちとして扱います。';
      $('n' + i).textContent = n; $('n' + i).hidden = !n;
      $('sf' + i).hidden = S.m !== 1; $('mv' + i).hidden = S.m === 1;
      var len = H.action(ch(i), sel(p)).f.length; $('f' + i).max = len; p.f = Math.min(p.f, len); $('f' + i).value = p.f; $('fv' + i).textContent = p.f + 'F目／' + len + 'F';
      $('h' + i).value = p.h; $('hv' + i).textContent = p.h ? '+' + p.h : '0';
    });
    $('d').value = S.d; $('dv').textContent = S.d + 'ドット' + (S.d === 160 ? '（開幕の距離）' : '');
    $('m0').setAttribute('aria-pressed', S.m === 0); $('m1').setAttribute('aria-pressed', S.m === 1);
    $('play').hidden = S.m === 1; $('mapsec').hidden = S.m === 1;
  }
  function calc() {
    stop();
    R = H.run(ch(0), sel(S.p[0]), ch(1), sel(S.p[1]), S.d, 180);
    $('t').max = R.log.length; if (S.t > R.log.length) S.t = R.log.length;
  }
  function still(i) { // 止めて比べる：選んだコマをその場に置く
    var p = S.p[i], a = H.action(ch(i), sel(p)).f[p.f - 1], dir = i ? -1 : 1;
    return { pi: a[0], p: ch(i).poses[a[0]], x: i ? S.d * 256 : 0, y: a[2] + p.h * 256, face: a[3] ? -dir : dir, n: p.f };
  }
  function at(t) {
    if (S.m === 1) return [still(0), still(1)];
    var l = R.log[Math.max(0, t - 1)];
    return ['a', 'b'].map(function (k, i) { var v = l[k]; return { pi: v[0], p: ch(i).poses[v[0]], x: v[1], y: v[2], face: v[3], n: t ? v[4] : 0 }; });
  }
  function css(n) { return getComputedStyle($('tool')).getPropertyValue(n).trim(); }
  function draw() {
    var cv = $('cv'), W = cv.clientWidth, K = window.devicePixelRatio || 1, P = at(S.t), x1 = P[0].x / 256, x2 = P[1].x / 256;
    var span = Math.max(300, Math.abs(x1 - x2) + 150), z = W / span, top = Math.max(150, P[0].y / 256 + 140, P[1].y / 256 + 140);
    var hh = Math.round(W * 0.56); if (top * z > hh - 26) z = (hh - 26) / top;
    cv.width = W * K; cv.height = hh * K; cv.style.height = hh + 'px';
    var g = cv.getContext('2d'); g.scale(K, K); g.fillStyle = css('--stage'); g.fillRect(0, 0, W, hh);
    var mid = (x1 + x2) / 2, fx = function (x) { return W / 2 + (x - mid) * z; }, fy = function (y) { return hh - 22 + y * z; };
    g.strokeStyle = css('--grid'); g.lineWidth = 1; g.beginPath();
    for (var gx = Math.ceil((mid - W / 2 / z) / 32) * 32; fx(gx) < W; gx += 32) { g.moveTo(Math.round(fx(gx)) + .5, 0); g.lineTo(Math.round(fx(gx)) + .5, fy(0)); }
    for (var gy = 0; fy(gy) > 0; gy -= 32) { g.moveTo(0, Math.round(fy(gy)) + .5); g.lineTo(W, Math.round(fy(gy)) + .5); }
    g.stroke(); g.strokeStyle = css('--floor'); g.lineWidth = 2; g.beginPath(); g.moveTo(0, fy(0)); g.lineTo(W, fy(0)); g.stroke();
    function box(o, b, col, a, dash) {
      var cx = Math.floor(o.x / 256) + (o.face > 0 ? -b[0] : b[0]), cy = -Math.floor(o.y / 256) + b[1];
      var X = fx(cx - b[2]), Y = fy(cy - b[3]), w = 2 * b[2] * z, h = 2 * b[3] * z;
      g.setLineDash(dash || []); if (a) { g.globalAlpha = a; g.fillStyle = col; g.fillRect(X, Y, w, h); g.globalAlpha = 1; }
      g.strokeStyle = col; g.lineWidth = dash ? 1 : 2; g.strokeRect(X, Y, w, h); g.setLineDash([]);
    }
    P.forEach(function (o) { if ($('pb').checked && o.p.p) box(o, o.p.p, css('--push'), 0, [4, 3]); });
    P.forEach(function (o, i) { o.p.h.forEach(function (b) { box(o, b, css(i ? '--h2' : '--h1'), .3); }); });
    P.forEach(function (o) {
      (o.p.g || []).forEach(function (b) { box(o, b, css('--parry'), .35); });
      o.p.a.forEach(function (b) { box(o, b, css('--atk'), .45); });
      if (o.p.t) { box(o, o.p.t, css('--thr'), .4); }
    });
    P.forEach(function (o, i) {
      if (P[1 - i].p.t && !(o.p.s & 1) && o.p.i !== 1) box(o, o.p.v, css('--thr'), 0, [5, 3]);
      var X = fx(o.x / 256), Y = fy(-o.y / 256); g.fillStyle = css(i ? '--h2' : '--h1'); g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fill();
      g.font = '700 13px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText((i ? '2P' : '1P') + (o.face > 0 ? '→' : '←'), X, hh - 5);
    });
    status(P);
  }
  function desc(o) {
    var p = o.p, a = [];
    if (p.a.length) a.push('攻撃判定あり'); if (p.q) a.push('地震の判定あり'); if (p.g) a.push('当て身の判定あり'); if (p.t) a.push('投げ判定あり');
    if (!p.h.length) a.push('食らい判定なし（打撃は当たらない）'); if (p.i === 1 || p.i === 3) a.push('投げられない'); if (p.i === 2) a.push('通常投げで投げられない');
    return a.join('・') || '食らい判定だけ';
  }
  var HOW = { hit: 'の攻撃が当たります', quake: 'の地震が当たります', throw: 'が相手をつかみます', parry: 'が相手の打撃を取ります' };
  function verdict(r) {
    if (!r) return ['none', '当たりません'];
    if (r.w === 'trade') return ['trade', '相打ちです'];
    if (r.w === 'clash') return ['trade', '投げが同時に成立します'];
    return ['w' + r.w, r.w + 'P' + HOW[r.how]];
  }
  function status(P) {
    var v, sub;
    if (S.m === 1) {
      var best = [-1e9, -1e9], i;
      for (i = 0; i < 2; i++) P[i].p.a.forEach(function (a) { P[1 - i].p.h.forEach(function (h) { best[i] = Math.max(best[i], H.gap(P[i], a, P[1 - i], h)); }); });
      var h1 = best[0] > 0, h2 = best[1] > 0;
      v = h1 && h2 ? ['trade', '相打ちの形です'] : h1 ? ['w1', '1Pの攻撃が2Pに重なっています'] : h2 ? ['w2', '2Pの攻撃が1Pに重なっています'] : ['none', '攻撃は重なっていません'];
      sub = [0, 1].filter(function (i) { return best[i] > -1e8; }).map(function (i) { return (i + 1) + 'Pの攻撃：' + (best[i] > 0 ? best[i] + 'ドット重なる' : (-best[i]) + 'ドット' + (best[i] ? '離れている' : '（接しているだけで当たらない）')); }).join('／') || 'どちらのコマにも攻撃判定がありません。';
    } else {
      v = verdict(R.res);
      sub = R.res ? '動き始めてから' + R.res.t + 'F目（1Pの行動' + (R.res.na > 0 ? R.res.na + 'F目' : '前') + '、2Pの行動' + (R.res.nb > 0 ? R.res.nb + 'F目' : '前') + '）' : R.log.length + 'F目まで見て、どちらの攻撃も触れません。';
      $('t').value = S.t; $('tv').textContent = S.t + 'F／' + R.log.length + 'F';
    }
    $('vd').className = 'vd ' + v[0]; $('vt').textContent = v[1]; $('vs').textContent = sub;
    P.forEach(function (o, i) { $('st' + i).textContent = (i + 1) + 'P：' + (S.m === 0 && o.n < 1 ? '動き出す前' : S.m === 0 && o.n > H.action(ch(i), sel(S.p[i])).f.length ? '動作が終わったあと' : o.n + 'F目') + '／' + desc(o); });
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } $('pl').textContent = '再生'; }
  function play() {
    if (timer) return stop();
    if (S.t >= R.log.length) S.t = 1;
    $('pl').textContent = '停止';
    timer = setInterval(function () { if (S.t >= R.log.length) return stop(); S.t++; draw(); }, 1000 / 60 * (+$('sp').value));
  }
  // 遅らせ×距離の早見図
  var MX = { d0: 34, dn: 34, ds: 6, y0: -30, yn: 61 };
  function mkmap() {
    var s1 = sel(S.p[0]), s2 = sel(S.p[1]), i = 0; map = []; var key = mapkey();
    $('mapst').textContent = '計算中…';
    (function part() {
      if (key !== mapkey()) return;
      var end = performance.now() + 30;
      while (i < MX.yn && performance.now() < end) {
        var w = MX.y0 + i, row = [], x;
        s1.delay = w < 0 ? -w : 0; s2.delay = w > 0 ? w : 0;
        for (x = 0; x < MX.dn; x++) { var r = H.run(ch(0), s1, ch(1), s2, MX.d0 + x * MX.ds, 130).res; row.push(r ? r.w : 0); }
        map.push(row); i++;
      }
      if (i < MX.yn) return setTimeout(part, 0);
      map.key = key; $('mapst').textContent = '1P：' + name(0) + '　2P：' + name(1); drawmap();
    })();
  }
  function mapkey() { return S.p.map(function (p) { return [p.c, p.a, isJA(p) ? p.at : '', p.s].join(); }).join('|'); }
  function geo() { var W = $('mp').clientWidth, l = 42, cw = (W - l - 4) / MX.dn, chh = Math.max(5, Math.min(8, cw * .7)); return { W: W, l: l, cw: cw, ch: chh, t: 6, H: 6 + chh * MX.yn + 30 }; }
  function drawmap() {
    var c = $('mp'), q = geo(), K = window.devicePixelRatio || 1, g; if (!q.W) return;
    c.width = q.W * K; c.height = q.H * K; c.style.height = q.H + 'px'; g = c.getContext('2d'); g.scale(K, K);
    g.fillStyle = css('--stage'); g.fillRect(q.l, q.t, q.cw * MX.dn, q.ch * MX.yn);
    var ok = map && map.key === mapkey();
    if (ok) map.forEach(function (r, y) { r.forEach(function (v, x) { if (!v) return; g.fillStyle = css(v === 1 ? '--h1' : v === 2 ? '--h2' : '--trade'); g.fillRect(q.l + x * q.cw, q.t + y * q.ch, q.cw - .6, q.ch - .6); }); });
    g.fillStyle = css('--txt'); g.font = '11px system-ui,sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (var y = 0; y < MX.yn; y += 10) { var w = MX.y0 + y; g.fillText(w < 0 ? '1P ' + -w : w > 0 ? '2P ' + w : '同時', q.l - 4, q.t + (y + .5) * q.ch); }
    g.textAlign = 'center'; for (var x = 1; x < MX.dn; x += 5) g.fillText(MX.d0 + x * MX.ds, q.l + (x + .5) * q.cw, q.t + q.ch * MX.yn + 10);
    g.fillText('距離（ドット）', q.l + q.cw * MX.dn / 2, q.t + q.ch * MX.yn + 23);
    var dl = S.p[1].w - S.p[0].w, cx = (S.d - MX.d0) / MX.ds, cy = dl - MX.y0;
    if (cx >= -.5 && cx < MX.dn && cy >= 0 && cy < MX.yn) { g.strokeStyle = css('--txt'); g.lineWidth = 2; g.strokeRect(q.l + cx * q.cw - 2, q.t + cy * q.ch - 2, q.cw + 3, q.ch + 3); }
  }
  function save() {
    var h = [S.m, S.d].concat(S.p.map(function (p) { return [p.c, p.a, p.at, p.w, p.s, p.f, p.h].join(','); })).join(';');
    history.replaceState(null, '', '#' + h);
  }
  function restore() {
    var a = decodeURIComponent(location.hash.slice(1)).split(';'); if (a.length !== 4) return;
    var ps = a.slice(2).map(function (s) { var v = s.split(','); return { c: v[0], a: v[1], at: +v[2] || 20, w: lim(v[3], 0, 60), s: +v[4] ? 1 : 0, f: Math.max(1, +v[5] || 1), h: lim(v[6], 0, 120) }; });
    if (ps.some(function (p) { return !D[p.c]; })) return;
    S.m = +a[0] ? 1 : 0; S.d = lim(a[1], 30, 300); S.p = ps;
  }
  function lim(v, a, b) { v = Math.round(+v) || 0; return Math.max(a, Math.min(b, v)); }
  function change(end) { syncUI(); calc(); if (end !== false) S.t = R.res ? R.res.t : 1; draw(); save(); if (!map || map.key !== mapkey()) { if (S.m === 0) { clearTimeout(change.q); change.q = setTimeout(mkmap, 250); } } drawmap(); }
  function bind() {
    [0, 1].forEach(function (i) {
      $('c' + i).innerHTML = CH.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('');
      $('c' + i).onchange = function () { S.p[i].c = this.value; fillActs(i); change(); };
      $('a' + i).onchange = function () { S.p[i].a = this.value; S.p[i].f = 1; change(); };
      $('s' + i).onchange = function () { S.p[i].s = +this.value; change(); };
      [['w', 'w'], ['at', 'at'], ['f', 'f'], ['h', 'h']].forEach(function (k) { $(k[0] + i).oninput = function () { S.p[i][k[1]] = +this.value; change(); }; });
    });
    $('d').oninput = function () { S.d = +this.value; change(); };
    $('t').oninput = function () { stop(); S.t = +this.value; draw(); };
    $('pl').onclick = play;
    $('nx').onclick = function () { stop(); S.t = Math.min(R.log.length, S.t + 1); draw(); };
    $('pv').onclick = function () { stop(); S.t = Math.max(1, S.t - 1); draw(); };
    $('rs').onclick = function () { stop(); S.t = 1; draw(); };
    $('sp').onchange = function () { if (timer) { stop(); play(); } };
    $('pb').onchange = draw;
    $('m0').onclick = function () { S.m = 0; change(); }; $('m1').onclick = function () { S.m = 1; change(); };
    $('sw').onclick = function () { S.p.reverse(); fillActs(0); fillActs(1); change(); };
    $('ln').onclick = function () {
      var b = this, u = location.href, ok = function () { b.textContent = 'コピーしました'; setTimeout(function () { b.textContent = 'この組み合わせのリンクをコピー'; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function () { window.prompt('リンク', u); }); else window.prompt('リンク', u);
    };
    $('mp').onclick = function (e) {
      var q = geo(), b = this.getBoundingClientRect(), x = Math.floor((e.clientX - b.left - q.l) / q.cw), y = Math.floor((e.clientY - b.top - q.t) / q.ch);
      if (x < 0 || y < 0 || x >= MX.dn || y >= MX.yn) return;
      var w = MX.y0 + y; S.d = MX.d0 + x * MX.ds; S.p[0].w = w < 0 ? -w : 0; S.p[1].w = w > 0 ? w : 0; change(); $('cv').scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('resize', function () { draw(); drawmap(); });
  }
  Promise.all(CH.map(function (c) { return fetch('/research/kof98/hitbox-checker/' + c[0] + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { D[c[0]] = j; }); })).then(function () {
    restore(); bind(); fillActs(0); fillActs(1); $('ld').hidden = true; $('tool').hidden = false; change();
  }).catch(function (e) { $('ld').textContent = '読み込めませんでした。時間をおいて開き直してください。'; if (window.console) console.log(e); });
})();
