// Explică în cuvinte de ce o mutare e bună sau proastă. Totul iese din tablă și din variantele motorului.
import { Chess } from 'chess.js';
import { FELURI, RELE, matPentru, scrieScor } from './analiza.js';
import { VAL, alta, bilant, capturi, castigCaptura, dinUci, joaca, randulCeluilalt, tactici } from './tabla.js';

const NUME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const Mare = s => s[0].toUpperCase() + s.slice(1);
const pe = x => `the ${NUME[x.tip]} on ${x.sq}`;
const siruri = v => (v.length < 2 ? v[0] : v.slice(0, -1).join(', ') + ' and ' + v.at(-1));

/** Varianta motorului scrisă cu numere de mutări. */
export function linie(fen, pv, n = 6) {
  const c = new Chess(fen), r = [];
  for (const u of pv.slice(0, n)) {
    const nr = c.moveNumber(), alb = c.turn() === 'w';
    let m; try { m = c.move(dinUci(u)); } catch { break; }
    r.push((alb ? `${nr}. ` : r.length ? '' : `${nr}... `) + m.san);
  }
  return r.join(' ');
}
const san = (fen, uci) => joaca(fen, uci).m.san;

function spuneTactica(t) {
  switch (t.tip) {
    case 'mat': return 'is checkmate';
    case 'sah-dublu': return 'gives a double check';
    case 'sah-descoperit': return 'gives a discovered check';
    case 'furculita': return `forks ${siruri(t.tinte.slice(0, 3).map(pe))}`;
    case 'legatura': return `pins ${pe(t.a)} to the ${NUME[t.b.tip]}`;
    case 'frigaruie': return `skewers ${pe(t.a)}, with ${pe(t.b)} behind it`;
  }
}

