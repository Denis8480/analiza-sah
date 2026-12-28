// Explică în cuvinte de ce o mutare e bună sau proastă. Totul iese din tablă și din variantele motorului.
import { Chess } from 'chess.js';
import { FELURI, RELE, matPentru, scrieScor } from './analiza.js';
import { VAL, alta, bilant, capturi, castigCaptura, dinUci, joaca, randulCeluilalt, tactici } from './tabla.js';

const ART = { p: 'pionul', n: 'calul', b: 'nebunul', r: 'turnul', q: 'dama', k: 'regele' };
const UN = { p: 'un pion', n: 'un cal', b: 'un nebun', r: 'un turn', q: 'dama' };
const DOI = { p: 'pionii', n: 'caii', b: 'nebunii', r: 'turnurile', q: 'damele' };
const aparat = t => (t === 'q' ? 'neapărată' : 'neapărat');
const Mare = s => s[0].toUpperCase() + s.slice(1);
const pe = x => `${ART[x.tip]} de pe ${x.sq}`;
const siruri = v => (v.length < 2 ? v[0] : v.slice(0, -1).join(', ') + ' și ' + v.at(-1));
const puncte = n => (n === 1 ? 'un punct' : `${n} puncte`);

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

function spuneTactica(t, v) {
  switch (t.tip) {
    case 'mat': return v('dai mat', 'dă mat');
    case 'sah-dublu': return v('dai șah dublu', 'dă șah dublu');
    case 'sah-descoperit': return v('dai șah prin descoperire', 'dă șah prin descoperire');
    case 'furculita': return v('faci', 'face') + ` furculiță: atacă deodată ${siruri(t.tinte.slice(0, 3).map(pe))}`;
    case 'legatura': return v('legi', 'leagă') + ` ${pe(t.a)} de ${ART[t.b.tip]} din spate`;
    case 'frigaruie': return v('ataci', 'atacă') + ` ${pe(t.a)}, iar în spatele ${t.a.tip === 'q' ? 'ei' : 'lui'} rămâne ${pe(t.b)}`;
  }
}

