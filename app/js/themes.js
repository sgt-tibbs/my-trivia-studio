/* Trivia Studio - themes, fonts, backgrounds and patterns.
   Design rules for adding a preset live in ../../_shared/design-system.md. */
(function (TS) {
  'use strict';
  const { h, readableOn, luminance, clone } = TS;

  TS.FONTS = [
    { name: 'Poppins', stack: "'Poppins', 'Segoe UI', sans-serif", scale: 1 },
    { name: 'Fredoka', stack: "'Fredoka', 'Segoe UI', sans-serif", scale: 1.05 },
    { name: 'Nunito', stack: "'Nunito', 'Segoe UI', sans-serif", scale: 1.05 },
    { name: 'Montserrat', stack: "'Montserrat', 'Segoe UI', sans-serif", scale: 0.96 },
    { name: 'Space Grotesk', stack: "'Space Grotesk', 'Segoe UI', sans-serif", scale: 1 },
    { name: 'Playfair Display', stack: "'Playfair Display', Georgia, serif", scale: 1.02 },
    { name: 'Bangers', stack: "'Bangers', 'Impact', cursive", scale: 1.15 },
    { name: 'Press Start 2P', stack: "'Press Start 2P', 'Consolas', monospace", scale: 0.62 },
    { name: 'Inter', stack: "'Inter', 'Segoe UI', sans-serif", scale: 1 }
  ];
  TS.font = name => TS.FONTS.find(f => f.name === name) || TS.FONTS[0];

  const P = (id, name, font, text, accent, card, radius, answers, bg) => ({
    id, name,
    theme: {
      preset: id, font, text, accent, card, radius, answerColors: answers,
      bg: Object.assign({ type: 'gradient', color: bg.colors ? bg.colors[0] : '#222244', colors: ['#4b1fd1', '#c2188f'], angle: 135, image: '', dim: 0.35, blur: 0, pattern: 'none', animated: false }, bg)
    }
  });
  // Flat cartoon look: solid backgrounds, outlined cards with a hard shadow, no blur or glow.
  TS.PRESETS = [
    P('aurora', 'Grape Pop', 'Fredoka', '#ffffff', '#ffd23f', 'solid', 18,
      ['#ff4d6d', '#3a86ff', '#ffbe0b', '#06d6a0', '#9b5de5', '#ff8c42'],
      { type: 'solid', color: '#6b4eff', colors: ['#6b4eff', '#c2188f'], angle: 135, pattern: 'dots', animated: true }),
    P('ocean', 'Deep Ocean', 'Nunito', '#ffffff', '#ffd166', 'solid', 22,
      ['#ef476f', '#3a86ff', '#f4a261', '#06d6a0', '#8338ec', '#ffd166'],
      { type: 'solid', color: '#1565c0', colors: ['#03256c', '#06bee1'], angle: 160, pattern: 'waves', animated: true }),
    P('sunset', 'Sunset', 'Fredoka', '#ffffff', '#fff3b0', 'solid', 26,
      ['#7b2cbf', '#1d4ed8', '#ffbe0b', '#2a9d8f', '#264653', '#9d0208'],
      { type: 'solid', color: '#e8553a', colors: ['#ff5f6d', '#ffc371'], angle: 135, pattern: 'zigzag' }),
    P('forest', 'Forest', 'Montserrat', '#ffffff', '#ffd23f', 'glass', 12,
      ['#e76f51', '#3a86ff', '#e9c46a', '#8ac926', '#bc4749', '#9b5de5'],
      { type: 'solid', color: '#1f7a4c', colors: ['#0b3d2e', '#3f8f5b'], angle: 150, pattern: 'dots' }),
    P('neon', 'Neon Night', 'Space Grotesk', '#ffffff', '#00f5d4', 'outline', 14,
      ['#f15bb5', '#00bbf9', '#fee440', '#00f5d4', '#9b5de5', '#ff6b35'],
      { type: 'solid', color: '#16123a', colors: ['#0d0b1e', '#271a52'], angle: 180, pattern: 'grid', animated: true }),
    P('candy', 'Candy Pop', 'Fredoka', '#4a1942', '#ff3d7f', 'solid', 28,
      ['#ff5d8f', '#4ea8de', '#ffb703', '#52b788', '#9d4edd', '#fb8500'],
      { type: 'solid', color: '#ffc8dd', colors: ['#ffc3d8', '#ffe5b4'], angle: 120, pattern: 'confetti' }),
    P('space', 'Outer Space', 'Space Grotesk', '#ffffff', '#ffd23f', 'glass', 18,
      ['#ff6b6b', '#4d96ff', '#f4c430', '#4cb963', '#c77dff', '#ff9f1c'],
      { type: 'solid', color: '#221b55', colors: ['#0f0c29', '#302b63'], angle: 160, pattern: 'stars', animated: true }),
    P('paper', 'Paper', 'Playfair Display', '#1f2933', '#c0392b', 'solid', 6,
      ['#d1495b', '#00798c', '#d99a2b', '#30638e', '#66a182', '#8d6a9f'],
      { type: 'solid', color: '#f4efe6', colors: ['#f4efe6', '#e8dfcf'], pattern: 'dots' }),
    P('comic', 'Comic Pow', 'Bangers', '#111111', '#e63946', 'solid', 10,
      ['#e63946', '#1d4ed8', '#f59e0b', '#16a34a', '#7c3aed', '#ea580c'],
      { type: 'solid', color: '#ffd23f', colors: ['#ffe259', '#ffa751'], angle: 135, pattern: 'dots' }),
    P('arcade', 'Retro Arcade', 'Press Start 2P', '#ffffff', '#ffbe0b', 'solid', 0,
      ['#ff006e', '#3a86ff', '#ffbe0b', '#38b000', '#8338ec', '#fb5607'],
      { type: 'solid', color: '#1a1033', colors: ['#1a1033', '#2d1b69'], pattern: 'stripes' }),
    P('mint', 'Fresh Mint', 'Nunito', '#073b3a', '#0b6e4f', 'solid', 22,
      ['#ef476f', '#118ab2', '#f4a100', '#0b9e6f', '#7209b7', '#fb8500'],
      { type: 'solid', color: '#b9f3c9', colors: ['#d4fc79', '#96e6a1'], angle: 120, pattern: 'confetti', animated: true }),
    P('berry', 'Berry', 'Poppins', '#ffffff', '#ffd23f', 'glass', 20,
      ['#ff477e', '#4cc9f0', '#ffba08', '#43aa8b', '#f15bb5', '#f77f00'],
      { type: 'solid', color: '#8e2de2', colors: ['#8e2de2', '#4a00e0'], angle: 135, pattern: 'zigzag' })
  ];

  TS.GRADIENTS = [
    ['#4b1fd1', '#c2188f'], ['#03256c', '#06bee1'], ['#ff5f6d', '#ffc371'], ['#0b3d2e', '#3f8f5b'],
    ['#0f0c29', '#302b63'], ['#ffc3d8', '#ffe5b4'], ['#8e2de2', '#4a00e0'], ['#f857a6', '#ff5858'],
    ['#11998e', '#38ef7d'], ['#fc466b', '#3f5efb'], ['#141e30', '#243b55'], ['#f7971e', '#ffd200']
  ];
  TS.SOLIDS = ['#6b4eff', '#1565c0', '#e8553a', '#1f7a4c', '#8e2de2', '#221b55', '#ffd23f', '#ffc8dd', '#b9f3c9', '#a0e7ff', '#f4efe6', '#ffffff'];
  TS.PALETTES = [
    { name: 'Bright', colors: ['#ff4d6d', '#3a86ff', '#ffbe0b', '#06d6a0', '#9b5de5', '#ff8c42'] },
    { name: 'Jewel', colors: ['#9d0208', '#1d3557', '#b8860b', '#2a6f4e', '#5a189a', '#c75000'] },
    { name: 'Pastel', colors: ['#ff8fab', '#7fb7e6', '#f6bd60', '#84c69b', '#b8a1e3', '#f4a261'] },
    { name: 'Neon', colors: ['#f15bb5', '#00bbf9', '#e0c200', '#00c9a7', '#9b5de5', '#ff6b35'] },
    { name: 'Earth', colors: ['#bc4749', '#386641', '#d4a017', '#6a994e', '#7f5539', '#e07a5f'] },
    { name: 'Ocean', colors: ['#ef476f', '#118ab2', '#f4a261', '#06d6a0', '#073b4c', '#8338ec'] }
  ];
  TS.PATTERNS = [
    { id: 'none', name: 'None' }, { id: 'dots', name: 'Dots' }, { id: 'grid', name: 'Grid' },
    { id: 'stripes', name: 'Stripes' }, { id: 'waves', name: 'Waves' }, { id: 'zigzag', name: 'Zigzag' },
    { id: 'stars', name: 'Stars' }, { id: 'confetti', name: 'Confetti' }
  ];

  const svgUrl = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

  // CSS for a pattern drawn in colour `c` on top of the background.
  TS.patternStyle = function (id, theme, scale = 1) {
    const light = luminance(theme.text) > 0.5;
    const c = light ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.09)';
    const px = n => Math.round(n * scale) + 'px';
    switch (id) {
      case 'dots': return { backgroundImage: `radial-gradient(${c} 1.7px, transparent 2px)`, backgroundSize: `${px(22)} ${px(22)}` };
      case 'grid': return { backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: `${px(36)} ${px(36)}` };
      case 'stripes': return { backgroundImage: `repeating-linear-gradient(45deg, ${c} 0 ${px(3)}, transparent ${px(3)} ${px(22)})` };
      case 'zigzag': return {
        backgroundImage: `linear-gradient(135deg, ${c} 25%, transparent 25%), linear-gradient(225deg, ${c} 25%, transparent 25%)`,
        backgroundSize: `${px(32)} ${px(32)}`, backgroundPosition: `-${px(16)} 0, -${px(16)} 0`
      };
      case 'waves': return {
        backgroundImage: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='36'><path d='M0 18 Q 30 0 60 18 T 120 18' fill='none' stroke='${c}' stroke-width='2.5'/></svg>`),
        backgroundSize: `${px(120)} ${px(36)}`
      };
      case 'stars': {
        const s = light ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.35)';
        const dots = [[20, 30, 1.4], [80, 120, 1], [150, 60, 1.8], [190, 170, 1.1], [40, 160, 1.6], [120, 15, 1], [230, 100, 1.3], [100, 210, 1.7], [210, 240, 1]];
        return { backgroundImage: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'>${dots.map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${s}'/>`).join('')}</svg>`), backgroundSize: `${px(260)} ${px(260)}` };
      }
      case 'confetti': {
        const cols = theme.answerColors.slice(0, 4);
        const bits = [[20, 20, 20], [90, 50, -30], [150, 15, 60], [40, 110, 45], [120, 120, -15], [170, 90, 10], [70, 170, 70], [160, 170, -50]];
        return {
          backgroundImage: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'>${bits.map(([x, y, r], i) => `<rect x='${x}' y='${y}' width='12' height='5' rx='2' fill='${cols[i % cols.length]}' opacity='.45' transform='rotate(${r} ${x} ${y})'/>`).join('')}</svg>`),
          backgroundSize: `${px(200)} ${px(200)}`
        };
      }
      default: return null;
    }
  };

  // CSS for the base background (used by the full background and by small thumbnails).
  TS.baseBackground = function (theme) {
    const bg = theme.bg;
    if (bg.type === 'image' && bg.image) return `center / cover no-repeat url("${bg.image.replace(/"/g, '%22')}"), ${bg.color}`;
    if (bg.type === 'solid') return bg.color;
    return `linear-gradient(${bg.angle}deg, ${bg.colors[0]}, ${bg.colors[1]})`;
  };

  const BUBBLES = [[6, 10, 16, 18, 0], [66, 6, 11, 22, -4], [82, 62, 19, 26, -9], [18, 70, 13, 20, -13], [46, 40, 8, 24, -6], [90, 26, 9, 19, -2]];
  // The full layered background: base, dim, pattern, floating shapes (flat circles that drift slowly).
  TS.backgroundLayer = function (theme, { patternScale = 1 } = {}) {
    const bg = theme.bg;
    const el = h('div', { class: 'bg', 'aria-hidden': 'true' });
    const base = h('div', { class: 'bg-base' });
    base.style.background = TS.baseBackground(theme);
    if (bg.type === 'image' && bg.image && bg.blur > 0) {
      base.style.filter = `blur(${bg.blur}px)`;
      base.style.inset = `-${bg.blur * 2}px`;
    }
    el.append(base);
    if (bg.type === 'image' && bg.image && bg.dim > 0) el.append(h('div', { class: 'bg-dim', style: { background: `rgba(0,0,0,${bg.dim})` } }));
    const pat = bg.pattern && bg.pattern !== 'none' && TS.patternStyle(bg.pattern, theme, patternScale);
    if (pat) el.append(h('div', { class: 'bg-pattern', style: pat }));
    if (bg.animated) {
      const cols = [theme.accent, ...theme.answerColors.slice(0, 5)];
      el.append(h('div', { class: 'bg-bubbles' }, BUBBLES.map(([x, y, s, d, delay], i) => h('span', {
        style: { '--x': x + '%', '--y': y + '%', '--s': s + '%', '--d': d + 's', '--delay': delay + 's', '--tx': (i % 2 ? -1 : 1) * (6 + i * 2) + '%', '--ty': (i % 3 ? 1 : -1) * (8 + i) + '%', background: cols[i % cols.length] }
      }))));
    }
    return el;
  };

  // Mixes two #rrggbb colours: t = 0 gives a, t = 1 gives b.
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');
  TS.INK = '#1d1a2f';
  // The main colour of the background: the solid colour, or the first gradient colour.
  const baseColor = bg => (bg.type === 'gradient' ? bg.colors[0] : bg.color);

  // CSS custom properties that every themed surface reads.
  // Boxes are flat: "solid" is a white card, "glass" (shown as Tinted) is a solid shade of the background,
  // "outline" is a see-through box with a thick outline. Solid and tinted cards get an ink outline and a hard shadow.
  TS.themeVars = function (theme) {
    const lightText = luminance(theme.text) > 0.5;
    const font = TS.font(theme.font);
    const ink = TS.INK;
    const v = {
      '--q-font': font.stack, '--fs': font.scale, '--q-text': theme.text, '--q-accent': theme.accent,
      '--q-accent-fg': readableOn(theme.accent), '--q-radius': (theme.radius / 12) + 'cqw', '--q-ink': ink,
      '--card-shadow': `.45cqw .45cqw 0 ${ink}`, '--hud-shadow': `3px 3px 0 ${ink}`, '--card-border': ink
    };
    if (theme.card === 'solid') Object.assign(v, { '--card-bg': '#ffffff', '--card-fg': ink });
    else if (theme.card === 'outline') Object.assign(v, {
      '--card-bg': 'transparent', '--card-border': theme.text, '--card-fg': theme.text, '--card-shadow': 'none', '--hud-shadow': 'none'
    });
    else {
      const base = TS.isHex(baseColor(theme.bg)) ? baseColor(theme.bg) : '#222244';
      Object.assign(v, { '--card-bg': lightText ? mix(base, '#000000', 0.32) : mix(base, '#ffffff', 0.62), '--card-fg': theme.text });
    }
    theme.answerColors.forEach((c, i) => { v['--a' + i] = c; v['--a' + i + '-fg'] = readableOn(c); });
    return v;
  };
  TS.answerStyle = (theme, i) => ({ '--c': theme.answerColors[i % 6], '--fg': readableOn(theme.answerColors[i % 6]) });

  TS.applyPreset = function (quiz, presetId) {
    const p = TS.PRESETS.find(x => x.id === presetId);
    if (p) quiz.theme = clone(p.theme);
  };
  TS.randomTheme = function () {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const p = clone(pick(TS.PRESETS).theme);
    const grad = pick(TS.GRADIENTS);
    p.preset = 'custom';
    // Mostly flat colour backgrounds; now and then a gradient.
    p.bg.colors = grad.slice();
    p.bg.angle = pick([90, 120, 135, 160, 180, 220]);
    if (Math.random() < 0.8) { p.bg.type = 'solid'; p.bg.color = pick(TS.SOLIDS); p.text = luminance(p.bg.color) > 0.5 ? '#1b1530' : '#ffffff'; }
    else { p.bg.type = 'gradient'; p.text = luminance(grad[0]) + luminance(grad[1]) > 1.1 ? '#1b1530' : '#ffffff'; }
    p.bg.pattern = pick(TS.PATTERNS).id;
    p.bg.animated = Math.random() < 0.5;
    p.font = pick(TS.FONTS).name;
    p.answerColors = pick(TS.PALETTES).colors.slice();
    p.card = pick(['solid', 'solid', 'glass', 'outline']);
    p.radius = pick([6, 14, 20, 28]);
    return p;
  };

  const hex = (v, d) => (TS.isHex(v) ? v.toLowerCase() : d);
  // Fills anything missing from the named preset, so a file may say just {"preset": "space"}.
  TS.normalizeTheme = function (t) {
    const named = t && TS.PRESETS.find(p => p.id === t.preset);
    const d = clone((named || TS.PRESETS[0]).theme);
    if (!t || typeof t !== 'object') return d;
    const bg = t.bg && typeof t.bg === 'object' ? t.bg : {};
    const num = (v, dv, lo, hi) => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? dv : TS.clamp(Number(v), lo, hi));
    return {
      preset: typeof t.preset === 'string' ? t.preset : 'custom',
      font: TS.FONTS.some(f => f.name === t.font) ? t.font : d.font,
      text: hex(t.text, d.text), accent: hex(t.accent, d.accent),
      card: ['glass', 'solid', 'outline'].includes(t.card) ? t.card : d.card,
      radius: num(t.radius, d.radius, 0, 40),
      answerColors: d.answerColors.map((c, i) => hex(Array.isArray(t.answerColors) ? t.answerColors[i] : null, c)),
      bg: {
        type: ['gradient', 'solid', 'image'].includes(bg.type) ? bg.type : d.bg.type,
        color: hex(bg.color, d.bg.color),
        colors: [0, 1].map(i => hex(Array.isArray(bg.colors) ? bg.colors[i] : null, d.bg.colors[i])),
        angle: num(bg.angle, d.bg.angle, 0, 360),
        image: typeof bg.image === 'string' ? bg.image : d.bg.image,
        dim: num(bg.dim, d.bg.dim, 0, 0.9),
        blur: num(bg.blur, d.bg.blur, 0, 20),
        pattern: TS.PATTERNS.some(p => p.id === bg.pattern) ? bg.pattern : d.bg.pattern,
        animated: typeof bg.animated === 'boolean' ? bg.animated : d.bg.animated
      }
    };
  };
})(window.TS);
