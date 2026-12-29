// Puzzle-urile, Puzzle Rush și repetarea din propriile partide: greșeli și deschideri.
import { Chess } from 'chess.js';
import { citestePgn, evalFinal, sansaLui, scrieScor } from './analiza.js';
import { alegePuzzle, citestePuzzle, ePotrivita, ratingNou } from './antrenament.js';
import { ia, pune } from './baza.js';
import { $, I, asculta, carte, cheiaMea, culoareaMea, esc, evalueaza, iaMotoare, mare, mic, paginaTabla, semn, util } from './comune.js';
import { cartonas, deCateOri, iesirea } from './deschideri.js';
import { TEME, deRepetat, repeta } from './jurnal.js';
import { bifeaza } from './plan.js';
import { linie } from './explica.js';
import { sunet, sunetMutare } from './sunete.js';
import { dinUci, joaca } from './tabla.js';

let baza;
const puzzleuri = () => (baza ??= fetch('puzzle.json').then(r => r.json()).catch(e => { baza = null; throw e; }));
// puzzle-urile ratate la Rush, de refăcut pe îndelete
let deRefacut = [];
const indiciu = u => [{ orig: u.slice(0, 2), brush: 'verde' }];
/** Mutarea de pe tablă ca UCI; la transformare ia piesa din soluție, altfel dama. */
const uciDin = (fen, from, to, asteptata) => {
  const p = new Chess(fen).get(from);
  return from + to + (p.type === 'p' && /[18]$/.test(to) ? (asteptata?.startsWith(from + to) && asteptata[4]) || 'q' : '');
};

