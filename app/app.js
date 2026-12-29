import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import { FELURI, PRINCIPALE, RELE, citestePgn, clasifica, claseaza, nod, rezumat, sansa, scrieScor } from './analiza.js';
import { ceaMaiBuna, explica, linie, peScurt, priceperi } from './explica.js';
import { dinUci } from './tabla.js';
import { PUTERI } from './motor.js';
import { ia, pune, setari } from './baza.js';
import { $, ANTRENOR, I, analizeazaPartida, carte, culoareaMea, eNegru, ecran, esc, evalueaza, figurine, formaSemn, iaMotoare, icon, puneText, ratinguriDin, reiaMotoare, semn, spune, stareAntrenor, tineMinte, util } from './comune.js';
import { paginaDeschideri, paginaGreseli, paginaPuzzle, paginaRush } from './exercitii.js';
import { paginaInvata } from './plan.js';
import { paginaFinal } from './ecranfinal.js';
import { aduCopia, salveazaCopia } from './copie.js';
import { joacaDin, paginaRobot } from './robot.js';
import { paginaCifre } from './cifre.js';
import { ico, mini } from './desene.js';
import { drumul, planul } from './plan.js';
import { PASI, serieAcum, ziua } from './antrenament.js';
import { trimiteFisier, trimitePoza } from './poza.js';
import { sunet, sunetMutare } from './sunete.js';
import * as chesscom from './chesscom.js';

