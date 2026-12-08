/* Trivia Studio - the game screen: the shell every mode shares, plus the Solo, Group and Slideshow modes.
   Flow: setup (pick a mode) -> the mode runs -> final results.
   Solo: you click the answers yourself and faster answers score more.
   Group: one screen for the room; players answer out loud or on paper and the host taps who got it right.
   Slideshow: no timer or scores; the host reads each question and clicks to reveal the answer.
   Live (phones) is in play-live.js and Board (Jeopardy-style) in play-board.js: they use the kit (P.kit) below. */
(function (TS) {
  'use strict';
  const { h, icon } = TS;
  const P = TS.play = {};
  const K = P.kit = {};       // helpers shared with the mode files
  const MODES = P.modes = {}; // id -> { order, label, icon, desc, fits(quiz), panel(), begin(), hint }
  let S = null;               // game state
  let root, hud, stageWrap;

  /* ---------- Start / stop ---------- */
  P.start = function (quiz, opts = {}) {
    P.stop(true);
    const preview = opts.only != null;
    const board = TS.isBoard(quiz);
    const order = [];
    quiz.questions.forEach((q, i) => {
      if (preview ? i === opts.only : TS.questionIssues(q).length === 0 && (!board || q.cell)) order.push(i);
    });
    if (board && !preview) order.sort((a, b) => { const x = quiz.questions[a].cell, y = quiz.questions[b].cell; return x.c - y.c || x.r - y.r; });
    if (!order.length) {
      TS.toast(board ? 'Put at least one finished question on the board before playing.' : 'Finish at least one question before playing.', { kind: 'error' });
      return;
    }
    const remembered = localStorage.getItem(board ? 'ts-mode-board' : 'ts-mode-quiz');
    S = {
      quiz: TS.clone(quiz), opts, preview, board, baseOrder: order, order: order.slice(), qi: 0, phase: 'setup',
      mode: 'solo', players: [], score: 0, correct: 0, scored: 0, streak: 0, bestStreak: 0, timers: [], raf: null,
      onNext: null, onBack: null, onDigit: null, cleanup: [], showChoices: false
    };
    const fitting = Object.keys(MODES).filter(id => MODES[id].fits(S.quiz)).sort((a, b) => MODES[a].order - MODES[b].order);
    S.mode = fitting.includes(remembered) ? remembered : fitting[0];
    TS.sound.enabled = quiz.settings.sounds !== false;
    root = h('div', { id: 'play', class: 'play-root', style: TS.themeVars(quiz.theme) });
    root.append(TS.backgroundLayer(quiz.theme, { patternScale: 1.25 }));
    hud = h('div', { class: 'play-hud' });
    stageWrap = h('div', { class: 'play-stage' });
    root.append(hud, stageWrap);
    document.body.append(root);
    document.body.classList.add('playing');
    document.addEventListener('keydown', onKey, true);
    if (preview) { S.mode = 'solo'; beginQuestions(); } else showSetup();
  };

  P.stop = function (silent) {
    if (!S) return;
    clearTimers();
    S.cleanup.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
    document.removeEventListener('keydown', onKey, true);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    root.remove();
    document.body.classList.remove('playing');
    const done = S.opts.onExit;
    S = null;
    if (!silent && done) done();
  };
  P.active = () => !!S;

  function clearTimers() {
    S.timers.forEach(clearTimeout); S.timers = [];
    if (S.raf) cancelAnimationFrame(S.raf); S.raf = null;
  }
  const later = (fn, ms) => S.timers.push(setTimeout(fn, ms));
  function frame(cls) {
    clearTimers();
    S.onNext = null; S.onBack = null; S.onDigit = null;
    stageWrap.innerHTML = '';
    const s = h('div', { class: 'slide play ' + (cls || '') });
    stageWrap.append(s);
    return s;
  }
  const curQ = () => S.quiz.questions[S.order[S.qi]];
  const lenCls = text => { const n = (text || '').length; return n > 140 ? ' len-xl' : n > 70 ? ' len-l' : ''; };
  const playerColor = i => S.quiz.theme.answerColors[i % 6];
  const btn = (label, ic, onclick, cls = '') => h('button', { class: 'p-btn ' + cls, onclick }, ic && icon(ic), label);

  /* ---------- HUD ---------- */
  function renderHud() {
    hud.innerHTML = '';
    const inGame = ['intro', 'answer', 'reveal', 'slide'].includes(S.phase);
    const progress = S.progress ? S.progress() : inGame ? `${S.qi + 1} / ${S.order.length}` : null;
    hud.append(
      h('div', { class: 'hud-left' },
        h('div', { class: 'pill' }, S.quiz.title),
        progress && h('div', { class: 'pill' }, progress)),
      h('div', { class: 'hud-right' },
        S.hudExtra && S.phase !== 'setup' ? S.hudExtra() : null,
        S.mode === 'solo' && S.phase !== 'setup' && h('div', { class: 'pill score' }, icon('star'), h('b', { class: 'hud-score' }, S.score.toLocaleString())),
        S.mode === 'solo' && S.streak >= 2 && h('div', { class: 'pill streak', 'data-tip': 'Answer streak' }, icon('fire'), S.streak),
        h('button', { class: 'hud-btn', 'data-tip': 'Sound on / off', 'aria-label': 'Sound', onclick: () => { TS.sound.enabled = !TS.sound.enabled; renderHud(); } }, icon(TS.sound.enabled ? 'volume' : 'mute')),
        h('button', { class: 'hud-btn', 'data-tip': 'Full screen', 'aria-label': 'Full screen', onclick: toggleFs }, icon('expand')),
        h('button', { class: 'hud-btn', 'data-tip': S.preview ? 'Back to editor (Esc)' : 'Leave game (Esc)', 'aria-label': 'Exit', onclick: askExit }, icon('x'))));
  }
  function toggleFs() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
  }
  async function askExit() {
    if (!S) return;
    if (S.preview || S.phase === 'setup' || S.phase === 'end' || S.mode === 'slideshow') return P.stop();
    if (await TS.confirm('Leave the game?', 'Scores from this game will not be kept.', { ok: 'Leave game', danger: true })) P.stop();
  }

  /* ---------- Setup ---------- */
  function showSetup() {
    S.phase = 'setup';
    S.progress = null; S.hudExtra = null;
    renderHud();
    const s = frame('setup');
    const q = S.quiz;
    const panelBox = h('div', { class: 'setup-panel' });
    const drawPanel = () => {
      panelBox.innerHTML = '';
      const m = MODES[S.mode];
      const el = m.panel && m.panel();
      if (el) panelBox.append(el);
    };
    const ids = Object.keys(MODES).filter(id => MODES[id].fits(q)).sort((a, b) => MODES[a].order - MODES[b].order);
    const cards = ids.map(id => {
      const m = MODES[id];
      const card = h('button', { class: 'mode-card card' + (S.mode === id ? ' on' : '') }, icon(m.icon), h('b', {}, m.label), h('small', {}, m.desc));
      card.addEventListener('click', () => {
        if (S.mode === id) return;
        S.mode = id;
        cards.forEach(c => c.classList.toggle('on', c === card));
        drawPanel();
      });
      return card;
    });
    const count = S.board ? `${S.order.length} question${S.order.length === 1 ? '' : 's'} on a ${q.board.categories.length} × ${q.board.values.length} board`
      : `${S.order.length} question${S.order.length === 1 ? '' : 's'}`;
    s.append(h('div', { class: 'setup-wrap' },
      h('div', { class: 'setup-title' },
        h('h1', {}, q.title),
        q.description && h('p', {}, q.description),
        h('div', { class: 'setup-meta' }, count)),
      h('div', { class: 'setup-modes' + (ids.length > 2 ? ' four' : '') }, cards),
      panelBox,
      btn('Start game', 'play', startGame, 'big')));
    drawPanel();
    S.onNext = startGame;
  }

  // The list of players or teams, shared by Group and Board.
  K.playersPanel = function (placeholder, empty) {
    const nameInput = h('input', { class: 'p-input', placeholder, maxlength: 24, 'aria-label': 'Name' });
    const chips = h('div', { class: 'p-chips' });
    const drawChips = () => {
      chips.innerHTML = '';
      S.players.forEach((p, i) => chips.append(h('span', { class: 'p-chip', style: { background: playerColor(i), color: TS.readableOn(playerColor(i)) } },
        p.name, h('button', { 'aria-label': 'Remove ' + p.name, onclick: () => { S.players.splice(i, 1); drawChips(); } }, icon('x')))));
      if (!S.players.length) chips.append(h('span', { class: 'p-empty' }, empty));
    };
    const addName = () => {
      const v = nameInput.value.trim();
      if (!v) return;
      if (S.players.some(p => p.name.toLowerCase() === v.toLowerCase())) { TS.toast('That name is already in.'); return; }
      if (S.players.length >= 24) { TS.toast('That is the maximum.'); return; }
      S.players.push({ name: v, score: 0, streak: 0, gain: 0 });
      nameInput.value = ''; drawChips(); nameInput.focus(); TS.sound.play('pop');
    };
    nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); addName(); } });
    drawChips();
    setTimeout(() => nameInput.focus(), 60);
    return h('div', { class: 'p-group card' }, h('div', { class: 'p-row' }, nameInput, btn('Add', 'plus', addName, 'ghost')), chips);
  };
  // An on/off switch styled for the game screen.
  K.toggle = function (label, checked, onChange) {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = checked;
    inp.addEventListener('change', () => onChange(inp.checked));
    return h('label', { class: 'p-toggle' }, h('span', { class: 'p-switch' }, inp, h('i')), h('span', {}, label));
  };

  function startGame() {
    const m = MODES[S.mode];
    if (m.needsPlayers && !S.players.length) { TS.toast(m.needsPlayers, { kind: 'error' }); return; }
    if (m.canStart && !m.canStart()) return;
    localStorage.setItem(S.board ? 'ts-mode-board' : 'ts-mode-quiz', S.mode);
    TS.sound.ensure();
    S.qi = 0; S.score = 0; S.correct = 0; S.scored = 0; S.streak = 0; S.bestStreak = 0;
    S.players.forEach(p => { p.score = 0; p.streak = 0; p.gain = 0; });
    S.order = S.baseOrder.slice();
    if (S.quiz.settings.shuffleQuestions && !S.board && S.mode !== 'slideshow') {
      const first = S.quiz.questions[S.order[0]].type === 'slide' ? [S.order.shift()] : [];
      S.order = first.concat(TS.shuffle(S.order));
    }
    S.progress = null; S.hudExtra = null;
    m.begin();
  }

  function countdown(done) {
    S.phase = 'count';
    renderHud();
    const s = frame('count');
    const num = h('div', { class: 'count-num' });
    s.append(h('div', { class: 'count-wrap' }, h('div', { class: 'count-label' }, 'Get ready!'), num));
    let n = 3;
    const step = () => {
      if (n === 0) { TS.sound.play('go'); done(); return; }
      num.textContent = n;
      num.classList.remove('pulse'); void num.offsetWidth; num.classList.add('pulse');
      TS.sound.play('count');
      n--;
      later(step, 850);
    };
    step();
  }

  function beginQuestions() { S.qi = 0; showIntro(); }

  /* ---------- Question intro ---------- */
  function showIntro() {
    const q = curQ();
    if (q.type === 'slide') return showSlide();
    S.phase = 'intro';
    renderHud();
    const s = frame('intro');
    const ms = S.preview ? 1400 : 2600;
    s.append(h('div', { class: 'intro-wrap' },
      h('div', { class: 'intro-tags' },
        h('span', { class: 'pill big' }, S.preview ? 'Preview' : `Question ${S.qi + 1} of ${S.order.length}`),
        q.points === 'double' && h('span', { class: 'pill big accent' }, icon('star'), 'Double points!')),
      h('div', { class: 'intro-q card' + lenCls(q.text) }, q.text),
      h('div', { class: 'intro-bar' }, h('i', { style: { animationDuration: ms + 'ms' } }))));
    S.onNext = showQuestion;
    later(showQuestion, ms);
  }

  /* ---------- Info slide ---------- */
  function showSlide() {
    const q = curQ();
    S.phase = 'slide';
    renderHud();
    const s = frame('info');
    s.append(slideContent(q, nextButton()));
    S.onNext = next;
  }
  function slideContent(q, sideEl) {
    const c = h('div', { class: 's-content type-slide' + (q.image ? '' : ' no-media') });
    c.append(h('div', { class: 's-question card' + lenCls(q.text) }, q.text));
    c.append(h('div', { class: 's-mid' }, h('div'),
      h('div', { class: 's-media' + (q.image ? ' has-img fit-' + q.imageFit : '') }, q.image && h('img', { src: q.image, alt: '' })),
      h('div', { class: 's-side' }, sideEl)));
    if (q.note) c.append(h('div', { class: 's-body card' }, q.note));
    return c;
  }
  function nextButton(onclick) {
    const last = S.preview || S.qi >= S.order.length - 1;
    return h('button', { class: 'p-btn round', onclick: onclick || (() => S.onNext && S.onNext()), 'data-tip': 'Enter' },
      icon(last ? 'flag' : 'arrow'), h('span', {}, S.preview ? 'Done' : last ? 'Results' : 'Next'));
  }

  /* ---------- Shared building blocks ---------- */
  // The answer tiles. Returns the grid; each tile carries data-ai (the answer's index in q.answers).
  function answerGrid(q, { readonly = false, keys = false, onPick = null } = {}) {
    let order = q.answers.map((a, i) => i).filter(i => q.answers[i].text.trim());
    if (q.type === 'choice' && S.quiz.settings.shuffleAnswers && !readonly) order = TS.shuffle(order);
    const grid = h('div', { class: 's-answers' + (order.length > 4 ? ' cols-3' : '') + (readonly ? ' readonly' : '') });
    order.forEach((ai, pos) => grid.append(h('button', {
      class: 's-answer', style: TS.answerStyle(S.quiz.theme, pos), 'data-ai': ai, onclick: onPick ? () => onPick(ai) : null, tabindex: readonly ? '-1' : null
    }, TS.shape(pos), h('span', { class: 'ans-text' }, q.answers[ai].text), keys && h('kbd', {}, pos + 1))));
    return grid;
  }
  function markAnswers(grid, q, picked) {
    TS.$$('.s-answer', grid).forEach(b => {
      const ai = Number(b.dataset.ai);
      b.disabled = true;
      b.classList.add(q.answers[ai].correct ? 'right' : 'wrong');
      if (picked === ai) b.classList.add('picked');
    });
  }
  const correctText = q => (q.type === 'typed' ? q.accepted.filter(a => a.trim()).join(' / ')
    : q.answers.filter(a => a.correct && a.text.trim()).map(a => a.text).join(' / '));
  // Points for a right answer: speed bonus (up to half off when slow) plus a streak bonus.
  function speedPoints(base, elapsedMs, totalMs, streak) {
    if (!base) return 0;
    let pts = S.quiz.settings.speedBonus ? Math.round(base * (1 - 0.5 * Math.min(1, elapsedMs / totalMs))) : base;
    if (streak >= 2) pts += Math.min(500, 100 * (streak - 1));
    return pts;
  }

  /* ---------- Answering ---------- */
  function showQuestion() {
    const q = curQ();
    S.phase = 'answer';
    S.locked = false;
    renderHud();
    const s = frame('question');
    const c = h('div', { class: 's-content type-' + q.type + (q.image ? '' : ' no-media') });
    const qCard = h('div', { class: 's-question card' + lenCls(q.text) }, q.text);
    if (q.image) c.append(qCard);

    const mid = h('div', { class: 's-mid' });
    S.timer = timerRing(q.time);
    mid.append(S.timer.el);
    S.media = h('div', { class: 's-media' + (q.image ? ' has-img fit-' + q.imageFit : ' center') }, q.image ? h('img', { src: q.image, alt: '' }) : qCard);
    mid.append(S.media);
    S.side = h('div', { class: 's-side' });
    if (S.mode === 'group') S.side.append(h('button', { class: 'p-btn round', onclick: () => reveal({}), 'data-tip': 'Reveal the answer (Enter)' }, icon('eye'), h('span', {}, 'Reveal')));
    else if (q.points !== 'none') S.side.append(h('div', { class: 's-badge card' }, icon('star'), h('b', {}, TS.POINTS[q.points]), h('small', {}, 'points')));
    mid.append(S.side);
    c.append(mid);

    if (q.type === 'choice' || q.type === 'truefalse') {
      S.grid = answerGrid(q, { readonly: S.mode === 'group', keys: S.mode === 'solo', onPick: pick });
      c.append(S.grid);
      if (S.mode === 'solo') S.onDigit = n => { const b = TS.$$('.s-answer', S.grid)[n - 1]; if (b) b.click(); };
    } else if (q.type === 'typed') {
      if (S.mode === 'solo') {
        const inp = h('input', { class: 'type-input', placeholder: 'Type your answer…', maxlength: 80, 'aria-label': 'Your answer', autocomplete: 'off' });
        const submit = () => { if (inp.value.trim()) typedAnswer(inp.value); };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        c.append(h('div', { class: 's-typed-play' }, inp, btn('Submit', 'check', submit)));
        setTimeout(() => inp.focus(), 50);
      } else {
        c.append(h('div', { class: 's-typed-play card group' }, icon('edit'), 'Everyone: write down or shout out your answer!'));
      }
    }
    s.append(c);
    S.onNext = S.mode === 'group' ? () => reveal({}) : null;
    startTimer(q.time, timeUp);
  }

  function timerRing(total) {
    const R = 44, C = 2 * Math.PI * R;
    const el = h('div', { class: 'timer' });
    el.innerHTML = `<svg viewBox="0 0 100 100"><circle class="t-bg" cx="50" cy="50" r="${R}"/><circle class="t-fg" cx="50" cy="50" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>`;
    const num = h('b', {}, total);
    el.append(num);
    const fg = el.querySelector('.t-fg');
    return {
      el,
      set(left) { fg.style.strokeDashoffset = C * (1 - left / total); num.textContent = Math.ceil(left); el.classList.toggle('low', left <= 5 && left > 0); },
      done(ok) { el.classList.remove('low'); el.classList.add('done', ok ? 'ok' : 'no'); num.innerHTML = ''; num.append(icon(ok ? 'check' : 'x')); }
    };
  }
  function startTimer(total, onDone, ring) {
    if (ring) S.timer = ring;
    S.tStart = performance.now();
    S.tTotal = total * 1000;
    let lastSec = total;
    const step = now => {
      if (!S) return;
      const left = Math.max(0, (S.tTotal - (now - S.tStart)) / 1000);
      S.timer.set(left);
      const sec = Math.ceil(left);
      if (sec < lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) TS.sound.play('tick'); }
      if (left <= 0) { S.raf = null; onDone(); return; }
      S.raf = requestAnimationFrame(step);
    };
    S.raf = requestAnimationFrame(step);
  }
  function stopTimer() { if (S.raf) cancelAnimationFrame(S.raf); S.raf = null; }

  function scoreSolo(ok) {
    const q = curQ();
    const elapsed = Math.min(S.tTotal, performance.now() - S.tStart);
    S.scored++;
    S.gained = 0;
    if (ok) {
      S.correct++;
      S.streak++;
      S.bestStreak = Math.max(S.bestStreak, S.streak);
      S.gained = speedPoints(TS.POINTS[q.points], elapsed, S.tTotal, S.streak);
      S.score += S.gained;
    } else S.streak = 0;
  }
  function pick(ai) {
    if (!S || S.mode !== 'solo' || S.phase !== 'answer' || S.locked) return;
    S.locked = true;
    stopTimer();
    const ok = curQ().answers[ai].correct;
    scoreSolo(ok);
    reveal({ picked: ai, ok });
  }
  function typedAnswer(text) {
    if (!S || S.phase !== 'answer' || S.locked) return;
    S.locked = true;
    stopTimer();
    const ok = TS.answerMatches(text, curQ().accepted);
    scoreSolo(ok);
    reveal({ typed: text, ok });
  }
  function timeUp() {
    if (S.mode === 'solo') { S.locked = true; scoreSolo(false); reveal({ timeout: true, ok: false }); }
    else reveal({ timeout: true });
  }

  /* ---------- Reveal ---------- */
  function reveal(info) {
    if (!S || S.phase !== 'answer') return;
    stopTimer();
    S.phase = 'reveal';
    S.onDigit = null;
    const q = curQ();
    const solo = S.mode === 'solo';
    if (S.grid && (q.type === 'choice' || q.type === 'truefalse')) markAnswers(S.grid, q, info.picked);
    const typedInput = TS.$('.type-input', stageWrap);
    if (typedInput) typedInput.disabled = true;
    S.timer.done(solo ? info.ok : true);

    const card = h('div', { class: 'result card' + (solo ? (info.ok ? ' ok' : ' no') : '') });
    const answer = correctText(q);
    if (solo) {
      TS.append(card, [h('div', { class: 'r-head' },
        icon(info.ok ? 'check' : info.timeout ? 'clock' : 'x'),
        info.ok ? 'Correct!' : info.timeout ? "Time's up!" : 'Not quite'),
        info.ok && S.gained > 0 && h('div', { class: 'r-points' }, '+' + S.gained.toLocaleString(), S.streak >= 2 && h('small', {}, ` · ${S.streak} in a row`)),
        !info.ok && h('div', { class: 'r-answer' }, 'The answer: ', h('b', {}, answer)),
        info.typed != null && !info.ok && h('div', { class: 'r-answer small' }, 'You typed: ', h('b', {}, info.typed))]);
      TS.sound.play(info.ok ? 'correct' : 'wrong');
    } else {
      card.append(h('div', { class: 'r-head' }, icon('eye'), q.type === 'typed' ? 'The answer: ' + answer : 'Who got it right?'));
      if (q.type !== 'typed') card.append(h('div', { class: 'r-answer' }, 'Answer: ', h('b', {}, answer)));
      S.right = new Set();
      card.append(h('div', { class: 'who' }, S.players.map((p, i) => {
        const b = h('button', { class: 'who-chip', style: { '--c': playerColor(i), '--fg': TS.readableOn(playerColor(i)) } }, icon('check'), p.name);
        b.addEventListener('click', () => { if (S.right.has(i)) S.right.delete(i); else { S.right.add(i); TS.sound.play('pop'); } b.classList.toggle('on', S.right.has(i)); });
        return b;
      })), h('div', { class: 'hint-small' }, 'Tap everyone who got it right, then press Next.'));
      TS.sound.play('reveal');
    }
    if (q.note) card.append(h('p', { class: 'note' }, icon('info'), q.note));
    placeResult(card);
    S.side.innerHTML = '';
    S.side.append(nextButton());
    S.onNext = next;
    renderHud();
    const sc = TS.$('.hud-score', hud);
    if (sc && S.gained) countUp(sc, S.score - S.gained, S.score, 700);
  }
  // Put the result card where the picture was (or under the question when there is none).
  function placeResult(card) {
    if (curQ().image) { S.media.innerHTML = ''; S.media.className = 's-media center'; S.media.append(card); }
    else { S.media.classList.add('stack'); S.media.append(card); }
  }

  function next() {
    const q = curQ();
    if (S.mode === 'group' && S.phase === 'reveal') award(q);
    if (S.preview) return P.stop();
    if (S.qi >= S.order.length - 1) return showEnd();
    if (S.mode === 'group' && S.phase === 'reveal' && S.quiz.settings.leaderboard && S.players.length > 1) return showBoard(() => { S.qi++; showIntro(); });
    S.qi++;
    showIntro();
  }
  function award(q) {
    const base = TS.POINTS[q.points];
    S.players.forEach((p, i) => {
      p.gain = 0;
      if (S.right && S.right.has(i)) {
        p.streak++;
        if (base) { p.gain = base + Math.min(500, 100 * (p.streak - 1)); p.score += p.gain; }
      } else p.streak = 0;
    });
  }

  /* ---------- Leaderboard ---------- */
  function ranked() { return S.players.map((p, i) => Object.assign({ i }, p)).sort((a, b) => b.score - a.score); }
  function showBoard(onNext, label = 'Next question') {
    S.phase = 'board';
    renderHud();
    const s = frame('board');
    const list = ranked();
    const max = Math.max(1, list[0].score);
    s.append(h('div', { class: 'board-wrap' },
      h('h2', { class: 'board-title' }, icon('trophy'), 'Leaderboard'),
      h('div', { class: 'board-list' }, list.slice(0, 8).map((p, r) => h('div', { class: 'board-row card', style: { animationDelay: r * 70 + 'ms' } },
        h('i', { class: 'bar', style: { width: Math.max(4, p.score / max * 100) + '%', background: playerColor(p.i) } }),
        h('span', { class: 'rank' }, r + 1),
        h('span', { class: 'name' }, p.name),
        p.gain > 0 && h('span', { class: 'gain' }, '+' + p.gain),
        h('b', { class: 'pts' }, p.score.toLocaleString())))),
      list.length > 8 && h('div', { class: 'hint-small' }, `and ${list.length - 8} more`),
      h('div', { class: 'board-foot' }, btn(label, 'arrow', onNext, 'big'))));
    S.onNext = onNext;
  }

  /* ---------- Final results ---------- */
  function showEnd() {
    S.phase = 'end';
    renderHud();
    const s = frame('end');
    const colors = [S.quiz.theme.accent, ...S.quiz.theme.answerColors];
    const again = btn('Play again', 'undo', () => (S.restart ? S.restart() : startGame()), 'big');
    const exit = btn('Done', 'check', () => P.stop(), 'big ghost');
    if (S.mode === 'solo') {
      const acc = S.scored ? Math.round(S.correct / S.scored * 100) : 0;
      const msg = acc >= 90 ? 'Trivia legend!' : acc >= 70 ? 'Brilliant!' : acc >= 50 ? 'Nice work!' : 'Good try! Play again to beat it.';
      const scoreEl = h('div', { class: 'end-score' }, '0');
      s.append(h('div', { class: 'end-wrap' },
        h('div', { class: 'end-card card' },
          h('div', { class: 'end-trophy' }, icon('trophy')),
          h('h2', {}, msg),
          scoreEl, h('div', { class: 'end-label' }, 'points'),
          h('div', { class: 'end-stats' },
            stat(`${S.correct}/${S.scored}`, 'correct'), stat(acc + '%', 'accuracy'), stat(S.bestStreak, 'best streak'))),
        h('div', { class: 'end-actions' }, again, exit)));
      countUp(scoreEl, 0, S.score, 1400);
      if (acc >= 50) TS.confetti(colors);
    } else {
      const list = ranked();
      const podium = [list[1], list[0], list[2]];
      s.append(h('div', { class: 'end-wrap' },
        h('h2', { class: 'board-title' }, icon('trophy'), 'Final results'),
        h('div', { class: 'podium' }, podium.map((p, k) => p ? h('div', { class: 'pod pod-' + [2, 1, 3][k], style: { '--c': playerColor(p.i), '--fg': TS.readableOn(playerColor(p.i)) } },
          h('div', { class: 'pod-name' }, p.name),
          h('div', { class: 'pod-score' }, p.score.toLocaleString()),
          h('div', { class: 'pod-block' }, [2, 1, 3][k])) : h('div', { class: 'pod empty' }))),
        list.length > 3 && h('div', { class: 'pod-rest' }, list.slice(3, 10).map((p, r) => h('span', { class: 'pill' }, `${r + 4}. ${p.name} · ${p.score.toLocaleString()}`))),
        h('div', { class: 'end-actions' }, again, exit)));
      TS.confetti(colors);
    }
    TS.sound.play('fanfare');
    S.onNext = null;
  }
  const stat = (v, label) => h('div', { class: 'stat' }, h('b', {}, v), h('small', {}, label));
  function countUp(el, from, to, ms) {
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (to - from) * e).toLocaleString();
      if (k < 1 && document.body.contains(el)) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Slideshow: the host reads, then reveals ---------- */
  function showSlideshow(revealed) {
    const q = curQ();
    S.phase = 'show';
    S.progress = () => (S.board ? TS.cellLabel(S.quiz, q) + ' · ' : '') + `${S.qi + 1} / ${S.order.length}`;
    renderHud();
    const s = frame('show');
    const last = S.qi >= S.order.length - 1;
    const goNext = () => (last ? showSlideshowEnd() : (S.qi++, showSlideshow(false)));
    const goBack = () => { if (revealed) showSlideshow(false); else if (S.qi > 0) { S.qi--; showSlideshow(false); } };
    const doReveal = () => { TS.sound.play('reveal'); showSlideshow(true); };
    const answerable = q.type !== 'slide';
    const main = revealed || !answerable ? goNext : doReveal;
    const nav = h('div', { class: 'ss-nav' },
      h('button', { class: 'p-btn ghost', onclick: goBack, disabled: S.qi === 0 && !revealed, 'data-tip': 'Left arrow' }, icon('left'), 'Back'),
      h('div', { class: 'ss-dots' }, S.order.map((_, i) => h('i', { class: i < S.qi ? 'done' : i === S.qi ? 'on' : '' }))),
      h('button', { class: 'p-btn big', onclick: main, 'data-tip': 'Enter, Space or right arrow' },
        icon(answerable && !revealed ? 'eye' : last ? 'flag' : 'arrow'),
        answerable && !revealed ? 'Reveal answer' : last ? 'Finish' : 'Next question'));

    if (!answerable) {
      const c = slideContent(q, h('div'));
      s.append(c, nav);
    } else {
      const choices = S.showChoices && (q.type === 'choice' || q.type === 'truefalse');
      const c = h('div', { class: 'ss-content' + (q.image ? ' has-img' : '') });
      c.append(h('div', { class: 'ss-tags' },
        S.board ? h('span', { class: 'pill big accent' }, TS.cellLabel(S.quiz, q)) : h('span', { class: 'pill big' }, `Question ${S.qi + 1}`),
        !S.board && q.points === 'double' && h('span', { class: 'pill big accent' }, icon('star'), 'Double points')));
      c.append(h('div', { class: 'ss-q card' + lenCls(q.text) + (q.image || choices ? ' small' : '') }, q.text));
      if (q.image) c.append(h('div', { class: 's-media has-img ss-media fit-' + q.imageFit }, h('img', { src: q.image, alt: '' })));
      if (choices) {
        const grid = answerGrid(q, { readonly: true });
        if (revealed) markAnswers(grid, q, null);
        c.append(grid);
      }
      if (revealed) {
        c.append(h('div', { class: 'ss-answer card' },
          h('div', { class: 'ss-answer-label' }, icon('check'), 'Answer'),
          h('div', { class: 'ss-answer-text' }, correctText(q)),
          q.note && h('p', { class: 'note' }, icon('info'), q.note)));
      }
      s.append(c, nav);
    }
    S.onNext = main;
    S.onBack = goBack;
  }
  function showSlideshowEnd() {
    S.phase = 'end';
    S.progress = null;
    renderHud();
    const s = frame('end');
    s.append(h('div', { class: 'end-wrap' },
      h('div', { class: 'end-card card' },
        h('div', { class: 'end-trophy' }, icon('flag')),
        h('h2', {}, "That's the end!"),
        h('div', { class: 'end-label' }, `${S.order.length} question${S.order.length === 1 ? '' : 's'} shown`)),
      h('div', { class: 'end-actions' },
        btn('Start over', 'undo', () => { S.qi = 0; showSlideshow(false); }, 'big'),
        btn('Done', 'check', () => P.stop(), 'big ghost'))));
    TS.sound.play('fanfare');
    S.onBack = () => showSlideshow(true);
  }

  /* ---------- The modes ---------- */
  MODES.solo = {
    order: 1, label: 'Solo', icon: 'user', desc: 'Answer yourself. Faster answers score more.',
    fits: q => !TS.isBoard(q),
    begin: () => countdown(beginQuestions)
  };
  MODES.group = {
    order: 2, label: 'Group, one screen', icon: 'users', desc: 'Players answer out loud. You tap who got it right.',
    fits: q => !TS.isBoard(q),
    needsPlayers: 'Add at least one player or team first.',
    panel: () => K.playersPanel('Type a player or team name, press Enter', 'No players yet. Add the names of the people or teams playing.'),
    begin: () => countdown(beginQuestions)
  };
  MODES.slideshow = {
    order: 9, label: 'Slideshow', icon: 'slides', desc: 'You read each question, then click to show the answer.',
    fits: () => true,
    panel: () => h('div', { class: 'p-group card p-opts' },
      K.toggle('Show the answer choices on screen', S.showChoices, v => { S.showChoices = v; }),
      h('div', { class: 'p-note' }, 'No timer and no scores. Use the arrow keys or the buttons to move through the questions.')),
    begin: () => { S.qi = 0; showSlideshow(false); }
  };

  // Everything the mode files need.
  Object.assign(K, {
    state: () => S, frame, renderHud, later, btn, lenCls, playerColor, timerRing, startTimer, stopTimer, answerGrid, markAnswers,
    correctText, speedPoints, countdown, showBoard, showEnd, countUp, ranked, slideContent, stage: () => stageWrap,
    stop: () => P.stop(), toggleFs, showSetup, nextButton
  });

  /* ---------- Keyboard ---------- */
  function onKey(e) {
    if (!S || document.querySelector('.modal-back')) return;
    if (e.key === 'Escape') { e.preventDefault(); askExit(); return; }
    if (TS.isTyping(document.activeElement)) return;
    if (S.onDigit && /^[1-9]$/.test(e.key)) { e.preventDefault(); S.onDigit(Number(e.key)); return; }
    if (e.key === 'ArrowLeft' && S.onBack) { e.preventDefault(); S.onBack(); return; }
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') && S.onNext) {
      e.preventDefault();
      S.onNext();
    }
  }
})(window.TS);