/** Ce face bun o mutare, cele mai importante lucruri primele. `eu`: vorbim cu cel care a mutat. */
export function motive(fen, uci, { eu = true, anterior } = {}) {
  const v = (a, b) => (eu ? a : b);
  const { c, m, fen: dupa } = joaca(fen, uci), el = alta(m.color), r = [];
  const ply = (c.moveNumber() - 1) * 2, dupaMine = c.isGameOver() ? null : randulCeluilalt(dupa);
  if (c.isCheckmate()) return [v('dai mat', 'dă mat')];
  if (m.promotion) r.push(v('transformi', 'transformă') + ` pionul în ${m.promotion === 'q' ? 'damă' : ART[m.promotion].replace(/ul$/, '')}`);
  for (const t of tactici(fen, uci)) r.push(spuneTactica(t, v));

  if (m.captured) {
    const g = castigCaptura(fen, m), ce = pe({ tip: m.captured, sq: m.to });
    if (anterior?.captured && anterior.to === m.to) r.push(v('iei', 'ia') + ` înapoi ${ce}`);
    else if (g >= VAL[m.captured]) r.push(v('iei', 'ia') + ` ${ce}${anterior?.to === m.to ? '' : `, care era ${aparat(m.captured)}`}`);
    else if (g > 0) r.push(v('câștigi', 'câștigă') + ` material: ${v('iei', 'ia')} ${ce}${VAL[m.piece] < VAL[m.captured] ? ` și ${v('dai', 'dă')} doar ${UN[m.piece]}` : ''}`);
    else if (g === 0) r.push(v('schimbi', 'schimbă') + ` ${m.piece === m.captured ? DOI[m.piece] : `${ART[m.piece]} pe ${UN[m.captured]}`}`);
    else r.push(v('dai', 'dă') + ` ${ART[m.piece]} pe ${UN[m.captured]}`);
  }

  const inSah = new Chess(fen).isCheck();
  if (inSah) r.push(v('ieși', 'iese') + ' din șah');
  const atacate = inSah ? [] : capturi(randulCeluilalt(fen)).filter(x => x.victima !== 'p');
  if (atacate.length) {
    const inca = c.isGameOver() ? [] : capturi(dupa);
    const salvat = atacate.find(x => !inca.some(y => y.to === (x.to === m.from ? m.to : x.to)));
    if (salvat && !(m.captured && salvat.from === m.to)) r.push(salvat.to === m.from
      ? v('scoți', 'scoate') + ` ${ART[salvat.victima]} din atac`
      : v('aperi', 'apără') + ` ${pe({ tip: salvat.victima, sq: salvat.to })}, care era în pericol`);
  }

  if (dupaMine) {
    const mat = new Chess(dupaMine).moves().find(s => s.endsWith('#'));
    if (mat) r.push(v('ameninți', 'amenință') + ` mat cu ${mat}`);
    else {
      const vechi = capturi(fen).map(x => x.to);
      const noi = capturi(dupaMine).filter((x, k, t) => !vechi.includes(x.to) && t.findIndex(y => y.to === x.to) === k && !r.some(s => s.includes(x.to)));
      if (noi.length) r.push(v('ameninți', 'amenință') + ' ' + siruri(noi.slice(0, 2).map(x => pe({ tip: x.victima, sq: x.to }))));
    }
  }

  if (m.isKingsideCastle() || m.isQueensideCastle()) r.push(v('pui', 'pune') + ' regele la adăpost și ' + v('aduci', 'aduce') + ' turnul în joc');
  const acasa = m.color === 'w' ? '1' : '8', piese = dupa.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length;
  if (ply < 24 && 'nb'.includes(m.piece) && m.from[1] === acasa && m.to[1] !== acasa) r.push(v('dezvolți', 'dezvoltă') + ` ${ART[m.piece]}`);
  if (ply < 24 && m.piece === 'p' && /^[de][45]$/.test(m.to)) r.push(v('ocupi', 'ocupă') + ' centrul');
  else if (ply < 24 && m.piece === 'p' && /^[cf][45]$/.test(m.to)) r.push(v('lupți', 'luptă') + ' pentru centru din lateral');

  const pioni = (f, cul) => c.board().flat().filter(p => p?.type === 'p' && p.square[0] === f && (!cul || p.color === cul));
  if (m.piece === 'r' && m.from[0] !== m.to[0]) {
    if (!pioni(m.to[0]).length) r.push(v('pui', 'pune') + ` turnul pe coloana deschisă ${m.to[0]}`);
    else if (!pioni(m.to[0], m.color).length) r.push(v('pui', 'pune') + ` turnul pe coloana semideschisă ${m.to[0]}`);
  }
  if (m.piece === 'r' && m.to[1] === (m.color === 'w' ? '7' : '2') && m.from[1] !== m.to[1]) r.push(v('intri', 'intră') + ' cu turnul pe linia pionilor adversarului');
  if (m.piece === 'p' && !m.promotion && piese <= 8) {
    const inFata = c.board().flat().some(p => p?.type === 'p' && p.color === el && Math.abs(p.square.charCodeAt(0) - m.to.charCodeAt(0)) <= 1
      && (m.color === 'w' ? p.square[1] > m.to[1] : p.square[1] < m.to[1]));
    if (!inFata) r.push(v('înaintezi', 'înaintează') + ' pionul liber spre transformare');
  }
  if (m.piece === 'k' && piese <= 5 && !inSah) {
    const d = s => Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(+s[1] - 4.5));
    if (d(m.to) < d(m.from)) r.push(v('aduci', 'aduce') + ' regele spre centru, unde ajută în final');
  }
  return r;
}

