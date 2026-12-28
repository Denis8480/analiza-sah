// Tot ce se ține minte stă pe dispozitiv, într-un singur sertar IndexedDB.
let db;
const deschide = () => (db ??= new Promise((da, nu) => {
  const r = indexedDB.open('analiza-sah', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => da(r.result);
  r.onerror = () => nu(r.error);
}));
const cere = async (mod, f) => {
  const s = (await deschide()).transaction('kv', mod).objectStore('kv');
  return new Promise((da, nu) => { const r = f(s); r.onsuccess = () => da(r.result); r.onerror = () => nu(r.error); });
};
export const ia = k => cere('readonly', s => s.get(k));
export const pune = (k, v) => cere('readwrite', s => s.put(v, k));

export const setari = {
  get: (k, implicit) => localStorage.getItem(k) ?? implicit,
  set: (k, v) => localStorage.setItem(k, v),
};
