# quizzes - the shelf of quiz files

One `.trivia.json` file per quiz, named in kebab-case after its title (`solar-system.trivia.json`). Files come from the app's Export, or are written here from the template.

## Inputs

Reference (every quiz):
- `_shared/quiz-format.md`: every field and its limits
- `_shared/design-system.md`: picking a preset that suits the topic and stays readable
- `_templates/quiz.trivia.json`: the starter to copy

Working (this quiz): the owner's request (topic, number of questions, audience, look), and any pictures they supply.

## Process: writing a quiz for the owner

1. Copy `_templates/quiz.trivia.json` to `quizzes/<kebab-title>.trivia.json`. Never overwrite a file already there; pick a new name.
2. Fill the title, description and questions. Unless asked otherwise: 8 to 12 questions, mostly `choice` with 4 answers, a few `truefalse`, at most one or two `typed` (typed answers should be one or two words), an opening `slide`, one `double` points question near the end.
3. Keep questions under about 120 characters and answers under about 40, so they fit the slide. Put the extra detail in `note` as a fun fact.
4. Facts must be right. Prefer well-established facts, and leave out anything you are unsure of rather than guess.
5. Mix the position of the right answer; do not always put it first (or turn on `shuffleAnswers`).
6. Pick a `theme.preset` that fits the topic (`space` for astronomy, `ocean` for sea life, `paper` for history, `arcade` for games...). Add pictures only from what the owner gave you, or as `https://` addresses they approved; never invent image URLs.
7. Run the check below. On fail, fix the file and run it again.
8. Tell the owner the file name and how to open it: in the app, **Import a file**, or drag the file onto the library page.

**A board game (Jeopardy-style)** instead: set `"style": "board"` and a `board` with the topics and point values (see Board in `_shared/quiz-format.md`). Give each question a `cell` (`c` = topic, `r` = value, from 0); fill every square; make questions harder as the value goes up; no info slides. Unless asked otherwise: 5 topics x 5 values, `[100, 200, 300, 400, 500]`. Example: [brain-board.trivia.json](brain-board.trivia.json).

## Outputs

`quizzes/<kebab-title>.trivia.json`, and with `--write` a `quizzes/<kebab-title>.check.md` whose first line is `pass` or `fail: <why>`.

## Check

`python -I _tools/check_quiz.py quizzes/<kebab-title>.trivia.json --write` prints `pass`. Warnings do not fail the check but are worth fixing.

Examples on this shelf: [solar-system.trivia.json](solar-system.trivia.json) (a quiz), [brain-board.trivia.json](brain-board.trivia.json) (a board game).
