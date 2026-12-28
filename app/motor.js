// Vorbește UCI cu Stockfish, oriunde ar rula: worker WASM (laptop) sau binarul nativ din APK.

/** Extensia: motorul complet pe mai multe fire. Fără izolare (SharedArrayBuffer) rămâne varianta mică. */
export function prinWorker(complet = globalThis.crossOriginIsolated, baza = 'motor/') {
  const w = new Worker(baza + (complet ? 'stockfish-19.js' : 'stockfish-19-lite-single.js'));
  const t = {
    nume: complet ? 'Stockfish 19' : 'Stockfish 19 Lite', fire: complet ? Math.max(1, Math.min(8, navigator.hardwareConcurrency - 2)) : 1, hash: complet ? 128 : 32,
    trimite: l => w.postMessage(l), inchide: () => w.terminate(),
  };
  w.onmessage = e => t.peLinie?.(String(e.data));
  w.onerror = e => t.peEroare?.(e.message || 'The engine did not start.');
  return t;
}

/** APK-ul: procesul nativ, prin puntea Java `Nativ`. */
export function prinAndroid(punte = globalThis.Nativ) {
  const t = {
    nume: 'Stockfish 19', fire: Math.max(1, Math.min(4, navigator.hardwareConcurrency >> 1)), hash: 64,
    trimite: l => punte.trimite(l), inchide: () => punte.opreste(),
  };
  globalThis.dinMotor = text => { for (const l of text.split('\n')) if (l) t.peLinie?.(l); };
  globalThis.motorCazut = m => t.peEroare?.(m);
  punte.porneste();
  return t;
}

export class Motor {
  #t; #astept = null; #rand = Promise.resolve(); #info = null; #cade; #cazut;
  constructor(transport) {
    this.#t = transport; this.nume = transport.nume; this.fire = transport.fire;
    this.#cazut = new Promise((_, r) => { this.#cade = r; });
    this.#cazut.catch(() => {});
    transport.peEroare = m => this.#cade(new Error(m));
    transport.peLinie = l => {
      if (l.startsWith('info ')) this.#info?.(l);
      else if (this.#astept && l.startsWith(this.#astept.cuvant)) { const a = this.#astept; this.#astept = null; a.gata(l); }
    };
  }
  #pana(cuvant) { return Promise.race([new Promise(gata => { this.#astept = { cuvant, gata }; }), this.#cazut]); }
  async porneste() {
    let p = this.#pana('uciok'); this.#t.trimite('uci'); await p;
    this.#t.trimite(`setoption name Threads value ${this.fire}`);
    this.#t.trimite(`setoption name Hash value ${this.#t.hash}`);
    p = this.#pana('readyok'); this.#t.trimite('isready'); await p;
    return this;
  }
  partidaNoua() { this.#rand = this.#rand.then(() => this.#t.trimite('ucinewgame')); }
  inchide() { this.#t.inchide(); }

  /** Caută într-o poziție. Scorurile ies mereu din partea albului. Căutările stau la rând. */
  cauta(cerere) {
    const r = this.#rand.then(() => this.#cauta(cerere));
    this.#rand = r.catch(() => {});
    return r;
  }
  async #cauta({ start, mutari = [], negru, multipv = 2, adancime = 18, timp = 2000, semnal, peInfo }) {
    semnal?.throwIfAborted();
    let linii = [], ad = 0;
    this.#info = l => {
      const x = citesteInfo(l, negru);
      if (!x) return;
      linii[x.nr - 1] = x.linie; ad = x.adancime;
      if (x.nr === 1) peInfo?.({ linii: linii.filter(Boolean), adancime: ad });
    };
    const stop = () => this.#t.trimite('stop');
    semnal?.addEventListener('abort', stop);
    try {
      this.#t.trimite(`setoption name MultiPV value ${multipv}`);
      this.#t.trimite(`position fen ${start}${mutari.length ? ' moves ' + mutari.join(' ') : ''}`);
      const p = this.#pana('bestmove');
      this.#t.trimite(`go depth ${adancime} movetime ${timp}`);
      await p;
    } finally { this.#info = null; semnal?.removeEventListener('abort', stop); }
    semnal?.throwIfAborted();
    return { linii: linii.filter(Boolean), adancime: ad };
  }
}

export function citesteInfo(l, negru) {
  const m = l.match(/ depth (\d+) .*?score (cp|mate) (-?\d+)(.*)/), pv = l.match(/ pv (.+)$/);
  if (!m || !pv || /bound/.test(m[4].slice(0, 12))) return null;
  const x = +m[3] * (negru ? -1 : 1) || 0;
  return {
    nr: +(l.match(/ multipv (\d+)/)?.[1] || 1), adancime: +m[1],
    linie: { ...(m[2] === 'cp' ? { cp: x } : { mat: x }), pv: pv[1].trim().split(' ').slice(0, 14) },
  };
}

export const PUTERI = {
  rapid:  { nume: 'Fast',  adancime: 14, timp: 500 },
  normal: { nume: 'Standard', adancime: 18, timp: 1500 },
  maxim:  { nume: 'Maximum',  adancime: 24, timp: 6000 },
};
