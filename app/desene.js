// Desenele aplicației: personajele cu expresii și iconițele colorate. Totul SVG scris aici.
const TRUP = '<path d="M16 102c2-17 12-27 22-33h24c10 6 20 16 22 33z"/><rect x="29" y="61" width="42" height="11" rx="5.500"/>';
const COROANA = '<path d="M25 25l-5-19 15 9L50 1l15 14 15-9-5 19c-15-5-35-5-50 0z" fill="#f2bd3a"/><path d="M25 25c15-5 35-5 50 0l1-5c-16-5-36-5-52 0z" fill="#c98f16"/>';
const CAP = {
  pawn: '<circle cx="50" cy="39" r="27"/>',
  bishop: '<circle cx="50" cy="7" r="6"/><path d="M50 8c17 9 27 20 27 34 0 13-11 23-27 23S23 55 23 42C23 28 33 17 50 8z"/>',
  rook: '<path d="M22 11h14v8h7v-8h14v8h7v-8h14v46a8 8 0 01-8 8H30a8 8 0 01-8-8z"/>',
  knight: '<path d="M29 25L24 3l19 11zM71 25l5-22-19 11z"/><path d="M50 10c17 0 27 10 27 24 0 8-4 13-6 19-2 9-9 14-21 14s-19-5-21-14c-2-6-6-11-6-19 0-14 10-24 27-24z"/>',
  queen: '<circle cx="50" cy="41" r="26"/>', king: '<circle cx="50" cy="41" r="26"/>',
};
const PESTE = {
  pawn: '', rook: '', queen: COROANA, king: COROANA + '<path d="M50-8v12M44.500-3h11" stroke="#f2bd3a" stroke-width="4" stroke-linecap="round"/>',
  bishop: '<path d="M60 14l-9 12" stroke="#b9ad93" stroke-width="4" stroke-linecap="round"/>',
  knight: '<path d="M50 6c-7 3-9 9-7 17 3-5 6-7 9-8 0 4 0 6 1 8 5-5 5-13-3-17z" fill="#8a6b48"/><ellipse cx="50" cy="56" rx="15" ry="9" fill="#dccfb4"/>',
};
const GURA = {
  neutru: '<path d="M43 53q7 4 14 0" fill="none"/>', bucuros: '<path d="M40 50q10 14 20 0z" fill="#7a2f2a"/>',
  trist: '<path d="M42 57q8-8 16 0" fill="none"/>', mirat: '<ellipse cx="50" cy="55" rx="4" ry="5" fill="#7a2f2a"/>',
};
const SPRANCENE = { neutru: '', bucuros: '<path d="M33 27q6-5 12-1M55 26q6-4 12 1"/>', trist: '<path d="M33 30l11-5M67 30l-11-5"/>', mirat: '<path d="M33 25q6-6 12-2M55 27h12"/>' };
/** Personajul unei piese. `stare`: neutru, bucuros, trist, mirat. */
export const fata = (piesa, stare = 'neutru') => `<svg class="fata-om" viewBox="0 -10 100 110" aria-hidden="true"><g fill="#f5efdf">${TRUP}${CAP[piesa]}</g>
  <path d="M29 66.500h42a5.500 5.500 0 01-5.500 5.500h-31a5.500 5.500 0 01-5.500-5.500zM62 72c10 6 18 15 20 30H66c2-12 0-22-4-30z" fill="#cdbf9f"/><path d="M58 13c14 6 19 16 19 27s-7 21-20 25c8-9 12-17 12-27S66 20 58 13z" fill="#d9ccb0"/>${PESTE[piesa]}
  <g><ellipse cx="39.500" cy="39" rx="7.500" ry="8.500" fill="#fff"/><ellipse cx="60.500" cy="39" rx="7.500" ry="8.500" fill="#fff"/><circle cx="${stare === 'mirat' ? 39.5 : 41}" cy="${stare === 'trist' ? 42 : 39.5}" r="4.200" fill="#26302a"/><circle cx="${stare === 'mirat' ? 60.5 : 59}" cy="${stare === 'trist' ? 42 : 39.5}" r="4.200" fill="#26302a"/><circle cx="42.500" cy="38" r="1.400" fill="#fff"/><circle cx="60.500" cy="38" r="1.400" fill="#fff"/></g>
  <g fill="none" stroke="#5d4a38" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${SPRANCENE[stare]}${GURA[stare]}</g></svg>`;
export const STARI = { genial: 'bucuros', critic: 'bucuros', top: 'bucuros', excelent: 'bucuros', viclean: 'mirat', imprecis: 'mirat', gresit: 'trist', ratat: 'trist', gafa: 'trist' };

