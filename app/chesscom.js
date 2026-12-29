// Arhiva publică chess.com: fără cont, fără cheie, doar partide terminate și poze de profil. Altceva nu se ia de pe net.
import { ia, pune } from './baza.js';
const BAZA = 'https://api.chess.com/pub/player/';

async function json(url) {
  let r;
  try { r = await fetch(url); } catch { throw new Error('Could not reach chess.com. Check your connection.'); }
  if (r.status === 404) throw new Error('There is no chess.com player with that username.');
  if (r.status === 429) throw new Error('Chess.com asked for a pause. Try again in a minute.');
  if (!r.ok) throw new Error(`Chess.com answered with error ${r.status}.`);
  return r.json();
}
export const idDin = url => url.split('/').pop();

/** Lunile cu partide, cea mai nouă prima. */
export const luni = async u => (await json(`${BAZA}${encodeURIComponent(u.toLowerCase())}/games/archives`)).archives.reverse();
export const partide = async luna => (await json(luna)).games.filter(g => g.rules === 'chess' && g.pgn).reverse().map(scurt);

const scurt = g => ({
  id: idDin(g.url), url: g.url, pgn: g.pgn, fen: g.fen, cand: g.end_time, ritm: g.time_class,
  alb: { nume: g.white.username, rating: g.white.rating, rez: g.white.result },
  negru: { nume: g.black.username, rating: g.black.rating, rez: g.black.result },
});

/** Caută o partidă după codul din link, în ultimele luni ale utilizatorului. */
export async function cauta(u, id, cate = 3) {
  for (const l of (await luni(u)).slice(0, cate)) {
    const g = (await partide(l)).find(x => x.id === id || x.pgn.includes(`/${id}"]`));
    if (g) return g;
  }
  return null;
}
export const idDinText = t => t.match(/chess\.com\/(?:[a-z]{2}\/)?(?:game|analysis\/game)\/(?:live\/|daily\/)?([\w-]+)/i)?.[1];

/** Adresa pozei de profil, ținută minte o săptămână. null când nu are sau nu se poate afla. */
export async function poza(nume) {
  const k = 'poza:' + nume.toLowerCase(), v = await ia(k);
  if (v && Date.now() - v.cand < 6048e5) return v.url;
  try {
    const url = (await json(BAZA + encodeURIComponent(nume.toLowerCase()))).avatar || null;
    await pune(k, { url, cand: Date.now() });
    return url;
  } catch { return null; }
}
