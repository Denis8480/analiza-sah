# Chess Review

A free, local alternative to chess.com's Game Review. It fetches your finished games, analyzes them on your own device with **Stockfish 19**, labels every move (Brilliant, Great, Best, Mistake, Miss, Blunder…) and tells you why in plain words.

One vanilla-JS codebase ships as a **Chrome extension**, an **iPhone web app** and an **Android app**. No API keys, no server, no AI service.

<p><img src="poze/laptop.png" width="66%" alt="Review on a laptop"> <img src="poze/telefon.png" width="27%" alt="Review on a phone"></p>

## Features
- **Finds your games** from your username. The extension notifies you when a new one ends.
- **Labels every move**, from Brilliant to Blunder.
- **Fast**: most games are reviewed in seconds, and your latest one is prepared while you look at the list.
- **Show** plays the line on the board and explains it: the piece left hanging, the fork you allowed, the mate you missed.
- **Best** shows the stronger move. **Retry** lets you find it yourself and checks your answer.
- Swipe through the moves, or try any variation on the board.
- Accuracy, estimated game rating, evaluation graph, skills shown, opening names (3,300+ openings).
- **Learn** gives you a 10-minute plan for the day, with a streak. It replays your own mistakes with spaced repetition and accepts any move the engine finds good enough.
- **Openings**: finds where your games leave theory with a weaker move and drills the answer.
- **Endgames**: eight basic wins and draws against Stockfish, which tells you when the result slips.
- **Puzzles**: thousands of Lichess puzzles, matched to your puzzle rating and filtered by theme, plus **Puzzle Rush**.
- **Play** against eight bots, from beginner to full Stockfish, then review the game. You can also continue from any position in a review. Bot ratings are rough estimates.
- **Insights**: results, accuracy over time and by phase, your most common mistakes, time use, openings.
- **Share** a review as an image, or move your progress between devices with a file (iPhone and laptop).

## Install
| Device | How |
| --- | --- |
| **iPhone** | Open **https://denis8480.github.io/analiza-sah/** in Safari, then Share → Add to Home Screen. |
| **Android** (64-bit, 8+) | Install `analiza-sah.apk` from [Releases](../../releases/latest). You can also share a game to it from the chess.com app. |
| **Laptop** (Chrome, Brave, Edge) | Unzip `analiza-sah-extensie.zip` from [Releases](../../releases/latest), open `chrome://extensions`, turn on Developer mode, click Load unpacked and pick the folder. |

Reviews run several engines side by side, one position each: a 60-move game takes about 5 seconds on an M-series MacBook. **Fast** and **Standard** use Stockfish 19 Lite, which has a smaller network but is still far above human level. **Maximum** uses the full Stockfish 19 on laptop and Android and takes about a minute. The iPhone version always uses Lite.

## Privacy and fair play
The only network requests read your games and the players' profile pictures from [chess.com's public data](https://www.chess.com/news/view/published-data-api). Analysis and history stay on the device. The archive only has finished games, and the extension never reads or changes chess.com pages. Don't use any analysis tool during a game.

## How it works
| File | Role |
| --- | --- |
| `app/motor.js` | UCI client for Stockfish, over a WASM worker or the Android bridge |
| `app/analiza.js` | win chances, move labels, accuracy, game rating |
| `app/tabla.js` | static exchange evaluation, hanging pieces, forks, pins, sacrifices |
| `app/explica.js` | turns engine lines into sentences |
| `app/jurnal.js` | mistakes to repeat and the numbers behind Insights |
| `app/antrenament.js` | puzzle choice and rating, how the bots pick a move |
| `app/deschideri.js`, `app/finaluri.js`, `app/copie.js` | opening slips, endgame positions, progress file |
| `app/desene.js`, `app/piese.css` | characters, icons, recolored pieces |
| `app/app.js`, `app/comune.js` | game list and review, parts shared by all screens |
| `app/plan.js`, `app/ecranfinal.js`, `app/exercitii.js`, `app/robot.js`, `app/cifre.js`, `app/poza.js`, `app/sunete.js` | daily plan, endgames, puzzles and practice, bots, Insights, share image, sounds |
| `extensie/`, `android/`, `web/` | the three shells |

A move is judged by the winning chances it loses, using [chess.com's published cutoffs](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc) (2, 5, 10 and 20%). How an evaluation turns into winning chances depends on rating above about 2000, fitted on 25,737 games from the [Lichess open database](https://database.lichess.org) (`unelte/calibreaza.mjs`). Below that it is one fixed curve, tuned on three chess.com reviews: 38 of the 47 moves marked on their graphs get the same label.

Chess.com does not publish its exact formulas, so results are close, not identical. Accuracy was fitted on 11 games rated roughly 300-900 with known chess.com accuracy, and is off by 4.4 points on average on those same games. On two later games it was off by about 1.5 points. Labels for Brilliant, Great and Tricky, and the game rating, are this project's own estimates.

## Development
Needs Node 24. Code comments and names are in Romanian.

    npm ci
    npm test          # includes a full game analyzed with Stockfish
    npm run build     # dist/extensie, dist/web and the Android assets
    npm run web       # interface at http://localhost:8123

    node unelte/incearca.mjs game.pgn w normal     # review in the terminal

GitHub Actions builds and signs the APK. Locally: `./unelte/stockfish-android.sh`, then `gradle -p android assembleDebug`. Pushing a `v*` tag publishes a release.

## License
GPL-3.0, like [Stockfish](https://stockfishchess.org) and [chessground](https://github.com/lichess-org/chessground). Also uses [Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js) (BSD) and [Lichess openings](https://github.com/lichess-org/chess-openings) and [puzzles](https://database.lichess.org/#puzzles) (CC0). Independent project, not affiliated with Chess.com.
