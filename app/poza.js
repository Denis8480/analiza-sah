// Rezumatul partidei ca imagine, de trimis prietenilor.
import { FELURI, sansa } from './analiza.js';
import { desenSemn } from './comune.js';

const incarca = (src, cors) => new Promise(g => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => g(i); i.onerror = () => g(null); i.src = src; });
const semnul = fel => incarca('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 100 100">${desenSemn(fel)}</svg>`));

export async function deseneazaPoza(g, noduri, R, eu, poze = {}) {
  const L = 1080, H = 1350, p = document.createElement('canvas'), x = p.getContext('2d'), F = 'system-ui, -apple-system, sans-serif';
  p.width = L; p.height = H;
  const cutie = (a, b, l, h, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, l, h, r); x.fill(); };
  const scrie = (t, a, b, m, c = '#f1f0ee', gros = 700, al = 'center', lat = 900) => { x.fillStyle = c; x.font = `${gros} ${m}px ${F}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, a, b, lat); };
  x.fillStyle = '#161d1a'; x.fillRect(0, 0, L, H);
  scrie('Game Review', L / 2, 76, 54, '#f1f0ee', 800);
  if (noduri.at(-1).deschidere) scrie(noduri.at(-1).deschidere.slice(4), L / 2, 134, 30, '#a7b5ac', 500);
  const col = { w: 330, b: 750 }, juc = { w: g.alb, b: g.negru };
  for (const c of ['w', 'b']) {
    const im = poze[c] && await incarca(poze[c], true), a = col[c] - 75;
    cutie(a - 6, 180, 162, 162, 20, c === eu ? '#81b64c' : '#fff'); cutie(a, 186, 150, 150, 15, '#78909c');
    if (im) { x.save(); x.beginPath(); x.roundRect(a, 186, 150, 150, 15); x.clip(); x.drawImage(im, a, 186, 150, 150); x.restore(); } else scrie(juc[c].nume[0].toUpperCase(), col[c], 264, 80, '#fff');
    scrie(juc[c].nume, col[c], 384, 36, '#f1f0ee', 700, 'center', 380);
    if (juc[c].rating) scrie(String(juc[c].rating), col[c], 426, 28, '#a7b5ac', 500);
    cutie(col[c] - 95, 462, 190, 84, 12, c === 'w' ? '#fff' : '#2e3a34');
    scrie(R[c].precizie?.toFixed(1) ?? '-', col[c], 506, 48, c === 'w' ? '#161d1a' : '#fff', 800);
  }
  scrie(juc.w.rez === 'win' ? '1 - 0' : juc.b.rez === 'win' ? '0 - 1' : juc.w.rez ? '½ - ½' : 'vs', L / 2, 262, 48, '#f1f0ee', 800);
  scrie('Accuracy', L / 2, 506, 30, '#a7b5ac', 600);
  // graficul partidei
  const gx = 80, gy = 586, gl = 920, gh = 150, n = noduri.length - 1;
  x.save(); x.beginPath(); x.roundRect(gx, gy, gl, gh, 14); x.clip(); x.fillStyle = '#33413a'; x.fillRect(gx, gy, gl, gh);
  x.beginPath(); x.moveTo(gx, gy + gh); noduri.forEach((y, i) => x.lineTo(gx + i / n * gl, gy + gh * (1 - sansa(y.ev.linii[0]) / 100))); x.lineTo(gx + gl, gy + gh); x.fillStyle = '#fff'; x.fill(); x.restore();
  const randuri = ['genial', 'critic', 'top', 'imprecis', 'gresit', 'ratat', 'gafa'];
  for (const [i, k] of randuri.entries()) {
    const y = 790 + i * 62;
    scrie(FELURI[k].nume, 80, y, 32, '#d5d2cf', 600, 'left');
    const s = await semnul(k); if (s) x.drawImage(s, L / 2 - 23, y - 23, 46, 46);
    for (const c of ['w', 'b']) scrie(String(R[c].numar[k]), c === 'w' ? 400 : col.b, y, 42, FELURI[k].culoare, 800);
  }
  if (R.w.nivel || R.b.nivel) { scrie('Game Rating', 80, 1246, 32, '#d5d2cf', 600, 'left'); for (const c of ['w', 'b']) scrie(String(R[c].nivel ?? '-'), c === 'w' ? 400 : col.b, 1246, 42, '#fff', 800); }
  scrie('Chess Review, analyzed with Stockfish', L / 2, 1312, 24, '#a7b5ac', 500);
  return new Promise((da, nu) => p.toBlob(b => (b ? da(b) : nu(new Error('The image could not be made.'))), 'image/png'));
}

/** Pe telefon foaia de Share, pe laptop se descarcă. */
export async function trimiteFisier(f) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] });
  const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click();
  setTimeout(() => URL.revokeObjectURL(l.href), 10000);
}
export const trimitePoza = async (...a) => trimiteFisier(new File([await deseneazaPoza(...a)], 'chess-review.png', { type: 'image/png' }));