// Semne de mutare slabă când nu se pierde nici material, nici mat.
function motiveRele(fen, m, noduri, i, v) {
  const p = fen.split(' '), ply = (+p[5] - 1) * 2 + (p[1] === 'b' ? 1 : 0), r = [];
  const drept = m.color === 'w' ? /[KQ]/ : /[kq]/;
  if (m.piece === 'k' && drept.test(p[2]) && Math.abs(m.from.charCodeAt(0) - m.to.charCodeAt(0)) < 2) r.push(v('pierzi', 'pierde') + ' dreptul la rocadă');
  const rege = new Chess(fen).findPiece({ type: 'k', color: m.color })[0], acasa = m.color === 'w' ? '1' : '8';
  if (m.piece === 'p' && rege[1] === acasa && /[abcfgh]/.test(rege[0]) && Math.abs(rege.charCodeAt(0) - m.from.charCodeAt(0)) <= 1 && ply > 10) r.push(v('slăbești', 'slăbește') + ' pionii din fața regelui');
  if (ply < 20 && 'nbq'.includes(m.piece) && !m.captured && m.from[1] !== acasa && noduri[i - 2]?.m?.to === m.from) r.push(v('muți', 'mută') + ' iar aceeași piesă în deschidere, în loc să ' + v('dezvolți', 'dezvolte') + ' alta');
  if (ply < 10 && m.piece === 'q' && m.from[1] === acasa && !m.captured) r.push(v('scoți', 'scoate') + ' dama prea devreme, unde poate fi atacată');
  if (m.piece === 'n' && /[ah]/.test(m.to[0]) && !m.captured) r.push(v('pui', 'pune') + ' calul la margine, unde controlează puține câmpuri');
  return r;
}

const stare = (l, c) => {
  if (l.mat !== undefined) return matPentru(l, c) ? 'mat forțat' : 'mat forțat împotrivă';
  const x = c === 'w' ? l.cp : -l.cp;
  return x > 500 ? 'poziție câștigată' : x > 200 ? 'avantaj mare' : x > 70 ? 'avantaj mic' : x >= -70 ? 'egalitate' : x >= -200 ? 'dezavantaj mic' : x >= -500 ? 'dezavantaj mare' : 'poziție pierdută';
};

/**
 * Explicația mutării `i`: propoziții gata de afișat.
 * `eu` e culoarea utilizatorului (sau null, la partidele altora).
 */
