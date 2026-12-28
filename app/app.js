import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import { FELURI, RELE, citestePgn, clasifica, claseaza, evalFinal, nod, rezumat, sansa, scrieScor } from './analiza.js';
import { explica, linie } from './explica.js';
import { Motor, PUTERI, prinAndroid, prinWorker } from './motor.js';
import { ia, pune, setari } from './baza.js';
import * as chesscom from './chesscom.js';

const ecran = document.getElementById('ecran');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = (s, r = document) => r.querySelector(s);
const spune = e => esc(e?.message || e);
const util = () => setari.get('utilizator', '');
const carte = fetch('deschideri.json').then(r => r.json());

// ---------- Motorul: unul singur, pornit la prima nevoie ----------
let motor;
function iaMotor() {
  return (motor ??= (async () => {
    if (!globalThis.Nativ) return new Motor(prinWorker()).porneste();
    // unele telefoane nu lasă procesul nativ să pornească; atunci merge varianta mică, în pagină
    const nativ = new Motor(prinAndroid());
    try {
      return await Promise.race([nativ.porneste(), new Promise((_, nu) => setTimeout(() => nu(new Error('Motorul nativ nu răspunde.')), 15000))]);
    } catch (e) { console.warn('motor nativ:', e.message); nativ.inchide(); return new Motor(prinWorker()).porneste(); }
  })().catch(e => { motor = null; throw e; }));
}

// ---------- Desene mici ----------
function semn(fel, marime = '') {
  const f = FELURI[fel];
  return `<svg class="semn" viewBox="0 0 100 100" ${marime} role="img" aria-label="${f.nume}">${desenSemn(f)}</svg>`;
}
const desenSemn = f => `<circle cx="50" cy="50" r="48" fill="${f.culoare}"/><text x="50" y="72" font-size="${f.semn.length > 1 ? 58 : 62}" font-weight="900" font-family="system-ui,sans-serif" text-anchor="middle" fill="#fff">${f.semn}</text>`;
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// ---------- Drumuri ----------
let iesire = null;
async function mergi() {
  iesire?.(); iesire = null;
  const [, unde, arg] = location.hash.split('/');
  scrollTo(0, 0);
  if (unde === 'joc' && arg) return paginaJoc(decodeURIComponent(arg));
  if (unde === 'setari' || !util()) return paginaSetari();
  if (unde === 'pgn') return paginaPgn();
  return paginaLista();
}
addEventListener('hashchange', mergi);

/** Text primit din afară (Share pe telefon, click pe extensie): link de partidă sau PGN. */
globalThis.primeste = async text => {
  const id = chesscom.idDinText(text);
  if (id) { location.hash = `#/joc/${id}`; return; }
  try { location.hash = `#/joc/${await puneText(text)}`; } catch { location.hash = '#/pgn'; }
};
/** Butonul „Înapoi” de pe Android: din orice ecran la listă, din listă afară. */
globalThis.inapoi = () => {
  if (!util() || ['', '#', '#/'].includes(location.hash)) return false;
  location.hash = '#/';
  return true;
};
async function puneText(pgn) {
  const { antet, noduri } = citestePgn(pgn.trim());
  if (noduri.length < 2) throw new Error('Nu e nicio mutare în text.');
  let h = 5381; for (const c of pgn) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
  const id = 'pgn-' + h.toString(36);
  await pune('joc:' + id, { id, pgn: pgn.trim(), alb: { nume: antet.White || 'Alb', rating: antet.WhiteElo }, negru: { nume: antet.Black || 'Negru', rating: antet.BlackElo } });
  return id;
}

