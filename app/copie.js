// Datele de antrenament într-un fișier: salvare și unire, ca telefonul și laptopul să ajungă la același progres.
import { TEME } from './jurnal.js';
import { ia, pune, setari } from './baza.js';

const CHEI = ['greseli', 'deschideri', 'fise', 'puzzle', 'plan', 'finaluri', 'rush'];
const unire = (a = {}, b = {}, alege) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = k in r ? alege(r[k], v) : v; return r; };
const recent = (a, b) => ((b.vazut || 0) > (a.vazut || 0) ? b : a);
const UNESTE = {
  greseli: (a, b) => unire(a, b, recent),
  deschideri: (a, b) => ({ jocuri: unire(a.jocuri, b.jocuri, x => x), carduri: unire(a.carduri, b.carduri, recent) }),
  fise: (a, b) => unire(a, b, x => x),
  puzzle: (a, b) => ({ ...(b.facute > a.facute ? b : a), vazute: [...new Set([...a.vazute, ...b.vazute])].slice(-3000) }),
  plan: (a, b) => {
    const [vechi, nou] = a.zi <= b.zi ? [a, b] : [b, a], serie = (a.ultima || '') === (b.ultima || '') ? (a.serie > b.serie ? a : b) : (a.ultima || '') > (b.ultima || '') ? a : b;
    const facut = vechi.zi === nou.zi ? Object.fromEntries(Object.keys(nou.facut).map(k => [k, Math.max(a.facut[k], b.facut[k])])) : nou.facut;
    return { ...nou, facut, serie: serie.serie, ultima: serie.ultima };
  },
  finaluri: (a, b) => unire(a, b, Math.min),
  rush: (a, b) => unire(a, b, Math.max),
};
export const uneste = (k, a, b) => (!a ? b : !b ? a : UNESTE[k](a, b));

// ---------- Fișierul vine din afară: se păstrează doar ce are forma așteptată ----------
const nr = x => Number.isFinite(x), text = x => typeof x === 'string' && x.length < 5000, ob = x => !!x && typeof x === 'object' && !Array.isArray(x);
const uci = x => typeof x === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x), lista = (x, f) => Array.isArray(x) && x.every(f);
const poate = (x, f) => x === undefined || x === null || f(x);
const card = x => ob(x) && [x.id, x.joc, x.fen, x.jucat, x.el].every(text) && nr(x.i) && nr(x.cand) && lista(x.bune, uci) && x.bune.length > 0 && poate(x.inainte, uci) && poate(x.drum, d => lista(d, uci))
  && ob(x.L1) && lista(x.L1.pv, uci) && (nr(x.L1.cp) || nr(x.L1.mat)) && [x.treapta, x.vazut, x.scadent].every(y => poate(y, nr));
const numere = x => ob(x) && Object.values(x).every(nr);
const fisa = x => ob(x) && text(x.id) && ['w', 'b'].includes(x.eu) && [x.cand, x.rez].every(nr) && poate(x.precizie, nr) && text(x.deschidere) && numere(x.numar) && numere(x.graba)
  && numere(x.teme) && Object.keys(x.teme).every(k => Object.hasOwn(TEME, k)) && ob(x.etape) && Object.values(x.etape).every(e => lista(e, y => y === null || nr(y)));
const doar = (o, f) => (ob(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => f(v, k))) : undefined);
const zi = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const CURATA = {
  greseli: x => doar(x, (v, k) => card(v) && v.id === k && Object.hasOwn(TEME, v.tema) && ['gresit', 'gafa', 'ratat'].includes(v.fel)),
  deschideri: x => (ob(x) ? { jocuri: doar(x.jocuri, v => v === 0 || text(v)) || {}, carduri: doar(x.carduri, (v, k) => card(v) && v.id === k && text(v.nume)) || {} } : undefined),
  fise: x => doar(x, (v, k) => fisa(v) && v.id === k),
  puzzle: x => (ob(x) && [x.rating, x.serie, x.facute].every(nr) && lista(x.vazute, nr) ? { rating: x.rating, serie: x.serie, facute: x.facute, vazute: x.vazute } : undefined),
  plan: x => (ob(x) && zi(x.zi) && poate(x.ultima, zi) && nr(x.serie) && ['cota', 'facut'].every(k => ob(x[k]) && ['greseli', 'puzzle', 'final'].every(p => nr(x[k][p]))) && (x.tema === '' || Object.hasOwn(TEME, x.tema)) ? x : undefined),
  finaluri: x => doar(x, nr), rush: x => doar(x, nr),
};
export function citesteCopia(t) {
  let x; try { x = JSON.parse(t); } catch { x = null; }
  if (x?.tip !== 'chess-review' || !ob(x.date) || !text(x.utilizator) || !/^[\w-]{1,40}$/.test(x.utilizator)) throw new Error('This is not a Chess Review backup file.');
  return { utilizator: x.utilizator, date: Object.fromEntries(CHEI.map(k => [k, CURATA[k](x.date[k])]).filter(([, v]) => v)), precizii: doar(x.precizii, v => ob(v) && nr(v.w) && nr(v.b)) || {} };
}

export async function salveazaCopia(u) {
  const date = {};
  for (const k of CHEI) { const v = await ia(`${k}:${u.toLowerCase()}`); if (v) date[k] = v; }
  return new File([JSON.stringify({ tip: 'chess-review', versiune: 1, utilizator: u, cand: Date.now(), date, precizii: JSON.parse(setari.get('precizii', '{}')) })], `chess-review-${u}.json`, { type: 'application/json' });
}
/** Unește fișierul cu ce e pe dispozitiv. Nu șterge nimic. */
export async function aduCopia(t, u) {
  const x = citesteCopia(t);
  if (u && x.utilizator.toLowerCase() !== u.toLowerCase()) throw new Error(`This backup belongs to ${x.utilizator}, not ${u}.`);
  for (const [k, v] of Object.entries(x.date)) { const c = `${k}:${x.utilizator.toLowerCase()}`; await pune(c, uneste(k, await ia(c), v)); }
  setari.set('precizii', JSON.stringify({ ...x.precizii, ...JSON.parse(setari.get('precizii', '{}')) }));
  if (!u) setari.set('utilizator', x.utilizator);
  return x;
}
