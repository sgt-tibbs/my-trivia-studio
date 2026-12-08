# Trivia Studio - how the parts fit

The flow in one line: write a quiz (in the app, or as a file), check it, play it.

| Part | Job |
|---|---|
| `app/` | build, theme and play quizzes in the browser |
| `quizzes/` | keep quiz files that travel: shared, backed up, written by an agent |
| `_tools/check_quiz.py` | say pass or fail for a quiz file, with reasons |
| `Start live server.bat` | starts `app/live_server.py`, needed only for Live mode (players answer on their phones) |

Play modes: Solo, Group (one screen), Live (on phones), Slideshow (read and reveal), and Board game (a Jeopardy-style quiz, `"style": "board"`).

Two ways a quiz is made:

1. **In the app** (people): open `app/index.html`, build it, it saves itself in that browser. Export writes a `.trivia.json` file; put it in `quizzes/` to keep or share it.
2. **As a file** (agents, or people who like text): copy `_templates/quiz.trivia.json` into `quizzes/`, fill it, run `python -I _tools/check_quiz.py quizzes/<name>.trivia.json`, then import it in the app with Import (or drop the file on the library page).

Factory (stable): `_shared/quiz-format.md`, `_shared/design-system.md`, `_templates/`
Product (new each time): files in `quizzes/`

Status is whatever exists: a quiz is ready when its file is in `quizzes/` and `check_quiz.py` passes on it (with `--write`, a `<name>.check.md` beside it records the verdict).

Quizzes saved in the browser live only in that browser's storage, not in this folder: Export them to keep a copy here.