// ---------- Setări ----------
function paginaSetari() {
  const prima = !util();
  ecran.innerHTML = `<form class="pagina">
    <div class="bara"><h1>${prima ? 'Analiza Șah' : 'Setări'}</h1></div>
    <div class="card">
      <label>Utilizatorul tău de pe chess.com
        <input name="u" value="${esc(util())}" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>
      <label>Cât de adânc caută motorul
        <select name="p">${Object.entries(PUTERI).map(([k, p]) => `<option value="${k}" ${k === setari.get('putere', 'normal') ? 'selected' : ''}>${p.nume}: adâncime ${p.adancime}, cel mult ${String(p.timp / 1000).replace('.', ',')} s pe mutare</option>`).join('')}</select></label>
      <p class="eroare" role="alert"></p>
      <button class="verde">Salvează</button>
    </div>
    <p class="stins">Partidele se iau din arhiva publică chess.com, fără parolă. Analiza se face doar pe dispozitivul tău.</p>
  </form>`;
  $('form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, u = f.u.value.trim(), b = $('button', f);
    b.disabled = true; $('.eroare', f).textContent = '';
    try {
      if (u.toLowerCase() !== util().toLowerCase()) await chesscom.luni(u);
      setari.set('utilizator', u); setari.set('putere', f.p.value);
      globalThis.chrome?.storage?.local.set({ utilizator: u, vazut: 0 });
      if (location.hash === '' || location.hash === '#/') mergi(); else location.hash = '#/';
    } catch (x) { $('.eroare', f).textContent = x.message; b.disabled = false; }
  };
}

function paginaPgn() {
  ecran.innerHTML = `<form class="pagina"><div class="bara"><h1>Analizează un PGN</h1></div>
    <div class="card"><label>Lipește partida sau linkul ei<textarea name="t" required></textarea></label>
    <p class="eroare" role="alert"></p><button class="verde">Analizează</button></div></form>`;
  $('form').onsubmit = async e => {
    e.preventDefault();
    const t = e.target.t.value, id = chesscom.idDinText(t);
    if (id && !t.includes('[')) { location.hash = `#/joc/${id}`; return; }
    try { location.hash = `#/joc/${await puneText(t)}`; } catch { $('.eroare').textContent = 'Nu pot citi partida. Copiază tot PGN-ul, cu mutările în engleză.'; }
  };
}

// ---------- Lista partidelor ----------
const RITM = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Pe zile' };
const eEu = (g, c) => (c === 'w' ? g.alb : g.negru).nume.toLowerCase() === util().toLowerCase();
const culoareaMea = g => (eEu(g, 'w') ? 'w' : eEu(g, 'b') ? 'b' : null);
const rezultat = r => (r === 'win' ? ['v', '+', 'Victorie'] : ['checkmated', 'timeout', 'resigned', 'abandoned', 'lose'].includes(r) ? ['i', '−', 'Înfrângere'] : ['r', '=', 'Remiză']);

