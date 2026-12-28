// node --test tests/
const test = require('node:test'), assert = require('node:assert');
const Engine = require('../js/engine.js');
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// A board with no matches and no accidental runs; tests paint what they need on top.
function board(rows) {
  const e = new Engine({ rng: rng(5) });
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) e.g[r][c] = e._gem((r * 2 + c) % 5 + 0);
  rows.forEach(([r, c, k, s]) => { e.g[r][c] = e._gem(k, s); });
  return e;
}
const at = (r, c) => ({ r, c });
const full = e => e.g.every(row => row.every(x => x));

test('new boards have no ready-made matches and have moves', () => {
  for (let i = 0; i < 200; i++) { const e = new Engine({ rng: rng(i) }); assert.equal(e._runs().length, 0); assert.ok(e.findMoves().length >= 3); }
});
test('illegal swaps change nothing', () => {
  const e = board([]), before = JSON.stringify(e.save());
  assert.equal(e.play(at(0, 0), at(0, 2)), null); assert.equal(e.play(at(0, 0), at(1, 1)), null);
  assert.equal(JSON.stringify(e.save()), before);
});
test('three in a row scores 50 and refills', () => {
  const e = board([[0, 0, 6], [0, 1, 6], [1, 2, 6]]);
  const s = e.play(at(1, 2), at(0, 2));
  assert.equal(s[0].cleared.length, 3); assert.equal(s[0].points, 50); assert.equal(s[0].made.length, 0); assert.ok(full(e));
});
test('four makes a flame where the player moved', () => {
  const e = board([[7, 0, 6], [7, 1, 6], [6, 2, 6], [7, 3, 6]]);
  const s = e.play(at(6, 2), at(7, 2));
  assert.equal(s[0].made[0].gem.s, 'flame'); assert.deepEqual([s[0].made[0].r, s[0].made[0].c], [7, 2]);
});
test('L shape makes a star, five makes a prism', () => {
  let e = board([[7, 0, 6], [7, 1, 6], [6, 2, 6], [5, 2, 6], [7, 3, 6]]);
  e.g[7][2] = e._gem(5); e.g[7][3] = e._gem(6); e.g[7][4] = e._gem(5);
  let s = e.play(at(7, 3), at(7, 2)); assert.equal(s[0].made[0].gem.s, 'star');
  e = board([[7, 0, 6], [7, 1, 6], [6, 2, 6], [7, 3, 6], [7, 4, 6]]);
  s = e.play(at(6, 2), at(7, 2)); assert.equal(s[0].made[0].gem.s, 'prism'); assert.equal(s[0].made[0].gem.c, Engine.PRISM);
});
test('flame clears 3x3, star clears row and column', () => {
  let e = board([[4, 3, 6, 'flame'], [4, 4, 6], [3, 5, 6]]);
  let s = e.play(at(3, 5), at(4, 5)); assert.equal(s[0].cleared.length, 10);
  e = board([[4, 3, 6, 'star'], [4, 4, 6], [3, 5, 6]]);
  s = e.play(at(3, 5), at(4, 5)); assert.equal(s[0].cleared.length, 15);
});
test('prism takes every gem of the swapped colour; double prism takes the board', () => {
  let e = board([[4, 4, 7, 'prism']]); const k = e.g[4][5].c; let n = 0; e._each(g => { if (g.c === k) n++; });
  let s = e.play(at(4, 4), at(4, 5)); assert.equal(s[0].cleared.length, n + 1); assert.equal(s[0].blasts.length, 1);
  e = board([[4, 4, 7, 'prism'], [4, 5, 7, 'prism']]);
  s = e.play(at(4, 4), at(4, 5)); assert.equal(s[0].cleared.length, 64); assert.equal(s[0].blasts.length, 1); assert.ok(full(e));
});
test('two power gems always combine', () => {
  let e = board([[4, 4, 5, 'flame'], [4, 5, 6, 'flame']]); let s = e.play(at(4, 4), at(4, 5)); assert.equal(s[0].blasts[0].type, 'nova'); assert.ok(s[0].cleared.length >= 25);
  e = board([[4, 4, 5, 'flame'], [4, 5, 6, 'star']]); s = e.play(at(4, 4), at(4, 5)); assert.equal(s[0].blasts[0].type, 'cross'); assert.ok(s[0].cleared.length >= 39);
});
test('save and load round-trip; damaged saves are refused', () => {
  const e = new Engine({ rng: rng(9) }), o = JSON.parse(JSON.stringify(e.save())), f = new Engine();
  assert.ok(f.load(o)); assert.deepEqual(f.save(), e.save());
  for (const bad of [null, {}, { ...o, g: [] }, { ...o, v: 2 }, { ...o, g: o.g.map(() => [[9, null]]) }, { ...o, g: o.g.map(r => r.map(() => null)) }]) assert.equal(f.load(bad), false);
});
for (const fly of [false, true]) test('steps describe exactly where every gem ends up, over whole games' + (fly ? ' of Butterflies' : ''), () => {
  for (let i = 0; i < 25; i++) {
    const e = new Engine({ rng: rng(100 + i), fly }), pick = rng(i);
    for (let t = 0; t < 80; t++) {
      const m = e.findMoves(); if (!m.length || e.over) break;
      const [a, b] = m[Math.floor(pick() * m.length)];
      const v = e.g.map(r => r.map(x => x.id)); [v[a.r][a.c], v[b.r][b.c]] = [v[b.r][b.c], v[a.r][a.c]];
      const steps = e.play(a, b); assert.ok(steps && steps.length);
      for (const s of steps) {
        if (s.flown) { s.flown.forEach(x => { v[x.r][x.c] = x.gem.id; }); continue; }
        if (s.hatched) { s.hatched.forEach(x => { assert.equal(x.r, 7); assert.equal(v[7][x.c], x.gem.id); assert.ok(x.gem.b); }); continue; }
        s.cleared.forEach(x => { assert.equal(v[x.r][x.c], x.gem.id); v[x.r][x.c] = 0; });
        s.made.forEach(x => { v[x.r][x.c] = x.gem.id; });
        s.falls.filter(f => !f.fresh).forEach(f => { assert.equal(v[f.fromR][f.c], f.gem.id); v[f.fromR][f.c] = 0; v[f.r][f.c] = f.gem.id; });
        s.falls.filter(f => f.fresh).forEach(f => { assert.ok(f.fromR < 0); assert.equal(v[f.r][f.c], 0); v[f.r][f.c] = f.gem.id; });
      }
      assert.deepEqual(v, e.g.map(r => r.map(x => x.id))); if (!e.over) assert.equal(e._runs().length, 0);
    }
  }
});
test('a stuck board is shuffled once, keeping its gems', () => {
  for (let i = 0; i < 50; i++) {
    const e = new Engine({ rng: rng(i) }), ids = b => b.g.flat().map(x => x.id).sort((a, c) => a - c).join();
    e.g[3][3].s = 'flame'; const before = ids(e);
    assert.equal(e.shuffle(), true); assert.equal(ids(e), before); assert.equal(e._runs().length, 0); assert.ok(e.findMoves().length >= 3);
    assert.equal(e.g.flat().filter(x => x.s === 'flame').length, 1);
    const f = new Engine(); f.load(JSON.parse(JSON.stringify(e.save()))); assert.equal(f.shuffle(), false);
  }
});
test('Zen runs past the goal and shuffles whenever it is stuck', () => {
  const e = new Engine({ rng: rng(3), goal: 500, zen: true }), pick = rng(4);
  for (let t = 0; t < 300; t++) { let m = e.findMoves(); if (!m.length) { assert.ok(e.shuffle()); m = e.findMoves(); } const [a, b] = m[Math.floor(pick() * m.length)]; assert.ok(e.play(a, b)); }
  assert.equal(e.progress, e.score); assert.ok(e.progress > 500);
  for (let i = 0; i < 3; i++) assert.equal(e.shuffle(), true);
});
const bugs = e => { const o = []; e._each((g, r, c) => { if (g.b) o.push([r, c]); }); return o; };
test('butterflies climb one row a move, together, and one off the top ends the game', () => {
  const e = board([[0, 0, 6], [0, 1, 6], [1, 2, 6]]); e.fly = true;
  e.g[5][6].b = e.g[6][6].b = true; const ids = [e.g[5][6].id, e.g[6][6].id];
  const s = e.play(at(1, 2), at(0, 2)); assert.equal(e.over, false);
  assert.ok(s.some(x => x.flown)); assert.deepEqual([e.g[4][6].id, e.g[5][6].id], ids);
  const f = board([[0, 0, 6], [0, 1, 6], [1, 2, 6]]); f.fly = true; f.g[0][7].b = true;
  const last = f.play(at(1, 2), at(0, 2)).pop(); assert.equal(f.over, true); assert.equal(last.out.c, 7);
});
test('matching or blasting a butterfly frees it, even from the top row', () => {
  let e = board([[0, 0, 6], [0, 1, 6], [1, 2, 6]]); e.fly = true; e.g[0][0].b = true;
  assert.equal(e.catches(at(1, 2), at(0, 2)), 0); e.play(at(1, 2), at(0, 2)); assert.equal(e.freed, 1); assert.equal(e.over, false);
  e = board([[4, 3, 6, 'flame'], [4, 4, 6], [3, 5, 6]]); e.fly = true; e.g[3][2].b = true;
  assert.equal(e.catches(at(3, 5), at(4, 5)), 8); e.play(at(3, 5), at(4, 5)); assert.equal(e.freed, 1);
});
test('Butterflies starts with one, saves them, and leaves them put in a shuffle', () => {
  const e = new Engine({ rng: rng(2), fly: true }); assert.equal(bugs(e).length, 1); assert.equal(bugs(e)[0][0], 7);
  e.g[2][3].b = true; e.freed = 4; const was = bugs(e);
  const f = new Engine({ fly: true }); assert.ok(f.load(JSON.parse(JSON.stringify(e.save())))); assert.deepEqual(bugs(f), was); assert.equal(f.freed, 4);
  for (let i = 0; i < 3; i++) { assert.ok(f.shuffle()); assert.deepEqual(bugs(f), was); assert.ok(f.findMoves().length >= 3); }
});
test('Journey and Zen never have butterflies', () => {
  for (const zen of [false, true]) { const e = new Engine({ rng: rng(8), zen }); for (let i = 0; i < 40; i++) { const m = e.findMoves(); if (!m.length) break; e.play(...m[0]); } assert.equal(bugs(e).length, 0); }
});
test('gems that cannot make a move get new colours in a shuffle', () => {
  const e = new Engine({ rng: rng(1) }); let n = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) e.g[r][c].c = n++ < 2 ? 1 : 0;
  assert.ok(e.shuffle()); assert.ok(e.findMoves().length >= 3);
});
test('the finale fires every power gem and pays for unused moves', () => {
  const e = board([[2, 2, 1, 'flame'], [5, 5, 2, 'star'], [6, 1, 7, 'prism']]); e.moves = 60; e.score = 8000;
  const s = e.finale(); assert.ok(s.length); assert.ok(s[0].blasts.length >= 3); assert.ok(full(e));
  assert.ok(e.bonus > 3000); assert.equal(e.score, 8000 + e.bonus);
  const q = board([]); q.moves = 130; assert.equal(q.finale().length, 0); assert.equal(q.bonus, 0);
});
