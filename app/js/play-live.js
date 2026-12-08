/* Trivia Studio - Live mode: everyone answers on their own phone, like Kahoot.
   Needs the live server running on this computer (app/live_server.py, started by "Start live server.bat").
   This screen is the host: it shows the questions and scores, and the server passes answers in from the phones
   (app/join.html) and the game state out to them. Scoring is the same as Solo: faster answers score more.
   Uses the shared kit from play.js (TS.play.kit). */
(function (TS) {
  'use strict';
  const { h, icon } = TS;
  const K = TS.play.kit;
  const PORT = 8765;
  let S = null;

  // The host page is usually opened from disk (file://); the server is then on this computer at PORT.
  const base = () => (/^https?:$/.test(location.protocol) ? location.origin : `http://localhost:${PORT}`);
  async function api(path, body, ms = 6000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(base() + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.ok === false) throw new Error(j.error || 'The live server did not answer.');
      return j;
    } finally { clearTimeout(t); }
  }
  const pretty = url => url.replace(/^https?:\/\//, '');
  const pinText = pin => pin.slice(0, 3) + ' ' + pin.slice(3);

  TS.play.modes.live = {
    order: 3, label: 'Live, on phones', icon: 'phone', desc: 'Everyone answers on their own phone, like Kahoot.',
    fits: q => !TS.isBoard(q),
    panel() {
      S = K.state();
      if (!S.lv) S.lv = {};
      const box = h('div', { class: 'p-group card lv-check' });
      checkServer(box);
      return box;
    },
    canStart() {
      if (!S.lv || !S.lv.info) { TS.toast('Start the live server first: follow the steps on screen.', { kind: 'error' }); return false; }
      return true;
    },
    begin() { openLobby(); }
  };

  /* ---------- Is the server running? ---------- */
  async function checkServer(box) {
    box.innerHTML = '';
    box.append(h('div', { class: 'lv-status' }, h('span', { class: 'lv-spin' }), 'Looking for the live server…'));
    try {
      S.lv.info = await api('/api/info', null, 2500);
    } catch (e) {
      S.lv.info = null;
    }
    if (!S || !box.isConnected) return;
    box.innerHTML = '';
    if (S.lv.info) {
      const url = S.lv.info.urls[0];
      box.append(h('div', { class: 'lv-status ok' }, icon('wifi'), h('span', {}, 'Live server is running. ',
        url ? ['Players will join at ', h('b', {}, pretty(url))] : 'No network address found: connect this computer to Wi-Fi.')),
        h('div', { class: 'p-note' }, 'Phones must be on the same Wi-Fi as this computer. You will get a game PIN on the next screen.'));
    } else {
      box.append(
        h('div', { class: 'lv-status no' }, icon('alert'), 'The live server is not running yet.'),
        h('ol', { class: 'lv-steps' },
          h('li', {}, 'In the Trivia Studio folder, double-click ', h('b', {}, 'Start live server.bat'), '.'),
          h('li', {}, 'Leave the black window that opens running while you play.'),
          h('li', {}, 'Click ', h('b', {}, 'Try again'), ' below.')),
        h('div', { class: 'lv-row' }, K.btn('Try again', 'refresh', () => checkServer(box), 'ghost'),
          h('span', { class: 'p-note' }, 'Phones must be on the same Wi-Fi as this computer.')));
    }
  }

  /* ---------- Talking to the server ---------- */
  function phoneTheme() {
    const t = TS.clone(S.quiz.theme);
    if (t.bg.type === 'image') t.bg.type = 'solid';
    t.bg.image = '';
    return t;
  }
  function publish(pub, priv) {
    const g = S.lv.game;
    if (!g) return;
    const body = { pin: g.pin, key: g.key, public: Object.assign({ title: S.quiz.title, theme: S.lv.theme, total: S.order.length }, pub), private: priv || {} };
    api('/api/host/state', body).then(() => setOffline(false)).catch(() => setOffline(true));
  }
  function setOffline(off) {
    if (!S || S.lv.offline === off) return;
    S.lv.offline = off;
    K.renderHud();
    if (off) TS.toast('Lost contact with the live server. Is its window still open?', { kind: 'error' });
  }
  function connect() {
    const g = S.lv.game;
    const es = new EventSource(`${base()}/api/host/events?pin=${g.pin}&key=${encodeURIComponent(g.key)}`);
    const parse = fn => e => { if (S && S.lv.es === es) fn(JSON.parse(e.data)); };
    es.addEventListener('hello', parse(d => { d.players.forEach(p => addPlayer(p, true)); setOffline(false); }));
    es.addEventListener('join', parse(d => addPlayer(d)));
    es.addEventListener('answer', parse(onAnswer));
    es.onerror = () => { if (S && S.lv.es === es && es.readyState === EventSource.CLOSED) setOffline(true); };
    S.lv.es = es;
  }

  async function openLobby() {
    S = K.state();
    if (!S.lv.game) {
      try {
        S.lv.game = await api('/api/host/create', {});
      } catch (e) {
        TS.toast('Could not start a live game: ' + e.message, { kind: 'error' });
        return K.showSetup();
      }
      S.lv.theme = phoneTheme();
      S.lv.seq = 0;
      S.players = [];
      connect();
      const g = S.lv.game;
      S.cleanup.push(() => {
        if (S.lv.es) S.lv.es.close();
        fetch(base() + '/api/host/end', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: g.pin, key: g.key }), keepalive: true }).catch(() => {});
      });
    }
    S.restart = () => { S.players.forEach(p => { p.score = 0; p.streak = 0; p.gain = 0; }); S.qi = 0; showLobby(); };
    S.hudExtra = () => h('div', { class: 'pill lv-hud' + (S.lv.offline ? ' off' : ''), 'data-tip': S.lv.offline ? 'Not connected to the live server' : 'Late players can still join with this PIN' },
      icon(S.lv.offline ? 'alert' : 'phone'), 'PIN ', h('b', {}, pinText(S.lv.game.pin)), h('span', { class: 'lv-hud-n' }, ' · ' + S.players.length));
    showLobby();
  }

  function addPlayer(p, quiet) {
    if (!S || !p || S.players.some(x => x.id === p.id)) return;
    S.players.push({ id: p.id, name: p.name, score: 0, streak: 0, gain: 0 });
    if (!quiet) TS.sound.play('pop');
    if (S.phase === 'lobby' && S.lv.drawPlayers) S.lv.drawPlayers(p.id);
    else K.renderHud();
  }

  /* ---------- Lobby ---------- */
  function showLobby() {
    S.phase = 'lobby';
    S.progress = null;
    K.renderHud();
    const s = K.frame('lv-lobby');
    const g = S.lv.game;
    const urls = (S.lv.info && S.lv.info.urls) || [];
    const count = h('div', { class: 'lv-count' });
    const chips = h('div', { class: 'lv-chips' });
    const start = K.btn('Start game', 'play', startLive, 'big');
    S.lv.drawPlayers = newId => {
      chips.innerHTML = '';
      const n = S.players.length;
      count.innerHTML = '';
      count.append(icon('users'), n ? `${n} player${n === 1 ? '' : 's'}` : 'Waiting for players…');
      S.players.forEach((p, i) => chips.append(h('button', {
        class: 'lv-chip' + (p.id === newId ? ' new' : ''), style: { background: K.playerColor(i), color: TS.readableOn(K.playerColor(i)) },
        'data-tip': 'Click to remove', onclick: () => kick(p)
      }, p.name)));
      if (!n) chips.append(h('div', { class: 'lv-wait' }, h('span'), h('span'), h('span')));
      start.disabled = !n;
      K.renderHud();
    };
    s.append(h('div', { class: 'lv-wrap' },
      h('div', { class: 'lv-join card' },
        h('div', { class: 'lv-step' }, icon('phone'), 'On your phone, go to'),
        h('div', { class: 'lv-url' }, urls[0] ? pretty(urls[0]) : 'this computer’s address :' + PORT + '/join'),
        h('div', { class: 'lv-step' }, 'and enter the game PIN'),
        h('div', { class: 'lv-pin' }, pinText(g.pin)),
        urls.length > 1 && h('div', { class: 'lv-alt' }, 'Not loading? Try ', urls.slice(1, 3).map(pretty).join(' or '))),
      h('div', { class: 'lv-side' },
        count, chips,
        h('div', { class: 'lv-foot' }, start, h('div', { class: 'p-note' }, 'Players can join late. Click a name to remove it.')))));
    S.lv.drawPlayers();
    publish({ phase: 'lobby' });
    S.onNext = startLive;
  }
  async function kick(p) {
    const g = S.lv.game;
    S.players = S.players.filter(x => x !== p);
    S.lv.drawPlayers();
    try { await api('/api/host/kick', { pin: g.pin, key: g.key, id: p.id }); } catch (e) { /* the list is already updated */ }
  }

  function startLive() {
    if (!S.players.length) { TS.toast('Wait for at least one player to join.', { kind: 'error' }); return; }
    S.lv.drawPlayers = null;
    S.qi = 0;
    publish({ phase: 'count' });
    K.countdown(showIntro);
  }

  /* ---------- Questions ---------- */
  const curQ = () => S.quiz.questions[S.order[S.qi]];
  function showIntro() {
    const q = curQ();
    if (q.type === 'slide') return showSlide();
    S.phase = 'intro';
    K.renderHud();
    const s = K.frame('intro');
    const ms = 3000;
    s.append(h('div', { class: 'intro-wrap' },
      h('div', { class: 'intro-tags' },
        h('span', { class: 'pill big' }, `Question ${S.qi + 1} of ${S.order.length}`),
        q.points === 'double' && h('span', { class: 'pill big accent' }, icon('star'), 'Double points!')),
      h('div', { class: 'intro-q card' + K.lenCls(q.text) }, q.text),
      h('div', { class: 'intro-bar' }, h('i', { style: { animationDuration: ms + 'ms' } }))));
    publish({ phase: 'intro', n: S.qi + 1, text: q.text, double: q.points === 'double' });
    S.onNext = showQuestion;
    K.later(showQuestion, ms);
  }
  function showSlide() {
    const q = curQ();
    S.phase = 'slide';
    K.renderHud();
    const s = K.frame('info');
    s.append(K.slideContent(q, K.nextButton()));
    publish({ phase: 'slide', text: q.text });
    S.onNext = next;
  }

  function showQuestion() {
    const q = curQ();
    S.phase = 'answer';
    K.renderHud();
    const s = K.frame('question');
    const c = h('div', { class: 's-content type-' + q.type + (q.image ? '' : ' no-media') });
    const qCard = h('div', { class: 's-question card' + K.lenCls(q.text) }, q.text);
    if (q.image) c.append(qCard);
    const mid = h('div', { class: 's-mid' });
    const timer = K.timerRing(q.time);
    S.lv.media = h('div', { class: 's-media' + (q.image ? ' has-img fit-' + q.imageFit : ' center') }, q.image ? h('img', { src: q.image, alt: '' }) : qCard);
    S.lv.counter = h('b', {}, '0');
    S.lv.side = h('div', { class: 's-side' }, h('button', { class: 'p-btn round lv-answered', onclick: reveal, 'data-tip': 'Stop and show the answer (Enter)' },
      S.lv.counter, h('span', {}, 'answers')));
    mid.append(timer.el, S.lv.media, S.lv.side);
    c.append(mid);
    let answers = [];
    if (q.type === 'choice' || q.type === 'truefalse') {
      S.lv.grid = K.answerGrid(q, { readonly: true });
      answers = Array.from(S.lv.grid.children).map(b => ({ ai: Number(b.dataset.ai), text: q.answers[Number(b.dataset.ai)].text }));
      c.append(S.lv.grid);
    } else {
      S.lv.grid = null;
      c.append(h('div', { class: 's-typed-play card group' }, icon('phone'), 'Type your answer on your phone!'));
    }
    s.append(c);
    S.lv.seq += 1;
    S.lv.answers = new Map();
    publish({ phase: 'question', q: S.lv.seq, n: S.qi + 1, type: q.type, text: q.text, answers, time: q.time, double: q.points === 'double' });
    S.onNext = reveal;
    K.startTimer(q.time, reveal, timer);
  }

  function onAnswer(d) {
    if (!S || S.phase !== 'answer' || d.q !== S.lv.seq || S.lv.answers.has(d.id) || !S.players.some(p => p.id === d.id)) return;
    S.lv.answers.set(d.id, d);
    S.lv.counter.textContent = S.lv.answers.size;
    S.lv.counter.classList.remove('bump'); void S.lv.counter.offsetWidth; S.lv.counter.classList.add('bump');
    if (S.lv.answers.size >= S.players.length) K.later(reveal, 700);
  }

  function isRight(q, answer) {
    if (q.type === 'typed') return typeof answer === 'string' && TS.answerMatches(answer, q.accepted);
    return Number.isInteger(answer) && !!(q.answers[answer] && q.answers[answer].correct);
  }

  function reveal() {
    if (!S || S.phase !== 'answer') return;
    K.stopTimer();
    S.phase = 'reveal';
    const q = curQ();
    const base = TS.POINTS[q.points];
    const counts = {};
    let right = 0;
    S.players.forEach(p => {
      const a = S.lv.answers.get(p.id);
      p.gain = 0;
      p.last = a ? (isRight(q, a.answer) ? 'right' : 'wrong') : 'none';
      if (a && Number.isInteger(a.answer)) counts[a.answer] = (counts[a.answer] || 0) + 1;
      if (p.last === 'right') {
        right++;
        p.streak++;
        p.gain = K.speedPoints(base, a.ms, q.time * 1000, p.streak);
        p.score += p.gain;
      } else p.streak = 0;
    });
    if (S.lv.grid) {
      K.markAnswers(S.lv.grid, q, null);
      TS.$$('.s-answer', S.lv.grid).forEach(b => b.append(h('span', { class: 'lv-tally' }, icon('users'), counts[Number(b.dataset.ai)] || 0)));
    }
    K.state().timer.done(true);
    const n = S.players.length;
    const card = h('div', { class: 'result card' });
    TS.append(card, [
      h('div', { class: 'r-head' }, icon('users'), `${right} of ${n} got it right`),
      h('div', { class: 'r-answer' }, 'Answer: ', h('b', {}, K.correctText(q))),
      q.note && h('p', { class: 'note' }, icon('info'), q.note)]);
    if (q.image) { S.lv.media.innerHTML = ''; S.lv.media.className = 's-media center'; S.lv.media.append(card); }
    else { S.lv.media.classList.add('stack'); S.lv.media.append(card); }
    S.lv.side.innerHTML = '';
    S.lv.side.append(K.nextButton());
    TS.sound.play('reveal');
    publish({ phase: 'reveal', answer: K.correctText(q), right, players: n }, privates(p => ({
      result: p.last, gain: p.gain, streak: p.streak
    })));
    S.onNext = next;
  }
  // Each phone's own score and place, plus anything extra.
  function privates(extra) {
    const out = {};
    // Players on the same score share a place.
    K.ranked().forEach(p => {
      const rank = 1 + S.players.filter(o => o.score > p.score).length;
      out[p.id] = Object.assign({ score: p.score, rank, of: S.players.length }, extra ? extra(S.players[p.i]) : {});
    });
    return out;
  }

  function next() {
    if (S.qi >= S.order.length - 1) return end();
    const go = () => { S.qi++; showIntro(); };
    if (S.phase === 'reveal' && S.quiz.settings.leaderboard && S.players.length > 1) {
      publish({ phase: 'board' }, privates());
      return K.showBoard(go);
    }
    go();
  }
  function end() {
    publish({ phase: 'end' }, privates());
    K.showEnd();
  }
})(window.TS);
