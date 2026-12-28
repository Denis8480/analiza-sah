# Chess Review

A free, local alternative to chess.com's Game Review. It fetches your finished games, analyzes them on your own device with **Stockfish 19**, labels every move (Brilliant, Great, Best, Mistake, Miss, Blunder…) and tells you why in plain words.

One vanilla-JS codebase ships as a **Chrome extension**, an **iPhone web app** and an **Android app**. No API keys, no server, no AI service.

<p><img src="poze/laptop.png" width="66%" alt="Review on a laptop"> <img src="poze/telefon.png" width="27%" alt="Review on a phone"></p>

## Features
- **Finds your games** from your username. The extension notifies you when a new one ends.
- **Labels every move**, adjusted to each player's rating.
- **Show** plays the line on the board and explains it: the piece left hanging, the fork you allowed, the mate you missed.
- **Best** shows the stronger move. **Retry** lets you find it yourself and checks your answer.
- Swipe through the moves, or try any variation on the board.
- Accuracy, estimated game rating, evaluation graph, opening names (3,300+ openings).

## Install
| Device | How |
| --- | --- |
| **iPhone** | Open **https://denis8480.github.io/analiza-sah/** in Safari, then Share → Add to Home Screen. |
| **Android** (64-bit, 8+) | Install `analiza-sah.apk` from [Releases](../../releases/latest). You can also share a game to it from the chess.com app. |
| **Laptop** (Chrome, Brave, Edge) | Unzip `analiza-sah-extensie.zip` from [Releases](../../releases/latest), open `chrome://extensions`, turn on Developer mode, click Load unpacked and pick the folder. |

The laptop and Android versions run the full Stockfish 19. The iPhone version runs its lite network (about 2 MB instead of 100), which is weaker but still far above human level.

## Privacy and fair play
The only network request reads your games from [chess.com's public archive](https://www.chess.com/news/view/published-data-api). Analysis and history stay on the device. The archive only has finished games, and the extension never reads or changes chess.com pages. Don't use any analysis tool during a game.

## How it works
| File | Role |
| --- | --- |
| `app/motor.js` | UCI client for Stockfish, over a WASM worker or the Android bridge |
| `app/analiza.js` | win chances, move labels, accuracy, game rating |
| `app/tabla.js` | static exchange evaluation, hanging pieces, forks, pins, sacrifices |
| `app/explica.js` | turns engine lines into sentences |
| `app/app.js` | interface |
| `extensie/`, `android/`, `web/` | the three shells |

A move is judged by the winning chances it loses, using [chess.com's published cutoffs](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc) (2, 5, 10 and 20%). How an evaluation turns into winning chances depends on rating, fitted on 25,737 games from the [Lichess open database](https://database.lichess.org) (`unelte/calibreaza.mjs`).

Chess.com does not publish its exact formulas, so results are close, not identical. Accuracy was fitted on 11 games rated roughly 300-900 with known chess.com accuracy, and is off by 4.4 points on average on those same games. Labels for Brilliant, Great and Tricky, and the game rating, are this project's own estimates.

## Development
Needs Node 24. Code comments and names are in Romanian.

    npm ci
    npm test          # includes a full game analyzed with Stockfish
    npm run build     # dist/extensie, dist/web and the Android assets
    npm run web       # interface at http://localhost:8123

    node unelte/incearca.mjs game.pgn w normal     # review in the terminal

GitHub Actions builds and signs the APK. Locally: `./unelte/stockfish-android.sh`, then `gradle -p android assembleDebug`. Pushing a `v*` tag publishes a release.

## License
GPL-3.0, like [Stockfish](https://stockfishchess.org) and [chessground](https://github.com/lichess-org/chessground). Also uses [Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js) (BSD) and [Lichess openings](https://github.com/lichess-org/chess-openings) (CC0). Independent project, not affiliated with Chess.com.
