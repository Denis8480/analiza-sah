// Alege puzzle-urile din baza Lichess (CC0). Fișierul e amestecat, deci ajunge un început de vreo 45 MB:
//   curl -r 0-45000000 -o p.zst https://database.lichess.org/lichess_db_puzzle.csv.zst && node unelte/puzzle.mjs p.zst
import { createZstdDecompress } from 'node:zlib';
import { createReadStream, writeFileSync } from 'node:fs';
const TEME = ['hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'mateIn1', 'mateIn2', 'mateIn3', 'backRankMate', 'trappedPiece', 'deflection', 'sacrifice', 'defensiveMove', 'opening', 'middlegame', 'endgame'];
const PE_TREAPTA = 420, trepte = {};
let rest = '';
const linie = l => {
  const [, fen, mutari, rating, dev, pop, jucat, teme] = l.split(',');
  const r = +rating, t = Math.floor(r / 100);
  if (!(r >= 400 && r < 2200) || +dev > 95 || +pop < (r < 700 ? 80 : 90) || +jucat < (r < 700 ? 200 : 1000)) return;
  const v = (trepte[t] ??= []), k = teme.split(' ').map(x => TEME.indexOf(x)).filter(x => x >= 0);
  if (v.length < PE_TREAPTA && k.length) v.push([fen, mutari, r, k.join('.')].join('|'));
};
const d = createZstdDecompress();
d.on('data', b => { const x = (rest + b).split('\n'); rest = x.pop(); x.forEach(linie); });
const gata = () => {
  const p = Object.values(trepte).flat(), numar = TEME.map((_, i) => p.filter(x => x.split('|')[3].split('.').includes(String(i))).length);
  writeFileSync('app/puzzle.json', JSON.stringify({ teme: TEME, p }));
  console.log(p.length, 'puzzle-uri', Object.entries(trepte).map(([k, v]) => k + '00:' + v.length).join(' '), TEME.map((t, i) => t + ' ' + numar[i]).join(', '));
};
d.on('end', gata); d.on('error', e => { if (e.code === 'Z_BUF_ERROR') gata(); else throw e; });
createReadStream(process.argv[2]).pipe(d);
