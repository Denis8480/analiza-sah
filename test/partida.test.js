// Proba întreagă, cu Stockfish adevărat (varianta mică): Partida de la Operă, Morphy 1858.
import test from 'node:test';
import assert from 'node:assert/strict';
import { citestePgn, rezumat } from '../app/analiza.js';
import { explica } from '../app/explica.js';
import { analizeaza, motorNode } from '../unelte/incearca.mjs';

test('Partida de la Operă', { timeout: 60000 }, async () => {
  const motor = await motorNode('lite-single');
  try {
    const { noduri } = citestePgn('1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0');
    await analizeaza(motor, noduri, 'rapid');
    assert.equal(noduri[1].r.fel, 'carte');
    assert.equal(noduri[19].r.fel, 'genial', '10.Nxb5');
    assert.equal(noduri[31].r.fel, 'genial', '16.Qb8+');
    assert.equal(noduri[32].r.fel, 'fortat');
    assert.match(explica(noduri, 33, 'w').text.join(' '), /Dai mat/);
    assert.ok(['gresit', 'gafa'].includes(noduri[18].r.fel), '9...b5');
    const r = rezumat(noduri);
    assert.ok(r.w.precizie > 90 && r.b.precizie < r.w.precizie);
    for (let i = 1; i < noduri.length; i++) assert.ok(explica(noduri, i, 'w').text.length, `explicație la mutarea ${i}`);
  } finally { motor.inchide(); }
});
