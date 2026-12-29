// Calculele pentru puzzle-uri și robot, fără ecran.
import { Chess } from 'chess.js';
import { dinUci } from './tabla.js';

/** Un puzzle Lichess: prima mutare e a adversarului, restul e soluția. */
export function citestePuzzle(rand, teme) {
  const [fen, mutari, rating, t] = rand.split('|'), [prima, ...solutie] = mutari.split(' ');
  return { fen, prima, solutie, rating: +rating, teme: t.split('.').map(i => teme[i]) };
}
/** Alege un puzzle nevăzut, cât mai aproape de rating, cu tema cerută. */
export function alegePuzzle({ teme, p }, { rating, cerute = [], vazute = new Set() }, rnd = Math.random) {
  const idx = cerute.map(t => teme.indexOf(t)), potrivite = [];
  p.forEach((x, i) => {
    const [, , r, t] = x.split('|');
    if (!idx.length || t.split('.').some(k => idx.includes(+k))) potrivite.push([i, Math.abs(r - rating)]);
  });
  const noi = potrivite.filter(([i]) => !vazute.has(i)), v = (noi.length ? noi : potrivite).sort((a, b) => a[1] - b[1]).slice(0, 25);
  return v[Math.floor(rnd() * v.length)][0];
}
/** Elo obișnuit; primele 20 de puzzle-uri mișcă mai mult, ca să găsească repede nivelul. */
export const ratingNou = (eu, puzzle, bine, facute) => Math.max(100, Math.round(eu + (facute < 20 ? 60 : 24) * ((bine ? 1 : 0) - 1 / (1 + 10 ** ((puzzle - eu) / 400)))));
/** Mutarea e bună dacă e cea din soluție sau dacă dă mat. */
export function ePotrivita(fen, uci, asteptata) {
  if (uci === asteptata) return true;
  const c = new Chess(fen); c.move(dinUci(uci));
  return c.isCheckmate();
}

// ---------- Robotul ----------
// `abatere`: cât de prost cântărește mutările, în sutimi de pion; `orb`: cât de des mută la întâmplare. Ratingurile sunt estimări.
export const ROBOTI = [
  { nume: 'Pip', rating: 250, piesa: 'pawn', culoare: '#8a6d4b', fraza: 'I just learned how the pieces move. Go easy on me!', adancime: 2, abatere: 330, orb: 0.3 },
  { nume: 'Dot', rating: 450, piesa: 'pawn', culoare: '#4b7a8a', fraza: 'I like taking things. I forget to look at what you can take.', adancime: 3, abatere: 240, orb: 0.17 },
  { nume: 'Hopper', rating: 650, piesa: 'knight', culoare: '#6b7f3a', fraza: 'Watch out for my knights. I always do… mostly.', adancime: 4, abatere: 180, orb: 0.1 },
  { nume: 'Slant', rating: 850, piesa: 'bishop', culoare: '#7a5a8c', fraza: 'Long diagonals are my favorite roads.', adancime: 5, abatere: 135, orb: 0.06 },
  { nume: 'Brick', rating: 1100, piesa: 'rook', culoare: '#a0563f', fraza: 'Solid moves, straight lines. Make a mistake and I will use it.', adancime: 6, abatere: 95, orb: 0.03 },
  { nume: 'Castor', rating: 1400, piesa: 'rook', culoare: '#3f6fa0', fraza: 'I plan ahead. You should too.', adancime: 8, abatere: 60, orb: 0.01 },
  { nume: 'Regina', rating: 1800, piesa: 'queen', culoare: '#9c4668', fraza: 'I rarely give anything away for free.', adancime: 10, abatere: 28, orb: 0 },
  { nume: 'Stockfish', rating: 3200, piesa: 'king', culoare: '#3a3a3a', fraza: 'Full strength. Good luck!', adancime: 18, abatere: 0, orb: 0 },
];
const normal = rnd => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
/** Mutarea robotului: cea mai bună, văzută prin „ceața” nivelului lui. */
export function alegeMutare(linii, robot, fen, rnd = Math.random) {
  const c = new Chess(fen), semn = c.turn() === 'w' ? 1 : -1;
  if (robot.orb && rnd() < robot.orb) { const m = c.moves({ verbose: true }); const x = m[Math.floor(rnd() * m.length)]; return x.from + x.to + (x.promotion || ''); }
  const scor = l => (l.mat !== undefined ? Math.sign(l.mat) * semn * 2000 : Math.max(-1200, Math.min(1200, l.cp * semn)));
  return linii.map(l => ({ uci: l.pv[0], s: scor(l) + (robot.abatere ? normal(rnd) * robot.abatere : 0) })).sort((a, b) => b.s - a.s)[0].uci;
}

// ---------- Planul zilei ----------
export const ziua = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
const ieri = zi => { const d = new Date(zi + 'T12:00'); d.setDate(d.getDate() - 1); return ziua(d); };
export const PASI = ['greseli', 'puzzle', 'final'];
/** Planul de azi: cel început sau unul nou, care duce seria mai departe. */
export const planAzi = (p, zi, scadente, tema = '') => (p?.zi === zi ? p
  : { zi, tema, cota: { greseli: Math.min(3, scadente), puzzle: 5, final: 1 }, facut: { greseli: 0, puzzle: 0, final: 0 }, serie: p?.serie || 0, ultima: p?.ultima || null });
export const planGata = p => PASI.every(k => p.facut[k] >= p.cota[k]);
export function avanseaza(p, pas) {
  const q = { ...p, facut: { ...p.facut, [pas]: p.facut[pas] + 1 } };
  if (planGata(q) && q.ultima !== q.zi) { q.serie = q.ultima === ieri(q.zi) ? q.serie + 1 : 1; q.ultima = q.zi; }
  return q;
}
/** Seria se pierde abia după o zi întreagă sărită. */
export const serieAcum = (p, zi) => (p?.ultima && [zi, ieri(zi)].includes(p.ultima) ? p.serie : 0);