// ---------- Puzzle-uri ----------
export function paginaPuzzle(tema) {
  let viu = true, ceas, P, st, date, fen, pas, gresit, gata, ultima, eu;
  if (!Object.hasOwn(TEME, tema)) tema = '';
  const T = paginaTabla('Puzzles', 'puzzle', mutat);
  $('.panou').innerHTML = `<label>Theme<select>${[['', 'All themes'], ...Object.entries(TEME).filter(([k]) => k !== 'position').map(([k, t]) => [k, t.nume])].map(([k, t]) => `<option value="${k}" ${k === tema ? 'selected' : ''}>${t}</option>`).join('')}</select></label><button data-c="rush">Rush</button>`;
  $('.panou select').onchange = e => { location.hash = '#/puzzle' + (e.target.value ? '/' + e.target.value : ''); };
  const info = () => { $('.info').innerHTML = `<b>${st.rating}</b><span class="stins">rating</span><b>${st.serie}</b><span class="stins">in a row</span>`; };
  const arata = (x = {}) => T.arata(fen, { eu, liber: !gata && !x.asteapta, ultima, ...x });
  const butoane = () => T.butoane(gata ? mic('iar', I.reia, 'Again') + mare('urmatorul', 'Next puzzle') : mic('indiciu', I.bec, 'Hint') + mic('solutie', I.arata, 'Solution'));
  const cere = () => T.spune(`${eu === 'w' ? 'White' : 'Black'} to move`, pas ? 'Good. Keep going!' : 'Find the best move.');

  function porneste() {
    clearTimeout(ceas);
    fen = P.fen; pas = 0; gata = false; ultima = null; eu = new Chess(P.fen).turn() === 'w' ? 'b' : 'w';
    arata({ asteapta: true }); cere(); butoane();
    ceas = setTimeout(() => { muta(P.prima); arata(); }, 600);
  }
  const muta = u => { const x = joaca(fen, u); fen = x.fen; ultima = u; sunetMutare(x.m.san); };
  async function noteaza(bine) {
    if (P.notat) return;
    P.notat = true;
    const inainte = st.rating;
    st.rating = ratingNou(st.rating, P.rating, bine, st.facute); st.facute++; st.serie = bine ? st.serie + 1 : 0; st.vazute = [...st.vazute, P.i].slice(-3000);
    P.schimb = st.rating - inainte;
    info();
    await pune(cheiaMea('puzzle'), st);
  }
  function mutat(from, to) {
    const bun = P.solutie[pas], u = uciDin(fen, from, to, bun);
    if (!ePotrivita(fen, u, bun)) {
      gresit = true; noteaza(false); sunet('gresit');
      const inapoi = { fen, ultima };
      fen = joaca(fen, u).fen; ultima = u; arata({ fel: 'ratat', asteapta: true });
      T.spune('Not quite', 'Look at checks, captures and threats, then try again.', 'ratat');
      ceas = setTimeout(() => { ({ fen, ultima } = inapoi); arata(); }, 900);
      return;
    }
    muta(u); pas++;
    if (pas >= P.solutie.length || new Chess(fen).isCheckmate()) return termina();
    arata({ fel: 'top', asteapta: true });
    ceas = setTimeout(() => { muta(P.solutie[pas++]); arata(); cere(); }, 550);
  }
  async function termina() {
    gata = true; noteaza(!gresit); arata({ fel: 'top' }); sunet('corect');
    const t = Object.values(TEME).filter(x => x.puzzle.some(k => P.teme.includes(k))).map(x => x.nume.toLowerCase());
    T.spune(gresit ? 'Solved, with help' : 'Solved!', [`Puzzle rating ${P.rating}. Yours: ${st.rating} (${P.schimb >= 0 ? '+' : ''}${P.schimb}).`, t.length ? `Theme: ${t.slice(0, 2).join(', ')}.` : ''], 'top');
    const acesta = P, plan = P.bifat ? null : await bifeaza('puzzle');
    P.bifat = true;
    if (viu && P === acesta && gata) { if (plan) T.butoane(mic('urmatorul', I.inainte, 'Next') + plan); else butoane(); }
  }
  function rezolva() {
    if (pas >= P.solutie.length) return termina();
    muta(P.solutie[pas++]); arata({ asteapta: true });
    ceas = setTimeout(rezolva, 900);
  }
  const alege = () => {
    const i = deRefacut.shift() ?? alegePuzzle(date, { rating: st.rating, cerute: TEME[tema]?.puzzle, vazute: new Set(st.vazute) });
    P = { ...citestePuzzle(date.p[i], date.teme), i }; gresit = false; porneste();
  };
  asculta({
    urmatorul: alege, iar: porneste, incearca: incarca, rush: () => { location.hash = '#/rush'; }, plan: () => { location.hash = '#/invata'; },
    indiciu: () => { if (!ultima || pas % 2) return; gresit = true; noteaza(false); arata({ forme: indiciu(P.solutie[pas]) }); T.spune('Hint', 'Move this piece.', 'viclean'); },
    solutie: () => { if (!ultima) return; clearTimeout(ceas); gresit = true; noteaza(false); T.butoane(''); if (pas % 2 === 0) rezolva(); else ceas = setTimeout(rezolva, 300); },
  });
  async function incarca() {
    T.spune('Puzzles', 'Loading…'); T.butoane('');
    try { [date, st] = await Promise.all([puzzleuri(), ia(cheiaMea('puzzle'))]); } catch { if (viu) { T.spune('The puzzles did not load', 'Check your connection.'); T.butoane(mare('incearca', 'Try again')); } return; }
    if (!viu) return;
    st ??= { rating: 800, serie: 0, facute: 0, vazute: [] };
    info(); alege();
  }
  incarca();
  return () => { viu = false; clearTimeout(ceas); };
}

