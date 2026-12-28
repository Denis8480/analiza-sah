// Face app/deschideri.json din lista de deschideri Lichess (CC0). Se rulează doar când vrem lista nouă.
import { writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
const carte = {};
for (const l of 'abcde') {
  const t = await (await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${l}.tsv`)).text();
  for (const rand of t.trim().split('\n').slice(1)) {
    const [eco, nume, pgn] = rand.split('\t');
    const c = new Chess();
    for (const m of pgn.split(' ').filter(x => !/^\d+\.$/.test(x))) {
      c.move(m);
      carte[c.fen().split(' ').slice(0, 4).join(' ')] ??= '';
    }
    carte[c.fen().split(' ').slice(0, 4).join(' ')] = `${eco} ${nume}`;
  }
}
writeFileSync('app/deschideri.json', JSON.stringify(carte));
console.log(Object.keys(carte).length, 'poziții');
