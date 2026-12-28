// node tests/simulate-butterflies.js [first faster help]: moves a Butterflies game lasts, and butterflies freed, for three kinds of player
const Engine = require('../js/engine.js');
if (process.argv[4]) Engine.tune(+process.argv[2], +process.argv[3], +process.argv[4]);
const G = 60, CAP = 600, any = m => m[Math.floor(Math.random() * m.length)];
const catching = (e, m) => m.map(x => [e.catches(x[0], x[1]), x]).filter(x => x[0] < 8).sort((a, b) => a[0] - b[0]);
// after a move: how close the remaining butterflies are to the top
const danger = e => { let d = e.over ? 1e6 : 0; e._each((g, r) => { if (g.b) d += Math.pow(2, 7 - r); }); return d; };
const players = {
  careless: (e, m) => any(m),
  casual: (e, m) => { const k = catching(e, m); return k.length && Math.random() < .75 ? k[0][1] : any(m); },
  // tries every move on a copy; refills are random, so it can't see what will fall
  sharp: (e, m) => { const o = e.save(); return m.map(x => { const f = new Engine({ fly: true }); f.load(o); f.play(x[0], x[1]); return [danger(f), x]; }).sort((a, b) => a[0] - b[0])[0][1]; }
};
const at = (a, q) => a.sort((x, y) => x - y)[Math.floor(a.length * q)];
for (const name in players) {
  const moves = [], freed = [];
  for (let i = 0; i < G; i++) {
    const e = new Engine({ fly: true });
    while (!e.over && e.moves < CAP) { let m = e.findMoves(); if (!m.length) { e.shuffle(); m = e.findMoves(); } const [a, b] = players[name](e, m); e.play(a, b); }
    moves.push(e.moves); freed.push(e.freed);
  }
  console.log(name.padEnd(9), 'moves p10/50/90', at(moves, .1), at(moves, .5), at(moves, .9), ' freed', at(freed, .1), at(freed, .5), at(freed, .9));
}