// ---------- Puzzle Rush ----------
const PROBE = { trei: ['3 minutes', 180], viata: ['Survival', 0] }, VIETI = 3;
export function paginaRush() {
  let viu = true, ceas, tic, date, record = {}, S = null, P, fen, pas, ultima, eu, liber = false;
  const T = paginaTabla('Puzzle Rush', 'rush', mutat, '#/puzzle');
  const arata = (x = {}) => T.arata(fen, { eu, liber, ultima, ...x });
  const muta = u => { const x = joaca(fen, u); fen = x.fen; ultima = u; sunetMutare(x.m.san); };
  const ramas = () => Math.max(0, Math.ceil((S.capat - Date.now()) / 1000));
  function info() {
    const t = S.capat ? ramas() : null;
    $('.info').innerHTML = S.gata ? '' : `${t === null ? '' : `<b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b>`}<b>${S.scor}</b><span class="stins">solved</span>`;
  }
  const urme = () => { $('.panou').innerHTML = `<div class="urme" role="img" aria-label="${S.scor} solved, ${S.ratate.length} missed">${S.urme.slice(-14).map(b => semn(b ? 'top' : 'ratat')).join('')}</div>`; };
  function alegere(titlu, text) {
    $('.panou').innerHTML = `<div class="culori doua">${Object.entries(PROBE).map(([k, [t]]) => `<button data-c="start" data-r="${k}"><b>${t}</b><small class="stins">Best: ${record[k] || 0}</small></button>`).join('')}</div>`;
    T.spune(titlu, text); T.butoane(S?.ratate.length ? mare('refa', 'Practice the misses') : '');
  }
  function urmatorul() {
    const i = alegePuzzle(date, { rating: Math.min(2150, 400 + S.urme.length * 45), vazute: S.vazute });
    S.vazute.add(i); P = { ...citestePuzzle(date.p[i], date.teme), i };
    fen = P.fen; pas = 0; ultima = null; eu = new Chess(fen).turn() === 'w' ? 'b' : 'w'; liber = false;
    arata(); info(); urme(); T.spune(`${eu === 'w' ? 'White' : 'Black'} to move`, `${VIETI - S.ratate.length} ${VIETI - S.ratate.length === 1 ? 'miss' : 'misses'} left.`); T.butoane('');
    ceas = setTimeout(() => { muta(P.prima); liber = true; arata(); }, 350);
  }
  function rezultat(bine) {
    liber = false; S.urme.push(bine); if (bine) S.scor++; else S.ratate.push(P.i);
    arata({ fel: bine ? 'top' : 'ratat' }); sunet(bine ? 'corect' : 'gresit'); info(); urme();
    ceas = setTimeout(S.ratate.length >= VIETI ? sfarsit : urmatorul, bine ? 300 : 700);
  }
  function mutat(from, to) {
    const bun = P.solutie[pas], u = uciDin(fen, from, to, bun), bine = ePotrivita(fen, u, bun);
    muta(u);
    if (!bine) return rezultat(false);
    pas++;
    if (pas >= P.solutie.length || new Chess(fen).isCheckmate()) return rezultat(true);
    liber = false; arata();
    ceas = setTimeout(() => { muta(P.solutie[pas++]); liber = true; arata(); }, 300);
  }
  async function sfarsit() {
    if (S.gata) return;
    S.gata = true; clearTimeout(ceas); clearInterval(tic); liber = false; arata(); info(); sunet('gata');
    const vechi = record[S.proba] || 0; record = { ...record, [S.proba]: Math.max(vechi, S.scor) };
    alegere(`${S.scor} solved`, S.scor > vechi ? 'A new personal best!' : `${S.ratate.length >= VIETI ? 'Three misses' : 'Time is up'}. Your best is ${vechi}.`);
    await pune(cheiaMea('rush'), record);
  }
  asculta({
    start: b => {
      const t = PROBE[b.dataset.r][1]; clearInterval(tic);
      S = { proba: b.dataset.r, scor: 0, ratate: [], urme: [], vazute: new Set(), capat: t ? Date.now() + t * 1000 : 0 };
      if (t) tic = setInterval(() => { info(); if (!ramas()) sfarsit(); }, 250);
      urmatorul();
    },
    refa: () => { deRefacut = [...S.ratate]; location.hash = '#/puzzle'; }, incearca: incarca,
  });
  async function incarca() {
    fen = new Chess().fen(); eu = 'w'; arata(); T.spune('Puzzle Rush', 'Loading…'); T.butoane('');
    try { const [d, r] = await Promise.all([puzzleuri(), ia(cheiaMea('rush'))]); date = d; record = r || {}; } catch { if (viu) { T.spune('The puzzles did not load', 'Check your connection.'); T.butoane(mare('incearca', 'Try again')); } return; }
    if (viu) alegere('How many can you solve?', 'They get harder as you go. Three misses end the run.');
  }
  incarca();
  return () => { viu = false; clearTimeout(ceas); clearInterval(tic); };
}

// ---------- Repetarea din propriile partide ----------
const acum = () => Date.now() / 1000;
const GRESELI = {
  titlu: 'My mistakes', cheie: 'greseli', pas: 'greseli', carduri: v => v || {}, cu: (v, carduri) => carduri,
  ordine: v => v,
  cere: x => [`Find a better move`, `Against ${x.el} you played ${x.jucat} here.`, x.fel],
  sfat: x => TEME[x.tema].sfaturi[0],
  panou: x => `<h2>${esc(TEME[x.tema].nume)}</h2><ul>${TEME[x.tema].sfaturi.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`,
  gol: 'Review a game and your mistakes will show up here to replay.',
};
const DESCHIDERI = {
  titlu: 'My openings', cheie: 'deschideri', carduri: v => v?.carduri || {}, cu: (v, carduri) => ({ ...v, carduri }),
  // pozițiile care apar des vin primele
  ordine: (v, tot) => { const n = deCateOri(tot.jocuri); return v.sort((a, b) => (a.vazut ? 0 : 1) - (b.vazut ? 0 : 1) || (n.get(b.id) || 0) - (n.get(a.id) || 0)); },
  cere: (x, tot) => { const n = deCateOri(tot.jocuri).get(x.id) || 1; return ['What does theory play?', [x.nume, `You played ${x.jucat} here${n > 1 ? ` (${n} games reached this position)` : ''}.`], 'carte']; },
  sfat: x => (x.dinCarte ? `A book move${x.nume ? `: ${x.nume}` : ''}.` : 'The strongest move here, although not in the book.'),
  panou: x => `<h2>${esc(x.nume || 'Opening')}</h2><p>${esc(linie(new Chess().fen(), x.drum, 20))}</p>`,
  gol: 'No early slips found. When you leave theory with a weaker move, it shows up here.',
  pregateste: cautaIesiri,
};
export const paginaGreseli = () => repetare(GRESELI);
export const paginaDeschideri = () => repetare(DESCHIDERI);

