// Finalurile de bază, jucate contra lui Stockfish.
import { Chess } from 'chess.js';
import { ia, pune } from './baza.js';
import { $, I, asculta, cheiaMea, ecran, esc, iaMotoare, icon, mare, mic, paginaTabla } from './comune.js';
import { fata } from './desene.js';
import { FINALURI, MUTARI_REMIZA, pozitie, scapat, stare } from './finaluri.js';
import { bifeaza } from './plan.js';
import { sunet, sunetMutare } from './sunete.js';
import { dinUci } from './tabla.js';

function lista() {
  let viu = true;
  ecran.innerHTML = `<div class="pagina"><div class="bara"><a class="sageata" href="#/invata" aria-label="Back">${icon(I.inapoi)}</a><h1>Endgames</h1></div><div class="drumuri"></div></div>`;
  ia(cheiaMea('finaluri')).then(r => {
    if (!viu) return;
    $('.drumuri').innerHTML = FINALURI.map(f => `<a class="drum" href="#/finaluri/${f.id}"><span class="fata-robot" style="--c:${f.tel === 'win' ? '#5b9a34' : '#3d7ea6'}" aria-hidden="true">${fata(f.piesa)}</span>
      <span><b>${f.nume}</b><small class="stins">${r?.[f.id] ? `Done in ${r[f.id]} moves` : f.tel === 'win' ? 'Win it' : 'Do not lose'}</small></span>${r?.[f.id] ? `<span class="bifa-pas da">${icon('M5 12.500l5 5L19.500 7')}</span>` : icon(I.inainte)}</a>`).join('');
  });
  return () => { viu = false; };
}

export function paginaFinal(id) {
  const f = FINALURI.find(x => x.id === id);
  if (!f) return lista();
  const oprire = new AbortController(), eu = f.eu || 'w';
  let start, c, mutari, gata, ocupat, avertizat, ajutat, ceas, runda = 0;
  const T = paginaTabla(esc(f.nume), 'final', mutat, '#/finaluri');
  $('.panou').innerHTML = `<p>${esc(f.sfat)}</p>`;
  const ale = () => Math.ceil(mutari.length / 2);
  const arata = (x = {}) => {
    T.arata(c.fen(), { eu, liber: !gata && !ocupat, ultima: mutari.at(-1), ...x });
    $('.info').innerHTML = `<b>${ale()}</b><span class="stins">${f.tel === 'draw' ? `of ${MUTARI_REMIZA} moves` : ale() === 1 ? 'move' : 'moves'}</span>`;
  };
  const butoane = () => T.butoane(mic('inapoi', I.reia, 'Undo', !ocupat && mutari.length > 1) + mic('ajutor', I.bec, 'Hint', !ocupat) + mic('iar', I.plus, 'Restart'));
  function incepe(fen) {
    clearTimeout(ceas); runda++;
    start = fen; c = new Chess(fen); mutari = []; gata = ocupat = avertizat = ajutat = false;
    arata(); butoane(); T.spune(f.tel === 'win' ? (f.dama ? 'Get a new queen safely' : 'Checkmate the king') : 'Hold the draw', f.sfat);
  }
  const cauta = async (adancime, timp) => {
    const [m] = await iaMotoare();
    return (await m.cauta({ start, mutari, negru: c.turn() === 'b', adancime, timp, multipv: 1, semnal: oprire.signal })).linii[0];
  };
  const pune1 = u => { const m = c.move(dinUci(u)); mutari.push(u); sunetMutare(m.san); return m; };
  async function incheie(r) {
    gata = true; ocupat = false; arata(r === 'reusit' ? { fel: 'top' } : {}); sunet(r === 'reusit' ? 'gata' : 'gresit');
    if (r !== 'reusit') {
      T.spune(f.tel === 'win' ? (c.isStalemate() ? 'Stalemate: a draw' : 'It ended in a draw') : 'Lost this time', 'Take back your last move or start again.', 'ratat');
      T.butoane(mic('inapoi', I.reia, 'Undo', mutari.length > 0) + mare('iar', 'Try again')); return;
    }
    const n = ale();
    T.spune(f.tel === 'win' ? 'Well done!' : 'You held the draw!', ajutat ? 'Now try it once more without help.' : `${n} moves, no help.`, 'top'); T.butoane('');
    if (!ajutat) { const k = cheiaMea('finaluri'), v = (await ia(k)) || {}; await pune(k, { ...v, [id]: Math.min(v[id] || Infinity, n) }); }
    const plan = await bifeaza('final');
    if (!oprire.signal.aborted) T.butoane(mic('iar', I.reia, 'Again') + (plan || mare('lista', 'All endgames')));
  }
  async function mutat(from, to) {
    const p = c.get(from), acum = runda;
    pune1(from + to + (p.type === 'p' && /[18]$/.test(to) ? 'q' : ''));
    let r = stare(c, f, ale()); if (r) return incheie(r);
    ocupat = true; arata(); butoane();
    try {
      const [l] = await Promise.all([cauta(18, 700), new Promise(g => { ceas = setTimeout(g, 450); })]);
      if (acum !== runda || oprire.signal.aborted) return;
      const s = (l.mat !== undefined ? Math.sign(l.mat) * 2000 : l.cp) * (eu === 'w' ? 1 : -1), pierdut = scapat(f, s);
      const m = pune1(l.pv[0]); ocupat = false;
      r = stare(c, f, ale()); if (r) return incheie(r);
      if (pierdut && !avertizat) { sunet('gresit'); T.spune(f.tel === 'win' ? 'The win slipped away' : 'This now loses', 'Press Undo and look for another way.', 'gresit'); } else if (!pierdut) T.spune(`Stockfish played ${m.san}`, 'Your move.');
      avertizat = pierdut; arata(); butoane();
    } catch (e) { if (!oprire.signal.aborted) { ocupat = false; c.undo(); mutari.pop(); arata(); butoane(); T.spune('The engine stopped', `${e.message} Move again.`); } }
  }
  asculta({
    iar: () => incepe(pozitie(f)), lista: () => { location.hash = '#/finaluri'; }, plan: () => { location.hash = '#/invata'; },
    inapoi: () => { do { c.undo(); mutari.pop(); } while (c.turn() !== eu); gata = avertizat = false; ajutat = true; arata(); butoane(); T.spune('Try another move', f.sfat); },
    ajutor: async () => {
      const acum = runda; ocupat = ajutat = true; arata(); butoane();
      try {
        const u = (await cauta(20, 900)).pv[0];
        if (acum !== runda || oprire.signal.aborted) return;
        ocupat = false; butoane(); arata({ forme: [{ orig: u.slice(0, 2), dest: u.slice(2, 4), brush: 'verde' }] });
      } catch (e) { if (!oprire.signal.aborted) { ocupat = false; arata(); butoane(); T.spune('The engine stopped', e.message); } }
    },
  });
  incepe(pozitie(f));
  return () => { oprire.abort(); clearTimeout(ceas); };
}
