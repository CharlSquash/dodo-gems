const test = require('node:test'), assert = require('node:assert');
const Players = require('../js/players.js');
const fresh = o => Object.assign({ best: 0, game: null }, o);

const two = o => { const p = new Players(fresh(o)); p.add('Ana'); p.add('Ben'); return p; };

test('starts with no names and nobody picked', () => {
  const p = new Players(fresh()); assert.deepEqual(p.s.players, []); assert.equal(p.me(), null); assert.equal(p.add('Ana'), 1);
});
test('the first pick takes over an old nameless save, once', () => {
  const p = two({ best: 5000, game: { score: 300 } });
  p.pick(1); p.pick(2);
  assert.equal(p.get(1).best, 5000); assert.equal(p.get(1).game.score, 300);
  assert.equal(p.get(2).best, 0); assert.equal(p.get(2).game, null); assert.equal(p.s.scores.length, 1);
});
test('scores are ranked across players, ties go to fewer moves', () => {
  const p = two();
  p.pick(1); assert.equal(p.bank({ score: 8000, moves: 70, progress: 8000 }, 8000), 1);
  p.pick(2); assert.equal(p.bank({ score: 8000, moves: 60, progress: 8000 }, 8000), 1);
  assert.equal(p.bank({ score: 100, moves: 3, progress: 100 }, 8000), 3);
  assert.equal(p.bank({ score: 0, moves: 0, progress: 0 }, 8000), 0);
  assert.equal(p.get(2).best, 8000);
});
test('saves survive a round trip; rename keeps scores and remove drops them', () => {
  let p = two(); p.pick(1); p.bank({ score: 500, moves: 9, progress: 500 }, 8000);
  p = new Players(JSON.parse(JSON.stringify(p.s))); p.rename(1, 'Marie');
  assert.equal(p.me().name, 'Marie'); assert.equal(p.s.scores.length, 1);
  p.remove(1); assert.equal(p.me(), null); assert.equal(p.s.scores.length, 0);
});
test('Butterflies has its own best and its own list', () => {
  let p = two(); p.pick(1); p.bank({ score: 900, moves: 9, progress: 900 }, 8000); p.me().fly = { freed: 12 };
  assert.equal(p.bankFly({ freed: 12, moves: 40 }), 1); assert.equal(p.me().fly, null); assert.equal(p.bankFly({ freed: 20, moves: 60 }), 1); assert.equal(p.bankFly({ freed: 0, moves: 8 }), 0);
  assert.equal(p.me().flyBest, 20); assert.equal(p.me().best, 900); assert.equal(p.s.scores.length, 1);
  p = new Players(JSON.parse(JSON.stringify(p.s))); assert.deepEqual(p.s.flyScores.map(x => x.score), [20, 12]);
  p.remove(1); assert.equal(p.s.flyScores.length, 0);
});
test('names clash regardless of case, and there is a limit', () => {
  const p = two(); assert.ok(p.taken('ana')); assert.ok(!p.taken('ana', 1));
  p.add('A'); p.add('B'); p.add('C'); assert.equal(p.add('D'), null);
});
