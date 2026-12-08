"""Check a Trivia Studio quiz file (.trivia.json) against _shared/quiz-format.md.

Usage, from the workspace root:
    python -I _tools/check_quiz.py quizzes/my-quiz.trivia.json [more files...] [--write]

Prints "pass" or "fail: <reasons>" for each file, plus any warnings.
--write also saves the verdict beside each file as <name>.check.md (first line: pass / fail: ...).
Exits 1 if any file fails. Standard library only.
"""
import json
import re
import sys
from pathlib import Path

FORMAT = "trivia-studio/1"
TYPES = {"choice", "truefalse", "typed", "slide"}
TIMES = {5, 10, 20, 30, 45, 60, 90, 120}
POINTS = {"standard", "double", "none"}
PRESETS = {"aurora", "ocean", "sunset", "forest", "neon", "candy", "space", "paper",
           "comic", "arcade", "mint", "berry", "custom"}
FONTS = {"Poppins", "Fredoka", "Nunito", "Montserrat", "Space Grotesk", "Playfair Display",
         "Bangers", "Press Start 2P", "Inter"}
PATTERNS = {"none", "dots", "grid", "stripes", "waves", "zigzag", "stars", "confetti"}
SETTINGS = {"speedBonus", "shuffleQuestions", "shuffleAnswers", "sounds", "leaderboard"}
MAX_ANSWERS = 6
STYLES = {"quiz", "board"}
MAX_COLS = MAX_ROWS = 8
PLACEHOLDERS = {"QUIZ TITLE", "Right answer", "Wrong answer", "A multiple-choice question?",
                "A statement that is true or false.", "A question players answer by typing?",
                "main answer", "another accepted spelling"}
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
IMAGE = re.compile(r"^(data:image/|https://)")


def check(data):
    """Return (errors, warnings) for one parsed quiz."""
    err, warn = [], []
    if not isinstance(data, dict):
        return ["the file is not a JSON object"], warn
    if data.get("format") != FORMAT:
        err.append(f'"format" must be "{FORMAT}"')
    title = data.get("title")
    if not isinstance(title, str) or not title.strip():
        err.append('"title" is missing')
    elif len(title) > 120:
        err.append('"title" is longer than 120 characters')
    if "description" in data and (not isinstance(data["description"], str) or len(data["description"]) > 600):
        err.append('"description" must be text up to 600 characters')
    check_theme(data.get("theme"), err)
    settings = data.get("settings", {})
    if not isinstance(settings, dict):
        err.append('"settings" must be an object')
    else:
        for k, v in settings.items():
            if k not in SETTINGS:
                warn.append(f'settings: "{k}" is not a known setting (ignored)')
            elif not isinstance(v, bool):
                err.append(f'settings: "{k}" must be true or false')
    qs = data.get("questions")
    if not isinstance(qs, list) or not qs:
        err.append('"questions" must be a list with at least one question')
        qs = []
    for i, q in enumerate(qs, 1):
        check_question(q, f"question {i}", err, warn)
    if qs and all(isinstance(q, dict) and q.get("type") == "slide" for q in qs):
        warn.append("there are only info slides: nothing to answer")
    check_board(data, qs, err, warn)
    leftovers = sorted(p for p in PLACEHOLDERS if p in json.dumps(data, ensure_ascii=False))
    if leftovers:
        err.append("template text still in the file: " + ", ".join(f'"{p}"' for p in leftovers))
    return err, warn


