// Din evaluările motorului: șanse de câștig, felul fiecărei mutări, precizia. Fără interfață, se testează singur.
import { Chess } from 'chess.js';
import { alta, cheie, eSacrificiu, joaca, randulCeluilalt, tactici } from './tabla.js';

export const FELURI = {
  genial:   { nume: 'Brilliant',  fraza: 'is brilliant!',      culoare: '#26c2a3' },
  critic:   { nume: 'Great',      fraza: 'is a great move',    culoare: '#749bbf' },
  viclean:  { nume: 'Tricky',     fraza: 'is a tricky move',   culoare: '#7b61f0' },
  top:      { nume: 'Best',       fraza: 'is best',            culoare: '#81b64c' },
  gresit:   { nume: 'Mistake',    fraza: 'is a mistake',       culoare: '#ffa459' },
  ratat:    { nume: 'Miss',       fraza: 'is a miss',          culoare: '#ff7769' },
  gafa:     { nume: 'Blunder',    fraza: 'is a blunder',       culoare: '#fa412d' },
  excelent: { nume: 'Excellent',  fraza: 'is excellent',       culoare: '#81b64c' },
  bun:      { nume: 'Good',       fraza: 'is good',            culoare: '#95b776' },
  carte:    { nume: 'Book',       fraza: 'is a book move',     culoare: '#d5a47d' },
  imprecis: { nume: 'Inaccuracy', fraza: 'is an inaccuracy',   culoare: '#f7c631' },
  fortat:   { nume: 'Forced',     fraza: 'is forced',          culoare: '#96af8b' },
};
/** Primele șapte se văd mereu în rezumat, restul la cerere, ca pe chess.com. */
export const PRINCIPALE = 7;
export const RELE = ['imprecis', 'gresit', 'ratat', 'gafa'];

/** PGN -> pozițiile partidei. Nodul 0 e poziția de start, nodul i e după mutarea i. */
export function citestePgn(pgn) {
  const c = new Chess();
  c.loadPgn(pgn);
  const antet = c.getHeaders(), ist = c.history({ verbose: true });
  const start = ist[0]?.before || c.fen();
  const ceasuri = [...pgn.matchAll(/\[%clk ([\d:.]+)\]/g)].map(x => x[1]);
  const noduri = [{ fen: start }];
  ist.forEach((m, i) => noduri.push(nod(m, ceasuri.length === ist.length ? ceasuri[i] : undefined)));
  return { antet, noduri };
}
export const nod = (m, ceas) => ({
  fen: m.after, ceas,
  m: { san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, piece: m.piece, captured: m.captured, promotion: m.promotion, color: m.color },
});

/** Pozițiile terminate nu se dau motorului. */
export function evalFinal(fen) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { final: true, linii: [{ mat: 0, castiga: alta(c.turn()), pv: [] }] };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { final: true, linii: [{ cp: 0, pv: [] }] };
  return null;
}

/** Șansa albului, 0..100. Curba e cea publicată de Lichess, potrivită pe partide de oameni. */
export function sansa(l, panta = 0.00368208) {
  if (l.mat !== undefined) return (l.mat === 0 ? l.castiga === 'w' : l.mat > 0) ? 100 : 0;
  return 100 / (1 + Math.exp(-panta * Math.max(-1500, Math.min(1500, l.cp))));
}
export const sansaLui = (l, culoare, panta) => (culoare === 'w' ? sansa(l, panta) : 100 - sansa(l, panta));

// Ratingurile chess.com și Lichess nu sunt pe aceeași scară; trecerea asta e aproximativă.
const peLichess = r => 0.8 * r + 550;
// Sub ~1000 curba Lichess e prea blândă față de ce arată Game Review pe partide reale de 300-900.
const PANTA_MINIMA = 0.0034;
/**
 * Cât de repede devine un avantaj victorie, după rating: un începător câștigă mai rar din aceeași poziție.
 * Potrivit pe 25.737 de partide publice Lichess (unelte/calibreaza.mjs): 0.0019 la 1400, 0.0035 la 2200.
 */
export const pantaLa = rating => (rating ? Math.max(PANTA_MINIMA, Math.min(0.0045, 0.0019 + (peLichess(rating) - 1400) * 2e-6)) : undefined);

