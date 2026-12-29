// Ce se învață din partidele analizate: greșelile de repetat și cifrele pentru statistici. Doar calcule, fără ecran.
import { FELURI, RELE, pierdereFixa, precizieDin, sansaLui } from './analiza.js';
import { fapte, linie } from './explica.js';
import { alta } from './tabla.js';

/** Temele greșelilor: numele, sfaturile scurte și puzzle-urile Lichess potrivite. */
export const TEME = {
  hanging: { nume: 'Hanging pieces', puzzle: ['hangingPiece'], sfaturi: ['Before you let go of a piece, look at every enemy piece and ask what it can take.', 'After your opponent moves, check what that move attacks before you look for your own plan.', 'Pieces that protect each other are hard to win. Loose pieces get lost.'] },
  free: { nume: 'Missed free material', puzzle: ['hangingPiece', 'trappedPiece'], sfaturi: ['Every move, look first at checks, then captures, then threats.', 'Count attackers and defenders. More attackers than defenders usually means you can take.', 'When your opponent moves a piece, ask what it stopped protecting.'] },
  fork: { nume: 'Forks', puzzle: ['fork'], sfaturi: ['Knights fork pieces that stand on squares of the same color.', 'A king and a loose piece on the same line or knight distance are a target.', 'Look for a safe square that hits two things at once, with check if possible.'] },
  pin: { nume: 'Pins and skewers', puzzle: ['pin', 'skewer'], sfaturi: ['Look along files, ranks and diagonals: what stands behind the first piece?', 'A pinned piece does not really defend anything. Attack it again.', 'Do not leave your king or queen in line with an enemy rook, bishop or queen.'] },
  discovered: { nume: 'Discovered attacks', puzzle: ['discoveredAttack'], sfaturi: ['A piece that moves away can open a line for the one behind it.', 'With a discovered check, the moving piece can take almost anything.', 'Watch enemy pieces lined up behind another piece of theirs.'] },
  mateMissed: { nume: 'Missed checkmates', puzzle: ['mateIn1', 'mateIn2'], sfaturi: ['When the enemy king is open, look at every check, even strange ones.', 'Count the king\'s escape squares, then look for the check that covers them.', 'If you are winning, slow down. There may already be a mate.'] },
  mateAllowed: { nume: 'Allowed checkmates', puzzle: ['backRankMate', 'mateIn1', 'defensiveMove'], sfaturi: ['Before each move, ask which checks your opponent has.', 'Give your castled king an escape square with h3 or h6 when the back rank is empty.', 'If enemy pieces gather near your king, bring a defender before attacking elsewhere.'] },
  tactic: { nume: 'Other tactics', puzzle: ['deflection', 'sacrifice', 'trappedPiece'], sfaturi: ['Look at forcing moves first: checks, captures and threats.', 'Work out your opponent\'s best reply, not the one you hope for.', 'Go one move further than feels necessary before you decide.'] },
  opening: { nume: 'Opening play', puzzle: ['opening'], sfaturi: ['Put a pawn in the center, develop knights and bishops, then castle.', 'Do not move the same piece twice early without a reason.', 'Keep the queen home until the small pieces are out.'] },
  endgame: { nume: 'Endgame play', puzzle: ['endgame'], sfaturi: ['Bring the king to the center once the queens are gone.', 'Passed pawns must be pushed. Rooks belong behind them.', 'Before trading into a pawn ending, count who gets a queen first.'] },
  position: { nume: 'Quiet moves', puzzle: ['middlegame', 'defensiveMove'], sfaturi: ['When nothing is forced, improve your worst piece.', 'Avoid pawn moves in front of your castled king.', 'Trade pieces when you are ahead in material, not when you are behind.'] },
};

const ZI = 86400, PAUZE = [0, 1, 3, 7, 16, 35];
/** Repetarea la intervale: ce știi revine tot mai rar, ce greșești revine a doua zi. */
export function repeta(x, bine, acum) {
  const treapta = bine ? Math.min(PAUZE.length, (x.treapta || 0) + 1) : 0;
  return { ...x, treapta, vazut: acum, scadent: acum + (bine ? PAUZE[Math.min(treapta, PAUZE.length - 1)] : 1) * ZI, stiut: treapta >= PAUZE.length };
}
export const deRepetat = (toate, acum) => toate.filter(x => !x.stiut && (x.scadent || 0) <= acum)
  .sort((a, b) => (a.vazut ? 0 : 1) - (b.vazut ? 0 : 1) || b.cand - a.cand);

/** Greșelile lui `eu` dintr-o partidă, gata de pus pe tablă. */
export function greseli(g, noduri, eu) {
  return noduri.flatMap((n, i) => {
    if (n.m?.color !== eu || !['gresit', 'gafa', 'ratat'].includes(n.r?.fel)) return [];
    const a = noduri[i - 1], [L1, L2] = a.ev.linii;
    // poziții în care orice mutare pierde la fel nu învață nimic
    if (!L1.pv[0] || sansaLui(L1, eu) < 8) return [];
    const bune = [L1, L2].filter(l => l && sansaLui(L1, eu) - sansaLui(l, eu) < 4 && (L1.mat === undefined || l.mat === L1.mat)).map(l => l.pv[0]);
    return [{ id: `${g.id}:${i}`, joc: g.id, i, cand: g.cand || 0, fen: a.fen, inainte: a.m?.uci, jucat: n.m.san, bune, L1, linie: linie(a.fen, L1.pv, 5), fel: n.r.fel, tema: fapte(noduri, i).tema, el: (eu === 'w' ? g.negru : g.alb).nume }];
  });
}