def check_board(data, qs, err, warn):
    """The board game: "style", "board" (topics and point values) and each question's "cell"."""
    style = data.get("style", "quiz")
    if style not in STYLES:
        err.append('"style" must be "quiz" or "board"')
        return
    board = data.get("board")
    cols = rows = 0
    if board is not None:
        if not isinstance(board, dict):
            err.append('"board" must be an object with "categories" and "values"')
            board = None
        else:
            cats, vals = board.get("categories"), board.get("values")
            if not isinstance(cats, list) or not 1 <= len(cats) <= MAX_COLS:
                err.append(f'board: "categories" must be a list of 1 to {MAX_COLS} topics')
            elif any(not isinstance(c, str) or not c.strip() or len(c) > 40 for c in cats):
                err.append('board: each topic must be text of 1 to 40 characters')
            else:
                cols = len(cats)
            if not isinstance(vals, list) or not 1 <= len(vals) <= MAX_ROWS:
                err.append(f'board: "values" must be a list of 1 to {MAX_ROWS} point values')
            elif any(isinstance(v, bool) or not isinstance(v, int) or not 1 <= v <= 100000 for v in vals):
                err.append('board: each point value must be a whole number from 1 to 100000')
            else:
                rows = len(vals)
    if style == "board" and board is None:
        err.append('"style" is "board" but there is no "board"')
    seen = {}
    for i, q in enumerate(qs, 1):
        if not isinstance(q, dict) or q.get("cell") is None:
            if style == "board" and isinstance(q, dict) and q.get("type") != "slide":
                warn.append(f"question {i}: not on the board, so it is skipped in a board game")
            continue
        cell = q["cell"]
        if q.get("type") == "slide":
            err.append(f'question {i}: an info slide cannot sit on the board ("cell")')
            continue
        if (not isinstance(cell, dict) or any(isinstance(cell.get(k), bool) or not isinstance(cell.get(k), int) for k in ("c", "r"))):
            err.append(f'question {i}: "cell" must be {{"c": topic number, "r": value number}}, counted from 0')
            continue
        if style != "board":
            warn.append(f'question {i}: has a "cell" but the quiz is not a board (ignored)')
            continue
        if not (0 <= cell["c"] < cols and 0 <= cell["r"] < rows):
            if cols and rows:
                err.append(f"question {i}: cell {cell['c']},{cell['r']} is outside the board ({cols} topics x {rows} values)")
            continue
        key = (cell["c"], cell["r"])
        if key in seen:
            err.append(f"question {i}: same square as question {seen[key]}")
        else:
            seen[key] = i
    if style == "board" and cols and rows and not seen:
        err.append("the board has no questions on it")


def check_theme(t, err):
    if t is None:
        return
    if not isinstance(t, dict):
        err.append('"theme" must be an object')
        return
    if "preset" in t and t["preset"] not in PRESETS:
        err.append(f'theme: unknown preset "{t["preset"]}"')
    if "font" in t and t["font"] not in FONTS:
        err.append(f'theme: unknown font "{t["font"]}"')
    for k in ("text", "accent"):
        if k in t and not (isinstance(t[k], str) and HEX.match(t[k])):
            err.append(f'theme: "{k}" must be a colour like "#ff8800"')
    if "card" in t and t["card"] not in {"glass", "solid", "outline"}:
        err.append('theme: "card" must be glass, solid or outline')
    if "radius" in t and not (isinstance(t["radius"], (int, float)) and 0 <= t["radius"] <= 40):
        err.append('theme: "radius" must be a number from 0 to 40')
    if "answerColors" in t:
        ac = t["answerColors"]
        if not (isinstance(ac, list) and len(ac) == 6 and all(isinstance(c, str) and HEX.match(c) for c in ac)):
            err.append('theme: "answerColors" must be 6 colours like "#ff8800"')
    bg = t.get("bg")
    if bg is None:
        return
    if not isinstance(bg, dict):
        err.append('theme: "bg" must be an object')
        return
    if "type" in bg and bg["type"] not in {"gradient", "solid", "image"}:
        err.append('theme.bg: "type" must be gradient, solid or image')
    if "color" in bg and not (isinstance(bg["color"], str) and HEX.match(bg["color"])):
        err.append('theme.bg: "color" must be a colour like "#ff8800"')
    if "colors" in bg:
        c = bg["colors"]
        if not (isinstance(c, list) and len(c) == 2 and all(isinstance(x, str) and HEX.match(x) for x in c)):
            err.append('theme.bg: "colors" must be 2 colours like "#ff8800"')
    for k, lo, hi in (("angle", 0, 360), ("dim", 0, 0.9), ("blur", 0, 20)):
        if k in bg and not (isinstance(bg[k], (int, float)) and lo <= bg[k] <= hi):
            err.append(f'theme.bg: "{k}" must be a number from {lo} to {hi}')
    if bg.get("image") and not (isinstance(bg["image"], str) and IMAGE.match(bg["image"])):
        err.append('theme.bg: "image" must be a data:image URL or an https:// address')
    if bg.get("type") == "image" and not bg.get("image"):
        err.append('theme.bg: "type" is image but there is no "image"')
    if "pattern" in bg and bg["pattern"] not in PATTERNS:
        err.append(f'theme.bg: unknown pattern "{bg["pattern"]}"')
    if "animated" in bg and not isinstance(bg["animated"], bool):
        err.append('theme.bg: "animated" must be true or false')


