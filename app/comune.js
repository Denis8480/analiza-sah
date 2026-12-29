// Ce folosesc toate ecranele: motoarele, analiza unei partide, ce se ține minte din ea, desenele și tabla.
import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import { FELURI, citestePgn, evalFinal } from './analiza.js';
import { PUTERI, pornesteMotoare } from './motor.js';
import { ia, pune, setari } from './baza.js';
import { fisa, greseli } from './jurnal.js';
import { STARI, fata } from './desene.js';

export const ecran = document.getElementById('ecran');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const $ = (s, r = document) => r.querySelector(s);
export const spune = e => esc(e?.message || e);
export const util = () => setari.get('utilizator', '');
export const carte = fetch('deschideri.json').then(r => r.json());

// ---------- Motoarele: pornite la prima nevoie, ținute cât timp puterea rămâne aceeași ----------
let motoare = null;
export function iaMotoare() {
  const complet = setari.get('putere', 'normal') === 'maxim';
  if (motoare?.complet === complet) return motoare.gata;
  motoare?.gata.then(m => m.forEach(x => x.inchide()), () => {});
  const acestea = { complet, gata: pornesteMotoare(complet) };
  acestea.gata.catch(() => { if (motoare === acestea) motoare = null; });
  return (motoare = acestea).gata;
}
export const reiaMotoare = () => { motoare?.gata.then(m => m.forEach(x => x.inchide()), () => {}); motoare = null; };

export const eNegru = fen => fen.split(' ')[1] === 'b';
export const evalueaza = async (m, L, i, putere, semnal) => evalFinal(L[i].fen) || m.cauta({
  ...PUTERI[putere], start: L[0].fen, mutari: L.slice(1, i + 1).map(n => n.m.uci), negru: eNegru(L[i].fen), semnal,
});

// ce s-a calculat dintr-o partidă întreruptă rămâne și se continuă de acolo
export const incepute = new Map();
/** Pune `ev` pe toate nodurile, cu toate motoarele deodată. `peNod` se cheamă la fiecare poziție gata. */
export async function analizeazaPartida(id, noduri, semnal, peNod = () => {}) {
  const putere = setari.get('putere', 'normal'), kA = 'analiza:' + id, ordine = Object.keys(PUTERI), vechi = await ia(kA);
  if (vechi && vechi.ev.length === noduri.length && ordine.indexOf(vechi.putere) >= ordine.indexOf(putere)) { vechi.ev.forEach((e, i) => { noduri[i].ev = e; }); return; }
  const cheia = `${id}|${putere}`, ev = incepute.get(cheia) || [];
  incepute.set(cheia, ev);
  ev.forEach((e, i) => { noduri[i].ev = e; });
  globalThis.Nativ?.treaz(true);
  try {
    const M = await iaMotoare();
    semnal.throwIfAborted();
    M.forEach(m => m.partidaNoua());
    let k = 0;
    await Promise.all(M.map(async m => {
      while (k < noduri.length) {
        const i = k++;
        if (!ev[i]) ev[i] = await evalueaza(m, noduri, i, putere, semnal);
        semnal.throwIfAborted();
        noduri[i].ev = ev[i];
        peNod(i);
      }
    }));
    await pune(kA, { putere, ev });
    incepute.delete(cheia);
  } finally { globalThis.Nativ?.treaz(false); }
}
export const ratinguriDin = g => ({ w: +g.alb.rating || undefined, b: +g.negru.rating || undefined, castiga: g.alb.rez === 'win' ? 'w' : g.negru.rez === 'win' ? 'b' : undefined });
export const eEu = (g, c) => (c === 'w' ? g.alb : g.negru).nume.toLowerCase() === util().toLowerCase();
export const culoareaMea = g => (eEu(g, 'w') ? 'w' : eEu(g, 'b') ? 'b' : null);