/** Ce face bun o mutare, cele mai importante lucruri primele. Fiecare e un verb: „forks the king and the rook”. */
export function motive(fen, uci, anterior) {
  const { c, m, fen: dupa } = joaca(fen, uci), el = alta(m.color), r = [];
  const ply = (c.moveNumber() - 1) * 2, dupaMine = c.isGameOver() ? null : randulCeluilalt(dupa);
  if (c.isCheckmate()) return ['is checkmate'];
  if (m.promotion) r.push(`promotes to a ${NUME[m.promotion]}`);
  for (const t of tactici(fen, uci)) r.push(spuneTactica(t));

  const reia = anterior?.captured && anterior.to === m.to;
  if (m.captured) {
    const g = castigCaptura(fen, m), ce = pe({ tip: m.captured, sq: m.to });
    if (reia) r.push(`recaptures ${ce}`);
    else if (g >= VAL[m.captured]) r.push(anterior?.to === m.to ? `takes ${ce}` : `wins the free ${NUME[m.captured]} on ${m.to}`);
    else if (g > 0) r.push(`wins material by taking ${ce}`);
    else if (g === 0) r.push(m.piece === m.captured ? `trades ${NUME[m.piece]}s` : `trades the ${NUME[m.piece]} for a ${NUME[m.captured]}`);
    else r.push(`gives up the ${NUME[m.piece]} for a ${NUME[m.captured]}`);
  }

  const inSah = new Chess(fen).isCheck();
  if (inSah) r.push('gets out of check');
  const atacate = inSah ? [] : capturi(randulCeluilalt(fen)).filter(x => x.victima !== 'p');
  if (atacate.length) {
    const inca = c.isGameOver() ? [] : capturi(dupa);
    const salvat = atacate.find(x => !inca.some(y => y.to === (x.to === m.from ? m.to : x.to)));
    if (salvat && !(m.captured && salvat.from === m.to)) r.push(salvat.to === m.from
      ? `moves the ${NUME[salvat.victima]} out of danger` : `protects ${pe({ tip: salvat.victima, sq: salvat.to })}, which was under attack`);
  }

  if (dupaMine) {
    const mat = new Chess(dupaMine).moves().find(s => s.endsWith('#'));
    if (mat) r.push(`threatens checkmate with ${mat}`);
    else {
      const vechi = capturi(fen).map(x => x.to);
      const noi = capturi(dupaMine).filter((x, k, t) => !vechi.includes(x.to) && t.findIndex(y => y.to === x.to) === k && !r.some(s => s.includes(x.to)));
      if (noi.length) r.push(`threatens ${siruri(noi.slice(0, 2).map(x => pe({ tip: x.victima, sq: x.to })))}`);
    }
  }

  if (m.isKingsideCastle() || m.isQueensideCastle()) r.push('gets the king to safety and brings the rook into play');
  const acasa = m.color === 'w' ? '1' : '8', piese = dupa.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length;
  if (ply < 24 && 'nb'.includes(m.piece) && m.from[1] === acasa && m.to[1] !== acasa) r.push(`develops the ${NUME[m.piece]}`);
  if (ply < 24 && m.piece === 'p' && /^[de][45]$/.test(m.to)) r.push('takes space in the center');
  else if (ply < 24 && m.piece === 'p' && /^[cf][45]$/.test(m.to)) r.push('fights for the center from the side');

  const pioni = (f, cul) => c.board().flat().filter(p => p?.type === 'p' && p.square[0] === f && (!cul || p.color === cul));
  if (m.piece === 'r' && m.from[0] !== m.to[0]) {
    if (!pioni(m.to[0]).length) r.push(`puts the rook on the open ${m.to[0]}-file`);
    else if (!pioni(m.to[0], m.color).length) r.push(`puts the rook on the half-open ${m.to[0]}-file`);
  }
  if (m.piece === 'r' && m.to[1] === (m.color === 'w' ? '7' : '2') && m.from[1] !== m.to[1]) r.push(`gets the rook to the ${m.color === 'w' ? '7th' : '2nd'} rank`);
  if (m.piece === 'p' && !m.promotion && piese <= 8) {
    const inFata = c.board().flat().some(p => p?.type === 'p' && p.color === el && Math.abs(p.square.charCodeAt(0) - m.to.charCodeAt(0)) <= 1
      && (m.color === 'w' ? p.square[1] > m.to[1] : p.square[1] < m.to[1]));
    if (!inFata) r.push('pushes the passed pawn');
  }
  if (m.piece === 'k' && piese <= 5 && !inSah) {
    const d = s => Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(+s[1] - 4.5));
    if (d(m.to) < d(m.from)) r.push('activates the king for the endgame');
  }
  return r;
}

const pioniDin = (c, cul) => { const v = Array(8).fill(0); for (const p of c.board().flat()) if (p?.type === 'p' && p.color === cul) v[p.square.charCodeAt(0) - 97]++; return v; };
/** Ce strică mutarea în poziție: pioni dublați sau izolați, regele rămas fără adăpost. */
function structura(fen, m) {
  const c = new Chess(fen), dupa = joaca(fen, m.uci).c, r = [], a = pioniDin(c, m.color), b = pioniDin(dupa, m.color);
  const singuri = v => v.filter((n, k) => n && !v[k - 1] && !v[k + 1]).length, dublati = v => v.filter(n => n > 1).length;
  if (dublati(b) > dublati(a)) r.push('leaves doubled pawns');
  if (singuri(b) > singuri(a)) r.push('leaves an isolated pawn with no pawn to defend it');
  const expus = (x, v) => { const k = x.findPiece({ type: 'k', color: m.color })[0].charCodeAt(0) - 97; return [k - 1, k, k + 1].filter(f => f >= 0 && f < 8 && !v[f]).length; };
  const dame = dupa.findPiece({ type: 'q', color: alta(m.color) }).length;
  if (dame && expus(dupa, b) > expus(c, a)) r.push('leaves the king with less pawn cover');
  return r;
}

// Planul celui la mutare, din mutările lui liniștite din varianta motorului.
function plan(fen, pv) {
  const c = new Chess(fen), eu = c.turn(), r = [];
  let ant;
  for (const u of pv.slice(0, 5)) {
    const f = c.fen(), al = c.turn() === eu;
    let m; try { m = c.move(dinUci(u)); } catch { break; }
    if (al && !m.captured) { const x = motive(f, u, ant).filter(z => !/^(threatens|gets out|moves the|recaptures)/.test(z))[0]; if (x) r.push(`${m.san}, which ${x}`); }
    ant = m;
  }
  return r.slice(0, 2);
}

