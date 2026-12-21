/* Crowley Arcade math kit.
   Shared by the four Grades 1–6 arithmetic games (Maple Run, Lily Leap, Slime Patrol, Critter Cafe).
   Makes the questions, the wrong-but-believable answer choices, the little picture helps for
   Grades 1–2, the grade picker, the shop and the save file. Each game draws its own play field.
   Stages loosely follow the Ontario 2020 math curriculum, three stages per grade. */
(function () {
  'use strict';
  var R = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var shuf = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var clean = function (x) { return Math.round(x * 1e6) / 1e6; };
  var NB = ' ';

  /* Ontario style: a space between groups of three digits from 10 000 up */
  function fmt(x, dp, money) {
    x = clean(x);
    var s = dp == null ? String(x) : x.toFixed(dp);
    if (/e/.test(s)) s = x.toFixed(6).replace(/\.?0+$/, '');
    var parts = s.split('.'), i = parts[0];
    if (Math.abs(x) >= 10000) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
    s = parts.length > 1 ? i + '.' + parts[1] : i;
    return money ? '$' + s : s;
  }
  function decs(x) { var s = String(clean(x)); return s.indexOf('.') < 0 ? 0 : s.split('.')[1].length; }

  /* wrong answers that look like real mistakes */
  function wrongs(ans, dp, money, extra, n) {
    var unit = Math.pow(10, -(dp == null ? decs(ans) : dp));
    var near = [ans + unit, ans - unit, ans + 2 * unit, ans - 2 * unit];
    if (ans >= 10 * unit) near.push(ans + 10 * unit, ans - 10 * unit);
    else near.push(ans + 3 * unit, ans - 3 * unit);
    if (ans >= 200 * unit) near.push(ans + 100 * unit, ans - 100 * unit);
    var whole = Math.round(ans / unit);
    if (whole >= 12) { var s = String(whole), sw = s.slice(0, -2) + s.slice(-1) + s.slice(-2, -1); if (sw !== s && sw[0] !== '0') near.push(+sw * unit); }
    var order = shuf(extra || []).slice(0, 2).concat(shuf(near)).concat(shuf(extra || []));
    var key = fmt(ans, dp, money), seen = {}, out = [];
    seen[key] = 1;
    order.forEach(function (v) {
      v = clean(v); if (!(v >= 0) || out.length >= n - 1) return;
      var k = fmt(v, dp, money); if (seen[k]) return; seen[k] = 1; out.push(k);
    });
    var k2 = 4; while (out.length < n - 1) { var k = fmt(clean(ans + k2 * unit), dp, money); if (!seen[k]) { seen[k] = 1; out.push(k); } k2++; }
    return out;
  }

  /* digit-by-digit "take the smaller from the bigger" mistake */
  function bugSub(a, b) {
    var sa = String(a), sb = String(b).padStart(sa.length, '0'), r = '';
    for (var i = 0; i < sa.length; i++) r += Math.abs(+sa[i] - +sb[i]);
    return +r;
  }
  function carries(a, b) { while (a || b) { if (a % 10 + b % 10 >= 10) return true; a = Math.floor(a / 10); b = Math.floor(b / 10); } return false; }
  function borrows(a, b) { while (b) { if (a % 10 < b % 10) return true; a = Math.floor(a / 10); b = Math.floor(b / 10); } return false; }

  /* ---------- question makers ---------- */
  function A(a, b, o) {
    o = o || {}; var dp = o.dp, ans = clean(a + b);
    return { q: fmt(a, o.adp != null ? o.adp : dp, o.money) + ' + ' + fmt(b, o.bdp != null ? o.bdp : dp, o.money), say: a + ' plus ' + b,
      ans: ans, dp: dp, money: o.money, extra: [ans - 10 * Math.pow(10, -(dp || 0)), Math.abs(a - b)], vis: o.vis ? { type: 'add', a: a, b: b } : null };
  }
  function S(a, b, o) {
    o = o || {}; var dp = o.dp, ans = clean(a - b), ex = [ans + 10 * Math.pow(10, -(dp || 0)), a + b > 0 && a + b < 100 ? a + b : ans + 2];
    if (dp == null && !o.money && a >= 10) ex.push(bugSub(a, b));
    return { q: fmt(a, o.adp != null ? o.adp : dp, o.money) + ' − ' + fmt(b, o.bdp != null ? o.bdp : dp, o.money), say: a + ' take away ' + b,
      ans: ans, dp: dp, money: o.money, extra: ex, vis: o.vis ? { type: 'sub', a: a, b: b } : null };
  }
  function M(a, b, o) {
    o = o || {}; var ans = clean(a * b);
    return { q: o.q || (fmt(a) + ' × ' + fmt(b)), say: o.say || (a + ' times ' + b), ans: ans, dp: null,
      extra: [clean(a * (b + 1)), clean(a * Math.max(b - 1, 0)), clean((a + 1) * b)].concat(ans <= 100 && a % 1 === 0 ? [a + b] : []).concat(o.extra || []), vis: o.vis || null };
  }
  function D(t, d, o) {
    o = o || {}; var ans = clean(t / d);
    return { q: o.q || (fmt(t) + ' ÷ ' + fmt(d)), say: o.say || (t + ' divided by ' + d), ans: ans, dp: null,
      extra: [ans + 1, Math.max(ans - 1, 0)].concat(t <= 100 && t % 1 === 0 ? [d, t - d] : []).concat(o.extra || []), vis: o.vis || null, t: t, d: d };
  }
  function DR(d, q, r) {
    var t = d * q + r, a = q + ' R' + r, opts = [(q + 1) + ' R' + r, (q - 1) + ' R' + r, q + ' R' + (r + 1 < d ? r + 1 : r - 1), (q - 1) + ' R' + (r + d), q + ' R' + Math.max(0, r - 1)];
    return { q: fmt(t) + ' ÷ ' + d, say: t + ' divided by ' + d, str: a, strOpts: opts, t: t, d: d };
  }
  function digitsNoCarry(n, sub) {
    var a = 0, b = 0;
    for (var i = 0; i < n; i++) {
      var p = Math.pow(10, i), lead = i === n - 1;
      if (!sub) { var x = R(lead ? 1 : 0, lead ? 7 : 9), y = R(lead ? 1 : 0, Math.max(lead ? 1 : 0, (lead ? 8 : 9) - x)); a += x * p; b += y * p; }
      else { var x2 = R(lead ? 2 : 0, 9), y2 = R(lead ? 1 : 0, lead ? x2 - 1 : x2); a += x2 * p; b += y2 * p; }
    }
    return [a, b];
  }
  var dec = function (lo, hi, d) { return R(lo, hi) / Math.pow(10, d); };
  var vg = function (g, n) { return { type: 'groups', g: g, n: n }; };

  var STAGES = {
    add: {
      1: [['Sums to 10', function () { var a = R(1, 9); return A(a, R(1, 10 - a), { vis: 1 }); }],
          ['Sums to 20', function () { var a = R(3, 10); return A(a, R(Math.max(2, 11 - a), 10), { vis: 1 }); }],
          ['Tens and ones', function () { if (Math.random() < .4) { var t = R(1, 4); return A(t * 10, R(1, 5 - t) * 10); } var o = R(0, 7); return A(R(1, 4) * 10 + o, R(1, 9 - o)); }]],
      2: [['Make the next ten', function () { var o = R(2, 9); return A(R(1, 8) * 10 + o, R(10 - o, 9)); }],
          ['Two-digit, no regrouping', function () { var p = digitsNoCarry(2); return A(p[0], p[1]); }],
          ['Two-digit with regrouping', function () { var ao = R(1, 9), at = R(1, 7); return A(at * 10 + ao, R(1, 8 - at) * 10 + R(10 - ao, 9)); }]],
      3: [['3-digit + 2-digit', function () { return A(R(100, 899), R(10, 99)); }],
          ['3-digit, no regrouping', function () { var p = digitsNoCarry(3); return A(p[0], p[1]); }],
          ['3-digit with regrouping', function () { var a, b; do { a = R(150, 700); b = R(120, 999 - a); } while (!carries(a, b)); return A(a, b); }]],
      4: [['4-digit + 3-digit', function () { return A(R(1000, 8999), R(100, 999)); }],
          ['4-digit + 4-digit', function () { var a = R(1000, 4999); return A(a, R(1000, 9999 - a)); }],
          ['Decimals: tenths', function () { return A(dec(11, 199, 1), dec(11, 99, 1), { dp: 1 }); }]],
      5: [['5-digit numbers', function () { return A(R(10000, 59999), R(1000, 39999)); }],
          ['Decimals: hundredths', function () { return A(dec(101, 1999, 2), dec(101, 999, 2), { dp: 2 }); }],
          ['Adding money', function () { return A(dec(150, 4999, 2), dec(99, 2999, 2), { dp: 2, money: 1 }); }]],
      6: [['6-digit numbers', function () { return A(R(100000, 599999), R(10000, 399999)); }],
          ['Mixed decimals', function () { var bd = pick([1, 2]); return A(dec(1001, 9999, 3), dec(bd === 1 ? 11 : 101, bd === 1 ? 99 : 999, bd), { dp: 3, adp: 3, bdp: bd }); }],
          ['Three numbers', function () { var a = R(100, 999), b = R(100, 999), c = R(100, 999), s = a + b + c;
            return { q: a + ' + ' + b + ' + ' + c, say: a + ' plus ' + b + ' plus ' + c, ans: s, dp: null, extra: [s - 100, s + 100, s - 10] }; }]]
    },
    sub: {
      1: [['Take away within 10', function () { var a = R(2, 10); return S(a, R(1, a), { vis: 1 }); }],
          ['Take away from teens', function () { var a = R(11, 20); return S(a, R(2, Math.min(10, a - 1)), { vis: 1 }); }],
          ['Tens and ones', function () { if (Math.random() < .4) { var t = R(3, 9); return S(t * 10, R(1, t - 1) * 10); } var o = R(2, 9); return S(R(1, 4) * 10 + o, R(1, o)); }]],
      2: [['Two-digit − one-digit', function () { var o = R(0, 7); return S(R(2, 9) * 10 + o, R(o + 1, 9)); }],
          ['Two-digit, no regrouping', function () { var p = digitsNoCarry(2, 1); return S(p[0], p[1]); }],
          ['Two-digit with regrouping', function () { var at = R(3, 9), ao = R(0, 8); return S(at * 10 + ao, R(1, at - 1) * 10 + R(ao + 1, 9)); }]],
      3: [['3-digit − 2-digit', function () { return S(R(120, 999), R(10, 99)); }],
          ['3-digit, no regrouping', function () { var p = digitsNoCarry(3, 1); return S(p[0], p[1]); }],
          ['3-digit with regrouping', function () { var a, b; do { a = Math.random() < .3 ? R(3, 9) * 100 + R(0, 9) : R(300, 999); b = R(100, a - 40); } while (!borrows(a, b)); return S(a, b); }]],
      4: [['4-digit − 3-digit', function () { return S(R(1000, 9999), R(100, 999)); }],
          ['Across zeros', function () { var a = R(2, 9) * 1000 + pick([0, R(1, 9), R(1, 9) * 10]); return S(a, R(1000, a - 100)); }],
          ['Decimals: tenths', function () { var a = R(30, 199); return S(a / 10, R(11, a - 1) / 10, { dp: 1 }); }]],
      5: [['5-digit numbers', function () { var a = R(20000, 99999); return S(a, R(1000, a - 1000)); }],
          ['Decimals: hundredths', function () { var a = R(300, 1999); return S(a / 100, R(101, a - 1) / 100, { dp: 2 }); }],
          ['Making change', function () { var pay = pick([5, 10, 20, 50]); return S(pay, R(105, pay * 100 - 5) / 100, { dp: 2, money: 1 }); }]],
      6: [['6-digit numbers', function () { var a = R(200000, 999999); return S(a, R(10000, a - 10000)); }],
          ['Decimals: thousandths', function () { var a = R(2001, 9999), bd = pick([1, 2, 3]), u = Math.pow(10, 3 - bd), b = R(1, Math.floor((a - 1) / u)) * u; return S(a / 1000, b / 1000, { dp: 3, adp: 3, bdp: bd }); }],
          ['Whole − decimal', function () { var a = R(2, 20), bd = pick([2, 3]), u = Math.pow(10, bd); return S(a, R(u + 1, a * u - 1) / u, { dp: bd, adp: 0, bdp: bd }); }]]
    },
    mul: {
      1: [['Groups of 2', function () { var g = R(1, 5), w = g === 1 ? ' group of 2' : ' groups of 2'; return M(g, 2, { q: g + w, say: g + w, vis: vg(g, 2) }); }],
          ['Groups of 5 and 10', function () { var n = pick([5, 10]), g = R(1, n === 10 ? 3 : 4); var w = g === 1 ? ' group of ' : ' groups of '; return M(g, n, { q: g + w + n, say: g + w + n, vis: vg(g, n) }); }],
          ['Doubles', function () { var n = R(1, 10); return M(2, n, { q: 'Double ' + n, say: 'double ' + n, vis: vg(2, n), extra: [n + 1] }); }]],
      2: [['Times 2', function () { var n = R(1, 10); return M(n, 2, { vis: vg(n, 2) }); }],
          ['Times 5 and 10', function () { var m = pick([5, 10]), n = R(1, 10); return M(n, m, { vis: n * m <= 30 ? vg(n, m) : null }); }],
          ['Arrays', function () { var r = R(2, 5), c = R(2, 5); return M(r, c, { q: r + ' rows of ' + c, say: r + ' rows of ' + c, vis: { type: 'array', r: r, c: c } }); }]],
      3: [['Times 2, 3, 4, 5 and 10', function () { var m = pick([2, 3, 4, 5, 10]), n = R(1, 10); return Math.random() < .5 ? M(n, m) : M(m, n); }],
          ['Facts to 7 × 7', function () { return M(R(2, 7), R(2, 7)); }],
          ['Mixed, with 0 and 1', function () { var a = R(2, 7), b = Math.random() < .3 ? pick([0, 1]) : R(2, 7); return Math.random() < .5 ? M(a, b) : M(b, a); }]],
      4: [['Facts to 10 × 10', function () { var a = R(6, 9), b = R(2, 10); return Math.random() < .5 ? M(a, b) : M(b, a); }],
          ['2-digit × 1-digit', function () { return M(R(12, 99), R(2, 9)); }],
          ['× 10, × 100, × 1000', function () { var a = R(2, 99), m = pick([10, 100, 1000]); return M(a, m, { extra: [a * m * 10, a * m / 10] }); }]],
      5: [['3-digit × 1-digit', function () { return M(R(100, 999), R(2, 9)); }],
          ['2-digit × 2-digit', function () { return M(R(11, 99), R(11, 49)); }],
          ['Decimals × 10 and 100', function () { var a = dec(101, 9999, 2), m = pick([10, 100]); return M(a, m, { q: fmt(a, 2) + ' × ' + m, extra: [clean(a * m * 10), clean(a * m / 10)] }); }]],
      6: [['3-digit × 2-digit', function () { return M(R(100, 999), R(11, 99)); }],
          ['Decimal × whole number', function () { var a = Math.random() < .5 ? dec(11, 99, 1) : dec(101, 999, 2), b = R(2, 9); return M(a, b, { extra: [clean(a * b * 10), clean(a * b / 10)] }); }],
          ['Decimals × 10, 100, 1000', function () { var a = dec(1001, 9999, 3), m = pick([10, 100, 1000]); return M(a, m, { q: fmt(a, 3) + ' × ' + m, extra: [clean(a * m * 10), clean(a * m / 10)] }); }]]
    },
    div: {
      1: [['Share between 2', function () { var e = R(1, 5), t = e * 2; return D(t, 2, { q: 'Share ' + t + ' between 2', say: 'share ' + t + ' between 2', vis: { type: 'share', t: t, d: 2 } }); }],
          ['Share between 2 or 3', function () { var d = pick([2, 3]), t = d * R(1, 4); return D(t, d, { q: 'Share ' + t + ' between ' + d, say: 'share ' + t + ' between ' + d, vis: { type: 'share', t: t, d: d } }); }],
          ['Halves', function () { var t = R(1, 10) * 2; return D(t, 2, { q: 'Half of ' + t, say: 'half of ' + t, vis: { type: 'share', t: t, d: 2 } }); }]],
      2: [['Divide by 2', function () { var t = R(1, 10) * 2; return D(t, 2, { vis: t <= 20 ? { type: 'share', t: t, d: 2 } : null }); }],
          ['Divide by 5 and 10', function () { var d = pick([5, 10]), t = d * R(1, 10); return D(t, d, { vis: t <= 30 ? { type: 'share', t: t, d: d } : null }); }],
          ['Equal groups', function () { var d = R(2, 5), t = d * R(2, 6); return D(t, d, { q: 'Share ' + t + ' between ' + d, say: 'share ' + t + ' between ' + d, vis: { type: 'share', t: t, d: d } }); }]],
      3: [['Divide by 2, 3, 4 and 5', function () { var d = pick([2, 3, 4, 5]); return D(d * R(1, 10), d); }],
          ['Facts to 7 × 7', function () { var d = R(2, 7); return D(d * R(2, 7), d); }],
          ['How many groups?', function () { var d = Math.random() < .2 ? 1 : R(2, 7), t = d * R(1, 7);
            return Math.random() < .5 ? D(t, d, { q: 'How many ' + d + 's in ' + t + '?', say: 'how many ' + d + 's in ' + t }) : D(t, d); }]],
      4: [['Facts to 10 × 10', function () { var d = Math.random() < .7 ? R(6, 10) : R(2, 5); return D(d * R(2, 10), d); }],
          ['2-digit ÷ 1-digit', function () { var d = R(2, 9); return D(d * R(11, Math.floor(99 / d)), d); }],
          ['With remainders', function () { var d = R(2, 9); return DR(d, R(3, Math.floor(90 / d)), R(1, d - 1)); }]],
      5: [['3-digit ÷ 1-digit', function () { var d = R(2, 9); return D(d * R(Math.ceil(100 / d), Math.floor(999 / d)), d); }],
          ['With remainders', function () { var d = R(3, 9); return DR(d, R(Math.ceil(100 / d), Math.floor(990 / d)), R(1, d - 1)); }],
          ['Decimals ÷ 10 and 100', function () { var a = dec(101, 9999, 1), m = pick([10, 100]); return D(a, m, { q: fmt(a, 1) + ' ÷ ' + m, extra: [clean(a / m * 10), clean(a / m / 10)] }); }]],
      6: [['3-digit ÷ 2-digit', function () { var d = R(11, 40); return D(d * R(Math.ceil(100 / d), Math.floor(999 / d)), d); }],
          ['4-digit ÷ 1-digit', function () { var d = R(2, 9); return D(d * R(Math.ceil(1000 / d), Math.floor(9999 / d)), d); }],
          ['Decimal ÷ whole number', function () { var d = R(2, 9), q = Math.random() < .5 ? dec(11, 99, 1) : dec(101, 999, 2), t = clean(q * d);
            return D(t, d, { extra: [clean(q * 10), clean(q / 10)] }); }]]
    }
  };
  var OPNAME = { add: 'Addition', sub: 'Subtraction', mul: 'Multiplication', div: 'Division' };

  function make(op, g, s, n) {
    var st = STAGES[op][g][s], raw = st[1](), ans, opts;
    if (raw.str) { ans = raw.str; var seen = {}; seen[ans] = 1; opts = [];
      shuf(raw.strOpts).forEach(function (o) { if (!seen[o] && !/^-|R-/.test(o) && !/^0 R/.test(o) && opts.length < n - 1) { seen[o] = 1; opts.push(o); } });
    } else { ans = fmt(raw.ans, raw.dp, raw.money); opts = wrongs(raw.ans, raw.dp, raw.money, raw.extra, n); }
    return { q: raw.q, say: raw.say, ans: ans, opts: shuf([ans].concat(opts)), vis: raw.vis, op: op, g: g, s: s,
      skill: OPNAME[op] + ' · Grade ' + g, key: raw.q, t: raw.t, d: raw.d };
  }

  /* a round: n questions; a missed one comes back once later */
  function Round(op, g, s, n, nOpts) {
    this.op = op; this.g = g; this.s = s; this.total = n; this.done = 0; this.firstTry = 0; this.missedKeys = {};
    this.queue = []; var keys = {};
    for (var i = 0, tries = 0; i < n && tries < 400; tries++) { var p = make(op, g, s, nOpts); if (keys[p.key] && tries < 300) continue; keys[p.key] = 1; this.queue.push(p); i++; }
    this.cur = null; this.tries = 0;
  }
  Round.prototype.next = function () { this.cur = this.queue.shift() || null; this.tries = 0; return this.cur; };
  /* returns true if right. Reports the first try to the parent area. */
  Round.prototype.check = function (choice) {
    var p = this.cur, ok = String(choice) === p.ans;
    if (this.tries === 0) {
      try { window.CA && CA.answer(p.skill, ok, p.q + ' = ' + p.ans); } catch (e) {}
      if (ok) this.firstTry++;
      else if (!this.missedKeys[p.key]) { this.missedKeys[p.key] = 1; var again = make(p.op, p.g, p.s, p.opts.length); again.q = p.q; again.say = p.say; again.ans = p.ans; again.opts = shuf(p.opts); again.vis = p.vis; again.key = p.key; again.t = p.t; again.d = p.d; again.retry = 1; this.queue.splice(Math.min(this.queue.length, 2 + Math.floor(Math.random() * 3)), 0, again); this.total++; }
    }
    this.tries++;
    if (ok) this.done++;
    return ok;
  };
  Round.prototype.stars = function () { var miss = Object.keys(this.missedKeys).length; return miss === 0 ? 3 : miss <= 2 ? 2 : 1; };

  /* ---------- picture helps for Grades 1–2 ---------- */
  function vis(v, emo, emo2) {
    if (!v) return '';
    emo = emo || '●'; emo2 = emo2 || emo;
    var h = '', i, j;
    function row(n, e, cls) { var s = ''; for (var k = 0; k < n; k++) s += '<span class="mk-v ' + (cls || '') + '">' + e + '</span>' + ((k + 1) % 5 === 0 && k + 1 < n ? '<span class="mk-gap"></span>' : ''); return s; }
    if (v.type === 'add') h = '<div class="mk-vis"><span class="mk-set">' + row(v.a, emo) + '</span><b class="mk-op">+</b><span class="mk-set">' + row(v.b, emo2) + '</span></div>';
    else if (v.type === 'sub') { var s = ''; for (i = 0; i < v.a; i++) s += '<span class="mk-v ' + (i >= v.a - v.b ? 'mk-x' : '') + '">' + emo + '</span>' + ((i + 1) % 5 === 0 && i + 1 < v.a ? '<span class="mk-gap"></span>' : ''); h = '<div class="mk-vis"><span class="mk-set">' + s + '</span></div>'; }
    else if (v.type === 'groups') { for (i = 0; i < v.g; i++) h += '<span class="mk-grp">' + row(v.n, emo) + '</span>'; h = '<div class="mk-vis">' + h + '</div>'; }
    else if (v.type === 'array') { for (i = 0; i < v.r; i++) h += '<div>' + row(v.c, emo) + '</div>'; h = '<div class="mk-vis mk-arr">' + h + '</div>'; }
    else if (v.type === 'share') { var tray = row(v.t, emo), plates = ''; for (j = 0; j < v.d; j++) plates += '<span class="mk-grp mk-plate">?</span>'; h = '<div class="mk-vis"><span class="mk-set">' + tray + '</span></div><div class="mk-vis">' + plates + '</div>'; }
    return h;
  }

  /* ---------- speech, toast, save ---------- */
  function say(t) { try { var u = new SpeechSynthesisUtterance(t); u.rate = .85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
  function toast(t) {
    var e = document.getElementById('mk-toast');
    if (!e) { e = document.createElement('div'); e.id = 'mk-toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 2000);
  }
  function store(key, def) {
    var S; try { S = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    S = Object.assign(JSON.parse(JSON.stringify(def)), S || {});
    S.save = function () { try { var c = Object.assign({}, S); delete c.save; localStorage.setItem(key, JSON.stringify(c)); } catch (e) {} };
    return S;
  }

  /* ---------- grade picker ---------- */
  function picker(el, op, S, onPick) {
    var h = '<div class="mk-grades">';
    for (var g = 1; g <= 6; g++) {
      h += '<div class="mk-grade' + (S.grade === g ? ' mk-here' : '') + '"><h3>Grade ' + g + '</h3><div class="mk-stages">';
      STAGES[op][g].forEach(function (st, s) {
        var stars = (S.stars || {})[g + '-' + s] || 0;
        h += '<button class="mk-stage' + (S.grade === g && S.stage === s ? ' mk-on' : '') + '" data-g="' + g + '" data-s="' + s + '"><span>' + (s + 1) + '. ' + st[0] + '</span><span class="mk-st" aria-label="' + stars + ' stars">' + '★'.repeat(stars) + '<i>' + '★'.repeat(3 - stars) + '</i></span></button>';
      });
      h += '</div></div>';
    }
    el.innerHTML = h + '</div>';
    el.onclick = function (e) { var b = e.target.closest('.mk-stage'); if (b) onPick(+b.dataset.g, +b.dataset.s); };
  }
  function stageName(op, g, s) { return STAGES[op][g][s][0]; }

  /* ---------- shop ---------- */
  function shop(el, items, S, onChange) {
    S.owned = S.owned || {}; S.equip = S.equip || {};
    var cats = []; items.forEach(function (i) { if (cats.indexOf(i.cat) < 0) cats.push(i.cat); });
    var cat = shop.cat && cats.indexOf(shop.cat) >= 0 ? shop.cat : cats[0];
    function draw() {
      var h = '<div class="mk-cats">' + cats.map(function (c) { return '<button class="mk-cat" data-c="' + c + '" aria-pressed="' + (c === cat) + '">' + c + '</button>'; }).join('') + '</div><div class="mk-items">';
      items.filter(function (i) { return i.cat === cat; }).forEach(function (i) {
        var own = i.price === 0 || S.owned[i.id], on = S.equip[i.cat] === i.id || (!S.equip[i.cat] && i.price === 0);
        var lbl = on ? 'Wearing it' : own ? 'Use it' : 'Buy 🪙' + i.price;
        h += '<div class="mk-item"><div class="mk-ic">' + i.ic + '</div><b>' + i.name + '</b><button class="mk-buy' + (on ? ' mk-own' : '') + '" data-id="' + i.id + '"' + (on || (!own && S.coins < i.price) ? ' disabled' : '') + '>' + (on && i.cat !== 'Outfits' && i.cat !== 'Hats' ? 'In use' : lbl) + '</button></div>';
      });
      el.innerHTML = h + '</div>';
    }
    el.onclick = function (e) {
      var c = e.target.closest('.mk-cat'); if (c) { cat = shop.cat = c.dataset.c; draw(); return; }
      var b = e.target.closest('.mk-buy'); if (!b) return;
      var it = items.filter(function (i) { return i.id === b.dataset.id; })[0]; if (!it) return;
      if (!(it.price === 0 || S.owned[it.id])) { if (S.coins < it.price) return; S.coins -= it.price; S.owned[it.id] = 1; toast('You got ' + it.name + '!'); }
      S.equip[it.cat] = it.id; S.save(); draw(); onChange && onChange();
    };
    draw();
  }
  function equipped(items, S, cat) {
    var id = (S.equip || {})[cat]; var f = items.filter(function (i) { return i.cat === cat && (id ? i.id === id : i.price === 0); })[0];
    return f || items.filter(function (i) { return i.cat === cat; })[0];
  }


  /* ---------- game shell: tabs, grade picker, shop, rounds, coins, end screen ----------
     The page provides: [data-v] tab buttons, views #v-play #v-grades #v-shop, #mk-coins,
     optional #mk-stage #mk-q #mk-vis #mk-say. cfg: op, key, items, n, nOpts(grade), emo,
     onStart(), onQuestion(p), onFinish(), onView(v), onShop(). */
  function game(cfg) {
    var S = store(cfg.key, { grade: 0, stage: 0, coins: 0, stars: {}, owned: {}, equip: {}, rounds: 0, best: 0, right: 0, streak: 0, voice: true });
    var $ = function (id) { return document.getElementById(id); };
    var G = { S: S, round: null, p: null, busy: false }; window.MK.current = G;
    var done = document.createElement('div'); done.id = 'mk-done'; done.hidden = true; document.body.appendChild(done);
    G.hud = function (pop) {
      var c = $('mk-coins'); if (c) { c.textContent = S.coins; if (pop) { var pl = c.parentNode; pl.classList.remove('mk-pop'); void pl.offsetWidth; pl.classList.add('mk-pop'); } }
      var st = $('mk-stage'); if (st) st.textContent = S.grade ? 'Grade ' + S.grade + ' · ' + stageName(cfg.op, S.grade, S.stage) : 'Pick a grade';
      var sk = $('mk-streak'); if (sk) sk.textContent = S.streak;
    };
    G.show = function (v) {
      document.querySelectorAll('[data-v]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.v === v); });
      ['play', 'grades', 'shop'].forEach(function (k) { var e = $('v-' + k); if (e) e.classList.toggle('on', k === v); });
      if (v === 'grades') picker($('mk-pick'), cfg.op, S, function (g, s) { S.grade = g; S.stage = s; S.save(); G.hud(); G.start(); });
      if (v === 'shop') shop($('mk-shop'), cfg.items, S, function () { G.hud(); cfg.onShop && cfg.onShop(); });
      if (v === 'play' && !S.grade) return G.show('grades');
      G.view = v; cfg.onView && cfg.onView(v);
    };
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b && !b.closest('#mk-done')) G.show(b.dataset.v); });
    G.start = function () {
      done.hidden = true; G.busy = false;
      G.round = new Round(cfg.op, S.grade, S.stage, cfg.n || 10, cfg.nOpts ? cfg.nOpts(S.grade) : 4);
      G.show('play'); G.hud(); cfg.onStart && cfg.onStart(); G.next();
    };
    G.next = function () {
      G.p = G.round.next(); if (!G.p) return G.finish();
      var q = $('mk-q'); if (q) { q.textContent = G.p.q; q.classList.toggle('mk-long', G.p.q.length > 14); }
      var vv = $('mk-vis'); if (vv) vv.innerHTML = S.grade <= 2 ? vis(G.p.vis, cfg.emo && cfg.emo[0], cfg.emo && cfg.emo[1]) : '';
      var pr = $('mk-prog'); if (pr) pr.textContent = Math.min(G.round.done + 1, G.round.total) + ' / ' + G.round.total;
      if (S.grade === 1 && S.voice) setTimeout(function () { say(G.p.say); }, 250);
      cfg.onQuestion && cfg.onQuestion(G.p);
    };
    G.check = function (choice) {
      var first = G.round.tries === 0, ok = G.round.check(choice), coins = 0, bonus = false;
      if (ok) { coins = first ? 5 : 2; S.streak++; if (S.streak > S.best) S.best = S.streak; if (S.streak % 5 === 0) { coins += 10; bonus = true; } S.coins += coins; S.right++; }
      else if (first) S.streak = 0;
      S.save(); G.hud(ok);
      return { ok: ok, coins: coins, bonus: bonus, tries: G.round.tries };
    };
    G.finish = function () {
      var stars = G.round.stars(), k = S.grade + '-' + S.stage;
      S.stars[k] = Math.max(S.stars[k] || 0, stars); S.coins += 20; S.rounds++; S.save(); G.hud(true);
      var last = S.grade === 6 && S.stage === 2;
      done.innerHTML = '<div class="mk-card" role="dialog" aria-label="Round finished"><h2>' + (cfg.doneTitle || 'You did it!') + '</h2><div class="mk-big-st">' + '★'.repeat(stars) + '<i>' + '★'.repeat(3 - stars) + '</i></div>' +
        '<p>' + G.round.firstTry + ' of ' + (G.round.total - Object.keys(G.round.missedKeys).length) + ' right on the first try. Bonus: 🪙 20</p>' +
        '<div class="mk-row"><button class="mk-btn" id="mk-again">Play again</button>' + (last ? '' : '<button class="mk-btn mk-main" id="mk-nextst">Next stage →</button>') + '<button class="mk-btn" id="mk-pickg">Pick grade</button></div></div>';
      done.hidden = false;
      $('mk-again').onclick = G.start;
      $('mk-pickg').onclick = function () { done.hidden = true; G.show('grades'); };
      if (!last) $('mk-nextst').onclick = function () { if (S.stage < 2) S.stage++; else { S.grade++; S.stage = 0; } S.save(); G.start(); };
      cfg.onFinish && cfg.onFinish(stars);
    };
    var sb = $('mk-say'); if (sb) sb.onclick = function () { if (G.p) say(G.p.say); };
    setTimeout(function () { G.hud(); if (!S.grade) G.show('grades'); else G.start(); }, 0);
    return G;
  }

  /* ---------- shared look (games theme it with --mk-* colours) ---------- */
  var css = '#mk-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:var(--mk-ink,#222);color:var(--mk-bg,#fff);padding:10px 20px;border-radius:999px;font-weight:800;opacity:0;transition:opacity .3s;pointer-events:none;z-index:99;max-width:90vw;text-align:center}#mk-toast.on{opacity:1}' +
    '.mk-grades{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px}' +
    '.mk-grade{background:var(--mk-card);border:3px solid var(--mk-line);border-radius:18px;padding:12px;box-shadow:0 4px 0 var(--mk-line)}.mk-grade.mk-here{outline:4px solid var(--mk-accent);outline-offset:2px}.mk-grade h3{margin:0 0 8px;font-size:22px}' +
    '.mk-stages{display:grid;gap:6px}.mk-stage{display:flex;justify-content:space-between;gap:8px;align-items:center;text-align:left;font:inherit;font-weight:700;min-height:46px;padding:6px 12px;border:2px solid var(--mk-line);border-radius:12px;background:var(--mk-soft);color:var(--mk-ink);cursor:pointer}' +
    '.mk-stage:hover{filter:brightness(1.05)}.mk-stage.mk-on{background:var(--mk-accent);color:#fff}.mk-st{color:#f5b400;white-space:nowrap;letter-spacing:1px}.mk-st i{font-style:normal;opacity:.25;color:currentColor}.mk-stage.mk-on .mk-st{color:#fff3a8}' +
    '.mk-cats{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.mk-cat{font:inherit;font-weight:800;min-height:44px;padding:4px 16px;border:3px solid var(--mk-line);border-radius:12px;background:var(--mk-card);color:var(--mk-ink);cursor:pointer}.mk-cat[aria-pressed=true]{background:var(--mk-accent);color:#fff}' +
    '.mk-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}.mk-item{background:var(--mk-card);border:3px solid var(--mk-line);border-radius:16px;padding:12px;text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center;box-shadow:0 4px 0 var(--mk-line)}' +
    '.mk-ic{font-size:46px;line-height:1.1;height:56px;display:grid;place-items:center}.mk-ic svg{height:56px;width:auto}.mk-buy{font:inherit;font-weight:800;width:100%;min-height:42px;border:3px solid var(--mk-line);border-radius:10px;background:var(--mk-gold,#ffd23f);color:#2a2a2a;cursor:pointer;margin-top:auto}.mk-buy:disabled{opacity:.5;cursor:default}.mk-buy.mk-own{background:#2bb673;color:#fff;opacity:1}' +
    '.mk-vis{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;margin:6px 0;font-size:24px;line-height:1}.mk-set{display:inline-flex;flex-wrap:wrap;gap:2px;align-items:center;max-width:100%}.mk-v{display:inline-block}.mk-gap{display:inline-block;width:8px}' +
    '.mk-x{position:relative;opacity:.35}.mk-x::after{content:"";position:absolute;left:-2px;right:-2px;top:50%;height:3px;background:#e2452f;transform:rotate(-30deg)}.mk-op{font-size:28px}' +
    '.mk-grp{display:inline-flex;flex-wrap:wrap;gap:2px;max-width:150px;justify-content:center;padding:6px 8px;border:2px dashed currentColor;border-radius:999px}.mk-plate{min-width:46px;min-height:40px;align-items:center;font-weight:800;opacity:.7}.mk-arr{flex-direction:column;gap:2px}' +
    '@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}' +
    '#mk-done{position:fixed;top:0;right:0;bottom:0;left:0;background:rgba(10,15,30,.55);display:grid;place-items:center;z-index:50;padding:16px}#mk-done[hidden]{display:none}' +
    '.mk-card{background:var(--mk-card);color:var(--mk-ink);border:4px solid var(--mk-line);border-radius:24px;padding:22px 26px;text-align:center;max-width:460px;box-shadow:0 8px 0 var(--mk-line);animation:mkIn .35s ease-out}.mk-card h2{margin:0;font-size:38px}' +
    '@keyframes mkIn{from{transform:scale(.85);opacity:0}}.mk-big-st{font-size:54px;color:#f5b400;letter-spacing:4px}.mk-big-st i{font-style:normal;opacity:.2;color:var(--mk-ink)}' +
    '.mk-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px}.mk-btn{font:inherit;font-weight:800;font-size:18px;min-height:50px;padding:6px 18px;border:3px solid var(--mk-line);border-radius:14px;background:var(--mk-soft);color:var(--mk-ink);cursor:pointer;box-shadow:0 4px 0 var(--mk-line)}.mk-btn.mk-main{background:var(--mk-accent);color:#fff}' +
    '.mk-pop{animation:mkPop .4s}@keyframes mkPop{50%{transform:scale(1.2)}}.mk-long{font-size:clamp(24px,4.8vw,36px)!important}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  window.MK = { STAGES: STAGES, OPNAME: OPNAME, make: make, Round: Round, vis: vis, say: say, toast: toast, store: store,
    picker: picker, stageName: stageName, game: game, shop: shop, equipped: equipped, fmt: fmt, R: R, pick: pick, shuf: shuf };
})();
