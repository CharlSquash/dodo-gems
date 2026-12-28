/* Match-3 rules only: no drawing, no sound. ES5 on purpose: 2017 Samsung TVs run a 2015-era browser engine. */
(function (root) {
  'use strict';
  var N = 8, COLORS = 7, PRISM = 7, PAR = 120, MOVE_BONUS = 50;
  // Butterflies hatched per move: how many at first, how much that grows each move, and the limit.
  // HELP is how often a new gem takes the colour of a butterfly in play, so there is usually a way to reach one;
  // it starts higher and falls to this. Tuned with tests/simulate-butterflies.js.
  var FIRST = .3, FASTER = .008, MOST = 3, HELP = .4;

  function Engine(opts) {
    opts = opts || {};
    this.rng = opts.rng || Math.random;
    this.goal = opts.goal || 12000;
    this.zen = !!opts.zen; // endless: no goal, and as many shuffles as it takes
    this.fly = !!opts.fly; // Butterflies: also has no goal, but one butterfly off the top ends it
    this.mercy = opts.mercy === undefined ? 40 : opts.mercy;
    this.reset();
  }
  Engine.tune = function (first, faster, help) { FIRST = first; FASTER = faster; HELP = help; };
  Engine.N = N; Engine.COLORS = COLORS; Engine.PRISM = PRISM;
  var P = Engine.prototype;

  P.reset = function () {
    this.score = 0; this.progress = 0; this.moves = 0; this.bestCascade = 0; this.nextId = 1; this.shuffled = false; this.bonus = 0;
    this.freed = 0; this.brood = 0; this.over = false;
    do {
      this.g = [];
      for (var r = 0; r < N; r++) {
        this.g.push([]);
        for (var c = 0; c < N; c++) {
          var k;
          do { k = this._color(); }
          while ((c > 1 && this.g[r][c - 1].c === k && this.g[r][c - 2].c === k) ||
                 (r > 1 && this.g[r - 1][c].c === k && this.g[r - 2][c].c === k));
          this.g[r].push(this._gem(k));
        }
      }
    } while (this.findMoves().length < 3);
    if (this.fly) this._hatch(1);
  };
  P._color = function () { return Math.floor(this.rng() * COLORS); };
  // s: null | 'flame' | 'star' | 'prism'. A butterfly is an ordinary gem with b set.
  P._gem = function (c, s) { return { id: this.nextId++, c: c, s: s || null }; };
  P.at = function (r, c) { return r >= 0 && c >= 0 && r < N && c < N ? this.g[r][c] : null; };

  P.save = function () {
    return { v: 1, score: this.score, progress: this.progress, moves: this.moves, bestCascade: this.bestCascade, shuffled: this.shuffled, freed: this.freed, brood: this.brood,
      g: this.g.map(function (row) { return row.map(function (x) { return x.b ? [x.c, x.s, 1] : [x.c, x.s]; }); }) };
  };
  P.load = function (o) {
    var ok = o && o.v === 1 && isFinite(o.score) && isFinite(o.progress) && o.g && o.g.length === N && o.g.every(function (row) {
      return row && row.length === N && row.every(function (x) {
        return x && x[0] >= 0 && x[0] <= PRISM && [null, 'flame', 'star', 'prism'].indexOf(x[1]) >= 0 && (x[0] === PRISM) === (x[1] === 'prism');
      });
    });
    if (!ok) return false;
    var self = this;
    this.score = o.score; this.progress = o.progress; this.moves = o.moves || 0; this.bestCascade = o.bestCascade || 0; this.shuffled = !!o.shuffled; this.bonus = 0;
    this.freed = o.freed || 0; this.brood = o.brood || 0; this.over = false;
    this.g = o.g.map(function (row) { return row.map(function (x) { var gem = self._gem(x[0], x[1]); if (x[2]) gem.b = true; return gem; }); });
    return true;
  };

  P._swapCells = function (a, b) { var t = this.g[a.r][a.c]; this.g[a.r][a.c] = this.g[b.r][b.c]; this.g[b.r][b.c] = t; };

  // Straight runs of 3+. Prisms never match by colour.
  P._runs = function () {
    var runs = [], i, j, k, d, at;
    for (d = 0; d < 2; d++) for (i = 0; i < N; i++) for (j = 0; j < N;) {
      at = function (q) { return d ? this.g[q][i] : this.g[i][q]; }.bind(this);
      var c = at(j).c; k = j + 1;
      while (k < N && at(k).c === c) k++;
      if (k - j >= 3 && c !== PRISM) {
        var cells = [];
        for (var q = j; q < k; q++) cells.push(d ? { r: q, c: i } : { r: i, c: q });
        runs.push({ color: c, cells: cells, dir: d });
      }
      j = k;
    }
    return runs;
  };
  P._matchesAt = function (r, c) {
    var k = this.g[r][c].c, n, i, d, D = [[0, 1], [1, 0]];
    if (k === PRISM) return false;
    for (d = 0; d < 2; d++) {
      n = 1;
      for (i = 1; this.at(r + D[d][0] * i, c + D[d][1] * i) && this.at(r + D[d][0] * i, c + D[d][1] * i).c === k; i++) n++;
      for (i = 1; this.at(r - D[d][0] * i, c - D[d][1] * i) && this.at(r - D[d][0] * i, c - D[d][1] * i).c === k; i++) n++;
      if (n >= 3) return true;
    }
    return false;
  };
  P._special = function (a, b) {
    var x = this.g[a.r][a.c], y = this.g[b.r][b.c];
    return x.s === 'prism' || y.s === 'prism' || (x.s && y.s);
  };
  P.canSwap = function (a, b) {
    if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
    if (this._special(a, b)) return true;
    this._swapCells(a, b);
    var ok = this._matchesAt(a.r, a.c) || this._matchesAt(b.r, b.c);
    this._swapCells(a, b);
    return ok;
  };
  P.findMoves = function () {
    var out = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var a = { r: r, c: c }, R = { r: r, c: c + 1 }, D = { r: r + 1, c: c };
      if (c < N - 1 && this.canSwap(a, R)) out.push([a, R]);
      if (r < N - 1 && this.canSwap(a, D)) out.push([a, D]);
    }
    return out;
  };

  /* Plays a swap to the end. Returns null if illegal, else the steps for the screen to act out:
     { cascade, points, cleared:[{r,c,gem}], blasts:[{type,r,c,color}], made:[{r,c,gem,from}], falls:[{gem,r,c,fromR}], center }
     Butterflies adds { flown:[{gem,r,c}], out } and { hatched:[{gem,r,c}] } after them. */
  P.play = function (a, b) {
    if (!this.canSwap(a, b)) return null;
    var combo = this._special(a, b);
    this._swapCells(a, b); this.moves++;
    var steps = this._run(combo ? this._combo(a, b) : this._match([b, a]));
    return this.fly ? this._flight(steps) : steps;
  };

  /* ---------- Butterflies ---------- */
  // After a move each butterfly trades places with the gem above it. One already on the top row gets away.
  P._flight = function (steps) {
    var r, c, t, out = null, seen = {}, flown = [], n;
    for (c = 0; c < N; c++) if (this.g[0][c].b && !out) out = { gem: this.g[0][c], r: 0, c: c };
    for (r = 1; r < N; r++) for (c = 0; c < N; c++) if (this.g[r][c].b && !this.g[r - 1][c].b) {
      t = this.g[r - 1][c]; this.g[r - 1][c] = this.g[r][c]; this.g[r][c] = t; seen[this.g[r - 1][c].id] = seen[t.id] = 1;
    }
    this._each(function (x, r, c) { if (seen[x.id]) flown.push({ gem: x, r: r, c: c }); });
    if (flown.length || out) steps.push({ flown: flown, out: out });
    if (out) { this.over = true; return steps; }
    steps = steps.concat(this._run(this._match([])));
    this.brood += Math.min(MOST, FIRST + this.moves * FASTER); n = Math.floor(this.brood); this.brood -= n;
    if (n) steps.push({ hatched: this._hatch(n) });
    return steps;
  };
  P._hatch = function (n) {
    var free = [], out = [], c, x;
    for (c = 0; c < N; c++) if (!this.g[N - 1][c].s && !this.g[N - 1][c].b) free.push(c);
    while (n-- > 0 && free.length) { c = free.splice(Math.floor(this.rng() * free.length), 1)[0]; x = this.g[N - 1][c]; x.b = true; out.push({ gem: x, r: N - 1, c: c }); }
    return out;
  };
  // The highest butterfly a plain swap would free, as a row number, or N if none.
  P.catches = function (a, b) {
    var best = N, self = this; this._swapCells(a, b);
    this._runs().forEach(function (run) { run.cells.forEach(function (x) { if (self.g[x.r][x.c].b) best = Math.min(best, x.r); }); });
    this._swapCells(a, b); return best;
  };

  P._run = function (step) {
    var steps = [], cascade = 1;
    while (step) {
      step.cascade = cascade;
      step.points = Math.round(step.base * (1 + (cascade - 1) * 0.5) / 10) * 10;
      this.score += step.points; this.progress = this.zen || this.fly ? this.progress + step.points : Math.min(this.goal, this.progress + step.points);
      this.bestCascade = Math.max(this.bestCascade, cascade);
      step.freed = step.cleared.filter(function (x) { return x.gem.b; }).length; this.freed += step.freed;
      step.falls = this._collapse();
      steps.push(step);
      cascade++;
      step = this._match([]);
    }
    return steps;
  };

  // Once per game (as often as needed in Zen and Butterflies) a board with no moves is rearranged instead of ending it. Gems keep their ids so the screen can slide them.
  // Butterflies stay where they are.
  P.shuffle = function () {
    if (this.shuffled && !this.zen && !this.fly) return false;
    var all = [], spots = [], tries = 0, i, j, t, self = this; this.shuffled = true;
    this._each(function (x, r, c) { if (!x.b) { all.push(x); spots.push({ r: r, c: c }); } });
    do {
      // some sets of gems can't make a move however they lie, so after a while change the colours too
      if (++tries > 100) all.forEach(function (x) { if (!x.s) x.c = self._color(); });
      for (i = all.length - 1; i > 0; i--) { j = Math.floor(this.rng() * (i + 1)); t = all[i]; all[i] = all[j]; all[j] = t; }
      for (i = 0; i < all.length; i++) this.g[spots[i].r][spots[i].c] = all[i];
    } while (this._runs().length || this.findMoves().length < 3);
    return true;
  };

  // The end of a won game: every power gem left goes off, then unused moves pay out. Returns steps like play().
  P.finale = function () {
    var steps = [], before = this.score, round = 0, seeds, step, add = function (x, r, c) { if (x.s) seeds.push({ r: r, c: c }); };
    while (round++ < 6) {
      seeds = []; this._each(add); if (!seeds.length) break;
      step = this._detonate(seeds, []); step.center = seeds[0]; steps = steps.concat(this._run(step));
    }
    this.score += Math.max(0, PAR - this.moves) * MOVE_BONUS; this.bonus = this.score - before;
    return steps;
  };

  function key(r, c) { return r * N + c; }

  P._match = function (prefer) {
    var runs = this._runs(), self = this;
    if (!runs.length) return null;
    // merge crossing runs of one colour into groups
    var groups = [];
    runs.forEach(function (run) {
      var g = { color: run.color, runs: [run], cells: {} };
      run.cells.forEach(function (x) { g.cells[key(x.r, x.c)] = x; });
      groups = groups.filter(function (o) {
        var hit = Object.keys(o.cells).some(function (k) { return g.cells[k]; });
        if (hit) { Object.keys(o.cells).forEach(function (k) { g.cells[k] = o.cells[k]; }); g.runs = g.runs.concat(o.runs); }
        return !hit;
      });
      groups.push(g);
    });
    var seeds = [], made = [], base = 0, center = null;
    groups.forEach(function (g) {
      var ks = Object.keys(g.cells), longest = Math.max.apply(null, g.runs.map(function (x) { return x.cells.length; }));
      var crossed = g.runs.some(function (x) { return x.dir === 0; }) && g.runs.some(function (x) { return x.dir === 1; });
      var s = longest >= 5 ? 'prism' : crossed ? 'star' : longest === 4 ? 'flame' : null;
      ks.forEach(function (k) { seeds.push(g.cells[k]); });
      base += [0, 0, 0, 50, 120, 250][Math.min(5, ks.length)] + Math.max(0, ks.length - 5) * 100;
      var spot = null;
      prefer.forEach(function (p) { if (!spot && g.cells[key(p.r, p.c)]) spot = g.cells[key(p.r, p.c)]; });
      if (!spot && crossed) ks.forEach(function (k) {
        var n = g.runs.filter(function (run) { return run.cells.some(function (x) { return key(x.r, x.c) === +k; }); }).length;
        if (!spot && n > 1) spot = g.cells[k];
      });
      if (!spot) { var line = g.runs[0].cells; spot = line[Math.floor(line.length / 2)]; }
      if (!center) center = spot;
      if (s) made.push({ r: spot.r, c: spot.c, gem: self._gem(s === 'prism' ? PRISM : g.color, s), from: ks.map(function (k) { return g.cells[k]; }) });
    });
    var step = this._detonate(seeds, []);
    // a new special lands in the hole its match left behind
    made.forEach(function (m) { self.g[m.r][m.c] = m.gem; });
    step.made = made; step.base += base; step.center = center;
    return step;
  };

  // Clears the seeds and everything their power gems reach. 40 points per extra gem.
  P._detonate = function (seeds, blasts) {
    var hit = {}, queue = [], cleared = [], self = this, seedCount;
    function add(r, c) {
      if (r < 0 || c < 0 || r >= N || c >= N || hit[key(r, c)] || !self.g[r][c]) return;
      hit[key(r, c)] = true; queue.push({ r: r, c: c });
    }
    seeds.forEach(function (x) { add(x.r, x.c); });
    seedCount = queue.length;
    while (queue.length) {
      var p = queue.shift(), gem = this.g[p.r][p.c], i, j;
      cleared.push({ r: p.r, c: p.c, gem: gem });
      if (gem.s === 'flame') {
        blasts.push({ type: 'flame', r: p.r, c: p.c, color: gem.c });
        for (i = -1; i < 2; i++) for (j = -1; j < 2; j++) add(p.r + i, p.c + j);
      } else if (gem.s === 'star') {
        blasts.push({ type: 'star', r: p.r, c: p.c, color: gem.c });
        for (i = 0; i < N; i++) { add(p.r, i); add(i, p.c); }
      } else if (gem.s === 'prism' && !gem.spent) {
        var k = this._commonest();
        blasts.push({ type: 'prism', r: p.r, c: p.c, color: k });
        this._each(function (x, r, c) { if (x.c === k) add(r, c); });
      }
    }
    cleared.forEach(function (x) { self.g[x.r][x.c] = null; });
    return { cleared: cleared, blasts: blasts, made: [], base: (cleared.length - seedCount) * 40 + blasts.length * 100 };
  };
  P._each = function (f) { for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (this.g[r][c]) f(this.g[r][c], r, c); };
  P._commonest = function () {
    var n = [0, 0, 0, 0, 0, 0, 0, 0];
    this._each(function (x) { if (x.c !== PRISM) n[x.c]++; });
    return n.indexOf(Math.max.apply(null, n));
  };

  // Two power gems swapped into each other, or a prism swapped with anything. a and b are already swapped.
  P._combo = function (a, b) {
    var x = this.g[b.r][b.c], y = this.g[a.r][a.c], seeds = [a, b], blasts = [], self = this, i, j;
    if (x.s === 'prism' && y.s === 'prism') {
      x.spent = y.spent = true;
      blasts.push({ type: 'cataclysm', r: b.r, c: b.c, color: PRISM });
      this._each(function (g, r, c) { seeds.push({ r: r, c: c }); });
    } else if (x.s === 'prism' || y.s === 'prism') {
      var pr = x.s === 'prism' ? x : y, ot = pr === x ? y : x, at = pr === x ? b : a;
      pr.spent = true;
      blasts.push({ type: 'prism', r: at.r, c: at.c, color: ot.c });
      this._each(function (g, r, c) { if (g.c === ot.c) { if (ot.s && !g.s) g.s = ot.s; seeds.push({ r: r, c: c }); } });
    } else {
      var both = x.s === 'flame' && y.s === 'flame';
      blasts.push({ type: both ? 'nova' : 'cross', r: b.r, c: b.c, color: x.c });
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
        var dr = Math.abs(i - b.r), dc = Math.abs(j - b.c);
        if (both ? dr <= 2 && dc <= 2 : dr <= 1 || dc <= 1) seeds.push({ r: i, c: j });
      }
    }
    var step = this._detonate(seeds, blasts);
    step.base += 40 * step.cleared.length; step.center = b;
    return step;
  };

  P._collapse = function () {
    var falls = [], holes = [], r, c, self = this;
    for (c = 0; c < N; c++) {
      var w = N - 1;
      for (r = N - 1; r >= 0; r--) if (this.g[r][c]) {
        if (w !== r) { this.g[w][c] = this.g[r][c]; this.g[r][c] = null; falls.push({ gem: this.g[w][c], r: w, c: c, fromR: r }); }
        w--;
      }
      for (r = w; r >= 0; r--) holes.push({ r: r, c: c, fromR: r - w - 1 });
    }
    var wanted = [], help; if (this.fly) this._each(function (x) { if (x.b) wanted.push(x.c); }); help = Math.max(HELP, .85 - this.moves * .01);
    // Early on, redraw a refill that would leave no moves. After `mercy` moves the luck of the draw is real.
    var tries = this.moves < this.mercy ? 30 : 2;
    do holes.forEach(function (h) { self.g[h.r][h.c] = self._gem(wanted.length && self.rng() < help ? wanted[Math.floor(self.rng() * wanted.length)] : self._color()); });
    while (tries-- > 0 && !this._runs().length && !this.findMoves().length);
    holes.forEach(function (h) { falls.push({ gem: self.g[h.r][h.c], r: h.r, c: h.c, fromR: h.fromR, fresh: true }); });
    return falls;
  };

  if (typeof module !== 'undefined') module.exports = Engine; else root.Engine = Engine;
})(this);