function pierdereSansa(L1, D, eu, rating) {
  const cat = panta => Math.max(0, sansaLui(L1, eu, panta) - sansaLui(D, eu, panta));
  const prag = L1.mat !== undefined || D.mat !== undefined ? 500 : 700;
  const decis = l => l.mat !== undefined || Math.abs(l.cp) >= prag;
  const aceeasiParte = (sansa(L1) > 50) === (sansa(D) > 50);
  // o partidă deja hotărâtă rămâne hotărâtă la orice rating
  return decis(L1) && decis(D) && aceeasiParte ? Math.min(cat(), cat(pantaLa(rating))) : cat(pantaLa(rating));
}

/** Bună sau imprecizie, dar cu o amenințare la care adversarul are un singur răspuns bun. */
function eViclean(a, b) {
  const m = b.m, [r1, r2] = b.ev.linii, el = alta(m.color);
  if (!r2 || sansaLui(r1, el) - sansaLui(r2, el) < 15 || (m.captured && a.m?.to === m.to)) return false;
  const fel = uci => {
    const x = joaca(a.fen, uci), dupa = randulCeluilalt(x.fen);
    if (eSacrificiu(x.m, x.fen)) return 'sacrificiu';
    if (tactici(a.fen, uci).some(t => t.tip === 'furculita')) return 'furculita';
    return dupa && new Chess(dupa).moves().some(s => s.endsWith('#')) ? 'mat' : null;
  };
  const f = fel(m.uci);
  return !!f && f !== fel(a.ev.linii[0].pv[0]);
}
export const matPentru = (l, culoare) => l.mat !== undefined && l.mat !== 0 && (l.mat > 0) === (culoare === 'w');
export function scrieScor(l) {
  if (!l) return '';
  if (l.mat !== undefined) return l.mat === 0 ? (l.castiga === 'w' ? '1-0' : '0-1') : (l.mat < 0 ? '-' : '') + 'M' + Math.abs(l.mat);
  if (Math.abs(l.cp) < 1) return '0.00';
  return (l.cp >= 0 ? '+' : '-') + (Math.abs(l.cp) / 100).toFixed(2);
}

/**
 * Felul mutării care duce din `a` în `b`. Pragurile sunt cele publicate de chess.com
 * (puncte așteptate pierdute: 0.02 / 0.05 / 0.10 / 0.20), cu șansa de câștig potrivită ratingului.
 */
export function clasifica(a, b, { inCarte = false, pierdereAdversar = 0, rating } = {}) {
  const m = b.m, eu = m.color, [L1, L2] = a.ev.linii;
  const inainte = sansaLui(L1, eu), dupa = sansaLui(b.ev.linii[0], eu);
  const eTop = L1.pv[0] === m.uci || (b.ev.final && b.ev.linii[0].mat === 0);
  const pierdere = eTop ? 0 : pierdereSansa(L1, b.ev.linii[0], eu, rating);
  const incepator = rating < 1200, pragCritic = incepator ? 7 : rating > 2000 ? 12 : 10;
  const gata = fel => ({ fel, pierdere, inainte, dupa, eTop });
  if (inCarte && pierdere < 10) return gata('carte');
  const legale = new Chess(a.fen).moves().length;
  if (legale === 1) return gata('fortat');
  if (b.ev.final && b.ev.linii[0].mat === 0) return gata('top');
  const alDoilea = L2 ? sansaLui(L2, eu) : inainte;
  const altfel = eTop ? alDoilea : inainte;
  if (pierdere < 2 && dupa >= 45 && altfel < 97 && eSacrificiu(m, b.fen)) return gata('genial');
  if (eTop) {
    const reia = m.captured && a.m?.captured && a.m.to === m.to;
    if (L2 && legale > 2 && inainte - alDoilea >= pragCritic && inainte >= 40 && !reia) return gata('critic');
    return gata('top');
  }
  const D = b.ev.linii[0], el = alta(eu);
  // ca la chess.com: matul în 1 nejucat e ocazie ratată chiar dacă partida rămâne câștigată
  if (matPentru(L1, eu) && (Math.abs(L1.mat) === 1 || (Math.abs(L1.mat) <= 3 && !matPentru(D, eu) && pierdere < 10))) return gata('ratat');
  // cine lasă mat în 1 a greșit și când era deja pierdut
  if (pierdere < 10 && matPentru(D, el) && Math.abs(D.mat) === 1 && !matPentru(L1, el)) return gata('gresit');
  if (pierdere >= 10 && pierdereAdversar >= 10 && dupa >= 45) return gata('ratat');
  if (pierdere >= 2 && pierdere < 10 && eViclean(a, b)) return gata('viclean');
  return gata(pierdere < 2 ? 'excelent' : pierdere < 5 ? 'bun' : pierdere < 10 ? 'imprecis' : pierdere < 20 ? 'gresit' : 'gafa');
}

