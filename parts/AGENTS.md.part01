# Trivia Studio workspace

A browser app for building and playing Kahoot-style trivia quizzes, plus a shelf of quiz files; what leaves it is a `.trivia.json` quiz or a change to the app.

## Where things live

| Folder | What it holds |
|---|---|
| `app/` | the app itself: open `app/index.html` in a browser (no install, no server; Live mode alone needs `Start live server.bat`) |
| `quizzes/` | product: finished quiz files, one `.trivia.json` each |
| `_shared/` | factory: the quiz file format and the design rules |
| `_templates/` | blank starters: a new quiz is a copy of `quiz.trivia.json` |
| `_tools/` | `check_quiz.py` validates a quiz file; `links.py` checks every link |

People new to it start at [START-HERE.md](START-HERE.md). How the parts fit: [CONTEXT.md](CONTEXT.md).

## Route by what just happened

| If | Go to | Then stop at |
|---|---|---|
| asked to write a quiz or a board game (topic, questions) | [quizzes/CONTEXT.md](quizzes/CONTEXT.md) | `check_quiz.py` passes |
| asked to change how the app looks or works | [app/CONTEXT.md](app/CONTEXT.md) | the app check passes |
| asked to change a play mode or the live server | [app/CONTEXT.md](app/CONTEXT.md) (module map: `play*.js`, `join.*`, `live_server.py`) | the app check passes, including step 4 |
| asked to add a theme preset or font | [_shared/design-system.md](_shared/design-system.md), then [app/CONTEXT.md](app/CONTEXT.md) | the app check passes |
| the quiz format changes | [_shared/quiz-format.md](_shared/quiz-format.md) and `app/js/store.js` together (and `app/js/sheet.js` if the spreadsheet fills that field) | both say the same |
| asked for status | list `quizzes/` and any `*.check.md` there | report what exists |

## The rules

- Nothing is called done until its check passes.
- One home per fact: the quiz format lives only in `_shared/quiz-format.md`.
- Commits, pushes and PRs need a Jira ticket key; ask for it first. Nothing here is published unless the owner asks.
