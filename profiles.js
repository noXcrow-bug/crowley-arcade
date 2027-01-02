/* Crowley Arcade player profiles.
   Loaded by the home page, the parent area and every game.
   In a game (script tag has data-game="<id>") it:
     - sends the game to the home page to pick a player if nobody is picked yet,
     - keeps each player's saves apart (every localStorage key and IndexedDB name
       gets the player's id added, so the games themselves need no changes),
     - counts active play time and records answers sent with CA.answer(). */
(function () {
  'use strict';
  var LS = null;
  try { LS = window.localStorage; } catch (e) {}
  var SP = window.Storage && Storage.prototype;
  var rawGet = SP && SP.getItem, rawSet = SP && SP.setItem, rawDel = SP && SP.removeItem;
  /* Some tablets (kids' modes, blocked cookies, old private tabs) refuse to save anything.
     Then players live in memory for this visit so the arcade still opens. A device that
     already has players is left alone: a full disk must not hide them. */
  var MEM = null;
  try { rawSet.call(LS, 'ca.probe', '1'); rawDel.call(LS, 'ca.probe'); }
  catch (e) {
    var had = null; try { had = rawGet.call(LS, 'ca.profiles'); } catch (e2) {}
    if (!had) { MEM = {}; LS = null; }
  }
  function get(k) { if (MEM) return k in MEM ? MEM[k] : null; try { return rawGet.call(LS, k); } catch (e) { return null; } }
  function set(k, v) { if (MEM) { MEM[k] = String(v); return true; } try { rawSet.call(LS, k, v); return true; } catch (e) { return false; } }
  function del(k) { if (MEM) { delete MEM[k]; return; } try { rawDel.call(LS, k); } catch (e) {} }
  function json(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
  function put(k, v) { return set(k, JSON.stringify(v)); }
  function allKeys() { if (MEM) return Object.keys(MEM); var out = []; try { for (var i = 0; i < LS.length; i++) out.push(LS.key(i)); } catch (e) {} return out; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function day(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ss(k, v) { if (MEM) { if (v === undefined) return get(k); if (v === null) del(k); else set(k, v); return; } try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }

  /* Every game on the site. kind: learn or fun. computer: true = no touch controls. When you add a game, add it here
     and give its page the profiles script tag (see README). */
  var GAMES = {
    'times-trails':   { title: 'Times Trails',   kind: 'learn', subject: 'Math',
                        save: ['times-trails-v1'] },
    'sum-speedway':   { title: 'Sum Speedway',   kind: 'learn', subject: 'Math',
                        save: ['sum-speedway-v1'] },
    'decimal-depths': { title: 'Decimal Depths', kind: 'learn', subject: 'Math',
                        save: ['decimal-depths-v1'] },
    'frontier-fort':  { title: 'Frontier Fort',  kind: 'learn', subject: 'Math',
                        save: ['frontier-fort-v1'] },
    'sky-couriers':   { title: 'Sky Couriers',   kind: 'learn', subject: 'Math',
                        save: ['sky-couriers-v1'] },
    'maple-run':      { title: 'Maple Run',      kind: 'learn', subject: 'Math',
                        save: ['maplerun.v1'] },
    'lily-leap':      { title: 'Lily Leap',      kind: 'learn', subject: 'Math',
                        save: ['lilyleap.v1'] },
    'slime-patrol':   { title: 'Slime Patrol',   kind: 'learn', subject: 'Math',
                        save: ['slimepatrol.v1'] },
    'critter-cafe':   { title: 'Critter Café',   kind: 'learn', subject: 'Math',
                        save: ['crittercafe.v1'] },
    'runewright':     { title: 'Runewright',     kind: 'learn', subject: 'Math',
                        save: ['runewright_v1', 'runewright_audio'] },
    'postcard-rover': { title: 'Postcard Rover', kind: 'learn', subject: 'Geography',
                        save: ['postcardRover.v1'] },
    'timekeepers':    { title: 'Timekeepers',    kind: 'learn', subject: 'History',
                        save: ['timekeepers.v1'] },
    'paw-studio':     { title: 'Paw Studio',     kind: 'learn', subject: 'Grammar',
                        save: ['pawstudio.v1'] },
    'jumble-jar':     { title: 'Jumble Jar',     kind: 'learn', subject: 'Reading',
                        save: ['jj-save'] },
    'word-den':       { title: 'Word Den',       kind: 'learn', subject: 'Reading',
                        save: ['wordden'] },
    'inkwood':        { title: 'Inkwood',        kind: 'learn', subject: 'Art and printing',
                        save: ['inkwood.v1'], idb: ['inkwood-art'] },
    'what-if-lab':    { title: 'What-If Lab',    kind: 'learn', subject: 'Science',
                        save: ['whatif.sum', 'whatif.dares', 'whatif.hole', 'whatif.shoot', 'whatif.light', 'whatif.smash', 'whatif.quake', 'whatif.qlayout', 'whatif.layout', 'whatif.sound', 'whatif.nerd'] },
    'counterweight':  { title: 'Counterweight',  kind: 'learn', subject: 'Science',
                        save: ['counterweight.v1'] },
    'gear-jammer':    { title: 'Gear Jammer Truck School', kind: 'learn', subject: 'Driving',
                        save: ['gearjammer.v1'] },
    'foxhole':        { title: 'Foxhole',        kind: 'fun', subject: 'Just for fun',
                        save: ['foxhole.v1', 'foxhole.settings'] },
    'caravan-kings':  { title: 'Caravan Kings',  kind: 'fun', subject: 'Just for fun',
                        save: ['caravan-kings.v1'] },
    'merryfield':     { title: 'Merryfield',     kind: 'fun', subject: 'Just for fun',
                        save: ['merryfield.v1'], savePrefix: 'merryfield.park:' },
    'wildworks':      { title: 'Wildworks',      kind: 'fun', subject: 'Just for fun',
                        save: ['wildworks.v1'] },
    'black-land':     { title: 'Black Land',     kind: 'fun', subject: 'Just for fun',
                        save: ['blackland-sum', 'blackland-1', 'blackland-2', 'blackland-3', 'blackland-4', 'blackland-5', 'blackland-6'] },
    'reef-riot':      { title: 'Reef Riot',      kind: 'fun', subject: 'Just for fun',
                        save: ['reef-riot.v1'] },
    'ironvale':       { title: 'Ironvale', computer: true,       kind: 'fun', subject: 'Just for fun',
                        save: ['ironvale-save-v3', 'ironvale-save-v2', 'ironvale-save-v1', 'ironvale-gfx', 'ironvale-hint'] },
    'hungry-corners': { title: 'Hungry Corners', kind: 'fun', subject: 'Just for fun',
                        save: ['hungry-corners.v1'] },
    'dispatch-dynasty': { title: 'Dispatch Dynasty', kind: 'fun', subject: 'Just for fun',
                        save: ['dispatchdynasty.v1'] },
    'homestead-dynasty': { title: 'Homestead Dynasty', kind: 'fun', subject: 'Just for fun',
                        save: ['hd-profiles', 'hd-tags', 'hn-phone'], savePrefix: 'hd-save:' },
    'crowley-gt':     { title: 'Crowley GT', computer: true,     kind: 'fun', subject: 'Just for fun',
                        save: ['crowleygt.v1', 'crowleygt.opt', 'crowleygt.quick'] },
    'full-send':      { title: 'Full Send', computer: true,      kind: 'fun', subject: 'Just for fun',
                        save: [], savePrefix: 'fullsend.' },
    'smash-summit':   { title: 'Smash Summit', computer: true, kind: 'fun', subject: 'Just for fun',
                        save: ['smash-summit.v1', 'smash-summit.cup'] },
    'smash-stars':    { title: 'Smash Stars',    kind: 'fun', subject: 'Just for fun',
                        save: ['smash-stars.v1'] },
    'nitro-united':   { title: 'Nitro United',   kind: 'fun', subject: 'Just for fun',
                        save: ['nitro-united.v1'] },
    'wheels-up':      { title: 'Wheels Up',      kind: 'fun', subject: 'Just for fun',
                        save: ['wheelsup.best', 'wheelsup.opt', 'wheelsup.ctl', 'wheelsup.perf'] },
    'drop-zone':      { title: 'Drop Zone', computer: true,      kind: 'fun', subject: 'Mature',
                        save: [] },
    'invasion-run':   { title: 'Invasion Run', computer: true,   kind: 'fun', subject: 'Mature',
                        save: [] },
    'whiteout-station': { title: 'Whiteout Station', computer: true, kind: 'fun', subject: 'Mature',
                        save: ['whiteout-station.v1'] },
    'cold-front':     { title: 'Cold Front', computer: true,     kind: 'fun', subject: 'Mature',
                        save: ['cold-front.v1'] },
    'gunsmith-frontier': { title: 'Gunsmith Frontier', kind: 'fun', subject: 'Mature',
                        save: ['gunsmith-frontier-1', 'gunsmith-frontier-old'] },
    'wyrmwall':       { title: 'Wyrmwall', computer: true, kind: 'fun', subject: 'Mature',
                        save: ['wyrmwall.v1'] },
    'mochi-life':     { title: 'Mochi Life',     kind: 'fun', subject: 'Just for fun',
                        save: ['mochiLife'] },
    'pawprint':       { title: 'Pawprint',       kind: 'fun', subject: 'Just for fun',
                        save: ['pawprint-v1'], idb: ['pawprint-photos'] }
  };

  var PK = 'ca.profiles';
  function data() { var d = json(PK, null); if (!d || !Array.isArray(d.list)) d = { list: [] }; return d; }
  function prefix(id) { return 'ca.p.' + id + '.'; }
  function statsKey(id) { return 'ca.stats.' + id; }
  function legacyKeys() {
    var known = {};
    Object.keys(GAMES).forEach(function (g) { GAMES[g].save.forEach(function (k) { known[k] = 1; }); });
    return allKeys().filter(function (k) { return known[k]; });
  }
  function idbName(name, prof) {
    if (typeof name !== 'string' || name.indexOf('ca.') === 0 || !prof) return name;
    return prof.legacy ? name : name + '@' + prof.id;
  }

  var CA = window.CA = {
    GAMES: GAMES,
    noSave: !!MEM,   /* true when this browser won't let the site save */
    day: day,
    raw: { get: get, set: set, del: del, json: json, put: put, keys: allKeys },
    list: function () { return data().list; },
    get: function (id) { return data().list.filter(function (p) { return p.id === id; })[0] || null; },
    activeId: function () { var id = ss('ca.active'); return id && CA.get(id) ? id : null; },
    active: function () { var id = CA.activeId(); return id ? CA.get(id) : null; },
    lastId: function () { return data().last || null; },
    setActive: function (id) { ss('ca.active', id); var d = data(); d.last = id; put(PK, d); },
    clearActive: function () { ss('ca.active', null); },
    hasLegacy: function () { return legacyKeys().length > 0; },
    create: function (o) {
      var d = data();
      var p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                name: String(o.name || 'Player').slice(0, 14), emoji: o.emoji || '🙂', color: o.color || '#d9822b',
                created: Date.now() };
      if (!d.list.length && !d.migrated) {
        /* first player gets whatever was already saved on this computer */
        legacyKeys().forEach(function (k) { if (get(prefix(p.id) + k) == null) set(prefix(p.id) + k, get(k)); del(k); });
        p.legacy = true; d.migrated = true;
      }
      d.list.push(p); put(PK, d); return p;
    },
    update: function (id, patch) {
      var d = data();
      d.list = d.list.map(function (p) {
        if (p.id !== id) return p;
        ['name', 'emoji', 'color'].forEach(function (k) { if (patch[k] != null) p[k] = k === 'name' ? String(patch[k]).slice(0, 14) : patch[k]; });
        return p;
      });
      put(PK, d);
    },
    remove: function (id) {
      var prof = CA.get(id), d = data();
      allKeys().forEach(function (k) { if (k.indexOf(prefix(id)) === 0) del(k); });
      del(statsKey(id));
      if (prof && window.indexedDB) Object.keys(GAMES).forEach(function (g) {
        (GAMES[g].idb || []).forEach(function (n) { try { indexedDB.deleteDatabase(idbName(n, prof)); } catch (e) {} });
      });
      d.list = d.list.filter(function (p) { return p.id !== id; });
      if (d.last === id) d.last = null;
      put(PK, d);
      if (ss('ca.active') === id) CA.clearActive();
    },
    /* wipe one game's saves and stats for one player */
    resetGame: function (id, gid) {
      var g = GAMES[gid], prof = CA.get(id); if (!g || !prof) return;
      g.save.forEach(function (k) { del(prefix(id) + k); });
      /* games with one key per save slot list the start of those keys in savePrefix */
      if (g.savePrefix) allKeys().forEach(function (k) { if (k.indexOf(prefix(id) + g.savePrefix) === 0) del(k); });
      if (window.indexedDB) (g.idb || []).forEach(function (n) { try { indexedDB.deleteDatabase(idbName(n, prof)); } catch (e) {} });
      var st = CA.stats(id); delete st.games[gid]; put(statsKey(id), st);
    },
    readSave: function (id, key) { return json(prefix(id) + key, null); },
    stats: function (id) { var s = json(statsKey(id), null); if (!s || typeof s !== 'object') s = {}; if (!s.games) s.games = {}; return s; },
    answer: function () {},   /* replaced in game pages */
    game: null
  };

  /* ---------------- game pages ---------------- */
  var me = document.currentScript;
  var gid = me && me.getAttribute('data-game');
  var home = ((me && me.getAttribute('src')) || '').replace(/profiles\.js.*$/, '') || (gid ? '../' : './');

  /* ---------------- "why didn't it open?" ----------------
     Watches a game while it starts. If it can't run, says why in plain words, with a line
     the player can send to Noah. Keep this file old-browser safe (no arrows, let, const or ?.),
     because it has to work on exactly the tablets where the games don't. */
  function device() {
    var u = navigator.userAgent || '', m, dev, br;
    if (/iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) dev = 'iPad';
    else if (/iPhone|iPod/.test(u)) dev = 'iPhone';
    else if (/Silk|\bKF[A-Z]{2,}/.test(u)) dev = 'Fire tablet';
    else if ((m = /Android ([\d.]+)/.exec(u))) dev = (/Mobile/.test(u) ? 'Android phone ' : 'Android tablet ') + m[1];
    else if (/CrOS/.test(u)) dev = 'Chromebook';
    else if (/Windows/.test(u)) dev = 'Windows';
    else if (/Macintosh/.test(u)) dev = 'Mac';
    else dev = 'Unknown device';
    if ((m = /OS (\d+[_\d]*) like Mac/.exec(u))) dev += ' iOS ' + m[1].replace(/_/g, '.');
    if ((m = /(FBAN|FBAV|Instagram|Messenger)/.exec(u))) br = 'browser inside another app';
    else if ((m = /(Silk|Edg|SamsungBrowser|CriOS|FxiOS|Firefox)\/(\d+)/.exec(u)) || (m = /(Chrome)\/(\d+)/.exec(u))) br = m[1] + ' ' + m[2];
    else if ((m = /Version\/([\d.]+).*Safari/.exec(u))) br = 'Safari ' + m[1];
    else br = 'unknown browser';
    return dev + ', ' + br;
  }
  var failBox = null;
  function showFail(o) {   /* o: title, why, fix, code, soft (true = "Try anyway" is offered) */
    if (failBox) { if (failBox.soft && !o.soft) { failBox.el.parentNode.removeChild(failBox.el); failBox = null; } else return; }
    function put(tag, css, text, to) { var e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; if (to) to.appendChild(e); return e; }
    var F = '"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif';
    var w = put('div', 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483647;background:rgba(20,23,27,.93);overflow:auto;padding:24px 14px;text-align:center;cursor:auto;touch-action:auto;-webkit-user-select:text;user-select:text');
    w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-label', o.title);
    var b = put('div', 'display:inline-block;box-sizing:border-box;width:100%;max-width:480px;margin:6vh auto 0;padding:26px 22px 22px;border-radius:14px;border:1px solid #6b737c;text-align:left;color:#1b1f24;font:16px/1.5 ' + F +
      ';background:#d5d9de;background:linear-gradient(180deg,#f3f5f7,#c9ced4 60%,#b4bac1);box-shadow:0 10px 30px rgba(0,0,0,.5)', '', w);
    put('div', 'font:900 23px/1.25 ' + F + ';color:#2c3238;margin:0 0 12px', o.title, b);
    put('div', 'margin:0 0 12px', o.why, b);
    put('div', 'font-weight:800;margin:0 0 2px', 'What to do', b);
    put('div', 'margin:0 0 16px', o.fix, b);
    put('div', 'font-size:13px;line-height:1.45;color:#3a4149;background:rgba(255,255,255,.55);border-radius:8px;padding:8px 10px;margin:0 0 16px;word-wrap:break-word;overflow-wrap:anywhere',
      'Still stuck? Send Noah this: ' + (GAMES[gid] ? GAMES[gid].title : 'Arcade') + ' / ' + device() + ' / ' + o.code, b);
    var bt = 'display:inline-block;font:700 15px ' + F + ';padding:11px 16px;margin:0 8px 8px 0;border-radius:10px;border:1px solid #6b737c;text-decoration:none;cursor:pointer;';
    var a = put('a', bt + 'background:#c2701f;border-color:#7d4410;color:#fff', gid ? 'Back to the arcade' : 'Reload', b);
    a.href = gid ? home + 'index.html' : location.pathname;
    if (gid || o.soft) {
      var t = put('button', bt + 'background:#eef1f4;color:#2f353c', o.soft ? 'Try anyway' : 'Try again', b);
      t.onclick = function () { if (o.soft) { w.parentNode.removeChild(w); failBox = null; } else location.reload(); };
    }
    /* games listen for taps and keys on the whole window; keep them away from the message */
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'keydown', 'wheel'].forEach(function (ev) { w.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    failBox = { el: w, soft: !!o.soft };
    (document.body || document.documentElement).appendChild(w);
  }
  CA.showFail = showFail; CA.device = device;

  function watchStart() {
    var T = GAMES[gid] ? GAMES[gid].title : 'This game', up = false, old = false;
    var UPDATE = 'Update this device (Settings, then Software Update), or update its browser. If there are no more updates for it, use a newer tablet or a computer.';
    addEventListener('error', function (e) {
      var el = e.target, msg = String(e.message || '');
      if (el && el !== window && el.tagName === 'SCRIPT') {
        showFail({ title: T + " didn't finish downloading", code: 'missing file ' + String(el.src).split('/').pop().split('?')[0],
          why: 'Part of the game never arrived. The internet connection dropped, or a filter on this device or network (parental controls, school Wi-Fi, an ad blocker) blocked it.',
          fix: 'Check the Wi-Fi and try again. If it happens every time, ask a parent to allow ' + String(el.src).split('/')[2] + '.' });
      } else if (/SyntaxError|Unexpected token|Unexpected identifier/.test(msg)) {
        old = true;
        showFail({ title: 'This browser is too old for ' + T, code: msg.slice(0, 120), why: "The game uses features this device's browser doesn't have, so it can't start.", fix: UPDATE + ' Older games in the arcade may still work here.' });
      } else if (!up && msg && !/ResizeObserver|^Script error/.test(msg)) {
        showFail({ title: T + " couldn't start", code: msg.slice(0, 160), soft: true, why: 'Something in the game broke while it was opening.', fix: 'Try again. If it keeps happening, send Noah the line below so he can fix it.' });
      }
    }, true);

    /* If this same game was still opening when the page last died, the device most likely ran out of memory. */
    var K = 'ca.opening', crashed = ss(K) === gid;
    ss(K, gid);
    addEventListener('pagehide', function () { ss(K, null); });

    addEventListener('load', function () {
      setTimeout(function () { up = true; }, 1500);
      setTimeout(function () { ss(K, null); }, 20000);
      if (failBox) return;
      var src = '', i, S = document.scripts;
      for (i = 0; i < S.length; i++) src += S[i].src ? ' src:' + S[i].src : S[i].text;
      if (window.THREE || /WebGLRenderer|src:\S*(three|wheels-up)/.test(src)) {
        var gl = null;
        try { var c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'); } catch (e) {}
        if (!gl) return showFail({ title: "This device can't show 3D games", code: 'no WebGL', why: T + ' is drawn in 3D, and 3D graphics are turned off or missing in this browser.',
          fix: 'Try the Chrome, Edge or Safari app, or update this device. On a computer, turn on "graphics acceleration" in the browser settings.' });
        var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      }
      if (!window.PointerEvent && /pointerdown/.test(src))
        return showFail({ title: 'This browser is too old for ' + T, code: 'no PointerEvent', soft: true, why: "The game may open, but it won't feel your taps.", fix: UPDATE });
      if (crashed)
        return showFail({ title: T + ' closed by itself', code: 'closed while opening', soft: true, why: 'It shut down while it was opening last time. That usually means this device ran out of memory.',
          fix: 'Close other apps and browser tabs, then try again. If it keeps closing, this device is probably too small for this game.' });
      if (GAMES[gid] && GAMES[gid].computer && window.matchMedia && matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches)
        showFail({ title: T + ' needs a computer', code: 'touch screen only', soft: true, why: "It's played with a keyboard and mouse, a controller or a wheel, and there are no touch buttons.", fix: 'Open the arcade on a computer to play it. If you have a keyboard or controller connected here, try anyway.' });
    });
  }

  if (gid && (!LS || !SP)) watchStart();
  if (!gid || !LS || !SP) return;
  CA.game = gid;
  var prof = CA.active();
  if (!prof) {
    /* nobody picked: keep any save attempts away from real data, then go pick */
    prof = { id: '_none' };
    try { document.documentElement.style.visibility = 'hidden'; } catch (e) {}
    location.replace(home + 'index.html?play=' + encodeURIComponent(gid));
  }
  var PFX = prefix(prof.id);
  var LOCAL = LS;
  function mapKey(st, k) { return st === LOCAL && typeof k === 'string' && k.indexOf('ca.') !== 0 ? PFX + k : k; }
  SP.getItem = function (k) { return rawGet.call(this, mapKey(this, k)); };
  SP.setItem = function (k, v) { return rawSet.call(this, mapKey(this, k), v); };
  SP.removeItem = function (k) { return rawDel.call(this, mapKey(this, k)); };
  if (window.IDBFactory) {
    var IP = IDBFactory.prototype, rawOpen = IP.open, rawDelDb = IP.deleteDatabase;
    IP.open = function (n) { var a = [].slice.call(arguments); a[0] = idbName(n, prof); return rawOpen.apply(this, a); };
    IP.deleteDatabase = function (n) { var a = [].slice.call(arguments); a[0] = idbName(n, prof); return rawDelDb.apply(this, a); };
  }
  if (prof.id === '_none') return;
  watchStart();

  /* stats: read-modify-write each time so two open tabs don't clobber each other */
  function withStats(fn) {
    var s = CA.stats(prof.id), g = s.games[gid] || (s.games[gid] = { secs: 0, sessions: 0, days: {}, ans: {}, ad: {}, miss: [] });
    g.days = g.days || {}; g.ans = g.ans || {}; g.ad = g.ad || {}; g.miss = g.miss || [];
    fn(g); put(statsKey(prof.id), s);
  }
  var started = false;
  function startSession() {
    if (started) return; started = true;
    withStats(function (g) { g.sessions++; g.first = g.first || Date.now(); g.last = Date.now(); });
  }
  CA.answer = function (skill, ok, detail) {
    try {
      startSession();
      var d = day(); skill = String(skill || 'General').slice(0, 60);
      withStats(function (g) {
        var a = g.ans[skill] || (g.ans[skill] = { r: 0, w: 0 });
        var ad = g.ad[d] || (g.ad[d] = { r: 0, w: 0 });
        var sd = a.d || (a.d = {}); var sdd = sd[d] || (sd[d] = [0, 0]);
        if (ok) { a.r++; ad.r++; sdd[0]++; } else {
          a.w++; ad.w++; sdd[1]++;
          g.miss.unshift({ t: Date.now(), s: skill, d: detail == null ? '' : String(detail).replace(/<[^>]*>/g, '').slice(0, 120) });
          if (g.miss.length > 30) g.miss.length = 30;
        }
        g.last = Date.now();
      });
    } catch (e) {}
  };

  /* active time: counts 5-second ticks while the page is visible and someone has
     touched the mouse, keys or screen in the last 90 seconds */
  var lastInput = Date.now(), TICK = 5;
  function poke() { lastInput = Date.now(); }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'mousemove'].forEach(function (ev) {
    addEventListener(ev, poke, { passive: true, capture: true });
  });
  setInterval(function () {
    if (document.visibilityState !== 'visible' || Date.now() - lastInput > 90000) return;
    startSession();
    var d = day();
    withStats(function (g) { g.secs += TICK; g.days[d] = (g.days[d] || 0) + TICK; g.last = Date.now(); });
  }, TICK * 1000);

  /* "Arcade" button for games whose own menu has none. MENU says where it goes:
     [selector, 'before' it | 'end' of it | 'corner' of the box it is in]. It lives inside the menu, so it hides with it.
     A game that has its own arcade button stays off this list. */
  var MENU = {
    'critter-cafe': ['header.top h1', 'before'], 'lily-leap': ['header.top h1', 'before'], 'maple-run': ['header.top h1', 'before'],
    'slime-patrol': ['header.top h1', 'before'], 'word-den': ['header.top h1', 'before'], 'jumble-jar': ['#game', 'end'],
    'postcard-rover': ['header.top h1', 'before'], 'paw-studio': ['header.top > *', 'before'],
    'decimal-depths': ['.tgu', 'end'], 'frontier-fort': ['.tgu', 'end'], 'sky-couriers': ['.tgu', 'end'],
    'sum-speedway': ['.screen #play', 'corner'], 'times-trails': ['.screen #play', 'corner'],
    'runewright': ['#title', 'end'], 'ironvale': ['#title .menu', 'end']
  };
  function arcadeButton() {
    var m = MENU[gid]; if (!m) return;
    setInterval(function () {
      var el = document.querySelector(m[0]); if (!el) return;
      var box = m[1] === 'end' ? el : el.parentNode;
      if (box.querySelector('[data-arcade]')) return;
      var a = document.createElement('a'), g = GAMES[gid] || {};
      a.setAttribute('data-arcade', ''); a.href = '../index.html' + (g.kind === 'fun' || g.kind === 'mature' ? '#' + g.kind : '');
      a.textContent = '\u2190 Arcade'; a.setAttribute('aria-label', 'Back to the arcade');
      a.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;align-self:center;justify-self:center;box-sizing:border-box;min-height:40px;margin:4px 8px 4px 0;padding:4px 14px;' +
        'font:700 16px "Segoe UI",system-ui,Arial,sans-serif;letter-spacing:0;text-transform:none;text-decoration:none;text-shadow:none;white-space:nowrap;flex:none;' +
        'color:#23272d;background:#fff;border:2px solid #23272d;border-radius:99px;cursor:pointer;pointer-events:auto';
      ['pointerdown', 'mousedown', 'click', 'keydown'].forEach(function (ev) { a.addEventListener(ev, function (e) { e.stopPropagation(); }); });
      if (m[1] === 'corner') a.style.cssText += ';position:absolute;left:14px;top:14px;z-index:5;margin:0';
      if (m[1] === 'before') box.insertBefore(a, el); else box.appendChild(a);
    }, 500);
  }
  if (document.body) arcadeButton(); else addEventListener('DOMContentLoaded', arcadeButton);

  /* short "Playing as" tag so kids can see whose game this is */
  function tag() {
    var t = document.createElement('div');
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
      'font:700 14px "Segoe UI",system-ui,Arial,sans-serif;color:#fff;padding:7px 14px 7px 8px;border-radius:99px;' +
      'background:rgba(30,34,40,.88);box-shadow:0 4px 14px rgba(0,0,0,.35);display:flex;align-items:center;gap:8px;' +
      'transition:opacity .6s ease;opacity:1';
    var b = document.createElement('span');
    b.style.cssText = 'width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:15px;background:' + (prof.color || '#d9822b');
    b.textContent = prof.emoji || '🙂';
    var n = document.createElement('span'); n.textContent = 'Playing as ' + prof.name;
    t.appendChild(b); t.appendChild(n); document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; }, 2600);
    setTimeout(function () { t.remove(); }, 3400);
  }
  if (document.body) tag(); else addEventListener('DOMContentLoaded', tag);
})();