// Semne de mutare slabă când nu se pierde nici material, nici mat.
function motiveRele(fen, m, noduri, i) {
  const p = fen.split(' '), ply = (+p[5] - 1) * 2 + (p[1] === 'b' ? 1 : 0), r = [];
  const drept = m.color === 'w' ? /[KQ]/ : /[kq]/;
  if (m.piece === 'k' && drept.test(p[2]) && Math.abs(m.from.charCodeAt(0) - m.to.charCodeAt(0)) < 2) r.push('gives up the right to castle');
  const rege = new Chess(fen).findPiece({ type: 'k', color: m.color })[0], acasa = m.color === 'w' ? '1' : '8';
  if (m.piece === 'p' && rege[1] === acasa && /[abcfgh]/.test(rege[0]) && Math.abs(rege.charCodeAt(0) - m.from.charCodeAt(0)) <= 1 && ply > 10) r.push('weakens the pawns in front of the king');
  if (ply < 20 && 'nbq'.includes(m.piece) && !m.captured && m.from[1] !== acasa && noduri[i - 2]?.m?.to === m.from) r.push('moves the same piece again instead of developing another one');
  if (ply < 10 && m.piece === 'q' && m.from[1] === acasa && !m.captured) r.push('brings the queen out too early, where it can be chased');
  if (m.piece === 'n' && /[ah]/.test(m.to[0]) && !m.captured) r.push('puts the knight on the edge, where it controls few squares');
  r.push(...structura(fen, m));
  return r;
}

const stare = (l, c) => {
  if (l.mat !== undefined) return matPentru(l, c) ? 'forced mate' : 'getting mated';
  const x = c === 'w' ? l.cp : -l.cp;
  return x > 500 ? 'winning' : x > 200 ? 'much better' : x > 70 ? 'slightly better' : x >= -70 ? 'equal' : x >= -200 ? 'slightly worse' : x >= -500 ? 'much worse' : 'losing';
};
const care = (x, n = 1) => (x.length ? `, which ${siruri(x.slice(0, n))}` : '');

/** Ce s-a întâmplat la mutarea `i`: maturi, material și tema greșelii. */
export function fapte(noduri, i) {
  const a = noduri[i - 1], b = noduri[i], { m } = b, cul = m.color, el = alta(cul), L1 = a.ev.linii[0], D = b.ev.linii[0];
  const aveaMat = matPentru(L1, cul) && !(matPentru(D, cul) && Math.abs(L1.mat) > 1), iaMat = matPentru(D, el) && !matPentru(L1, el), raspuns = D.pv[0];
  const pierdut = raspuns ? bilant(a.fen, [m.uci, ...D.pv], cul) : 0, castigat = bilant(a.fen, L1.pv, cul);
  const rataMaterial = !aveaMat && castigat >= 1 && castigat > Math.max(0, pierdut), pierde = !iaMat && !!raspuns && pierdut <= -1 && pierdut < castigat;
  const dupaTactica = (fen, uci) => ({ furculita: 'fork', legatura: 'pin', frigaruie: 'pin', 'sah-descoperit': 'discovered', 'sah-dublu': 'discovered' })[tactici(fen, uci)[0]?.tip];
  let tema;
  if (aveaMat) tema = 'mateMissed';
  else if (iaMat) tema = 'mateAllowed';
  else if (pierde) tema = joaca(b.fen, raspuns).m.captured ? 'hanging' : dupaTactica(b.fen, raspuns) || 'tactic';
  else if (rataMaterial) tema = dupaTactica(a.fen, L1.pv[0]) || (joaca(a.fen, L1.pv[0]).m.captured ? 'free' : 'tactic');
  else tema = a.fen.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length <= 6 ? 'endgame' : i <= 20 ? 'opening' : 'position';
  return { aveaMat, iaMat, pierdut, castigat, rataMaterial, pierde, tema };
}