const secunde = t => t.split(':').reduce((s, x) => s * 60 + +x, 0);
/** Cât s-a gândit la fiecare mutare, din ceasurile partidei. */
export function timpi(pgn, noduri) {
  const [, baza, plus = 0] = pgn.match(/\[TimeControl "(\d+)(?:\+(\d+))?"\]/) || [];
  if (!baza) return [];
  return noduri.map((n, i) => {
    if (!i || !n.ceas) return null;
    const inainte = i > 2 ? noduri[i - 2].ceas : null;
    return Math.max(0, (inainte ? secunde(inainte) : +baza) + +plus - secunde(n.ceas));
  });
}

const PIESE = f => f.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length;
/** Etapa unei poziții: deschidere, joc de mijloc sau final. */
export const etapa = (fen, i) => (PIESE(fen) <= 6 ? 'Endgame' : i <= 20 && PIESE(fen) > 10 ? 'Opening' : 'Middlegame');

/** Cifrele unei partide, puține, ca să încapă sute. */
export function fisa(g, noduri, eu, R) {
  const jucator = eu === 'w' ? g.alb : g.negru, r = jucator.rez, t = timpi(g.pgn, noduri), pe = {};
  const teme = {}, graba = { rele: 0, releRapide: 0, mutari: 0, rapide: 0, secunde: 0 };
  noduri.forEach((n, i) => {
    if (n.m?.color !== eu) return;
    (pe[etapa(noduri[i - 1].fen, i)] ??= []).push(pierdereFixa(n));
    const rea = ['gresit', 'gafa', 'ratat'].includes(n.r.fel);
    if (rea) { const x = fapte(noduri, i).tema; teme[x] = (teme[x] || 0) + 1; }
    if (t[i] != null) { const repede = t[i] < 3; graba.mutari++; graba.secunde += t[i]; graba.rapide += repede; if (rea) { graba.rele++; graba.releRapide += repede; } }
  });
  const desc = noduri.at(-1).deschidere?.slice(4) || '';
  const sansaMax = Math.max(...noduri.map(n => sansaLui(n.ev.linii[0], eu)));
  return {
    id: g.id, cand: g.cand || 0, ritm: g.ritm, eu, rating: +jucator.rating || 0, rez: r === 'win' ? 1 : ['checkmated', 'timeout', 'resigned', 'abandoned', 'lose'].includes(r) ? 0 : 0.5,
    precizie: R[eu].precizie, numar: R[eu].numar, etape: Object.fromEntries(Object.entries(pe).map(([k, v]) => [k, [precizieDin(v), v.length]])),
    teme, graba, deschidere: desc.split(':')[0], avantaj: sansaMax >= 85,
  };
}

const medie = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
/** Adună fișele într-un singur tablou. */
export function aduna(fise) {
  const f = [...fise].sort((a, b) => a.cand - b.cand), pe = (cheia, filtru = () => true) => {
    const m = new Map();
    for (const x of f.filter(filtru)) { const k = cheia(x); if (k) m.set(k, [...(m.get(k) || []), x]); }
    return [...m].map(([nume, v]) => ({ nume, n: v.length, scor: medie(v.map(x => x.rez)) * 100, precizie: medie(v.map(x => x.precizie).filter(x => x != null)) })).sort((a, b) => b.n - a.n);
  };
  const teme = {}, numar = Object.fromEntries(Object.keys(FELURI).map(k => [k, 0])), graba = { rele: 0, releRapide: 0, mutari: 0, rapide: 0, secunde: 0 };
  for (const x of f) {
    for (const [k, v] of Object.entries(x.teme)) teme[k] = (teme[k] || 0) + v;
    for (const [k, v] of Object.entries(x.numar)) numar[k] += v;
    for (const k in graba) graba[k] += x.graba[k];
  }
  const etape = ['Opening', 'Middlegame', 'Endgame'].map(nume => {
    const v = f.map(x => x.etape[nume]).filter(x => x?.[0] != null), n = v.reduce((s, x) => s + x[1], 0);
    return { nume, n, precizie: n ? v.reduce((s, x) => s + x[0] * x[1], 0) / n : null };
  });
  const cuAvantaj = f.filter(x => x.avantaj);
  return {
    n: f.length, castigate: f.filter(x => x.rez === 1).length, remize: f.filter(x => x.rez === 0.5).length, pierdute: f.filter(x => x.rez === 0).length,
    precizie: medie(f.map(x => x.precizie).filter(x => x != null)), precizii: f.filter(x => x.precizie != null).map(x => ({ id: x.id, y: x.precizie })),
    culori: pe(x => (x.eu === 'w' ? 'White' : 'Black')), alb: pe(x => x.deschidere, x => x.eu === 'w').slice(0, 5), negru: pe(x => x.deschidere, x => x.eu === 'b').slice(0, 5),
    etape, numar, graba, teme: Object.entries(teme).sort((a, b) => b[1] - a[1]), scapate: { din: cuAvantaj.length, n: cuAvantaj.filter(x => x.rez < 1).length },
  };
}
