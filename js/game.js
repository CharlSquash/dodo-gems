/* Screen, input and animation. The rules live in engine.js; this acts out the steps it returns. */
(function () {
  'use strict';
  var N = Engine.N, CELL = 129, OFF = 68, SIZE = N * CELL + OFF * 2, GOAL = 8000, GEM = 132, sharp = Math.min(window.innerWidth / 1920, window.innerHeight / 1080) * (window.devicePixelRatio || 1) > 1.3, FRAMES = 20;
  var COL = ['#ff2d55', '#ff9a1f', '#ffe14a', '#2fe36a', '#3d8bff', '#c04dff', '#eaf4ff', '#ff7de0'];
  var CALLS = [null, null, null, ['Good!', 'good', ''], ['Excellent!', 'excellent', ''], ['Awesome!', 'awesome', 't2'], ['Spectacular!', 'spectacular', 't2'], ['Extraordinary!', 'extraordinary', 't3'], ['Unbelievable!', 'unbelievable', 't3']];
  var PLACES = Scene.PLACES, START_TIP = 'Swap two neighbours to line up three.', ZEN_TIP = START_TIP + ' Zen never ends, so take your time.', FLY_TIP = 'Match the butterflies before they fly off the top.';
  var TEACH = { flame: 'Flame gem: match it to blow up the gems around it.', star: 'Star gem: match it to clear its row and column.', prism: 'Prism: swap it with any gem to clear all of that colour.' };
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), board = $('board'), g = board.getContext('2d'), wrap = $('boardWrap');
  var engine = new Engine({ goal: GOAL }), store = load(), players = new Players(store);
  var gems = new Image(), white = [], glow = [], spark, wings = [];
  var sprites = {}, parts = [], rings = [], beams = [], pops = [], flyers = [], timers = [], tweens = [];
  var mode = 'title', busy = false, sel = null, hover = null, down = null, queued = null, hint = null, idle = 0, shake = 0, now = 0, dirty = true, shown = 0, taught = {}, fireworks = 0, tipLeft = 0, target = 0, bestWas = 0;
  var scale = 1, quality = store.quality, slow = 0, slowFor = 0, tick = 0;

  function load() { var d = { music: true, sfx: true, voice: true, best: 0, game: null, quality: 1, players: null, who: null, scores: null, flyScores: null }, k; try { var o = JSON.parse(localStorage.getItem('dodoGems') || localStorage.getItem('crownJewels2')) || {}; for (k in d) if (o[k] !== undefined) d[k] = o[k]; } catch (e) {} d.best = +d.best || 0; d.quality = Math.max(.4, Math.min(1, +d.quality || 1)); return d; }
  function persist() { try { localStorage.setItem('dodoGems', JSON.stringify(store)); } catch (e) {} }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','); }
  function after(t, f) { timers.push({ t: now + t, f: f }); }
  function tween(o, to, t, ease, done) { var from = {}, k; for (k in to) from[k] = o[k]; tweens.push({ o: o, from: from, to: to, s: now, t: t, ease: ease || out, done: done }); }
  function out(t) { return 1 - (1 - t) * (1 - t); }
  function inn(t) { return t * t; }
  function back(t) { var s = 1.9; t -= 1; return t * t * ((s + 1) * t + s) + 1; }
  function X(c) { return OFF + (c + .5) * CELL; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- prepared pictures ---------- */
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function prepare() {
    var i, c, x, r;
    for (i = 0; i < 8; i++) {
      c = canvas(GEM, GEM); x = c.getContext('2d'); x.drawImage(gems, 0, i * GEM, GEM, GEM, 0, 0, GEM, GEM);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, GEM, GEM); white.push(c);
      c = canvas(128, 128); x = c.getContext('2d'); r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, COL[i]); r.addColorStop(.35, COL[i]); r.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = .85; x.fillStyle = r; x.fillRect(0, 0, 128, 128); glow.push(c); if (i < 7) wings.push(wing(COL[i]));
    }
    spark = canvas(96, 96); x = spark.getContext('2d'); x.translate(48, 48); x.fillStyle = '#fff'; x.beginPath();
    for (i = 0; i < 8; i++) { r = i % 2 ? 5 : 46; x.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } x.closePath(); x.fill();
  }
  // A right wing, its root at the left edge; the left one is this mirrored.
  function wing(col) {
    var c = canvas(110, 180), x = c.getContext('2d');
    x.beginPath(); x.moveTo(4, 92); x.bezierCurveTo(10, 30, 62, -4, 96, 12); x.bezierCurveTo(112, 40, 92, 84, 52, 94); x.bezierCurveTo(88, 100, 92, 146, 68, 168); x.bezierCurveTo(38, 176, 10, 140, 4, 92); x.closePath();
    x.fillStyle = '#fff3d6'; x.fill(); x.save(); x.clip(); x.translate(50, 90); x.scale(.8, .84); x.translate(-50, -90); x.fillStyle = col; x.fill(); x.restore();
    x.lineWidth = 5; x.strokeStyle = '#2a1b3a'; x.stroke(); x.fillStyle = '#fff3d6';
    [[74, 34, 9], [56, 56, 6], [60, 140, 7]].forEach(function (d) { x.beginPath(); x.arc(d[0], d[1], d[2], 0, 7); x.fill(); });
    return c;
  }
  function paintBoard() {
    var x = $('boardBg').getContext('2d'), r, c, s = N * CELL; if (sharp) { $('boardBg').width = $('boardBg').height = SIZE * 2; x.scale(2, 2); }
    x.fillStyle = 'rgba(16,6,34,.35)'; x.fillRect(OFF - 12, OFF - 6, s + 28, s + 28);
    x.fillStyle = '#fff3d6'; x.fillRect(OFF - 14, OFF - 14, s + 28, s + 28);
    x.fillStyle = '#e2543c'; x.fillRect(OFF - 6, OFF - 6, s + 12, s + 12);
    x.fillStyle = '#1a1436'; x.fillRect(OFF - 3, OFF - 3, s + 6, s + 6);
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) { x.fillStyle = (r + c) % 2 ? '#241c49' : '#2d2458'; x.fillRect(OFF + c * CELL, OFF + r * CELL, CELL, CELL); }
  }
  function paintPath() {
    var x = $('path').getContext('2d'), i, a;
    x.clearRect(0, 0, 920, 520); x.fillStyle = '#fff3d6';
    for (i = 0; i <= 24; i++) { a = Math.PI * (1 - i / 24); x.globalAlpha = i % 6 ? .6 : .95; x.beginPath(); x.arc(460 + Math.cos(a) * Scene.RX, 490 - Math.sin(a) * Scene.RY, i % 6 ? 5 : 9, 0, 7); x.fill(); }
  }
  /* The level bar is the day itself: the sun's place on its path and the light on the island. */
  var skies = document.querySelectorAll('.sky'), STOPS = [0, .25, .52, .82, 1], LAP = 1.15;
  // In Zen the days follow each other: from 1 to LAP night fades into sunrise while the sun crosses back below the horizon.
  function setDay(p) {
    if (p > 1) return dawn((p - 1) / (LAP - 1));
    var i = 0, k; while (i < 3 && p >= STOPS[i + 1]) i++;
    var f = Math.max(0, Math.min(1, (p - STOPS[i]) / (STOPS[i + 1] - STOPS[i])));
    for (k = 0; k < 5; k++) { skies[k].style.display = k === i || (k === i + 1 && f > .01) ? 'block' : 'none'; skies[k].style.opacity = k === i + 1 ? f : 1; }
    putSun(Math.max(.035, Math.min(1.03, p)));
  }
  function dawn(f) {
    for (var k = 0; k < 5; k++) { skies[k].style.display = k % 4 ? 'none' : 'block'; skies[k].style.opacity = k ? 1 - f : 1; }
    putSun(f < .5 ? 1.03 + f * .2 : .035 - (1 - f) * .3);
  }
  function putSun(p) {
    var a = Math.PI * (1 - p);
    $('sun').style.transform = 'translate(' + (Scene.CX + Math.cos(a) * Scene.RX) + 'px,' + (Scene.HORIZON - Math.sin(a) * Scene.RY) + 'px)';
  }
  var dayShown = 0, scenery = -1;

  /* ---------- layout ---------- */
  // The stage is always at least 1920x1080 units and stretches to fill whatever window the TV browser gives us:
  // scenery covers it, the scores hug the left and the board hugs the right.
  // An upright phone or tablet gets its own arrangement (body.tall); a phone on its side keeps the TV one with
  // bigger text and buttons (body.small). Their cards are centred by the stylesheet.
  var view = Scene.WIDE;
  function resize() {
    var e = document.documentElement, w = e.clientWidth, h = e.clientHeight, tall = h > w; if (!w || !h) return;
    scale = tall ? Math.min(w / 1080, h / 1860) : Math.min(w / 1920, h / 1080);
    var small = !tall && scale < .45;
    size = tall ? 'tall' : small ? 'small' : ''; bodyClass();
    ['hud', 'tip', 'title', 'menu', 'over', 'won', 'who', 'edit', 'scores', 'places', 'dodo'].forEach(function (id) { var s = $(id).style; s.left = s.top = s.bottom = s.height = ''; });
    if (tall) layTall(w / scale, h / scale); else layWide(w, h, small);
    sizeBoard();
  }
  var size = '', touched = false;
  function bodyClass() { document.body.className = size + (touched ? ' touch' : ''); }
  function look(v, ry, wide) {
    if (v.w === view.w && v.h === view.h && v.y === view.y) return;
    view = v; Scene.RY = ry; paintPath();
    each('.sky', function (c) { c.style.left = v.x + 'px'; c.style.top = v.y + 'px'; c.style.width = v.w + 'px'; c.style.height = v.h + 'px'; c.width = wide; c.height = Math.round(wide * v.h / v.w); });
    var i = scenery; scenery = -1; if (i >= 0) { setPlace(i); setDay(dayShown % LAP); }
  }
  // Sun and mountain on top, the board on the water, buttons at the bottom.
  function layTall(W, H) {
    var top = H - 1262 - Math.max(0, H - 1920) * .4, hy = top - 50, k = Math.min(W / 900, hy / 435), v = { w: W / k, h: H / k, y: Scene.HORIZON - hy / k };
    v.x = Math.max(0, Scene.CX - v.w / 2);
    stage.style.width = W + 'px'; stage.style.height = H + 'px'; stage.style.transform = 'scale(' + scale + ')';
    look(v, Math.min(452, (hy - 90) / k), Math.min(1080, Math.round(W * scale * (window.devicePixelRatio || 1))));
    $('world').style.transform = 'translate(' + -v.x * k + 'px,' + (hy - Scene.HORIZON * k) + 'px) scale(' + k + ')';
    wrap.style.left = (W - SIZE) / 2 + 'px'; wrap.style.top = top - OFF + 'px';
    $('hud').style.height = H - 64 + 'px'; $('tip').style.bottom = H - 40 - top + 34 + 'px'; $('won').style.top = Math.max(50, (H - 1250) / 2) + 'px';
  }
  function layWide(w, h, small) {
    var W = w / scale, H = h / scale, k = Math.max(W / 1920, H / 1080), top = (H - 1080) / 2;
    function put(id, l, t) { $(id).style.left = l + 'px'; $(id).style.top = t + 'px'; }
    stage.style.width = W + 'px'; stage.style.height = H + 'px'; stage.style.transform = 'scale(' + scale + ')';
    $('world').style.transform = 'translate(0,' + Math.max(H - 1080 * k, Math.min(0, top + Scene.HORIZON * (1 - k))) + 'px) scale(' + k + ')';
    look(Scene.WIDE, 452, sharp ? 2560 : 1920);
    put('hud', 84, top + 66); put('title', W - (small ? 1330 : 960), top + (small ? 40 : 150)); put('boardWrap', W - 24 - N * CELL - OFF, top + 24 - OFF);
    put('dodo', 606, top + 822); put('won', (W - 1540) / 2, top + 160);
    if (small) return;
    put('menu', (W - 800) / 2, top + 90); put('over', (W - 800) / 2, top + 260);
    put('who', (W - 800) / 2, top + 90); put('edit', (W - 1000) / 2, top + 130); put('scores', (W - 1100) / 2, top + 90); put('places', (W - 1100) / 2, top + 200);
  }
  function sizeBoard() { var s = Math.round(SIZE * Math.min(2, scale * Math.min(scale < .45 ? 3 : 2, window.devicePixelRatio || 1)) * quality); if (board.width !== s) { board.width = board.height = s; } dirty = true; }

  /* ---------- sprites ---------- */
  function sprite(gem, r, c) { return (sprites[gem.id] = { gem: gem, x: c, y: r, s: 1, a: 1, w: 0, sq: 0, spin: 0, b: 0 }); }
  function deal(drop) {
    sprites = {};
    engine._each(function (gem, r, c) {
      var s = sprite(gem, r, c); s.b = gem.b ? 1 : 0; if (!drop) return;
      s.y = r - 9 - (7 - r) * .35; after(c * .035, function () { tween(s, { y: r }, .55 + (7 - r) * .03, inn, function () { land(s); }); });
    });
    if (drop) for (var i = 0; i < 3; i++) (function (i) { after(.55 + i * .1, function () { Sound.fx('land' + i); }); })(i);
  }
  function land(s) { s.sq = 1; tween(s, { sq: 0 }, .22); }

  /* ---------- effects ---------- */
  function budget(n) { return Math.ceil(n * (quality < .8 ? .45 : 1)); }
  function shards(c, r, color, n, speed) {
    for (n = budget(n); n > 0; n--) { if (parts.length > 420) return; var a = rnd(0, 6.283), v = rnd(.3, 1) * (speed || 520); parts.push({ x: X(c), y: X(r), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, r: rnd(5, 15), a: rnd(0, 6), va: rnd(-12, 12), t: 0, life: rnd(.45, .95), k: color, star: Math.random() < .35 }); }
  }
  function ring(c, r, k, size, t) { rings.push({ x: X(c), y: X(r), k: k, size: size * CELL, t: 0, life: t || .45 }); }
  function pop(c, r, text, size) { pops.push({ x: Math.max(150, Math.min(SIZE - 150, X(c))), y: X(r), text: text, size: size, t: 0 }); }
  function call(text, cls) { var e = $('call'); e.className = ''; e.textContent = text; void e.offsetWidth; e.className = 'go ' + (cls || ''); }
  function blast(b) {
    var i; dirty = true;
    if (b.type === 'flame') { Sound.fx('flame'); shake = Math.max(shake, 14); ring(b.c, b.r, 1, 2.3); shards(b.c, b.r, 1, 30, 760); return .16; }
    if (b.type === 'star') { Sound.fx('star'); shake = Math.max(shake, 10); beams.push({ x: X(b.c), y: X(b.r), k: b.color, t: 0, life: .5, w: 1 }); ring(b.c, b.r, b.color, 1.6); return .22; }
    if (b.type === 'nova') { Sound.fx('flame', 1.2, .8); Sound.fx('flame', .8, .6); shake = 26; ring(b.c, b.r, 1, 4, .6); ring(b.c, b.r, 2, 3, .5); shards(b.c, b.r, 1, 70, 1100); return .3; }
    if (b.type === 'cross') { Sound.fx('star', 1.1, .85); Sound.fx('flame', .9); shake = 24; beams.push({ x: X(b.c), y: X(b.r), k: b.color, t: 0, life: .7, w: 3 }); shards(b.c, b.r, b.color, 50, 1000); return .34; }
    Sound.fx('prism'); shake = b.type === 'cataclysm' ? 34 : 12; ring(b.c, b.r, 7, b.type === 'cataclysm' ? 9 : 3, .8);
    if (b.type === 'cataclysm') { ring(b.c, b.r, 2, 6, 1); for (i = 0; i < 6; i++) shards(rnd(0, 7), rnd(0, 7), i, 16, 900); }
    return .7;
  }

  /* ---------- a move ---------- */
  function trySwap(a, b) {
    var A = sprites[engine.at(a.r, a.c).id], B = sprites[engine.at(b.r, b.c).id];
    sel = null; hint = null; idle = 0; busy = true; A.spin = B.spin = 0; Sound.fx('swap');
    var steps = engine.play(a, b);
    if (!steps) {
      tween(A, { x: b.c, y: b.r }, .13); tween(B, { x: a.c, y: a.r }, .13, out, function () { Sound.fx('bad'); tween(A, { x: a.c, y: a.r }, .13); tween(B, { x: b.c, y: b.r }, .13, out, function () { busy = false; next(); }); });
      return;
    }
    Sound.played(); var me = players.me(); if (engine.fly) me.flyBest = Math.max(me.flyBest, engine.freed); else if (!engine.zen) me.best = Math.max(me.best, engine.score);
    // a finished game is banked now, so switching the TV off during the last animation can't lose it
    if (!engine.fly) target = engine.score;
    if (engine.over) rank = players.bankFly(engine);
    else if (engine.zen || engine.fly) keep();
    else if (engine.progress >= GOAL) {
      var extra = engine.finale(); if (extra.length) extra[0].finale = true; extra.forEach(function (s) { s.extra = true; }); steps = steps.concat(extra);
      opened = me.open < PLACES.length && me.place === me.open - 1 ? PLACES[me.open++] : ''; rank = players.bank(engine, GOAL);
    } else if (!engine.findMoves().length && engine.shuffled) rank = players.bank(engine, GOAL); else keep();
    persist();
    if (engine.moves > 2 && tipLeft <= 0) $('tip').className = '';
    tween(A, { x: b.c, y: b.r }, .15); tween(B, { x: a.c, y: a.r }, .15, out, function () { act(steps, 0); });
  }
  function slot() { return engine.zen ? 'zen' : engine.fly ? 'fly' : 'game'; }
  function keep() { players.me()[slot()] = engine.save(); }
  // Butterflies: the ones left climb a row, then new ones appear along the bottom.
  function climb(s, then) {
    if (s.hatched) {
      s.hatched.forEach(function (x) { tween(sprites[x.gem.id], { b: 1 }, .35, back); ring(x.c, x.r, x.gem.c, 1.2); });
      if (s.hatched.length) Sound.fx('pick', .8, 1.3);
    } else {
      s.flown.forEach(function (x) { tween(sprites[x.gem.id], { x: x.c, y: x.r }, .3); }); Sound.fx('swap', .5, 1.2);
      if (s.out) { tween(sprites[s.out.gem.id], { y: -1.6 }, .9, inn); Sound.fx('bad'); after(1, then); return; }
    }
    after(.34, then);
  }
  function act(steps, i) {
    var s = steps[i], wait = 0, n; if (!s) return settle(); n = s.cascade;
    if (s.flown || s.hatched) return climb(s, function () { act(steps, i + 1); });
    if (s.finale) { s.finale = false; Sound.fx('forge'); Sound.heat(1.5); call('Nightfall!', 't2'); dodo('hop'); after(1, function () { act(steps, i); }); return; }
    if (s.extra) target += s.points;
    var into = {};
    s.made.forEach(function (m) { m.from.forEach(function (f) { into[f.r * N + f.c] = m; }); });
    Sound.fx('match' + Math.min(9, n - 1 + (s.cleared.length > 6 ? 1 : 0)));
    var bolt = null;
    s.blasts.forEach(function (b, k) { if (b.type === 'prism') bolt = b; after(k * .07, function () { blast(b); }); wait = Math.max(wait, k * .07 + (b.type === 'prism' || b.type === 'cataclysm' ? .75 : .2)); });
    if (!engine.zen) Sound.heat((n - 1) * .3 + s.blasts.length * .35 + (s.made.length ? .15 : 0));
    s.cleared.forEach(function (x) {
      var sp = sprites[x.gem.id], m = into[x.r * N + x.c], d = 0; if (!sp) return;
      if (bolt && x.gem.c === bolt.color) { d = rnd(.08, .6); after(d, function () { beams.push({ x: X(bolt.c), y: X(bolt.r), x2: X(x.c), y2: X(x.r), k: x.gem.c, t: 0, life: .3 }); sp.w = 1; }); d += .08; }
      else if (s.blasts.length) d = Math.min(.5, .04 + .035 * Math.sqrt(Math.pow(x.r - s.blasts[0].r, 2) + Math.pow(x.c - s.blasts[0].c, 2)));
      if (x.gem.b) { target++; after(d, function () { sp.b = 0; if (flyers.length < 12) flyers.push({ x: X(x.c), y: X(x.r), k: x.gem.c, t: 0, side: x.c < 4 ? -1 : 1 }); }); }
      after(d, function () {
        if (m && (m.r !== x.r || m.c !== x.c)) { sp.w = .6; tween(sp, { x: m.c, y: m.r, a: .2 }, .2, inn, function () { delete sprites[x.gem.id]; }); return; }
        sp.w = 1; tween(sp, { s: 1.22 }, .07, out, function () { shards(x.c, x.r, x.gem.c, s.cleared.length > 20 ? 5 : 9); tween(sp, { s: 0 }, .12, inn, function () { delete sprites[x.gem.id]; }); });
      });
      wait = Math.max(wait, d + .2);
    });
    if (n >= 4 || s.blasts.length > 2) dodo('hop');
    s.made.forEach(function (m) { after(wait - .02, function () {
      var sp = sprite(m.gem, m.r, m.c); sp.s = .3; sp.w = 1; tween(sp, { s: 1, w: 0 }, .32, back); ring(m.c, m.r, m.gem.c, 1.5); Sound.fx('forge');
      if (!taught[m.gem.s]) { taught[m.gem.s] = 1; Sound.say(m.gem.s); call({ flame: 'Flame gem', star: 'Star gem', prism: 'Prism' }[m.gem.s], 'small'); tip(TEACH[m.gem.s], 9); }
    }); });
    var tier = Math.min(8, n + Math.floor(s.cleared.length / 14)), k = CALLS[tier];
    if (k && (!steps[i + 1] || !steps[i + 1].cleared || s.cleared.length > 14 || n > 4) || k && s.blasts.length > 1) after(.12, function () { call(k[0], k[2]); Sound.say(k[1]); });
    // keep the points clear of the announcer's words across the middle
    // Butterflies counts the ones freed, not points
    if (!engine.fly || s.freed) pop(s.center.c, k && s.center.r > 1 && s.center.r < 6 ? 2 : s.center.r, engine.fly ? '+' + s.freed : num(s.points), engine.fly ? 96 : Math.min(110, 52 + s.points / 14));
    if (n >= 4) shake = Math.max(shake, n * 2);
    after(wait + (s.made.length ? .14 : .03), function () {
      var longest = 0;
      s.falls.forEach(function (f) {
        var sp = f.fresh ? sprite(f.gem, f.fromR, f.c) : sprites[f.gem.id], t = .1 + Math.sqrt(f.r - f.fromR) * .15, d = f.c * .012; longest = Math.max(longest, t + d);
        after(d, function () { tween(sp, { y: f.r }, t, inn, function () { land(sp); }); });
      });
      after(longest * .92, function () { Sound.fx('land' + (i % 3)); });
      after(longest + .06, function () { act(steps, i + 1); });
    });
  }
  function settle() {
    if (engine.over) { $('tip').className = ''; return lose(); }
    if (!engine.zen && !engine.fly && engine.progress >= GOAL) return win();
    if (!engine.findMoves().length) { if (!engine.shuffle()) { after(.5, lose); return; } return shuffled(); }
    if (engine.fly && engine.g[0].some(function (x) { return x.b; })) tip('A butterfly is at the top. Free it with this move!', 0);
    busy = false; next();
  }
  function shuffled() {
    keep(); persist(); busy = true; queued = null;
    call('No moves. Shuffle!', 'small'); tip(engine.zen ? 'Zen shuffles as often as you need.' : engine.fly ? 'The butterflies stay where they are.' : 'You get one shuffle in each game.', 7); Sound.fx('prism', .7);
    after(.7, function () { engine._each(function (gem, r, c) { tween(sprites[gem.id], { x: c, y: r }, .7, out); }); });
    after(1.6, function () { sel = null; busy = false; next(); });
  }
  function tip(text, sec) { $('tip').textContent = text; $('tip').className = 'on'; tipLeft = sec; }
  function dodo(cls) { var e = $('dodo'); e.className = ''; void e.offsetWidth; e.className = cls; }
  function next() { if (queued && mode === 'play') { var q = queued; queued = null; press(q); } }

  /* ---------- screens ---------- */
  function show(id, on) { var e = $(id); e.className = e.className.replace(/ ?\bon\b/, '') + (on ? ' on' : ''); }
  function showScore() { $('score').textContent = num(shown) + (engine.fly ? ' freed' : ''); best(); }
  function best() { var me = players.me(); if (engine.zen) { $('best').textContent = me.name + ', Zen day ' + (1 + Math.floor(engine.progress / GOAL / LAP)); return; } $('best').textContent = me.name + (Math.max(bestWas, target) ? ', best ' + num(Math.max(bestWas, target)) : ''); }
  function placed() { return rank && rank <= ROWS ? ' Number ' + rank + ' in the top scores.' : ''; }
  function clearAll() { timers = []; tweens = []; parts = []; rings = []; beams = []; pops = []; flyers = []; sel = hint = queued = down = null; shake = 0; }
  // Continues the saved game, or starts one: straight away at Le Morne until there is a choice of places.
  function play() { var me = players.me(); if (!me) return who(play); if (me.game) start(true); else if (me.open > 1) places(); else start(false, 0); }
  // Zen and Butterflies have their own saves, stay off the Journey scores, and are set wherever the player last went.
  function zen() { if (!players.me()) return who(zen); start(true, undefined, 'zen'); }
  function fly() { if (!players.me()) return who(fly); start(true, undefined, 'fly'); }
  function start(resume, where, kind) {
    var me = players.me(), saved; engine.zen = kind === 'zen'; engine.fly = kind === 'fly'; saved = me[slot()];
    Sound.unlock(); clearAll(); closeAll();
    if (!(resume && saved && engine.load(saved))) { if (saved && !kind) players.bank(saved, GOAL); if (where !== undefined) me.place = where; engine.reset(); persist(); taught = {}; }
    setPlace(me.place);
    fireworks = 0; dodo(''); $('boardBg').style.opacity = 1; stage.className = ''; mode = 'play'; busy = true; idle = 0; shown = target = engine.fly ? engine.freed : engine.score; bestWas = engine.fly ? me.flyBest : me.best; dayShown = engine.progress / GOAL; setDay(dayShown % LAP); showScore();
    tip(engine.zen ? ZEN_TIP : engine.fly ? FLY_TIP : START_TIP, 0); if (engine.moves >= 3) $('tip').className = ''; deal(true);
    after(.5, function () { if (!me.place) Sound.say('welcome', true); Sound.played(); }); after(1.15, settle);
  }
  function title() {
    var me = players.me(), game = me ? me.game : store.game; clearAll(); mode = 'title'; dayShown %= LAP; stage.className = 'at-title'; closeAll(); asked = false; dodo(''); setPlace(me ? me.place : 0);
    $('intro').textContent = me ? 'Playing as ' + me.name + (me.best ? '. Your best is ' + num(me.best) + '.' : '. Fill the sky from sunrise to nightfall.') : game ? 'Your last game is waiting.' : 'A day at Le Morne, Mauritius. Fill the sky from sunrise to nightfall.';
    $('intro').style.whiteSpace = game ? 'nowrap' : ''; // with a saved game the buttons need the height a second line would take
    $('bPlay').textContent = game ? 'Continue' : 'Play'; $('bPlay').disabled = false; $('bNew').textContent = 'Start again'; $('bWho').style.display = store.players.length ? 'inline-block' : 'none'; $('bNew').style.display = me && game ? 'inline-block' : 'none';
  }
  function menu(on) { if (on && mode !== 'play') return; mode = on ? 'menu' : 'play'; show('menu', on); show('veil', on); }
  function lose() {
    mode = 'over'; Sound.fx('over'); if (!engine.fly) Sound.say('over', true); // the clip says "No more moves"
    var i = 0, k; for (k in sprites) (function (s) { after(rnd(0, .5), function () { tween(s, { y: 9.5 }, .8, inn); }); })(sprites[k]);
    $('overTitle').textContent = engine.fly ? 'One flew away' : 'No more moves'; $('overScore').textContent = engine.fly ? engine.freed + ' freed' : num(engine.score);
    if (engine.fly) $('overText').textContent = 'You played ' + engine.moves + ' moves.' + (engine.freed && engine.freed >= players.me().flyBest ? ' Your best so far.' : '') + placed(); else
    $('overText').textContent = (engine.score >= players.me().best && engine.score ? 'That is your best score so far.' : 'The sun got ' + Math.round(engine.progress / GOAL * 100) + '% of the way to nightfall.') + placed();
    after(1.5, function () { show('veil', true); show('over', true); });
  }
  function win() {
    var record = engine.score >= players.me().best, k; mode = 'won'; target = engine.score; stage.className = 'won-now'; dodo('dance'); $('tip').className = ''; Sound.fx('win'); Sound.heat(1.5); Sound.say('complete', true);
    for (k in sprites) (function (s) { after(s.x * .05 + (7 - s.y) * .04, function () { shards(s.x, s.y, s.gem.c, 5, 700); tween(s, { s: 0, y: s.y - 1 }, .25); }); })(sprites[k]);
    after(.7, function () { $('boardBg').style.opacity = 0; fireworks = 1; });
    $('wonScore').textContent = num(engine.score); $('wonText').textContent = engine.moves + ' moves, nightfall bonus ' + num(engine.bonus) + '.' + (record && rank !== 1 ? ' Your best so far.' : '') + placed() + (opened ? ' ' + opened + ' is now open!' : '');
    after(3.4, function () { show('won', true); if (record) Sound.say('best', true); });
  }

  /* ---------- players and top scores ---------- */
  var ROWS = 7, flyList = false, rank = 0, opened = '', asked = false, drawn = false, panel = null, under = null, picked = null, editing = null, typed = '', sure = false;
  function closeAll() { ['menu', 'over', 'won', 'veil', 'who', 'edit', 'scores', 'places'].forEach(function (x) { show(x, false); }); panel = under = null; }
  // A panel covers the title, or stands in for the end-of-game card until it is closed.
  function open(id) {
    if (!panel) under = mode === 'over' || mode === 'won' ? mode : null;
    if (under) show(under, false); if (panel) show(panel, false);
    if (under === 'won') dodo('');
    panel = id; show('veil', true); show(id, true);
  }
  function close() { var u = under; if (panel) show(panel, false); panel = under = null; if (u) { if (u === 'won') dodo('dance'); show(u, true); show('veil', u === 'over'); } else title(); }
  function el(tag, cls, text, to) { var e = document.createElement(tag); e.className = cls; e.textContent = text; to.appendChild(e); return e; }
  function click(e, f) { e.addEventListener('click', function () { Sound.unlock(); Sound.fx('click'); f(); this.blur(); }); return e; }
  function who(then) {
    var box = $('whoList'); if (then) picked = then; if (!store.players.length) return edit(null); box.innerHTML = '';
    store.players.forEach(function (p) {
      var row = el('div', 'who', '', box), b = el('button', 'name' + (p.id === store.who ? ' me' : ''), p.name, row);
      el('span', '', p.best ? 'Best ' + num(p.best) : 'New', b);
      click(b, function () { players.pick(p.id); persist(); picked(); });
      click(el('button', 'plain', 'Edit', row), function () { edit(p); });
    });
    $('bAdd').style.display = store.players.length < Players.MAX ? 'inline-block' : 'none'; open('who');
  }
  function edit(p) { editing = p; typed = p ? p.name : ''; sure = false; $('editTitle').textContent = p ? 'Change name' : store.players.length ? 'New player' : 'What is your name?'; $('bRemove').style.display = p && store.players.length > 1 ? 'inline-block' : 'none'; type(''); open('edit'); }
  function type(k) {
    if (k === 'del') typed = typed.slice(0, -1);
    else if (k && typed.length < Players.LONGEST && !(k === ' ' && (!typed || / $/.test(typed)))) typed += !typed || / $/.test(typed) ? k : k.toLowerCase();
    var name = typed.trim(), clash = name && players.taken(name, editing ? editing.id : 0);
    $('typed').textContent = typed || '\u00a0'; $('bSave').disabled = !name || clash; $('editNote').textContent = clash ? 'Someone already has that name.' : 'Choose the letters to spell the name.';
    sure = false; $('bRemove').textContent = 'Remove';
  }
  function save() { var name = typed.trim(); if ($('bSave').disabled) return; if (!editing) { players.pick(players.add(name)); persist(); return picked(); } players.rename(editing.id, name); persist(); who(); }
  function leaveEdit() { if (store.players.length) who(); else close(); }
  function remove() {
    if (!sure) { sure = true; $('bRemove').textContent = 'Yes, remove'; $('editNote').textContent = 'This also deletes ' + editing.name + "'s scores and saved game."; return; }
    players.remove(editing.id); if (under && !players.me()) under = null; persist(); who();
  }
  function scores() {
    var box = $('scoreList'), list = flyList ? store.flyScores : store.scores; box.innerHTML = '';
    $('scoresTitle').textContent = flyList ? 'Most butterflies freed' : 'Top scores'; $('bScoresOther').textContent = flyList ? 'Journey' : 'Butterflies';
    list.slice(0, ROWS).forEach(function (x, i) {
      var row = el('div', 'line' + (x === players.last ? ' now' : ''), '', box), p = players.get(x.who);
      el('i', '', i + 1, row); el('b', '', p ? p.name : '', row); el('strong', '', num(x.score), row);
      el('span', '', flyList ? x.moves + ' moves' : x.day === undefined ? '' : PLACES[x.place || 0] + ', ' + (x.day >= 1 ? x.moves + ' moves' : Math.floor(x.day * 100) + '% of the day'), row);
    });
    if (!list.length) el('p', '', 'No scores yet. Finish a game and it goes here.', box);
    open('scores');
  }
  // From a finished game, the list for that game; from the title, Journey's.
  function topScores() { flyList = mode === 'over' && engine.fly; scores(); }
  function places() {
    if (!drawn) { drawn = true; PLACES.forEach(function (name, i) {
      var b = el('button', 'place', '', $('placeList')), c = canvas(480, 270); b.appendChild(c); el('span', '', name, b); Scene.paint(c, i ? 2 : 3, i);
      click(b, function () { start(false, i); });
    }); }
    open('places');
  }
  // The scenery is painted ahead for all five times of day, the one on show first.
  function setPlace(i) {
    if (i === scenery) return; scenery = i;
    $('placeName').textContent = $('cardName').textContent = PLACES[i]; $('boat').style.display = i ? 'none' : 'block';
    var n = 0, p = mode === 'title' ? .8 : engine.progress / GOAL % LAP, first = 0; while (first < 3 && p >= STOPS[first + 1]) first++;
    var v = view; Scene.paint(skies[first], first, i, v); Scene.paint(skies[first + 1], first + 1, i, v);
    [0, 1, 2, 3, 4].forEach(function (k) { if (k !== first && k !== first + 1) setTimeout(function () { if (scenery === i && view === v) Scene.paint(skies[k], k, i, v); }, 60 * ++n); });
    setTimeout(function () { if (scenery === i) Scene.paint($('postcard'), 3, i); }, 300);
  }
  'QWERTYUIOP/ASDFGHJKL/ZXCVBNM'.split('/').forEach(function (r) { var row = el('div', 'keys', '', $('keys')); r.split('').forEach(function (k) { click(el('button', 'key', k, row), function () { type(k); }); }); });

  /* ---------- input: click two neighbours, or drag ---------- */
  function cell(e) {
    var p = e.touches ? e.touches[0] || e.changedTouches[0] : e, b = board.getBoundingClientRect(), k = SIZE / b.width;
    var c = Math.floor(((p.clientX - b.left) * k - OFF) / CELL), r = Math.floor(((p.clientY - b.top) * k - OFF) / CELL);
    return engine.at(r, c) || (r >= 0 && c >= 0 && r < N && c < N) ? { r: r, c: c } : null;
  }
  function near(a, b) { return a && b && Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1; }
  function press(p) {
    idle = 0; hint = null; dirty = true;
    if (busy) { queued = p; return; }
    if (sel) { sprites[engine.at(sel.r, sel.c).id].spin = 0; if (near(sel, p)) return trySwap(sel, p); if (sel.r === p.r && sel.c === p.c) { sel = null; return; } }
    sel = p; Sound.fx('pick');
  }
  function onDown(e) { if (mode !== 'play') return; var p = cell(e); if (!p) return; if (e.preventDefault) e.preventDefault(); down = p; press(p); }
  // A finger covers the gem and moves fast, so a swipe counts by its direction and not by the square it reaches.
  var from = null;
  function onTouch(e) {
    if (!touched) { touched = true; bodyClass(); }
    if (e.touches.length > 1) { if (e.preventDefault) e.preventDefault(); from = null; return; }
    from = { x: e.touches[0].clientX, y: e.touches[0].clientY }; onDown(e);
  }
  function onSwipe(e) {
    if (e.preventDefault) e.preventDefault();
    if (!from || !down || busy || mode !== 'play') return;
    var x = e.touches[0].clientX - from.x, y = e.touches[0].clientY - from.y, wide = Math.abs(x) > Math.abs(y);
    if (Math.max(Math.abs(x), Math.abs(y)) < CELL * .35 * board.getBoundingClientRect().width / SIZE) return;
    var p = { r: down.r + (wide ? 0 : y > 0 ? 1 : -1), c: down.c + (wide ? x > 0 ? 1 : -1 : 0) }; sel = down; down = from = null; // even if this touch had just let go of the same gem
    if (p.r >= 0 && p.c >= 0 && p.r < N && p.c < N) press(p);
  }
  function onLift() { down = from = hover = null; dirty = true; }
  function onMove(e) { var p = mode === 'play' ? cell(e) : null; if (JSON.stringify(p) !== JSON.stringify(hover)) { hover = p; dirty = true; } if (down && p && !busy && sel && near(down, p) && sel.r === down.r && sel.c === down.c) { down = null; press(p); } }
  wrap.addEventListener('mousedown', onDown); window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', function () { down = null; });
  wrap.addEventListener('touchstart', onTouch); wrap.addEventListener('touchmove', onSwipe); wrap.addEventListener('touchend', onLift); wrap.addEventListener('touchcancel', onLift);
  document.addEventListener('touchstart', function () { if (!touched) { touched = true; bodyClass(); } });
  function tap(id, f) { $(id).addEventListener('click', function () { Sound.unlock(); Sound.fx('click'); f(); this.blur(); }); }
  function giveHint() { if (busy || mode !== 'play') return; var m = engine.findMoves(), top = Engine.N, k; hint = m[Math.floor(Math.random() * m.length)]; if (engine.fly) m.forEach(function (x) { k = engine.catches(x[0], x[1]); if (k < top) { top = k; hint = x; } }); idle = 0; Sound.fx('hint'); }
  function full() { var d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { var f = e.requestFullscreen || e.webkitRequestFullscreen; if (f) { var p = f.call(e); if (p && p.catch) p.catch(function () {}); } } }
  tap('bPlay', play); tap('bZen', zen); tap('bFly', fly); tap('bScoresOther', function () { flyList = !flyList; scores(); }); tap('bPlaces', places); tap('bPlacesBack', close);
  tap('bNew', function () { if (!asked) { asked = true; $('bNew').textContent = 'Are you sure?'; return; } if (players.me().open > 1) places(); else start(false); }); tap('bFull', full); tap('bHint', giveHint); tap('bMenu', function () { menu(true); }); tap('bWho', function () { who(title); }); tap('bScores', topScores); tap('bWhoBack', close); tap('bScoresBack', close); tap('bAdd', function () { edit(null); }); tap('bSave', save); tap('bRemove', remove); tap('bEditBack', leaveEdit); tap('bSpace', function () { type(' '); }); tap('bDel', function () { type('del'); });
  each('.swap', function (b) { click(b, function () { who(function () { under = null; if (engine.fly) fly(); else play(); }); }); }); each('.top', function (b) { click(b, topScores); });
  tap('bBack', function () { menu(false); }); tap('bQuit', title);
  each('.again', function (b) { b.addEventListener('click', function () { Sound.fx('click'); start(false, undefined, engine.fly ? 'fly' : ''); }); });
  each('.toggle', function (b) { var k = b.getAttribute('data-k'); function set() { b.className = 'toggle' + (store[k] ? '' : ' off'); Sound.set(k, store[k]); } set(); b.addEventListener('click', function () { store[k] = !store[k]; set(); persist(); Sound.fx('click'); }); });
  function each(q, f) { var l = document.querySelectorAll(q), i; for (i = 0; i < l.length; i++) f(l[i]); }
  window.addEventListener('keydown', function (e) {
    var c = e.keyCode;
    if (panel === 'edit') { if (c >= 65 && c <= 90) type(String.fromCharCode(c)); else if (c === 32) type(' '); else if (c === 8) type('del'); else if (c === 13) save(); else if (c === 27) return leaveEdit(); else return; e.preventDefault(); return; }
    if (panel) { if (c === 27) close(); return; }
    if (c === 27) { if (mode === 'play') menu(true); else if (mode === 'menu') menu(false); } });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { Sound.pause(document.hidden); });

  /* ---------- drawing ---------- */
  function drawGem(s) {
    var k = s.gem.c, f = Math.floor(s.spin) % FRAMES, z = CELL * 1.02 * s.s, x = X(s.x), y = X(s.y), sp = s.gem.s, w = z * (1 + s.sq * .1), h = z * (1 - s.sq * .12), t = now * 5 + s.gem.id, q, u;
    if (s.y < -.95 || z < 1) return;
    g.globalAlpha = s.a;
    if (sp) {
      g.globalCompositeOperation = 'lighter'; q = z * (1.62 + Math.sin(t) * .1);
      g.drawImage(glow[sp === 'flame' ? 1 : k], x - q / 2, y - q / 2, q, q);
      if (sp === 'flame') for (var i = 0; i < 4; i++) { u = (now * 1.5 + i * .25 + s.gem.id * .37) % 1; q = z * .55 * (1 - u); g.drawImage(glow[i % 2 ? 0 : 2], x + Math.sin(i * 2.4 + now * 3) * z * .26 - q / 2, y + z * (.2 - u * .75) - q / 2, q, q); }
      g.globalCompositeOperation = 'source-over';
    }
    if (s.b > .02) {
      // wings behind a smaller gem, so its colour and shape still read; quicker near the top
      q = z * .56 * s.b; u = q * (.78 + .22 * Math.sin(now * (s.y < 1.5 ? 17 : 8) + s.gem.id)); g.save(); g.translate(x, y);
      g.drawImage(wings[k], 2, -z * .5 * s.b, u, z * s.b); g.scale(-1, 1); g.drawImage(wings[k], 2, -z * .5 * s.b, u, z * s.b); g.restore();
      w *= 1 - .42 * s.b; h *= 1 - .42 * s.b;
    }
    if (sp === 'prism') f = Math.floor(now * 14 + s.gem.id) % FRAMES;
    g.drawImage(gems, f * GEM, k * GEM, GEM, GEM, x - w / 2, y - h / 2 + s.sq * 6, w, h);
    if (sp === 'star') { g.save(); g.translate(x, y); g.rotate(now * 1.4); q = z * (.72 + Math.sin(t) * .08); g.drawImage(spark, -q / 2, -q / 2, q, q); g.restore(); }
    if (s.w > .02) { g.globalAlpha = s.a * Math.min(1, s.w) * .6; g.drawImage(white[k], x - w / 2, y - h / 2, w, h); }
    g.globalAlpha = 1;
  }
  function box(p, col, w) { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(OFF + p.c * CELL + w / 2 + 2, OFF + p.r * CELL + w / 2 + 2, CELL - w - 4, CELL - w - 4); }
  function draw(dt) {
    var k = board.width / SIZE, i, o, u, a; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, SIZE, SIZE);
    if (mode === 'play') { if (hover && !busy) box(hover, 'rgba(255,243,214,.45)', 4); if (sel) box(sel, '#ffd772', 8); }
    if (engine.fly && mode === 'play') for (i in sprites) { o = sprites[i]; if (o.b > .5 && o.y < .5 && o.y > -.1) { g.globalAlpha = .5 + Math.sin(now * 8) * .4; box({ r: 0, c: Math.round(o.x) }, '#ff5a3c', 9); g.globalAlpha = 1; } }
    if (hint) { a = Math.sin(now * 7) * .5 + .5; hint.forEach(function (p) { g.globalAlpha = .4 + a * .6; box(p, '#fff3d6', 8); g.globalAlpha = 1; var s = sprites[engine.at(p.r, p.c).id]; if (s) s.s = 1 + a * .09; }); }
    g.save(); g.beginPath(); g.rect(OFF - 4, OFF - 4, N * CELL + 8, N * CELL + 8); g.clip();
    for (i in sprites) if (!sprites[i].gem.s) drawGem(sprites[i]);
    g.restore();
    for (i in sprites) if (sprites[i].gem.s) drawGem(sprites[i]);
    g.globalCompositeOperation = 'lighter';
    for (i = beams.length - 1; i >= 0; i--) { o = beams[i]; o.t += dt; u = o.t / o.life; if (u >= 1) { beams.splice(i, 1); continue; }
      if (o.x2 !== undefined) bolt(o, 1 - u); else { a = CELL * o.w * (1 - u) * .95; g.fillStyle = COL[o.k]; g.globalAlpha = 1 - u; g.fillRect(OFF, o.y - a / 2, N * CELL, a); g.fillRect(o.x - a / 2, OFF, a, N * CELL); g.fillStyle = '#fff'; g.fillRect(OFF, o.y - a / 5, N * CELL, a / 2.5); g.fillRect(o.x - a / 5, OFF, a / 2.5, N * CELL); } }
    for (i = rings.length - 1; i >= 0; i--) { o = rings[i]; o.t += dt; u = o.t / o.life; if (u >= 1) { rings.splice(i, 1); continue; } a = out(u) * o.size; g.globalAlpha = 1 - u; g.drawImage(glow[o.k], o.x - a, o.y - a, a * 2, a * 2); g.strokeStyle = '#fff'; g.lineWidth = 14 * (1 - u); g.beginPath(); g.arc(o.x, o.y, a * .85, 0, 7); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
    for (i = parts.length - 1; i >= 0; i--) { o = parts[i]; o.t += dt; u = o.t / o.life; if (u >= 1) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } o.vy += 900 * dt * (o.slow || 1); o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; g.globalAlpha = 1 - u * u; a = o.r * (1 - u * .5);
      if (o.star) g.drawImage(spark, o.x - a * 1.5, o.y - a * 1.5, a * 3, a * 3); else { g.fillStyle = COL[o.k]; g.beginPath(); g.moveTo(o.x + Math.cos(o.a) * a, o.y + Math.sin(o.a) * a); g.lineTo(o.x + Math.cos(o.a + 2) * a, o.y + Math.sin(o.a + 2) * a); g.lineTo(o.x + Math.cos(o.a + 4) * a * .7, o.y + Math.sin(o.a + 4) * a * .7); g.fill(); } }
    for (i = flyers.length - 1; i >= 0; i--) { o = flyers[i]; o.t += dt; u = o.t / 1.3; if (u >= 1) { flyers.splice(i, 1); continue; } flyer(o, u); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (i = pops.length - 1; i >= 0; i--) { o = pops[i]; o.t += dt; u = o.t / 1.05; if (u >= 1) { pops.splice(i, 1); continue; } g.globalAlpha = u > .65 ? (1 - u) / .35 : 1; g.font = '800 ' + Math.round(o.size * (u < .15 ? back(u / .15) : 1)) + 'px Spartan, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#2a1b3a'; g.strokeText(o.text, o.x, o.y - out(u) * 64); g.fillStyle = '#fff3d6'; g.fillText(o.text, o.x, o.y - out(u) * 64); }
    g.globalAlpha = 1;
  }
  // A freed butterfly spirals up and away.
  function flyer(o, u) {
    var z = CELL * (1 + u * .5), w = z * .56 * (.7 + .3 * Math.sin(o.t * 26)); g.save(); g.globalAlpha = u > .6 ? (1 - u) / .4 : 1;
    g.translate(o.x + o.side * Math.sin(u * 5) * 90, o.y - inn(u) * 420 - u * 60); g.rotate(o.side * Math.sin(u * 7) * .35);
    g.drawImage(wings[o.k], 0, -z / 2, w, z); g.scale(-1, 1); g.drawImage(wings[o.k], 0, -z / 2, w, z);
    g.fillStyle = '#2a1b3a'; g.fillRect(-5, -z * .3, 10, z * .58); g.restore();
  }
  function bolt(o, a) { var i, dx = o.x2 - o.x, dy = o.y2 - o.y; g.globalAlpha = a; g.beginPath(); g.moveTo(o.x, o.y); for (i = 1; i < 6; i++) g.lineTo(o.x + dx * i / 6 + rnd(-16, 16), o.y + dy * i / 6 + rnd(-16, 16)); g.lineTo(o.x2, o.y2); g.strokeStyle = COL[o.k]; g.lineWidth = 14; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); }
  function rocket(dt) {
    fireworks -= dt; if (fireworks > .01) return; fireworks = rnd(.35, .8);
    var x = rnd(120, SIZE - 120), y = rnd(150, 560), k = Math.floor(rnd(0, 7)), n = budget(46), i, a, v;
    for (i = 0; i < n; i++) { a = i / n * 6.283; v = rnd(240, 420); parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(6, 11), a: a, va: 4, t: 0, life: rnd(.9, 1.6), k: i % 3 ? k : 2, star: i % 4 === 0, slow: .25 }); }
    rings.push({ x: x, y: y, k: k, size: 170, t: 0, life: .4 });
  }

  var last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    var raw = (ts - last) / 1000, dt = Math.min(.05, raw), i, o, u, k; last = ts; if (document.hidden || dt <= 0) return;
    if (mode === 'menu') return;
    now += dt; tick++;
    // a slow TV gets a smaller canvas and fewer shards instead of a stutter
    if (mode === 'play' && busy && raw < .4) { slow = slow * .9 + raw * .1; slowFor = slow > .028 ? slowFor + raw : 0; if (slowFor > .8 && quality > .4) { quality = store.quality = Math.max(.4, quality - .2); slowFor = 0; persist(); sizeBoard(); } }
    for (i = 0; i < timers.length; i++) if (timers[i].t <= now) { o = timers.splice(i--, 1)[0]; o.f(); }
    for (i = 0; i < tweens.length; i++) { o = tweens[i]; u = Math.min(1, (now - o.s) / o.t); var e = o.ease(u); for (k in o.to) o.o[k] = o.from[k] + (o.to[k] - o.from[k]) * e; if (u >= 1) { tweens.splice(i--, 1); if (o.done) o.done(); } }
    if (mode === 'title') { dayShown += (.8 - dayShown) * Math.min(1, dt * 1.5); if (tick % 6 === 0) setDay(dayShown); return; }
    if (fireworks) rocket(dt);
    if (shown < target) { shown = Math.min(target, shown + Math.max(2, (target - shown) * dt * 5)); showScore(); }
    var p = engine.progress / GOAL; if (Math.abs(p - dayShown) > .0008) { dayShown += (p - dayShown) * Math.min(1, dt * 2); if (tick % 3 === 0) setDay(dayShown % LAP); }
    if (tipLeft > 0 && mode === 'play' && !busy) { tipLeft -= dt; if (tipLeft <= 0) $('tip').className = ''; }
    if (mode === 'play' && !busy) { idle += dt; if (idle > 12 && !hint) { giveHint(); } }
    if (sel) { o = sprites[engine.at(sel.r, sel.c).id]; if (o) o.spin += dt * 16; }
    for (k in sprites) { o = sprites[k]; if (!hint && !tweens.length && o.s !== 1 && mode === 'play') { o.s = 1; dirty = true; } if (o.spin && !(sel && engine.at(sel.r, sel.c).id === o.gem.id)) { o.spin = 0; dirty = true; } }
    if (shake > .3) { wrap.style.transform = 'translate(' + rnd(-shake, shake) + 'px,' + rnd(-shake, shake) + 'px)'; shake *= Math.pow(.002, dt); } else if (shake) { shake = 0; wrap.style.transform = ''; }
    var live = busy || timers.length || tweens.length || parts.length || rings.length || beams.length || pops.length || flyers.length, calm = sel || hint;
    if (!calm && !live) for (k in sprites) if (sprites[k].gem.s || sprites[k].b) { calm = true; break; }
    if (live || dirty || (calm && tick % 2 === 0)) { draw(live ? dt : 0); dirty = false; }
  }

  /* ---------- begin ---------- */
  function boot() {
    GEM = gems.width / FRAMES; prepare(); paintBoard(); if (sharp) each('.sky', function (c) { c.width = 2560; c.height = 1440; }); paintPath(); Scene.boat($('boat'));
    each('.cloud', Scene.cloud); Scene.dodo($('dodo')); resize(); dayShown = .8; setDay(.8);
    title(); requestAnimationFrame(frame);
  }
  Sound.load(); gems.onload = boot; gems.src = sharp ? 'assets/gems-4k.png' : 'assets/gems.png';
  if (/[?&]test\b/.test(location.search)) window.TEST = { engine: engine, start: start, zen: zen, fly: fly, press: press, deal: deal, win: win, lose: lose, state: function () { return { mode: mode, busy: busy, quality: quality, slow: slow, sprites: Object.keys(sprites).length, sound: Sound.state() }; }, step: frame, setDay: setDay };
})();
