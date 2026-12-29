// Puzzle-urile și antrenamentul din propriile greșeli.
import { Chess } from 'chess.js';
import { evalFinal, sansaLui, scrieScor } from './analiza.js';
import { alegePuzzle, citestePuzzle, ePotrivita, ratingNou } from './antrenament.js';
import { ia, pune } from './baza.js';
import { $, I, asculta, cheiaMea, ecran, esc, iaMotoare, mare, mic, paginaTabla, semn } from './comune.js';
import { TEME, deRepetat, repeta } from './jurnal.js';
import { linie } from './explica.js';
import { sunet, sunetMutare } from './sunete.js';
import { dinUci, joaca } from './tabla.js';

let baza;
const puzzleuri = () => (baza ??= fetch('puzzle.json').then(r => r.json()).catch(e => { baza = null; throw e; }));
const indiciu = u => [{ orig: u.slice(0, 2), brush: 'verde' }];
const sageata = u => [{ orig: u.slice(0, 2), dest: u.slice(2, 4), brush: 'verde' }];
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
  $('.panou').innerHTML = `<label>Theme<select>${[['', 'All themes'], ...Object.entries(TEME).filter(([k]) => k !== 'position').map(([k, t]) => [k, t.nume])].map(([k, t]) => `<option value="${k}" ${k === tema ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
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
      T.spune('Not quite', 'Look at checks, captures and threats, then try again.', semn('ratat'));
      ceas = setTimeout(() => { ({ fen, ultima } = inapoi); arata(); }, 900);
      return;
    }
    muta(u); pas++;
    if (pas >= P.solutie.length || new Chess(fen).isCheckmate()) return termina();
    arata({ fel: 'top', asteapta: true });
    ceas = setTimeout(() => { muta(P.solutie[pas++]); arata(); cere(); }, 550);
  }
  function termina() {
    gata = true; noteaza(!gresit); arata({ fel: 'top' }); sunet('corect');
    const t = Object.values(TEME).filter(x => x.puzzle.some(k => P.teme.includes(k))).map(x => x.nume.toLowerCase());
    T.spune(gresit ? 'Solved, with help' : 'Solved!', [`Puzzle rating ${P.rating}. Yours: ${st.rating} (${P.schimb >= 0 ? '+' : ''}${P.schimb}).`, t.length ? `Theme: ${t.slice(0, 2).join(', ')}.` : ''], semn('top'));
    butoane();
  }
  function rezolva() {
    if (pas >= P.solutie.length) return termina();
    muta(P.solutie[pas++]); arata({ asteapta: true });
    ceas = setTimeout(rezolva, 900);
  }
  const alege = () => {
    const i = alegePuzzle(date, { rating: st.rating, cerute: TEME[tema]?.puzzle, vazute: new Set(st.vazute) });
    P = { ...citestePuzzle(date.p[i], date.teme), i }; gresit = false; porneste();
  };
  asculta({
    urmatorul: alege, iar: porneste, incearca: incarca,
    indiciu: () => { if (!ultima || pas % 2) return; gresit = true; noteaza(false); arata({ forme: indiciu(P.solutie[pas]) }); T.spune('Hint', 'Move this piece.', semn('viclean')); },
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

// ---------- Învățatul din greșeli ----------
export function paginaInvata() {
  const oprire = new AbortController(), acum = () => Date.now() / 1000;
  let ceas, toate, rand, x, fen, ultima, eu, ajutat, gata, ocupat;
  const T = paginaTabla('Learn', 'invata', mutat);
  const arata = (o = {}) => T.arata(fen, { eu, liber: !gata && !ocupat, ultima, ...o });

  function urmatoarea() {
    clearTimeout(ceas);
    rand = deRepetat(Object.values(toate), acum()); x = rand[0];
    $('.info').innerHTML = `<b>${rand.length}</b><span class="stins">to practice</span>`;
    if (!x) return gol();
    eu = x.fen.split(' ')[1]; fen = x.fen; ultima = x.inainte; ajutat = gata = ocupat = false;
    const t = TEME[x.tema];
    $('.panou').innerHTML = `<h2>${esc(t.nume)}</h2><ul>${t.sfaturi.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`;
    arata();
    T.spune('Find a better move', `Against ${x.el} you played ${x.jucat} here.`, semn(x.fel));
    T.butoane(mic('indiciu', I.bec, 'Hint') + mic('solutie', I.arata, 'Solution') + mic('partida', I.inainte, 'Game'));
  }
  function gol() {
    const n = Object.values(toate).length, maine = Object.values(toate).filter(y => !y.stiut).length;
    fen = new Chess().fen(); ultima = null; eu = 'w'; gata = true; arata(); $('.panou').innerHTML = '';
    T.spune(n ? 'All done for now' : 'Nothing here yet', n ? `${maine} positions come back later, spaced out so they stick.` : 'Review a game and your mistakes will show up here to replay.');
    T.butoane(mare(n ? 'puzzle' : 'partide', n ? 'Solve puzzles' : 'My games'));
  }
  async function tine(bine) {
    if (x.notat) return;
    x.notat = true;
    // între timp se poate termina analiza altei partide, deci se citește din nou
    const k = cheiaMea('greseli'), acestea = (await ia(k)) || {}, { notat, ...curat } = x;
    if (acestea[x.id]) { acestea[x.id] = repeta(curat, bine, acum()); toate = acestea; await pune(k, acestea); }
  }
  async function reusit(u) {
    gata = true; await tine(!ajutat); sunet('corect');
    arata({ fel: 'top' });
    T.spune(ajutat ? 'That is the move' : 'Correct!', [`Best line: ${linie(x.fen, x.L1.pv, 5)} (${scrieScor(x.L1)}).`, TEME[x.tema].sfaturi[0]], semn('top'));
    T.butoane(mic('partida', I.inainte, 'Game') + mare('urmatoarea', 'Next'));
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
    T.spune('Not quite', y.m.san === x.jucat ? 'That is the move from the game.' : 'There is something stronger. Try again.', semn('gresit'));
    ceas = setTimeout(() => { ocupat = false; fen = x.fen; ultima = x.inainte; arata(); }, 1000);
  }
  asculta({
    urmatoarea, partide: () => { location.hash = '#/'; }, puzzle: () => { location.hash = '#/puzzle'; },
    partida: () => { location.hash = `#/joc/${encodeURIComponent(x.joc)}/${x.i}`; },
    indiciu: () => { if (ocupat) return; ajutat = true; arata({ forme: indiciu(x.bune[0]) }); T.spune('Hint', 'Move this piece.', semn('viclean')); },
    solutie: () => { if (ocupat) return; ajutat = true; const u = x.bune[0]; fen = joaca(x.fen, u).fen; ultima = u; reusit(u); arata({ fel: 'top', forme: sageata(u) }); },
  });
  T.spune('Learn', 'Loading…');
  ia(cheiaMea('greseli')).then(v => { toate = v || {}; if (!oprire.signal.aborted) urmatoarea(); });
  return () => { oprire.abort(); clearTimeout(ceas); };
}