/** Pune `r` (felul) și `deschidere` pe fiecare nod care are evaluare de o parte și de alta. */
export function claseaza(noduri, carte, ratinguri = {}, deLa = 1) {
  // `deLa`: la analiza în curs se clasează doar mutările noi
  let inCarte = noduri[deLa - 1].inCarte ?? true, nume = noduri[deLa - 1].deschidere || '';
  for (let i = deLa; i < noduri.length; i++) {
    const a = noduri[i - 1], b = noduri[i];
    const x = carte[cheie(b.fen)];
    inCarte &&= x !== undefined;
    if (inCarte && x) nume = x;
    b.deschidere = nume; b.inCarte = inCarte;
    b.r = a.ev && b.ev ? clasifica(a, b, { rating: ratinguri[b.m.color], inCarte, pierdereAdversar: a.r && a.r.fel !== 'carte' ? a.r.pierdere : 0 }) : undefined;
  }
  return noduri;
}

export const precizieMutare = pierdere => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * pierdere) - 3.1669));

// precizia nu ține de rating, ca să se poată compara între partide
export const pierdereFixa = n => (n.r.eTop ? 0 : Math.max(0, n.r.inainte - n.r.dupa));
const medie = v => v.reduce((a, b) => a + b, 0) / v.length;

/**
 * Precizia pe partidă. Media pe mutări, adusă la scara CAPS2 a chess.com, a cărei formulă nu e publică:
 * potrivită pe 11 partide de 300-900 cu precizia lor cunoscută (abatere medie 4,4 puncte).
 */
export const precizieDin = pierderi => (pierderi.length ? Math.max(5, Math.min(100, 2.22 * medie(pierderi.map(precizieMutare)) - 120.6)) : null);
export const precizie = (noduri, culoare) => precizieDin(noduri.filter(n => n.m?.color === culoare).map(pierdereFixa));

/** Unde se termină deschiderea: după 12 mutări sau când au plecat destule piese. */
const sfarsitDeschidere = noduri => {
  const i = noduri.findIndex((n, k) => k >= 24 || n.fen.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length <= 10);
  return i < 0 ? noduri.length : i;
};
/** Poziție tactică: a doua mutare e mult mai slabă, deci trebuia calculat. */
const eTactica = a => { const [x, y] = a.ev.linii; return !!y && Math.abs(sansa(x) - sansa(y)) >= 8; };
const NOTE = [[90, 'top'], [78, 'excelent'], [62, 'bun'], [45, 'imprecis'], [30, 'gresit'], [0, 'gafa']];
const nota = p => (p === null ? null : NOTE.find(([x]) => p >= x)[1]);

/**
 * La ce nivel s-a jucat partida: ratingul, mutat după cât e precizia peste sau sub cea obișnuită la el.
 * Precizia obișnuită vine din aceleași partide Lichess: 73 la 1400, 84 la 2200.
 * Rezultatul (1, 0 sau -1) contează și el: așa arată trei partide cu Game Rating cunoscut.
 */
export function nivel(prec, rating, mutari, rezultat = 0) {
  if (prec === null || !rating || mutari < 10) return null;
  const asteptata = 70 + (peLichess(rating) - 1200) * 0.0142;
  return Math.max(100, Math.min(3200, Math.round((rating * (1 + 0.15 * rezultat) + (prec - asteptata) * 25) / 50) * 50));
}

export function rezumat(noduri, ratinguri = {}) {
  const desc = sfarsitDeschidere(noduri), r = {};
  for (const c of ['w', 'b']) {
    const ale = noduri.map((n, i) => [n, i]).filter(([n]) => n.m?.color === c);
    const pe = f => nota(precizieDin(ale.filter(([, i]) => f(i)).map(([n]) => pierdereFixa(n))));
    const prec = precizie(noduri, c);
    r[c] = {
      precizie: prec, nivel: nivel(prec, ratinguri[c], ale.length, !ratinguri.castiga ? 0 : ratinguri.castiga === c ? 1 : -1),
      numar: Object.fromEntries(Object.keys(FELURI).map(k => [k, ale.filter(([n]) => n.r.fel === k).length])),
      parti: { Opening: pe(i => i < desc), Tactics: pe(i => i >= desc && eTactica(noduri[i - 1])), Strategy: pe(i => i >= desc && !eTactica(noduri[i - 1])) },
    };
  }
  return r;
}