// ---------- Ce rămâne dintr-o partidă analizată ----------
export const cheiaMea = k => `${k}:${util().toLowerCase()}`;
let coada = Promise.resolve();
/** Precizia pentru listă, greșelile pentru „Learn” și fișa pentru „Insights”. Scrierile stau la rând. */
export const tineMinte = (g, noduri, R) => (coada = coada.then(async () => {
  const p = JSON.parse(setari.get('precizii', '{}')), eu = culoareaMea(g);
  p[g.id] = { w: R.w.precizie || 0, b: R.b.precizie || 0 };
  setari.set('precizii', JSON.stringify(p));
  if (!eu) return;
  const kG = cheiaMea('greseli'), kF = cheiaMea('fise'), toate = (await ia(kG)) || {}, noi = greseli(g, noduri, eu);
  for (const x of Object.values(toate)) if (x.joc === g.id && !noi.some(y => y.id === x.id)) delete toate[x.id];
  // la o analiză repetată, ce s-a învățat deja rămâne
  for (const x of noi) { const { treapta, vazut, scadent, stiut } = toate[x.id] || {}; toate[x.id] = { ...x, treapta, vazut, scadent, stiut }; }
  await pune(kG, toate);
  if (g.ritm) await pune(kF, { ...await ia(kF), [g.id]: fisa(g, noduri, eu, R) });
}).catch(e => console.warn('jurnal:', e.message)));

// ---------- Desene mici ----------
export const linieAlba = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
export const plin = d => `<path d="${d}" fill="#fff"/>`;
export const DESEN = {
  genial: '!!', critic: '!', viclean: '!?', gresit: '?', gafa: '??', imprecis: '?!',
  top: plin('M12 1.5l3.1 6.9 7.4.8-5.5 5 1.5 7.4L12 17.9l-6.5 3.7L7 14.2l-5.5-5 7.4-.8z'),
  excelent: plin('M2 11h4.5v10H2zM8 21V11l4-9c2 0 3.2 1.2 3 3l-.7 4H20c1.6 0 2.5 1.3 2.1 2.7l-1.8 7.2C20 20.300 19 21 17.800 21z'),
  bun: linieAlba('M4 13l5.500 5.500L20 6.500'),
  carte: plin('M11 5C8.500 3.200 5 3 1.500 4v15c3.500-1 7-.8 9.500 1zM13 5c2.500-1.800 6-2 9.500-1v15c-3.500-1-7-.8-9.500 1z'),
  ratat: linieAlba('M5.500 5.500l13 13M18.500 5.500l-13 13'),
  fortat: linieAlba('M4 12h15M13 5.500l6.500 6.500-6.500 6.500'),
};
export const desenSemn = fel => {
  const d = DESEN[fel];
  return `<circle cx="50" cy="50" r="48" fill="${FELURI[fel].culoare}"/>` + (d[0] === '<' ? `<g transform="translate(20 20) scale(2.5)">${d}</g>`
    : `<text x="50" y="72" font-size="${d.length > 1 ? 58 : 64}" font-weight="900" font-family="system-ui,sans-serif" text-anchor="middle" fill="#fff">${d}</text>`);
};
export const semn = fel => `<svg class="semn" viewBox="0 0 100 100" role="img" aria-label="${FELURI[fel].nume}">${desenSemn(fel)}</svg>`;
export const icon = d => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const I = {
  inapoi: 'M15 5l-7 7 7 7', inainte: 'M9 5l7 7-7 7', inchide: 'M6 6l12 12M18 6L6 18', intoarce: 'M7 4v15M3.500 7.500L7 4l3.500 3.500M17 20V5M13.500 16.500L17 20l3.500-3.500',
  setari: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5', arata: 'M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7zM12 9a3 3 0 100 6 3 3 0 000-6z',
  top: 'M12 3l2.700 5.900 6.300.7-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7z', reia: 'M4 5v5h5M4.600 10a8 8 0 111.200 7', jos: 'M6 9l6 6 6-6',
  robot: 'M5 8h14v11H5zM12 8V4M9.500 12.500v1.500M14.500 12.500v1.500',
  bec: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900V15h7v-1.100A6 6 0 0012 3z', steag: 'M5 21V4M5 5h12l-2.500 4 2.500 4H5', plus: 'M12 5v14M5 12h14', trimite: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8',
};
// piesele ca figurine, cum scrie și chess.com
export const figurine = t => esc(t).replace(/[KQRBN]/g, p => `<i class="fig">${{ K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' }[p]}\uFE0E</i>`);
/** Personajul care vorbește; fața lui spune cum a fost mutarea. */
export const ANTRENOR = `<div class="portret" data-stare="neutru">${fata('knight')}</div>`;
export function stareAntrenor(fel, piesa = 'knight') {
  const el = $('.portret'), s = STARI[fel] || 'neutru', k = piesa + s;
  if (el.dataset.k === k) return;
  el.dataset.k = k; el.innerHTML = fata(piesa, s); el.classList.remove('salt'); void el.offsetWidth;
  if (s !== 'neutru') el.classList.add('salt');
}