/**
 * Explicația mutării `i`: titlul scurt, propozițiile pentru „Show” și varianta care se joacă pe tablă.
 */
export function explica(noduri, i) {
  const a = noduri[i - 1], b = noduri[i], { m, r } = b;
  const cul = m.color, L1 = a.ev.linii[0], L2 = a.ev.linii[1], D = b.ev.linii[0];
  const text = [], top = L1.pv[0], sanTop = top && san(a.fen, top);
  // varianta jucată pe tablă la „Show”: matul ratat se arată din poziția dinainte, restul de după mutare
  const iese = matRatat => ({ titlu: `${m.san} ${FELURI[r.fel].fraza}`, text, demo: matRatat ? { fen: a.fen, pv: L1.pv.slice(0, 7) } : { fen: b.fen, pv: D.pv.slice(0, 4) } });

  if (!RELE.includes(r.fel)) {
    const x = motive(a.fen, m.uci, a.m);
    if (r.fel === 'carte' && b.deschidere) text.push(`${b.deschidere.slice(4)}.`);
    if (r.fel === 'fortat') text.push('It was the only legal move.');
    if (r.fel === 'genial') text.push('A piece sacrifice, and it works.');
    if (r.fel === 'viclean') text.push(`It sets a problem: the only good reply is ${san(b.fen, D.pv[0])}.`);
    if (x.length) text.push(`It ${siruri(x.slice(0, 2))}.`);
    if (matPentru(D, cul)) text.push(`It leads to mate in ${Math.abs(D.mat)}.`);
    if (r.fel === 'critic' && L2) text.push(`It was the only good move. The next best, ${san(a.fen, L2.pv[0])}, was ${stare(L2, cul)} (${scrieScor(L2)}).`);
    if (r.fel === 'genial' && D.pv.length) text.push(`The idea: ${linie(b.fen, D.pv, 5)}.`);
    if (!x.length && !['carte', 'fortat'].includes(r.fel) && !b.ev.final && !matPentru(D, cul)) text.push(`The position stays ${stare(D, cul)}.`);
    if (['excelent', 'bun', 'viclean'].includes(r.fel) && sanTop) {
      const y = motive(a.fen, top, a.m).filter(z => !x.includes(z));
      text.push(`${sanTop} was slightly better${care(y)}.`);
    }
    if (text.length < 2 && !b.ev.final && ['top', 'excelent', 'bun'].includes(r.fel) && Math.abs(D.cp ?? 9999) < 150 && D.pv.length > 2) {
      const p = plan(randulCeluilalt(b.fen) ? joaca(b.fen, D.pv[0]).fen : b.fen, D.pv.slice(1));
      if (p.length) text.push(`A good plan next: ${p[0]}.`);
    }
    return iese();
  }

  const { aveaMat, iaMat, pierdut, rataMaterial, pierde } = fapte(noduri, i), raspuns = D.pv[0];
  let gasit = false;

  if (aveaMat) { text.push(`There was mate in ${Math.abs(L1.mat)}: ${linie(a.fen, L1.pv, 7)}.`); gasit = true; }
  if (iaMat) { text.push(`This allows mate in ${Math.abs(D.mat)}: ${linie(b.fen, D.pv, 7)}.`); gasit = true; }
  else if (pierde) {
    const x = joaca(b.fen, raspuns).m, t = tactici(b.fen, raspuns).find(y => y.tip !== 'mat');
    if (x.captured) {
      const randEl = randulCeluilalt(a.fen), era = randEl && capturi(randEl).some(y => y.to === x.to);
      const apara = new Chess(a.fen).attackers(x.to, cul).includes(m.from), victima = pe({ tip: x.captured, sq: x.to });
      if (x.to === m.to) text.push(`The ${NUME[x.captured]} can simply be taken on ${x.to} with ${x.san}.`);
      else if (apara) text.push(`The ${NUME[m.piece]} was defending ${victima}. Now ${x.san} takes it.`);
      else if (era) text.push(`${Mare(victima)} was already under attack, and this leaves it hanging to ${x.san}.`);
      else text.push(`This allows ${x.san}, taking ${victima}.`);
    } else text.push(`This allows ${x.san}${t ? `, which ${spuneTactica(t)}` : care(motive(b.fen, raspuns, m))}.`);
    text.push(`It costs ${-pierdut} point${pierdut === -1 ? '' : 's'} of material: ${linie(b.fen, D.pv, 4)}.`);
    gasit = true;
  }
  if (rataMaterial) { text.push(`${sanTop} was winning material: ${linie(a.fen, L1.pv, 4)}.`); gasit = true; }
  if (!gasit) {
    const x = motiveRele(a.fen, m, noduri, i)[0];
    if (x) text.push(`This ${x}.`);
    if (raspuns) text.push(`The best reply is ${san(b.fen, raspuns)}${care(motive(b.fen, raspuns, m))}.`);
  }
  if (sanTop && !aveaMat && !rataMaterial) text.push(`Better was ${sanTop}${care(motive(a.fen, top, a.m), 2)}.`);
  // cel mult patru rânduri: bula stă deasupra tablei
  if (text.length < 3 && stare(L1, cul) !== stare(D, cul)) text.push(`${cul === 'w' ? 'White' : 'Black'} goes from ${stare(L1, cul)} (${scrieScor(L1)}) to ${stare(D, cul)} (${scrieScor(D)}).`);
  return iese(aveaMat || (rataMaterial && r.fel === 'ratat'));
}

