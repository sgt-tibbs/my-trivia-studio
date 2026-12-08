# app - the Trivia Studio browser app

Plain HTML, CSS and JavaScript with no build step and no install: `index.html` works opened straight from disk (`file://`). That is why the scripts are classic `<script>` files sharing one global, `window.TS`, and not ES modules (modules do not load over `file://`).

The one exception is **Live mode** (players answer on their phones): it needs `live_server.py`, a small Python standard-library server the owner starts with `Start live server.bat` at the workspace root. The host page stays on `file://` and talks to it at `http://localhost:8765`; phones load `join.html` from it over the local network.

## Inputs

Reference (every change):
- `_shared/quiz-format.md`: the quiz shape the app reads, saves and exports
- `_shared/design-system.md`: rules for presets, fonts, colours and sizes

Working (this change): the file(s) below that the change touches.

## Module map

Loaded in this order by `index.html`; each file adds to `TS`.

| File | Job |
|---|---|
| `js/util.js` | DOM helper `TS.h`, icons, answer shapes, toasts, modals, menus, tooltips, image reading, sounds, confetti |
| `js/themes.js` | fonts, 12 presets, gradients, palettes, patterns; turns a theme into CSS variables and background layers |
| `js/store.js` | quiz model (`newQuiz`, `newQuestion`, `normalizeQuiz`, `questionIssues`), browser storage, export and import |
| `js/samples.js` | the sample quiz, the sample board and a blank board, with emoji pictures |
| `js/sheet.js` | quiz spreadsheets with no library: writes the two `.xlsx` templates (How to use, Quiz and Questions tabs, dropdowns, cell hints) and reads a filled-in `.xlsx` or `.csv` into a quiz, listing rows it could not use. `COLUMNS` is the one home for the columns |
| `js/editor.js` | the editor: question rail, live slide, inspector tabs (Question/Board, Theme, Game), the board editor, undo and redo, shortcuts |
| `js/play.js` | the game shell and shared kit (`TS.play.kit`): setup with mode cards, countdown, timer, answer grid, scoring, leaderboard, end screen; modes Solo, Group and Slideshow |
| `js/play-board.js` | Board game mode (Jeopardy-style): topic grid, clue, reveal, team scores, played squares grey out |
| `js/play-live.js` | Live mode, host side: lobby with address and PIN, questions, answers from phones, reveal, scores sent to each phone |
| `js/app.js` | routing (`#/`, `#/edit/<id>`), the library page (Template menu, Import of quiz files and spreadsheets), first-run welcome, help |
| `css/styles.css` | base styles: app chrome (`--ui-*`), slide (`--q-*`, `--a0..a5`), game screens, responsive rules |
| `css/modes.css` | styles for the mode cards, Slideshow (`ss-*`), Board game (`gb-*`), Live (`lv-*`) and the board editor (`be-*`, `bp-*`) |

Live mode, phone and server side (not loaded by `index.html`):

| File | Job |
|---|---|
| `join.html`, `js/join.js`, `css/join.css` | the phone page: enter PIN and nickname, answer tiles, result, place, end; reloads `util.js` and `themes.js` for shapes and colours |
| `live_server.py` | game rooms in memory: host creates a game (PIN), phones join and answer over POST, both sides get updates by Server-Sent Events; times each answer; serves `app/` files (a short list of types) on port 8765 |

A new play mode registers itself in `TS.play.modes` with `{ order, label, icon, desc, fits(quiz), panel(), begin() }` and builds on `TS.play.kit`, the way `play-board.js` does.

## Process: rules that keep it working

1. A change to the quiz shape changes `js/store.js` (`newQuestion`, `normalizeQuiz`) and `_shared/quiz-format.md` together, and `_tools/check_quiz.py` if a rule it checks moved.
2. Sizes on the slide use `cqw` units (the slide is a size container), so the editor preview and the game stay identical at any screen size.
3. Append children with `TS.h` or `TS.append`, never native `el.append(...)` with a list that can hold `false`: the native call prints the word "false".
4. Every user-facing text is plain, friendly English for beginners; every button has a tooltip (`data-tip`) or visible label.
5. Theme colours never go straight into text colour on a coloured fill: use `TS.readableOn(colour)`.
6. No external libraries. Fonts from Google Fonts are the only network use, and the app must still work without them. Live mode talks only to `live_server.py` on this computer or the local network.
7. `live_server.py` stays standard-library Python, keeps games in memory only, and serves only the file types it lists from `app/`.

## Outputs

The changed files in `app/`. Quizzes people make are saved in their browser (IndexedDB), not here.

## Check

1. `node --check app/js/*.js` (run each file) reports no syntax errors.
2. Open `app/index.html`, then: make a blank quiz, type a question and answers, add a picture, switch a theme preset, press Play and finish one solo game. The browser console shows no errors.
3. If the quiz shape changed: export a quiz and run `python -I _tools/check_quiz.py <file>`; it passes.
   If `js/sheet.js` changed: download both templates (Template button), open them in Excel, import each one back unchanged, and check every example row arrives with no problems listed.
4. If a play mode changed: play that mode to the end (Board game: from the Board game starter; Slideshow: the sample quiz). For Live: run `Start live server.bat`, start a Live game, open `http://127.0.0.1:8765/join` in two other tabs, join with the PIN, answer, reveal, finish. No console errors on host or phone.
