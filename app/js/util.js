/* Trivia Studio - shared helpers.
   Everything in the app hangs off one global object, window.TS, so the page works
   when you just double-click index.html (no server, no build step). */
window.TS = window.TS || {};
(function (TS) {
  'use strict';

  /* ---------- DOM ---------- */
  TS.$ = (sel, root = document) => root.querySelector(sel);
  TS.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // h('div', {class: 'x', onclick: fn}, 'text', childEl) -> element
  TS.h = function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'style') {
          if (typeof v === 'string') el.style.cssText = v;
          else for (const [p, val] of Object.entries(v)) {
            if (val == null) continue;
            const prop = p.startsWith('--') ? p : p.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
            el.style.setProperty(prop, val);
          }
        }
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    TS.append(el, kids);
    return el;
  };
  TS.append = function (el, kids) {
    for (const k of [kids].flat(Infinity)) {
      if (k == null || k === false) continue;
      el.append(k.nodeType ? k : String(k));
    }
    return el;
  };

  /* ---------- Icons (inline SVG, stroke style) ---------- */
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    play: '<path d="M6 3l14 9-14 9z" fill="currentColor"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    palette: '<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 22z"/><circle cx="7.5" cy="11" r="1.3"/><circle cx="11" cy="7" r="1.3"/><circle cx="16" cy="8" r="1.3"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
    shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    volume: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    mute: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M23 9l-6 6M17 9l6 6"/>',
    expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M16 21h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    grip: '<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    sparkles: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="16" cy="8" r="1.3" fill="currentColor"/><circle cx="8" cy="16" r="1.3" fill="currentColor"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    more: '<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1.5"/><circle cx="4" cy="12" r="1.5"/><circle cx="4" cy="18" r="1.5"/>',
    toggle: '<rect x="1" y="6" width="22" height="12" rx="6"/><circle cx="16" cy="12" r="3"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M8 16h8"/>',
    slides: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/>',
    home: '<path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
    fire: '<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7z"/>',
    flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
    wifi: '<path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    sheet: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8M12 11v8"/>',
    minus: '<path d="M5 12h14"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>'
  };
  TS.icon = function (name, cls) {
    const s = document.createElement('span');
    s.className = 'ico' + (cls ? ' ' + cls : '');
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
    return s;
  };

  // Filled answer shapes (one per answer slot).
  const SHAPES = [
    '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    '<path d="M12 2l10 10-10 10L2 12z"/>',
    '<circle cx="12" cy="12" r="10"/>',
    '<path d="M12 2l9 5v10l-9 5-9-5V7z"/>',
    '<path d="M12 21s-9-5.6-9-11.5A5 5 0 0 1 12 6.7a5 5 0 0 1 9 2.8C21 15.4 12 21 12 21z"/>',
    '<rect x="3" y="3" width="18" height="18" rx="4"/>'
  ];
  TS.shape = function (i) {
    const s = document.createElement('span');
    s.className = 'shape';
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SHAPES[i % SHAPES.length] + '</svg>';
    return s;
  };

  /* ---------- Small utilities ---------- */
  TS.uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  TS.clone = function clone(o) {
    if (o == null || typeof o !== 'object') return o;
    if (Array.isArray(o)) return o.map(clone);
    const out = {};
    for (const k in o) out[k] = clone(o[k]);
    return out;
  };
  TS.debounce = function (fn, ms) {
    let t;
    const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
    d.flush = (...a) => { clearTimeout(t); fn(...a); };
    d.cancel = () => clearTimeout(t);
    return d;
  };
  TS.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  TS.clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  TS.isTyping = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|range|color|button|file)$/.test(el.type)) || el.isContentEditable);

  TS.timeAgo = function (ts) {
    const s = (Date.now() - ts) / 1000;
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 86400 * 7) return Math.round(s / 86400) + ' days ago';
    return new Date(ts).toLocaleDateString();
  };

  // Loose text match for "type answer" questions.
  TS.normText = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  TS.editDistance = function (a, b) {
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > 2) return 3;
    const d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  };
  TS.answerMatches = function (typed, accepted) {
    const t = TS.normText(typed);
    if (!t) return false;
    return accepted.some(acc => {
      const a = TS.normText(acc);
      if (!a) return false;
      if (a === t) return true;
      return a.length >= 5 && TS.editDistance(a, t) <= 1; // forgive one typo on longer words
    });
  };

  /* ---------- Colour helpers ---------- */
  TS.hexToRgb = function (hex) {
    let h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    if (isNaN(n) || h.length !== 6) return { r: 0, g: 0, b: 0 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  TS.luminance = function (hex) {
    const { r, g, b } = TS.hexToRgb(hex);
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  TS.alpha = function (hex, a) { const { r, g, b } = TS.hexToRgb(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; };
  // Text colour that reads well on top of `hex`.
  TS.readableOn = hex => (TS.luminance(hex) > 0.42 ? '#1b1530' : '#ffffff');
  TS.isHex = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));

  /* ---------- Files and images ---------- */
  TS.pickFile = function (accept) {
    return new Promise(resolve => {
      const inp = TS.h('input', { type: 'file', accept, style: 'display:none' });
      inp.addEventListener('change', () => { resolve(inp.files[0] || null); inp.remove(); });
      document.body.append(inp);
      inp.click();
    });
  };

  // Reads an image file and shrinks big photos so quizzes stay light to save and share.
  TS.readImageFile = function (file, maxDim = 1600) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('That file is not an image.'));
      if (file.size > 25 * 1024 * 1024) return reject(new Error('That image is over 25 MB. Try a smaller one.'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read that file.'));
      reader.onload = () => {
        const src = reader.result;
        if (/gif|svg/.test(file.type)) return resolve(src); // keep animations and vectors as they are
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
          if (scale === 1 && file.size < 350 * 1024) return resolve(src);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * scale));
          c.height = Math.max(1, Math.round(img.naturalHeight * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          let out = file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86);
          if (out.length > 1.6e6) out = c.toDataURL('image/webp', 0.88); // webp keeps transparency and is small
          resolve(out);
        };
        img.onerror = () => reject(new Error('Could not open that image.'));
        img.src = src;
      };
      reader.readAsDataURL(file);
    });
  };
  TS.checkImageUrl = url => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
    setTimeout(() => resolve(false), 10000);
  });
  TS.download = function (filename, text, type = 'application/json') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = TS.h('a', { href: url, download: filename });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  TS.slug = s => (String(s || 'quiz').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quiz').slice(0, 60);

  /* ---------- Toasts ---------- */
  TS.toast = function (msg, opts = {}) {
    let wrap = document.getElementById('toasts');
    if (!wrap) { wrap = TS.h('div', { id: 'toasts' }); document.body.append(wrap); }
    const t = TS.h('div', { class: 'toast ' + (opts.kind || '') },
      TS.icon(opts.kind === 'error' ? 'alert' : opts.kind === 'ok' ? 'check' : 'info'),
      TS.h('span', {}, msg),
      opts.action && TS.h('button', { class: 'toast-act', onclick: () => { opts.action.fn(); rm(); } }, opts.action.label));
    wrap.append(t);
    requestAnimationFrame(() => t.classList.add('in'));
    const timer = setTimeout(rm, opts.ms || (opts.action ? 5500 : 3000));
    function rm() { clearTimeout(timer); t.classList.remove('in'); setTimeout(() => t.remove(), 300); }
  };

  /* ---------- Modals ---------- */
  TS.modal = function ({ title, body, actions = [], wide, onClose, dismissable = true, cls }) {
    let closed = false;
    const back = TS.h('div', { class: 'modal-back' });
    const box = TS.h('div', { class: 'modal' + (wide ? ' wide' : '') + (cls ? ' ' + cls : ''), role: 'dialog', 'aria-modal': 'true' },
      dismissable && TS.h('button', { class: 'modal-x btn icon ghost', 'aria-label': 'Close', onclick: () => close() }, TS.icon('x')),
      title && TS.h('h2', {}, title),
      TS.h('div', { class: 'modal-body' }, body),
      actions.length > 0 && TS.h('div', { class: 'modal-actions' }, actions.map(a =>
        TS.h('button', {
          class: 'btn ' + (a.kind || ''),
          onclick: async () => { const r = a.onClick ? await a.onClick() : undefined; if (r !== false) close(a.value); }
        }, a.icon && TS.icon(a.icon), a.label))));
    back.append(box);
    document.body.append(back);
    requestAnimationFrame(() => back.classList.add('in'));
    function onKey(e) { if (e.key === 'Escape' && dismissable) { e.stopPropagation(); close(); } }
    function close(v) {
      if (closed) return;
      closed = true;
      back.classList.remove('in');
      setTimeout(() => back.remove(), 200);
      document.removeEventListener('keydown', onKey, true);
      if (onClose) onClose(v);
    }
    back.addEventListener('mousedown', e => { if (e.target === back && dismissable) close(); });
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => {
      const f = box.querySelector('input:not([type=checkbox]), textarea') || box.querySelector('.btn.primary');
      if (f) f.focus();
    }, 60);
    return { close, el: box };
  };
  TS.confirm = (title, text, { ok = 'OK', danger = false } = {}) => new Promise(res => {
    TS.modal({
      title, body: TS.h('p', { class: 'muted' }, text),
      actions: [{ label: 'Cancel', value: false }, { label: ok, kind: danger ? 'danger' : 'primary', value: true }],
      onClose: v => res(v === true)
    });
  });
  TS.prompt = (title, { label, value = '', placeholder = '', ok = 'OK' } = {}) => new Promise(res => {
    const inp = TS.h('input', { class: 'input', value, placeholder });
    let m;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') m.close(inp.value); });
    m = TS.modal({
      title, body: [label && TS.h('label', { class: 'field-label' }, label), inp],
      actions: [{ label: 'Cancel', value: null }, { label: ok, kind: 'primary', onClick: () => { m.close(inp.value); return false; } }],
      onClose: v => res(v == null ? null : String(v).trim())
    });
  });

  /* ---------- Popovers and menus ---------- */
  let closeCurrentPop = null;
  TS.popover = function (anchor, content, { place = 'bottom', cls = '' } = {}) {
    if (closeCurrentPop) closeCurrentPop();
    const pop = TS.h('div', { class: 'popover ' + cls }, content);
    document.body.append(pop);
    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let top = place === 'top' ? r.top - ph - 8 : r.bottom + 8;
    if (top + ph > innerHeight - 8) top = r.top - ph - 8;
    pop.style.top = Math.max(8, top) + 'px';
    pop.style.left = TS.clamp(r.left + r.width / 2 - pw / 2, 8, innerWidth - pw - 8) + 'px';
    requestAnimationFrame(() => pop.classList.add('in'));
    const away = e => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    setTimeout(() => { document.addEventListener('mousedown', away, true); document.addEventListener('keydown', key, true); });
    function close() {
      pop.remove();
      document.removeEventListener('mousedown', away, true);
      document.removeEventListener('keydown', key, true);
      if (closeCurrentPop === close) closeCurrentPop = null;
    }
    closeCurrentPop = close;
    return close;
  };
  // items: [{icon, label, desc, danger, onClick}]
  TS.menu = function (anchor, items, opts) {
    let close;
    const list = items.filter(Boolean).map(it => TS.h('button', {
      class: 'menu-item' + (it.danger ? ' danger' : ''),
      onclick: e => { e.stopPropagation(); close(); it.onClick(); }
    }, it.icon && TS.icon(it.icon), TS.h('span', { class: 'mi-text' }, TS.h('b', {}, it.label), it.desc && TS.h('small', {}, it.desc))));
    close = TS.popover(anchor, list, opts);
    return close;
  };

  /* ---------- Tooltips: any element with data-tip="..." ---------- */
  let tipEl = null, tipFor = null;
  function hideTip() { if (tipEl) tipEl.classList.remove('in'); tipFor = null; }
  document.addEventListener('mouseover', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { hideTip(); return; }
    if (t === tipFor) return;
    tipFor = t;
    if (!tipEl) { tipEl = TS.h('div', { class: 'tip' }); document.body.append(tipEl); }
    tipEl.textContent = t.getAttribute('data-tip');
    const r = t.getBoundingClientRect();
    tipEl.style.left = '0px'; tipEl.style.top = '0px';
    tipEl.classList.add('in');
    const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    let top = r.top - th - 8;
    if (top < 6) top = r.bottom + 8;
    tipEl.style.left = TS.clamp(r.left + r.width / 2 - tw / 2, 6, innerWidth - tw - 6) + 'px';
    tipEl.style.top = top + 'px';
  });
  document.addEventListener('mousedown', hideTip, true);
  document.addEventListener('scroll', hideTip, true);

  /* ---------- Sound effects (synthesised, no files needed) ---------- */
  TS.sound = {
    enabled: true, ctx: null,
    ensure() {
      if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this.ctx = new C(); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, { type = 'sine', vol = 0.12, when = 0, to } = {}) {
      const c = this.ctx, t0 = c.currentTime + when;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.05);
    },
    play(name) {
      if (!this.enabled) return;
      try {
        if (!this.ensure()) return;
        const t = (f, d, o) => this.tone(f, d, o);
        switch (name) {
          case 'tick': t(1200, 0.04, { type: 'square', vol: 0.03 }); break;
          case 'count': t(520, 0.14, { type: 'triangle', vol: 0.14 }); break;
          case 'go': t(660, 0.1, { type: 'triangle' }); t(990, 0.28, { type: 'triangle', when: 0.1 }); break;
          case 'pop': t(500, 0.08, { vol: 0.08, to: 900 }); break;
          case 'correct': [523, 659, 784, 1047].forEach((f, i) => t(f, 0.2, { type: 'triangle', when: i * 0.07 })); break;
          case 'wrong': t(260, 0.4, { type: 'sawtooth', vol: 0.06, to: 120 }); break;
          case 'reveal': t(392, 0.12, { type: 'triangle' }); t(523, 0.22, { type: 'triangle', when: 0.1 }); break;
          case 'fanfare': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => t(f, 0.26, { type: 'triangle', when: i * 0.12, vol: 0.1 })); break;
        }
      } catch (e) { /* audio is a nice-to-have */ }
    }
  };

  /* ---------- Confetti ---------- */
  TS.confetti = function (colors, ms = 4000) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dpr = window.devicePixelRatio || 1;
    const c = TS.h('canvas', { class: 'confetti' });
    document.body.append(c);
    const ctx = c.getContext('2d');
    const W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr;
    const parts = Array.from({ length: 220 }, () => ({
      x: Math.random() * W, y: -Math.random() * H * 0.6, s: (6 + Math.random() * 8) * dpr,
      vx: (Math.random() - 0.5) * 4 * dpr, vy: (2 + Math.random() * 4) * dpr,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      c: colors[Math.floor(Math.random() * colors.length)], round: Math.random() < 0.3
    }));
    const start = performance.now();
    (function frame(now) {
      const el = now - start;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = el > ms - 800 ? Math.max(0, (ms - el) / 800) : 1;
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.05 * dpr; p.r += p.vr; p.vx *= 0.995;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2.4, 0, 7); ctx.fill(); }
        else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (el < ms) requestAnimationFrame(frame); else c.remove();
    })(start);
  };
})(window.TS);
