import test from 'node:test';
import assert from 'node:assert/strict';
import { citestePgn, clasifica, evalFinal, nivel, nod, pantaLa, precizieMutare, sansa, scrieScor } from '../app/analiza.js';
import { citesteInfo } from '../app/motor.js';
import { joaca } from '../app/tabla.js';
import { idDinText } from '../app/chesscom.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const pas = (fen, uci, linii, dupa, opt) => clasifica({ fen, ev: { linii } }, { ...nod(joaca(fen, uci).m), ev: { linii: [dupa] } }, opt).fel;
const l = (cp, ...pv) => ({ cp, pv });

test('șansele sunt simetrice', () => {
  assert.equal(sansa({ cp: 0 }), 50);
  assert.ok(Math.abs(sansa({ cp: 130 }) + sansa({ cp: -130 }) - 100) < 1e-9);
  assert.equal(sansa({ mat: -3 }), 0);
  assert.equal(sansa({ mat: 0, castiga: 'w' }), 100);
});
test('pragurile publicate de chess.com', () => {
  const L = [l(0, 'e2e4'), l(0, 'd2d4')];
  assert.equal(pas(START, 'e2e4', L, l(0)), 'top');
  assert.equal(pas(START, 'a2a3', L, l(-15)), 'excelent');
  assert.equal(pas(START, 'a2a3', L, l(-40)), 'bun');
  assert.equal(pas(START, 'a2a3', L, l(-80)), 'imprecis');
  assert.equal(pas(START, 'a2a3', L, l(-150)), 'gresit');
  assert.equal(pas(START, 'a2a3', L, l(-400)), 'gafa');
});
test('ratingul schimbă judecata', () => {
  const L = [l(0, 'e2e4'), l(0, 'd2d4')];
  assert.equal(pas(START, 'a2a3', L, l(-280), { rating: 2400 }), 'gafa');
  assert.equal(pas(START, 'a2a3', L, l(-280), { rating: 400 }), 'gresit');
  // partida câștigată oricum: ratatul unui mat lung nu devine gafă la începători
  assert.equal(pas(START, 'a2a3', [{ mat: 9, pv: ['e2e4'] }, l(900, 'd2d4')], l(1200), { rating: 400 }), 'excelent');
  assert.ok(pantaLa(500) < pantaLa(2000) && pantaLa(2000) < pantaLa(2500));
});
test('nivelul partidei stă în jurul ratingului', () => {
  assert.ok(Math.abs(nivel(75, 1300, 30) - 1300) <= 150);
  assert.ok(nivel(95, 1300, 30) > nivel(60, 1300, 30));
  assert.equal(nivel(95, 1300, 4), null);
  assert.equal(nivel(95, undefined, 30), null);
});
test('vicleană: amenință mat și are un singur răspuns bun', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3';
  const joc = linii => clasifica({ fen, ev: { linii: [l(30, 'g1f3'), l(20, 'b1c3')] } }, { ...nod(joaca(fen, 'd1h5').m), ev: { linii } }).fel;
  assert.equal(joc([l(-10, 'g7g6'), { mat: 1, pv: ['g8f6'] }]), 'viclean');
  assert.equal(joc([l(-10, 'g7g6'), l(0, 'd8e7')]), 'bun');
});
test('singura mutare bună și ocazia ratată', () => {
  assert.equal(pas(START, 'e2e4', [l(50, 'e2e4'), l(-200, 'd2d4')], l(50)), 'critic');
  assert.equal(pas(START, 'a2a3', [l(400, 'e2e4'), l(0, 'd2d4')], l(0), { pierdereAdversar: 30 }), 'ratat');
});
test('negrul se judecă din partea lui', () => {
  const f = joaca(START, 'e2e4').fen;
  assert.equal(pas(f, 'a7a6', [l(20, 'e7e5'), l(30, 'c7c5')], l(420)), 'gafa');
});
test('precizia: fără pierdere 100, gafa aproape de 0', () => {
  assert.ok(precizieMutare(0) > 99.9);
  assert.ok(precizieMutare(60) < 10);
});
test('PGN chess.com cu ceasuri', () => {
  const { noduri } = citestePgn('[White "a"]\n[Black "b"]\n\n1. e4 {[%clk 0:02:59.3]} 1... e5 {[%clk 0:02:58]} 1/2-1/2');
  assert.deepEqual(noduri.slice(1).map(n => [n.m.san, n.ceas]), [['e4', '0:02:59.3'], ['e5', '0:02:58']]);
});
test('poziții terminate', () => {
  assert.equal(evalFinal('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3').linii[0].castiga, 'b');
  assert.equal(evalFinal('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').linii[0].cp, 0);
  assert.equal(evalFinal(START), null);
});
test('liniile UCI ies din partea albului, fără limite provizorii', () => {
  const i = 'info depth 12 seldepth 18 multipv 2 score cp 35 nodes 100 nps 1 pv e7e5 g1f3';
  assert.deepEqual(citesteInfo(i, true), { nr: 2, adancime: 12, linie: { cp: -35, pv: ['e7e5', 'g1f3'] } });
  assert.equal(citesteInfo('info depth 12 multipv 1 score cp 35 lowerbound nodes 1 pv e7e5'), null);
  assert.equal(citesteInfo('info depth 5 multipv 1 score mate -2 nodes 1 pv e7e5', true).linie.mat, 2);
});
test('scoruri scrise și linkuri', () => {
  assert.deepEqual([{ cp: 123 }, { cp: -7 }, { cp: 2 }, { mat: -4 }].map(scrieScor), ['+1.23', '-0.07', '+0.02', '-M4']);
  assert.equal(idDinText('Uite https://www.chess.com/game/live/123456?x=1'), '123456');
  assert.equal(idDinText('https://www.chess.com/play/online'), undefined);
});
