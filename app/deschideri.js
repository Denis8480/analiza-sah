// Unde ies partidele din teorie și ce era de jucat acolo. Doar calcule.
import { Chess } from 'chess.js';
import { sansaLui } from './analiza.js';
import { cheie } from './tabla.js';

export const mutariCarte = (fen, carte) => new Chess(fen).moves({ verbose: true }).filter(m => carte[cheie(m.after)] !== undefined).map(m => ({ uci: m.from + m.to + (m.promotion || ''), san: m.san, nume: carte[cheie(m.after)] }));

/** Prima mutare a lui `eu` care iese din carte. null dacă adversarul a ieșit primul. */
export function iesirea(noduri, carte, eu) {
  for (let i = 1; i < noduri.length; i++) {
    if (carte[cheie(noduri[i].fen)] !== undefined) continue;
    return noduri[i].m.color === eu && mutariCarte(noduri[i - 1].fen, carte).length ? i : null;
  }
  return null;
}
/** Cartonașul de repetat, în aceeași formă ca greșelile. null dacă mutarea jucată era și ea bună. */
export function cartonas(g, noduri, i, { linii }, dupa, carte, eu) {
  const L1 = linii[0], a = noduri[i - 1], pierdut = l => sansaLui(L1, eu) - sansaLui(l, eu);
  if (!L1?.pv[0] || pierdut(dupa.linii[0]) < 4) return null;
  const teorie = mutariCarte(a.fen, carte), dinCarte = linii.filter(l => pierdut(l) < 4 && teorie.some(t => t.uci === l.pv[0]));
  const bune = (dinCarte.length ? dinCarte : linii.filter(l => pierdut(l) < 2)).map(l => l.pv[0]);
  let nume = teorie.find(t => t.uci === bune[0])?.nume || '';
  for (let k = i - 1; k > 0 && !nume; k--) nume = carte[cheie(noduri[k].fen)] || '';
  return { id: cheie(a.fen), joc: g.id, i, cand: g.cand || 0, fen: a.fen, inainte: a.m?.uci, drum: noduri.slice(1, i).map(n => n.m.uci), jucat: noduri[i].m.san, bune, L1: linii.find(l => l.pv[0] === bune[0]), dinCarte: dinCarte.length > 0, nume: nume.slice(4), el: (eu === 'w' ? g.negru : g.alb).nume };
}
/** De câte ori a apărut fiecare poziție. `jocuri`: partida -> cartonașul ei sau 0. */
export const deCateOri = jocuri => Object.values(jocuri).reduce((m, id) => (id ? m.set(id, (m.get(id) || 0) + 1) : m), new Map());
