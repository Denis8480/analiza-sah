// Finalurile de bază. Pozițiile fixe sunt verificate cu Stockfish în test; maturile pornesc mereu din altă poziție.
import { Chess } from 'chess.js';

export const FINALURI = [
  { id: 'queen', nume: 'Mate with the queen', tel: 'win', piese: 'q', piesa: 'queen', sfat: 'Use the queen to shrink the box around the king, a knight’s move away from it. Then walk your own king up. Leave it a square until you can mate.' },
  { id: 'rooks', nume: 'Mate with two rooks', tel: 'win', piese: 'rr', piesa: 'rook', sfat: 'One rook guards a rank while the other checks on the next one. If the king comes close, slide the rook to the far side.' },
  { id: 'rook', nume: 'Mate with one rook', tel: 'win', piese: 'r', piesa: 'rook', sfat: 'Cut the king off with the rook, bring your king opposite his, then check to push him back one row. A waiting rook move often helps.' },
  { id: 'opposition', nume: 'King and pawn: win', tel: 'win', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', dama: true, piesa: 'pawn', sfat: 'Kings facing each other with one square between: whoever has to move gives way. Keep a spare pawn move to hand over the turn.' },
  { id: 'hold', nume: 'King and pawn: hold the draw', tel: 'draw', eu: 'b', fen: '4k3/8/8/4K3/4P3/8/8/8 b - - 0 1', piesa: 'king', sfat: 'Stay in front of the pawn and step back straight, so you can face the enemy king when it comes forward.' },
  { id: 'breakthrough', nume: 'Pawn breakthrough', tel: 'win', fen: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1', dama: true, piesa: 'pawn', sfat: 'Three against three: give up two pawns so that the third one runs free. The middle pawn goes first.' },
  { id: 'lucena', nume: 'Rook ending: build a bridge', tel: 'win', fen: '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', dama: true, piesa: 'rook', sfat: 'Push the enemy king one file further away, then put your rook on the fourth rank. It will block the checks when your king steps out.' },
  { id: 'philidor', nume: 'Rook ending: hold the draw', tel: 'draw', eu: 'b', fen: '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', piesa: 'rook', sfat: 'Keep your rook on the sixth rank so the king cannot come forward. Once the pawn steps there, go far behind and give checks.' },
];

const patrat = rnd => 'abcdefgh'[Math.floor(rnd() * 8)] + (1 + Math.floor(rnd() * 8));
const departe = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a[1] - b[1]));
/** Poziția de pornire: cea fixă sau una la întâmplare, cu albul la mutare și piesele în siguranță. */
export function pozitie(f, rnd = Math.random) {
  if (f.fen) return f.fen;
  for (;;) {
    const k = patrat(rnd), n = patrat(rnd), p = [...f.piese].map(() => patrat(rnd)), toate = [k, n, ...p];
    if (new Set(toate).size < toate.length || departe(k, n) < 3 || p.some(s => departe(s, n) < 2) || /[ah18]/.test(n)) continue;
    const c = new Chess(); c.clear();
    c.put({ type: 'k', color: 'w' }, k); c.put({ type: 'k', color: 'b' }, n);
    p.forEach((s, i) => c.put({ type: f.piese[i], color: 'w' }, s));
    if (!c.isAttacked(n, 'w')) return c.fen().replace(/ .*/, ' w - - 0 1');
  }
}

export const MUTARI_REMIZA = 15;
/** Cum stă exercițiul: 'reusit', 'ratat' sau null. `mutari`: câte a făcut elevul. */
export function stare(c, f, mutari) {
  const eu = f.eu || 'w';
  if (c.isCheckmate()) return c.turn() !== eu && f.tel === 'win' ? 'reusit' : 'ratat';
  if (c.isDraw()) return f.tel === 'draw' ? 'reusit' : 'ratat';
  if (f.dama && c.turn() === eu && c.findPiece({ type: 'q', color: eu }).length) return 'reusit';
  return f.tel === 'draw' && mutari >= MUTARI_REMIZA && c.turn() === eu ? 'reusit' : null;
}
/** A scăpat câștigul sau remiza? `s`: scorul motorului în sutimi, din partea elevului; mat = ±2000. */
export const scapat = (f, s) => (f.tel === 'win' ? s < 100 : s < -300);
