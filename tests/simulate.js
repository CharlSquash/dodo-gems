// node tests/simulate.js [goal]: how long a level lasts for a casual and a sharp player, and how often they lose
const Engine = require('../js/engine.js');
const goal = +process.argv[2] || 12000;
for (const [name, skill] of [['casual', 0], ['sharp', 1]]) {
  let win = 0, mv = [], casc = 0, sp = {}, sc = []; const G = 150;
  for (let i = 0; i < G; i++) {
    const e = new Engine({ goal }); let m;
    while (e.progress < goal && ((m = e.findMoves()).length || (e.shuffle() && (m = e.findMoves())))) {
      let best = m[Math.floor(Math.random() * m.length)];
      if (skill) best = m.map(x => { const g = e.g.map(r => r.slice()); e._swapCells(x[0], x[1]); const v = e._special(x[0], x[1]) ? 9 : e._runs().reduce((a, r) => a + r.cells.length, 0); e.g = g; return [v, x]; }).sort((a, b) => b[0] - a[0])[0][1];
      e.play(best[0], best[1]).forEach(s => { s.made.forEach(x => sp[x.gem.s] = (sp[x.gem.s] || 0) + 1); });
    }
    if (e.progress >= goal) { win++; mv.push(e.moves); e.finale(); sc.push(e.score); } casc += e.bestCascade;
  }
  mv.sort((a, b) => a - b); sc.sort((a, b) => a - b);
  console.log(name, 'wins', win / G, 'moves to win p10/50/90', mv[mv.length * .1 | 0], mv[mv.length >> 1], mv[mv.length * .9 | 0], 'winning score p10/50/90', sc[sc.length * .1 | 0], sc[sc.length >> 1], sc[sc.length * .9 | 0], 'best cascade avg', casc / G, 'specials/game', Object.keys(sp).map(k => k + ' ' + (sp[k] / G).toFixed(1)).join(', '));
}
