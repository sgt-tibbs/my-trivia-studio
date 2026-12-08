/* Trivia Studio - the quiz editor.
   Layout: top bar | question list (left) | live slide you type into (centre) | settings tabs (right).
   Every change goes through changed(): it autosaves and records an undo step. */
(function (TS) {
  'use strict';
  const { h, icon } = TS;
  const E = TS.editor = {};

  let quiz = null, sel = 0, tab = 'question', root = null, opts = {}, view = 'question'; // view: 'board' or 'question' (board quizzes)
  let els = {}, dragFrom = null, resizeObs = null;
  let history = [], future = [], lastSnap = null, histDirty = false;
  const tabScroll = {};

  const TIPS = [
    'Tip: drag questions in the list on the left to change their order.',
    'Tip: paste an image straight onto a question with Ctrl+V.',
    'Tip: click the circle on an answer to mark it correct. You can mark more than one.',
    'Tip: try the Theme tab on the right, or hit "Surprise me" for a random look.',
    'Tip: press Ctrl+Enter to preview just this question.',
    'Tip: Ctrl+D duplicates a question, handy for questions with the same answers.'
  ];

  /* ---------- Open / close ---------- */
  E.open = function (q, mount, options) {
    quiz = q; root = mount; opts = options || {};
    sel = 0; tab = 'question'; view = TS.isBoard(q) ? 'board' : 'question';
    history = []; future = []; lastSnap = TS.clone(quiz); histDirty = false;
    render();
    document.addEventListener('keydown', onKey);
    document.addEventListener('paste', onPaste);
  };
  E.close = function () {
    if (!quiz) return;
    E.flush();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('paste', onPaste);
    if (resizeObs) resizeObs.disconnect();
    quiz = null;
  };
  E.flush = function () { if (!quiz) return; pushHistory(); if (els.dirty) save.flush(); };
  E.current = () => quiz;
  const cur = () => quiz.questions[sel];

  /* ---------- Save + undo ---------- */
  const save = TS.debounce(() => {
    if (!quiz) return;
    const q = quiz;
    els.dirty = false;
    TS.store.put(q).then(() => setSaved('saved')).catch(e => {
      setSaved('error');
      TS.toast('Could not save: ' + (e && e.message ? e.message : e) + '. Try smaller images.', { kind: 'error' });
    });
  }, 450);
  const histLater = TS.debounce(() => pushHistory(), 650);

  function changed({ now = false } = {}) {
    quiz.updatedAt = Date.now();
    els.dirty = true;
    setSaved('saving');
    save();
    histDirty = true;
    if (now) pushHistory(); else histLater();
  }
  function pushHistory() {
    histLater.cancel();
    if (!histDirty) return;
    histDirty = false;
    history.push(lastSnap);
    if (history.length > 80) history.shift();
    lastSnap = TS.clone(quiz);
    future = [];
    updateUndo();
  }
  function undo() {
    pushHistory();
    if (!history.length) { TS.toast('Nothing to undo'); return; }
    future.push(TS.clone(quiz));
    restore(history.pop());
  }
  function redo() {
    pushHistory();
    if (!future.length) return;
    history.push(TS.clone(quiz));
    restore(future.pop());
  }
  function restore(snap) {
    const id = quiz.id;
    for (const k of Object.keys(quiz)) delete quiz[k];
    Object.assign(quiz, TS.clone(snap), { id });
    lastSnap = TS.clone(quiz);
    sel = TS.clamp(sel, 0, quiz.questions.length - 1);
    quiz.updatedAt = Date.now();
    els.dirty = true; setSaved('saving'); save();
    els.title.value = quiz.title;
    renderRail(); renderStage(); renderInspector(); updateUndo();
  }
  function updateUndo() {
    if (!els.undo) return;
    els.undo.disabled = !history.length && !histDirty;
    els.redo.disabled = !future.length;
  }
  function setSaved(state) {
    if (!els.saved) return;
    els.saved.className = 'save-state ' + state;
    els.saved.textContent = state === 'saving' ? 'Saving…' : state === 'error' ? 'Not saved' : 'All changes saved';
  }

  /* ---------- Layout ---------- */
  function render() {
    root.innerHTML = '';
    els = {};
    els.title = h('input', {
      class: 'title-input', value: quiz.title, maxlength: 120, placeholder: 'Name your quiz', 'aria-label': 'Quiz title',
      oninput: e => { quiz.title = e.target.value; changed(); }
    });
    els.saved = h('span', { class: 'save-state saved' }, 'All changes saved');
    els.undo = h('button', { class: 'btn icon ghost', 'data-tip': 'Undo (Ctrl+Z)', 'aria-label': 'Undo', onclick: undo }, icon('undo'));
    els.redo = h('button', { class: 'btn icon ghost', 'data-tip': 'Redo (Ctrl+Y)', 'aria-label': 'Redo', onclick: redo }, icon('redo'));
    const top = h('header', { class: 'topbar' },
      h('button', { class: 'btn ghost', 'data-tip': 'Back to all your quizzes', onclick: () => opts.onExit && opts.onExit() }, icon('grid'), h('span', { class: 'hide-sm' }, 'My quizzes')),
      h('span', { class: 'logo sm' }, '?'),
      els.title, els.saved,
      h('div', { class: 'spacer' }),
      els.undo, els.redo,
      h('button', { class: 'btn', 'data-tip': 'Try just this question (Ctrl+Enter)', onclick: preview }, icon('eye'), h('span', { class: 'hide-sm' }, 'Preview')),
      h('button', { class: 'btn primary', 'data-tip': 'Play the whole quiz', onclick: play }, icon('play'), 'Play'));
    els.rail = h('aside', { class: 'rail' });
    els.stage = h('main', { class: 'stage' });
    els.insp = h('aside', { class: 'inspector' });
    root.append(h('div', { class: 'editor' }, top, h('div', { class: 'ed-main' }, els.rail, els.stage, els.insp)));

    // Drop an image file anywhere on the stage.
    els.stage.addEventListener('dragover', e => {
      if (dragFrom != null || !hasFile(e)) return;
      e.preventDefault(); els.stage.classList.add('drop-on');
    });
    els.stage.addEventListener('dragleave', e => { if (!els.stage.contains(e.relatedTarget)) els.stage.classList.remove('drop-on'); });
    els.stage.addEventListener('drop', e => {
      els.stage.classList.remove('drop-on');
      const f = e.dataTransfer && e.dataTransfer.files[0];
      if (!f) return;
      e.preventDefault();
      setImageFromFile(cur(), f);
    });
    if (window.ResizeObserver) {
      resizeObs = new ResizeObserver(() => TS.$$('.slide textarea', els.stage).forEach(autosize));
      resizeObs.observe(els.stage);
    }
    renderRail(); renderStage(); renderInspector(); updateUndo();
  }
  const hasFile = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

  /* ---------- Question list (left) ---------- */
  function renderRail() {
    const scroll = els.railList ? els.railList.scrollTop : 0;
    els.rail.innerHTML = '';
    els.railList = h('div', { class: 'rail-list' });
    quiz.questions.forEach((q, i) => els.railList.append(railCard(q, i)));
    const board = TS.isBoard(quiz);
    els.rail.append(
      h('div', { class: 'rail-head' }, h('span', {}, 'Questions'), h('span', { class: 'count' }, quiz.questions.length)),
      ...(board ? [h('button', { class: 'rail-board' + (view === 'board' ? ' on' : ''), onclick: () => showBoardView() },
        icon('board'), h('span', {}, h('b', {}, 'The board'), h('small', {}, `${quiz.board.categories.length} topics × ${quiz.board.values.length} rows`)))] : []),
      els.railList,
      h('div', { class: 'rail-foot' }, addButton()));
    els.railList.scrollTop = scroll;
  }
  const railCardSoon = TS.debounce(() => {
    if (!quiz || !els.railList) return;
    const old = els.railList.children[sel];
    if (old) old.replaceWith(railCard(cur(), sel));
  }, 120);

  function railCard(q, i) {
    const issues = TS.questionIssues(q);
    const type = TS.QTYPES[q.type];
    const board = TS.isBoard(quiz);
    const card = h('div', { class: 'rail-card' + (i === sel && !(board && view === 'board') ? ' on' : ''), draggable: board ? 'false' : 'true', onclick: () => select(i, true) },
      h('div', { class: 'rail-num' }, i + 1, h('span', { class: 'grip' }, icon('grip'))),
      h('div', { class: 'rail-body' },
        mini(q),
        h('div', { class: 'rail-meta' },
          icon(type.icon), board ? h('span', { class: q.cell ? '' : 'off-board' }, q.cell ? TS.cellLabel(quiz, q) : 'Not on the board') : h('span', {}, type.label),
          issues.length > 0 && h('span', { class: 'warn', 'data-tip': issues.join(' · ') }, icon('alert')))),
      h('div', { class: 'rail-actions' },
        h('button', { class: 'btn icon xs', 'data-tip': 'Duplicate', 'aria-label': 'Duplicate', onclick: e => { e.stopPropagation(); duplicate(i); } }, icon('copy')),
        h('button', { class: 'btn icon xs', 'data-tip': 'Delete', 'aria-label': 'Delete', onclick: e => { e.stopPropagation(); removeQ(i); } }, icon('trash'))));
    card.addEventListener('dragstart', e => {
      if (board) { e.preventDefault(); return; }
      dragFrom = i; card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(i));
    });
    card.addEventListener('dragend', () => { dragFrom = null; card.classList.remove('dragging'); clearDrop(); });
    card.addEventListener('dragover', e => {
      if (dragFrom == null) return;
      e.preventDefault();
      const r = card.getBoundingClientRect();
      clearDrop();
      card.classList.add(e.clientY > r.top + r.height / 2 ? 'drop-after' : 'drop-before');
    });
    card.addEventListener('drop', e => {
      if (dragFrom == null) return;
      e.preventDefault();
      const r = card.getBoundingClientRect();
      move(dragFrom, i + (e.clientY > r.top + r.height / 2 ? 1 : 0));
      dragFrom = null;
    });
    return card;
  }
  const clearDrop = () => TS.$$('.drop-before, .drop-after', els.rail).forEach(c => c.classList.remove('drop-before', 'drop-after'));

  function mini(q) {
    const t = quiz.theme;
    const m = h('div', { class: 'mini', style: { background: TS.baseBackground(t), color: t.text } });
    m.append(h('div', { class: 'mini-q' }, q.text || h('i', {}, q.type === 'slide' ? 'Untitled slide' : 'Empty question')));
    if (q.image) m.append(h('div', { class: 'mini-img', style: { backgroundImage: `url("${q.image.replace(/"/g, '%22')}")` } }));
    if (q.type === 'choice' || q.type === 'truefalse') {
      m.append(h('div', { class: 'mini-ans' }, q.answers.map((a, i) => h('span', { class: a.correct ? 'ok' : '', style: { background: t.answerColors[i % 6] } }))));
    } else if (q.type === 'typed') m.append(h('div', { class: 'mini-ans' }, h('span', { class: 'typed', style: { background: t.accent } })));
    return m;
  }

  function addButton() {
    const btn = h('button', { class: 'btn primary block', onclick: () => openAddMenu(btn) }, icon('plus'), 'Add question');
    return btn;
  }
  function openAddMenu(anchor) {
    const types = Object.entries(TS.QTYPES).filter(([type]) => !(TS.isBoard(quiz) && type === 'slide'));
    TS.menu(anchor, types.map(([type, v]) => ({ icon: v.icon, label: v.label, desc: v.desc, onClick: () => addQ(type) })), { place: 'top' });
  }

  /* ---------- Question actions ---------- */
  function select(i, fromRail) {
    if (fromRail && view === 'board') { view = 'question'; sel = TS.clamp(i, 0, quiz.questions.length - 1); renderRail(); renderStage(); renderInspector(); return; }
    if (i === sel || i < 0 || i >= quiz.questions.length) return;
    pushHistory();
    sel = i;
    Array.from(els.railList.children).forEach((c, j) => c.classList.toggle('on', j === sel));
    const card = els.railList.children[sel];
    if (card) card.scrollIntoView({ block: 'nearest' });
    renderStage(); renderInspector();
  }
  function addQ(type, cell) {
    const q = TS.newQuestion(type);
    const prev = cur();
    if (prev && type !== 'slide' && prev.type !== 'slide' && type !== 'typed') q.time = prev.time;
    if (TS.isBoard(quiz)) {
      q.cell = cell || TS.firstFreeCell(quiz);
      if (!q.cell) { TS.toast('The board is full. Add a topic or a row first.', { kind: 'error' }); showBoardView(); return; }
      quiz.questions.push(q);
      sortBoard();
      sel = quiz.questions.indexOf(q);
      view = 'question';
    } else {
      quiz.questions.splice(sel + 1, 0, q);
      sel += 1;
    }
    changed({ now: true });
    renderRail(); renderStage(); renderInspector();
    const card = els.railList.children[sel];
    if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    focusQuestion();
  }
  function duplicate(i) {
    const copy = TS.clone(quiz.questions[i]);
    copy.id = TS.uid();
    quiz.questions.splice(i + 1, 0, copy);
    let msg = 'Question duplicated';
    if (TS.isBoard(quiz) && copy.cell) {
      copy.cell = TS.firstFreeCell(quiz);
      msg = copy.cell ? 'Question duplicated into ' + TS.cellLabel(quiz, copy) : 'Question duplicated. The board is full, so it is not on the board.';
      sortBoard();
    }
    sel = quiz.questions.indexOf(copy);
    view = 'question';
    changed({ now: true });
    renderRail(); renderStage(); renderInspector();
    TS.toast(msg);
  }
  function removeQ(i) {
    quiz.questions.splice(i, 1);
    if (!quiz.questions.length) quiz.questions.push(TS.newQuestion());
    sel = TS.clamp(sel > i ? sel - 1 : sel, 0, quiz.questions.length - 1);
    changed({ now: true });
    renderRail(); renderStage(); renderInspector();
    TS.toast('Question deleted', { action: { label: 'Undo', fn: undo } });
  }
  function move(from, to) {
    clearDrop();
    if (to > from) to--;
    if (to === from) return;
    const [q] = quiz.questions.splice(from, 1);
    quiz.questions.splice(to, 0, q);
    sel = to;
    changed({ now: true });
    renderRail(); renderStage(); renderInspector();
  }
  function focusQuestion() {
    requestAnimationFrame(() => { const ta = TS.$('.s-question', els.stage); if (ta) ta.focus(); });
  }

  /* ---------- Images ---------- */
  async function chooseImage(q) {
    const f = await TS.pickFile('image/*');
    if (f) setImageFromFile(q, f);
  }
  async function setImageFromFile(q, file) {
    try {
      els.stage.classList.add('busy');
      q.image = await TS.readImageFile(file);
      changed({ now: true });
      refreshQuestion();
    } catch (e) {
      TS.toast(e.message, { kind: 'error' });
    } finally { els.stage.classList.remove('busy'); }
  }
  async function imageFromUrl(q) {
    const url = await TS.prompt('Use an image from the web', { label: 'Paste the image address (it should end in .jpg, .png, .gif …)', placeholder: 'https://…', ok: 'Use image' });
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) { TS.toast('That does not look like a web address.', { kind: 'error' }); return; }
    if (!(await TS.checkImageUrl(url))) { TS.toast('Could not load an image from that address.', { kind: 'error' }); return; }
    q.image = url;
    changed({ now: true });
    refreshQuestion();
    TS.toast('Linked images need internet when you play. Upload the file to keep it inside the quiz.');
  }
  function refreshQuestion() { renderStage(); renderInspector(); railCardSoon(); }

  /* ---------- The live slide (centre) ---------- */
  function autosize(ta) {
    ta.style.height = 'auto';
    ta.style.height = (ta.scrollHeight + ta.offsetHeight - ta.clientHeight) + 'px';
  }
  const lenClass = (el, text) => {
    const n = (text || '').length;
    el.classList.toggle('len-l', n > 70 && n <= 140);
    el.classList.toggle('len-xl', n > 140);
  };

  function renderStage() {
    if (TS.isBoard(quiz) && view === 'board') return renderBoardEditor();
    const q = cur();
    const t = quiz.theme;
    els.stage.innerHTML = '';
    if (TS.isBoard(quiz)) els.stage.append(stageTop());
    const slide = h('div', { class: 'slide editing', style: TS.themeVars(t) });
    slide.append(TS.backgroundLayer(t, { patternScale: 0.75 }));
    const c = h('div', { class: 's-content type-' + q.type });

    const qa = h('textarea', {
      class: 's-question card', rows: 1, maxlength: 240, value: q.text, 'aria-label': 'Question text',
      placeholder: q.type === 'slide' ? 'Type a title for this slide' : 'Click here and type your question…'
    });
    lenClass(qa, q.text);
    qa.addEventListener('input', () => { q.text = qa.value; lenClass(qa, q.text); autosize(qa); changed(); railCardSoon(); updateHint(); });
    qa.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const n = TS.$('.ans-input, .acc-input, .s-body', slide); if (n) n.focus(); }
    });
    c.append(qa);

    const mid = h('div', { class: 's-mid' });
    mid.append(q.type === 'slide' ? h('div') : badgeTime(q));
    mid.append(mediaEditor(q));
    mid.append(q.type === 'slide' ? h('div') : TS.isBoard(quiz) ? badgeCell(q) : badgePoints(q));
    c.append(mid);

    if (q.type === 'choice' || q.type === 'truefalse') c.append(answersEditor(q));
    else if (q.type === 'typed') c.append(typedEditor(q));
    else c.append(slideBodyEditor(q));

    slide.append(c);
    els.hint = h('div', { class: 'stage-hint' });
    els.stage.append(h('div', { class: 'stage-inner' }, slide), els.hint);
    updateHint();
    requestAnimationFrame(() => TS.$$('textarea', slide).forEach(autosize));
  }
  function updateHint() {
    if (!els.hint || !quiz) return;
    const issues = TS.questionIssues(cur());
    els.hint.className = 'stage-hint' + (issues.length ? ' warn' : '');
    els.hint.innerHTML = '';
    els.hint.append(icon(issues.length ? 'alert' : 'sparkles'), h('span', {}, issues.length ? 'To finish this question: ' + issues.join(' · ') : TIPS[sel % TIPS.length]));
  }

  function badgeTime(q) {
    return h('button', {
      class: 's-badge card', 'data-tip': 'Time limit. Click to change',
      onclick: () => { const i = TS.TIMES.indexOf(q.time); q.time = TS.TIMES[(i + 1) % TS.TIMES.length]; changed({ now: true }); renderStage(); renderInspector(); }
    }, icon('clock'), h('b', {}, q.time), h('small', {}, 'seconds'));
  }
  function badgeCell(q) {
    return h('button', { class: 's-badge card', 'data-tip': 'Where this question sits on the board. Click to see the board', onclick: () => showBoardView() },
      icon('board'), h('b', {}, q.cell ? quiz.board.values[q.cell.r] : '–'), h('small', {}, q.cell ? quiz.board.categories[q.cell.c] : 'not on the board'));
  }
  function badgePoints(q) {
    const order = ['standard', 'double', 'none'];
    return h('button', {
      class: 's-badge card', 'data-tip': 'Points. Click to change',
      onclick: () => { q.points = order[(order.indexOf(q.points) + 1) % order.length]; changed({ now: true }); renderStage(); renderInspector(); }
    }, icon('star'), h('b', {}, q.points === 'double' ? '×2' : TS.POINTS[q.points]), h('small', {}, q.points === 'double' ? 'double points' : 'points'));
  }

  function mediaEditor(q) {
    const box = h('div', { class: 's-media' });
    if (q.image) {
      box.classList.add('has-img', 'fit-' + q.imageFit);
      const img = h('img', { src: q.image, alt: '', draggable: 'false' });
      img.addEventListener('error', () => box.classList.add('broken'));
      box.append(img, h('div', { class: 'media-tools' },
        h('button', { class: 'mt-btn', onclick: () => chooseImage(q) }, icon('image'), 'Replace'),
        h('button', { class: 'mt-btn', onclick: () => { q.imageFit = q.imageFit === 'cover' ? 'contain' : 'cover'; changed({ now: true }); refreshQuestion(); } }, icon('expand'), q.imageFit === 'cover' ? 'Show whole image' : 'Fill the space'),
        h('button', { class: 'mt-btn danger', onclick: () => { q.image = ''; changed({ now: true }); refreshQuestion(); } }, icon('trash'), 'Remove')));
    } else {
      const dz = h('div', { class: 'dropzone', role: 'button', tabindex: '0', onclick: e => { if (!e.target.closest('.dz-link')) chooseImage(q); } },
        h('div', { class: 'dz-icon' }, icon('image')),
        h('b', {}, 'Add an image'),
        h('span', {}, 'Click to choose a file, drop one here, or paste with Ctrl+V'),
        h('button', { class: 'dz-link', onclick: () => imageFromUrl(q) }, icon('link'), 'Use an image link'));
      dz.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === dz) chooseImage(q); });
      box.append(dz);
    }
    return box;
  }

  function answersEditor(q) {
    const t = quiz.theme;
    const tf = q.type === 'truefalse';
    const n = q.answers.length;
    // The "add" tile only appears where it fills a gap (2x2 or 3x2); a 5th or 6th answer is also offered in the panel.
    const canAdd = !tf && (n < 4 || n === 5);
    const grid = h('div', { class: 's-answers' + (n + (canAdd ? 1 : 0) > 4 ? ' cols-3' : '') });
    const paint = () => q.answers.forEach((a, j) => {
      const tile = grid.children[j];
      tile.classList.toggle('correct', a.correct);
      const tick = tile.querySelector('.tick');
      tick.setAttribute('aria-pressed', String(a.correct));
      tick.setAttribute('data-tip', a.correct ? 'Correct answer (click to unmark)' : 'Click to mark as correct');
    });
    q.answers.forEach((a, i) => {
      const inp = h('input', {
        class: 'ans-input', value: a.text, maxlength: 120, 'aria-label': 'Answer ' + (i + 1),
        placeholder: tf ? '' : 'Answer ' + (i + 1) + (i >= 2 ? ' (optional)' : '')
      });
      inp.addEventListener('input', () => { a.text = inp.value; changed(); railCardSoon(); updateHint(); });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); const next = grid.querySelectorAll('.ans-input')[i + 1]; if (next) next.focus(); }
      });
      grid.append(h('div', { class: 's-answer', style: TS.answerStyle(t, i) },
        TS.shape(i), inp,
        h('button', {
          class: 'tick', 'aria-label': 'Mark answer ' + (i + 1) + ' correct',
          onclick: () => {
            if (tf) q.answers.forEach((x, j) => { x.correct = j === i; });
            else a.correct = !a.correct;
            TS.sound.play('pop');
            paint(); changed({ now: true }); railCardSoon(); updateHint();
          }
        }, icon('check')),
        !tf && n > 2 && h('button', {
          class: 'ans-del', 'data-tip': 'Remove this answer', 'aria-label': 'Remove answer ' + (i + 1),
          onclick: () => { q.answers.splice(i, 1); changed({ now: true }); renderStage(); railCardSoon(); }
        }, icon('x'))));
    });
    if (canAdd) grid.append(h('button', {
      class: 's-answer add', onclick: () => {
        q.answers.push({ text: '', correct: false });
        changed({ now: true }); renderStage(); railCardSoon();
        requestAnimationFrame(() => { const all = TS.$$('.ans-input', els.stage); if (all.length) all[all.length - 1].focus(); });
      }
    }, icon('plus'), 'Add answer'));
    paint();
    return grid;
  }

  function typedEditor(q) {
    const list = h('div', { class: 'acc-list' });
    q.accepted.forEach((v, i) => {
      const inp = h('input', { class: 'acc-input', value: v, maxlength: 80, placeholder: i === 0 ? 'The answer' : 'Another accepted spelling', 'aria-label': 'Accepted answer ' + (i + 1) });
      inp.addEventListener('input', () => { q.accepted[i] = inp.value; changed(); railCardSoon(); updateHint(); });
      list.append(h('span', { class: 'acc-pill' }, inp,
        q.accepted.length > 1 && h('button', { class: 'acc-del', 'aria-label': 'Remove', onclick: () => { q.accepted.splice(i, 1); changed({ now: true }); renderStage(); } }, icon('x'))));
    });
    if (q.accepted.length < TS.MAX_ANSWERS) list.append(h('button', {
      class: 'acc-add', onclick: () => {
        q.accepted.push(''); changed({ now: true }); renderStage();
        requestAnimationFrame(() => { const all = TS.$$('.acc-input', els.stage); all[all.length - 1].focus(); });
      }
    }, icon('plus'), 'Add another spelling'));
    return h('div', { class: 's-typed card' },
      h('div', { class: 'typed-label' }, icon('keyboard'), 'Players type their answer. Any of these count as correct (capitals and small typos are forgiven):'),
      list);
  }

  function slideBodyEditor(q) {
    const ta = h('textarea', { class: 's-body card', rows: 2, maxlength: 400, value: q.note, placeholder: 'Add a short message for this slide (optional)', 'aria-label': 'Slide text' });
    ta.addEventListener('input', () => { q.note = ta.value; autosize(ta); changed(); });
    return ta;
  }

  /* ---------- Settings panel (right) ---------- */
  function renderInspector() {
    if (els.inspBody) tabScroll[els.inspTab] = els.inspBody.scrollTop;
    els.insp.innerHTML = '';
    const tabs = h('div', { class: 'tabs', role: 'tablist' },
      [view === 'board' ? ['question', 'Board', 'board'] : ['question', 'Question', 'edit'], ['theme', 'Theme', 'palette'], ['game', 'Game', 'sliders']].map(([id, label, ic]) =>
        h('button', { class: 'tab' + (tab === id ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; renderInspector(); } }, icon(ic), label)));
    const body = h('div', { class: 'insp-body' });
    if (tab === 'question') (view === 'board' ? boardPanel : questionPanel)(body);
    else if (tab === 'theme') themePanel(body);
    else gamePanel(body);
    els.insp.append(tabs, body);
    els.inspBody = body; els.inspTab = tab;
    body.scrollTop = tabScroll[tab] || 0;
  }

  // Small building blocks for the panel.
  const section = (title, ...kids) => h('section', { class: 'panel' }, title && h('h4', {}, title), ...kids);
  const field = (label, control, hint) => h('div', { class: 'field' }, label && h('div', { class: 'field-label' }, label), control, hint && h('div', { class: 'hint' }, hint));
  const seg = (options, value, onPick) => h('div', { class: 'seg' }, options.map(([v, label, ic]) =>
    h('button', { class: v === value ? 'on' : '', onclick: () => onPick(v) }, ic && icon(ic), label)));
  function toggle(label, checked, onChange, hint) {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = checked;
    inp.addEventListener('change', () => onChange(inp.checked));
    return h('label', { class: 'toggle-row' }, h('div', {}, h('div', { class: 't-label' }, label), hint && h('div', { class: 'hint' }, hint)), h('span', { class: 'switch' }, inp, h('i')));
  }
  function colorInput(value, onInput, tip) {
    const inp = h('input', { type: 'color', class: 'color', 'data-tip': tip || 'Pick a color', 'aria-label': tip || 'Color' });
    inp.value = value;
    inp.addEventListener('input', () => onInput(inp.value));
    inp.addEventListener('change', () => pushHistory());
    return inp;
  }
  function range(min, max, step, value, onInput, fmt) {
    const out = h('span', { class: 'range-val' }, fmt(value));
    const inp = h('input', { type: 'range', min, max, step });
    inp.value = value;
    inp.addEventListener('input', () => { const v = Number(inp.value); out.textContent = fmt(v); onInput(v); });
    inp.addEventListener('change', () => pushHistory());
    return h('div', { class: 'range-row' }, inp, out);
  }
  const imgThumb = src => h('div', { class: 'thumb', style: { backgroundImage: `url("${src.replace(/"/g, '%22')}")` } });

  function questionPanel(body) {
    const q = cur();
    const re = () => { changed({ now: true }); renderStage(); renderInspector(); railCardSoon(); };
    body.append(section('Question type',
      h('div', { class: 'type-grid' }, Object.entries(TS.QTYPES).filter(([k]) => !(TS.isBoard(quiz) && k === 'slide')).map(([k, v]) =>
        h('button', { class: 'type-card' + (q.type === k ? ' on' : ''), onclick: () => { if (q.type !== k) { TS.convertQuestion(q, k); re(); } } },
          icon(v.icon), h('b', {}, v.label), h('small', {}, v.desc))))));

    if (q.type === 'choice') {
      body.append(section('Answers',
        h('div', { class: 'chips' }, [2, 3, 4, 5, 6].map(n => h('button', {
          class: 'chip' + (q.answers.length === n ? ' on' : ''),
          onclick: () => {
            while (q.answers.length < n) q.answers.push({ text: '', correct: false });
            q.answers.length = n;
            re();
          }
        }, n + ' answers'))),
        h('div', { class: 'hint' }, 'Click the circle on an answer to mark it correct. More than one answer can be correct.')));
    }

    if (q.type !== 'slide') {
      body.append(section('Time limit',
        h('div', { class: 'chips' }, TS.TIMES.map(s => h('button', { class: 'chip' + (q.time === s ? ' on' : ''), onclick: () => { q.time = s; re(); } }, s + 's'))),
        h('button', {
          class: 'btn ghost sm', onclick: () => {
            quiz.questions.forEach(x => { if (x.type !== 'slide') x.time = q.time; });
            changed({ now: true }); TS.toast(`Every question now has ${q.time} seconds`);
          }
        }, icon('copy'), 'Use this time for every question')));
      if (TS.isBoard(quiz)) body.append(cellSection(q));
      else body.append(section('Points',
        seg([['standard', 'Standard'], ['double', 'Double'], ['none', 'No points']], q.points, v => { q.points = v; re(); }),
        h('div', { class: 'hint' }, q.points === 'double' ? 'Worth 2000 points. Great for a final question.' : q.points === 'none' ? 'For warm-up questions: nobody scores.' : 'Worth up to 1000 points.')));
    }

    body.append(section('Image', q.image
      ? h('div', {},
        h('div', { class: 'img-row' }, imgThumb(q.image), h('div', { class: 'col' },
          h('button', { class: 'btn sm', onclick: () => chooseImage(q) }, icon('upload'), 'Replace'),
          h('button', { class: 'btn sm danger-ghost', onclick: () => { q.image = ''; re(); } }, icon('trash'), 'Remove'))),
        field('How it fits', seg([['contain', 'Show whole image'], ['cover', 'Fill the space']], q.imageFit, v => { q.imageFit = v; re(); })))
      : h('div', {},
        h('div', { class: 'row' },
          h('button', { class: 'btn sm', onclick: () => chooseImage(q) }, icon('upload'), 'Upload image'),
          h('button', { class: 'btn sm', onclick: () => imageFromUrl(q) }, icon('link'), 'Use a link')),
        h('div', { class: 'hint' }, 'You can also drop an image onto the slide or paste one with Ctrl+V.'))));

    if (q.type !== 'slide') {
      const note = h('textarea', { class: 'input', rows: 3, maxlength: 400, value: q.note, placeholder: 'e.g. Octopuses also have blue blood!' });
      note.addEventListener('input', () => { q.note = note.value; changed(); });
      body.append(section('Fun fact', field(null, note, 'Shown after the answer is revealed. Optional.')));
    }

    body.append(section('This question', h('div', { class: 'row' },
      h('button', { class: 'btn sm', onclick: () => duplicate(sel) }, icon('copy'), 'Duplicate'),
      h('button', { class: 'btn sm danger-ghost', onclick: () => removeQ(sel) }, icon('trash'), 'Delete'))));
  }

  function themePanel(body) {
    const t = quiz.theme;
    const bg = t.bg;
    // live: redraw the slide only (keeps the colour picker open); full: redraw the panel too
    const live = () => { t.preset = 'custom'; changed(); renderStage(); railSoon(); };
    const full = () => { changed({ now: true }); renderStage(); renderRail(); renderInspector(); };
    const railSoon = TS.debounce(renderRail, 200);

    body.append(section('Theme',
      h('div', { class: 'preset-grid' }, TS.PRESETS.map(p => h('button', {
        class: 'preset' + (t.preset === p.id ? ' on' : ''), style: { background: TS.baseBackground(p.theme), color: p.theme.text },
        onclick: () => { TS.applyPreset(quiz, p.id); full(); }
      },
        h('span', { class: 'preset-aa', style: { fontFamily: TS.font(p.theme.font).stack } }, 'Aa'),
        h('span', { class: 'preset-dots' }, p.theme.answerColors.slice(0, 4).map(c => h('i', { style: { background: c } }))),
        h('span', { class: 'preset-name' }, p.name)))),
      h('button', { class: 'btn block', onclick: () => { quiz.theme = TS.randomTheme(); full(); } }, icon('dice'), 'Surprise me')));

    const bgControls = h('div', {});
    if (bg.type === 'gradient') {
      bgControls.append(
        h('div', { class: 'row' },
          colorInput(bg.colors[0], v => { bg.colors[0] = v; live(); }, 'First color'),
          h('button', { class: 'btn icon sm', 'data-tip': 'Swap colors', onclick: () => { bg.colors.reverse(); t.preset = 'custom'; full(); } }, icon('shuffle')),
          colorInput(bg.colors[1], v => { bg.colors[1] = v; live(); }, 'Second color'),
          h('div', { class: 'grad-preview', style: { background: TS.baseBackground(t) } })),
        field('Direction', range(0, 360, 5, bg.angle, v => { bg.angle = v; live(); }, v => v + '°')),
        h('div', { class: 'swatches' }, TS.GRADIENTS.map(g => h('button', {
          class: 'swatch', style: { background: `linear-gradient(135deg, ${g[0]}, ${g[1]})` }, 'aria-label': 'Gradient',
          onclick: () => { bg.colors = g.slice(); t.preset = 'custom'; full(); }
        }))));
    } else if (bg.type === 'solid') {
      bgControls.append(
        h('div', { class: 'row' }, colorInput(bg.color, v => { bg.color = v; live(); }, 'Background color'), h('span', { class: 'hint' }, 'Pick any color, or a swatch below')),
        h('div', { class: 'swatches' }, TS.SOLIDS.map(c => h('button', {
          class: 'swatch', style: { background: c }, 'aria-label': c,
          onclick: () => { bg.color = c; t.text = TS.luminance(c) > 0.5 ? '#1b1530' : '#ffffff'; t.preset = 'custom'; full(); }
        }))));
    } else {
      bgControls.append(bg.image
        ? h('div', { class: 'img-row' }, imgThumb(bg.image), h('div', { class: 'col' },
          h('button', { class: 'btn sm', onclick: () => pickBgImage() }, icon('upload'), 'Replace'),
          h('button', { class: 'btn sm danger-ghost', onclick: () => { bg.image = ''; full(); } }, icon('trash'), 'Remove')))
        : h('div', { class: 'row' },
          h('button', { class: 'btn sm primary', onclick: () => pickBgImage() }, icon('upload'), 'Upload background'),
          h('button', { class: 'btn sm', onclick: () => pickBgUrl() }, icon('link'), 'Use a link')),
        field('Darken', range(0, 0.8, 0.05, bg.dim, v => { bg.dim = v; live(); }, v => Math.round(v * 100) + '%'), 'Darker backgrounds make text easier to read.'),
        field('Blur', range(0, 12, 1, bg.blur, v => { bg.blur = v; live(); }, v => v + 'px')));
    }
    body.append(section('Background',
      seg([['gradient', 'Gradient'], ['solid', 'Color'], ['image', 'Image']], bg.type, v => { bg.type = v; t.preset = 'custom'; full(); }),
      bgControls,
      field('Pattern', h('div', { class: 'pattern-grid' }, TS.PATTERNS.map(p => {
        const pat = TS.patternStyle(p.id, t, 0.6);
        return h('button', {
          class: 'pat' + (bg.pattern === p.id ? ' on' : ''), 'data-tip': p.name, 'aria-label': p.name, style: { background: TS.baseBackground(t) },
          onclick: () => { bg.pattern = p.id; t.preset = 'custom'; full(); }
        }, pat ? h('span', { class: 'pat-layer', style: pat }) : h('span', { class: 'pat-none' }, icon('x')));
      }))),
      toggle('Floating shapes', bg.animated, v => { bg.animated = v; t.preset = 'custom'; full(); }, 'Flat circles that drift slowly behind the slide')));

    body.append(section('Font', h('div', { class: 'font-list' }, TS.FONTS.map(f => h('button', {
      class: 'font-opt' + (t.font === f.name ? ' on' : ''), style: { fontFamily: f.stack },
      onclick: () => { t.font = f.name; t.preset = 'custom'; full(); }
    }, h('span', { style: { fontSize: (15 * f.scale) + 'px' } }, f.name), t.font === f.name && icon('check'))))));

    body.append(section('Colors',
      field('Text', h('div', { class: 'row' },
        h('button', { class: 'swatch lg' + (t.text === '#ffffff' ? ' on' : ''), style: { background: '#ffffff' }, 'data-tip': 'White text', onclick: () => { t.text = '#ffffff'; t.preset = 'custom'; full(); } }),
        h('button', { class: 'swatch lg' + (t.text === '#1b1530' ? ' on' : ''), style: { background: '#1b1530' }, 'data-tip': 'Dark text', onclick: () => { t.text = '#1b1530'; t.preset = 'custom'; full(); } }),
        colorInput(t.text, v => { t.text = v; live(); }, 'Any text color')), 'Use dark text on light backgrounds.'),
      field('Accent', h('div', { class: 'row' }, colorInput(t.accent, v => { t.accent = v; live(); }, 'Accent color'), h('span', { class: 'hint' }, 'The timer and highlights'))),
      field('Answer colors', h('div', {},
        h('div', { class: 'row' }, t.answerColors.map((c, i) => colorInput(c, v => { t.answerColors[i] = v; live(); }, 'Answer ' + (i + 1)))),
        h('div', { class: 'palette-row' }, TS.PALETTES.map(p => h('button', {
          class: 'palette', 'data-tip': p.name + ' palette', 'aria-label': p.name,
          onclick: () => { t.answerColors = p.colors.slice(); t.preset = 'custom'; full(); }
        }, p.colors.slice(0, 4).map(c => h('i', { style: { background: c } })))))))));

    body.append(section('Boxes',
      field('Style', seg([['solid', 'White'], ['glass', 'Tinted'], ['outline', 'Outline']], t.card, v => { t.card = v; t.preset = 'custom'; full(); })),
      field('Rounded corners', range(0, 40, 1, t.radius, v => { t.radius = v; live(); }, v => (v === 0 ? 'square' : v)))));

    async function pickBgImage() {
      const f = await TS.pickFile('image/*');
      if (!f) return;
      try { bg.image = await TS.readImageFile(f, 2000); bg.type = 'image'; t.preset = 'custom'; full(); }
      catch (e) { TS.toast(e.message, { kind: 'error' }); }
    }
    async function pickBgUrl() {
      const url = await TS.prompt('Background from the web', { label: 'Paste the image address', placeholder: 'https://…', ok: 'Use image' });
      if (!url) return;
      if (!(await TS.checkImageUrl(url))) { TS.toast('Could not load an image from that address.', { kind: 'error' }); return; }
      bg.image = url; bg.type = 'image'; t.preset = 'custom'; full();
    }
  }

  function gamePanel(body) {
    const s = quiz.settings;
    const title = h('input', { class: 'input', value: quiz.title, maxlength: 120 });
    title.addEventListener('input', () => { quiz.title = title.value; els.title.value = title.value; changed(); });
    const desc = h('textarea', { class: 'input', rows: 3, maxlength: 600, value: quiz.description, placeholder: 'What is this quiz about?' });
    desc.addEventListener('input', () => { quiz.description = desc.value; changed(); });
    const set = k => v => { s[k] = v; changed({ now: true }); };

    const board = TS.isBoard(quiz);
    body.append(
      section('Game style',
        h('div', { class: 'style-pick' },
          h('button', { class: 'style-opt' + (board ? '' : ' on'), onclick: () => setStyle('quiz') }, icon('list'), h('b', {}, 'Quiz'), h('small', {}, 'Questions one after another')),
          h('button', { class: 'style-opt' + (board ? ' on' : ''), onclick: () => setStyle('board') }, icon('board'), h('b', {}, 'Board'), h('small', {}, 'Jeopardy-style topics and points'))),
        h('div', { class: 'hint' }, board ? 'Teams pick a topic and a points value; used squares grey out. Change topics and points on the board (left list, "The board").'
          : 'Play it Solo, as a Group on one screen, Live on phones, or as a Slideshow.')),
      section('About this quiz', field('Title', title), field('Description', desc, 'Shown on the start screen.')),
      section('Gameplay',
        toggle('Speed bonus', s.speedBonus, set('speedBonus'), 'Faster answers score more (solo play)'),
        toggle('Shuffle question order', s.shuffleQuestions, set('shuffleQuestions')),
        toggle('Shuffle answer order', s.shuffleAnswers, set('shuffleAnswers')),
        toggle('Sound effects', s.sounds, set('sounds')),
        toggle('Leaderboard between questions', s.leaderboard, set('leaderboard'), 'Group play, with 2 or more players')),
      section('Save and share',
        h('div', { class: 'col' },
          h('button', { class: 'btn', onclick: () => { E.flush(); TS.exportQuiz(quiz); TS.toast('Quiz file downloaded', { kind: 'ok' }); } }, icon('download'), 'Export quiz file'),
          h('button', { class: 'btn', onclick: duplicateQuiz }, icon('copy'), 'Make a copy of this quiz')),
        h('div', { class: 'hint' }, 'Your work saves by itself in this browser. Export a file to keep a backup or to open the quiz on another computer (use Import on the My quizzes page).')),
      section('Keyboard shortcuts', h('div', { class: 'keys' },
        [['Ctrl + Z / Ctrl + Y', 'Undo / redo'], ['Ctrl + D', 'Duplicate question'], ['Ctrl + Enter', 'Preview question'], ['↑ / ↓', 'Previous / next question'], ['Ctrl + V', 'Paste an image'], ['Delete', 'Delete question']]
          .map(([k, v]) => h('div', { class: 'key-row' }, h('kbd', {}, k), h('span', {}, v))))),
      section('Danger zone', h('button', { class: 'btn danger-ghost', onclick: deleteQuiz }, icon('trash'), 'Delete this quiz')));
  }

  async function duplicateQuiz() {
    E.flush();
    const copy = TS.clone(quiz);
    copy.id = TS.uid(); copy.title = quiz.title + ' (copy)'; copy.createdAt = copy.updatedAt = Date.now();
    await TS.store.put(copy);
    TS.toast('Copy saved', { kind: 'ok', action: { label: 'Open it', fn: () => opts.onOpen && opts.onOpen(copy.id) } });
  }
  async function deleteQuiz() {
    if (!(await TS.confirm('Delete this quiz?', `"${quiz.title}" will be removed from this browser. Export it first if you want a backup.`, { ok: 'Delete', danger: true }))) return;
    const id = quiz.id;
    save.cancel(); els.dirty = false; histDirty = false;
    await TS.store.remove(id);
    TS.toast('Quiz deleted');
    if (opts.onExit) opts.onExit();
  }

  /* ---------- Board games ---------- */
  function setStyle(style) {
    if (style === (TS.isBoard(quiz) ? 'board' : 'quiz')) return;
    if (style === 'board') {
      const fresh = !quiz.board;
      TS.makeBoard(quiz);
      sortBoard();
      view = 'board';
      const loose = quiz.questions.filter(q => !q.cell).length;
      TS.toast(fresh ? 'Your questions are on a board now. Rename the topics and move questions as you like.' : 'Back to the board.', { ms: 5000 });
      if (loose) TS.toast(`${loose} question${loose === 1 ? ' is' : 's are'} not on the board (info slides never are). ${loose === 1 ? 'It is' : 'They are'} kept, at the end of the list.`, { ms: 6000 });
    } else {
      quiz.style = 'quiz';
      view = 'question';
      TS.toast('Back to a normal quiz. The board is remembered if you switch again.');
    }
    sel = TS.clamp(sel, 0, quiz.questions.length - 1);
    changed({ now: true });
    renderRail(); renderStage(); renderInspector();
  }
  // Keep board questions in board order (topic by topic, top to bottom); questions off the board go last.
  function sortBoard() {
    const keep = quiz.questions[sel];
    const rank = q => (q.cell ? q.cell.c * 100 + q.cell.r : 10000);
    quiz.questions = quiz.questions.map((q, i) => ({ q, i })).sort((a, b) => rank(a.q) - rank(b.q) || a.i - b.i).map(x => x.q);
    sel = Math.max(0, quiz.questions.indexOf(keep));
  }
  function showBoardView() {
    pushHistory();
    view = 'board';
    renderRail(); renderStage(); renderInspector();
  }
  function stageTop() {
    const q = cur();
    return h('div', { class: 'stage-top' },
      h('button', { class: 'btn sm', onclick: () => showBoardView() }, icon('left'), 'Back to the board'),
      h('span', { class: 'stage-crumb' }, q.cell ? TS.cellLabel(quiz, q) : 'Not on the board'));
  }
  function cellSection(q) {
    const b = quiz.board;
    const topic = h('select', { class: 'input', 'aria-label': 'Topic' },
      h('option', { value: '-1' }, 'Not on the board'),
      b.categories.map((c, i) => h('option', { value: String(i) }, c || 'Topic ' + (i + 1))));
    const row = h('select', { class: 'input', 'aria-label': 'Points', disabled: !q.cell }, b.values.map((v, i) => h('option', { value: String(i) }, v + ' points')));
    topic.value = q.cell ? String(q.cell.c) : '-1';
    if (q.cell) row.value = String(q.cell.r);
    const moveTo = (c, r) => {
      if (c < 0) q.cell = null;
      else {
        if (r == null) { r = q.cell ? q.cell.r : 0; const free = b.values.findIndex((_, j) => !TS.cellQuestion(quiz, c, j)); if (TS.cellQuestion(quiz, c, r) && free >= 0) r = free; }
        const other = TS.cellQuestion(quiz, c, r);
        if (other && other !== q) other.cell = q.cell ? { c: q.cell.c, r: q.cell.r } : null;
        q.cell = { c, r };
        if (other && other !== q) TS.toast(other.cell ? 'Swapped places with the question that was there.' : 'The question that was there is now off the board.');
      }
      sortBoard(); changed({ now: true }); renderRail(); renderStage(); renderInspector();
    };
    topic.addEventListener('change', () => moveTo(Number(topic.value), null));
    row.addEventListener('change', () => moveTo(q.cell.c, Number(row.value)));
    return section('On the board',
      h('div', { class: 'cell-pick' }, field('Topic', topic), field('Points', row)),
      h('div', { class: 'hint' }, 'Teams win these points for a right answer. If the square is taken, the two questions swap.'));
  }

  // The right-hand panel while the board itself is on screen.
  function boardPanel(body) {
    const b = quiz.board, L = TS.BOARD_LIMITS;
    const cols = b.categories.length, rows = b.values.length;
    const stepper = (label, n, min, max, onMinus, onPlus) => h('div', { class: 'bp-step' },
      h('span', {}, label),
      h('button', { class: 'btn icon sm', 'aria-label': 'Fewer ' + label.toLowerCase(), disabled: n <= min, onclick: onMinus }, icon('minus')),
      h('b', {}, n),
      h('button', { class: 'btn icon sm', 'aria-label': 'More ' + label.toLowerCase(), disabled: n >= max, onclick: onPlus }, icon('plus')));
    body.append(section('Board size',
      stepper('Topics', cols, 1, L.maxCols, () => removeCol(cols - 1), addCol),
      stepper('Rows', rows, 1, L.maxRows, () => removeRow(rows - 1), addRow),
      h('div', { class: 'hint' }, `Topics are the columns, rows are the point values. Up to ${L.maxCols} of each.`)));
    const ladder = step => b.values.map((_, i) => (i + 1) * step);
    const same = step => ladder(step).every((v, i) => v === b.values[i]);
    body.append(section('Point values',
      h('div', { class: 'chips' }, [100, 200, 500, 10, 1].map(step => h('button', {
        class: 'chip' + (same(step) ? ' on' : ''),
        onclick: () => { b.values = ladder(step); changed({ now: true }); renderRail(); renderStage(); renderInspector(); }
      }, ladder(step).slice(0, 3).join(', ') + (rows > 3 ? '…' : '')))),
      h('div', { class: 'hint' }, 'Pick a ladder, or click any value on the board to type your own. Harder questions usually go lower down.')));
    const filled = quiz.questions.filter(q => q.cell).length;
    const off = quiz.questions.filter(q => !q.cell);
    body.append(section('Squares',
      h('p', { class: 'bp-count' }, h('b', {}, filled), ` of ${cols * rows} squares have a question.`),
      off.length > 0 && h('p', { class: 'hint' }, `${off.length} question${off.length === 1 ? ' is' : 's are'} not on the board (marked "Not on the board" in the list). Open one and pick a topic and points to place it.`),
      h('p', { class: 'hint' }, 'Click an empty square to write its question. Squares with a warning sign are not finished yet.')));
    body.append(section('How it plays',
      h('p', { class: 'hint' }, 'Press Play and add your teams. A team picks a topic and value, you read the question, reveal the answer and tap who got it right. Played squares grey out.')));
  }

  function renderBoardEditor() {
    const t = quiz.theme, b = quiz.board, L = TS.BOARD_LIMITS;
    els.stage.innerHTML = '';
    const slide = h('div', { class: 'slide editing be', style: TS.themeVars(t) });
    slide.append(TS.backgroundLayer(t, { patternScale: 0.75 }));
    const cols = b.categories.length, rows = b.values.length;
    const grid = h('div', { class: 'be-grid', style: {
      gridTemplateColumns: `6cqw repeat(${cols}, minmax(0, 1fr))` + (cols < L.maxCols ? ' 4.2cqw' : ''),
      gridTemplateRows: `auto repeat(${rows}, minmax(0, 1fr))` + (rows < L.maxRows ? ' 3.4cqw' : '')
    } });
    grid.append(h('div', { class: 'be-corner' }, icon('board')));
    b.categories.forEach((name, c) => {
      const inp = h('textarea', { class: 'be-cat', rows: 2, maxlength: 40, value: name, placeholder: 'Topic name', 'aria-label': 'Topic ' + (c + 1), spellcheck: 'false' });
      inp.addEventListener('input', () => { b.categories[c] = inp.value; changed(); railSoonBoard(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
      grid.append(h('div', { class: 'be-cat-wrap card' }, inp,
        cols > 1 && h('button', { class: 'be-del', 'data-tip': 'Remove this topic', 'aria-label': 'Remove topic', onclick: () => removeCol(c) }, icon('x'))));
    });
    if (cols < L.maxCols) grid.append(h('button', { class: 'be-add col', style: { gridRow: `1 / span ${rows + 1}` }, 'data-tip': 'Add a topic', onclick: addCol }, icon('plus'), h('span', {}, 'Topic')));
    b.values.forEach((v, r) => {
      const inp = h('input', { class: 'be-val', type: 'number', min: 1, max: 100000, step: 50, value: v, 'aria-label': 'Points for row ' + (r + 1) });
      inp.addEventListener('change', () => { b.values[r] = TS.clamp(Math.round(Number(inp.value)) || v, 1, 100000); inp.value = b.values[r]; changed({ now: true }); renderRail(); renderInspector(); });
      grid.append(h('div', { class: 'be-val-wrap' }, inp,
        rows > 1 && h('button', { class: 'be-del', 'data-tip': 'Remove this row', 'aria-label': 'Remove row', onclick: () => removeRow(r) }, icon('x'))));
      b.categories.forEach((_, c) => {
        const q = TS.cellQuestion(quiz, c, r);
        if (q) {
          const issues = TS.questionIssues(q);
          grid.append(h('button', { class: 'be-cell card' + (issues.length ? ' warn' : ''), onclick: () => openCell(q), 'data-tip': issues.length ? issues.join(' · ') : 'Edit this question' },
            h('span', { class: 'be-cell-top' }, h('b', {}, v), icon(TS.QTYPES[q.type].icon), issues.length > 0 && icon('alert')),
            h('span', { class: 'be-cell-q' }, q.text || h('i', {}, 'Empty question'))));
        } else {
          grid.append(h('button', { class: 'be-cell empty', onclick: () => addQ('choice', { c, r }), 'data-tip': 'Write a question for ' + (b.categories[c] || 'this topic') + ' · ' + v },
            icon('plus'), h('b', {}, v)));
        }
      });
    });
    if (rows < L.maxRows) grid.append(h('button', { class: 'be-add row', style: { gridColumn: `2 / span ${cols}` }, onclick: addRow }, icon('plus'), 'Add a row'));
    slide.append(grid);
    const filled = quiz.questions.filter(q => q.cell).length;
    els.hint = h('div', { class: 'stage-hint' }, icon('sparkles'), h('span', {},
      `${filled} of ${cols * rows} squares have a question. Click a square to write one; click a topic name or a points value to change it.`));
    els.stage.append(h('div', { class: 'stage-inner' }, slide), els.hint);
    requestAnimationFrame(() => TS.$$('.be-cat', slide).forEach(autosize));
  }
  const railSoonBoard = TS.debounce(() => { if (quiz && TS.isBoard(quiz)) renderRail(); }, 250);
  function openCell(q) {
    sel = quiz.questions.indexOf(q);
    view = 'question';
    renderRail(); renderStage(); renderInspector();
  }
  function addCol() {
    const b = quiz.board;
    b.categories.push('Topic ' + (b.categories.length + 1));
    changed({ now: true }); renderRail(); renderStage(); renderInspector();
    requestAnimationFrame(() => { const all = TS.$$('.be-cat', els.stage); const last = all[all.length - 1]; if (last) { last.focus(); last.select(); } });
  }
  function addRow() {
    const v = quiz.board.values, n = v.length;
    v.push(TS.clamp(n >= 2 ? v[n - 1] + (v[n - 1] - v[n - 2] || 100) : (v[0] || 100) * (n + 1), 1, 100000));
    changed({ now: true }); renderRail(); renderStage(); renderInspector();
  }
  async function removeCol(c) {
    const b = quiz.board;
    const inCol = quiz.questions.filter(q => q.cell && q.cell.c === c);
    if (inCol.length && !(await TS.confirm(`Remove the topic "${b.categories[c] || 'Topic ' + (c + 1)}"?`, `Its ${inCol.length} question${inCol.length === 1 ? '' : 's'} will move off the board. Nothing is deleted.`, { ok: 'Remove topic' }))) return;
    b.categories.splice(c, 1);
    quiz.questions.forEach(q => { if (!q.cell) return; if (q.cell.c === c) q.cell = null; else if (q.cell.c > c) q.cell = { c: q.cell.c - 1, r: q.cell.r }; });
    sortBoard(); changed({ now: true }); renderRail(); renderStage(); renderInspector();
  }
  async function removeRow(r) {
    const b = quiz.board;
    const inRow = quiz.questions.filter(q => q.cell && q.cell.r === r);
    if (inRow.length && !(await TS.confirm(`Remove the ${b.values[r]} points row?`, `Its ${inRow.length} question${inRow.length === 1 ? '' : 's'} will move off the board. Nothing is deleted.`, { ok: 'Remove row' }))) return;
    b.values.splice(r, 1);
    quiz.questions.forEach(q => { if (!q.cell) return; if (q.cell.r === r) q.cell = null; else if (q.cell.r > r) q.cell = { c: q.cell.c, r: q.cell.r - 1 }; });
    sortBoard(); changed({ now: true }); renderRail(); renderStage(); renderInspector();
  }

  /* ---------- Play and preview ---------- */
  function preview() {
    E.flush();
    if (opts.onPlay) opts.onPlay(quiz, { only: sel });
  }
  function play() {
    E.flush();
    const problems = [];
    // On a board, questions off the board are not played, so they cannot block the game.
    const inGame = q => !TS.isBoard(quiz) || !!q.cell;
    quiz.questions.forEach((q, i) => { const iss = TS.questionIssues(q); if (iss.length && inGame(q)) problems.push({ i, iss }); });
    if (!problems.length) return opts.onPlay && opts.onPlay(quiz, {});
    const playable = quiz.questions.filter(inGame).length - problems.length;
    const m = TS.modal({
      title: problems.length === 1 ? '1 question is not finished' : problems.length + ' questions are not finished',
      body: [
        h('ul', { class: 'issue-list' }, problems.slice(0, 8).map(p => h('li', {}, h('button', { class: 'link', onclick: () => { m.close(); select(p.i, true); tab = 'question'; renderInspector(); } }, 'Question ' + (p.i + 1)), ': ' + p.iss.join(', ')))),
        h('p', { class: 'muted' }, playable ? 'You can fix them now, or play and skip them.' : 'Finish at least one question to play.')
      ],
      actions: [
        { label: 'Fix it', kind: playable ? '' : 'primary', onClick: () => { select(problems[0].i, true); tab = 'question'; renderInspector(); } },
        playable && { label: 'Play and skip them', kind: 'primary', onClick: () => opts.onPlay && opts.onPlay(quiz, {}) }
      ].filter(Boolean)
    });
  }

  /* ---------- Keyboard and paste ---------- */
  function onKey(e) {
    if (!quiz || document.querySelector('.modal-back, #play, .popover')) return;
    const typing = TS.isTyping(document.activeElement);
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (mod && k === 'y' && !typing) { e.preventDefault(); redo(); }
    else if (mod && k === 'd') { e.preventDefault(); duplicate(sel); }
    else if (mod && k === 'enter') { e.preventDefault(); preview(); }
    else if (mod && k === 's') { e.preventDefault(); E.flush(); save.flush(); TS.toast('Saved', { kind: 'ok' }); }
    else if (!typing && !mod && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); select(sel + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (!typing && !mod && e.key === 'Delete' && !(TS.isBoard(quiz) && view === 'board')) { e.preventDefault(); removeQ(sel); }
  }
  function onPaste(e) {
    if (!quiz || document.querySelector('.modal-back, #play')) return;
    const items = Array.from((e.clipboardData && e.clipboardData.items) || []);
    const item = items.find(it => it.kind === 'file' && it.type.startsWith('image/'));
    if (!item) return;
    e.preventDefault();
    setImageFromFile(cur(), item.getAsFile());
    TS.toast('Image added to question ' + (sel + 1));
  }
})(window.TS);
