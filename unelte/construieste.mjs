// npm run build: dist/extensie (Chrome), dist/web (iPhone, GitHub Pages) și android/app/src/main/assets/app (APK)
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const ext = 'dist/extensie', apk = 'android/app/src/main/assets/app', web = 'dist/web', M = 'node_modules/stockfish/';
for (const d of [ext, apk, web]) {
  rmSync(d, { recursive: true, force: true }); mkdirSync(d + '/motor', { recursive: true });
  await build({ entryPoints: ['app/app.js', 'app/stil.css'], outdir: d, bundle: true, format: 'esm', minify: true, target: 'chrome111', legalComments: 'none' });
  for (const f of ['index.html', 'deschideri.json', 'iconita.svg', 'puzzle.json']) cpSync('app/' + f, `${d}/${f}`);
  const motoare = d === ext ? ['stockfish-19', 'stockfish-19-lite-single'] : ['stockfish-19-lite-single'];
  for (const m of motoare) for (const e of ['.js', '.wasm']) cpSync(M + 'bin/' + m + e, `${d}/motor/${m}${e}`);
  cpSync('LICENSE', d + '/LICENSE');
}
cpSync('extensie', ext, { recursive: true });
cpSync('web', web, { recursive: true });
const fisiere = readdirSync(web, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name !== 'sw.js').map(f => `${f.parentPath}/${f.name}`.slice(web.length + 1)).sort();
const suma = createHash('sha256'); for (const f of fisiere) suma.update(readFileSync(`${web}/${f}`));
writeFileSync(web + '/sw.js', readFileSync('web/sw.js', 'utf8').replace("VERSIUNE'", suma.digest('hex').slice(0, 12) + "'").replace('FISIERE = []', `FISIERE = ${JSON.stringify(['./', ...fisiere])}`));
console.log('Gata:', ext, web, apk);
