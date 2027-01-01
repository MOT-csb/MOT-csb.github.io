/* 2人の動作の並びを1Fずつ進めて、判定の重なりを調べる部分。座標は1/256ドット、向きは 1＝右向き。 */
(function (root) {
  'use strict';
  function find(ch, id) { for (var k = 0; k < ch.acts.length; k++) if (ch.acts[k].id === id) return ch.acts[k]; return null; }
  function flo(v) { return Math.floor(v / 256); }
  // 動作を { f: [[ポーズ, x, y, 逆向き], ...], ... } にする
  function action(ch, sel, far) {
    if (sel.jump) {
      var J = ch.jumps[sel.jump], f = [], i, small = /h$|m$/.test(sel.jump);
      if (!sel.btn) return { f: J.f, jump: 1, dur: J.f.length - 3 };
      var list = ch.ja[sel.jump + '_' + sel.btn], e = list[0];
      for (i = 0; i < list.length; i++) if (list[i][0] <= sel.at) e = list[i];
      var tr = ch.tr[e[2]], sq = ch.sq[e[1]], g = 0;
      for (i = 0; i < tr.length; i++) {
        var p = i < e[0] - 1 ? J.f[i][0] : i < e[3] ? sq[i - e[0] + 1] : J.f[J.f.length - tr.length + i][0];
        f.push([p, tr[i][0], tr[i][1]]); if (!g && i > 5 && !tr[i][1]) g = i + 1;
      }
      return { f: f, jump: 1, at: e[0], dur: g || tr.length, lv: sel.btn === 'CD' ? 'M' : 'O', cl: sel.btn === 'CD' ? 'c' : small || sel.btn < 'C' ? 'w' : 's' };
    }
    var m = /^5([ABCD])$/.exec(sel.id);
    return find(ch, m ? (far > ch.near[m[1]] ? 'f' : 'n') + m[1] : sel.id) || ch.acts[0];
  }
  // 箱 [x, y, 横幅の半分, 縦幅の半分] どうしの重なりの深さ（負なら離れている）
  function gap(A, a, B, b) {
    var ax = flo(A.x) + (A.face > 0 ? -a[0] : a[0]), bx = flo(B.x) + (B.face > 0 ? -b[0] : b[0]);
    var ay = -flo(A.y) + a[1], by = -flo(B.y) + b[1];
    return Math.min(a[2] + b[2] - Math.abs(ax - bx), a[3] + b[3] - Math.abs(ay - by));
  }
  // 前の動作 a をキャンセルして次の動作を出せるとき、受付 [最初, 最後] を返す
  function cancel(a, next) {
    if (!a || !next || next.jump || next.guard) return null;
    if (a.rp && a.rp[2].indexOf(next.id) >= 0) return a.rp;
    if (a.cx && (next.g === 'special' || next.g === 'super' || next.g === 'throw' && !/^nage/.test(next.id) || a.cx[2] && /^(6A|6B|3C)$/.test(next.id))) return a.cx;
    return null;
  }
  function Player(ch, steps, x, face) {
    this.ch = ch; this.steps = steps; this.x = x; this.y = 0; this.face = this.dir = face;
    this.k = -1; this.n = 0; this.wait = (steps[0] && steps[0].wait || 0) + 1; this.fz = 0; this.stun = 0; this.slide = []; this.got = 0; this.low = false; this.used = 0;
    this.stand = find(ch, 'stand'); this.crouch = find(ch, 'crouch'); this.seg = []; this.rest();
  }
  Player.prototype.set = function (p, y) { this.pi = p; this.p = this.ch.poses[p]; this.y = y; };
  Player.prototype.rest = function () {
    if (this.gd) this.set(this.ch.gp[this.gd - 1], 0); else this.set(this.low ? this.crouch.f[this.crouch.f.length - 1][0] : this.stand.f[0][0], 0);
  };
  Player.prototype.turn = function (foe) {
    var d = flo(foe.x) - flo(this.x); if (d) this.face = this.dir = d > 0 ? 1 : -1;
  };
  Player.prototype.begin = function (foe) {
    var s = this.steps[++this.k], pv = this.a; this.n = 1; this.used = this.nu = 0; this.off = 0; this.br = false; this.gd = 0;
    this.dist = Math.abs(flo(this.x) - flo(foe.x));
    if (s.guard) { this.a = { guard: 1, f: [] }; this.ag = s.guard === 3; this.gd = this.ag ? this.look(foe) : s.guard; this.need = s.times || 1; this.got = 0; this.low = s.guard === 2; }
    else {
      if (pv && pv.id === 'run' && /^f[jh]$/.test(s.jump)) s = { jump: s.jump === 'fj' ? 'fb' : 'fm', btn: s.btn, at: s.at }; // 走りからのジャンプ
      this.a = action(this.ch, s, this.dist); this.low = !!this.a.c || s.id === 'crouch'; }
    if (!this.a.th) this.turn(foe);
    this.x0 = this.x; this.px = 0; this.base = 0; this.seq = this.a.f;
    // 歩きから直接つなぐと、最初の1Fだけ歩きの速さが残る
    if (pv && !this.waited && /^(fwd|back)$/.test(pv.id) && !/^(fwd|back|run)$/.test(this.a.id)) this.x0 += this.dir * pv.f[0][1];
    this.seg.push({ k: this.k, t: this.t, a: this.a });
  };
  Player.prototype.look = function (foe) { // 上下とも正しくガードするとき、いまの構え
    var a = foe.a, lv = a && foe.st === 'act' && a.lv; if (lv && typeof lv !== 'string') lv = lv[foe.part()];
    return foe.y > 0 || lv === 'O' ? 1 : 2;
  };
  Player.prototype.dur = function () { // この動作を何Fで終えるか
    var s = this.steps[this.k], a = this.a, more = this.k < this.steps.length - 1;
    if (a.guard) return Infinity;
    if (a.loop || a.hold) return more ? s.len || 10 : Infinity;
    if (this.br) return this.off + this.seq.length;
    return a.dur && (more || this.auto) ? a.dur : a.f.length;
  };
  Player.prototype.nextWait = function () { var s = this.steps[this.k + 1]; return s ? s.wait || 0 : 0; };
  Player.prototype.step = function (t, foe) {
    this.t = t; this.ev = ''; this.fresh = false;
    if (this.fz > 0) { this.fz--; this.st = 'stop'; return; }
    if (this.stun > 0) {
      if (this.slide.length) this.x += this.sd * this.slide.shift();
      this.st = 'stun'; if (--this.stun > 0) return;
      this.st = 'free'; this.ti = t + 11; // ガード硬直が解けてから11Fは投げられない
      if (this.a && this.a.guard && this.k >= 0 && this.got >= this.need && this.k < this.steps.length - 1) this.wait = this.nextWait() + 1;
    }
    var s = this.steps[this.k], c;
    if (this.k >= 0 && !this.wait && this.a && !this.a.guard) {
      this.n++;
      var nx = this.steps[this.k + 1];
      if (nx && nx.cx && (c = cancel(this.a, this.meta(nx))) && this.n >= Math.min(c[1], c[0] + (nx.wait || 0))) { this.begin(foe); this.fresh = true; }
      else if (this.n > this.dur()) { if (nx) this.wait = this.nextWait() + 1; else { this.done = true; this.a = null; this.auto = 3; } }
    }
    this.waited = this.wait > 1 || this.waited && this.wait > 0;
    if (this.wait > 0 && !--this.wait) { this.begin(foe); this.fresh = true; }
    if (this.wait > 0 || this.done || this.a && this.a.guard || this.k < 0) {
      if (this.done && !this.gd) this.gd = 2;
      if (this.ag && this.a && this.a.guard && !this.fresh) this.gd = this.look(foe);
      if (!(this.a && this.a.guard) || !this.fresh) this.turn(foe);
      this.st = this.a && this.a.guard && !this.wait ? 'guard' : 'idle'; if (this.wait > 0) this.gd = 0; this.rest(); return;
    }
    this.pose(foe);
  };
  Player.prototype.meta = function (s) { return s.jump || s.guard ? s : /^5/.test(s.id) ? { id: s.id, g: 'normal' } : find(this.ch, s.id); };
  Player.prototype.pose = function (foe) {
    var a = this.a, s = this.seq, i;
    if (a.br && !this.br && this.n - 1 >= a.br.a && this.n - 1 <= a.br.b && Math.abs(flo(this.x) - flo(foe.x)) < a.br.d) {
      this.br = true; this.off = this.n - 1; this.base = (this.x - this.x0 - this.px) * this.dir; this.seq = s = a.br.f;
    }
    i = this.n - 1 - this.off; this.st = 'act';
    if (i < s.length) { this.put(s[i]); if (a.hold) this.turn(foe); return; }
    var L = s.length - 1;
    if (a.hold) { this.turn(foe); this.set(s[L][0], 0); return; }
    if (a.loop) this.put([s[L][0], s[L][1] + (s[L][1] - s[L - 1][1]) * (i - L), 0]);
  };
  Player.prototype.put = function (r) { this.set(r[0], r[2]); this.x = this.x0 + this.dir * (this.base + r[1]) + this.px; this.face = r[3] ? -this.dir : this.dir; };
  Player.prototype.live = function () { // いまのコマの攻撃判定が生きているか（1度当てた段は消える）
    if (this.fz > 0 || this.st !== 'act') return false;
    if (!this.used) return true;
    var h = this.a.hg; if (this.a.ra) return this.n >= this.used + (this.a.ra[this.vs][this.nu - 1] || 8);
    if (!h) return false;
    for (var i = 0; i < h[0].length; i++) if (h[0][i] > this.used && this.n >= h[0][i]) return true;
    return false;
  };
  Player.prototype.part = function () { var h = this.a.hg, i, r = 0; if (h) for (i = 0; i < h[0].length; i++) if (this.n >= h[0][i]) r = i; return r; };
  function push(A, B) {
    if (!A.p.p || !B.p.p) return;
    var dx = Math.abs(flo(A.x) + (A.face > 0 ? -1 : 1) * A.p.p[0] - flo(B.x) - (B.face > 0 ? -1 : 1) * B.p.p[0]);
    var ov = A.p.p[2] + B.p.p[2] - dx, oy = A.p.p[3] + B.p.p[3] - Math.abs(-flo(A.y) + A.p.p[1] + flo(B.y) - B.p.p[1]);
    if (ov <= 0 || oy <= 0) return;
    var s = flo(A.x) < flo(B.x) ? -1 : flo(A.x) > flo(B.x) ? 1 : -A.face, h = ov * 128;
    A.px += s * h; A.x += s * h; B.px -= s * h; B.x -= s * h;
  }
  function strike(A, B) {
    if (!A.live()) return '';
    var a = A.p.a, h = B.p.h, k = A.p.k || 0, i, j;
    for (i = 0; i < a.length; i++) for (j = 0; j < h.length; j++) {
      if (h[j][4] === 7 && (k >> 1) === 1) continue;
      if (h[j][4] === 8 && (k >> 1) !== 2) continue;
      if (gap(A, a[i], B, h[j]) > 0) return 'hit';
    }
    return A.p.q && !(B.p.s & 3) ? 'quake' : '';
  }
  function parry(A, B) { // B の当て身に A の打撃が触れたか
    if (!B.p.g || !A.live() || !((A.p.k || 0) & 1) || (A.p.s & 1)) return false;
    return A.p.a.some(function (a) { return B.p.g.some(function (g) { return gap(A, a, B, g) > 0; }); });
  }
  function grab(A, B) {
    var t = A.fz > 0 || A.st !== 'act' ? null : A.p.t;
    if (!t || (B.p.s & 1) || B.p.i === 1 || B.p.i === 3 || (B.p.i === 2 && !t[4]) || B.stun > 0 || A.t < B.ti) return false;
    return gap(A, t, B, B.p.v) > 0;
  }
  // 届かなかった通常投げは、同じボタンの立ち攻撃になる
  function missed(A, foe) {
    var m = A.a && A.fresh && /^nage([CD])$/.exec(A.a.id); if (!m) return;
    A.a = action(A.ch, { id: '5' + m[1] }, A.dist); A.seq = A.a.f; A.seg[A.seg.length - 1].a = A.a; A.turn(foe); A.put(A.seq[0]);
  }
  function guards(B, lv) { // ガードできるか。動作が全部終わったあとは、上下とも正しくガードする
    if (lv === 'X' || B.y > 0) return false;
    if (B.done) { B.gd = lv === 'O' ? 1 : 2; return true; }
    if (!(B.a && B.a.guard) || B.wait > 0) return false;
    if (B.ag) { B.gd = lv === 'O' ? 1 : 2; return true; }
    return !(B.gd === 1 && lv === 'L') && !(B.gd === 2 && lv === 'O');
  }
  function contact(A, B, how) { // 'guard' か 'hit'
    var i = A.part(), a = A.a, lv = a.lv || 'M'; if (typeof lv !== 'string') lv = lv[i];
    A.used = A.n; A.nu = (A.nu || 0) + 1; A.vs = B.gd === 2 ? 1 : 0; if (!guards(B, lv)) return 'hit';
    var f = a.hg ? a.hg[1][i] : 11; A.hold = f; B.hold = a.id === 'kuC' ? 11 : f;
    B.hs = B.ch.sl[a.cl || 's']; B.sdn = flo(A.x) <= flo(B.x) ? 1 : -1;
    return 'guard';
  }
  function applyGuard(A, B) { A.fz = A.hold; B.fz = B.hold; B.slide = B.hs.slice(); B.stun = B.hs.length; B.sd = B.sdn; B.got++; B.rest(); }
  function snap(P) { return { pi: P.pi, x: P.x, y: P.y, face: P.face, k: P.k, n: P.n, st: P.st, wait: P.wait, live: P.live(), a: P.a, done: !!P.done, gd: P.gd, got: P.got }; }
  function run(c1, s1, c2, s2, dist, max) {
    var A = new Player(c1, s1, 0, 1), B = new Player(c2, s2, dist * 256, -1), log = [], ev = [], res = null, t;
    for (t = 1; t <= (max || 400); t++) {
      // 1P を先に処理する。1P の投げは、2P の1つ前のフレームの状態で決まる
      A.step(t, B); var ga = grab(A, B); if (!ga) missed(A, B); B.step(t, A); var gb = grab(B, A); if (!gb) missed(B, A);
      var ha = strike(A, B), hb = strike(B, A), pa = parry(A, B), pb = parry(B, A);
      var la = A.live(), lb = B.live();
      push(A, B);
      var sa = snap(A), sb = snap(B); sa.live = la; sb.live = lb; log.push([sa, sb]);
      if (ga || gb) { res = { t: t, w: ga && gb ? 'clash' : ga ? 1 : 2, how: 'throw' }; break; }
      if (pa && !hb) { res = { t: t, w: 2, how: 'parry' }; break; }
      if (pb && !ha) { res = { t: t, w: 1, how: 'parry' }; break; }
      if (ha || hb) {
        var ra = ha && contact(A, B, ha), rb = hb && contact(B, A, hb);
        if (ra === 'hit' || rb === 'hit') { res = { t: t, w: ra === 'hit' && rb === 'hit' ? 'trade' : ra === 'hit' ? 1 : 2, how: ra === 'hit' ? ha : hb }; break; }
        if (ra) { ev.push({ t: t, w: 1, k: A.k, n: A.n }); applyGuard(A, B); if (A.a.lk) { res = { t: t, w: 0, how: 'lock', by: 1 }; break; } }
        if (rb) { ev.push({ t: t, w: 2, k: B.k, n: B.n }); applyGuard(B, A); if (B.a.lk) { res = { t: t, w: 0, how: 'lock', by: 2 }; break; } }
      }
      var ea = A.done || A.a && (A.a.loop || A.a.hold || A.a.guard) && A.k === A.steps.length - 1 && !A.wait;
      var eb = B.done || B.a && (B.a.loop || B.a.hold || B.a.guard) && B.k === B.steps.length - 1 && !B.wait;
      if (A.done && B.done || (A.done && eb || B.done && ea) && !A.stun && !B.stun && !A.fz && !B.fz) break;
      if (ea && eb && t > 90) break;
    }
    return { log: log, res: res, ev: ev, seg: [A.seg, B.seg] };
  }
  // ---- 割り込み・反撃を探す ----
  // setup = { c:[c1,c2], s:[steps1,steps2], d:距離, w:探す側(0/1) }
  function guardAt(st) { for (var i = st.length - 1; i >= 0; i--) if (st[i].guard) return i; return -1; }
  function runWith(Z, st) { var s = Z.s.slice(); s[Z.w] = st; return run(Z.c[0], s[0], Z.c[1], s[1], Z.d, 420); }
  function copy(o, e) { var q = {}, k; for (k in o) q[k] = o[k]; for (k in e) q[k] = e[k]; return q; }
  // 最後までガードしたとき、何回触れるかと、その間に動けるF数
  function plan(Z) {
    var st = Z.s[Z.w], gi = guardAt(st), me = Z.w, r, ev, out = [], i, t, n;
    if (gi < 0) return { free: 1, spots: [{ pre: st.slice(0, -1), g: 0 }] };
    r = runWith(Z, st.slice(0, gi).concat([copy(st[gi], { times: 99 })])); ev = r.ev.filter(function (e) { return e.w !== me + 1 && r.log[e.t - 1][me].a && r.log[e.t - 1][me].a.guard; });
    for (i = 0; i < ev.length; i++) {
      for (n = 0, t = ev[i].t + 1; t < (ev[i + 1] ? ev[i + 1].t : r.log.length + 1); t++) { var o = r.log[t - 1][me]; if (o.st !== 'stop' && o.st !== 'stun') n++; }
      out.push({ pre: st.slice(0, gi).concat([copy(st[gi], { times: i + 1 })]), g: i + 1, k: ev[i].k, t: ev[i].t, gap: ev[i + 1] || r.res ? n : -1 });
    }
    return { spots: out, res: r.res, n: r.log.length };
  }
  // 候補 c を wait を変えながら試す。返り値は w=当たる t=相打ち n=何も起きない l=負け の並び
  function tries(Z, spot, c, a, b) {
    var me = Z.w + 1, q = [], w, r, o;
    for (w = a; w <= b; w++) {
      r = runWith(Z, spot.pre.concat([copy(c, { wait: w })])); o = r.res;
      if (o && o.w === me) { var l = r.log[o.t - 1][Z.w]; q.push(l.k === spot.pre.length && (o.how === 'throw' || !/^nage/.test(c.id)) ? 'w' : 'l'); }
      else if (o) q.push(o.w === 'trade' || o.w === 'clash' ? 't' : 'l');
      else q.push(r.ev.some(function (e) { return e.w !== me && e.t > (spot.t || 0); }) ? 'g' : 'n');
    }
    return q;
  }
  function best(q, v) { // いちばん長く続く区間 [始め, 終わり]
    var b = null, i, s = -1; for (i = 0; i <= q.length; i++) { if (q[i] === v) { if (s < 0) s = i; } else if (s >= 0) { if (!b || i - s > b[1] - b[0] + 1) b = [s, i - 1]; s = -1; } } return b;
  }
  root.Hantei = { plan: plan, tries: tries, best: best, guardAt: guardAt, run: run, action: action, gap: gap, cancel: cancel, find: find };
})(typeof module !== 'undefined' ? module.exports : window);
