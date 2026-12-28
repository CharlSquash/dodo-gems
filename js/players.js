/* Who is playing, their saved game, and the shared top scores. No drawing. ES5 like the rest. */
(function (root) {
  'use strict';
  var MAX = 5, KEEP = 20, LONGEST = 10;

  // store is the saved object. Older saves had one best and one game with no name on them.
  function Players(store) {
    this.s = store;
    store.players = (Array.isArray(store.players) ? store.players : []).filter(function (p) { return p && p.id && typeof p.name === 'string'; });
    store.players.forEach(function (p) { p.best = +p.best || 0; p.place = +p.place || 0; p.open = +p.open || 1; p.flyBest = +p.flyBest || 0; });
    store.scores = (Array.isArray(store.scores) ? store.scores : []).filter(function (x) { return x && x.score > 0; });
    store.flyScores = (Array.isArray(store.flyScores) ? store.flyScores : []).filter(function (x) { return x && x.score > 0; });
    if (!this.get(store.who)) store.who = null;
  }
  Players.MAX = MAX; Players.LONGEST = LONGEST;
  var P = Players.prototype;
  P.get = function (id) { return this.s.players.filter(function (p) { return p.id === id; })[0] || null; };
  P.me = function () { return this.get(this.s.who); };
  P.pick = function (id) {
    var s = this.s, p = this.get(id); if (!p) return; s.who = id;
    // the first person to pick a name takes over the old nameless save
    if (s.best || s.game) {
      if (s.best > p.best) { p.best = s.best; if (!s.game || s.game.score !== s.best) this._add({ who: id, score: s.best }); }
      if (!p.game) p.game = s.game;
      s.best = 0; s.game = null;
    }
  };
  P.taken = function (name, id) { return this.s.players.some(function (p) { return p.id !== id && p.name.toLowerCase() === name.toLowerCase(); }); };
  P.add = function (name) {
    if (this.s.players.length >= MAX) return null;
    var id = 1 + Math.max.apply(null, [0].concat(this.s.players.map(function (p) { return p.id; })));
    this.s.players.push({ id: id, name: name, best: 0, game: null, zen: null, fly: null, flyBest: 0, place: 0, open: 1 }); return id;
  };
  P.rename = function (id, name) { this.get(id).name = name; };
  P.remove = function (id) {
    this.s.players = this.s.players.filter(function (p) { return p.id !== id; });
    this.s.scores = this.s.scores.filter(function (x) { return x.who !== id; });
    this.s.flyScores = this.s.flyScores.filter(function (x) { return x.who !== id; });
    if (this.s.who === id) this.s.who = null;
  };
  P._add = function (x, name) { name = name || 'scores'; this.s[name].push(x); this.s[name].sort(function (a, b) { return b.score - a.score || (a.moves || 999) - (b.moves || 999); }); this.s[name] = this.s[name].slice(0, KEEP); };
  // Puts a finished or abandoned game on the list and returns its place, or 0 if it didn't make it.
  P.bank = function (game, goal) {
    var p = this.me(); if (!p) return 0; p.game = null; this.last = null; if (!game || !(game.score > 0)) return 0;
    p.best = Math.max(p.best, game.score);
    this.last = { who: p.id, score: game.score, moves: game.moves, day: Math.min(1, game.progress / goal), place: p.place };
    this._add(this.last); return this.s.scores.indexOf(this.last) + 1;
  };
  // The same for Butterflies, which has its own list: its score is the number freed.
  P.bankFly = function (game) {
    var p = this.me(); if (!p) return 0; p.fly = null; this.last = null; if (!game || !(game.freed > 0)) return 0;
    p.flyBest = Math.max(p.flyBest, game.freed); this.last = { who: p.id, score: game.freed, moves: game.moves };
    this._add(this.last, 'flyScores'); return this.s.flyScores.indexOf(this.last) + 1;
  };

  if (typeof module !== 'undefined') module.exports = Players; else root.Players = Players;
})(this);