/** Caută în ultimele partide locurile unde ai ieșit din teorie cu o mutare slabă. */
async function cautaIesiri(semnal, spune) {
  const k = cheiaMea('deschideri'), cartea = await carte, v = (await ia(k)) || { jocuri: {}, carduri: {} }, noi = {}, dejaCarduri = { ...v.carduri };
  const jocuri = ((await ia('lista:' + util().toLowerCase())) || []).filter(g => !(g.id in v.jocuri) && /\n1\. /.test(g.pgn)), M = jocuri.length ? await iaMotoare() : [];
  let i = 0, facute = 0;
  await Promise.all(M.map(async m => {
    while (i < jocuri.length) {
      const g = jocuri[i++], eu = culoareaMea(g), { noduri } = citestePgn(g.pgn), p = eu && noduri[0].fen === new Chess().fen() ? iesirea(noduri, cartea, eu) : null;
      noi[g.id] = 0;
      if (p) {
        const start = noduri[0].fen, mutari = noduri.slice(1, p).map(n => n.m.uci), negru = eu === 'b';
        const inainte = await m.cauta({ start, mutari, negru, adancime: 14, timp: 500, multipv: 5, semnal }), dupa = await evalueaza(m, noduri, p, 'rapid', semnal);
        const c = cartonas(g, noduri, p, inainte, dupa, cartea, eu);
        if (c) { noi[g.id] = c.id; dejaCarduri[c.id] ??= c; }
      }
      semnal.throwIfAborted(); spune(++facute, jocuri.length);
    }
  }));
  const r = { jocuri: { ...v.jocuri, ...noi }, carduri: dejaCarduri };
  if (jocuri.length || !Object.keys(v.jocuri).length) await pune(k, r);
  return r;
}

