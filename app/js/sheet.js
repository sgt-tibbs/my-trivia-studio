/* Trivia Studio - quiz spreadsheets: the downloadable templates (.xlsx) and importing a filled-in sheet (.xlsx or .csv).
   No libraries: an .xlsx file is a zip of XML files. Writing stores the files uncompressed; reading inflates them with the
   browser's DecompressionStream. COLUMNS below is the one home for the spreadsheet columns: the "How to use" tab, the
   cell hints and the importer are all built from it. Rows become the quiz shape in ../../_shared/quiz-format.md. */
(function (TS) {
  'use strict';

  /* ---------- The columns ---------- */
  const TYPE_NAMES = { choice: 'Multiple choice', truefalse: 'True or false', typed: 'Type answer', slide: 'Info slide' };
  const ANSWER_HELP = 'Multiple choice: 2 to 6 answers, one per cell. Type answer: every answer you accept (other spellings, short forms). Leave empty for True or false and Info slides.';
  const COLUMNS = {
    type: { label: 'Type', width: 17, list: Object.values(TYPE_NAMES), names: ['type', 'questiontype', 'kind'],
      help: 'Multiple choice, True or false, Type answer, or Info slide. Pick it from the list.' },
    text: { label: 'Question', width: 46, names: ['question', 'questiontext', 'text'],
      help: 'The question players see (for an Info slide: its title). Aim for under 120 characters.' },
    a1: { label: 'Answer 1', width: 16, help: ANSWER_HELP }, a2: { label: 'Answer 2', width: 16, help: ANSWER_HELP },
    a3: { label: 'Answer 3', width: 16, help: ANSWER_HELP }, a4: { label: 'Answer 4', width: 16, help: ANSWER_HELP },
    a5: { label: 'Answer 5', width: 14, help: ANSWER_HELP }, a6: { label: 'Answer 6', width: 14, help: ANSWER_HELP },
    correct: { label: 'Correct', width: 11, names: ['correct', 'correctanswer', 'correctanswers', 'right', 'rightanswer'],
      help: 'Which answer is right. Multiple choice: its number, like 2 (or 1, 3 when more than one is right). True or false: True or False. Type answer and Info slide: leave empty.' },
    time: { label: 'Seconds', width: 10, names: ['seconds', 'time', 'timer', 'timelimit'],
      help: 'Time to answer: 5, 10, 20, 30, 45, 60, 90 or 120. Empty means 20 (30 for Type answer).' },
    points: { label: 'Points', width: 11, list: ['Standard', 'Double', 'None'], names: ['points', 'score'],
      help: 'Standard (1000), Double (2000) or None (0). Empty means Standard. In a board game the Value counts instead.' },
    note: { label: 'Fun fact', width: 34, names: ['funfact', 'note', 'notes', 'fact', 'explanation'],
      help: 'Optional: shown after the answer is revealed. For an Info slide: the text under the title.' },
    topic: { label: 'Topic', width: 15, names: ['topic', 'category'],
      help: 'Board game only: the topic (board column) this question sits under, like Animals. Up to 8 topics.' },
    value: { label: 'Value', width: 9, names: ['value', 'boardvalue', 'pointvalue', 'worth'],
      help: 'Board game only: what the square is worth, like 100, 200 or 300. Up to 8 values. Each Topic + Value pair is one square.' },
    image: { label: 'Picture link', width: 24, names: ['picturelink', 'picture', 'image', 'imagelink', 'imageurl', 'pictureurl'],
      help: 'Optional: the web address of a picture (https://...). You can also add pictures in the editor after importing.' }
  };
  for (let i = 1; i <= 6; i++) COLUMNS['a' + i].names = ['answer' + i, 'option' + i, 'choice' + i];
  const ORDER = {
    quiz: ['type', 'text', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'correct', 'time', 'points', 'note', 'image', 'topic', 'value'],
    board: ['topic', 'value', 'type', 'text', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'correct', 'time', 'note', 'image']
  };
  const SETTINGS = {
    title: { label: 'Quiz title', names: ['quiztitle', 'title', 'name'], help: 'Shown on the start screen and in your quiz list.' },
    description: { label: 'Description', names: ['description', 'subtitle'], help: 'Optional: one line under the title.' },
    style: { label: 'Game style', names: ['gamestyle', 'style', 'mode'], list: ['Quiz', 'Board game'],
      help: 'Quiz: questions in order (Solo, Group, Live on phones, Slideshow). Board game: a Jeopardy-style board; fill Topic and Value on every question.' },
    theme: { label: 'Theme', names: ['theme', 'look', 'preset'], help: 'The look. Pick one from the list; you can change it later in the Theme tab.' }
  };
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');

  /* ---------- Template content ---------- */
  const EXAMPLES = {
    quiz: [
      { type: 'slide', text: 'Welcome to my quiz!', note: 'Five quick questions. Get ready!' },
      { type: 'choice', text: 'Which planet is known as the Red Planet?', a: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 2, time: 20, points: 'Standard', note: 'Iron oxide (rust) in its soil makes Mars look red.' },
      { type: 'choice', text: 'Which of these are mammals?', a: ['Dolphin', 'Shark', 'Bat', 'Salmon'], correct: '1, 3', time: 30, points: 'Standard', note: 'Dolphins and bats feed their babies milk.' },
      { type: 'truefalse', text: 'An octopus has three hearts.', correct: 'True', time: 10, points: 'Standard', note: 'Two pump blood to the gills, one to the rest of the body.' },
      { type: 'typed', text: 'What is the chemical symbol for gold?', a: ['Au'], time: 30, points: 'Double', note: 'It comes from aurum, the Latin word for gold.' },
      { type: 'choice', text: 'How many continents are there?', a: ['5', '6', '7', '8'], correct: 3, time: 20, points: 'Standard' }
    ],
    board: [
      { topic: 'Animals', value: 100, type: 'choice', text: 'Which animal is called the King of the Jungle?', a: ['Lion', 'Tiger', 'Elephant', 'Gorilla'], correct: 1 },
      { topic: 'Animals', value: 200, type: 'truefalse', text: 'A group of crows is called a murder.', correct: 'True' },
      { topic: 'Animals', value: 300, type: 'typed', text: 'What is the fastest land animal?', a: ['Cheetah'], note: 'It can reach about 110 km/h in short bursts.' },
      { topic: 'Space', value: 100, type: 'choice', text: 'Which planet is closest to the Sun?', a: ['Mercury', 'Venus', 'Earth', 'Mars'], correct: 1 },
      { topic: 'Space', value: 200, type: 'truefalse', text: 'The Sun is a star.', correct: 'True' },
      { topic: 'Space', value: 300, type: 'typed', text: 'What is the name of our galaxy?', a: ['Milky Way', 'The Milky Way'] },
      { topic: 'Food', value: 100, type: 'choice', text: 'Which fruit is dried to make raisins?', a: ['Grapes', 'Plums', 'Cherries', 'Figs'], correct: 1 },
      { topic: 'Food', value: 200, type: 'truefalse', text: 'Botanically, a tomato is a fruit.', correct: 'True', note: 'It grows from a flower and holds seeds.' },
      { topic: 'Food', value: 300, type: 'typed', text: 'Which country does pizza come from?', a: ['Italy'] }
    ]
  };
  const MODES = {
    quiz: [
      ['Solo', 'One player on this computer, with a timer and points. Good for practice.'],
      ['Group, one screen', 'Show it on a projector or TV. Teams answer out loud or on paper; after each reveal you tap who got it right.'],
      ['Live, on phones', 'Like Kahoot: everyone answers on their own phone. Double-click "Start live server" in the Trivia Studio folder first. Best for 10 or more people.'],
      ['Slideshow', 'Like a presentation: you read each question, then click to reveal the answer. No scores.'],
      ['Board game', 'Needs a Topic and a Value on every question and Game style set to Board game. The board game spreadsheet is set up for that.']
    ],
    board: [
      ['Board game', 'The one this sheet is made for. Teams pick a topic and a value, you read that square\'s question and reveal the answer, then tap the team that got it. Played squares grey out.'],
      ['Slideshow', 'Plays the same questions one after another like a presentation, with no board.'],
      ['Solo, Group, Live', 'Set Game style to Quiz on the Quiz tab to play the questions in order in these modes instead.']
    ]
  };
  function howToRows(kind) {
    const board = kind === 'board';
    const rows = [
      [{ v: board ? 'Trivia Studio: board game spreadsheet' : 'Trivia Studio: quiz spreadsheet', s: 3 }],
      [{ v: board
        ? 'Write a Jeopardy-style board here, then import it into Trivia Studio. Each row on the Questions tab is one square: a topic, a value and its question.'
        : 'Write your questions here, then import the file into Trivia Studio. Each row on the Questions tab becomes one question.', s: 7 }],
      [],
      [{ v: 'Steps', s: 4 }, { v: '', s: 4 }],
      [{ v: '1', s: 6 }, { v: 'Open the Quiz tab (at the bottom) and type your quiz title. Pick a theme if you like.', s: 7 }],
      [{ v: '2', s: 6 }, { v: board
        ? 'Open the Questions tab. Replace the example rows with your own: one row per square. Give each row a Topic and a Value; every Topic + Value pair is one square on the board.'
        : 'Open the Questions tab. Replace the example rows with your own questions, one per row, in the order you want to play them. Delete the rows you do not need.', s: 7 }],
      [{ v: '3', s: 6 }, { v: 'Pick a Type for each row and fill in the columns that type needs (see Question types below). Click a column\'s cell to see a hint.', s: 7 }],
      [{ v: '4', s: 6 }, { v: 'Save the file. Keep it as .xlsx. (CSV also works, but then only the Questions tab is saved.)', s: 7 }],
      [{ v: '5', s: 6 }, { v: 'Open Trivia Studio. On the My quizzes page click Import (or drop the file on the page) and choose this file.', s: 7 }],
      [{ v: '6', s: 6 }, { v: 'The quiz opens in your list. Check it in the editor, add pictures, pick a look in the Theme tab, then press Play and choose a mode.', s: 7 }],
      [],
      [{ v: 'Which mode to play', s: 4 }, { v: '', s: 4 }],
      ...MODES[kind].map(([m, t]) => [{ v: m, s: 6 }, { v: t, s: 7 }]),
      [],
      [{ v: 'Question types', s: 4 }, { v: 'What to fill in', s: 4 }],
      [{ v: TYPE_NAMES.choice, s: 6 }, { v: 'Question, Answer 1 to Answer 6 (at least 2), and Correct: the number of the right answer, like 2. More than one can be right: 1, 3.', s: 7 }],
      [{ v: TYPE_NAMES.truefalse, s: 6 }, { v: 'Question (a statement), and Correct: True or False. Leave the answer columns empty.', s: 7 }],
      [{ v: TYPE_NAMES.typed, s: 6 }, { v: 'Question, and in Answer 1 the answer players must type. Put other accepted spellings in Answer 2 to Answer 6. Capitals, accents and one small typo are forgiven.', s: 7 }],
      [{ v: TYPE_NAMES.slide, s: 6 }, { v: 'Question (the slide\'s title) and Fun fact (the text under it). Use it for a welcome, the rules or a break. ' + (board ? 'Info slides are not put on the board.' : 'No answers, no points.'), s: 7 }],
      [],
      [{ v: 'The columns', s: 4 }, { v: '', s: 4 }],
      ...ORDER[kind].map(k => [{ v: COLUMNS[k].label, s: 6 }, { v: COLUMNS[k].help, s: 7 }]),
      [],
      [{ v: 'Good to know', s: 4 }, { v: '', s: 4 }],
      [{ v: 'Pictures', s: 6 }, { v: 'Pictures cannot go inside the spreadsheet. Add them in the editor after importing (drop or paste a picture on the slide), or put a picture\'s web address in Picture link.', s: 7 }],
      [{ v: 'Lengths', s: 6 }, { v: 'Keep questions under about 120 characters and answers under about 40, so they fit on screen.', s: 7 }],
      [{ v: 'Column order', s: 6 }, { v: 'You can move columns around or delete ones you do not use; Trivia Studio finds them by their names in row 1. Keep the names as they are.', s: 7 }],
      [{ v: 'Problems', s: 6 }, { v: 'After importing, Trivia Studio lists any row it could not fully use (for example a missing right answer), so you can fix it in the editor.', s: 7 }]
    ];
    return rows;
  }
  function questionRows(kind) {
    const order = ORDER[kind];
    const head = order.map(k => ({ v: COLUMNS[k].label, s: 1 }));
    const body = EXAMPLES[kind].map(ex => order.map(k => {
      let v = '';
      if (k === 'type') v = TYPE_NAMES[ex.type];
      else if (/^a\d$/.test(k)) v = (ex.a || [])[Number(k[1]) - 1] || '';
      else if (ex[k] != null) v = ex[k];
      return { v, s: 2 };
    }));
    return [head, ...body];
  }
  function settingsRows(kind) {
    const vals = { title: kind === 'board' ? 'My board game' : 'My quiz', description: '', style: kind === 'board' ? 'Board game' : 'Quiz', theme: TS.PRESETS[0].name };
    return [
      [{ v: 'Setting', s: 1 }, { v: 'Your choice', s: 1 }, { v: 'What it does', s: 1 }],
      ...Object.keys(SETTINGS).map(k => [{ v: SETTINGS[k].label, s: 6 }, { v: vals[k], s: 2 }, { v: SETTINGS[k].help, s: 5 }])
    ];
  }

  TS.sheetTemplate = function (kind = 'quiz') {
    const order = ORDER[kind];
    const last = 400;
    const qValid = order.map((k, i) => {
      const c = COLUMNS[k], ref = `${colName(i)}2:${colName(i)}${last}`;
      return { sqref: ref, list: c.list, title: c.label, prompt: c.help };
    });
    const sRows = settingsRows(kind);
    const sValid = Object.keys(SETTINGS).map((k, i) => ({
      sqref: 'B' + (i + 2), list: k === 'theme' ? TS.PRESETS.map(p => p.name) : SETTINGS[k].list, title: SETTINGS[k].label, prompt: SETTINGS[k].help
    }));
    return xlsx([
      { name: 'How to use', cols: [22, 100], rows: howToRows(kind) },
      { name: 'Quiz', cols: [16, { w: 30, s: 2 }, 80], rows: sRows, freeze: 1, valid: sValid },
      { name: 'Questions', cols: order.map(k => ({ w: COLUMNS[k].width, s: 2 })), rows: questionRows(kind), freeze: 1, valid: qValid }
    ]);
  };
  TS.downloadSheetTemplate = function (kind = 'quiz') {
    const bytes = TS.sheetTemplate(kind);
    TS.download(kind === 'board' ? 'trivia-board-template.xlsx' : 'trivia-quiz-template.xlsx', bytes,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };

  /* ---------- Reading a filled-in sheet ---------- */
  TS.isSheetFile = f => /\.(xlsx|csv|tsv|txt)$/i.test(f.name) || /spreadsheetml|text\/csv/.test(f.type || '');
  // Returns { quiz (raw, before normalizeQuiz), issues: [text] }.
  TS.readSheetFile = async function (file) {
    let sheets;
    if (/\.xlsx$/i.test(file.name) || /spreadsheetml/.test(file.type || '')) {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('That file is not an .xlsx spreadsheet. In Excel, use Save As and pick "Excel Workbook (.xlsx)".');
      sheets = await readXlsx(buf);
    } else {
      sheets = [{ name: 'Questions', rows: parseCsv(await file.text()) }];
    }
    const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
    return sheetsToQuiz(sheets, title);
  };

  function sheetsToQuiz(sheets, fallbackTitle) {
    const issues = [];
    // Find the questions table: the sheet whose header row names a Question column.
    let qs = null, head = -1, map = null;
    const ordered = sheets.slice().sort((a, b) => (norm(b.name) === 'questions') - (norm(a.name) === 'questions'));
    for (const sh of ordered) {
      for (let r = 0; r < Math.min(sh.rows.length, 20) && !qs; r++) {
        const m = headerMap(sh.rows[r]);
        if (m.text != null && (m.type != null || m.a1 != null || m.correct != null)) { qs = sh; head = r; map = m; }
      }
      if (qs) break;
    }
    if (!qs) throw new Error('No Questions table found. Row 1 of the Questions tab needs the column names, like Type, Question, Answer 1 and Correct. Download a template to start from.');

    // Settings: label in the first column, value in the second, on any other tab except the directions.
    const set = {};
    for (const sh of sheets) {
      if (sh === qs || /howto|help|direction|instruction|readme/.test(norm(sh.name))) continue;
      for (const row of sh.rows) {
        const key = Object.keys(SETTINGS).find(k => SETTINGS[k].names.includes(norm(row[0])));
        if (key && String(row[1] || '').trim() && set[key] == null) set[key] = String(row[1]).trim();
      }
    }

    const rows = [];
    qs.rows.slice(head + 1).forEach((row, i) => {
      const n = head + i + 2; // the row number people see in the spreadsheet
      const get = k => (map[k] == null ? '' : String(row[map[k]] == null ? '' : row[map[k]]).trim());
      if (!row.some(c => String(c == null ? '' : c).trim())) return;
      const text = get('text');
      if (!text) { issues.push(`Row ${n} was skipped: it has no question.`); return; }
      rows.push({ n, get, text });
    });
    if (!rows.length) throw new Error('The Questions tab has no questions yet. Add at least one row under the column names.');

    const hasCells = rows.some(r => r.get('topic') && r.get('value'));
    const style = set.style ? (norm(set.style).includes('board') ? 'board' : 'quiz') : (hasCells ? 'board' : 'quiz');
    const questions = rows.map(r => rowToQuestion(r, issues));

    let board = null;
    if (style === 'board') {
      const L = TS.BOARD_LIMITS, cats = [], vals = new Set(), taken = new Set();
      rows.forEach(r => {
        const t = r.get('topic'), v = parseValue(r.get('value'));
        if (t && !cats.some(c => c.toLowerCase() === t.toLowerCase())) cats.push(t);
        if (v) vals.add(v);
      });
      const categories = cats.slice(0, L.maxCols).map(c => c.slice(0, 40));
      const values = [...vals].sort((a, b) => a - b).slice(0, L.maxRows);
      if (cats.length > L.maxCols) issues.push(`A board has at most ${L.maxCols} topics; questions under ${cats.slice(L.maxCols).join(', ')} are not on the board.`);
      if (vals.size > L.maxRows) issues.push(`A board has at most ${L.maxRows} values; the highest ones were left off.`);
      rows.forEach((r, i) => {
        const q = questions[i];
        if (q.type === 'slide') return;
        const t = r.get('topic'), v = parseValue(r.get('value'));
        if (!t || !v) { issues.push(`Row ${r.n} has no ${!t ? 'Topic' : 'Value'}, so it is not on the board.`); return; }
        const c = categories.findIndex(x => x.toLowerCase() === t.slice(0, 40).toLowerCase()), rr = values.indexOf(v);
        if (c < 0 || rr < 0) return;
        if (taken.has(c + ':' + rr)) { issues.push(`Row ${r.n}: ${t} ${v} already has a question, so this one is not on the board.`); return; }
        taken.add(c + ':' + rr);
        q.cell = { c, r: rr };
      });
      if (categories.length && values.length && taken.size) board = { categories, values };
      else issues.push('No question had both a Topic and a Value, so this was imported as a normal quiz.');
    }

    const preset = set.theme && TS.PRESETS.find(p => norm(p.name) === norm(set.theme) || p.id === norm(set.theme));
    if (set.theme && !preset) issues.push(`Theme "${set.theme}" is not one of the ready-made looks, so the default look was used.`);
    const quiz = {
      format: TS.FORMAT,
      title: (set.title || fallbackTitle || 'Imported quiz').slice(0, 120),
      description: set.description || '',
      theme: { preset: preset ? preset.id : TS.PRESETS[0].id },
      style: board ? 'board' : 'quiz',
      board,
      questions
    };
    const rowOf = t => { const m = /^Row (\d+)/.exec(t); return m ? Number(m[1]) : 1e9; };
    return { quiz, issues: issues.map((t, i) => [rowOf(t), i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]) };
  }

  function headerMap(row) {
    const m = {};
    (row || []).forEach((cell, i) => {
      const n = norm(cell);
      if (!n) return;
      for (const k in COLUMNS) if (m[k] == null && COLUMNS[k].names.includes(n)) { m[k] = i; break; }
    });
    return m;
  }
  function parseValue(s) { const v = Math.round(Number(String(s).replace(/[^0-9.]/g, ''))); return v >= 1 && v <= 100000 ? v : 0; }
  function typeOf(raw, answers, correct) {
    const t = norm(raw);
    if (/info|slide|intro|break/.test(t)) return 'slide';
    if (/true|false|tf|yesno/.test(t)) return 'truefalse';
    if (/type|typed|write|open|text/.test(t)) return 'typed';
    if (t) return 'choice';
    if (answers.length >= 2) return 'choice';
    if (truthOf(correct) != null && !answers.length) return 'truefalse';
    if (answers.length === 1 || correct) return 'typed';
    return 'choice';
  }
  function truthOf(s) {
    const t = norm(s);
    if (['true', 't', 'yes', 'y', 'right', 'correct', 'waar', 'vrai', 'verdadero'].includes(t)) return true;
    if (['false', 'f', 'no', 'n', 'wrong', 'incorrect', 'onwaar', 'faux', 'falso'].includes(t)) return false;
    return null;
  }
  function rowToQuestion(r, issues) {
    const answers = [1, 2, 3, 4, 5, 6].map(i => r.get('a' + i));
    const filled = answers.filter(Boolean);
    const correct = r.get('correct');
    const type = typeOf(r.get('type'), filled, correct);
    const q = { type, text: r.text.slice(0, 240) };
    const secs = Number(r.get('time'));
    if (secs > 0) q.time = TS.TIMES.reduce((best, t) => (Math.abs(t - secs) < Math.abs(best - secs) ? t : best), TS.TIMES[0]);
    const pts = norm(r.get('points'));
    q.points = type === 'slide' ? 'none' : /double|^2|x2/.test(pts) ? 'double' : /none|^0|zero|^no/.test(pts) ? 'none' : 'standard';
    const note = r.get('note');
    if (note) q.note = note.slice(0, 400);
    const img = r.get('image');
    if (/^https?:\/\/\S+$/i.test(img)) q.image = img;

    if (type === 'choice') {
      const list = answers.map(t => ({ text: t.slice(0, 120), correct: false }));
      while (list.length > 2 && !list[list.length - 1].text) list.pop();
      const whole = list.findIndex(a => a.text && a.text.toLowerCase() === correct.toLowerCase());
      if (whole >= 0) list[whole].correct = true;
      else correct.split(/[,;&+]|\band\b/i).map(s => s.trim()).filter(Boolean).forEach(tok => {
        let i = -1;
        if (/^\d+$/.test(tok)) i = Number(tok) - 1;
        else if (/^[a-f]$/i.test(tok)) i = tok.toLowerCase().charCodeAt(0) - 97;
        else i = list.findIndex(a => a.text.toLowerCase() === tok.toLowerCase());
        if (list[i] && list[i].text) list[i].correct = true;
      });
      q.answers = list;
      if (filled.length < 2) issues.push(`Row ${r.n}: a Multiple choice question needs at least 2 answers.`);
      else if (!list.some(a => a.correct)) issues.push(`Row ${r.n}: no right answer${correct ? ` matches "${correct}"` : ' is marked'}. In the editor, click the circle next to the right answer.`);
    } else if (type === 'truefalse') {
      let truth = truthOf(correct);
      if (truth == null && filled.length) truth = truthOf(filled[0]);
      q.answers = [{ text: 'True', correct: truth === true }, { text: 'False', correct: truth === false }];
      if (truth == null) issues.push(`Row ${r.n}: put True or False in the Correct column.`);
    } else if (type === 'typed') {
      const acc = [...filled];
      if (!acc.length && correct) acc.push(...correct.split(/[,;]/).map(s => s.trim()).filter(Boolean));
      q.accepted = acc.slice(0, TS.MAX_ANSWERS).map(a => a.slice(0, 80));
      if (!q.accepted.length) { q.accepted = ['']; issues.push(`Row ${r.n}: a Type answer question needs the answer in Answer 1.`); }
    }
    return q;
  }

  /* ---------- CSV ---------- */
  function parseCsv(text) {
    text = text.replace(/^﻿/, '');
    const first = (text.split(/\r?\n/).find(l => l.trim()) || '');
    const count = ch => first.split(ch).length - 1;
    const d = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"' && !cell) q = true;
      else if (c === d) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  /* ---------- .xlsx reading ---------- */
  async function readXlsx(buf) {
    const files = unzip(buf);
    const text = async name => {
      const f = files.get(name.replace(/^\//, ''));
      return f ? new TextDecoder().decode(await f()) : null;
    };
    const xml = s => new DOMParser().parseFromString(s, 'application/xml');
    const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));
    const wb = await text('xl/workbook.xml');
    if (!wb) throw new Error('That spreadsheet could not be read. Save it again as an Excel Workbook (.xlsx).');
    const rels = xml(await text('xl/_rels/workbook.xml.rels') || '<Relationships/>');
    const target = {};
    all(rels, 'Relationship').forEach(r => {
      const t = r.getAttribute('Target');
      target[r.getAttribute('Id')] = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    });
    const shared = [];
    const ss = await text('xl/sharedStrings.xml');
    if (ss) all(xml(ss), 'si').forEach(si => shared.push(all(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')));
    const out = [];
    for (const s of all(xml(wb), 'sheet')) {
      const rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id');
      const src = target[rid] && await text(target[rid]);
      if (!src) continue;
      const rows = [];
      all(xml(src), 'row').forEach((rowEl, ri) => {
        const rn = (Number(rowEl.getAttribute('r')) || ri + 1) - 1;
        const row = rows[rn] = [];
        let next = 0;
        all(rowEl, 'c').forEach(c => {
          const ref = c.getAttribute('r');
          const col = ref ? colIndex(ref) : next;
          next = col + 1;
          const t = c.getAttribute('t'), v = all(c, 'v')[0];
          let val = '';
          if (t === 's') val = shared[Number(v && v.textContent)] || '';
          else if (t === 'inlineStr') val = all(c, 't').map(x => x.textContent).join('');
          else if (t === 'b') val = v && v.textContent === '1' ? 'True' : 'False';
          else if (v) val = v.textContent;
          row[col] = val;
        });
      });
      for (let i = 0; i < rows.length; i++) rows[i] = Array.from(rows[i] || [], x => x == null ? '' : x);
      out.push({ name: s.getAttribute('name') || '', rows });
    }
    return out;
  }
  function colIndex(ref) {
    const letters = ref.match(/^[A-Z]+/i)[0].toUpperCase();
    let n = 0;
    for (const ch of letters) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  }
  function unzip(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('That spreadsheet file looks damaged.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = new Map();
    for (let n = 0; n < count && dv.getUint32(p, true) === 0x02014b50; n++) {
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true), extra = dv.getUint16(p + 30, true), comment = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const data = buf.subarray(start, start + size);
      files.set(name, () => (method === 0 ? Promise.resolve(data) : inflate(data)));
      p += 46 + nameLen + extra + comment;
    }
    return files;
  }
  async function inflate(data) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open .xlsx files. Use a recent Chrome, Edge or Firefox, or save the sheet as CSV.');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* ---------- .xlsx writing ---------- */
  function colName(i) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  // Cell styles (index = s): 0 plain, 1 header, 2 table cell, 3 title, 4 section heading, 5 grey note, 6 bold label, 7 wrapped text.
  const STYLES = HEAD + `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="6"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="18"/><color rgb="FF1D1A2F"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FF1D1A2F"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF625C78"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF1D1A2F"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6C4CFF"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFD23F"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9D2C3"/></left><right style="thin"><color rgb="FFD9D2C3"/></right><top style="thin"><color rgb="FFD9D2C3"/></top><bottom style="thin"><color rgb="FFD9D2C3"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  function sheetXml(sh, first) {
    const pane = sh.freeze ? `<pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : '';
    const cols = `<cols>${sh.cols.map((c, i) => { const w = typeof c === 'object' ? c.w : c, st = typeof c === 'object' && c.s ? ` style="${c.s}"` : ''; return `<col min="${i + 1}" max="${i + 1}" width="${w}"${st} customWidth="1"/>`; }).join('')}</cols>`;
    const rows = sh.rows.map((row, r) => {
      const cells = row.map((c, i) => {
        const cell = c && typeof c === 'object' ? c : { v: c };
        const ref = colName(i) + (r + 1), s = cell.s ? ` s="${cell.s}"` : '';
        if (cell.v === '' || cell.v == null) return s ? `<c r="${ref}"${s}/>` : '';
        if (typeof cell.v === 'number') return `<c r="${ref}"${s}><v>${cell.v}</v></c>`;
        return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(cell.v)}</t></is></c>`;
      }).join('');
      const ht = r === 0 && sh.freeze ? ' ht="24" customHeight="1"' : '';
      return `<row r="${r + 1}"${ht}>${cells}</row>`;
    }).join('');
    const valid = (sh.valid || []).map(v => {
      const clip = (s, n) => esc(String(s).slice(0, n));
      const common = `allowBlank="1" showInputMessage="1" promptTitle="${clip(v.title, 32)}" prompt="${clip(v.prompt, 255)}" sqref="${v.sqref}"`;
      return v.list
        ? `<dataValidation type="list" errorStyle="warning" showErrorMessage="1" errorTitle="Not in the list" error="Pick one from the list, or keep this if you are sure." ${common}><formula1>"${esc(v.list.join(','))}"</formula1></dataValidation>`
        : `<dataValidation ${common}/>`;
    }).join('');
    return HEAD + `<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ''}>${pane}</sheetView></sheetViews>` +
      `<sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${rows}</sheetData>` +
      (valid ? `<dataValidations count="${sh.valid.length}">${valid}</dataValidations>` : '') +
      '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
  }
  function xlsx(sheets) {
    const enc = s => new TextEncoder().encode(s);
    const files = [
      ['[Content_Types].xml', HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>'],
      ['_rels/.rels', HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', HEAD + `<workbook ${NS}><bookViews><workbookView activeTab="0"/></bookViews><sheets>` +
        sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', STYLES],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, i === 0)])
    ];
    return zip(files.map(([name, s]) => ({ name, data: enc(s) })));
  }

  let CRC;
  function crc32(d) {
    if (!CRC) CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    let c = 0xffffffff;
    for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // A zip with every file stored (no compression): small enough for a template, and simple.
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    const now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const local = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, size, 4], [22, size, 4], [26, name.length, 2], [28, 0, 2]]
        .forEach(([o, v, n]) => (n === 4 ? local.setUint32(o, v, true) : local.setUint16(o, v, true)));
      const cen = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, size, 4], [24, size, 4], [28, name.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, offset, 4]]
        .forEach(([o, v, n]) => (n === 4 ? cen.setUint32(o, v, true) : cen.setUint16(o, v, true)));
      parts.push(new Uint8Array(local.buffer), name, f.data);
      central.push(new Uint8Array(cen.buffer), name);
      offset += 30 + name.length + size;
    }
    const cenSize = central.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, cenSize, 4], [16, offset, 4], [20, 0, 2]]
      .forEach(([o, v, n]) => (n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true)));
    const all = [...parts, ...central, new Uint8Array(end.buffer)];
    const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
    let p = 0;
    for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }
})(window.TS);