// ---------- Ecranul cu tablă pentru puzzle-uri, greșeli și robot ----------
export function paginaTabla(titlu, clasa, peMutare, inapoi = '') {
  ecran.innerHTML = `<div class="ex ${clasa}"><header class="bara">${inapoi ? `<a class="sageata" href="${inapoi}" aria-label="Back">${icon(I.inapoi)}</a>` : ''}<h1>${titlu}</h1><div class="info"></div></header>
    <div class="antrenor">${ANTRENOR}<div class="bula" aria-live="polite"></div></div>
    <div class="zona"><div class="jucator sus"></div><div class="tabla"></div><div class="jucator jos"></div></div>
    <div class="panou"></div><div class="actiuni"></div></div>`;
  const cg = Chessground($('.tabla'), {
    animation: { duration: 200 }, coordinates: true, disableContextMenu: true,
    movable: { free: false, showDests: true, events: { after: peMutare } }, premovable: { enabled: false },
    drawable: { brushes: { verde: { key: 'verde', color: '#5d8f2f', opacity: 0.9, lineWidth: 11 } } },
  });
  return {
    cg,
    /** `eu`: culoarea de jos; `liber`: poate muta acum; `fel`: semnul de pe ultima mutare. */
    arata(fen, { eu, liber, ultima, fel, forme = [] }) {
      const c = new Chess(fen), rand = c.turn() === 'w' ? 'white' : 'black', dests = new Map();
      if (liber) for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
      const f = [...forme];
      if (fel && ultima) f.push(formaSemn(ultima.slice(2, 4), fel, eu === 'b'));
      $('.tabla').style.setProperty('--fel', fel ? FELURI[fel].culoare : '#f6f669');
      cg.set({ fen, orientation: eu === 'b' ? 'black' : 'white', turnColor: rand, lastMove: ultima ? [ultima.slice(0, 2), ultima.slice(2, 4)] : undefined, check: c.isCheck() ? rand : false,
        movable: { color: liber ? rand : undefined, dests }, drawable: { autoShapes: f } });
    },
    spune(titlu, text = '', fel = '', piesa) { stareAntrenor(fel, piesa); $('.bula').innerHTML = `<div class="titlu">${fel ? semn(fel) : ''}<b>${esc(titlu)}</b></div>${[text].flat().filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}`; },
    butoane(h) { $('.actiuni').innerHTML = h; },
  };
}
export const formaSemn = (sq, fel, intors) => {
  // semnul stă pe colțul pătratului, dar nu iese de pe tablă
  const dreapta = sq[0] === (intors ? 'a' : 'h'), sus = sq[1] === (intors ? '1' : '8');
  return { orig: sq, customSvg: { html: `<g transform="translate(${dreapta ? 56 : 68} ${sus ? 0 : -14}) scale(.44)">${desenSemn(fel)}</g>` } };
};
export const mic = (c, i, t, da = true, activ) => `<button class="mic" data-c="${c}" ${da ? '' : 'disabled'} ${activ === undefined ? '' : `aria-pressed="${activ}"`}>${icon(i)}<span>${t}</span></button>`;
export const mare = (c, t) => `<button class="verde mare" data-c="${c}">${t}</button>`;
/** Leagă butoanele cu data-c de comenzile ecranului. */
export const asculta = comenzi => { ecran.onclick = e => { const b = e.target.closest('[data-c]'); if (b && !b.disabled) comenzi[b.dataset.c]?.(b); }; };

export async function puneText(pgn) {
  const { antet, noduri } = citestePgn(pgn.trim());
  if (noduri.length < 2) throw new Error('There are no moves in this text.');
  let h = 5381; for (const c of pgn) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
  const id = 'pgn-' + h.toString(36);
  const [ra, rn] = { '1-0': ['win', 'lose'], '0-1': ['lose', 'win'], '1/2-1/2': ['agreed', 'agreed'] }[antet.Result] || [];
  await pune('joc:' + id, { id, pgn: pgn.trim(), alb: { nume: antet.White || 'White', rating: antet.WhiteElo, rez: ra }, negru: { nume: antet.Black || 'Black', rating: antet.BlackElo, rez: rn } });
  return id;
}

