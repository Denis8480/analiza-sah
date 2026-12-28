// Analizează un PGN în terminal: node unelte/incearca.mjs partida.pgn [w|b] [rapid|normal|maxim]
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Motor, PUTERI } from '../app/motor.js';
import { FELURI, citestePgn, claseaza, evalFinal, rezumat, scrieScor } from '../app/analiza.js';
import { explica } from '../app/explica.js';

export function motorNode(varianta = 'lite-single') {
  const p = spawn(process.execPath, [`node_modules/stockfish/bin/stockfish-19${varianta === 'full' ? '' : '-' + varianta}.js`]);
  const t = { nume: 'node', fire: varianta === 'full' ? 6 : 1, hash: 64, trimite: l => p.stdin.write(l + '\n'), inchide: () => p.kill() };
  createInterface(p.stdout).on('line', l => t.peLinie?.(l));
  return new Motor(t).porneste();
}
export async function analizeaza(motor, noduri, putere, ratinguri) {
  const mutari = noduri.slice(1).map(n => n.m.uci);
  for (let i = 0; i < noduri.length; i++) {
    noduri[i].ev = evalFinal(noduri[i].fen) || await motor.cauta({ ...PUTERI[putere], start: noduri[0].fen, mutari: mutari.slice(0, i), negru: noduri[i].fen.split(' ')[1] === 'b' });
  }
  return claseaza(noduri, JSON.parse(readFileSync('app/deschideri.json')), ratinguri);
}
if (process.argv[1].endsWith('incearca.mjs')) {
  const motor = await motorNode(process.argv[5] || 'full');
  const { antet, noduri } = citestePgn(readFileSync(process.argv[2], 'utf8'));
  const t = Date.now(), ratinguri = { w: +antet.WhiteElo || undefined, b: +antet.BlackElo || undefined };
  await analizeaza(motor, noduri, process.argv[4] || 'normal', ratinguri);
  console.log(`${noduri.length - 1} mutări în ${(Date.now() - t) / 1000}s`);
  noduri.slice(1).forEach((n, k) => {
    const x = explica(noduri, k + 1, process.argv[3] || null);
    console.log(`${Math.floor(k / 2) + 1}${k % 2 ? '...' : '.'} ${x.titlu} [${scrieScor(n.ev.linii[0])}] ${FELURI[n.r.fel].semn} ${x.text.join(' ')}`);
  });
  console.log(JSON.stringify(rezumat(noduri, ratinguri), null, 1));
  motor.inchide();
}
