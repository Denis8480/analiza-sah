// Piesele cburnett din chessground, recolorate mai moale: node unelte/piese.mjs scrie app/piese.css
import { readFileSync, writeFileSync } from 'node:fs';
const css = readFileSync('node_modules/chessground/assets/chessground.cburnett.css', 'utf8');
const nou = css.replace(/url\(['"]?data:image\/svg\+xml;base64,([^'")]+)['"]?\)/g, (_, b, poz) => {
  const negru = /\.black\s*\{[^{]*$/.test(css.slice(0, poz));
  let s = Buffer.from(b, 'base64').toString();
  const c = negru ? { alb: '#d9d4c7', negru: '#45423f', linie: '#211f1d' } : { alb: '#fbf8ef', negru: '#5a544c', linie: '#5a544c' };
  s = s.replace(/stroke="#(000|000000)"/g, `stroke="${c.linie}"`).replace(/stroke="#(ececec|fff|ffffff)"/gi, `stroke="${c.alb}"`).replace(/fill="#(000|000000)"/g, `fill="${c.negru}"`).replace(/fill="#(ececec|fff|ffffff)"/gi, `fill="${c.alb}"`);
  if (negru) s = s.replace(/<svg /, `<svg fill="${c.negru}" `);
  return `url('data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}')`;
});
writeFileSync('app/piese.css', '/* făcut de unelte/piese.mjs */\n' + nou);
