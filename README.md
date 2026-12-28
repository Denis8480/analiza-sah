# Analiza Șah

Revizuirea partidelor de pe chess.com, făcută pe dispozitivul tău cu **Stockfish 19**: fiecare mutare primește un calificativ (genială, cea mai bună, greșeală, gafă…) și o explicație în română. Extensie Chrome pentru laptop și APK pentru Android, din același cod.

*Local, free chess.com game review powered by Stockfish 19. One vanilla-JS codebase ships as a Chrome MV3 extension (multi-threaded WASM engine) and an Android app (native engine process bridged to a WebView). Moves are classified by expected points lost, and a rule-based explainer turns engine lines into plain-language reasons: forks, pins, hanging pieces, missed mates, sacrifices.*

<p><img src="poze/laptop.png" width="68%" alt="Revizuirea pe laptop"> <img src="poze/telefon.png" width="25%" alt="Revizuirea pe telefon"></p>

## Ce face
- **Îți găsește partidele singură**, după utilizator. Extensia te anunță când s-a terminat una nouă.
- **Calificativ la fiecare mutare**: genială, foarte bună, cea mai bună, excelentă, bună, vicleană, din carte, forțată, imprecizie, greșeală, ocazie ratată, gafă.
- **Spune de ce**: ce piesă ai lăsat neapărată, ce furculiță ai permis, ce mat ai ratat, ce era mai bine și care e ideea.
- **Încearcă din nou**: la o greșeală cauți tu mutarea bună, iar motorul o verifică.
- **Încerci orice variantă** direct pe tablă, din orice poziție.
- **Ține cont de rating**, ca chess.com, și estimează la ce nivel ai jucat partida.
- Precizie, grafic, rezumat pe faze, deschiderea (peste 3300 de deschideri cu nume).

## Instalare
Ultima versiune e la [Releases](../../releases/latest).

**Android:** descarcă `analiza-sah.apk` pe telefon, deschide-l și permite instalarea. Din aplicația chess.com poți da Share la o partidă și alege „Analizează partida”. Trebuie un telefon pe 64 de biți, cu Android 8 sau mai nou.

**Laptop (Chrome, Brave, Edge):**
1. descarcă și dezarhivează `analiza-sah-extensie.zip` într-un folder pe care nu îl ștergi;
2. deschide `chrome://extensions` și pornește „Developer mode”;
3. apasă „Load unpacked” și alege folderul.

Click pe iconiță deschide lista. Dacă ești pe pagina unei partide terminate, o deschide direct pe ea.

## Ce iese pe net
Doar citirea partidelor din [arhiva publică chess.com](https://www.chess.com/news/view/published-data-api), fără cont și fără cheie. Motorul, explicațiile și istoricul stau pe dispozitiv. Un PGN lipit se analizează și fără net.

**Fair play:** arhiva are doar partide terminate, iar extensia nu citește și nu modifică paginile chess.com. Nu folosi analiza în timpul unei partide.

## Cum funcționează
| Fișier | Rol |
| --- | --- |
| `app/motor.js` | UCI către Stockfish, în worker WASM sau prin puntea Android |
| `app/analiza.js` | șanse de câștig, calificative, precizie, faze |
| `app/tabla.js` | schimburi (SEE), piese neapărate, furculițe, legături, sacrificii |
| `app/explica.js` | explicațiile în cuvinte |
| `app/app.js` | interfața |
| `extensie/` | manifestul și serviciul care anunță partidele noi |
| `android/` | WebView cu fișierele din APK și Stockfish ca proces nativ |

O mutare se judecă după șansa de câștig pierdută, cu [pragurile publicate de chess.com](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc): 2, 5, 10 și 20 de procente. Șansa depinde de rating: curba e potrivită pe 25.737 de partide din [baza publică Lichess](https://database.lichess.org) (`unelte/calibreaza.mjs`), iar trecerea la scara chess.com e aproximativă. Precizia folosește [formula publică Lichess](https://lichess.org/page/accuracy). Chess.com nu publică formulele exacte: regulile pentru „genială”, „foarte bună” și „vicleană” și nivelul estimat sunt ale acestui proiect, deci unele calificative și preciziile pot diferi puțin de cele de pe chess.com.

## Dezvoltare
Trebuie Node 24.

    npm ci
    npm test          # include o partidă întreagă analizată cu Stockfish
    npm run build     # dist/extensie și fișierele pentru APK
    npm run web       # interfața la http://localhost:8123

    node unelte/incearca.mjs partida.pgn w normal     # analiză în terminal

APK-ul se construiește și se semnează pe GitHub Actions. Local: `./unelte/stockfish-android.sh`, apoi `gradle -p android assembleDebug`. O etichetă `v*` publică o versiune nouă.

## Licență
GPL-3.0, ca [Stockfish](https://stockfishchess.org) și [chessground](https://github.com/lichess-org/chessground). Mai folosește [Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js) (BSD) și [lista de deschideri Lichess](https://github.com/lichess-org/chess-openings) (CC0). Proiect independent, fără legătură cu Chess.com.