def check_question(q, where, err, warn):
    if not isinstance(q, dict):
        err.append(f"{where}: must be an object")
        return
    t = q.get("type", "choice")
    if t not in TYPES:
        err.append(f'{where}: "type" must be one of {", ".join(sorted(TYPES))}')
        return
    text = q.get("text")
    if not isinstance(text, str) or not text.strip():
        err.append(f'{where}: "text" is missing')
    elif len(text) > 240:
        err.append(f'{where}: "text" is longer than 240 characters')
    elif len(text) > 120:
        warn.append(f"{where}: the question is long ({len(text)} characters); it will show in small type")
    if "time" in q and q["time"] not in TIMES:
        err.append(f'{where}: "time" must be one of {sorted(TIMES)} seconds')
    if "points" in q and q["points"] not in POINTS:
        err.append(f'{where}: "points" must be standard, double or none')
    if q.get("image") and not (isinstance(q["image"], str) and IMAGE.match(q["image"])):
        err.append(f'{where}: "image" must be a data:image URL or an https:// address')
    if "imageFit" in q and q["imageFit"] not in {"contain", "cover"}:
        err.append(f'{where}: "imageFit" must be contain or cover')
    if "note" in q and (not isinstance(q["note"], str) or len(q["note"]) > 400):
        err.append(f'{where}: "note" must be text up to 400 characters')

    if t in {"choice", "truefalse"}:
        ans = q.get("answers")
        if not isinstance(ans, list) or not all(isinstance(a, dict) for a in ans):
            err.append(f'{where}: "answers" must be a list of {{"text", "correct"}}')
            return
        for j, a in enumerate(ans, 1):
            at = a.get("text")
            if not isinstance(at, str) or not at.strip():
                err.append(f"{where}, answer {j}: the text is empty")
            elif len(at) > 120:
                err.append(f"{where}, answer {j}: longer than 120 characters")
            elif len(at) > 40:
                warn.append(f"{where}, answer {j}: long ({len(at)} characters); it may not fit the tile")
            if not isinstance(a.get("correct", False), bool):
                err.append(f'{where}, answer {j}: "correct" must be true or false')
        right = sum(1 for a in ans if a.get("correct") is True)
        if t == "choice":
            if not 2 <= len(ans) <= MAX_ANSWERS:
                err.append(f"{where}: needs 2 to {MAX_ANSWERS} answers (has {len(ans)})")
            if right == 0:
                err.append(f"{where}: no answer is marked correct")
            texts = [a.get("text", "").strip().lower() for a in ans]
            if len(set(texts)) < len(texts):
                err.append(f"{where}: two answers have the same text")
        else:
            if [a.get("text") for a in ans] != ["True", "False"]:
                err.append(f'{where}: a truefalse question has exactly two answers, "True" then "False"')
            if right != 1:
                err.append(f"{where}: exactly one of True / False must be correct")
    elif t == "typed":
        acc = q.get("accepted")
        if not (isinstance(acc, list) and acc and all(isinstance(a, str) and a.strip() for a in acc)):
            err.append(f'{where}: "accepted" must list 1 or more non-empty answers')
        else:
            if len(acc) > MAX_ANSWERS:
                err.append(f"{where}: at most {MAX_ANSWERS} accepted answers")
            if any(len(a) > 80 for a in acc):
                err.append(f"{where}: an accepted answer is longer than 80 characters")
            if any(len(a.split()) > 3 for a in acc):
                warn.append(f"{where}: typed answers longer than 3 words are hard to type exactly")
    elif t == "slide" and q.get("points", "none") != "none":
        warn.append(f'{where}: an info slide never scores; "points" is ignored')


def main(argv):
    write = "--write" in argv
    files = [a for a in argv if a != "--write"]
    if not files:
        print(__doc__.strip())
        return 2
    failed = False
    for name in files:
        path = Path(name)
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            errors, warnings = check(data)
        except FileNotFoundError:
            errors, warnings = [f"no such file: {name}"], []
        except (json.JSONDecodeError, UnicodeDecodeError) as e:
            errors, warnings = [f"not valid JSON ({e})"], []
        verdict = "pass" if not errors else "fail: " + "; ".join(errors)
        failed = failed or bool(errors)
        print(f"{name}: {verdict}")
        for w in warnings:
            print(f"  warning: {w}")
        if write and path.exists():
            out = path.with_name(path.name.replace(".trivia.json", "").replace(".json", "") + ".check.md")
            lines = [verdict, "", f"# Check of {path.name}", ""]
            lines += [f"- error: {e}" for e in errors] + [f"- warning: {w}" for w in warnings]
            if not errors and not warnings:
                lines.append("- no problems found")
            out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
