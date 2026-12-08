/* Trivia Studio - start-up and the "My quizzes" page.
   Routes: #/ shows the library, #/edit/<id> opens a quiz in the editor. The game opens on top of either. */
(function (TS) {
  'use strict';
  const { h, icon } = TS;
  const app = document.getElementById('app');
  let view = null;

  const brand = () => h('div', { class: 'brand' }, h('span', { class: 'logo' }, '?'), h('span', {}, 'Trivia ', h('b', {}, 'Studio')));

  /* ---------- Routing ---------- */
  async function route() {
    const m = location.hash.match(/^#\/edit\/(.+)$/);
    if (m) {
      const raw = await TS.store.get(decodeURIComponent(m[1]));
      if (raw) return openEditor(TS.normalizeQuiz(raw, { keepId: true }));
      TS.toast('That quiz could not be found.', { kind: 'error' });
      location.hash = '#/';
      return;
    }
    showLibrary();
  }
  const go = path => { if (location.hash === path) route(); else location.hash = path; };

  function closeEditor() { if (view === 'editor') TS.editor.close(); }

  function openEditor(quiz) {
    closeEditor();
    view = 'editor';
    app.innerHTML = '';
    const mount = h('div', { class: 'ed-mount' });
    app.append(mount);
    TS.editor.open(quiz, mount, {
      onExit: () => go('#/'),
      onOpen: id => go('#/edit/' + encodeURIComponent(id)),
      onPlay: (q, o) => TS.play.start(q, o)
    });
    document.title = quiz.title + ' · Trivia Studio';
  }

  /* ---------- Library ---------- */
  async function showLibrary() {
    closeEditor();
    view = 'library';
    document.title = 'Trivia Studio';
    const quizzes = await TS.store.list();
    app.innerHTML = '';
    const starter = (ic, title, text, onclick, cls = '') => h('button', { class: 'starter ' + cls, onclick }, h('span', { class: 'starter-ico' }, icon(ic)), h('b', {}, title), h('small', {}, text));
    app.append(h('div', { class: 'library' },
      h('header', { class: 'lib-top' }, brand(), h('div', { class: 'spacer' }),
        h('button', { class: 'btn ghost', onclick: showHelp }, icon('help'), h('span', { class: 'hide-sm' }, 'How it works')),
        h('button', { class: 'btn', 'data-tip': 'Download a spreadsheet to write your questions in', onclick: e => templateMenu(e.currentTarget) }, icon('sheet'), h('span', { class: 'hide-sm' }, 'Template')),
        h('button', { class: 'btn', 'data-tip': 'Open a quiz file or a filled-in spreadsheet', onclick: importFlow }, icon('upload'), h('span', { class: 'hide-sm' }, 'Import')),
        h('button', { class: 'btn primary', onclick: newQuiz }, icon('plus'), 'New quiz')),
      h('section', { class: 'lib-hero' },
        h('div', { class: 'hero-text' },
          h('h1', {}, 'Make your own ', h('span', { class: 'grad-text' }, 'quiz show'), '.'),
          h('p', {}, 'Write questions, add pictures, pick a look, then press Play. Everything saves by itself in this browser.')),
        h('div', { class: 'starters' },
          starter('plus', 'Blank quiz', 'Start from an empty page', newQuiz, 'primary'),
          starter('board', 'Board game', 'Topics and points, Jeopardy-style', e => boardMenu(e.currentTarget)),
          starter('sparkles', 'Sample quiz', 'Play or change a ready-made quiz', sampleQuiz),
          starter('upload', 'Import a file', 'A quiz file or a filled-in spreadsheet', importFlow))),
      h('section', { class: 'lib-list' },
        h('div', { class: 'lib-h' }, h('h2', {}, 'Your quizzes'), h('span', { class: 'count' }, quizzes.length)),
        quizzes.length
          ? h('div', { class: 'quiz-grid' }, quizzes.map(quizCard))
          : h('div', { class: 'lib-empty' }, icon('sparkles'), h('p', {}, 'No quizzes yet. Pick one of the options above to make your first.'))),
      h('footer', { class: 'lib-foot' }, 'Tip: prefer a spreadsheet? Click Template, write your questions in Excel, then drop the file anywhere on this page to import it.')));
  }

  function quizCard(raw) {
    let q;
    try { q = TS.normalizeQuiz(raw, { keepId: true }); } catch (e) { return null; }
    const firstImg = q.questions.find(x => x.image);
    const board = TS.isBoard(q);
    const info = board
      ? `Board · ${q.board.categories.length} topics × ${q.board.values.length} · edited ${TS.timeAgo(q.updatedAt)}`
      : `${q.questions.length} question${q.questions.length === 1 ? '' : 's'} · edited ${TS.timeAgo(q.updatedAt)}`;
    const open = () => go('#/edit/' + encodeURIComponent(q.id));
    const more = h('button', { class: 'btn icon ghost sm', 'aria-label': 'More actions', 'data-tip': 'More', onclick: e => { e.stopPropagation(); cardMenu(more, q); } }, icon('more'));
    return h('article', { class: 'quiz-card', tabindex: '0', onclick: open, onkeydown: e => { if (e.key === 'Enter') open(); } },
      h('div', { class: 'qc-cover', style: TS.themeVars(q.theme) },
        TS.backgroundLayer(q.theme, { patternScale: 0.6 }),
        board && h('span', { class: 'qc-badge' }, icon('board'), 'Board game'),
        h('div', { class: 'qc-in' },
          firstImg && h('img', { src: firstImg.image, alt: '' }),
          h('div', { class: 'qc-title' }, q.title)),
        h('div', { class: 'qc-hover' },
          h('button', { class: 'btn primary', onclick: e => { e.stopPropagation(); TS.play.start(q, {}); } }, icon('play'), 'Play'),
          h('button', { class: 'btn', onclick: e => { e.stopPropagation(); open(); } }, icon('edit'), 'Edit'))),
      h('div', { class: 'qc-info' },
        h('div', { class: 'qc-text' }, h('b', {}, q.title), h('small', {}, info)),
        more));
  }

  function cardMenu(anchor, q) {
    TS.menu(anchor, [
      { icon: 'play', label: 'Play', onClick: () => TS.play.start(q, {}) },
      { icon: 'edit', label: 'Edit', onClick: () => go('#/edit/' + encodeURIComponent(q.id)) },
      { icon: 'copy', label: 'Make a copy', onClick: async () => {
        const c = TS.clone(q); c.id = TS.uid(); c.title += ' (copy)'; c.createdAt = c.updatedAt = Date.now();
        await TS.store.put(c); showLibrary(); TS.toast('Copy made', { kind: 'ok' });
      } },
      { icon: 'download', label: 'Export file', desc: 'Backup or share', onClick: () => TS.exportQuiz(q) },
      { icon: 'trash', label: 'Delete', danger: true, onClick: async () => {
        if (!(await TS.confirm('Delete this quiz?', `"${q.title}" will be removed from this browser.`, { ok: 'Delete', danger: true }))) return;
        await TS.store.remove(q.id); showLibrary(); TS.toast('Quiz deleted');
      } }
    ]);
  }

  /* ---------- Creating quizzes ---------- */
  async function newQuiz() {
    const q = TS.newQuiz();
    await TS.store.put(q);
    go('#/edit/' + q.id);
  }
  async function sampleQuiz() {
    const q = TS.sampleQuiz();
    await TS.store.put(q);
    go('#/edit/' + q.id);
    TS.toast('Here is a sample quiz. Press Play to try it, or change anything you like.', { ms: 5000 });
  }
  function boardMenu(anchor) {
    TS.menu(anchor, [
      { icon: 'board', label: 'Empty board', desc: '4 topics × 5 values, ready to fill', onClick: async () => {
        const q = TS.blankBoard();
        await TS.store.put(q);
        go('#/edit/' + q.id);
        TS.toast('Click a square to write its question. Rename topics and values right on the board.', { ms: 6000 });
      } },
      { icon: 'sparkles', label: 'Sample board', desc: '4 topics × 3 values, already filled in', onClick: async () => {
        const q = TS.sampleBoard();
        await TS.store.put(q);
        go('#/edit/' + q.id);
        TS.toast('Here is a sample board. Press Play to try it, or change anything you like.', { ms: 5000 });
      } }
    ]);
  }
  function templateMenu(anchor) {
    TS.menu(anchor, [
      { icon: 'list', label: 'Quiz spreadsheet', desc: 'Questions in order: Solo, Group, Live or Slideshow', onClick: () => downloadTemplate('quiz') },
      { icon: 'board', label: 'Board game spreadsheet', desc: 'Topics and points, Jeopardy-style', onClick: () => downloadTemplate('board') }
    ]);
  }
  function downloadTemplate(kind) {
    TS.downloadSheetTemplate(kind);
    TS.toast('Template downloaded. Open it in Excel: the first tab explains how to fill it in. Then come back and click Import.', { kind: 'ok', ms: 7000 });
  }
  async function importFlow() {
    const f = await TS.pickFile('.json,.xlsx,.csv,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (f) importFile(f);
  }
  async function importFile(f) {
    try {
      importDone(await TS.importQuizFile(f));
    } catch (e) { TS.toast(e.message, { kind: 'error', ms: 7000 }); }
  }
  function importDone({ quiz: q, issues }) {
    if (view === 'library') showLibrary();
    const n = q.questions.length, what = TS.isBoard(q) ? 'board game' : 'quiz';
    if (!issues.length) {
      TS.toast(`Imported "${q.title}" (${n} question${n === 1 ? '' : 's'})`, { kind: 'ok', action: { label: 'Open', fn: () => go('#/edit/' + q.id) } });
      return;
    }
    TS.modal({
      title: `Imported "${q.title}"`,
      body: [
        h('p', { class: 'muted' }, `The ${what} has ${n} question${n === 1 ? '' : 's'}. A few rows need a look; you can fix them in the editor (they are marked with a warning sign):`),
        h('ul', { class: 'issue-list' }, issues.slice(0, 12).map(t => h('li', {}, t))),
        issues.length > 12 && h('p', { class: 'muted' }, `...and ${issues.length - 12} more.`)
      ],
      actions: [{ label: 'Later' }, { label: 'Open it', kind: 'primary', icon: 'edit', onClick: () => go('#/edit/' + q.id) }]
    });
  }

  /* ---------- Help and welcome ---------- */
  function steps() {
    const step = (n, ic, title, text) => h('div', { class: 'step' }, h('div', { class: 'step-n' }, icon(ic), h('span', {}, n)), h('b', {}, title), h('p', {}, text));
    return h('div', { class: 'steps' },
      step(1, 'edit', 'Write', 'Type a question on the slide, fill in the answers and click the circle on the right one. Add a picture by dropping or pasting it.'),
      step(2, 'palette', 'Style', 'Open the Theme tab: choose a ready-made look, or set your own background, font and colors.'),
      step(3, 'play', 'Play', 'Press Play and pick a mode: Solo, Group on one screen, Live on phones, Slideshow, or a Board game.'));
  }
  function showHelp() {
    TS.modal({
      title: 'How Trivia Studio works', wide: true,
      body: [steps(), h('div', { class: 'help-tips' },
        h('p', {}, h('b', {}, 'Saving: '), 'everything saves automatically in this browser. Use Export to keep a file backup or move a quiz to another computer.'),
        h('p', {}, h('b', {}, 'Spreadsheet: '), 'rather type questions in Excel? On the My quizzes page click Template, pick Quiz or Board game, fill it in (its first tab explains how and which mode to play), save it, then click Import.'),
        h('p', {}, h('b', {}, 'Group, one screen: '), 'show the game on a projector or shared screen. Players answer out loud or on paper, and after each reveal you tap who got it right.'),
        h('p', {}, h('b', {}, 'Live, on phones: '), 'like Kahoot. Double-click "Start live server" in the Trivia Studio folder, press Play, choose Live, and everyone joins on their phone with the address and PIN on screen. Phones must be on the same Wi-Fi as this computer.'),
        h('p', {}, h('b', {}, 'Slideshow: '), 'one question per slide, like a presentation. Read it out, then click Reveal answer. No scores.'),
        h('p', {}, h('b', {}, 'Board game: '), 'Jeopardy-style. Make a Board game from the home page (or switch Game style to Board), set your topics and point values, and put a question on each square. Squares grey out once played.'),
        h('p', {}, h('b', {}, 'Question types: '), 'Quiz (pick answers, more than one can be right), True or False, Type answer, and Info slides for intros and breaks.'))],
      actions: [{ label: 'Got it', kind: 'primary' }]
    });
  }
  function welcome() {
    TS.modal({
      title: 'Welcome to Trivia Studio', wide: true, cls: 'welcome',
      body: [h('p', { class: 'muted center' }, 'Build a quiz show in three steps. No account needed.'), steps()],
      actions: [
        { label: 'Start from scratch', onClick: newQuiz },
        { label: 'Try the sample quiz', kind: 'primary', icon: 'sparkles', onClick: sampleQuiz }
      ],
      onClose: () => { try { localStorage.setItem('ts-welcomed', '1'); } catch (e) { /* private mode */ } }
    });
  }

  /* ---------- Start-up ---------- */
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', () => { if (view === 'editor') TS.editor.flush(); });
  window.addEventListener('pagehide', () => { if (view === 'editor') TS.editor.flush(); });
  document.addEventListener('dragover', e => { if (view === 'library' && e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    if (view !== 'library') return;
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (!f) return;
    e.preventDefault();
    if (/\.json$/i.test(f.name) || f.type === 'application/json' || TS.isSheetFile(f)) importFile(f);
    else TS.toast('Drop a .trivia.json quiz file or a filled-in spreadsheet (.xlsx or .csv) to import it.', { kind: 'error' });
  });

  route().then(async () => {
    let seen = false;
    try { seen = !!localStorage.getItem('ts-welcomed'); } catch (e) { /* private mode */ }
    if (!seen && view === 'library' && !(await TS.store.list()).length) welcome();
  });
})(window.TS);
