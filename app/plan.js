// Pagina „Learn”: planul zilei și drumurile spre fiecare antrenament.
import { avanseaza, planAzi, planGata, serieAcum, ziua } from './antrenament.js';
import { ia, pune } from './baza.js';
import { $, I, cheiaMea, ecran, icon, mare } from './comune.js';
import { ico, fata } from './desene.js';
import { FINALURI } from './finaluri.js';
import { aduna, deRepetat } from './jurnal.js';

const acum = () => Date.now() / 1000;
export async function planul() {
  const [p, g, f] = await Promise.all([ia(cheiaMea('plan')), ia(cheiaMea('greseli')), ia(cheiaMea('fise'))]);
  const tema = f && Object.keys(f).length ? aduna(Object.values(f)).teme.find(([k]) => k !== 'position')?.[0] : '';
  return planAzi(p, ziua(), deRepetat(Object.values(g || {}), acum()).length, tema || '');
}
/** Un exercițiu terminat. Întoarce butonul spre plan când pasul tocmai s-a umplut, altfel null. */
export async function bifeaza(pas) {
  const p = avanseaza(await planul(), pas);
  await pune(cheiaMea('plan'), p);
  return p.facut[pas] === p.cota[pas] ? mare('plan', planGata(p) ? 'Day complete!' : 'Today’s plan') : null;
}
export const drumul = (p, pas) => ({ greseli: '#/greseli', puzzle: '#/puzzle' + (p.tema ? '/' + p.tema : ''), final: '#/finaluri' })[pas];

export function paginaInvata() {
  let viu = true;
  ecran.innerHTML = '<div class="pagina"><div class="bara"><h1>Learn</h1></div><div class="plan-azi"></div><div class="drumuri"></div></div>';
  (async () => {
    const [p, g, d, f] = await Promise.all([planul(), ...['greseli', 'deschideri', 'finaluri'].map(k => ia(cheiaMea(k)))]);
    if (!viu) return;
    const pasi = [['greseli', 'Mistakes', 'greseli'], ['puzzle', 'Puzzles', 'puzzle'], ['final', 'Endgame', 'finaluri']].filter(([k]) => p.cota[k]), urm = pasi.find(([k]) => p.facut[k] < p.cota[k]), serie = serieAcum(p, ziua());
    const la = urm ? pasi.indexOf(urm) : pasi.length;
    $('.plan-azi').innerHTML = `<section class="azi"><div class="bara"><h2>${urm ? 'Today, about 10 minutes' : 'Done for today!'}</h2><span class="serie" title="Days in a row">${ico('foc')}<b>${serie}</b></span></div>
      <ol class="drumul">${pasi.map(([k, t, i], j) => `<li class="${p.facut[k] >= p.cota[k] ? 'da' : j === la ? 'acum' : ''}"><a href="${drumul(p, k)}"><span class="nod">${j === la ? `<span class="pion">${fata('pawn', 'bucuros')}</span>` : ''}${p.facut[k] >= p.cota[k] ? icon('M5 12.500l5 5L19.500 7') : ico(i)}</span><b>${t}</b><small>${Math.min(p.facut[k], p.cota[k])} of ${p.cota[k]}</small></a></li>`).join('')}</ol>
      ${urm ? `<a class="buton" href="${drumul(p, urm[0])}">${Object.values(p.facut).some(Boolean) ? 'Continue' : 'Start'}</a>` : `<p>${serie > 1 ? `${serie} days in a row.` : 'A streak starts today.'} See you tomorrow!</p>`}</section>`;
    const n = deRepetat(Object.values(g || {}), acum()).length, nd = deRepetat(Object.values(d?.carduri || {}), acum()).length, nf = FINALURI.filter(x => f?.[x.id]).length;
    $('.drumuri').innerHTML = [['greseli', 'My mistakes', 'Find the move you missed in your own games.', n ? `${n} to practice` : 'All done'],
      ['deschideri', 'My openings', 'Repeat the spots where you leave theory.', d ? (nd ? `${nd} to practice` : 'All done') : 'New'],
      ['finaluri', 'Endgames', 'Basic wins and draws, against Stockfish.', `${nf} of ${FINALURI.length} done`]]
      .concat([['rush', 'Puzzle Rush', 'How many can you solve in three minutes?', '']])
      .map(([h, t, s, c]) => `<a class="drum" href="#/${h}">${ico(h)}<span><b>${t}</b><small class="stins">${s}</small></span><span class="cat ${/\d+ to/.test(c) ? 'plin' : ''}">${c.replace(' to practice', '')}</span>${icon(I.inainte)}</a>`).join('');
  })();
  return () => { viu = false; };
}
