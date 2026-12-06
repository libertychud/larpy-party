// History-API router. Uses the site's own URLs where they exist; extra pages live on /?lz=...
// because the server only serves the app for its known paths.
(() => {
  const LZ = self.LZ;
  const ROUTES = [
    [/^\/$/, 'home'],
    [/^\/board\/log\/?$/, 'board', () => ({ catalog: true })],
    [/^\/board\/([A-Za-z]+)\/?$/, 'board', m => ({ tag: LZ.tagOf(m[1]) })],
    [/^\/board\/?$/, 'board'],
    [/^\/thread\/(\d+)\/?$/, 'thread', m => ({ id: +m[1] })],
    [/^\/articles\/?$/, 'articles'],
    [/^\/article\/(\d+)\/?$/, 'article', m => ({ id: +m[1] })],
    [/^\/chat\/?$/, 'rooms'],
    [/^\/u\/([^/]+)\/?$/, 'profile', m => ({ name: decodeURIComponent(m[1]) })],
    [/^\/bookmarks\/?$/, 'saved'],
    [/^\/account\/?$/, 'account'],
    [/^\/mod\/?$/, 'mod'],
    [/^\/(articles\/new|article\/\d+\/edit)\/?$/, 'unsupported']
  ];
  const EXTRA = { search: 'search', rules: 'rules' }; // /?lz=search&q=…
  LZ.views = LZ.views || {};
  LZ.routeId = 0;
  let cleanups = [];

  LZ.go = (path, { replace = false } = {}) => {
    history[replace ? 'replaceState' : 'pushState']({}, '', path);
    LZ.route();
  };
  LZ.refresh = () => LZ.route({ keepScroll: true });

  LZ.route = async ({ keepScroll = false } = {}) => {
    for (const fn of cleanups.splice(0)) {
      try {
        fn();
      } catch {}
    }
    LZ.closePanels();
    const path = location.pathname,
      query = new URLSearchParams(location.search);
    let name = 'notFound',
      params = {};
    for (const [re, n, fn] of ROUTES) {
      const m = path.match(re);
      if (m) {
        name = n;
        params = fn ? fn(m) : {};
        break;
      }
    }
    if (name === 'home' && EXTRA[query.get('lz')]) name = EXTRA[query.get('lz')];
    params.query = query;
    const id = ++LZ.routeId;
    const ctx = {
      id,
      alive: () => LZ.routeId === id,
      // a page that was replaced while it was still loading stops its timers straight away
      onCleanup: fn => {
        if (LZ.routeId === id) cleanups.push(fn);
        else
          try {
            fn();
          } catch {}
      }
    };
    const app = document.getElementById('app');
    const y = window.scrollY;
    document.getElementById('lz-root').setAttribute('data-view', name);
    LZ.renderNav(name, params);
    try {
      await (LZ.views[name] || LZ.views.notFound)(app, params, ctx);
    } catch (e) {
      console.error('[larpy.party]', e);
      if (ctx.alive()) LZ.render(app, LZ.html`<p class="center err">This page crashed: ${e.message}</p>`);
    }
    if (!ctx.alive()) return;
    if (keepScroll) window.scrollTo(0, y);
    else if (location.hash.startsWith('#p')) setTimeout(() => LZ.flash(document.getElementById(location.hash.slice(1))), 30);
    else window.scrollTo(0, 0);
  };
  window.addEventListener('popstate', () => LZ.active && LZ.route());

  LZ.loading = el => LZ.render(el, LZ.html`<p class="center muted">Loading…</p>`);
  LZ.failed = (el, r) => LZ.render(el, LZ.html`<p class="center err">${r.error || 'Could not load this.'}</p>`);
})();
