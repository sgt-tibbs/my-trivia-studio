/* Trivia Studio - the quiz data model and where quizzes are saved.
   The shape of a quiz is documented in ../../_shared/quiz-format.md: keep the two in step.
   Quizzes are saved in the browser (IndexedDB) automatically; Export writes a .trivia.json file.
   Import reads a .trivia.json file, or a filled-in spreadsheet through js/sheet.js. */
(function (TS) {
  'use strict';
  const { uid, clone } = TS;

  TS.FORMAT = 'trivia-studio/1';
  TS.POINTS = { standard: 1000, double: 2000, none: 0 };
  TS.TIMES = [5, 10, 20, 30, 45, 60, 90, 120];
  TS.MAX_ANSWERS = 6;
  TS.QTYPES = {
    choice: { label: 'Quiz', icon: 'list', desc: 'Pick the right answer(s)' },
    truefalse: { label: 'True or False', icon: 'toggle', desc: 'Two quick options' },
    typed: { label: 'Type answer', icon: 'keyboard', desc: 'Players type it in' },
    slide: { label: 'Info slide', icon: 'slides', desc: 'Text and image, no answer' }
  };
  TS.DEFAULT_SETTINGS = { speedBonus: true, shuffleQuestions: false, shuffleAnswers: false, sounds: true, leaderboard: true };

  /* ---------- Factories ---------- */
  TS.newQuestion = function (type = 'choice') {
    const q = { id: uid(), type, text: '', image: '', imageFit: 'contain', time: 20, points: 'standard', answers: [], accepted: [], note: '', cell: null };
    if (type === 'choice') q.answers = [0, 1, 2, 3].map(() => ({ text: '', correct: false }));
    if (type === 'truefalse') q.answers = [{ text: 'True', correct: true }, { text: 'False', correct: false }];
    if (type === 'typed') { q.accepted = ['']; q.time = 30; }
    if (type === 'slide') q.points = 'none';
    return q;
  };

  // Change a question's type in place, keeping whatever still makes sense.
  TS.convertQuestion = function (q, type) {
    if (q.type === type) return;
    const correctTexts = (q.answers || []).filter(a => a.correct && a.text.trim()).map(a => a.text);
    if (type === 'choice') {
      if (q.type === 'typed') q.answers = [...q.accepted.filter(Boolean).slice(0, 1).map(t => ({ text: t, correct: true }))];
      while (q.answers.length < 4) q.answers.push({ text: '', correct: false });
    }
    if (type === 'truefalse') {
      const trueCorrect = q.type === 'truefalse' ? q.answers[0].correct : !/^f/i.test(correctTexts[0] || 't');
      q.answers = [{ text: 'True', correct: trueCorrect }, { text: 'False', correct: !trueCorrect }];
    }
    if (type === 'typed') q.accepted = correctTexts.length ? correctTexts.slice(0, TS.MAX_ANSWERS) : (q.accepted && q.accepted.length ? q.accepted : ['']);
    if (type === 'slide') { q.points = 'none'; q.cell = null; }
    else if (q.type === 'slide' && q.points === 'none') q.points = 'standard';
    q.type = type;
  };

  TS.newQuiz = function (over = {}) {
    const now = Date.now();
    const preset = TS.PRESETS ? TS.PRESETS[0] : null;
    return Object.assign({
      format: TS.FORMAT, id: uid(), title: 'Untitled quiz', description: '',
      createdAt: now, updatedAt: now, style: 'quiz', board: null,
      theme: preset ? clone(preset.theme) : {},
      settings: clone(TS.DEFAULT_SETTINGS),
      questions: [TS.newQuestion('choice')]
    }, over);
  };

  /* ---------- Cleaning imported files ---------- */
  const str = (v, max) => String(v == null ? '' : v).slice(0, max);
  TS.normalizeQuiz = function (raw, { keepId = false } = {}) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.questions)) throw new Error('This file does not look like a Trivia Studio quiz.');
    const base = TS.newQuiz();
    const q = {
      format: TS.FORMAT,
      id: keepId && raw.id ? str(raw.id, 40) : base.id,
      title: str(raw.title || 'Imported quiz', 120),
      description: str(raw.description, 600),
      createdAt: Number(raw.createdAt) || base.createdAt,
      updatedAt: Number(raw.updatedAt) || base.updatedAt,
      theme: TS.normalizeTheme(raw.theme),
      settings: Object.assign(clone(TS.DEFAULT_SETTINGS), pickBools(raw.settings, TS.DEFAULT_SETTINGS)),
      style: raw.style === 'board' ? 'board' : 'quiz',
      board: normalizeBoard(raw.board),
      questions: raw.questions.map(normalizeQuestion)
    };
    if (!q.questions.length) q.questions.push(TS.newQuestion());
    if (q.style === 'board' && !q.board) q.board = TS.newBoard();
    TS.pruneCells(q);
    return q;
  };
  function normalizeBoard(b) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.categories) || !Array.isArray(b.values)) return null;
    const L = TS.BOARD_LIMITS;
    const categories = b.categories.slice(0, L.maxCols).map((c, i) => str(c, 40) || 'Topic ' + (i + 1));
    const values = b.values.slice(0, L.maxRows).map((v, i) => TS.clamp(Math.round(Number(v)) || (i + 1) * 100, 1, 100000));
    if (!categories.length || !values.length) return null;
    return { categories, values };
  }
  function pickBools(obj, keys) {
    const out = {};
    if (obj && typeof obj === 'object') for (const k in keys) if (typeof obj[k] === 'boolean') out[k] = obj[k];
    return out;
  }
  function normalizeQuestion(r) {
    r = r && typeof r === 'object' ? r : {};
    const type = TS.QTYPES[r.type] ? r.type : 'choice';
    const q = TS.newQuestion(type);
    q.text = str(r.text, 240);
    q.image = typeof r.image === 'string' && /^(data:image\/|https?:\/\/|blob:|\.{0,2}\/|[\w-]+\/)/.test(r.image) ? r.image : '';
    q.imageFit = r.imageFit === 'cover' ? 'cover' : 'contain';
    q.time = TS.TIMES.includes(Number(r.time)) ? Number(r.time) : q.time;
    q.points = r.points in TS.POINTS ? r.points : q.points;
    q.note = str(r.note, 400);
    if (type !== 'slide' && r.cell && Number.isInteger(r.cell.c) && Number.isInteger(r.cell.r)) q.cell = { c: r.cell.c, r: r.cell.r };
    if (type === 'choice' || type === 'truefalse') {
      const ans = Array.isArray(r.answers) ? r.answers : [];
      const max = type === 'truefalse' ? 2 : TS.MAX_ANSWERS;
      const list = ans.slice(0, max).map(a => ({ text: str(a && a.text, 120), correct: !!(a && a.correct) }));
      if (type === 'truefalse') {
        if (list.length === 2) q.answers = list;
      } else {
        while (list.length < 2) list.push({ text: '', correct: false });
        q.answers = list;
      }
    }
    if (type === 'typed') {
      const acc = Array.isArray(r.accepted) ? r.accepted.map(a => str(a, 80)).slice(0, TS.MAX_ANSWERS) : [];
      q.accepted = acc.length ? acc : [''];
    }
    return q;
  }

  /* ---------- Board games (Jeopardy-style): topics are columns, point values are rows ---------- */
  TS.BOARD_LIMITS = { maxCols: 8, maxRows: 8 };
  TS.newBoard = (cols = 5, rows = 5) => ({
    categories: Array.from({ length: cols }, (_, i) => 'Topic ' + (i + 1)),
    values: Array.from({ length: rows }, (_, i) => (i + 1) * 100)
  });
  TS.isBoard = quiz => !!(quiz && quiz.style === 'board' && quiz.board);
  TS.cellQuestion = (quiz, c, r) => quiz.questions.find(q => q.cell && q.cell.c === c && q.cell.r === r) || null;
  // The first free cell, filling each topic top to bottom, left to right.
  TS.firstFreeCell = function (quiz) {
    const b = quiz.board;
    for (let c = 0; c < b.categories.length; c++) for (let r = 0; r < b.values.length; r++) if (!TS.cellQuestion(quiz, c, r)) return { c, r };
    return null;
  };
  // Drop cells that fall outside the board or that two questions share; info slides never sit on a board.
  TS.pruneCells = function (quiz) {
    const seen = new Set();
    quiz.questions.forEach(q => {
      const c = q.cell;
      if (!c) return;
      const key = c.c + ':' + c.r;
      const ok = quiz.board && q.type !== 'slide' && c.c >= 0 && c.r >= 0 && c.c < quiz.board.categories.length && c.r < quiz.board.values.length && !seen.has(key);
      if (ok) seen.add(key); else q.cell = null;
    });
  };
  // Turn a quiz into a board, placing every question that is not on it yet (adds topics when needed).
  TS.makeBoard = function (quiz) {
    quiz.style = 'board';
    const loose = () => quiz.questions.filter(q => q.type !== 'slide' && !q.cell);
    if (!quiz.board) {
      const n = loose().length;
      quiz.board = TS.newBoard(TS.clamp(Math.ceil(n / 5), 3, TS.BOARD_LIMITS.maxCols), 5);
    }
    TS.pruneCells(quiz);
    for (const q of loose()) {
      let cell = TS.firstFreeCell(quiz);
      if (!cell && quiz.board.categories.length < TS.BOARD_LIMITS.maxCols) {
        quiz.board.categories.push('Topic ' + (quiz.board.categories.length + 1));
        cell = TS.firstFreeCell(quiz);
      }
      if (!cell) break;
      q.cell = cell;
    }
  };
  TS.cellLabel = (quiz, q) => (q.cell && quiz.board ? `${quiz.board.categories[q.cell.c] || 'Topic'} · ${quiz.board.values[q.cell.r]}` : '');

  /* ---------- What still needs fixing ---------- */
  TS.questionIssues = function (q) {
    const out = [];
    if (!q.text.trim()) out.push(q.type === 'slide' ? 'Add a title' : 'Type the question');
    if (q.type === 'choice') {
      const filled = q.answers.filter(a => a.text.trim());
      if (filled.length < 2) out.push('Add at least 2 answers');
      else if (!filled.some(a => a.correct)) out.push('Mark the correct answer (click the circle)');
    }
    if (q.type === 'truefalse' && !q.answers.some(a => a.correct)) out.push('Pick True or False as correct');
    if (q.type === 'typed' && !q.accepted.some(a => a.trim())) out.push('Add the accepted answer');
    return out;
  };

  /* ---------- Storage: IndexedDB, with localStorage as a fallback ---------- */
  const DB = 'trivia-studio', STORE = 'quizzes', LS_KEY = 'trivia-studio-quizzes';
  let dbPromise = null, useLS = false;

  function openDb() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('no indexedDB'));
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return dbPromise;
  }
  async function tx(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  const ls = {
    all() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; } },
    save(map) { localStorage.setItem(LS_KEY, JSON.stringify(map)); }
  };
  async function withFallback(idbFn, lsFn) {
    if (!useLS) {
      try { return await idbFn(); }
      catch (e) { console.warn('IndexedDB unavailable, using localStorage', e); useLS = true; }
    }
    return lsFn();
  }

  TS.store = {
    list: () => withFallback(() => tx('readonly', s => s.getAll()), () => Object.values(ls.all()))
      .then(arr => (arr || []).sort((a, b) => b.updatedAt - a.updatedAt)),
    get: id => withFallback(() => tx('readonly', s => s.get(id)), () => ls.all()[id]),
    put: quiz => withFallback(() => tx('readwrite', s => s.put(clone(quiz))), () => { const m = ls.all(); m[quiz.id] = clone(quiz); ls.save(m); }),
    remove: id => withFallback(() => tx('readwrite', s => s.delete(id)), () => { const m = ls.all(); delete m[id]; ls.save(m); })
  };

  /* ---------- Export / import ---------- */
  TS.exportQuiz = function (quiz) {
    const out = clone(quiz);
    delete out.id;
    TS.download(TS.slug(quiz.title) + '.trivia.json', JSON.stringify(out, null, 2));
  };
  // Returns { quiz, issues }: issues lists spreadsheet rows that could not be fully used (empty for .trivia.json).
  TS.importQuizFile = async function (file) {
    let raw, issues = [];
    if (TS.isSheetFile(file)) ({ quiz: raw, issues } = await TS.readSheetFile(file));
    else {
      try { raw = JSON.parse(await file.text()); } catch (e) { throw new Error('That file is not a quiz file. Import a .trivia.json quiz or a filled-in spreadsheet (.xlsx or .csv).'); }
    }
    const quiz = TS.normalizeQuiz(raw);
    quiz.updatedAt = Date.now();
    await TS.store.put(quiz);
    return { quiz, issues };
  };
})(window.TS);
