// Din evaluările motorului: șanse de câștig, felul fiecărei mutări, precizia. Fără interfață, se testează singur.
import { Chess } from 'chess.js';
import { alta, castigCaptura, cheie, eSacrificiu, joaca, randulCeluilalt, tactici } from './tabla.js';

export const FELURI = {
  genial:    { nume: 'Genială',     semn: '!!', culoare: '#26c2a3' },
  critic:    { nume: 'Foarte bună', semn: '!',  culoare: '#749bbf' },
  top:       { nume: 'Cea mai bună', semn: '★', culoare: '#81b64c' },
  excelent:  { nume: 'Excelentă',   semn: '✓',  culoare: '#81b64c' },
  bun:       { nume: 'Bună',        semn: '✓',  culoare: '#95b776' },
  viclean:   { nume: 'Vicleană',    semn: '!?', culoare: '#b58be0' },
  carte:     { nume: 'Din carte',   semn: '▤',  culoare: '#d5a47d' },
  fortat:    { nume: 'Forțată',     semn: '→',  culoare: '#96af8b' },
  imprecis:  { nume: 'Imprecizie',  semn: '?!', culoare: '#f7c631' },
  gresit:    { nume: 'Greșeală',    semn: '?',  culoare: '#ffa459' },
  ratat:     { nume: 'Ocazie ratată', semn: '✕', culoare: '#ff7769' },
  gafa:      { nume: 'Gafă',        semn: '??', culoare: '#fa412d' },
};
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
/**
 * Cât de repede devine un avantaj victorie, după rating: un începător câștigă mai rar din aceeași poziție.
 * Potrivit pe 25.737 de partide publice Lichess (unelte/calibreaza.mjs): 0.0019 la 1400, 0.0035 la 2200.
 */
export const pantaLa = rating => (rating ? Math.max(0.0015, Math.min(0.0045, 0.0019 + (peLichess(rating) - 1400) * 2e-6)) : undefined);

function pierdereSansa(L1, D, eu, rating) {
  const cat = panta => Math.max(0, sansaLui(L1, eu, panta) - sansaLui(D, eu, panta));
  const decis = l => (l.mat !== undefined ? 1 : Math.abs(l.cp) >= 700);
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
  if (Math.abs(l.cp) < 5) return '0.0';
  return (l.cp >= 0 ? '+' : '-') + (Math.abs(l.cp) / 100).toFixed(Math.abs(l.cp) >= 1000 ? 0 : 1);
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
  if (pierdere < 2 && dupa >= 45 && altfel < 97 && eSacrificiu(m, b.fen, { ingaduitor: incepator })) return gata('genial');
  if (eTop) {
    const reia = m.captured && a.m?.captured && a.m.to === m.to;
    const pleasca = m.captured && castigCaptura(a.fen, m) >= 3;
    if (L2 && legale > 2 && inainte - alDoilea >= pragCritic && inainte >= 40 && !reia && !pleasca) return gata('critic');
    return gata('top');
  }
  if (matPentru(L1, eu) && Math.abs(L1.mat) <= 3 && !matPentru(b.ev.linii[0], eu) && pierdere < 10) return gata('ratat');
  if (pierdere >= 10 && pierdereAdversar >= 10 && dupa >= 45) return gata('ratat');
  if (pierdere >= 2 && pierdere < 10 && eViclean(a, b)) return gata('viclean');
  return gata(pierdere < 2 ? 'excelent' : pierdere < 5 ? 'bun' : pierdere < 10 ? 'imprecis' : pierdere < 20 ? 'gresit' : 'gafa');
}

/** Pune `r` (felul) și `deschidere` pe fiecare nod care are evaluare de o parte și de alta. */
export function claseaza(noduri, carte, ratinguri = {}) {
  let inCarte = true, nume = '';
  for (let i = 1; i < noduri.length; i++) {
    const a = noduri[i - 1], b = noduri[i];
    const x = carte[cheie(b.fen)];
    inCarte &&= x !== undefined;
    if (inCarte && x) nume = x;
    b.deschidere = nume;
    b.r = a.ev && b.ev ? clasifica(a, b, { rating: ratinguri[b.m.color], inCarte, pierdereAdversar: a.r && a.r.fel !== 'carte' ? a.r.pierdere : 0 }) : undefined;
  }
  return noduri;
}

export const precizieMutare = pierdere => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * pierdere) - 3.1669));

// precizia nu ține de rating, ca să se poată compara între partide
const pierdereFixa = n => (n.r.eTop ? 0 : Math.max(0, n.r.inainte - n.r.dupa));
const medie = v => v.reduce((a, b) => a + b, 0) / v.length;
const abatere = v => { const m = medie(v); return Math.sqrt(medie(v.map(x => (x - m) ** 2))); };

/** Precizia pe partidă, după metoda publică Lichess: mutările din momentele agitate cântăresc mai mult. */
export function precizie(noduri, culoare) {
  const s = noduri.map(n => sansa(n.ev.linii[0]));
  const f = Math.max(2, Math.min(8, Math.floor(s.length / 10)));
  const p = [], g = [];
  for (let i = 1; i < noduri.length; i++) {
    if (noduri[i].m.color !== culoare) continue;
    const st = Math.max(0, Math.min(i - f + 1, s.length - f));
    p.push(precizieMutare(pierdereFixa(noduri[i])));
    g.push(Math.max(0.5, Math.min(12, abatere(s.slice(st, st + f)))));
  }
  if (!p.length) return null;
  const ponderata = p.reduce((a, x, i) => a + x * g[i], 0) / g.reduce((a, b) => a + b, 0);
  const armonica = p.length / p.reduce((a, x) => a + 1 / Math.max(1, x), 0);
  return (ponderata + armonica) / 2;
}

/** Deschidere / mijloc / final, după piesele rămase. */
export function faze(noduri) {
  let mijloc = noduri.length, final = noduri.length;
  noduri.forEach((n, i) => {
    const piese = n.fen.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length;
    if (i > 0 && mijloc === noduri.length && (piese <= 10 || i >= 24)) mijloc = i;
    if (final === noduri.length && piese <= 6) final = i;
  });
  return { mijloc: Math.min(mijloc, final), final };
}

/**
 * La ce nivel s-a jucat partida: ratingul, mutat după cât e precizia peste sau sub cea obișnuită la el.
 * Precizia obișnuită vine din aceleași partide Lichess: 73 la 1400, 84 la 2200.
 */
export function nivel(prec, rating, mutari) {
  if (prec === null || !rating || mutari < 10) return null;
  const asteptata = 70 + (peLichess(rating) - 1200) * 0.0142;
  return Math.max(100, Math.min(3200, Math.round((rating + (prec - asteptata) * 25) / 50) * 50));
}

export function rezumat(noduri, ratinguri = {}) {
  const f = faze(noduri), r = {};
  for (const c of ['w', 'b']) {
    const ale = noduri.map((n, i) => [n, i]).filter(([n]) => n.m?.color === c);
    const pe = (a, b) => { const x = ale.filter(([, i]) => i >= a && i < b).map(([n]) => precizieMutare(pierdereFixa(n))); return x.length ? medie(x) : null; };
    const prec = precizie(noduri, c);
    r[c] = {
      precizie: prec, nivel: nivel(prec, ratinguri[c], ale.length),
      numar: Object.fromEntries(Object.keys(FELURI).map(k => [k, ale.filter(([n]) => n.r.fel === k).length])),
      faze: [pe(1, f.mijloc), pe(f.mijloc, f.final), pe(f.final, 1e9)],
    };
  }
  return r;
}
