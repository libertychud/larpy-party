// Display settings (the [Options] box). Stored in extension storage.
// Themes are vichan's stylesheets (vendor/vichan): style.css is always loaded (= Yotsuba B), a theme goes on top.
(() => {
  const LZ = self.LZ;
  LZ.THEMES = LZ.VICHAN_THEMES || [['', 'Yotsuba B']];
  LZ.NAV_LABEL_MAX = 30;
  LZ.DEFAULTS = {
    theme: '',
    timeFormat: 'date', // 'date' (vichan's 12/06/26 (Sun) 16:20:01) or 'relative' (5 minutes ago)
    name: '',
    forcedAnon: false,
    forcedAnonName: 'Anonymous',
    threadReplies: 5,
    postMaxHeight: 400,
    threadMaxHeight: 1200,
    customCss: '',
    navLayout: null, // see LZ.navLayout in shell.js
    navLabels: {}, // nav link id -> the user's own label for it, set in [options] → Nav
    phoneLayout: 'gqd' // screens up to 600px wide: 'gqd' (MobileGQD, made for phones) or 'classic' (vichan as on desktop)
  };

  LZ.normalize = v => {
    const out = { ...LZ.DEFAULTS };
    for (const k of Object.keys(out)) if (v && typeof v[k] === typeof out[k]) out[k] = v[k];
    if (!LZ.THEMES.some(t => t[0] === out.theme)) out.theme = '';
    if (!['date', 'relative'].includes(out.timeFormat)) out.timeFormat = 'date';
    if (!['gqd', 'classic'].includes(out.phoneLayout)) out.phoneLayout = 'gqd';
    const labels = {};
    if (out.navLabels && !Array.isArray(out.navLabels))
      for (const [k, l] of Object.entries(out.navLabels)) if (typeof l === 'string' && l.trim()) labels[k] = l.trim().slice(0, LZ.NAV_LABEL_MAX);
    out.navLabels = labels;
    return out;
  };
  LZ.settings = { ...LZ.DEFAULTS };
  const listeners = new Set();
  LZ.onSettings = fn => listeners.add(fn);
  const persist = LZ.debounce(() => LZ.ext.storage.local.set({ lzSettings: LZ.settings }), 250);

  // The chosen theme's CSS is cached in storage so it can go in at document_start without a flash.
  let themeCache = { id: '', css: '' },
    themeChecked = false; // compared with the extension's own file on this page load
  LZ.loadSettings = async () => {
    const { lzSettings, lzThemeCss } = await LZ.ext.storage.local.get(['lzSettings', 'lzThemeCss']);
    LZ.settings = LZ.normalize(lzSettings);
    if (lzThemeCss && typeof lzThemeCss.css === 'string') themeCache = lzThemeCss;
    return LZ.settings;
  };
  LZ.setSetting = (key, value) => {
    LZ.settings[key] = value;
    persist();
    LZ.applySettings();
    listeners.forEach(f => f(key));
  };

  function styleEl(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      el.setAttribute('data-lz-keep', '');
      (document.head || document.documentElement).appendChild(el);
    }
    return el;
  }
  async function themeCss(id) {
    if (!id) return '';
    if (themeCache.id === id && themeChecked) return themeCache.css;
    const r = await fetch(LZ.ext.runtime.getURL('vendor/vichan/themes/' + id + '.css'));
    if (!r.ok) return themeCache.id === id ? themeCache.css : '';
    const css = await r.text();
    themeChecked = true;
    if (themeCache.id !== id || themeCache.css !== css) {
      themeCache = { id, css };
      LZ.ext.storage.local.set({ lzThemeCss: themeCache });
    }
    return css;
  }
  let applying = 0;
  LZ.applySettings = async () => {
    const s = LZ.settings,
      h = document.documentElement,
      n = ++applying;
    const px = v => (v > 0 ? v + 'px' : 'none');
    h.style.setProperty('--post-max', px(s.postMaxHeight));
    h.style.setProperty('--thread-max', px(s.threadMaxHeight));
    h.setAttribute('data-vtheme', s.theme || 'yotsuba_b');
    h.classList.toggle('lz-mgqd', s.phoneLayout !== 'classic');
    const sync = themeCache.id === s.theme || !s.theme;
    const put = css => {
      if (n !== applying) return;
      styleEl('lz-theme').textContent = css;
      styleEl('lz-custom-css').textContent = s.customCss || '';
      LZ.deriveColors();
    };
    if (!document.getElementById('lz-base')) styleEl('lz-base').textContent = LZ.VICHAN_BASE || '';
    if (sync) {
      const cached = s.theme ? themeCache.css : '';
      put(cached);
      // The stored copy can be from an older version of the extension (a theme edited since): check it against the
      // packaged file once per page load, and swap the new one in if it changed.
      if (s.theme && !themeChecked) themeCss(s.theme).then(css => css && css !== cached && put(css), () => {});
    } else put(await themeCss(s.theme).catch(() => ''));
  };

  // Colours for our own pieces (rooms, popups, quick reply) read off the theme itself, so they match any theme.
  LZ.deriveColors = () => {
    const root = document.getElementById('lz-root');
    if (!root || !document.body) return;
    let probe = document.getElementById('lz-probe');
    if (!probe) {
      probe = document.createElement('div');
      probe.id = 'lz-probe';
      probe.setAttribute('aria-hidden', 'true');
      probe.innerHTML =
        '<div class="post reply"><p class="intro"><span class="subject">s</span><span class="name">n</span></p><div class="body"><a href="#">a</a><span class="quote">q</span></div></div>' +
        '<form><table><tr><th>h</th></tr></table><input type="text"></form><h1>t</h1><div class="ban"><h2>b</h2></div>';
      root.appendChild(probe);
    }
    const cs = sel => getComputedStyle(probe.querySelector(sel));
    const solid = c => c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
    const bodyCs = getComputedStyle(document.body);
    let bg = bodyCs.backgroundColor;
    if (!solid(bg)) bg = getComputedStyle(document.documentElement).backgroundColor;
    if (!solid(bg)) bg = '#ffffff';
    const reply = cs('.post.reply');
    const post = solid(reply.backgroundColor) ? reply.backgroundColor : bg;
    const bd =
      reply.borderBottomStyle !== 'none' && solid(reply.borderBottomColor)
        ? reply.borderBottomColor
        : 'color-mix(in srgb, ' + bodyCs.color + ' 25%, ' + bg + ')';
    const th = cs('th'),
      ban = cs('.ban'),
      banH = cs('.ban h2'),
      inp = cs('input');
    // Contrast guard: some themes never style a piece (e.g. nigrachan leaves vichan's white .ban box while its text
    // and links are light), so pick the first background that keeps both text and links readable.
    const rgb = c => {
      const m = /rgba?\(([^)]+)\)/.exec(c || '');
      return m ? m[1].split(',').map(Number) : null;
    };
    const lum = c => {
      const v = rgb(c);
      if (!v) return null;
      const f = x => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]);
    };
    const ratio = (a, b) => {
      const x = lum(a),
        y = lum(b);
      if (x == null || y == null) return 21;
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const readable = (bgc, ...fgs) => solid(bgc) && fgs.every(f => ratio(f, bgc) >= 3);
    const pickBg = (fgs, ...cands) => cands.find(c => readable(c, ...fgs)) || cands[cands.length - 1];
    const linkC = cs('.body a').color,
      textC = bodyCs.color;
    const v = {
      '--bg': bg,
      '--text': bodyCs.color,
      '--post': post,
      '--bd': bd,
      '--link': cs('.body a').color,
      '--name': cs('.name').color,
      '--subj': cs('.subject').color,
      '--title': cs('h1').color,
      '--g': cs('.quote').color,
      // header cells (form th): colour and gradient; with no background of their own, use the page text colour
      '--hdr': solid(th.backgroundColor) ? th.backgroundColor : post,
      '--hdrimg': th.backgroundImage || 'none',
      '--hdrtext': solid(th.backgroundColor) || th.backgroundImage !== 'none' ? th.color : textC,
      '--box': pickBg([textC, linkC], ban.backgroundColor, post, bg),
      // the theme's own box (div.ban), used for the home page sections: may be transparent if the theme says so
      '--ban-bg':
        !solid(ban.backgroundColor) || readable(ban.backgroundColor, textC, linkC) ? ban.backgroundColor : pickBg([textC, linkC], post, bg),
      '--ban-bd': ban.borderTopStyle !== 'none' && ban.borderTopWidth !== '0px' ? ban.borderTopColor : 'transparent',
      // box headings: the theme's own colour AND gradient/image (Hoppe and MentisWave use gradients); if its text is hard to
      // read on that colour, keep the colour and switch the text to black or white instead
      '--ban-h': solid(banH.backgroundColor) ? banH.backgroundColor : 'transparent',
      '--ban-himg': banH.backgroundImage || 'none',
      '--ban-ht':
        banH.backgroundImage !== 'none' || !solid(banH.backgroundColor) || readable(banH.backgroundColor, banH.color)
          ? banH.color
          : lum(banH.backgroundColor) > 0.35
            ? '#111'
            : '#fff',
      // text inputs as the theme draws them (themes that only style input[type=text] still cover our plain inputs)
      '--in-bg': pickBg([inp.color], inp.backgroundColor, post, bg),
      '--in-text': inp.color,
      '--in-bd': solid(inp.borderTopColor) ? inp.borderTopColor : bd,
      '--muted': 'color-mix(in srgb, ' + bodyCs.color + ' 60%, ' + bg + ')',
      '--hl': 'color-mix(in srgb, ' + post + ' 70%, #f00 12%)'
    };
    for (const [k, val] of Object.entries(v)) root.style.setProperty(k, val);
    // The fixed board list: vichan gives it "background: inherit" from body (so it shows the top of the theme's
    // gradient/image). Our bar sits inside #lz-root, so copy body's background onto it ourselves.
    const nav = document.getElementById('nav');
    if (nav) {
      const src = solid(bodyCs.backgroundColor) || bodyCs.backgroundImage !== 'none' ? bodyCs : getComputedStyle(document.documentElement);
      const st = nav.style;
      st.backgroundColor = solid(src.backgroundColor) ? src.backgroundColor : bg;
      st.backgroundImage = src.backgroundImage;
      st.backgroundRepeat = src.backgroundRepeat;
      st.backgroundPosition = src.backgroundPosition;
      st.backgroundSize = src.backgroundSize;
      st.backgroundAttachment = src.backgroundAttachment.replace(/local/g, 'scroll');
    }
  };

  // Settings changed elsewhere (the toolbar popup, another tab): apply them and tell listeners which keys changed.
  LZ.ext.storage.onChanged.addListener((changes, area) => {
    if (!LZ.active || area !== 'local' || !changes.lzSettings) return;
    const next = LZ.normalize(changes.lzSettings.newValue);
    const changed = Object.keys(next).filter(k => JSON.stringify(next[k]) !== JSON.stringify(LZ.settings[k]));
    if (!changed.length) return;
    LZ.settings = next;
    LZ.applySettings();
    for (const k of changed) listeners.forEach(f => f(k));
  });
})();
