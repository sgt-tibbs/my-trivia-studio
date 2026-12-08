# Design rules

How Trivia Studio stays beautiful and readable. The values themselves live in `app/js/themes.js` (presets, fonts, palettes) and `app/css/styles.css` (app chrome); this file holds the rules for changing them.

## Contrast comes first

- Theme `text` must read clearly on the background: white (`#ffffff`) on dark backgrounds, a near-black (`#1b1530`, `#1f2933`, `#111111`) on light ones. For a gradient, test the lighter of its two colours.
- Text on a coloured fill (answer tiles, accent badges) is never chosen by hand: the app picks dark or white with `TS.readableOn`. So any answer colour works, but mid-tones near the switch point (luminance about 0.42) read worst: avoid them.
- A picture background needs `bg.dim` of at least 0.3, or a `solid` card, so the question stays readable.

## A preset is a whole look

A preset sets every field of a theme (see `_shared/quiz-format.md`, Theme). When adding one:

1. Add a `P(id, name, font, text, accent, card, radius, answerColors, bg)` line to `TS.PRESETS` in `app/js/themes.js`. The `id` is short, lowercase, unique.
2. Use six answer colours that are clearly different from each other and from the background; the first four matter most (most questions have four answers).
3. The accent should stand out from both the background and the answer colours.
4. Add the id to the preset list in `_shared/quiz-format.md` and to `PRESETS` in `_tools/check_quiz.py`.
5. Look at it in the editor with a long question, four answers and a picture before calling it done.

## Fonts

- A font is added to `TS.FONTS` with a fallback stack and a `scale`: the number that makes its letters look as big as Poppins at the same size (wide fonts below 1, narrow ones above).
- It must also be loaded in the Google Fonts link in `app/index.html`, and listed in `_shared/quiz-format.md` and `_tools/check_quiz.py`.
- Display fonts (Bangers, Press Start 2P) suit short questions; say so in the preset name or keep them for playful presets.

## Sizes and motion

- Everything on the slide is sized in `cqw` so the editor and the game match at every screen size.
- Answer tiles: 2 per row up to 4 answers, 3 per row for 5 or 6.
- Motion is gentle and stops for people who ask their system to reduce motion (`prefers-reduced-motion`); keep any new animation inside that rule.

## The look: flat cartoon

Everything is flat: solid fills, thick dark outlines and hard offset shadows, like a sticker or a comic panel.

- **No glass, glow or blur.** Don't use `backdrop-filter`, `text-shadow`, soft or blurred `box-shadow`, or glowing rings. The one exception is the user's own *blur* setting for a background picture.
- **Ink** is `#1d1a2f` (`--ink` in the chrome, `TS.INK` and `--q-ink` on the slide). Outlines are ink: 2 to 3 px in the chrome, `.25cqw` on the slide.
- **Shadows are hard offsets of ink**: `3px 3px 0` (`--pop`) and `5px 5px 0` (`--pop-lg`) in the chrome; `.45cqw .45cqw 0` (`--card-shadow`) on the slide. On hover a thing lifts up and left; when pressed it moves down and right and its shadow shrinks.
- **Presets use one solid background colour.** Gradients stay available in the Theme tab, but they are a choice the user makes, not the default.
- **Question box styles** (`card`): `solid` is a white box with ink text; `glass` (shown as *Tinted*) is a solid shade of the background colour; `outline` has no fill, only a border in the text colour. `TS.themeVars` turns each style into `--card-bg`, `--card-fg`, `--card-border`, `--card-shadow` and `--hud-shadow`.
- **Floating shapes** (`bg.animated`) are crisp, flat circles drifting slowly; they are never blurred.
- **Played board squares** are flat grey (`#b8b5c4`) with their ink outline and no shadow, so they read as pressed flat.

## App chrome

The editor and library are light: a cream page (`--ui-bg` `#fff4e2`), white panels with ink outlines, and **Fredoka** (`--ui-display`) for headings, buttons and tabs, with Inter for body text. The colours are a purple primary (`--ui-primary` `#6c4cff`, light tint `--ui-tint` `#ece6ff` for selected items), a yellow (`--ui-yellow` `#ffd23f`) for badges and highlights, plus pink and teal for icons. Selected items get the tint, an ink outline and `--pop`; the selected tab gets a 4 px purple underline. Keep the chrome plain so the quiz's own theme is what stands out.
