// npm run build: dist/extensie (Chrome) și android/app/src/main/assets/app (APK)
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const ext = 'dist/extensie', apk = 'android/app/src/main/assets/app', M = 'node_modules/stockfish/';
for (const d of [ext, apk]) {
  rmSync(d, { recursive: true, force: true }); mkdirSync(d + '/motor', { recursive: true });
  await build({ entryPoints: ['app/app.js', 'app/stil.css'], outdir: d, bundle: true, format: 'esm', minify: true, target: 'chrome111', legalComments: 'none' });
  for (const f of ['index.html', 'deschideri.json', 'iconita.svg']) cpSync('app/' + f, `${d}/${f}`);
  const motoare = d === ext ? ['stockfish-19', 'stockfish-19-lite-single'] : ['stockfish-19-lite-single'];
  for (const m of motoare) for (const e of ['.js', '.wasm']) cpSync(M + 'bin/' + m + e, `${d}/motor/${m}${e}`);
  cpSync('LICENSE', d + '/LICENSE');
}
cpSync('extensie', ext, { recursive: true });
console.log('Gata:', ext, 'și', apk);
