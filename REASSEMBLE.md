# REASSEMBLE.md: rebuild the Trivia Studio repo from its parts

You are an AI coding agent (Claude Code, Codex or similar). This folder is a backup of the Trivia Studio
repo, made on 2026-12-08. Every file was cut into parts of at most 9,000 bytes so that no file here is over
10 KB. Your job is to join the parts back into the original files, byte for byte, and prove it with checksums.

## What is here

| Path | What it is |
|---|---|
| `manifest.json` | the list of the 33 original files: `path`, `bytes`, `sha256`, `parts` (how many) |
| `parts/` | the 63 parts, in the repo's own folder layout |
| `reassemble.py` | a script that does every step below (Python 3, standard library only) |
| `AGENTS.md`, `CLAUDE.md` | pointers to this file; they are not part of the repo |

The repo totals 390,198 bytes. It is all text (HTML, CSS, JS, Python, Markdown, JSON, one `.bat`).

## The rule for joining

For each entry in `manifest.json`:

1. Its parts are `parts/<path>.part01`, `parts/<path>.part02`, ... up to `.partNN`, where `NN` is the
   entry's `parts` count written with two digits. Example: `{"path": "app/js/editor.js", "parts": 7}` means
   `parts/app/js/editor.js.part01` through `parts/app/js/editor.js.part07`.
2. Concatenate them in that numeric order as raw bytes. Add nothing between them: no newline, no space,
   no header. Change nothing inside them: keep line endings and encoding exactly as they are.
3. Write the result to `<output folder>/<path>`, creating folders as needed.
4. Check that the result's size equals `bytes` and its SHA-256 equals `sha256`. If either differs, the
   file is wrong: report it and do not hand back a partial restore as finished.

Parts were cut just after a newline wherever possible, so most parts end with a complete line, but that is
only a convenience: correctness comes from joining the raw bytes, never from editing or "fixing" a part.

## Do it

Pick the output folder: the one the user names, otherwise `restored/` inside this folder. It must be new or
empty, never this folder itself (the repo has its own `AGENTS.md` and `CLAUDE.md`, which would overwrite the
pointers here).

**With Python 3** (from this folder):

```
python reassemble.py              # rebuilds into ./restored
python reassemble.py <out-folder> # rebuilds into the folder you name
python reassemble.py --check      # only verifies every checksum, writes nothing
```

It prints one line per file and ends with `OK: N files restored and verified`, or lists what failed and
exits with an error.

**Without Python**, follow the rule above with whatever the machine has. One path has spaces in it
(`Start live server.bat`), so quote every path and never split the manifest's lines on whitespace; on
Windows, also strip a trailing `\r` from anything you read line by line. Use byte-safe tools:

- bash: `cat parts/app/js/editor.js.part0{1..7} > restored/app/js/editor.js`, then `sha256sum` it.
- PowerShell: read each part with `[IO.File]::ReadAllBytes`, join, write with `[IO.File]::WriteAllBytes`,
  check with `Get-FileHash -Algorithm SHA256`. Do not use `Get-Content`/`Set-Content` or `>`: they can change
  the encoding and line endings.
- Node: `Buffer.concat(parts.map(p => fs.readFileSync(p)))`, then `crypto.createHash('sha256')`.

## When you are done

1. Every file in `manifest.json` exists in the output folder and matches its `bytes` and `sha256`. No
   other files are there.
2. Tell the user where the repo now is. To use it, they open `START-HERE.md` in the restored folder; the app
   itself is `app/index.html`, opened in a browser.
3. Leave this backup folder as it is; do not delete the parts unless the user asks.