// ---------- Drumuri ----------
let iesire = null, inapoiInPagina = null;
const MENIU = { '': ['Games', 'jocuri'], puzzle: ['Puzzles', 'puzzle'], invata: ['Learn', 'invata'], robot: ['Play', 'robot'], cifre: ['Insights', 'cifre'] };
const PARINTE = { greseli: 'invata', deschideri: 'invata', finaluri: 'invata', rush: 'puzzle' };
const meniu = document.getElementById('meniu');
meniu.innerHTML = Object.entries(MENIU).map(([k, [t, d]]) => `<a href="#/${k}" data-p="${k}">${ico(d)}<span>${t}</span></a>`).join('');
async function mergi() {
  iesire?.(); iesire = null; inapoiInPagina = null; ecran.onclick = null;
  const [, unde, arg, mut] = location.hash.split('/');
  scrollTo(0, 0);
  const activ = PARINTE[unde] || unde || '', cuMeniu = !!util() && Object.hasOwn(MENIU, activ);
  meniu.hidden = !cuMeniu; document.body.classList.toggle('cu-meniu', cuMeniu);
  if (cuMeniu) for (const a of meniu.children) { if (a.dataset.p === activ) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (unde === 'joc' && arg) return paginaJoc(decodeURIComponent(arg), +mut || 0);
  if (unde === 'setari' || !util()) return paginaSetari();
  if (unde === 'pgn') return paginaPgn();
  const p = { puzzle: paginaPuzzle, invata: paginaInvata, greseli: paginaGreseli, deschideri: paginaDeschideri, finaluri: paginaFinal, rush: paginaRush, robot: paginaRobot, cifre: paginaCifre }[unde];
  if (p) { iesire = p(arg) || null; return; }
  return paginaLista();
}
addEventListener('hashchange', mergi);

/** Text primit din afară (Share pe telefon, click pe extensie): link de partidă sau PGN. */
globalThis.primeste = async text => {
  const id = !text.includes('[Event') && chesscom.idDinText(text); // un PGN întreg are și linkul în el
  if (id) { location.hash = `#/joc/${id}`; return; }
  try { location.hash = `#/joc/${await puneText(text)}`; } catch { location.hash = '#/pgn'; }
};
/** Butonul „Înapoi” de pe Android: din orice ecran la listă, din listă afară. */
globalThis.inapoi = () => {
  if (inapoiInPagina?.()) return true;
  if (!util() || ['', '#', '#/'].includes(location.hash)) return false;
  location.hash = '#/';
  return true;
};
// ---------- Setări ----------
function paginaSetari() {
  const prima = !util();
  ecran.innerHTML = `<form class="pagina">
    <div class="bara"><h1>${prima ? 'Chess Review' : 'Settings'}</h1></div>
    <div class="card">
      <label>Your chess.com username
        <input name="u" value="${esc(util())}" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>
      <label>Engine strength
        <select name="p">${Object.entries(PUTERI).map(([k, p]) => `<option value="${k}" ${k === setari.get('putere', 'normal') ? 'selected' : ''}>${p.nume}: depth ${p.adancime}, up to ${p.timp / 1000}s per move</option>`).join('')}</select></label>
      <label class="bifa"><input type="checkbox" name="s" ${setari.get('sunet', 'da') === 'da' ? 'checked' : ''}> Sounds</label>
      <p class="eroare" role="alert"></p>
      <button class="verde">Save</button>
    </div>
    ${globalThis.Nativ ? '' : `<div class="card"><h2>Your progress</h2>
      <p class="stins">${prima ? 'Coming from another device? Load the file you saved there.' : 'Save it to a file and load it on another device. Loading adds to what is here, nothing is deleted.'}</p>
      <div class="doua-butoane">${prima ? '' : '<button type="button" data-c="salveaza">Save to file</button>'}<button type="button" data-c="incarca">Load file</button></div>
      <input type="file" accept=".json,application/json" hidden><p class="copie" role="status"></p></div>`}
    <p class="stins">Games and profile pictures come from chess.com, no password needed. The analysis runs only on this device.</p>
  </form>`;
  const fisier = $('input[type=file]');
  ecran.onclick = async e => {
    const c = e.target.closest('[data-c]')?.dataset.c, st = $('.copie');
    if (c === 'incarca') fisier.click();
    if (c === 'salveaza') try { await trimiteFisier(await salveazaCopia(util())); st.textContent = 'Saved.'; } catch (x) { if (x.name !== 'AbortError') st.textContent = x.message; }
  };
  if (fisier) fisier.onchange = async () => {
    const f = fisier.files[0], st = $('.copie'); fisier.value = '';
    if (!f) return;
    try {
      const x = await aduCopia(await f.text(), util());
      if (prima) { location.hash = '#/'; mergi(); } else st.textContent = `Loaded: ${Object.keys(x.date.greseli || {}).length} mistakes, ${Object.keys(x.date.fise || {}).length} games.`;
    } catch (y) { st.textContent = y.message; }
  };
  $('form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, u = f.u.value.trim(), b = $('button', f);
    b.disabled = true; $('.eroare', f).textContent = '';
    try {
      if (u.toLowerCase() !== util().toLowerCase()) await chesscom.luni(u);
      setari.set('utilizator', u); setari.set('putere', f.p.value); setari.set('sunet', f.s.checked ? 'da' : 'nu');
      globalThis.chrome?.storage?.local.set({ utilizator: u, vazut: 0 });
      if (location.hash === '' || location.hash === '#/') mergi(); else location.hash = '#/';
    } catch (x) { $('.eroare', f).textContent = x.message; b.disabled = false; }
  };
}

function paginaPgn() {
  ecran.innerHTML = `<form class="pagina"><div class="bara"><h1>Review a PGN</h1></div>
    <div class="card"><label>Paste a game or its link<textarea name="t" required></textarea></label>
    <p class="eroare" role="alert"></p><button class="verde">Review</button></div></form>`;
  $('form').onsubmit = async e => {
    e.preventDefault();
    const t = e.target.t.value, id = chesscom.idDinText(t);
    if (id && !t.includes('[')) { location.hash = `#/joc/${id}`; return; }
    try { location.hash = `#/joc/${await puneText(t)}`; } catch { $('.eroare').textContent = 'This PGN is not readable. Copy all of it, headers and moves.'; }
  };
}

// ---------- Lista partidelor ----------
const RITM = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily' };
const rezultat = r => (r === 'win' ? ['v', '+', 'Won'] : ['checkmated', 'timeout', 'resigned', 'abandoned', 'lose'].includes(r) ? ['i', '−', 'Lost'] : ['r', '=', 'Draw']);

async function paginaLista() {
  let viu = true; const oprire = new AbortController();
  iesire = () => { viu = false; oprire.abort(); };
  const u = util(), kLista = 'lista:' + u.toLowerCase();
  ecran.innerHTML = `<div class="pagina acasa"><div class="bara"><span class="initiala">${esc(u[0].toUpperCase())}</span><div class="eu-sunt"><h1>${esc(u)}</h1><div class="ratinguri"></div></div>
      <button class="gol patrata" data-h="#/pgn" aria-label="Review a PGN">${icon(I.plus)}</button><button class="gol patrata" data-h="#/setari" aria-label="Settings">${icon(I.setari)}</button></div>
    <div class="azi-mic"></div><div class="ultima-zona"></div><p class="stare stins" role="status">Looking for new games…</p><div class="partide"></div><button class="mai" hidden>Older games</button></div>`;
  chesscom.poza(u).then(p => { if (p && viu) $('.initiala').innerHTML = `<img src="${esc(p)}" alt="" crossorigin="anonymous" onerror="this.remove()">`; });
  planul().then(p => {
    if (!viu) return;
    const serie = serieAcum(p, ziua()), pas = PASI.find(k => p.facut[k] < p.cota[k]), tot = PASI.reduce((n, k) => n + p.cota[k], 0), da = PASI.reduce((n, k) => n + Math.min(p.facut[k], p.cota[k]), 0);
    $('.azi-mic').innerHTML = `<a href="${pas ? drumul(p, pas) : '#/invata'}">${ico('foc')}<span><b>${pas ? 'Today’s training' : 'Done for today'}</b><i class="progres"><i style="transform:scaleX(${da / tot})"></i></i></span>${serie ? `<strong>${serie}<small>${serie === 1 ? 'day' : 'days'}</small></strong>` : icon(I.inainte)}</a>`;
  });
  ecran.onclick = e => { const h = e.target.closest('[data-h]')?.dataset.h; if (h) location.hash = h; };
  const stare = $('.stare'), cutie = $('.partide'), mai = $('.mai');
  let toate = [], aratate = 40, ramase = [];
  const arata = () => {
    const precizii = JSON.parse(setari.get('precizii', '{}'));
    const parti = g => { const c = culoareaMea(g) || 'w', eu = c === 'w' ? g.alb : g.negru, el = c === 'w' ? g.negru : g.alb; return { c, el, rez: rezultat(eu.rez), p: precizii[g.id]?.[c], tabla: g.fen ? mini(g.fen, c === 'b') : '<span class="mini"></span>' }; };
    const ritmuri = new Map(); for (const g of toate) if (!ritmuri.has(g.ritm)) ritmuri.set(g.ritm, +(culoareaMea(g) === 'b' ? g.negru : g.alb).rating);
    $('.ratinguri').innerHTML = [...ritmuri].filter(([k, r]) => RITM[k] && r).slice(0, 3).map(([k, r]) => `<span>${RITM[k]} <b>${r}</b></span>`).join('');
    const g0 = toate[0];
    if (g0) {
      const x = parti(g0), t = { v: 'You beat', i: 'You lost to', r: 'You drew with' }[x.rez[0]];
      $('.ultima-zona').innerHTML = `<section class="ultima ${x.rez[0]}">${x.tabla}<div><h2>${t} ${esc(x.el.nume)}</h2><p>${RITM[g0.ritm] || ''} as ${x.c === 'w' ? 'White' : 'Black'}${x.p ? `, <b>${x.p.toFixed(1)}</b> accuracy` : ''}</p><button class="verde" data-h="#/joc/${esc(g0.id)}">Review</button></div></section>`;
    }
    let zi = '';
    const azi = ziua(), ieri = ziua(new Date(Date.now() - 864e5));
    cutie.innerHTML = toate.slice(1, aratate).map(g => {
      const { c, el, rez: [k, s, t], p, tabla } = parti(g), d = new Date(g.cand * 1000), z = ziua(d);
      const cap = z === zi ? '' : `<h2>${z === azi ? 'Today' : z === ieri ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</h2>`; zi = z;
      return `${cap}<button class="partida" data-h="#/joc/${esc(g.id)}">${tabla}
        <span><b>${esc(el.nume)}</b><small class="stins">${esc(el.rating)} · ${RITM[g.ritm] || ''} · ${c === 'w' ? 'White' : 'Black'}</small></span>
        <span class="dreapta">${p ? `<b>${p.toFixed(1)}</b>` : '<small class="stins">Review</small>'}</span><span class="rez ${k}" role="img" aria-label="${t}">${s}</span></button>`;
    }).join('');
    mai.hidden = !(aratate < toate.length || ramase.length);
  };
  toate = (await ia(kLista)) || [];
  if (!viu) return;
  arata();
  mai.onclick = async () => {
    aratate += 40;
    if (aratate > toate.length && ramase.length) {
      mai.disabled = true;
      try { toate = toate.concat(await chesscom.partide(ramase[0])); ramase.shift(); } catch (e) { stare.textContent = e.message; }
      mai.disabled = false;
    }
    if (viu) arata();
  };
  try {
    ramase = await chesscom.luni(u);
    let noi = [];
    while (ramase.length && noi.length < 20) noi = noi.concat(await chesscom.partide(ramase.shift()));
    if (!viu) return;
    toate = noi; arata();
    stare.textContent = toate.length ? '' : 'No finished games on chess.com yet.';
    await pune(kLista, toate.slice(0, 100));
    globalThis.chrome?.storage?.local.set({ vazut: toate[0]?.cand || 0 });
    globalThis.chrome?.action?.setBadgeText({ text: '' });
    // ultima partidă se analizează din mers, ca să fie gata când o deschizi
    const g = toate[0];
    if (g && !(await ia('analiza:' + g.id))) try {
      const { noduri } = citestePgn(g.pgn);
      if (noduri.length < 2) return;
      stare.textContent = 'Getting your latest game ready…';
      await analizeazaPartida(g.id, noduri, oprire.signal);
      await tineMinte(g, noduri, rezumat(claseaza(noduri, await carte, ratinguriDin(g)), ratinguriDin(g)));
      if (viu) { stare.textContent = ''; arata(); }
    } catch (e) { if (viu) { stare.textContent = ''; console.warn(e.message); } }
  } catch (e) { if (viu) stare.textContent = e.message + (toate.length ? ' Showing saved games.' : ''); }
}

// ---------- Revizuirea unei partide ----------
async function paginaJoc(id, laMutarea = 0) {
  const oprire = new AbortController();
  let S;
  iesire = () => { oprire.abort(); clearTimeout(S?.demo?.ceas); removeEventListener('keydown', taste); globalThis.Nativ?.treaz(false); };
  ecran.onclick = null;
  ecran.innerHTML = '<div class="pagina"><p class="stins" role="status">Opening the game…</p></div>';
  let g;
  try {
    g = await ia('joc:' + id) || ((await ia('lista:' + util().toLowerCase())) || []).find(x => x.id === id) || (util() && await chesscom.cauta(util(), id));
    if (!g) throw new Error("This game isn't in your archive. If it just ended, wait a minute and try again.");
  } catch (e) {
    if (oprire.signal.aborted) return;
    ecran.innerHTML = `<div class="pagina"><p class="eroare" role="alert">${spune(e)}</p><button class="verde">Try again</button><button class="gol">My games</button></div>`;
    $('.verde').onclick = mergi; $('.gol').onclick = () => { location.hash = '#/'; };
    return;
  }
  await pune('joc:' + g.id, g);
  const cartea = await carte, { noduri } = citestePgn(g.pgn);
  if (oprire.signal.aborted) return;

  const ratinguri = ratinguriDin(g);
  const eu = culoareaMea(g), putere = setari.get('putere', 'normal'), N = noduri.length - 1;
  // i: poziția arătată; ramura: mutările încercate de utilizator, pornind din noduri[ramura.baza];
  // demo: varianta care se joacă singură la „Show” sau „Best”
  S = { mod: 'sumar', i: 0, intors: eu === 'b', gata: false, ramura: null, demo: null, exersez: false, mesaj: '', eroare: '', toate: false, poze: {}, skills: null };
  const imagine = (c, clasa) => `<img class="${clasa}" src="${esc(S.poze[c])}" alt="" crossorigin="anonymous" data-cul="${c}">`;
  const lista = () => (S.ramura ? noduri.slice(0, S.ramura.baza + 1).concat(S.ramura.noduri) : noduri);

  ecran.innerHTML = `<div class="rev">
    <header class="antet"><button class="gol" data-c="iesi" aria-label="Back">${icon(I.inapoi)}</button><h1>Game Review</h1>
      <button class="gol" data-c="intoarce" aria-label="Flip board">${icon(I.intoarce)}</button><button class="gol" data-c="setari" aria-label="Settings">${icon(I.setari)}</button><button class="gol joaca" data-c="joaca" aria-label="Play from this position">${icon(I.robot)}</button></header>
    <div class="evalbar"><i></i><span></span></div>
    <div class="antrenor">${ANTRENOR}<div class="bula" aria-live="polite"></div></div>
    <div class="zona"><div class="jucator sus"></div><div class="tabla"></div><div class="jucator jos"></div></div>
    <div class="banda"><button class="gol" data-c="inapoi" aria-label="Previous move">${icon(I.inapoi)}</button><div class="sina"></div><button class="gol" data-c="inainte" aria-label="Next move">${icon(I.inainte)}</button></div>
    <div class="continut"><div class="grafic" hidden></div><div class="sumar"></div><div class="mutari"></div></div>
    <div class="actiuni"></div></div>`;
  const rev = $('.rev'), sina = $('.sina');
  const cg = Chessground($('.tabla'), {
    animation: { duration: 180 }, coordinates: true, disableContextMenu: true,
    movable: { free: false, showDests: true, events: { after: mutat } }, premovable: { enabled: false },
    drawable: { brushes: { verde: { key: 'verde', color: '#5d8f2f', opacity: 0.9, lineWidth: 11 } } },
  });

  function aseaza() {
    const d = S.demo, n = d ? d.noduri[d.k] : lista()[S.i], fel = d ? (d.tip === 'best' && d.k ? 'top' : null) : n.r?.fel;
    const c = new Chess(n.fen), rand = c.turn() === 'w' ? 'white' : 'black', dests = new Map();
    if (!d) for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    const forme = [];
    if (fel) forme.push(formaSemn(n.m.to, fel, S.intors));
    const top = !d && S.ramura && !S.exersez && n.ev?.linii[0].pv[0];
    if (top) forme.push({ orig: top.slice(0, 2), dest: top.slice(2, 4), brush: 'verde' });
    $('.tabla').style.setProperty('--fel', fel ? FELURI[fel].culoare : '#f6f669');
    cg.set({
      fen: n.fen, orientation: S.intors ? 'black' : 'white', turnColor: rand, lastMove: n.m ? [n.m.from, n.m.to] : undefined, check: c.isCheck() ? rand : false,
      movable: { color: d ? undefined : rand, dests }, drawable: { autoShapes: forme },
    });
  }

  function jucator(el, c) {
    const j = c === 'w' ? g.alb : g.negru, L = lista();
    let ceas; for (let k = Math.min(S.i, L.length - 1); k > 0 && !ceas; k--) if (L[k].m.color === c) ceas = L[k].ceas;
    el.innerHTML = `${S.poze[c] ? imagine(c, 'fata') : ''}<span class="patrat ${c}"></span><b>${esc(j.nume)}</b><span class="stins">${j.rating ? `(${esc(j.rating)})` : ''}</span>${ceas ? `<span class="ceas">${esc(ceas.replace(/^0:0?/, ''))}</span>` : ''}`;
  }

  function bara() {
    const l = lista()[S.i].ev?.linii[0], b = $('.evalbar'), s = l ? sansa(l) : 50;
    b.classList.toggle('intors', S.intors); b.classList.toggle('negru', s < 50);
    b.style.setProperty('--s', s / 100);
    $('span', b).textContent = l ? scrieScor(l) : '';
  }

  // ---------- Antrenorul ----------
  function antrenor() {
    const el = $('.bula'), L = lista(), n = L[S.i], facute = noduri.filter(x => x.ev).length;
    const progres = !S.gata && !S.eroare ? `<div class="progres"><i style="transform:scaleX(${facute / noduri.length})"></i></div>` : '';
    let titlu = '', text = [], cap = '', scor = n.ev?.linii[0];
    if (S.eroare) { titlu = 'The analysis stopped'; text = [S.eroare]; }
    else if (S.mod === 'sumar') { text = [S.gata ? peScurt(noduri, eu) : facute ? `Analyzing move ${Math.min(facute, N)} of ${N}…` : 'Starting the engine…']; scor = null; }
    else if (S.exersez) { titlu = S.mesaj ? 'Not quite' : 'Find a better move'; text = [S.mesaj || `You played ${noduri[S.i + 1].m.san}. Make your move on the board.`]; scor = null; }
    else if (S.demo?.tip === 'best') { const x = ceaMaiBuna(L, S.i); ({ titlu, text, scor } = x); cap = semn('top'); }
    else if (n.r) {
      const x = explica(L, S.i);
      titlu = x.titlu; cap = semn(n.r.fel);
      if (S.demo || S.arat || S.ramura) text = x.text;
      if (S.ramura && n.ev.linii[0].pv.length) text = [...text, `Next: ${linie(n.fen, n.ev.linii[0].pv, 6)}`];
    } else if (S.i === 0) titlu = 'Starting position';
    else { titlu = n.m.san; text = [S.ramura ? 'Checking this move…' : 'Not analyzed yet…']; }
    el.innerHTML = `${titlu ? `<div class="titlu">${cap}<b>${figurine(titlu.split(' ')[0])} ${esc(titlu.split(' ').slice(1).join(' '))}</b>${scor ? `<span>${scrieScor(scor)}</span>` : ''}</div>` : ''}${text.filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}${progres}`;
    el.scrollTop = 0;
    const felul = S.demo?.tip === 'best' ? 'top' : S.exersez && S.mesaj ? 'gresit' : S.mod === 'joc' && !S.exersez ? n.r?.fel : ''; stareAntrenor(felul);
    el.parentElement.classList.toggle('lung', S.mod === 'joc' && text.filter(Boolean).length > 1);
  }

  function actiuni() {
    const n = lista()[S.i], b = (c, i, t, da, activ) => `<button class="mic" data-c="${c}" ${da ? '' : 'disabled'} ${activ === undefined ? '' : `aria-pressed="${activ}"`}>${icon(i)}<span>${t}</span></button>`;
    const mare = (c, t) => `<button class="verde mare" data-c="${c}">${t}</button>`;
    let h;
    if (S.eroare) h = mare('reia', 'Try again');
    else if (S.mod === 'sumar') h = (S.gata && !globalThis.Nativ ? b('trimite', I.trimite, 'Share', true) : '') + mare('incepe', 'Start Review');
    else if (S.exersez) h = b('solutie', I.top, 'Solution', true) + mare('renunta', 'Skip');
    else {
      const areBest = n.r && !n.r.eTop && !['carte', 'fortat'].includes(n.r.fel), alMeu = n.r && (!eu || n.m.color === eu) && RELE.includes(n.r.fel);
      h = b('exerseaza', I.reia, 'Retry', S.gata && alMeu && !S.ramura) + b('arata', I.arata, 'Show', !!n.r, !!(S.arat || S.demo?.tip === 'show')) + b('best', I.top, 'Best', areBest, S.demo?.tip === 'best')
        + (S.ramura ? mare('partida', 'Back to game') : S.i >= N ? mare('sumar', 'Summary') : mare('inainte', 'Next'));
    }
    $('.actiuni').innerHTML = h;
    $('.joaca').disabled = new Chess(n.fen).isGameOver();
  }

  // ---------- Rezumatul ----------
  function sumar() {
    const el = $('.sumar'), R = S.gata ? rezumat(noduri, ratinguri) : null;
    const rand = (t, f, m = '', clasa = '') => `<tr class="${clasa}"><th scope="row">${t}</th><td>${f('w')}</td><td>${m}</td><td>${f('b')}</td></tr>`;
    const cutie = c => `<span class="cutie ${c}">`, j = { w: g.alb, b: g.negru };
    let h = rand('Players', c => `<span class="nume">${esc(j[c].nume)}</span>${S.poze[c] ? imagine(c, `poza ${c === eu ? 'eu' : ''}`) : `<span class="poza ${c === eu ? 'eu' : ''}">${esc(j[c].nume[0].toUpperCase())}</span>`}`, '', 'sus');
    if (R) {
      const sk = { w: priceperi(noduri, 'w'), b: priceperi(noduri, 'b') }, feluri = Object.entries(FELURI).slice(0, S.toate ? undefined : PRINCIPALE);
      h += rand('Accuracy', c => `${cutie(c)}${R[c].precizie?.toFixed(1) ?? '-'}</span>`)
        + rand('Skills', c => (sk[c].length ? `<button class="gol skill" data-c="skills" data-cul="${c}" aria-expanded="${S.skills === c}">+${sk[c].length}</button>` : '-'), icon(I.bec), 'linie')
        + (S.skills ? `<tr><td colspan="4"><div class="etichete">${sk[S.skills].map(x => `<button data-i="${x.i}">${esc(x.nume)}</button>`).join('')}</div></td></tr>` : '')
        + feluri.map(([k, f], i) => rand(f.nume, c => `<b style="color:${f.culoare}">${R[c].numar[k]}</b>`, semn(k), i ? '' : 'linie')).join('')
        + `<tr><td colspan="4"><button class="gol lat" data-c="toate" aria-expanded="${S.toate}" aria-label="${S.toate ? 'Show fewer' : 'Show all move types'}">${icon(S.toate ? 'M6 15l6-6 6 6' : I.jos)}</button></td></tr>`;
      if (R.w.nivel || R.b.nivel) h += rand('Game Rating', c => `${cutie(c)}${R[c].nivel ?? '-'}</span>`, '', 'linie');
      h += Object.keys(R.w.parti).map((t, i) => rand(t, c => (R[c].parti[t] ? semn(R[c].parti[t]) : '-'), '', i ? '' : 'linie')).join('');
    }
    el.innerHTML = `<table>${h}</table>${R && noduri[N].deschidere ? `<p class="stins">${esc(noduri[N].deschidere.slice(4))}</p>` : ''}`;
  }

  // ---------- Mutările: listă pe laptop, bandă pe telefon ----------
  const ARATATE = ['genial', 'critic', 'viclean', ...RELE];
  const cuSemn = n => n.r && (ARATATE.includes(n.r.fel) || n.r.fel === 'top');
  const mutare = (n, i) => `<button data-i="${i}" ${cuSemn(n) ? `style="color:${FELURI[n.r.fel].culoare}"` : ''}>${cuSemn(n) ? semn(n.r.fel) : ''}<span>${figurine(n.m.san)}</span></button>`;
  function mutari() {
    const prim = eNegru(noduri[0].fen) ? 1 : 0, nr0 = +noduri[0].fen.split(' ')[5], a = [], b = [];
    noduri.slice(1).forEach((n, k) => {
      const poz = k + prim;
      if (poz % 2 === 0 || k === 0) { const t = `<span class="nr">${nr0 + (poz >> 1)}.</span>`; a.push(t); b.push(t); }
      if (k === 0 && prim) a.push('<i></i>');
      const x = mutare(n, k + 1); a.push(x); b.push(x);
    });
    $('.mutari').innerHTML = a.join(''); sina.innerHTML = b.join('');
  }
  const improspateaza = i => { for (const e of rev.querySelectorAll(`button[data-i="${i}"]`)) { e.outerHTML = mutare(noduri[i], i); } };

  function grafic() {
    const el = $('.grafic');
    el.hidden = !noduri[1].ev;
    const s = noduri.map(x => (x.ev ? 100 - sansa(x.ev.linii[0]) : null)), pana = s.indexOf(null), v = pana < 0 ? s : s.slice(0, pana);
    el.innerHTML = `<svg viewBox="0 0 ${N} 100" preserveAspectRatio="none" aria-hidden="true"><path fill="#fff" d="M0 100 ${v.map((y, x) => `L${x} ${y.toFixed(1)}`).join(' ')} L${v.length - 1} 100Z"/><path d="M0 50H${N}" stroke="#8a8683" stroke-width="1.500" vector-effect="non-scaling-stroke"/></svg>
      ${v.map((y, x) => (noduri[x].r && ARATATE.includes(noduri[x].r.fel) && noduri[x].r.fel !== 'imprecis' ? `<span class="punct" style="left:${x / N * 100}%;top:${Math.max(6, Math.min(94, y))}%;background:${FELURI[noduri[x].r.fel].culoare}"></span>` : '')).join('')}<span class="aici"></span>`;
  }

  // banda: când o tragi cu degetul, tabla urmează mutarea din mijloc
  let trage = false;
  const centru = e => e.offsetLeft + e.offsetWidth / 2 - sina.clientWidth / 2;
  function marcheaza() {
    const i = S.ramura ? S.ramura.baza : S.i;
    for (const e of rev.querySelectorAll('button.aici')) e.classList.remove('aici');
    for (const e of rev.querySelectorAll(`button[data-i="${i}"]`)) e.classList.add('aici');
    const a = $('.grafic .aici'); if (a) { a.style.left = `${i / N * 100}%`; a.hidden = S.mod === 'sumar'; }
    const b = $(`.mutari [data-i="${i}"]`), d = $('.continut');
    if (b?.offsetParent) {
      const rb = b.getBoundingClientRect(), rd = d.getBoundingClientRect();
      if (rb.top < rd.top || rb.bottom > rd.bottom) d.scrollTop += rb.top - rd.top - rd.height / 2;
    }
    if (!trage && sina.offsetParent) { const e = $(`[data-i="${i}"]`, sina); sina.scrollTo({ left: e ? centru(e) : 0, behavior: 'smooth' }); }
  }
  for (const t of ['touchstart', 'wheel', 'pointerdown']) sina.addEventListener(t, () => { trage = true; }, { passive: true });
  let cadru = 0;
  sina.addEventListener('scroll', () => {
    if (!trage || cadru) return;
    cadru = requestAnimationFrame(() => {
      cadru = 0;
      const x = sina.scrollLeft;
      let bun = null, dist = Infinity;
      for (const e of sina.querySelectorAll('[data-i]')) { const d = Math.abs(centru(e) - x); if (d < dist) { dist = d; bun = e; } }
      if (bun && +bun.dataset.i !== S.i) { S.ramura = null; du(+bun.dataset.i); }
    });
  }, { passive: true });

  function arata() {
    rev.dataset.mod = S.mod;
    aseaza(); bara(); antrenor(); actiuni(); marcheaza();
    jucator($('.jucator.sus'), S.intors ? 'w' : 'b'); jucator($('.jucator.jos'), S.intors ? 'b' : 'w');
  }
  function opresteDemo() { clearTimeout(S.demo?.ceas); S.demo = null; S.arat = false; }
  function du(i) {
    opresteDemo();
    S.exersez = false; S.mesaj = ''; S.mod = 'joc';
    if (S.ramura && i <= S.ramura.baza) S.ramura = null;
    const vechi = S.i;
    S.i = Math.max(0, Math.min(lista().length - 1, i));
    if (S.i !== vechi && S.i) sunetMutare(lista()[S.i].m.san);
    arata();
  }

  /** Joacă singură o variantă pe tablă, câte o mutare. */
  function porneste(tip, { fen, pv }) {
    opresteDemo();
    const c = new Chess(fen), start = lista().slice(0, S.i + 1).findLast(n => n.fen === fen);
    const d = { tip, k: 0, noduri: [start || { fen }, ...pv.map(u => nod(c.move(dinUci(u))))] };
    S.demo = d;
    const pas = () => { if (S.demo !== d || d.k >= d.noduri.length - 1) return; d.k++; sunetMutare(d.noduri[d.k].m.san); aseaza(); d.ceas = setTimeout(pas, 1100); };
    d.ceas = setTimeout(pas, tip === 'best' ? 350 : 900);
    arata();
  }

  // Mutare făcută cu mâna pe tablă
  function mutat(from, to) {
    const L = lista(), c = new Chess(L[S.i].fen), n = nod(c.move({ from, to, promotion: 'q' }));
    if (!S.exersez && L[S.i + 1]?.m.uci === n.m.uci) return du(S.i + 1);
    S.arat = false; S.mod = 'joc';
    if (!S.ramura) S.ramura = { baza: S.i, noduri: [] };
    S.ramura.noduri = S.ramura.noduri.slice(0, S.i - S.ramura.baza).concat(n);
    const exercitiu = S.exersez; S.exersez = false; S.mesaj = '';
    S.i++; sunetMutare(n.m.san); arata();
    verifica(S.ramura, S.i, exercitiu);
  }
  async function verifica(ramura, i, exercitiu) {
    const L = lista(), a = L[i - 1], b = L[i];
    try {
      const [m] = await iaMotoare();
      a.ev ??= await evalueaza(m, L, i - 1, putere, oprire.signal); b.ev ??= await evalueaza(m, L, i, putere, oprire.signal);
    } catch (e) { if (!oprire.signal.aborted) { S.eroare = e.message; arata(); } return; }
    b.r = clasifica(a, b, { rating: ratinguri[b.m.color], pierdereAdversar: a.r?.pierdere || 0 });
    if (S.ramura !== ramura || S.i !== i) return;
    if (exercitiu) sunet(RELE.includes(b.r.fel) ? 'gresit' : 'corect');
    if (exercitiu && RELE.includes(b.r.fel)) {
      const x = explica(L, i);
      S.ramura = null; S.i = i - 1; S.exersez = true;
      // prima propoziție spune ce e rău; una care ar da soluția nu se arată
      S.mesaj = `${x.titlu}. ${/^(There was|Better|\S+ was winning)/.test(x.text[0] || '') ? 'There is something stronger.' : x.text[0] || ''}`;
    }
    arata();
  }

  async function analizeaza() {
    S.eroare = '';
    let clasate = 1; // mutările se clasează în ordine, chiar dacă pozițiile vin amestecate
    try {
      await analizeazaPartida(g.id, noduri, oprire.signal, () => {
        const deLa = clasate;
        while (clasate <= N && noduri[clasate].ev && noduri[clasate - 1].ev) clasate++;
        if (clasate > deLa) {
          claseaza(noduri.slice(0, clasate), cartea, ratinguri, deLa);
          for (let i = deLa; i < clasate; i++) improspateaza(i);
          grafic();
          if (S.mod === 'joc' && !S.ramura && S.i >= deLa && S.i < clasate) arata(); else marcheaza();
        }
        if (S.mod === 'sumar') antrenor();
      });
    } catch (e) {
      if (oprire.signal.aborted) return;
      reiaMotoare(); S.eroare = e.message; arata(); return;
    }
    if (oprire.signal.aborted) return;
    claseaza(noduri, cartea, ratinguri);
    S.gata = true; tineMinte(g, noduri, rezumat(noduri, ratinguri)); mutari(); grafic(); sumar(); arata();
  }

  const comenzi = {
    iesi: () => { if (S.mod === 'joc') comenzi.sumar(); else location.hash = '#/'; },
    setari: () => { location.hash = '#/setari'; },
    joaca: () => { const { fen } = lista()[S.i]; joacaDin(fen, eu || fen.split(' ')[1]); },
    intoarce: () => { S.intors = !S.intors; arata(); },
    skills: b => { S.skills = S.skills === b.dataset.cul ? null : b.dataset.cul; sumar(); },
    trimite: () => trimitePoza(g, noduri, rezumat(noduri, ratinguri), eu, S.poze).catch(e => { if (e.name !== 'AbortError') { $('.bula').innerHTML = `<p>${spune(e)}</p>`; } }),
    toate: () => { S.toate = !S.toate; sumar(); },
    sumar: () => { opresteDemo(); S.ramura = null; S.exersez = false; S.mod = 'sumar'; S.i = 0; arata(); $('.continut').scrollTop = 0; },
    incepe: () => du(1), start: () => du(0), final: () => du(lista().length - 1),
    inapoi: () => du(S.i - 1), inainte: () => du(S.i + 1),
    partida: () => { const i = Math.min(N, S.ramura.baza + 1); S.ramura = null; du(i); },
    arata: () => {
      if (S.arat || S.demo?.tip === 'show') { opresteDemo(); arata(); return; }
      const x = explica(lista(), S.i), fel = lista()[S.i].r.fel;
      if (x.demo.pv.length && !['carte', 'fortat'].includes(fel)) porneste('show', x.demo); else { opresteDemo(); S.arat = true; arata(); }
    },
    best: () => { if (S.demo?.tip === 'best') { opresteDemo(); arata(); } else porneste('best', ceaMaiBuna(lista(), S.i).demo); },
    exerseaza: () => { opresteDemo(); S.i--; S.exersez = true; S.mesaj = ''; arata(); },
    solutie: () => { du(S.i + 1); comenzi.best(); },
    renunta: () => du(S.i + 1),
    reia: () => { S.eroare = ''; arata(); analizeaza(); },
  };
  rev.onclick = e => {
    const b = e.target.closest('button');
    if (b?.dataset.i) { trage = false; S.ramura = null; du(+b.dataset.i); return; }
    const f = comenzi[b?.dataset.c]; if (!f) return;
    trage = false; f(b);
    // la răsfoirea unei ramuri, pozițiile neanalizate se verifică pe rând
    if (S.ramura && S.i > S.ramura.baza && !lista()[S.i].r) verifica(S.ramura, S.i);
  };
  $('.grafic').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); trage = false; S.ramura = null; du(Math.round((e.clientX - r.left) / r.width * N)); };
  function taste(e) {
    if (e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const f = { ArrowLeft: 'inapoi', ArrowRight: 'inainte', ArrowUp: 'start', ArrowDown: 'final', f: 'intoarce' }[e.key];
    if (f) { e.preventDefault(); trage = false; comenzi[f](); }
  }
  addEventListener('keydown', taste);
  // „Înapoi” de pe Android: din mutări la rezumat, apoi la listă
  inapoiInPagina = () => { if (S.mod !== 'joc') return false; comenzi.sumar(); return true; };

  mutari(); sumar(); if (laMutarea) du(Math.min(N, laMutarea)); else arata();
  analizeaza();
  // o poză care nu se încarcă lasă în loc inițiala
  rev.addEventListener('error', e => { const c = e.target.dataset?.cul; if (c && S.poze[c]) { S.poze[c] = null; sumar(); arata(); } }, true);
  if (g.ritm) for (const [c, j] of [['w', g.alb], ['b', g.negru]]) chesscom.poza(j.nume).then(u => { if (u && !oprire.signal.aborted) { S.poze[c] = u; sumar(); arata(); } });
}

mergi();
globalThis.Nativ?.gata();
// pe iPhone aplicația e pagina web pusă pe ecranul principal; service worker-ul o ține și fără net
if (location.hostname.endsWith('.github.io')) navigator.serviceWorker?.register('sw.js');
