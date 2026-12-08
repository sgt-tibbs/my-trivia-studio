# Quiz file format (`.trivia.json`)

The one home for the shape of a quiz. `app/js/store.js` reads and writes it; `_tools/check_quiz.py` checks it. Change all three together. `app/js/sheet.js` turns spreadsheet rows into this shape (see Spreadsheets below).

A quiz file is UTF-8 JSON. The app forgives a lot on import (it fills in anything missing and drops what it cannot use), but a file written by hand or by an agent should pass `check_quiz.py`, which is stricter.

## Quiz

| Field | Type | Required | Notes |
|---|---|---|---|
| `format` | string | yes | always `"trivia-studio/1"` |
| `title` | string | yes | up to 120 characters |
| `description` | string | no | up to 600 characters |
| `theme` | object | no | see Theme; `{"preset": "space"}` alone is enough |
| `settings` | object | no | see Settings |
| `style` | string | no | `quiz` (default: questions in order) or `board` (a Jeopardy-style board; see Board) |
| `board` | object | with `board` style | the topics and point values; see Board |
| `questions` | array | yes | 1 or more questions, in play order |
| `id`, `createdAt`, `updatedAt` | | no | set by the app; leave them out of hand-written files |

## Question

| Field | Type | Applies to | Notes |
|---|---|---|---|
| `type` | string | all | `choice`, `truefalse`, `typed` or `slide` |
| `text` | string | all | the question (for `slide`: its title); up to 240 characters, aim for under 120 |
| `answers` | array | `choice`, `truefalse` | `{ "text": "...", "correct": true/false }`; `choice`: 2 to 6, at least one correct; `truefalse`: exactly `True` then `False`, exactly one correct |
| `accepted` | array of strings | `typed` | 1 to 6 accepted answers (up to 80 characters each); case, accents and one typo (in answers of 5+ letters) are forgiven |
| `time` | number | all | seconds: one of 5, 10, 20, 30, 45, 60, 90, 120 (default 20; `typed` 30) |
| `points` | string | all | `standard` (1000), `double` (2000) or `none` (0); `slide` is always `none` |
| `image` | string | all | optional picture: a `data:image/...` URL or an `https://` address. Export embeds pictures as data URLs |
| `imageFit` | string | all | `contain` (show whole image, default) or `cover` (fill the space) |
| `note` | string | all | fun fact shown after the reveal; for `slide`, the slide's body text; up to 400 characters |
| `cell` | object | not `slide` | the question's square on the board: `{ "c": topic, "r": value }`, both counted from 0; see Board |

Answer text: up to 120 characters, aim for under 40 so it fits the tile.

## Theme

Every field is optional; anything left out comes from the named `preset` (or `aurora`).

| Field | Type | Notes |
|---|---|---|
| `preset` | string | `aurora`, `ocean`, `sunset`, `forest`, `neon`, `candy`, `space`, `paper`, `comic`, `arcade`, `mint`, `berry` (or `custom`) |
| `font` | string | `Poppins`, `Fredoka`, `Nunito`, `Montserrat`, `Space Grotesk`, `Playfair Display`, `Bangers`, `Press Start 2P`, `Inter` |
| `text`, `accent` | `#rrggbb` | text colour; highlight colour (timer, badges) |
| `card` | string | `solid` (a white box), `glass` (shown as *Tinted*: a solid shade of the background) or `outline` (a border only): the style of the question box |
| `radius` | number | corner roundness, 0 to 40 |
| `answerColors` | 6 × `#rrggbb` | answer tile colours, in order |
| `bg.type` | string | `gradient`, `solid` or `image` |
| `bg.colors` | 2 × `#rrggbb` | gradient colours; `bg.angle` 0 to 360 |
| `bg.color` | `#rrggbb` | the solid colour (and the colour behind an image) |
| `bg.image` | string | background picture (data URL or `https://`); `bg.dim` 0 to 0.9 darkens it, `bg.blur` 0 to 20 blurs it |
| `bg.pattern` | string | `none`, `dots`, `grid`, `stripes`, `waves`, `zigzag`, `stars`, `confetti` |
| `bg.animated` | boolean | floating shapes: flat circles drifting behind the slide |

## Settings

All booleans: `speedBonus` (default true), `shuffleQuestions` (false), `shuffleAnswers` (false), `sounds` (true), `leaderboard` (true).

## Board

A quiz with `"style": "board"` is played as a board game: players pick a topic and a value, the host reads that square's question, and the square greys out once played.

| Field | Type | Notes |
|---|---|---|
| `board.categories` | array of strings | the topics, one per column: 1 to 8, each 1 to 40 characters |
| `board.values` | array of numbers | the point values, one per row, top to bottom: 1 to 8 whole numbers from 1 to 100000, e.g. `[100, 200, 300]` |
| question `cell` | object | `{ "c": 0, "r": 2 }` puts the question under the first topic, on the third value |

Rules: every `cell` is inside the board and no two questions share one. Info slides never sit on the board. A question with no `cell` is kept but skipped in a board game (the check warns). Squares with no question show as empty. In a quiz that is not a board, `cell` is ignored. A board needs at least one question on it. Example: [quizzes/brain-board.trivia.json](../quizzes/brain-board.trivia.json).

The square's value replaces `points` in a board game: a right answer wins the value, and (if the host turns it on) a wrong one loses it.

## Spreadsheets

A quiz can also be imported from a spreadsheet (`.xlsx` or `.csv`). The app offers two templates to download (**Template** on the My quizzes page): a quiz and a board game. Each has a **How to use** tab, a **Quiz** tab (title, description, game style, theme) and a **Questions** tab with one row per question.

The columns, their names and their rules have one home: `COLUMNS` in `app/js/sheet.js`; the How to use tab and the cell hints are built from it. In short: a row's **Type** picks the question type, **Answer 1** to **Answer 6** fill `answers` (or `accepted` for Type answer), **Correct** names the right answer(s) by number, letter or text (True or False for true-or-false), **Seconds** snaps to the nearest allowed `time`, and **Topic** + **Value** build `board` and each question's `cell`. Columns are found by their names in row 1, in any order. Rows the importer cannot fully use are listed to the user after import, not dropped silently.

## Smallest valid file

```json
{
  "format": "trivia-studio/1",
  "title": "Tiny quiz",
  "theme": { "preset": "ocean" },
  "questions": [
    { "type": "choice", "text": "Which is a fruit?", "answers": [
      { "text": "Tomato", "correct": true }, { "text": "Carrot", "correct": false } ] }
  ]
}
```