const ICO = {
  jocuri: '<rect x="3" y="4" width="26" height="25" rx="5" fill="#4c7d2b"/><rect x="3" y="3" width="26" height="23" rx="5" fill="#7fbf4d"/><path d="M3 14.500h13V3H8a5 5 0 00-5 5zM16 14.500h13V21a5 5 0 01-5 5h-8z" fill="#eaf2d8"/>',
  puzzle: '<path d="M5 12h6.500c-2-5 1.300-8 4.500-8s6.500 3 4.500 8H27v7c-4.500-1.800-6.500 1-6.500 3.300S23 27.500 27 25.500V30H5z" fill="#c4551c"/><path d="M5 10h6.500c-2-5 1.300-8 4.500-8s6.500 3 4.500 8H27v7c-4.500-1.800-6.500 1-6.500 3.300s2.500 5.200 6.500 3.200V27H5z" fill="#ff8a3d"/>',
  invata: '<path d="M8 15v8c4.500 4.500 11.500 4.500 16 0v-8z" fill="#1f6f9e"/><path d="M16 5L1.500 12.500 16 20l14.500-7.500z" fill="#49b3ea"/><path d="M1.500 12.500L16 20l14.500-7.500V14L16 21.500 1.500 14z" fill="#1f6f9e"/><path d="M26 14.500V23" stroke="#ffcf4a" stroke-width="2.200" stroke-linecap="round"/><circle cx="26" cy="24.500" r="2.300" fill="#ffcf4a"/>',
  robot: '<path d="M16 8V3.500" stroke="#c9b6ff" stroke-width="2.500" stroke-linecap="round"/><circle cx="16" cy="3.500" r="2.300" fill="#ffcf4a"/><rect x="1.500" y="14" width="4" height="9" rx="2" fill="#6a4fc0"/><rect x="26.500" y="14" width="4" height="9" rx="2" fill="#6a4fc0"/><rect x="4" y="9" width="24" height="20" rx="6" fill="#6a4fc0"/><rect x="4" y="8" width="24" height="18.500" rx="6" fill="#a68bf5"/><rect x="7.500" y="12" width="17" height="10" rx="4" fill="#2a2147"/><circle cx="12.500" cy="17" r="2" fill="#8ff0d0"/><circle cx="19.500" cy="17" r="2" fill="#8ff0d0"/>',
  cifre: '<rect x="3" y="17" width="7.500" height="12" rx="2.500" fill="#49b3ea"/><rect x="12.300" y="10" width="7.500" height="19" rx="2.500" fill="#ffcf4a"/><rect x="21.500" y="3" width="7.500" height="26" rx="2.500" fill="#f2668b"/><path d="M8 17.300v11.400c1.500-.3 2.500-1.300 2.500-2.700V19.500c0-1.200-1-2-2.500-2.200zM17.300 10.300v18.400c1.500-.3 2.500-1.300 2.500-2.700V12.500c0-1.200-1-2-2.500-2.200zM26.500 3.300v25.400c1.500-.3 2.500-1.300 2.500-2.700V5.500c0-1.200-1-2-2.500-2.200z" fill="#000" opacity=".2"/>',
  greseli: '<circle cx="16" cy="17" r="13" fill="#a62c25"/><circle cx="16" cy="15.500" r="13" fill="#f0574c"/><circle cx="16" cy="15.500" r="8.500" fill="#fff"/><circle cx="16" cy="15.500" r="4.500" fill="#f0574c"/><path d="M16 15.500L27 4.500" stroke="#3c2a1a" stroke-width="2.400" stroke-linecap="round"/><path d="M25 1.500V6.500h5l-3 3.500h-4.500V5z" fill="#ffcf4a"/>',
  deschideri: '<path d="M2 8c5-2.500 10-2 14 1 4-3 9-3.500 14-1v20c-5-2-10-1.500-14 1-4-2.500-9-3-14-1z" fill="#8a5a2b"/><path d="M4 6c4.500-1.800 8.700-1.300 12 1.500V26c-3.500-2.300-7.500-2.700-12-1.200z" fill="#f7ecd2"/><path d="M28 6c-4.500-1.800-8.700-1.300-12 1.500V26c3.500-2.300 7.500-2.700 12-1.200z" fill="#e3d2a8"/><path d="M7 11.500c2-.4 4-.2 6 .8M7 16c2-.4 4-.2 6 .8M19 12.300c2-1 4-1.200 6-.8M19 16.800c2-1 4-1.200 6-.8" stroke="#a88a55" stroke-width="1.700" stroke-linecap="round" fill="none"/>',
  finaluri: '<path d="M9 5H3.500c0 6 2 9 7 9.500M23 5h5.500c0 6-2 9-7 9.500" fill="none" stroke="#d99a1c" stroke-width="2.600"/><path d="M8 3h16v9c0 5.500-3.500 8.500-8 8.500S8 17.500 8 12z" fill="#ffcf4a"/><path d="M19 3h5v9c0 5.500-3.500 8.500-8 8.500 2.500-1.500 3-4 3-8.500z" fill="#d99a1c"/><path d="M14 20h4v5h-4z" fill="#d99a1c"/><rect x="9" y="24.500" width="14" height="4.500" rx="1.800" fill="#8a5a2b"/>',
  rush: '<path d="M19 3L6 19.500h7.500L11 31l15-18h-8.500z" fill="#c98f16"/><path d="M19 1L6 17.500h7.500L11 29l15-18h-8.500z" fill="#ffd84d"/>',
  foc: '<path d="M16 1c1 6 10 9 10 18.500A10 10 0 0116 30 10 10 0 016 19.500C6 14 9 12 10 8c2 1 3 3 3 5 2-3 3.500-7 3-12z" fill="#ff7a2f"/><path d="M16 15c1 3 5 4.500 5 9a5 5 0 01-10 0c0-3 2-4 2.500-6 1 .5 1.500 1.500 1.700 2.500.6-1.500 1-3.500.8-5.500z" fill="#ffd84d"/>',
};
export const ico = (k, clasa = '') => `<svg class="ico ${clasa}" viewBox="0 0 32 32" aria-hidden="true">${ICO[k]}</svg>`;

/** Tabla mică dintr-un FEN, pentru listă. */
export function mini(fen, intors) {
  let h = '';
  fen.split(' ')[0].split('/').forEach((r, y) => {
    let x = 0;
    for (const c of r) {
      if (+c) { x += +c; continue; }
      const p = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[c.toLowerCase()];
      h += `<piece class="${c === c.toLowerCase() ? 'black' : 'white'} ${p}" style="left:${(intors ? 7 - x : x) * 12.5}%;top:${(intors ? 7 - y : y) * 12.5}%"></piece>`; x++;
    }
  });
  return `<span class="mini cg-wrap" aria-hidden="true">${h}</span>`;
}