function repetare(sursa) {
  const oprire = new AbortController();
  let ceas, tot, toate, rand, x, fen, ultima, eu, ajutat, gata, ocupat;
  const T = paginaTabla(sursa.titlu, 'invata', mutat, '#/invata');
  const arata = (o = {}) => T.arata(fen, { eu, liber: !gata && !ocupat, ultima, ...o });

  function urmatoarea() {
    clearTimeout(ceas);
    rand = sursa.ordine(deRepetat(Object.values(toate), acum()), tot); x = rand[0];
    $('.info').innerHTML = `<b>${rand.length}</b><span class="stins">to practice</span>`;
    if (!x) return gol();
    eu = x.fen.split(' ')[1]; fen = x.fen; ultima = x.inainte; ajutat = gata = ocupat = false;
    $('.panou').innerHTML = sursa.panou(x); T.spune(...sursa.cere(x, tot));
    if (x.drum?.length) vino(); else arata();
    T.butoane(mic('indiciu', I.bec, 'Hint') + mic('solutie', I.arata, 'Solution') + mic('partida', I.inainte, 'Game'));
  }
  /** Deschiderile se joacă de la prima mutare până la poziția de rezolvat. */
  function vino() {
    const acesta = x; let k = 0; ocupat = true; fen = new Chess().fen(); ultima = null; arata();
    const pas = () => {
      if (x !== acesta) return;
      const y = joaca(fen, x.drum[k]); fen = y.fen; ultima = x.drum[k++]; sunetMutare(y.m.san);
      if (k < x.drum.length) ceas = setTimeout(pas, 380); else ocupat = false;
      arata();
    };
    ceas = setTimeout(pas, 400);
  }
  function gol() {
    const n = Object.values(toate).length, maine = Object.values(toate).filter(y => !y.stiut).length;
    fen = new Chess().fen(); ultima = null; eu = 'w'; gata = true; arata(); $('.panou').innerHTML = '';
    T.spune(n ? 'All done for now' : 'Nothing here yet', n ? `${maine} positions come back later, spaced out so they stick.` : sursa.gol);
    T.butoane(mare(n ? 'puzzle' : 'partide', n ? 'Solve puzzles' : 'My games'));
  }
  async function tine(bine) {
    if (x.notat) return;
    x.notat = true;
    // între timp se poate termina analiza altei partide, deci se citește din nou
    const k = cheiaMea(sursa.cheie), v = await ia(k), acestea = sursa.carduri(v), { notat, ...curat } = x;
    if (acestea[x.id]) { acestea[x.id] = repeta(curat, bine, acum()); toate = acestea; tot = sursa.cu(v, acestea); await pune(k, tot); }
  }
  async function reusit(u) {
    gata = true; await tine(!ajutat); sunet('corect');
    arata({ fel: 'top' });
    T.spune(ajutat ? 'That is the move' : 'Correct!', [`Best line: ${linie(x.fen, x.L1.pv, 5)} (${scrieScor(x.L1)}).`, sursa.sfat(x)], 'top');
    const acesta = x, plan = sursa.pas && !x.bifat ? await bifeaza(sursa.pas) : null;
    x.bifat = true;
    if (x === acesta && !oprire.signal.aborted) T.butoane(mic('partida', I.inainte, 'Game') + (plan ? mic('urmatoarea', I.inainte, 'Next') + plan : mare('urmatoarea', 'Next')));
  }
  async function mutat(from, to) {
    const acesta = x, u = uciDin(fen, from, to, x.bune[0]), y = joaca(fen, u);
    fen = y.fen; ultima = u; sunetMutare(y.m.san);
    let bine = x.bune.includes(u) || y.c.isCheckmate();
    if (!bine) {
      // și alte mutări pot fi bune: hotărăște motorul
      ocupat = true; arata(); T.spune('Checking…');
      try {
        const [m] = await iaMotoare(), ev = evalFinal(fen) || await m.cauta({ start: fen, negru: eu === 'w', adancime: 14, timp: 700, multipv: 1, semnal: oprire.signal });
        bine = sansaLui(x.L1, eu) - sansaLui(ev.linii[0], eu) < 4;
      } catch (e) {
        if (oprire.signal.aborted) return;
        ocupat = false; fen = x.fen; ultima = x.inainte; arata(); T.spune('The engine stopped', e.message); return;
      }
      if (x !== acesta || oprire.signal.aborted) return;
      ocupat = false;
    }
    if (bine) return reusit(u);
    ajutat = true; tine(false); sunet('gresit'); ocupat = true; arata({ fel: 'gresit' });
    T.spune('Not quite', y.m.san === x.jucat ? 'That is the move from the game.' : 'There is something stronger. Try again.', 'gresit');
    ceas = setTimeout(() => { ocupat = false; fen = x.fen; ultima = x.inainte; arata(); }, 1000);
  }
  asculta({
    urmatoarea, incearca: incarca, plan: () => { location.hash = '#/invata'; }, partide: () => { location.hash = '#/'; }, puzzle: () => { location.hash = '#/puzzle'; },
    partida: () => { location.hash = `#/joc/${encodeURIComponent(x.joc)}/${x.i}`; },
    indiciu: () => { if (ocupat) return; ajutat = true; arata({ forme: indiciu(x.bune[0]) }); T.spune('Hint', 'Move this piece.', 'viclean'); },
    solutie: () => { if (ocupat) return; ajutat = true; const u = x.bune[0]; fen = joaca(x.fen, u).fen; ultima = u; reusit(u); },
  });
  async function incarca() {
    fen = new Chess().fen(); eu = 'w'; gata = true; arata(); T.spune(sursa.titlu, 'Loading…'); T.butoane('');
    try {
      tot = sursa.pregateste ? await sursa.pregateste(oprire.signal, (k, n) => T.spune(sursa.titlu, `Looking through your openings: game ${k} of ${n}…`)) : await ia(cheiaMea(sursa.cheie));
    } catch (e) { if (!oprire.signal.aborted) { T.spune('The search stopped', e.message); T.butoane(mare('incearca', 'Try again')); } return; }
    if (oprire.signal.aborted) return;
    toate = sursa.carduri(tot); urmatoarea();
  }
  incarca();
  return () => { oprire.abort(); clearTimeout(ceas); };
}
