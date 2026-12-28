import test from 'node:test';
import assert from 'node:assert/strict';
import { bilant, capturi, eSacrificiu, joaca, tactici } from '../app/tabla.js';

test('o piesă apărată destul nu e pradă', () => {
  // calul de pe e5 e apărat de pionul d6: turnul nu îl câștigă
  assert.deepEqual(capturi('4k3/8/3p4/4n3/8/8/8/4R1K1 w - - 0 1'), []);
  assert.equal(capturi('4k3/8/8/4n3/8/8/8/4R1K1 w - - 0 1')[0].castig, 3);
});
test('captura ilegală (piesă legată) nu se pune', () => {
  // turnul e2 e legat de rege pe coloana e, deci nu poate lua pe a2
  assert.deepEqual(capturi('4r1k1/8/8/8/8/8/n3R3/4K3 w - - 0 1').filter(x => x.to === 'a2'), []);
});
test('furculița calului: rege și turn', () => {
  const t = tactici('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7').find(x => x.tip === 'furculita');
  assert.deepEqual(t.tinte.map(x => x.sq), ['e8', 'a8']);
});
test('legătura de rege', () => {
  assert.equal(tactici('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5')[0].tip, 'legatura');
});
test('sacrificiu: dama dată, nu schimb egal', () => {
  const schimb = joaca('3qk3/8/8/8/8/8/8/3QK3 w - - 0 1', 'd1d8');
  assert.equal(eSacrificiu(schimb.m, schimb.fen), false);
  const s = joaca('4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16', 'b3b8');
  assert.equal(eSacrificiu(s.m, s.fen), true);
});
test('materialul se numără când se termină schimburile', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  assert.equal(bilant(fen, ['f3e5', 'c6e5', 'd2d4'], 'w'), -2);
});
