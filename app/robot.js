// Joc cu robotul: mai multe niveluri, ajutor la cerere, apoi partida se poate analiza.
import { Chess } from 'chess.js';
import { ROBOTI, alegeMutare } from './antrenament.js';
import { ia, pune } from './baza.js';
import { $, I, asculta, cheiaMea, esc, iaMotoare, mare, mic, paginaTabla, puneText, stareAntrenor, util } from './comune.js';
import { fata } from './desene.js';
import { sunet, sunetMutare } from './sunete.js';
import { dinUci } from './tabla.js';

const chip = (r, clasa = '') => `<span class="fata-robot ${clasa}" style="--c:${r.culoare}" aria-hidden="true">${fata(r.piesa)}</span>`;

// poziția trimisă din review, de jucat mai departe
let deLa = null;
export const joacaDin = (fen, eu) => { deLa = { fen, eu }; location.hash = '#/robot'; };

export function paginaRobot() {
  const oprire = new AbortController(), k = cheiaMea('robot');
  const inceput = new Chess().fen(), din = deLa; deLa = null;
  let J = null, c, ales = 2, culoare = din?.eu || 'w', start = din?.fen || inceput, neterminata = false, gandeste = false, sigur = false, ceas;
  const T = paginaTabla('Play', 'robot', mutat), zi = T.spune;
  T.spune = (titlu, text, fel) => zi(titlu, text, fel, R().piesa);
  const R = () => ROBOTI[J ? J.robot : ales], pas = ms => new Promise(g => { ceas = setTimeout(g, ms); });
  const portret = () => $('.ex').style.setProperty('--c', R().culoare);
  const ultima = () => J.mutari.at(-1);
  const arata = (x = {}) => T.arata(c.fen(), { eu: J.eu, liber: !J.rez && !gandeste && c.turn() === J.eu, ultima: ultima(), ...x });
  const salveaza = () => pune(k, J);

  function alegere() {
    J = null; $('.ex').classList.add('alege');
    T.arata(start, { eu: culoare === 'b' ? 'b' : 'w' });
    portret(); T.spune(`${R().nume}, about ${R().rating}`, [R().fraza, start !== inceput ? 'You continue from the position in your game.' : '', neterminata ? 'Playing now replaces your unfinished game.' : '']);
    $('.sus').innerHTML = $('.jos').innerHTML = '';
    $('.panou').innerHTML = `<div class="roboti">${ROBOTI.map((r, i) => `<button data-c="alege" data-r="${i}" aria-pressed="${i === ales}">${chip(r)}<b>${r.nume}</b><small class="stins">${r.rating}</small></button>`).join('')}</div>
      <div class="culori" role="group" aria-label="Your color">${[['w', 'White'], ['r', 'Random'], ['b', 'Black']].map(([x, t]) => `<button data-c="culoare" data-r="${x}" aria-pressed="${x === culoare}">${t}</button>`).join('')}</div>`;
    T.butoane(mare('joaca', 'Play'));
  }
  function joc() {
    $('.ex').classList.remove('alege'); $('.panou').innerHTML = '<div class="mutari-robot"></div>';
    portret();
    $('.sus').innerHTML = `${chip(R(), 'mica')}<b>${R().nume}</b><span class="stins">(${R().rating})</span>`;
    $('.jos').innerHTML = `<span class="patrat ${J.eu}"></span><b>${esc(util())}</b>`;
    innoieste();
  }
  function innoieste() {
    const h = c.history(), alb = start.split(' ')[1] === 'w', nr0 = +start.split(' ')[5];
    $('.mutari-robot').innerHTML = h.map((s, i) => `${(i + !alb) % 2 && i ? '' : `<span class="nr">${nr0 + ((i + !alb) >> 1)}.${(i + !alb) % 2 ? '..' : ''}</span>`}<span>${esc(s)}</span>`).join(' ');
    arata();
    T.butoane(J.rez ? mic('nou', I.plus, 'New game') + (h.length > 1 ? mare('analiza', 'Review') : '')
      : mic('inapoi', I.reia, 'Undo', !gandeste && h.length > (alb === (J.eu === 'w') ? 1 : 2)) + mic('ajutor', I.bec, 'Hint', !gandeste) + mic('cedez', I.steag, sigur ? 'Sure?' : 'Resign'));
  }
  function sfarsit() {
    if (!c.isGameOver()) return false;
    J.rez = c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2';
    J.cum = c.isCheckmate() ? 'checkmate' : c.isStalemate() ? 'stalemate' : c.isThreefoldRepetition() ? 'repetition' : c.isInsufficientMaterial() ? 'insufficient material' : 'the fifty-move rule';
    incheie(); return true;
  }
  function incheie() {
    const am = J.rez === '1/2-1/2' ? 'Draw' : (J.rez === '1-0') === (J.eu === 'w') ? 'You won!' : `${R().nume} won`;
    T.spune(am, `By ${J.cum}. Review the game to see where it turned.`); stareAntrenor(am === 'You won!' ? 'gafa' : am === 'Draw' ? '' : 'top', R().piesa); sunet('gata'); salveaza(); innoieste();
  }
  const pune1 = u => { const m = c.move(dinUci(u)); J.mutari.push(m.from + m.to + (m.promotion || '')); sunetMutare(m.san); return m; };
  function mutat(from, to) {
    const p = c.get(from);
    pune1(from + to + (p.type === 'p' && /[18]$/.test(to) ? 'q' : '')); sigur = false; salveaza();
    if (!sfarsit()) raspunde();
  }
  const cauta = async r => {
    const [m] = await iaMotoare();
    return (await m.cauta({ start, mutari: J.mutari, negru: c.turn() === 'b', adancime: r.adancime, timp: 1500, multipv: r.abatere ? 12 : 1, semnal: oprire.signal })).linii;
  };
  async function raspunde() {
    const acest = J; gandeste = true; innoieste(); T.spune(R().nume, 'Thinking…');
    try {
      const [linii] = await Promise.all([cauta(R()), pas(650)]);
      if (oprire.signal.aborted || J !== acest || J.rez) return;
      const m = pune1(alegeMutare(linii, R(), c.fen()));
      gandeste = false; salveaza();
      if (!sfarsit()) { T.spune(`${R().nume} played ${m.san}`, c.isCheck() ? 'Check! Your move.' : 'Your move.'); innoieste(); }
    } catch (e) { if (!oprire.signal.aborted) { gandeste = false; T.spune('The engine stopped', e.message); T.butoane(mare('iar', 'Try again')); } }
  }
  asculta({
    alege: b => { ales = +b.dataset.r; alegere(); }, culoare: b => { culoare = b.dataset.r; alegere(); },
    joaca: () => {
      J = { robot: ales, eu: culoare === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : culoare, start, mutari: [], rez: null, cand: Date.now() };
      neterminata = false; c = new Chess(start); gandeste = sigur = false; salveaza(); joc();
      if (c.turn() !== J.eu) raspunde(); else T.spune(R().nume, 'Your move. Good luck!');
    },
    iar: raspunde, nou: () => { pune(k, null); start = inceput; alegere(); },
    inapoi: () => { do { c.undo(); J.mutari.pop(); } while (c.turn() !== J.eu); salveaza(); innoieste(); T.spune(R().nume, 'Take another look.'); },
    ajutor: async () => {
      const acest = J; gandeste = true; innoieste(); T.spune('Hint', 'Looking…');
      try {
        const [l] = await cauta({ adancime: 14 });
        if (J !== acest || J.rez) return;
        gandeste = false; innoieste(); const u = l.pv[0];
        arata({ forme: [{ orig: u.slice(0, 2), dest: u.slice(2, 4), brush: 'verde' }] }); T.spune('Hint', 'This is a strong move here.');
      } catch (e) { if (!oprire.signal.aborted) { gandeste = false; innoieste(); T.spune('The engine stopped', e.message); } }
    },
    cedez: () => {
      if (!sigur) { sigur = true; innoieste(); return; }
      J.rez = J.eu === 'w' ? '0-1' : '1-0'; J.cum = 'resignation'; gandeste = false; incheie();
    },
    analiza: async () => {
      const x = new Chess(start), robot = `${R().nume} (bot)`; for (const u of J.mutari) x.move(dinUci(u));
      const alb = J.eu === 'w';
      for (const [a, b] of Object.entries({ Event: 'Bot game', Date: new Date(J.cand).toISOString().slice(0, 10).replaceAll('-', '.'), Round: String(J.cand), White: alb ? util() : robot, Black: alb ? robot : util(), [alb ? 'BlackElo' : 'WhiteElo']: String(R().rating), Result: J.rez })) x.setHeader(a, b);
      location.hash = `#/joc/${await puneText(x.pgn())}`;
    },
  });
  // o partidă începută se continuă
  ia(k).then(v => {
    if (oprire.signal.aborted) return;
    if (din) neterminata = !!v && !v.rez && v.mutari.length > 0;
    if (!v || din) return alegere();
    J = v; start = J.start || inceput; c = new Chess(start); for (const u of J.mutari) c.move(dinUci(u));
    joc();
    if (J.rez) incheie(); else if (c.turn() !== J.eu) raspunde(); else T.spune(R().nume, 'Welcome back. Your move.');
  });
  return () => { oprire.abort(); clearTimeout(ceas); };
}
