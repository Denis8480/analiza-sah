// Sunete făcute pe loc, fără fișiere: lemn pentru mutări, două note pentru corect și greșit.
import { setari } from './baza.js';
let ctx;
// iPhone lasă sunetul doar după prima atingere
addEventListener('pointerdown', () => { if (setari.get('sunet', 'da') === 'da') { ctx ??= new AudioContext(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } }, { passive: true });

function lemn(cand, ton, tare) {
  const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
  const f = ctx.createBiquadFilter(), v = ctx.createGain();
  f.type = 'bandpass'; f.frequency.value = ton; f.Q.value = 1.4; v.gain.value = tare;
  n.buffer = b; n.connect(f).connect(v).connect(ctx.destination); n.start(cand);
}
function nota(cand, frecventa, durata, tare = 0.12) {
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = frecventa;
  v.gain.setValueAtTime(0, cand); v.gain.linearRampToValueAtTime(tare, cand + 0.01); v.gain.exponentialRampToValueAtTime(0.001, cand + durata);
  o.connect(v).connect(ctx.destination); o.start(cand); o.stop(cand + durata);
}
const SUNETE = {
  mutare: t => lemn(t, 900, 1.2),
  captura: t => { lemn(t, 1500, 1.6); lemn(t + 0.035, 700, 1.3); },
  sah: t => { lemn(t, 900, 1.2); nota(t + 0.02, 740, 0.16); },
  corect: t => { nota(t, 660, 0.14); nota(t + 0.1, 880, 0.24); },
  gresit: t => { nota(t, 220, 0.16); nota(t + 0.12, 175, 0.26); },
  gata: t => { nota(t, 523, 0.3); nota(t + 0.12, 659, 0.3); nota(t + 0.24, 784, 0.45); },
};
export function sunet(nume) {
  if (ctx?.state === 'running' && setari.get('sunet', 'da') === 'da') SUNETE[nume](ctx.currentTime);
}
export const sunetMutare = san => sunet(/[+#]/.test(san) ? 'sah' : san.includes('x') ? 'captura' : 'mutare');