async function paginaLista() {
  let viu = true; iesire = () => { viu = false; };
  const u = util(), kLista = 'lista:' + u.toLowerCase();
  ecran.innerHTML = `<div class="pagina"><div class="bara"><h1>${esc(u)}</h1><button data-h="#/pgn">PGN</button><button data-h="#/setari">Setări</button></div>
    <p class="stare stins" role="status">Caut partide noi…</p><div class="partide"></div><button class="mai" hidden>Partide mai vechi</button></div>`;
  ecran.onclick = e => { const h = e.target.closest('[data-h]')?.dataset.h; if (h) location.hash = h; };
  const stare = $('.stare'), cutie = $('.partide'), mai = $('.mai');
  const precizii = JSON.parse(setari.get('precizii', '{}'));
  let toate = [], aratate = 40, ramase = [];
  const arata = () => {
    cutie.innerHTML = toate.slice(0, aratate).map(g => {
      const c = culoareaMea(g) || 'w', eu = c === 'w' ? g.alb : g.negru, el = c === 'w' ? g.negru : g.alb, [k, s, t] = rezultat(eu.rez), p = precizii[g.id];
      return `<button class="partida" data-h="#/joc/${esc(g.id)}"><span class="rez ${k}" role="img" aria-label="${t}">${s}</span>
        <span><b>${esc(el.nume)} (${esc(el.rating)})</b><small class="stins">${RITM[g.ritm] || ''} · ${c === 'w' ? 'cu albele' : 'cu negrele'} · ${new Date(g.cand * 1000).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })}</small></span>
        <span class="dreapta">${p ? `<b>${p[c].toFixed(1)}</b><small class="stins">precizie</small>` : '<small class="stins">Analizează</small>'}</span></button>`;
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
    stare.textContent = toate.length ? '' : 'Nu ai încă partide terminate pe chess.com.';
    await pune(kLista, toate.slice(0, 100));
    globalThis.chrome?.storage?.local.set({ vazut: toate[0]?.cand || 0 });
    globalThis.chrome?.action?.setBadgeText({ text: '' });
  } catch (e) { if (viu) stare.textContent = e.message + (toate.length ? ' Vezi partidele salvate.' : ''); }
}

// ---------- Revizuirea unei partide ----------
async function paginaJoc(id) {
  const oprire = new AbortController();
  iesire = () => { oprire.abort(); removeEventListener('keydown', taste); globalThis.Nativ?.treaz(false); };
  ecran.onclick = null;
  ecran.innerHTML = '<div class="pagina"><p class="stins" role="status">Deschid partida…</p></div>';
  let g;
  try {
    g = await ia('joc:' + id) || ((await ia('lista:' + util().toLowerCase())) || []).find(x => x.id === id) || (util() && await chesscom.cauta(util(), id));
    if (!g) throw new Error('Partida nu e în arhiva ta. Dacă abia s-a terminat, mai așteaptă un minut și încearcă din nou.');
  } catch (e) {
    if (oprire.signal.aborted) return;
    ecran.innerHTML = `<div class="pagina"><p class="eroare" role="alert">${spune(e)}</p><button class="verde">Încearcă din nou</button><button class="gol">Partidele mele</button></div>`;
    $('.verde').onclick = mergi; $('.gol').onclick = () => { location.hash = '#/'; };
    return;
  }
  await pune('joc:' + g.id, g);
  const cartea = await carte, { noduri } = citestePgn(g.pgn);
  if (oprire.signal.aborted) return;

  const ratinguri = { w: +g.alb.rating || undefined, b: +g.negru.rating || undefined };
  const eu = culoareaMea(g), putere = setari.get('putere', 'normal');
  // i: poziția arătată; ramura: mutările încercate de utilizator, pornind din noduri[ramura.baza]
  const S = { i: 0, intors: eu === 'b', gata: false, ramura: null, exersez: false, mesaj: '', eroare: '' };
  const lista = () => (S.ramura ? noduri.slice(0, S.ramura.baza + 1).concat(S.ramura.noduri) : noduri);
  const negru = fen => fen.split(' ')[1] === 'b';

  ecran.innerHTML = `<div class="joc"><div class="stanga"><div class="jucator sus"></div><div class="scena"><div class="evalbar"><i></i><span class="sus"></span><span class="jos"></span></div><div class="tabla"></div></div><div class="jucator jos"></div></div>
    <div class="panou"><div class="bara"><button class="gol inapoi" aria-label="Partidele mele">←</button><h2 style="flex:1">Revizuirea partidei</h2><button class="intoarce">Întoarce tabla</button></div>
      <div class="antrenor" aria-live="polite"></div><div class="grafic" hidden></div>
      <div class="derulant"><div class="sumar card" hidden></div><div class="mutari"></div></div>
      <div class="comenzi"><button data-c="start" aria-label="Început">${icon('M18 5l-7 7 7 7M7 5v14')}</button><button data-c="inapoi" aria-label="Mutarea dinainte">${icon('M15 5l-7 7 7 7')}</button><button data-c="greseala" aria-label="Următorul moment important">${icon('M12 5v9M12 19v.01')}</button><button data-c="inainte" aria-label="Mutarea următoare">${icon('M9 5l7 7-7 7')}</button><button data-c="final" aria-label="Final">${icon('M6 5l7 7-7 7M17 5v14')}</button></div>
    </div></div>`;
  const cg = Chessground($('.tabla'), {
    animation: { duration: 180 }, coordinates: true, disableContextMenu: true,
    movable: { free: false, showDests: true, events: { after: mutat } }, premovable: { enabled: false },
    drawable: { brushes: { verde: { key: 'verde', color: '#5d8f2f', opacity: 0.9, lineWidth: 11 } } },
  });

  function aseaza() {
    const n = lista()[S.i], c = new Chess(n.fen), rand = c.turn() === 'w' ? 'white' : 'black', dests = new Map();
    for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    const forme = [];
    if (n.r) {
      // semnul stă pe colțul pătratului, dar nu iese de pe tablă
      const dreapta = n.m.to[0] === (S.intors ? 'a' : 'h'), susDeTot = n.m.to[1] === (S.intors ? '1' : '8');
      forme.push({ orig: n.m.to, customSvg: { html: `<g transform="translate(${dreapta ? 56 : 68} ${susDeTot ? 0 : -14}) scale(.44)">${desenSemn(FELURI[n.r.fel])}</g>` } });
    }
    // la o mutare slabă, săgeata arată ce trebuia jucat; în rest, ideea din poziția curentă
    const inainte = lista()[S.i - 1], slaba = n.r && !n.r.eTop && !['carte', 'fortat'].includes(n.r.fel);
    const top = S.exersez ? null : slaba ? inainte.ev.linii[0].pv[0] : S.ramura ? n.ev?.linii[0].pv[0] : null;
    if (top) forme.push({ orig: top.slice(0, 2), dest: top.slice(2, 4), brush: 'verde' });
    cg.set({
      fen: n.fen, orientation: S.intors ? 'black' : 'white', turnColor: rand, lastMove: n.m ? [n.m.from, n.m.to] : undefined, check: c.isCheck() ? rand : false,
      movable: { color: rand, dests }, drawable: { autoShapes: forme },
    });
  }

  function jucator(el, c) {
    const j = c === 'w' ? g.alb : g.negru, L = lista();
    let ceas; for (let k = Math.min(S.i, L.length - 1); k > 0 && !ceas; k--) if (L[k].m.color === c) ceas = L[k].ceas;
    el.innerHTML = `<span class="patrat ${c}"></span><b>${esc(j.nume)}</b><span class="stins">${j.rating ? `(${esc(j.rating)})` : ''}</span>${ceas ? `<span class="ceas">${esc(ceas.replace(/^0:0?/, ''))}</span>` : ''}`;
  }

  function bara() {
    const l = lista()[S.i].ev?.linii[0], b = $('.evalbar'), s = l ? sansa(l) : 50, scor = l ? scrieScor(l).replace(/^[+-]/, '') : '';
    b.classList.toggle('intors', S.intors);
    $('i', b).style.transform = `scaleY(${s / 100})`;
    const albJos = !S.intors, alb = s >= 50;
    $('.jos', b).textContent = alb === albJos ? scor : ''; $('.sus', b).textContent = alb === albJos ? '' : scor;
    for (const x of ['.jos', '.sus']) $(x, b).className = `${x.slice(1)} ${alb ? 'pe-alb' : 'pe-negru'}`;
  }

  function antrenor() {
    const el = $('.antrenor'), L = lista(), n = L[S.i], facute = noduri.filter(x => x.ev).length;
    let titlu, text = [], butoane = '', cap = '';
    if (S.eroare) { titlu = 'Analiza s-a oprit'; text = [S.eroare]; butoane = '<button class="verde" data-b="reia">Încearcă din nou</button>'; }
    else if (S.exersez) {
      titlu = S.mesaj ? 'Mai încearcă' : 'Găsește o mutare mai bună';
      text = [S.mesaj || `Ai jucat ${noduri[S.i + 1].m.san}. Mută tu pe tablă.`];
      butoane = '<button data-b="solutie">Arată soluția</button>';
    } else if (S.ramura && !n.r && S.i > S.ramura.baza) { titlu = n.m.san; text = ['Verific mutarea…']; }
    else if (n.r) {
      const x = explica(L, S.i, eu);
      titlu = x.titlu; text = x.text; cap = semn(n.r.fel);
      if (!n.r.eTop && L[S.i - 1].ev.linii[0].pv.length > 1) butoane += '<button data-b="varianta">Arată varianta bună</button>';
      if (!S.ramura && S.gata && n.m.color === (eu || n.m.color) && RELE.includes(n.r.fel)) butoane = '<button class="verde" data-b="exerseaza">Încearcă din nou</button>' + butoane;
    } else if (S.gata && S.i === 0) {
      const R = rezumat(noduri, ratinguri), c = eu || 'w', q = RELE.reduce((s, k) => s + R[c].numar[k], 0);
      titlu = eu ? 'Partida ta, pe scurt' : 'Partida pe scurt';
      text = [`${eu ? 'Ai' : 'Albul a'} jucat cu precizie ${R[c].precizie?.toFixed(1) ?? '-'}. ${q ? `Sunt ${q} ${q === 1 ? 'mutare' : 'mutări'} de îndreptat.` : 'Nicio greșeală.'}`, R[c].nivel ? `Nivelul partidei: cam ${R[c].nivel}${ratinguri[c] ? `, la un rating de ${ratinguri[c]}` : ''}.` : '', noduri.at(-1).deschidere ? `Deschiderea: ${noduri.at(-1).deschidere}.` : ''];
      butoane = '<button class="verde" data-b="incepe">Începe revizuirea</button>';
    } else { titlu = S.gata ? 'Poziția de start' : 'Analizez partida'; text = S.gata ? [] : [facute ? `Mutarea ${Math.min(facute, noduri.length - 1)} din ${noduri.length - 1}. Poți răsfoi între timp.` : 'Pornesc motorul…']; }
    if (S.ramura) butoane += '<button data-b="partida">Înapoi la partidă</button>';
    el.innerHTML = `<div class="titlu">${cap}<span>${esc(titlu)}</span>${n.ev && !S.exersez ? `<span>${scrieScor(n.ev.linii[0])}</span>` : ''}</div>${text.filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}
      ${S.ramura && n.ev?.linii[0].pv.length && !S.exersez ? `<p>Continuarea: ${esc(linie(n.fen, n.ev.linii[0].pv, 6))}</p>` : ''}
      ${!S.gata && !S.eroare ? `<div class="progres"><i style="transform:scaleX(${facute / noduri.length})"></i></div>` : ''}${butoane ? `<div class="butoane">${butoane}</div>` : ''}`;
  }

  function mutari() {
    const el = $('.mutari'), prim = negru(noduri[0].fen) ? 1 : 0, r = [];
    noduri.slice(1).forEach((n, k) => {
      const poz = k + prim, nr = +noduri[0].fen.split(' ')[5] + (poz >> 1);
      if (poz % 2 === 0 || k === 0) r.push(`<span>${nr}.</span>`);
      if (k === 0 && prim) r.push('<i></i>');
      const arata = n.r && !['carte', 'fortat', 'bun', 'excelent'].includes(n.r.fel);
      r.push(`<button data-i="${k + 1}" ${n.r ? `style="${arata ? `color:${FELURI[n.r.fel].culoare}` : ''}"` : ''}>${n.r ? semn(n.r.fel) : ''}${esc(n.m.san)}</button>`);
    });
    el.innerHTML = r.join('');
  }

  function sumar() {
    if (!S.gata) return;
    const R = rezumat(noduri, ratinguri), el = $('.sumar'), rand = (t, f, m = '') => `<tr><td>${t}</td><td>${f(R.w)}</td><td>${m}</td><td>${f(R.b)}</td></tr>`;
    const nr = x => (x === null ? '-' : x.toFixed(1));
    el.innerHTML = `<table class="rezumat"><tr><th></th><th class="nume">${esc(g.alb.nume)}</th><th></th><th class="nume">${esc(g.negru.nume)}</th></tr>
      ${rand('Precizie', x => `<span class="mare">${nr(x.precizie)}</span>`)}
      ${R.w.nivel || R.b.nivel ? rand('Nivel estimat', x => x.nivel ?? '-') : ''}
      ${Object.entries(FELURI).map(([k, f]) => rand(f.nume, x => `<span style="color:${f.culoare}">${x.numar[k]}</span>`, semn(k))).join('')}
      ${['Deschidere', 'Mijlocul jocului', 'Final'].map((t, k) => rand(t, x => nr(x.faze[k]))).join('')}</table>`;
    const p = JSON.parse(setari.get('precizii', '{}'));
    p[g.id] = { w: R.w.precizie || 0, b: R.b.precizie || 0 };
    setari.set('precizii', JSON.stringify(p));
  }

  function grafic() {
    const el = $('.grafic'), n = noduri.length - 1;
    el.hidden = !noduri[1].ev;
    const s = noduri.map(x => (x.ev ? 100 - sansa(x.ev.linii[0]) : null)), pana = s.findIndex(x => x === null), v = pana < 0 ? s : s.slice(0, pana);
    const important = x => x.r && ['genial', 'critic', 'gresit', 'ratat', 'gafa'].includes(x.r.fel);
    el.innerHTML = `<svg viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><path fill="#f4f3f1" d="M0 100 ${v.map((y, x) => `L${x} ${y.toFixed(1)}`).join(' ')} L${v.length - 1} 100Z"/><path d="M0 50H${n}" stroke="#8a8683" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>
      ${v.map((y, x) => (important(noduri[x]) ? `<span class="punct" style="left:${x / n * 100}%;top:${Math.max(6, Math.min(94, y))}%;background:${FELURI[noduri[x].r.fel].culoare}"></span>` : '')).join('')}<span class="aici"></span>`;
  }

  function marcheaza() {
    const i = S.ramura ? S.ramura.baza : S.i;
    $('.mutari .aici')?.classList.remove('aici');
    const b = $(`.mutari [data-i="${i}"]`), d = $('.derulant');
    b?.classList.add('aici');
    if (b && d.scrollHeight > d.clientHeight && getComputedStyle(d).overflowY === 'auto') {
      const rb = b.getBoundingClientRect(), rd = d.getBoundingClientRect();
      if (rb.top < rd.top || rb.bottom > rd.bottom) d.scrollTop += rb.top - rd.top - rd.height / 2;
    }
    const a = $('.grafic .aici'); if (a) a.style.left = `${i / (noduri.length - 1) * 100}%`;
    $('.sumar').hidden = !(S.gata && S.i === 0 && !S.ramura);
  }

  function arata() {
    aseaza(); bara(); antrenor(); marcheaza();
    jucator($('.jucator.sus'), S.intors ? 'w' : 'b'); jucator($('.jucator.jos'), S.intors ? 'b' : 'w');
  }
  function du(i) {
    if (S.exersez) { S.exersez = false; S.mesaj = ''; }
    if (S.ramura && i <= S.ramura.baza) S.ramura = null;
    S.i = Math.max(0, Math.min(lista().length - 1, i));
    arata();
  }

  // Mutare făcută cu mâna pe tablă
  function mutat(from, to) {
    const L = lista(), a = L[S.i], c = new Chess(a.fen), m = c.move({ from, to, promotion: 'q' }), n = nod(m);
    if (!S.exersez && L[S.i + 1]?.m.uci === n.m.uci) return du(S.i + 1);
    if (!S.ramura) S.ramura = { baza: S.i, noduri: [] };
    S.ramura.noduri = S.ramura.noduri.slice(0, S.i - S.ramura.baza).concat(n);
    const exercitiu = S.exersez; S.exersez = false; S.mesaj = '';
    S.i++; arata();
    verifica(S.ramura, S.i, exercitiu);
  }
  async function verifica(ramura, i, exercitiu) {
    const L = lista(), a = L[i - 1], b = L[i];
    try {
      a.ev ??= await evalueaza(L, i - 1); b.ev ??= await evalueaza(L, i);
    } catch (e) { if (!oprire.signal.aborted) { S.eroare = e.message; arata(); } return; }
    b.r = clasifica(a, b, { rating: ratinguri[b.m.color], pierdereAdversar: a.r?.pierdere || 0 });
    if (S.ramura !== ramura || S.i !== i) return;
    if (exercitiu && b.r.pierdere >= 5) {
      S.ramura = null; S.i = i - 1; S.exersez = true;
      S.mesaj = `${b.m.san}: ${FELURI[b.r.fel].nume.toLowerCase()}. ${explica(L, i, eu).text[0]?.replace(/ (Mai bine era|Ai ratat).*$/, '') || ''}`;
      if (/^.*: [^.]+\. Ai ratat/.test(S.mesaj)) S.mesaj = `${b.m.san}: ${FELURI[b.r.fel].nume.toLowerCase()}. Există ceva mai bun.`;
    }
    arata();
  }

  async function evalueaza(L, i) {
    return evalFinal(L[i].fen) || (await iaMotor()).cauta({
      ...PUTERI[putere], start: L[0].fen, mutari: L.slice(1, i + 1).map(n => n.m.uci), negru: negru(L[i].fen), semnal: oprire.signal,
    });
  }

  async function analizeaza() {
    S.eroare = '';
    const kA = 'analiza:' + g.id, vechi = await ia(kA), ordine = Object.keys(PUTERI);
    if (vechi && vechi.ev.length === noduri.length && ordine.indexOf(vechi.putere) >= ordine.indexOf(putere)) vechi.ev.forEach((e, i) => { noduri[i].ev = e; });
    else {
      globalThis.Nativ?.treaz(true);
      try {
        (await iaMotor()).partidaNoua();
        for (let i = 0; i < noduri.length; i++) {
          noduri[i].ev ??= await evalueaza(noduri, i);
          if (oprire.signal.aborted) return;
          claseaza(noduri.slice(0, i + 1), cartea, ratinguri);
          if (i) { const b = $(`.mutari [data-i="${i}"]`); b.innerHTML = semn(noduri[i].r.fel) + esc(noduri[i].m.san); }
          grafic();
          if (S.i === i && !S.ramura) arata(); else { antrenor(); marcheaza(); }
        }
        await pune(kA, { putere, ev: noduri.map(n => n.ev) });
      } catch (e) {
        if (oprire.signal.aborted) return;
        motor = null; S.eroare = e.message; antrenor(); return;
      } finally { globalThis.Nativ?.treaz(false); }
    }
    claseaza(noduri, cartea, ratinguri);
    S.gata = true; mutari(); grafic(); sumar(); arata();
  }

  const importante = () => noduri.map((n, i) => [n, i]).filter(([n]) => n.r && (!eu || n.m.color === eu) && ['genial', 'critic', ...RELE].includes(n.r.fel)).map(([, i]) => i);
  const comenzi = {
    start: () => du(0), inapoi: () => du(S.i - 1), inainte: () => du(S.i + 1), final: () => du(lista().length - 1),
    greseala: () => { const x = importante(), de = S.ramura ? S.ramura.baza : S.i, u = x.find(i => i > de) ?? x[0]; if (u) { S.ramura = null; du(u); } },
    incepe: () => du(1), partida: () => { const i = S.ramura.baza; S.ramura = null; du(i); },
    varianta: () => {
      const L = lista(), a = L[S.i - 1], c = new Chess(a.fen), noi = [];
      for (const u of a.ev.linii[0].pv.slice(0, 8)) noi.push(nod(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })));
      const baza = S.ramura ? S.ramura.baza : S.i - 1, pana = S.ramura ? S.ramura.noduri.slice(0, S.i - 1 - baza) : [];
      S.ramura = { baza, noduri: pana.concat(noi) };
      arata(); verifica(S.ramura, S.i);
    },
    exerseaza: () => { S.i--; S.exersez = true; S.mesaj = ''; arata(); },
    solutie: () => { S.exersez = false; S.i++; comenzi.varianta(); },
    reia: () => { S.eroare = ''; antrenor(); analizeaza(); },
  };
  // la răsfoirea unei ramuri, pozițiile neanalizate se verifică pe rând
  const cuVerificare = f => { f(); if (S.ramura && S.i > S.ramura.baza && !lista()[S.i].r) verifica(S.ramura, S.i); };
  $('.panou').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { S.ramura = null; du(+b.dataset.i); }
    else if (comenzi[b.dataset.c || b.dataset.b]) cuVerificare(comenzi[b.dataset.c || b.dataset.b]);
    else if (b.matches('.inapoi')) location.hash = '#/';
    else if (b.matches('.intoarce')) { S.intors = !S.intors; arata(); }
  };
  $('.grafic').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); S.ramura = null; du(Math.round((e.clientX - r.left) / r.width * (noduri.length - 1))); };
  function taste(e) {
    if (e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const f = { ArrowLeft: 'inapoi', ArrowRight: 'inainte', ArrowUp: 'start', ArrowDown: 'final' }[e.key];
    if (f) { e.preventDefault(); cuVerificare(comenzi[f]); } else if (e.key === 'f') { S.intors = !S.intors; arata(); }
  }
  addEventListener('keydown', taste);

  mutari(); arata(); analizeaza();
}

mergi();
globalThis.Nativ?.gata();
