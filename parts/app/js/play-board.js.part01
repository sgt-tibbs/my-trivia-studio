/* Trivia Studio - Board game mode (Jeopardy-style).
   The board: one column per topic, one row per point value. Teams take turns picking a square;
   the host reads the question, reveals the answer and taps who got it right. Used squares grey out.
   Uses the shared kit from play.js (TS.play.kit). */
(function (TS) {
  'use strict';
  const { h, icon } = TS;
  const K = TS.play.kit;
  let S = null;
  const key = q => q.cell.c + ':' + q.cell.r;

  TS.play.modes.board = {
    order: 1, label: 'Board game', icon: 'board', desc: 'Teams pick a topic and points. Used squares grey out.',
    fits: q => TS.isBoard(q),
    needsPlayers: 'Add at least one team first.',
    panel() {
      S = K.state();
      if (!S.bd) S.bd = { timer: true, penalty: false };
      if (!S.bd.choicesSet) { S.showChoices = true; S.bd.choicesSet = true; } // choices on by default for boards
      return h('div', { class: 'setup-stack' },
        K.playersPanel('Type a team name, press Enter', 'No teams yet. Add 2 to 6 teams (or players).'),
        h('div', { class: 'p-group card p-opts' },
          K.toggle('Show the answer choices', S.showChoices, v => { S.showChoices = v; }),
          K.toggle('Countdown timer on each question', S.bd.timer, v => { S.bd.timer = v; }),
          K.toggle('Wrong answers lose points', S.bd.penalty, v => { S.bd.penalty = v; })));
    },
    begin() {
      S = K.state();
      S.bd.used = {};
      S.restart = () => { S.players.forEach(p => { p.score = 0; p.gain = 0; }); S.bd.used = {}; showGrid(); };
      showGrid();
    }
  };

  const questions = () => S.order.map(i => S.quiz.questions[i]);
  const usedCount = () => Object.keys(S.bd.used).length;
  const allUsed = () => usedCount() >= S.order.length;

  function setHud() {
    S.progress = () => `${usedCount()} / ${S.order.length} played`;
    S.hudExtra = () => S.phase === 'end' ? null : h('button', { class: 'hud-btn wide', 'data-tip': 'Finish now and show the results', onclick: endEarly }, icon('flag'), h('span', {}, 'End game'));
  }
  async function endEarly() {
    if (allUsed() || await TS.confirm('End the game now?', 'The squares left will not be played.', { ok: 'Show results' })) K.showEnd();
  }

  /* ---------- The board ---------- */
  function showGrid() {
    S.phase = 'grid';
    setHud();
    K.renderHud();
    const s = K.frame('gb');
    const b = S.quiz.board;
    const byCell = {};
    questions().forEach(q => { byCell[key(q)] = q; });
    const grid = h('div', { class: 'gb-grid', style: { gridTemplateColumns: `repeat(${b.categories.length}, minmax(0, 1fr))`, gridTemplateRows: `auto repeat(${b.values.length}, minmax(0, 1fr))` } });
    b.categories.forEach((name, c) => grid.append(h('div', { class: 'gb-cat card', style: { animationDelay: c * 50 + 'ms' } }, h('span', {}, name))));
    b.values.forEach((v, r) => b.categories.forEach((_, c) => {
      const q = byCell[c + ':' + r];
      const used = q && S.bd.used[key(q)];
      const delay = { animationDelay: (r * 60 + c * 30 + 150) + 'ms' };
      if (!q) { grid.append(h('div', { class: 'gb-cell none', style: delay })); return; }
      grid.append(h('button', {
        class: 'gb-cell card' + (used ? ' used' : ''), style: delay, disabled: !!used,
        'aria-label': `${b.categories[c]} for ${v}`, onclick: () => openCell(q)
      },
        h('b', {}, v.toLocaleString()),
        used && used.right.length > 0 && h('span', { class: 'gb-won' }, used.right.map(i => h('i', { style: { background: K.playerColor(i) }, title: S.players[i].name })))));
    }));
    const teams = h('div', { class: 'gb-teams' }, S.players.map((p, i) => teamCard(p, i)));
    const finished = allUsed();
    s.append(h('div', { class: 'gb-wrap' + (finished ? ' finished' : '') }, grid,
      h('div', { class: 'gb-foot' }, teams,
        finished && K.btn('Final results', 'trophy', () => K.showEnd(), 'big'))));
    S.onNext = finished ? () => K.showEnd() : null;
    if (finished) TS.sound.play('fanfare');
  }
  function teamCard(p, i) {
    const step = Math.min(...S.quiz.board.values);
    const scoreEl = h('b', { class: 'gb-score' }, p.score.toLocaleString());
    const adjust = d => { p.score += d; scoreEl.textContent = p.score.toLocaleString(); TS.sound.play('pop'); };
    return h('div', { class: 'gb-team card', style: { '--c': K.playerColor(i), '--fg': TS.readableOn(K.playerColor(i)) } },
      h('span', { class: 'gb-team-name' }, p.name),
      scoreEl,
      h('span', { class: 'gb-adjust' },
        h('button', { 'aria-label': 'Take away ' + step, 'data-tip': '−' + step, onclick: () => adjust(-step) }, '−'),
        h('button', { 'aria-label': 'Add ' + step, 'data-tip': '+' + step, onclick: () => adjust(step) }, '+')));
  }

  /* ---------- One square ---------- */
  function openCell(q) {
    TS.sound.play('pop');
    showClue(q, false, null);
  }
  // marks: team index -> 'right' | 'wrong'
  function showClue(q, revealed, marks) {
    S.phase = 'clue';
    K.renderHud();
    const s = K.frame('show gb-clue');
    const value = S.quiz.board.values[q.cell.r];
    const choices = S.showChoices && (q.type === 'choice' || q.type === 'truefalse');
    const c = h('div', { class: 'ss-content' + (q.image ? ' has-img' : '') });
    c.append(h('div', { class: 'ss-tags' },
      h('span', { class: 'pill big' }, S.quiz.board.categories[q.cell.c]),
      h('span', { class: 'pill big accent' }, icon('star'), value.toLocaleString())));
    c.append(h('div', { class: 'ss-q card' + K.lenCls(q.text) + (q.image || choices ? ' small' : '') }, q.text));
    if (q.image) c.append(h('div', { class: 's-media has-img ss-media fit-' + q.imageFit }, h('img', { src: q.image, alt: '' })));
    if (choices) {
      const grid = K.answerGrid(q, { readonly: true });
      if (revealed) K.markAnswers(grid, q, null);
      c.append(grid);
    }

    let timer = null;
    if (!revealed && S.bd.timer) {
      timer = K.timerRing(q.time);
      timer.el.classList.add('small');
    }
    const back = () => { K.stopTimer(); showGrid(); };
    const reveal = () => { K.stopTimer(); TS.sound.play('reveal'); showClue(q, true, new Map()); };
    if (revealed) {
      const who = h('div', { class: 'who' }, S.players.map((p, i) => {
        const b = h('button', { class: 'who-chip', style: { '--c': K.playerColor(i), '--fg': TS.readableOn(K.playerColor(i)) } }, icon('check'), p.name);
        const paint = () => {
          const m = marks.get(i);
          b.classList.toggle('on', m === 'right');
          b.classList.toggle('lost', m === 'wrong');
          b.querySelector('.ico').replaceWith(icon(m === 'wrong' ? 'x' : 'check'));
        };
        b.addEventListener('click', () => {
          const m = marks.get(i);
          const nextMark = !m ? 'right' : m === 'right' && S.bd.penalty ? 'wrong' : null;
          if (nextMark) marks.set(i, nextMark); else marks.delete(i);
          if (nextMark === 'right') TS.sound.play('correct'); else if (nextMark === 'wrong') TS.sound.play('wrong');
          paint();
        });
        paint();
        return b;
      }));
      S.onDigit = n => { const b = who.children[n - 1]; if (b) b.click(); };
      c.append(h('div', { class: 'ss-answer card' },
        h('div', { class: 'ss-answer-label' }, icon('check'), 'Answer'),
        h('div', { class: 'ss-answer-text' }, K.correctText(q)),
        q.note && h('p', { class: 'note' }, icon('info'), q.note),
        h('div', { class: 'gb-who-label' }, S.bd.penalty ? 'Tap a team once if they got it right, twice if they got it wrong:' : 'Tap who got it right:'),
        who));
    }
    const done = () => {
      const right = [], wrong = [];
      marks.forEach((m, i) => (m === 'right' ? right : wrong).push(i));
      right.forEach(i => { S.players[i].score += value; });
      if (S.bd.penalty) wrong.forEach(i => { S.players[i].score -= value; });
      S.bd.used[key(q)] = { right, wrong };
      showGrid();
    };
    const nav = h('div', { class: 'ss-nav' },
      revealed ? h('span') : h('button', { class: 'p-btn ghost', onclick: back, 'data-tip': 'Back to the board without playing this square' }, icon('left'), 'Back'),
      timer ? timer.el : h('span'),
      revealed ? K.btn('Back to the board', 'grid', done, 'big') : K.btn('Reveal answer', 'eye', reveal, 'big'));
    s.append(c, nav);
    S.onNext = revealed ? done : reveal;
    S.onBack = revealed ? null : back;
    if (timer) K.startTimer(q.time, () => { timer.done(false); TS.sound.play('wrong'); }, timer);
  }
})(window.TS);
