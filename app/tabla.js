// Ce se vede pe tablă fără motor: schimburi, piese neapărate, furculițe, legături.
import { Chess } from 'chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const alta = c => (c === 'w' ? 'b' : 'w');
export const cheie = fen => fen.split(' ').slice(0, 4).join(' ');
export const dinUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), ...(u[4] && { promotion: u[4] }) });
export const TOATE = [...'87654321'].flatMap(r => [...'abcdefgh'].map(f => f + r));

export function joaca(fen, uci) {
  const c = new Chess(fen);
  const m = c.move(dinUci(uci));
  return { c, m, fen: c.fen() };
}

/** Aceeași poziție, dar la mutare e celălalt. null dacă nu se poate (e șah). */
export function randulCeluilalt(fen) {
  const c = new Chess(fen);
  if (c.isCheck()) return null;
  const p = fen.split(' ');
  p[1] = alta(p[1]); p[3] = '-';
  try { return new Chess(p.join(' ')).fen(); } catch { return null; }
}

// Cât câștigă `cine` dacă începe schimburile pe câmpul `sq`. Strică tabla `c`: se dă mereu o copie.
function schimb(c, sq, cine) {
  const victima = c.get(sq);
  if (!victima || victima.color === cine) return 0;
  const at = c.attackers(sq, cine).sort((a, b) => VAL[c.get(a).type] - VAL[c.get(b).type]);
  if (!at.length) return 0;
  const p = c.get(at[0]);
  if (p.type === 'k' && c.attackers(sq, alta(cine)).length) return 0;
  c.remove(at[0]); c.remove(sq); c.put(p, sq);
  const r = Math.max(0, VAL[victima.type] - schimb(c, sq, alta(cine)));
  c.remove(sq); c.put(victima, sq); c.put(p, at[0]);
  return r;
}

/** Ce câștigă o captură anume, după toate schimburile de pe câmpul ei (poate fi negativ). */
export function castigCaptura(fen, m) {
  const c = new Chess(fen);
  const p = c.get(m.from), v = m.captured ? VAL[m.captured] : 0;
  c.remove(m.from);
  if (m.captured && !c.get(m.to)) c.remove(m.to[0] + m.from[1]); // en passant
  c.remove(m.to); c.put(p, m.to);
  return v - schimb(c, m.to, alta(p.color));
}

/** Capturile legale ale celui la mutare care chiar câștigă material, cea mai bună prima. */
export function capturi(fen) {
  if (!fen) return [];
  const c = new Chess(fen);
  return c.moves({ verbose: true }).filter(m => m.captured && (!m.promotion || m.promotion === 'q'))
    .map(m => ({ from: m.from, to: m.to, piesa: m.piece, victima: m.captured, san: m.san, castig: castigCaptura(fen, m) }))
    .filter(m => m.castig > 0).sort((a, b) => b.castig - a.castig);
}

/** Lasă mutarea o piesă pe care adversarul o poate lua fără ca noi să ne luăm materialul înapoi? */
export function eSacrificiu(m, fenDupa, { ingaduitor = false } = {}) {
  const luat = m.captured ? VAL[m.captured] : 0;
  return capturi(fenDupa).some(x => {
    // o piesă dată doar pe pioni e sacrificiu și când diferența e de un punct
    const pePioni = luat <= 1 && VAL[x.victima] - x.castig <= 1, prag = pePioni || ingaduitor ? 1 : 2;
    if (x.victima === 'p' || x.castig - luat < prag) return false;
    // reluarea de pe același câmp e deja în x.castig
    const inapoi = capturi(joaca(fenDupa, x.from + x.to + (x.piesa === 'p' && /[18]$/.test(x.to) ? 'q' : '')).fen).find(y => y.to !== x.to)?.castig || 0;
    return x.castig - luat - inapoi >= prag;
  });
}

export function material(c, culoare) {
  let s = 0;
  for (const p of c.board().flat()) if (p && p.type !== 'k') s += p.color === culoare ? VAL[p.type] : -VAL[p.type];
  return s;
}

/** Cum se schimbă materialul pentru `culoare` de-a lungul variantei, măsurat când se liniștesc schimburile. */
export function bilant(fen, pv, culoare, maxim = 9) {
  const c = new Chess(fen), start = material(c, culoare);
  let ultim = 0;
  for (let i = 0; i < Math.min(pv.length, maxim); i++) {
    let m; try { m = c.move(dinUci(pv[i])); } catch { break; }
    const urm = pv[i + 1];
    const linistit = !c.isCheck() && (urm ? !c.get(urm.slice(2, 4)) : !m.captured);
    if (linistit || c.isCheckmate()) ultim = material(c, culoare) - start;
  }
  return ultim;
}

export const ataca = (c, sq) => { const p = c.get(sq); return TOATE.filter(t => t !== sq && c.attackers(t, p.color).includes(sq)); };

const RAZE = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
RAZE.q = [...RAZE.b, ...RAZE.r];

/** Motivele tactice create de o mutare. */
export function tactici(fen, uci) {
  const { c, m } = joaca(fen, uci), eu = m.color, el = alta(eu), r = [];
  if (c.isCheckmate()) return [{ tip: 'mat' }];
  const p = c.get(m.to), sigur = schimb(new Chess(c.fen()), m.to, el) === 0;
  const pune = sq => ({ sq, tip: c.get(sq).type });
  if (c.isCheck()) {
    const de = c.attackers(c.findPiece({ type: 'k', color: el })[0], eu);
    if (de.length > 1) r.push({ tip: 'sah-dublu' });
    else if (!de.includes(m.to) && !m.isKingsideCastle() && !m.isQueensideCastle()) r.push({ tip: 'sah-descoperit' });
  }
  if (sigur) {
    const tinte = ataca(c, m.to).filter(t => {
      const x = c.get(t);
      return x && x.color === el && (x.type === 'k' || VAL[x.type] > VAL[p.type] || (x.type !== 'p' && !c.attackers(t, el).length));
    }).map(pune).sort((a, b) => VAL[b.tip] - VAL[a.tip]);
    if (tinte.length > 1) r.push({ tip: 'furculita', tinte });
    for (const [dx, dy] of RAZE[p.type] || []) {
      const gasite = [];
      for (let x = m.to.charCodeAt(0) + dx, y = +m.to[1] + dy; x >= 97 && x <= 104 && y >= 1 && y <= 8 && gasite.length < 2; x += dx, y += dy) {
        const sq = String.fromCharCode(x) + y, q = c.get(sq);
        if (q) { if (q.color === eu) break; gasite.push({ sq, tip: q.type }); }
      }
      if (gasite.length < 2) continue;
      const [a, b] = gasite;
      if (b.tip === 'k' ? a.tip !== 'p' : a.tip !== 'p' && VAL[b.tip] > VAL[a.tip] && VAL[b.tip] > VAL[p.type]) r.push({ tip: 'legatura', a, b });
      else if (VAL[a.tip] > VAL[b.tip] && VAL[a.tip] > VAL[p.type] && b.tip !== 'p' && (VAL[b.tip] > VAL[p.type] || !c.attackers(b.sq, el).filter(s => s !== a.sq).length)) r.push({ tip: 'frigaruie', a, b });
    }
  }
  return r;
}
