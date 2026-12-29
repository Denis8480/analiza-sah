import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { avanseaza, planAzi, planGata, serieAcum } from '../app/antrenament.js';
import { cartonas, deCateOri, iesirea } from '../app/deschideri.js';
import { FINALURI, pozitie, scapat, stare } from '../app/finaluri.js';
import { citesteCopia, uneste } from '../app/copie.js';
import { citestePgn } from '../app/analiza.js';
import { motorNode } from '../unelte/incearca.mjs';

const carte = JSON.parse(readFileSync('app/deschideri.json'));

test('planul zilei: se umple, seria crește o dată pe zi și cade după o zi sărită', () => {
  let p = planAzi(null, '2026-12-31', 1, 'fork');
  assert.equal(p.cota.greseli, 1);
  for (const k of ['greseli', 'final', 'puzzle', 'puzzle', 'puzzle', 'puzzle']) p = avanseaza(p, k);
  assert.ok(!planGata(p)); p = avanseaza(p, 'puzzle'); assert.ok(planGata(p)); assert.equal(p.serie, 1);
  assert.equal(avanseaza(p, 'puzzle').serie, 1);
  let q = planAzi(p, '2027-01-01', 0); assert.equal(q.cota.greseli, 0); assert.equal(serieAcum(q, '2027-01-01'), 1);
  for (const k of ['final', 'puzzle', 'puzzle', 'puzzle', 'puzzle', 'puzzle']) q = avanseaza(q, k);
  assert.equal(q.serie, 2); assert.equal(serieAcum(q, '2027-01-03'), 0);
});
test('deschideri: ieșirea ta din carte, nu a adversarului', () => {
  const { noduri: n } = citestePgn('1. e4 e5 2. Nf3 a5 3. Bc4 a4');
  assert.equal(iesirea(n, carte, 'w'), null); assert.equal(iesirea(n, carte, 'b'), 4);
  const g = { id: 'x', alb: { nume: 'A' }, negru: { nume: 'B' } }, l = (cp, u) => ({ cp, pv: [u] });
  const c = cartonas(g, n, 4, { linii: [l(25, 'b8c6'), l(30, 'g8f6'), l(200, 'f7f6')] }, { linii: [l(110, 'f3e5')] }, carte, 'b');
  assert.deepEqual(c.bune, ['b8c6', 'g8f6']); assert.deepEqual(c.drum, ['e2e4', 'e7e5', 'g1f3']); assert.ok(c.dinCarte && c.nume);
  assert.equal(cartonas(g, n, 4, { linii: [l(25, 'b8c6')] }, { linii: [l(40, 'f3e5')] }, carte, 'b'), null, 'mutare bună');
  assert.equal(deCateOri({ a: 'p', b: 'p', c: 0 }).get('p'), 2);
});
test('finaluri: poziții legale, stări corecte', () => {
  for (const f of FINALURI) for (let i = 0; i < 60; i++) { const c = new Chess(pozitie(f)); assert.ok(!c.isGameOver()); assert.equal(c.turn(), f.eu || 'w'); }
  const q = FINALURI[0], h = FINALURI.find(f => f.id === 'hold');
  assert.equal(stare(new Chess('k7/1Q6/1K6/8/8/8/8/8 b - - 0 1'), q, 5), 'reusit');
  assert.equal(stare(new Chess('k7/8/1Q6/8/8/8/8/K7 b - - 0 1'), q, 5), 'ratat', 'pat');
  assert.equal(stare(new Chess('4k3/4P3/4K3/8/8/8/8/8 b - - 0 1'), h, 5), 'reusit', 'pat bun');
});
test('finaluri: Stockfish confirmă fiecare poziție', { timeout: 60000 }, async () => {
  await Promise.all(FINALURI.map(async f => {
    const m = await motorNode();
    try {
      const fen = pozitie(f), { linii: [l] } = await m.cauta({ start: fen, negru: f.eu === 'b', adancime: 22, timp: 2500, multipv: 1 });
      const s = (l.mat !== undefined ? Math.sign(l.mat) * 2000 : l.cp) * (f.eu === 'b' ? -1 : 1);
      assert.ok(!scapat(f, s) && (f.tel === 'win' || Math.abs(s) < 100), `${f.id} ${s}`);
    } finally { m.inchide(); }
  }));
});
test('copia: se citește curat și unirea nu pierde nimic', () => {
  const card = (id, vazut) => ({ id, joc: 'g', i: 3, cand: 1, fen: 'x', jucat: 'e4', el: 'B', bune: ['e2e4'], L1: { cp: 1, pv: ['e2e4'] }, fel: 'gafa', tema: 'fork', vazut });
  const x = citesteCopia(JSON.stringify({ tip: 'chess-review', utilizator: 'Ana', date: { greseli: { a: card('a', 9), rau: { id: 'rau', bune: ['<img>'] }, tema: { ...card('tema'), tema: 'constructor' } }, rush: { trei: 7, y: '<b>' }, puzzle: { rating: 'x' } } }));
  assert.deepEqual(Object.keys(x.date.greseli), ['a']); assert.deepEqual(x.date.rush, { trei: 7 }); assert.ok(!x.date.puzzle);
  assert.throws(() => citesteCopia('{}')); assert.throws(() => citesteCopia('nu'));
  const u = uneste('greseli', { a: card('a', 1), b: card('b') }, x.date.greseli); assert.equal(u.a.vazut, 9); assert.ok(u.b);
  assert.deepEqual(uneste('rush', { trei: 9 }, { trei: 7, viata: 3 }), { trei: 9, viata: 3 }); assert.deepEqual(uneste('finaluri', { q: 9 }, { q: 7 }), { q: 7 });
  const p = (zi, ultima, serie, n) => ({ zi, tema: '', cota: { greseli: 3, puzzle: 5, final: 1 }, facut: { greseli: n, puzzle: 0, final: 0 }, serie, ultima });
  assert.deepEqual([uneste('plan', p('2026-12-30', '2026-12-29', 4, 1), p('2026-12-30', '2026-12-28', 9, 2))].map(y => [y.serie, y.facut.greseli])[0], [4, 2]);
});