export function explica(noduri, i, eu = null) {
  const a = noduri[i - 1], b = noduri[i], { m, r } = b;
  const alMeu = m.color === eu, v = (x, y) => (alMeu ? x : y), cul = m.color;
  const L1 = a.ev.linii[0], L2 = a.ev.linii[1], D = b.ev.linii[0];
  const text = [], top = L1.pv[0], sanTop = top && san(a.fen, top);
  const optiuni = { eu: alMeu, anterior: a.m };
  const bune = (n = 2) => { const x = motive(a.fen, m.uci, optiuni).slice(0, n); return x.length ? Mare(siruri(x)) + '.' : ''; };

  if (!RELE.includes(r.fel)) {
    if (r.fel === 'carte') text.push(`Mutare cunoscută din teorie${b.deschidere ? ` (${b.deschidere.slice(4)})` : ''}.`);
    if (r.fel === 'fortat') text.push('Era singura mutare legală.');
    if (r.fel === 'viclean') text.push(`${v('Îi pui', 'Îți pune')} o problemă ${alMeu ? 'adversarului' : 'grea'}: singurul răspuns bun este ${san(b.fen, D.pv[0])}.`);
    if (r.fel === 'genial') text.push(v('Sacrifici', 'Sacrifică') + ' material și motorul confirmă că merge.');
    const x = bune(r.fel === 'carte' ? 1 : 2);
    if (x) text.push(x);
    if (matPentru(D, cul)) text.push(`Urmează mat forțat în ${Math.abs(D.mat)}.`);
    if (r.fel === 'critic' && L2) text.push(`Era singura mutare bună: a doua variantă, ${san(a.fen, L2.pv[0])}, ducea la ${stare(L2, cul)} (${scrieScor(L2)}).`);
    if (r.fel === 'genial' && D.pv.length) text.push(`Ideea: ${linie(b.fen, D.pv, 5)}.`);
    if (!x && !['carte', 'fortat'].includes(r.fel) && !b.ev.final && !matPentru(D, cul)) text.push(`Nu schimbă mare lucru: ${stare(D, cul)} (${scrieScor(D)}).`);
    if (['excelent', 'bun', 'viclean'].includes(r.fel) && sanTop) {
      const y = motive(a.fen, top, optiuni)[0];
      text.push(`Puțin mai precis era ${sanTop}${y && !x.toLowerCase().includes(y) ? `: ${y}` : ''}.`);
    }
    return { titlu: `${m.san} · ${FELURI[r.fel].nume}`, text: text.filter(Boolean) };
  }

  const aveaMat = matPentru(L1, cul), iaMat = matPentru(D, alta(cul)) || (D.mat === 0 && D.castiga !== cul);
  const matVechi = matPentru(L1, alta(cul));
  const raspuns = D.pv[0];
  const pierdut = raspuns ? bilant(a.fen, [m.uci, ...D.pv], cul) : 0, castigat = bilant(a.fen, L1.pv, cul);
  let gasit = false;

  if (iaMat && !matVechi) {
    text.push(`${v('Lași', 'Lasă')} mat forțat în ${Math.abs(D.mat)}: ${linie(b.fen, D.pv, 7)}.`);
    gasit = true;
  }
  if (aveaMat && !matPentru(D, cul)) {
    text.push(`${v('Aveai', 'Avea')} mat în ${Math.abs(L1.mat)} cu ${linie(a.fen, L1.pv, 7)}.`);
    gasit = true;
  }
  if (!iaMat && raspuns && pierdut <= -1 && pierdut < castigat) {
    const x = joaca(b.fen, raspuns).m;
    const t = tactici(b.fen, raspuns).find(y => y.tip !== 'mat');
    if (x.captured) {
      const era = randulCeluilalt(a.fen) && capturi(randulCeluilalt(a.fen)).some(y => y.to === x.to);
      const apara = new Chess(a.fen).attackers(x.to, cul).includes(m.from);
      const victima = pe({ tip: x.captured, sq: x.to });
      if (x.to === m.to) text.push(`${Mare(ART[x.captured])} poate fi ${x.captured === 'q' ? 'luată' : 'luat'} pe ${x.to} cu ${x.san}.`);
      else if (apara) text.push(`${Mare(ART[m.piece])} apăra ${victima}. După ce pleacă, urmează ${x.san}.`);
      else if (era) text.push(`${Mare(victima)} era deja în pericol și ${v('l-ai lăsat', 'a rămas')} așa: urmează ${x.san}.`.replace(/l-ai lăsat/, x.captured === 'q' ? 'ai lăsat-o' : 'l-ai lăsat'));
      else text.push(`Permite ${x.san}, care ia ${victima}.`);
    } else text.push(`Permite ${x.san}${t ? `: ${spuneTactica(t, (p, q) => (eu && !alMeu ? p : q))}` : ''}.`);
    text.push(`Varianta: ${linie(b.fen, D.pv, 6)}. ${v('Rămâi', 'Rămâne')} cu ${puncte(-pierdut)} de material mai puțin.`);
    gasit = true;
  }
  if (!aveaMat && castigat >= 1 && castigat > Math.max(0, pierdut)) {
    text.push(`${v('Ai ratat', 'A ratat')} ${sanTop}, care câștiga material: ${linie(a.fen, L1.pv, 6)}.`);
    gasit = true;
  }
  if (!gasit) {
    const x = motiveRele(a.fen, m, noduri, i, v)[0];
    if (x) text.push(Mare(x) + '.');
    if (raspuns) {
      const y = motive(b.fen, raspuns, { eu: eu !== null && !alMeu, anterior: m })[0];
      text.push(`Cel mai bun răspuns este ${san(b.fen, raspuns)}${y ? `: ${y}` : ''}.`);
    }
  }
  if (stare(L1, cul) !== stare(D, cul)) text.push(`Se trece de la ${stare(L1, cul)} (${scrieScor(L1)}) la ${stare(D, cul)} (${scrieScor(D)}).`);
  if (sanTop && !(aveaMat || (castigat >= 1 && castigat > Math.max(0, pierdut)))) {
    const y = motive(a.fen, top, optiuni).slice(0, 2);
    text.push(`Mai bine era ${sanTop}${y.length ? `: ${siruri(y)}` : ''}.`);
  }
  return { titlu: `${m.san} · ${FELURI[r.fel].nume}`, text };
}
