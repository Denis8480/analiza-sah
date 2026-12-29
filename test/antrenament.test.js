import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { ROBOTI, alegeMutare, alegePuzzle, citestePuzzle, ePotrivita, ratingNou } from '../app/antrenament.js';
import { TEME, aduna, deRepetat, etapa, fisa, greseli, repeta, timpi } from '../app/jurnal.js';
import { citestePgn, claseaza, rezumat } from '../app/analiza.js';
import { priceperi } from '../app/explica.js';
import { dinUci } from '../app/tabla.js';

const date = JSON.parse(readFileSync('app/puzzle.json'));

test('toate puzzle-urile se pot juca până la capăt', () => {
  assert.ok(date.p.length > 5000);
  for (const r of date.p) {
    const x = citestePuzzle(r, date.teme), c = new Chess(x.fen);
    for (const u of [x.prima, ...x.solutie]) c.move(dinUci(u));
    assert.equal(x.solutie.length % 2, 1, r);
    assert.ok(x.teme.every(Boolean));
  }
});
test('fiecare temă are puzzle-uri', () => {
  for (const t of Object.values(TEME)) for (const k of t.puzzle) assert.ok(date.teme.includes(k), k);
});
test('puzzle-ul ales e nevăzut, pe temă și aproape de rating', () => {
  const i = alegePuzzle(date, { rating: 900, cerute: ['fork'] }, () => 0), x = citestePuzzle(date.p[i], date.teme);
  assert.ok(x.teme.includes('fork') && Math.abs(x.rating - 900) < 100);
  assert.notEqual(alegePuzzle(date, { rating: 900, cerute: ['fork'], vazute: new Set([i]) }, () => 0), i);
});
test('ratingul urcă la reușită și coboară la greșeală', () => {
  assert.equal(ratingNou(800, 800, true, 0), 830); assert.equal(ratingNou(800, 800, false, 50), 788);
});
test('orice mat e bun ca răspuns', () => {
  const fen = '6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1';
  assert.ok(ePotrivita(fen, 'a1a8', 'b1b8')); assert.ok(!ePotrivita(fen, 'a1a7', 'b1b8'));
});
test('robotul: cel puternic joacă cea mai bună mutare, toți joacă legal', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', linii = [{ cp: 20, pv: ['e7e5'] }, { cp: 35, pv: ['c7c5'] }, { cp: 300, pv: ['g7g5'] }];
  assert.equal(alegeMutare(linii, ROBOTI.at(-1), fen), 'e7e5', 'negrul vrea scor mic');
  for (const r of ROBOTI) for (let i = 0; i < 40; i++) new Chess(fen).move(dinUci(alegeMutare(linii, r, fen)));
});
test('repetarea: ce știi se rărește, ce greșești revine a doua zi', () => {
  let x = { id: 'a', cand: 1 };
  x = repeta(x, true, 0); assert.equal(x.scadent, 86400);
  x = repeta(x, true, 0); assert.equal(x.scadent, 3 * 86400);
  assert.equal(repeta(x, false, 0).scadent, 86400);
  assert.deepEqual(deRepetat([x, { id: 'b', cand: 2 }], 10).map(y => y.id), ['b']);
});
test('fișa unei partide, greșelile și tabloul', () => {
  const pgn = '[TimeControl "180+2"]\n\n1. e4 {[%clk 0:02:58]} e5 {[%clk 0:03:00]} 2. Qh5 {[%clk 0:02:50]} Nc6 {[%clk 0:02:52]} 3. Bc4 {[%clk 0:02:51]} Nf6 {[%clk 0:02:53]} 4. Qxf7# {[%clk 0:02:50]} 1-0';
  const { noduri: n } = citestePgn(pgn), ev = (cp, ...pv) => ({ linii: pv.map((u, i) => ({ cp: cp + i, pv: [u] })) });
  [ev(20, 'e2e4'), ev(20, 'e7e5'), ev(20, 'g1f3'), ev(-30, 'b8c6'), ev(-20, 'f1c4'), ev(-20, 'g7g6'), { linii: [{ mat: 1, pv: ['h5f7'] }] }, { final: true, linii: [{ mat: 0, castiga: 'w', pv: [] }] }].forEach((e, i) => { n[i].ev = e; });
  claseaza(n, {}, {});
  assert.deepEqual(timpi(pgn, n).slice(1), [4, 2, 10, 10, 1, 1, 3]);
  const g = { id: 'x', cand: 5, ritm: 'blitz', pgn, alb: { nume: 'A', rating: 800, rez: 'win' }, negru: { nume: 'B', rating: 800, rez: 'checkmated' } };
  const [x, ...rest] = greseli(g, n, 'b');
  assert.equal(rest.length, 0); assert.equal(x.jucat, 'Nf6'); assert.equal(x.tema, 'mateAllowed'); assert.deepEqual(x.bune, ['g7g6']); assert.equal(x.inainte, 'f1c4');
  assert.deepEqual(priceperi(n, 'w').map(y => y.nume), ['Checkmate']);
  const R = rezumat(n), f = [fisa(g, n, 'w', R), fisa({ ...g, id: 'y' }, n, 'b', R)], A = aduna(f);
  assert.deepEqual([A.n, A.castigate, A.pierdute], [2, 1, 1]); assert.equal(A.teme[0][0], 'mateAllowed');
  assert.equal(etapa(n[0].fen, 1), 'Opening');
});