/** De ce e bună mutarea motorului în locul mutării `i`. */
export function ceaMaiBuna(noduri, i) {
  const a = noduri[i - 1], { pv } = a.ev.linii[0], x = motive(a.fen, pv[0], a.m);
  return { titlu: `${san(a.fen, pv[0])} is best`, text: [x.length ? `It ${siruri(x.slice(0, 2))}.` : '', `The line: ${linie(a.fen, pv, 6)}.`].filter(Boolean), scor: a.ev.linii[0], demo: { fen: a.fen, pv: pv.slice(0, 1) } };
}

/** Fraza de început a antrenorului: momentul care a hotărât partida. */
export function peScurt(noduri, eu) {
  const ale = noduri.map((n, i) => [n, i]).filter(([n]) => n.m && (!eu || n.m.color === eu));
  const nr = i => `${Math.ceil(i / 2)}${i % 2 ? '.' : '...'} ${noduri[i].m.san}`;
  const genial = ale.find(([n]) => n.r.fel === 'genial');
  const rau = ale.filter(([n]) => RELE.includes(n.r.fel)).sort((x, y) => y[0].r.pierdere - x[0].r.pierdere)[0];
  if (genial) return `${nr(genial[1])} was brilliant! ${rau ? `Let's also look at ${nr(rau[1])}.` : 'A great game.'}`;
  if (!rau) return 'A clean game, with no real mistakes. Well played!';
  return `The biggest lesson is in ${nr(rau[1])}. ${explica(noduri, rau[1]).text[0]}`;
}

/** Ce a știut să facă un jucător: motive tactice și obiceiuri bune, din mutările lui bune. Lista e a acestei aplicații. */
export function priceperi(noduri, cul) {
  const r = new Map(), pune = (k, i) => { if (!r.has(k)) r.set(k, i); };
  noduri.forEach((n, i) => {
    if (n.m?.color !== cul || !n.r || RELE.includes(n.r.fel)) return;
    const a = noduri[i - 1], { m } = n;
    for (const t of tactici(a.fen, m.uci)) pune({ mat: 'Checkmate', 'sah-dublu': 'Double check', 'sah-descoperit': 'Discovered check', furculita: 'Fork', legatura: 'Pin', frigaruie: 'Skewer' }[t.tip], i);
    if (m.captured && a.m?.to !== m.to && VAL[m.captured] >= 3 && castigCaptura(a.fen, m) >= VAL[m.captured]) pune('Took a free piece', i);
    if (/^O-O/.test(m.san) && i <= 24) pune('Castled early', i);
    if (m.promotion) pune('Promotion', i);
    if (n.r.fel === 'genial') pune('Sacrifice', i);
  });
  return [...r].map(([nume, i]) => ({ nume, i }));
}
