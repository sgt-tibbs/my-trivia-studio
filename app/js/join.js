/* Trivia Studio - the phone page for Live games (join.html).
   A player types the game PIN and a nickname, then this page follows the host screen:
   it shows the answer buttons while a question is open and the player's own result after each one.
   The live server (live_server.py) passes the game state in (Server-Sent Events) and the answers out. */
(function (TS) {
  'use strict';
  const { h, icon } = TS;
  const root = document.getElementById('jn');
  const SAVE = 'ts-join';
  let me = null;          // { pin, id, token, name }
  let es = null, retries = 0, retryTimer = null;
  let state = null;       // last state from the server
  let answeredQ = null;   // the question this phone has answered
  let themeKey = '';
  let barTimer = null;

  /* ---------- Look ---------- */
  function applyTheme(theme) {
    const t = TS.normalizeTheme(theme || { preset: 'aurora' });
    const k = JSON.stringify(t);
    if (k === themeKey) return;
    themeKey = k;
    document.body.setAttribute('style', Object.entries(TS.themeVars(t)).map(([p, v]) => `${p}:${v}`).join(';'));
    const old = document.querySelector('body > .bg');
    if (old) old.remove();
    document.body.prepend(TS.backgroundLayer(t, { patternScale: 1 }));
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = t.bg.type === 'solid' ? t.bg.color : t.bg.colors[0];
  }

  function screen(cls, ...kids) {
    clearInterval(barTimer);
    root.innerHTML = '';
    const top = me ? h('header', { class: 'jn-top' },
      h('span', { class: 'jn-name' }, icon('user'), me.name),
      state && state.private && state.private.score != null && h('span', { class: 'jn-score' }, icon('star'), state.private.score.toLocaleString())) : null;
    const main = h('main', { class: 'jn-screen ' + cls });
    TS.append(main, kids);
    TS.append(root, [top, main]);
    return main;
  }
  const big = (ic, title, text) => [h('div', { class: 'jn-icon' }, icon(ic)), h('h1', {}, title), text && h('p', {}, text)];
  const dots = () => h('div', { class: 'jn-dots' }, h('i'), h('i'), h('i'));
  const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  /* ---------- Joining ---------- */
  function showJoin(msg) {
    applyTheme(null);
    const params = new URLSearchParams(location.search);
    const pin = h('input', { class: 'jn-input pin', inputmode: 'numeric', autocomplete: 'off', maxlength: 7, placeholder: 'Game PIN', 'aria-label': 'Game PIN', value: params.get('pin') || '' });
    const name = h('input', { class: 'jn-input', autocomplete: 'nickname', maxlength: 16, placeholder: 'Your nickname', 'aria-label': 'Nickname', value: localStorage.getItem('ts-nick') || '' });
    const err = h('div', { class: 'jn-error' }, msg || '');
    const go = h('button', { class: 'jn-btn', type: 'submit' }, 'Join game', icon('arrow'));
    const form = h('form', { class: 'jn-card' }, pin, name, go, err);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.textContent = '';
      const p = pin.value.replace(/\D/g, ''), n = name.value.trim();
      if (p.length !== 6) { err.textContent = 'The PIN has 6 numbers: look at the big screen.'; pin.focus(); return; }
      if (!n) { err.textContent = 'Type a nickname.'; name.focus(); return; }
      go.disabled = true;
      try {
        const r = await post('/api/join', { pin: p, name: n });
        localStorage.setItem('ts-nick', n);
        me = { pin: p, id: r.id, token: r.token, name: r.name };
        sessionStorage.setItem(SAVE, JSON.stringify(me));
        connect();
      } catch (ex) {
        err.textContent = ex.message;
        go.disabled = false;
      }
    });
    screen('join',
      h('div', { class: 'jn-logo' }, h('span', {}, '?'), h('b', {}, 'Trivia Studio')),
      form);
    (pin.value ? name : pin).focus();
  }

  async function post(path, body) {
    let r;
    try {
      r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch (e) { throw new Error('Cannot reach the game. Are you on the same Wi-Fi as the big screen?'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.error || 'Something went wrong. Try again.');
    return j;
  }

  /* ---------- Following the game ---------- */
  function connect() {
    if (es) es.close();
    clearTimeout(retryTimer);
    es = new EventSource(`/api/play/events?pin=${me.pin}&id=${me.id}&token=${encodeURIComponent(me.token)}`);
    es.addEventListener('state', e => { retries = 0; setOffline(false); render(JSON.parse(e.data)); });
    es.addEventListener('kicked', () => leave('The host removed you from the game.'));
    es.addEventListener('ended', () => leave('The game has ended. Thanks for playing!'));
    es.onerror = () => {
      setOffline(true);
      if (es.readyState === EventSource.CLOSED) {
        retries += 1;
        if (retries > 8) return leave('Lost contact with the game.');
        retryTimer = setTimeout(connect, 1500 * retries);
      }
    };
  }
  function setOffline(off) { document.body.classList.toggle('jn-offline', off); }
  function leave(msg) {
    if (es) es.close();
    es = null;
    sessionStorage.removeItem(SAVE);
    const name = me && me.name;
    me = null; state = null;
    screen('done', ...big('flag', name ? 'Bye, ' + name + '!' : 'Bye!', msg),
      h('button', { class: 'jn-btn', onclick: () => showJoin() }, 'Join another game'));
  }

  function render(s) {
    state = s;
    const p = s.public || {}, mine = s.private || {};
    applyTheme(p.theme);
    if (p.title) document.title = p.title + ' · Trivia Studio';
    switch (p.phase) {
      case 'lobby':
        return screen('lobby', ...big('check', "You're in!", 'Look for your name on the big screen.'), dots());
      case 'count':
        return screen('count', h('h1', { class: 'jn-huge' }, 'Get ready!'), dots());
      case 'intro':
        return screen('intro', h('div', { class: 'jn-tag' }, `Question ${p.n} of ${p.total}`), p.double && h('div', { class: 'jn-tag accent' }, icon('star'), 'Double points'), h('h2', { class: 'jn-q' }, p.text));
      case 'question':
        if (answeredQ === p.q || s.answered) return showAnswered();
        return showQuestion(p);
      case 'reveal':
        return showResult(p, mine);
      case 'slide':
        return screen('slide', ...big('eye', 'Eyes on the big screen', p.text));
      case 'board':
        return screen('rank', h('div', { class: 'jn-place' }, ordinal(mine.rank || 0)), h('p', {}, `place of ${mine.of || 0}`), h('div', { class: 'jn-points' }, (mine.score || 0).toLocaleString() + ' points'));
      case 'end':
        return showEnd(mine);
      default:
        return screen('lobby', dots());
    }
  }

  function showQuestion(p) {
    const theme = TS.normalizeTheme(p.theme);
    const send = async answer => {
      answeredQ = p.q;
      if (navigator.vibrate) navigator.vibrate(30);
      showAnswered();
      try { await post('/api/answer', { pin: me.pin, id: me.id, token: me.token, q: p.q, answer }); }
      catch (e) { screen('late', ...big('clock', 'Not counted', e.message)); }
    };
    const bar = h('div', { class: 'jn-bar' }, h('i'));
    const startedAt = Date.now();
    barTimer = setInterval(() => {
      const left = Math.max(0, 1 - (Date.now() - startedAt) / (p.time * 1000));
      bar.firstChild.style.width = left * 100 + '%';
      if (!left) clearInterval(barTimer);
    }, 200);
    if (p.type === 'typed') {
      const inp = h('input', { class: 'jn-input big', autocomplete: 'off', autocapitalize: 'off', maxlength: 80, placeholder: 'Type your answer', 'aria-label': 'Your answer' });
      const form = h('form', { class: 'jn-card' }, inp, h('button', { class: 'jn-btn', type: 'submit' }, 'Send', icon('check')));
      form.addEventListener('submit', e => { e.preventDefault(); if (inp.value.trim()) send(inp.value.trim()); });
      screen('question typed', bar, h('h2', { class: 'jn-q small' }, p.text), form);
      setTimeout(() => inp.focus(), 50);
      return;
    }
    const tiles = h('div', { class: 'jn-tiles n' + p.answers.length }, p.answers.map((a, pos) => h('button', {
      class: 'jn-tile', style: TS.answerStyle(theme, pos), onclick: () => send(a.ai)
    }, TS.shape(pos), h('span', {}, a.text))));
    screen('question', bar, h('h2', { class: 'jn-q small' }, p.text), tiles);
  }
  function showAnswered() {
    screen('answered', ...big('check', 'Answer sent!', 'Waiting for everyone else…'), dots());
  }
  function showResult(p, mine) {
    const r = mine.result || 'none';
    if (navigator.vibrate) navigator.vibrate(r === 'right' ? [40, 60, 40] : 120);
    const title = r === 'right' ? 'Correct!' : r === 'wrong' ? 'Not quite' : "Time's up";
    screen('result ' + r,
      h('div', { class: 'jn-icon' }, icon(r === 'right' ? 'check' : r === 'wrong' ? 'x' : 'clock')),
      h('h1', {}, title),
      r === 'right' && h('div', { class: 'jn-gain' }, '+' + (mine.gain || 0).toLocaleString()),
      r === 'right' && mine.streak >= 2 && h('div', { class: 'jn-tag' }, icon('fire'), `${mine.streak} in a row`),
      r !== 'right' && p.answer && h('p', {}, 'The answer: ', h('b', {}, p.answer)),
      mine.rank && h('div', { class: 'jn-rankline' }, `You're in ${ordinal(mine.rank)} place`));
  }
  function showEnd(mine) {
    const rank = mine.rank || 0;
    screen('end',
      h('div', { class: 'jn-icon' }, icon('trophy')),
      h('p', {}, 'You finished'),
      h('div', { class: 'jn-place' }, ordinal(rank)),
      h('p', {}, `out of ${mine.of || 0}`),
      h('div', { class: 'jn-points' }, (mine.score || 0).toLocaleString() + ' points'));
    if (rank && rank <= 3 && TS.confetti) TS.confetti(['#ffd23f', '#ff4d6d', '#3a86ff', '#06d6a0']);
  }

  /* ---------- Start ---------- */
  try { me = JSON.parse(sessionStorage.getItem(SAVE) || 'null'); } catch (e) { me = null; }
  if (me && me.pin && me.id) { screen('lobby', dots()); connect(); } else showJoin();
})(window.TS);
