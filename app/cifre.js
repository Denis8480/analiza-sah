// Insights: ce spun partidele analizate, luate împreună.
import { citestePgn, claseaza, rezumat } from './analiza.js';
import { ia } from './baza.js';
import { $, analizeazaPartida, asculta, carte, cheiaMea, ecran, esc, ratinguriDin, tineMinte, util } from './comune.js';
import { TEME, aduna } from './jurnal.js';

const RITMURI = [['', 'All games'], ['rapid', 'Rapid'], ['blitz', 'Blitz'], ['bullet', 'Bullet'], ['daily', 'Daily']];
const CATE = 20, unu = x => (x == null ? '-' : x.toFixed(1)), laSuta = x => Math.round(x) + '%';
const bara = (nume, valoare, text, din, extra = '') => `<div class="bara-cifra"><span>${esc(nume)}</span><i><b style="width:${Math.max(1, valoare / din * 100)}%"></b></i><strong>${text}</strong>${extra}</div>`;
const card = (titlu, continut, nota = '') => `<section class="card"><h2>${titlu}</h2>${continut}${nota ? `<p class="stins">${nota}</p>` : ''}</section>`;

export function paginaCifre() {
  const oprire = new AbortController();
  let fise = {}, lista = [], ritm = '', lucreaza = false;
  ecran.innerHTML = `<div class="pagina cifre"><div class="bara"><h1>Insights</h1><select aria-label="Time control">${RITMURI.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
    <div class="de-analizat"></div><div class="tablou"></div></div>`;
  $('select').onchange = e => { ritm = e.target.value; deseneaza(); };
  const lipsa = () => lista.slice(0, CATE).filter(g => !fise[g.id]);

  function cere(text = '') {
    const n = lipsa().length;
    $('.de-analizat').innerHTML = !n && !text ? '' : `<div class="card"><p role="status">${esc(text || `${n} of your last ${Math.min(CATE, lista.length)} games are not reviewed yet.`)}</p>${lucreaza ? '<button data-c="opreste">Stop</button>' : n ? '<button class="verde" data-c="toate">Review them all</button>' : ''}</div>`;
  }

  function deseneaza() {
    const alese = Object.values(fise).filter(x => !ritm || x.ritm === ritm), el = $('.tablou');
    if (!alese.length) { el.innerHTML = `<p class="stins">${ritm ? 'No reviewed games at this time control.' : 'Review a few games and your numbers show up here.'}</p>`; return; }
    const A = aduna(alese), maxTema = A.teme[0]?.[1] || 1, g = A.graba;
    const deschideri = (v, t) => (v.length ? `<h3>${t}</h3><table><thead><tr><th>Opening</th><th>Games</th><th>Score</th><th>Accuracy</th></tr></thead><tbody>${v.map(x => `<tr><th scope="row">${esc(x.nume)}</th><td>${x.n}</td><td>${laSuta(x.scor)}</td><td>${unu(x.precizie)}</td></tr>`).join('')}</tbody></table>` : '');
    const parti = [['Won', A.castigate, 'v'], ['Drawn', A.remize, 'r'], ['Lost', A.pierdute, 'i']];
    el.innerHTML = `<div class="dale"><div class="card"><small class="stins">Games</small><b>${A.n}</b></div><div class="card"><small class="stins">Score</small><b>${laSuta((A.castigate + A.remize / 2) / A.n * 100)}</b></div><div class="card"><small class="stins">Accuracy</small><b>${unu(A.precizie)}</b></div></div>`
      + card('Results', `<div class="rezultate">${parti.filter(x => x[1]).map(([, n, k]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</div><div class="legenda">${parti.map(([t, n, k]) => `<span><i class="${k}"></i>${t} <b>${n}</b></span>`).join('')}</div>`
        + A.culori.map(x => bara(`As ${x.nume}`, x.scor, laSuta(x.scor), 100)).join(''), 'Score by color: a win counts 1, a draw one half.')
      + (A.precizii.length > 2 ? card('Accuracy over time', `<div class="linie"></div>`) : '')
      + card('Accuracy by phase', A.etape.filter(x => x.n).map(x => bara(x.nume, x.precizie, unu(x.precizie), 100)).join(''))
      + (A.teme.length ? card('What goes wrong most', A.teme.slice(0, 6).map(([k, n]) => bara(TEME[k].nume, n, n, maxTema, `<a href="#/puzzle/${k === 'position' ? '' : k}">Practice</a>`)).join(''), 'Mistakes, misses and blunders, by theme.') : '')
      + (g.mutari ? card('Time', `${bara('Moves under 3 seconds', g.rapide / g.mutari * 100, laSuta(g.rapide / g.mutari * 100), 100)}${g.rele ? bara('Mistakes under 3 seconds', g.releRapide / g.rele * 100, laSuta(g.releRapide / g.rele * 100), 100) : ''}`,
        `You spend ${unu(g.secunde / g.mutari)} seconds on an average move.${g.rele > 4 && g.releRapide / g.rele > g.rapide / g.mutari * 1.25 ? ' Fast moves cause more than their share of mistakes: slow down.' : ''}`) : '')
      + (A.scapate.din ? card('Winning positions', bara('Not converted', A.scapate.n / A.scapate.din * 100, laSuta(A.scapate.n / A.scapate.din * 100), 100), `You had a winning position in ${A.scapate.din} games and did not win ${A.scapate.n} of them.`) : '')
      + card('Openings', deschideri(A.alb, 'As White') + deschideri(A.negru, 'As Black') || '<p class="stins">No named openings yet.</p>');
    if (A.precizii.length > 2) linia($('.linie'), A.precizii);
  }

  /** Linia preciziei: se citește cu degetul sau cu mouse-ul, iar atingerea deschide partida. */
  function linia(el, v) {
    const jos = Math.max(0, Math.floor((Math.min(...v.map(p => p.y)) - 5) / 10) * 10), Y = y => 100 - (y - jos) / (100 - jos) * 100, X = i => i / (v.length - 1) * 100;
    el.innerHTML = `<div class="plan"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="grila" d="M0 0H100M0 50H100M0 100H100"/><path class="serie" d="M${v.map((p, i) => `${X(i)} ${Y(p.y)}`).join('L')}"/></svg>
      <span class="axa" style="top:0">100</span><span class="axa" style="top:50%">${(100 + jos) / 2}</span><span class="axa" style="top:100%">${jos}</span><i class="fir" hidden></i><i class="punct-linie"></i></div>
      <p class="citire" aria-live="polite"></p>`;
    const plan = $('.plan', el), punct = $('.punct-linie', el), fir = $('.fir', el);
    let ales = v.length - 1;
    const arata = i => {
      ales = i; punct.style.left = fir.style.left = X(i) + '%'; punct.style.top = Y(v[i].y) + '%';
      const f = fise[v[i].id], zi = new Date(f.cand * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      $('.citire', el).innerHTML = `<b>${unu(v[i].y)}</b> <span class="stins">${zi}, ${['lost', 'won'][f.rez] || 'drew'}</span> <a href="#/joc/${esc(encodeURIComponent(v[i].id))}">Open game</a>`;
    };
    const muta = e => { const r = plan.getBoundingClientRect(); fir.hidden = false; arata(Math.max(0, Math.min(v.length - 1, Math.round((e.clientX - r.left) / r.width * (v.length - 1))))); };
    plan.onpointermove = plan.onpointerdown = muta; plan.onpointerleave = () => { fir.hidden = true; };
    plan.tabIndex = 0; plan.setAttribute('role', 'slider'); plan.setAttribute('aria-label', 'Accuracy by game');
    const spune = () => { plan.setAttribute('aria-valuenow', v[ales].y.toFixed(1)); };
    plan.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); arata(Math.max(0, Math.min(v.length - 1, ales + d))); spune(); } };
    arata(ales); spune();
  }

  async function toate() {
    const de = lipsa(); lucreaza = true;
    let k = 0;
    try {
      for (const g of de) {
        cere(`Reviewing game ${++k} of ${de.length}…`);
        const { noduri } = citestePgn(g.pgn);
        if (noduri.length < 2) continue;
        await analizeazaPartida(g.id, noduri, oprire.signal);
        const rt = ratinguriDin(g);
        await tineMinte(g, noduri, rezumat(claseaza(noduri, await carte, rt), rt));
        fise = (await ia(cheiaMea('fise'))) || {};
        if (oprire.signal.aborted) return;
        if (!lucreaza) break;
        deseneaza();
      }
      lucreaza = false; cere();
    } catch (e) { if (!oprire.signal.aborted) { lucreaza = false; cere(`The analysis stopped. ${e.message}`); } }
  }
  asculta({ toate, opreste: b => { lucreaza = false; b.disabled = true; b.textContent = 'Stopping after this game…'; } });
  Promise.all([ia(cheiaMea('fise')), ia('lista:' + util().toLowerCase())]).then(([f, l]) => {
    if (oprire.signal.aborted) return;
    // partidele fără mutări nu au ce analiza
    fise = f || {}; lista = (l || []).filter(g => /\n1\. /.test(g.pgn)); cere(); deseneaza();
  });
  return () => oprire.abort();
}
