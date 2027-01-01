/* 判定の重なりを1Fずつ計算する部分。座標は1/256ドット、向きは 1＝右向き。 */
(function (root) {
  'use strict';
  // 行動を [ポーズ, x, y] の並びにする
  function action(ch, sel) {
    if (sel.jump) {
      var J = ch.jumps[sel.jump];
      if (!sel.btn) return { f: J.f, land: 1, jump: 1 };
      var list = ch.ja[sel.jump + '_' + sel.btn], e = list[0], i;
      for (i = 0; i < list.length; i++) if (list[i][0] <= sel.at) e = list[i];
      var tr = ch.tr[e[2]], sq = ch.sq[e[1]], f = [];
      for (i = 0; i < tr.length; i++) {
        var p = i < e[0] - 1 ? J.f[i][0] : i < e[3] ? sq[i - e[0] + 1] : J.f[J.f.length - tr.length + i][0];
        f.push([p, tr[i][0], tr[i][1]]);
      }
      return { f: f, jump: 1, at: e[0] };
    }
    for (var k = 0; k < ch.acts.length; k++) if (ch.acts[k].id === sel.id) return ch.acts[k];
    return ch.acts[0];
  }
  function find(ch, id) { return ch.acts.filter(function (a) { return a.id === id; })[0]; }
  function flo(v) { return Math.floor(v / 256); }
  // 箱 [x, y, 横幅の半分, 縦幅の半分] どうしの重なり。重なりの深さ（負なら離れている）を返す
  function gap(A, a, B, b) {
    var ax = flo(A.x) + (A.face > 0 ? -a[0] : a[0]), bx = flo(B.x) + (B.face > 0 ? -b[0] : b[0]);
    var ay = -flo(A.y) + a[1], by = -flo(B.y) + b[1];
    return Math.min(a[2] + b[2] - Math.abs(ax - bx), a[3] + b[3] - Math.abs(ay - by));
  }
  function Player(ch, sel, x, face) {
    this.ch = ch; this.act = action(ch, sel); this.delay = sel.delay || 0; this.x0 = x; this.x = x; this.y = 0;
    this.face = face; this.dir = face; this.px = 0; this.f = 0; this.stand = find(ch, 'stand'); this.crouch = find(ch, 'crouch');
    this.pre = sel.pre === 'crouch' ? 'crouch' : 'stand'; this.seq = this.act.f; this.base = 0; this.done = false; this.set(this.still(this.pre), 0);
  }
  Player.prototype.still = function (n) { var a = this[n]; return a.f[n === 'crouch' ? a.f.length - 1 : 0][0]; };
  Player.prototype.set = function (p, y) { this.pi = p; this.p = this.ch.poses[p]; this.y = y; };
  Player.prototype.step = function (t, foe) {
    var n = t - this.delay, a = this.act, s = this.seq, last;
    this.n = n;
    if (n < 1) { this.idle(foe); this.set(this.still(this.pre), 0); this.state = '待ち'; return; }
    if (n === 1 && !a.th) this.idle(foe);
    if (a.br && !this.branched && n - 1 >= a.br.a && n - 1 <= a.br.b && Math.abs(flo(this.x) - flo(foe.x)) < a.br.d) {
      this.branched = true; this.off = n - 1; this.base = (this.x - this.x0 - this.px) * this.dir; this.seq = s = a.br.f;
    }
    var i = n - 1 - (this.off || 0);
    if (i < s.length) { this.moveTo(s[i]); this.state = '動作中'; if (a.hold) this.idle(foe); return; }
    if (a.hold) { this.idle(foe); this.set(s[s.length - 1][0], 0); return; }
    if (a.loop && /^(fwd|back|run)$/.test(a.id)) {
      last = s.length - 1; this.moveTo([s[last][0], s[last][1] + (s[last][1] - s[last - 1][1]) * (i - last), 0]); return;
    }
    if (!this.done) { this.done = true; this.endF = n - 1; }
    this.state = '動作終了'; this.idle(foe); this.set(this.still(a.c ? 'crouch' : 'stand'), 0);
  };
  Player.prototype.moveTo = function (r) { this.set(r[0], r[2]); this.x = this.x0 + this.dir * (this.base + r[1]) + this.px; this.face = r[3] ? -this.dir : this.dir; };
  Player.prototype.idle = function (foe) {
    var d = flo(foe.x) - flo(this.x); if (!d) return;
    var nf = d > 0 ? 1 : -1; if (nf === this.face) return;
    this.x0 = this.x; this.px = 0; this.base = 0; this.face = this.dir = nf;
  };
  function push(A, B) {
    if (!A.p.p || !B.p.p) return;
    var dx = Math.abs(flo(A.x) + (A.face > 0 ? -1 : 1) * A.p.p[0] - flo(B.x) - (B.face > 0 ? -1 : 1) * B.p.p[0]);
    var ov = A.p.p[2] + B.p.p[2] - dx, oy = A.p.p[3] + B.p.p[3] - Math.abs(-flo(A.y) + A.p.p[1] + flo(B.y) - B.p.p[1]);
    if (ov <= 0 || oy <= 0) return;
    var s = flo(A.x) < flo(B.x) ? -1 : flo(A.x) > flo(B.x) ? 1 : -A.face, h = ov * 128;
    A.px += s * h; A.x += s * h; B.px -= s * h; B.x -= s * h;
  }
  // A の攻撃が B に触れたか
  function strike(A, B) {
    var a = A.p.a, h = B.p.h, k = A.p.k || 0, i, j;
    for (i = 0; i < a.length; i++) for (j = 0; j < h.length; j++) {
      if (h[j][4] === 7 && (k >> 1) === 1) continue;
      if (h[j][4] === 8 && (k >> 1) !== 2) continue;
      if (gap(A, a[i], B, h[j]) > 0) return 'hit';
    }
    if (A.p.q && !(B.p.s & 3)) return 'quake';
    return '';
  }
  function parry(A, B) { // B の当て身に A の打撃が触れたか
    if (!B.p.g || !((A.p.k || 0) & 1) || (A.p.s & 1)) return false;
    return A.p.a.some(function (a) { return B.p.g.some(function (g) { return gap(A, a, B, g) > 0; }); });
  }
  function grab(A, B) {
    var t = A.p.t; if (!t || (B.p.s & 1) || B.p.i === 1 || B.p.i === 3 || (B.p.i === 2 && !(t[4]))) return false;
    return gap(A, t, B, B.p.v) > 0;
  }
  function run(c1, s1, c2, s2, dist, max) {
    var A = new Player(c1, s1, 0, 1), B = new Player(c2, s2, dist * 256, -1), log = [], res = null, t;
    for (t = 1; t <= (max || 150); t++) {
      // 1P を先に処理する。1P の投げは、2P の1つ前のフレームの状態で決まる
      A.step(t, B); var ga = grab(A, B); B.step(t, A); var gb = grab(B, A);
      var ha = strike(A, B), hb = strike(B, A), pa = parry(A, B), pb = parry(B, A);
      push(A, B);
      log.push({ a: [A.pi, A.x, A.y, A.face, A.n], b: [B.pi, B.x, B.y, B.face, B.n] });
      if (ga || gb || ha || hb || pa || pb) {
        res = { t: t, na: A.n, nb: B.n };
        if (ga && gb) res.w = 'clash'; else if (ga) { res.w = 1; res.how = 'throw'; } else if (gb) { res.w = 2; res.how = 'throw'; }
        else if (pa && !hb) { res.w = 2; res.how = 'parry'; } else if (pb && !ha) { res.w = 1; res.how = 'parry'; }
        else if (ha && hb) res.w = 'trade'; else { res.w = ha ? 1 : 2; res.how = ha || hb; }
        break;
      }
      if (t > Math.max(A.delay + A.seq.length, B.delay + B.seq.length) + 1 && !A.act.loop && !B.act.loop) break;
    }
    return { log: log, res: res };
  }
  root.Hantei = { run: run, action: action, gap: gap };
})(typeof module !== 'undefined' ? module.exports : window);
