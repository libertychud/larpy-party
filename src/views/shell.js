// Page frame: vichan's board list across the top ([ all / agora / … ] [ rooms ] …), account links and
// [Options] on the right, the board list again at the bottom, and vichan's footer.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;

  LZ.renderShell = root => {
    root.innerHTML =
      '<div class="boardlist" id="nav"></div><div id="lz-mtop"></div><div id="lz-update" hidden></div><div id="app"></div><div class="boardlist bottom" id="navb"></div>' +
      '<footer><p class="unimportant" style="margin-top:20px;text-align:center;">larpy.party · styles from <a href="https://github.com/vichan-devel/vichan" target="_blank" rel="noopener">vichan</a> · content from <a href="/">LibertyParty</a> · [<a href="#" data-lz="useOriginal">Use the original site</a>]</p></footer>' +
      '<div id="pv"></div><div id="msg"></div><div id="lz-mdrawer"></div>';
    document.documentElement.classList.add('desktop-style');
    const nav = document.getElementById('nav');
    new ResizeObserver(() => document.documentElement.style.setProperty('--navh', nav.offsetHeight + 'px')).observe(nav);
  };

  // ---------- Nav bar: groups of links on the left and right, laid out in [options] → Nav ----------
  const boardId = t => 'b:' + LZ.slug(t);
  const FIXED = [
    'home',
    'overboard',
    'catalog',
    'rooms',
    'articles',
    'search',
    'account',
    'notifications',
    'saved',
    'mod',
    'logout',
    'options'
  ];
  const defaultNav = () => ({
    left: [['home', 'overboard'], LZ.BOARD_TAGS.map(boardId), ['rooms', 'articles']],
    right: [['search'], ['account', 'notifications', 'saved', 'mod', 'logout'], ['options']],
    hidden: ['catalog']
  });
  // The saved layout, cleaned up: unknown or repeated ids dropped, links it doesn't mention yet added
  // (a new board joins the board group, anything else starts hidden).
  LZ.navLayout = () => {
    const saved = LZ.settings.navLayout;
    if (!saved || !Array.isArray(saved.left) || !Array.isArray(saved.right)) return defaultNav();
    const known = new Set([...FIXED, ...LZ.BOARD_TAGS.map(boardId)]),
      seen = new Set();
    const clean = ids => (Array.isArray(ids) ? ids : []).filter(id => known.has(id) && !seen.has(id) && seen.add(id));
    const out = { left: [], right: [], hidden: [] };
    for (const z of ['left', 'right'])
      for (const g of saved[z]) {
        const c = clean(g);
        if (c.length) out[z].push(c);
      }
    out.hidden = clean(saved.hidden);
    for (const id of known) {
      if (seen.has(id)) continue;
      const boards = id.startsWith('b:') && [...out.left, ...out.right].find(g => g.some(x => x.startsWith('b:')));
      // [mod] (added later) joins the account links, before logout
      const acct = id === 'mod' && [...out.left, ...out.right].find(g => g.includes('account'));
      if (acct) acct.splice(acct.includes('logout') ? acct.indexOf('logout') : acct.length, 0, id);
      else (boards || out.hidden).push(id);
    }
    return out;
  };
  // Links that can be renamed by double-clicking them in [options] → Nav. [account] and [logout] change with who's
  // logged in, so they keep their own text.
  const renamable = id => id !== 'account' && id !== 'logout';
  const defaultLabel = id => (id.startsWith('b:') ? id.slice(2) : id);
  const customLabel = id => (renamable(id) && LZ.settings.navLabels[id]) || '';
  const navText = id => customLabel(id) || defaultLabel(id);
  const navLabel = id => {
    const u = LZ.user;
    if (renamable(id)) return navText(id);
    if (id === 'account') return u ? u.nickname || u.username : 'login';
    if (id === 'logout') return u ? 'logout' : 'register';
    return id;
  };

  // MobileGQD's top bar: its icons (the gear is Feather's, MIT) and the name of the page you're on
  const icon = (d, extra = '') =>
    LZ.raw(
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        extra +
        '<path d="' +
        d +
        '"/></svg>'
    );
  const ICONS = {
    menu: icon('M3 6h18M3 12h18M3 18h18'),
    search: icon('M21 21l-5.2-5.2', '<circle cx="10.5" cy="10.5" r="6.5"/>'),
    gear: icon(
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
      '<circle cx="12" cy="12" r="3"/>'
    )
  };
  const PAGE_NAMES = {
    home: 'LibertyParty',
    rooms: 'Rooms',
    room: 'Rooms',
    articles: 'Articles',
    article: 'Articles',
    search: 'Search',
    bookmarks: 'Saved posts',
    mod: 'Moderation',
    rules: 'Rules',
    account: 'Account'
  };
  const drawer = on => {
    const d = document.getElementById('lz-mdrawer');
    if (!d) return;
    d.classList.toggle('on', on);
    const cur = on && d.querySelector('a.cur');
    if (cur) cur.scrollIntoView({ block: 'center' });
  };
  LZ.on('mDrawer', () => drawer(!document.querySelector('#lz-mdrawer.on')));
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('#lz-mdrawer nav a')) setTimeout(() => drawer(false), 0);
  });
  document.addEventListener('keydown', e => e.key === 'Escape' && drawer(false));

  let lastNav = ['home', {}];
  LZ.renderNav = (view, params = {}) => {
    if (view !== lastNav[0] || params !== lastNav[1]) drawer(false);
    lastNav = [view, params];
    const cur = view === 'board' || view === 'thread' ? params.tag || params.threadTag || (view === 'board' ? 'all' : null) : null;
    const onCatalog = view === 'board' && !!(params.catalog || (params.query && params.query.has('catalog')));
    const a = (href, label, on, title) => html`<a href="${href}" class="${on ? 'cur' : ''}" title="${title || ''}">${label}</a>`;
    const u = LZ.user,
      n = LZ.notif.unread || 0;
    const item = id => {
      if (id.startsWith('b:')) {
        const t = LZ.tagOf(id.slice(2));
        return t && a(LZ.boardHref(t), navText(id), cur && LZ.slug(cur) === LZ.slug(t), t);
      }
      switch (id) {
        case 'home':
          return a('/', navText(id), view === 'home');
        case 'overboard':
          return a('/board', navText(id), cur === 'all', 'All boards');
        case 'catalog': {
          const t = cur && cur !== 'all' ? cur : null;
          return a(LZ.catalogHref(t), navText(id), onCatalog, 'Catalog of /' + (t ? LZ.slug(t) : 'all') + '/');
        }
        case 'rooms':
          return a('/chat', navText(id), view === 'rooms', 'Chatrooms');
        case 'articles':
          return a('/articles', navText(id), view === 'articles' || view === 'article');
        case 'search':
          return a('/?lz=search', navText(id), view === 'search');
        case 'account':
          return u
            ? a('/u/' + encodeURIComponent(u.nickname || u.username || ''), u.nickname || u.username)
            : html`<a href="#" data-lz="login">login</a>`;
        case 'notifications':
          return u && html`<a href="#" data-lz="notifs" class="${n ? 'lz-unread' : ''}">${navText(id)}${n ? ' (' + n + ')' : ''}</a>`;
        case 'saved':
          return u && a('/bookmarks', navText(id), view === 'bookmarks');
        case 'mod':
          return LZ.modRole() && a('/mod', navText(id), view === 'mod', 'Moderation dashboard');
        case 'logout':
          return u ? html`<a href="#" data-lz="logout">logout</a>` : html`<a href="#" data-lz="register">register</a>`;
        case 'options':
          return html`<a href="#" data-lz="settings">${navText(id)}</a>`;
      }
    };
    // a short group never breaks across lines; a long one (the boards) may
    const zone = groups =>
      groups
        .map(g => g.map(item).filter(Boolean))
        .filter(links => links.length)
        .map(
          (links, i) =>
            html`${i ? ' ' : ''}<span class="${links.length > 6 ? '' : 'lz-grp'}">[ ${links.map((x, k) => html`${k ? ' / ' : ''}${x}`)} ]</span>`
        );
    const L = LZ.navLayout();
    LZ.render(document.getElementById('nav'), html`<span class="lz-acct">${zone(L.right)}</span>${zone(L.left)}`);
    LZ.render(document.getElementById('navb'), html`${zone(L.left)}`);

    // MobileGQD (phones, app.css): a slim bar instead of the board list, and ☰ opens every link of the nav as a drawer
    const bar = document.getElementById('lz-mtop'),
      dr = document.getElementById('lz-mdrawer');
    if (!bar || !dr) return;
    const curTag = cur && cur !== 'all' ? LZ.tagOf(LZ.slug(cur)) || cur : null;
    const title =
      view === 'board' || view === 'thread' ? (curTag ? '/' + LZ.slug(curTag) + '/ - ' + curTag : '/all/ - Overboard') : PAGE_NAMES[view] || 'LibertyParty';
    LZ.render(
      bar,
      html`<a href="#" class="lz-mi" data-lz="mDrawer" title="Boards and links">${ICONS.menu}${n ? html`<i class="lz-mdot"></i>` : ''}</a><b class="lz-mt">${title}</b><a class="lz-mi" href="/?lz=search" title="Search">${ICONS.search}</a><a class="lz-mi" href="#" data-lz="settings" title="Options">${ICONS.gear}</a>`
    );
    const row = id => {
      if (!id.startsWith('b:')) return item(id);
      const t = LZ.tagOf(id.slice(2));
      return t && html`<a href="${LZ.boardHref(t)}" class="${curTag && LZ.slug(curTag) === LZ.slug(t) ? 'cur' : ''}"><b>/${LZ.slug(t)}/</b> ${customLabel(id) || t}</a>`;
    };
    const groups = [...L.left, ...L.right]
      .map(g => [g.some(id => id.startsWith('b:')), g.map(row).filter(Boolean)])
      .filter(([, links]) => links.length);
    LZ.render(
      dr,
      html`<div class="lz-shade" data-lz="mDrawer"></div><nav>${groups.map(
        ([boards, links]) => html`<div class="lz-dg">${boards ? html`<div class="lz-sec">Boards</div>` : ''}${links}</div>`
      )}</nav>`
    );
  };
  LZ.rerenderNav = () => LZ.renderNav(...lastNav);
  LZ.onSettings(key => {
    if (key === 'navLayout' || key === 'navLabels') LZ.rerenderNav();
  });

  // ---------- [Options]: vichan's options dialog ----------
  const TABS = [
    ['general', '⚙', 'General'],
    ['nav', '☰', 'Nav'],
    ['posting', '✎', 'Posting'],
    ['css', '{ }', 'User CSS'],
    ['about', 'ⓘ', 'About']
  ];
  function tabBody(id) {
    const s = LZ.settings;
    if (id === 'general')
      return html`<h2>General</h2>
      <p>Style: <select data-set="theme">${LZ.THEMES.map(([v, l]) => html`<option value="${v}" ${s.theme === v ? 'selected' : ''}>${l}</option>`)}</select></p>
      <p>Timestamps: <select data-set="timeFormat">${[
        ['date', 'Date and time (12/06/26 (Sun) 16:20:01)'],
        ['relative', 'Relative (5 minutes ago)']
      ].map(([v, l]) => html`<option value="${v}" ${s.timeFormat === v ? 'selected' : ''}>${l}</option>`)}</select></p>
      <p><label><input type="checkbox" data-set="forcedAnon" ${s.forcedAnon ? 'checked' : ''}> Forced anonymity</label> <span class="unimportant">(everyone shows up under one name)</span></p>
      <p style="margin-left:22px">Name to show: <input type="text" data-set="forcedAnonName" value="${s.forcedAnonName}" placeholder="Anonymous" maxlength="35" ${s.forcedAnon ? '' : 'disabled'}></p>
      <p>On phones: <select data-set="phoneLayout">${[
        ['gqd', 'MobileGQD (made for small screens)'],
        ['classic', 'Classic (vichan as on desktop)']
      ].map(([v, l]) => html`<option value="${v}" ${s.phoneLayout === v ? 'selected' : ''}>${l}</option>`)}</select> <span class="unimportant">(screens up to 600px wide)</span></p>
      <p>Replies shown per thread on board pages: <input type="number" min="0" max="50" data-set="threadReplies" value="${s.threadReplies}" style="width:60px"></p>
      <p>Max post height: <input type="number" min="0" max="10000" step="50" data-set="postMaxHeight" value="${s.postMaxHeight}" style="width:70px"> px <span class="unimportant">(0 = no limit)</span></p>
      <p>Max thread height on board pages: <input type="number" min="0" max="20000" step="100" data-set="threadMaxHeight" value="${s.threadMaxHeight}" style="width:70px"> px <span class="unimportant">(0 = no limit)</span></p>`;
    if (id === 'nav') {
      const L = LZ.navLayout();
      const chip = id =>
        html`<span class="lz-chip${customLabel(id) ? ' lz-renamed' : ''}" draggable="true" data-nav="${id}" title="${
          renamable(id) ? (customLabel(id) ? 'Renamed from "' + defaultLabel(id) + '". ' : '') + 'Double-click to rename' : ''
        }">${navLabel(id)}</span>`;
      const zone = (z, label) =>
        html`<div class="lz-nz"><b>${label}</b><div>${L[z].map(
          (g, i) =>
            html`<span class="lz-ng" data-zone="${z}" data-g="${i}"><span class="lz-gh" draggable="true" title="Drag to move the whole group">[</span>${g.map(chip)}<span class="lz-gh" draggable="true" title="Drag to move the whole group">]</span></span>`
        )}<span class="lz-ng lz-new" data-zone="${z}" data-g="new">+ new group</span></div></div>`;
      return html`<h2>Navigation bar</h2>
      <p class="unimportant">Drag links between groups, or into Hidden. Drag a group by its [ ] to move all of it. Double-click a link to rename it (clear the name to go back to the default).</p>
      ${zone('left', 'Left')}${zone('right', 'Right')}
      <div class="lz-nz"><b>Hidden</b><div><span class="lz-ng lz-hid" data-zone="hidden">${L.hidden.length ? L.hidden.map(chip) : html`<i class="unimportant">drop links here to hide them</i>`}</span></div></div>
      <p><input type="button" value="Reset to default" data-lz="navReset"></p>`;
    }
    if (id === 'posting')
      return html`<h2>Posting</h2>
      <p>Default name for anonymous posts:<br><input type="text" data-set="name" placeholder="Anonymous" value="${s.name}" maxlength="35"></p>
      <p class="unimportant">When you're logged in, posts use your account name.</p>`;
    if (id === 'css')
      return html`<h2>User CSS</h2><textarea data-set="customCss" spellcheck="false" style="width:100%;height:230px;font-family:monospace;font-size:11px" placeholder="/* your own CSS, applied on top of the style */">${s.customCss}</textarea>`;
    return html`<h2>About</h2><p>larpy.party shows LibertyParty in an imageboard layout. Everything comes from larty.party's own API.</p>
      <p>Styles from <a href="https://github.com/vichan-devel/vichan" target="_blank" rel="noopener">vichan</a> (MIT-style licence, see vendor/vichan/LICENSE.md in the extension).</p>
      <p><input type="button" value="Use the original site" data-lz="useOriginal"></p>`;
  }
  let optTab = 'general';
  function drawOptions() {
    const box = document.getElementById('options_div');
    if (!box) return;
    LZ.render(
      box.querySelector('#options_tablist'),
      TABS.map(
        ([id, ic, label]) =>
          html`<div class="options_tab_icon${id === optTab ? ' active' : ''}" data-lz="optTab" data-tab="${id}"><i>${ic}</i><div>${label}</div></div>`
      )
    );
    LZ.render(box.querySelector('.options_tab'), tabBody(optTab));
  }
  // Drag and drop for the Nav tab. A drop rebuilds the layout and saves it; the nav bar redraws from the setting.
  function navDragAndDrop(box) {
    // Double-click a link to rename it: Enter or clicking away saves, Escape cancels, an empty name means the default.
    box.addEventListener('dblclick', e => {
      const c = e.target.closest && e.target.closest('.lz-chip');
      if (!c || !renamable(c.dataset.nav) || c.querySelector('input')) return;
      const id = c.dataset.nav;
      c.draggable = false;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'lz-rename';
      inp.maxLength = LZ.NAV_LABEL_MAX;
      inp.value = navText(id);
      inp.placeholder = defaultLabel(id);
      inp.size = Math.max(4, inp.value.length + 1);
      c.replaceChildren(inp);
      inp.focus();
      inp.select();
      let done = false;
      const finish = save => {
        if (done) return;
        done = true;
        if (save) {
          const v = inp.value.trim(),
            labels = { ...LZ.settings.navLabels };
          if (v && v !== defaultLabel(id)) labels[id] = v;
          else delete labels[id];
          LZ.setSetting('navLabels', labels);
        }
        drawOptions();
      };
      inp.addEventListener('input', () => (inp.size = Math.max(4, inp.value.length + 1)));
      inp.addEventListener('keydown', ev => {
        ev.stopPropagation(); // keep Escape from closing the whole options box
        if (ev.key === 'Enter') finish(true);
        else if (ev.key === 'Escape') finish(false);
      });
      inp.addEventListener('blur', () => finish(true));
    });
    let drag = null; // { id } for a link, { zone, g } for a whole group
    const groupAt = e => e.target.closest && e.target.closest('.lz-ng');
    const clearMarks = () => box.querySelectorAll('.lz-over, .lz-dragging').forEach(x => x.classList.remove('lz-over', 'lz-dragging'));
    box.addEventListener('dragstart', e => {
      const h = e.target.closest && e.target.closest('.lz-chip, .lz-gh');
      if (!h) return;
      const g = h.closest('.lz-ng');
      drag = h.classList.contains('lz-chip') ? { id: h.dataset.nav } : { zone: g.dataset.zone, g: +g.dataset.g };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', drag.id || 'group');
      requestAnimationFrame(() => (drag.id ? h : g).classList.add('lz-dragging'));
    });
    box.addEventListener('dragover', e => {
      const t = drag && groupAt(e);
      if (!t || (!drag.id && t.dataset.zone === 'hidden')) return;
      e.preventDefault();
      box.querySelectorAll('.lz-over').forEach(x => x !== t && x.classList.remove('lz-over'));
      t.classList.add('lz-over');
    });
    box.addEventListener('dragend', () => {
      drag = null;
      clearMarks();
    });
    box.addEventListener('drop', e => {
      const t = drag && groupAt(e);
      if (!t) return;
      e.preventDefault();
      const L = LZ.navLayout(),
        z = t.dataset.zone,
        gi = t.dataset.g;
      // drop before or after whatever is under the pointer, by which half of it the pointer is over
      const after = el => {
        const r = el.getBoundingClientRect();
        return e.clientX > r.left + r.width / 2;
      };
      if (drag.id) {
        for (const list of [...L.left, ...L.right, L.hidden]) {
          const k = list.indexOf(drag.id);
          if (k >= 0) list.splice(k, 1);
        }
        let list = z === 'hidden' ? L.hidden : gi === 'new' ? null : L[z][+gi];
        if (!list) L[z].push((list = []));
        const over = e.target.closest('.lz-chip');
        const k = over ? list.indexOf(over.dataset.nav) : -1;
        list.splice(k < 0 ? list.length : k + (after(over) ? 1 : 0), 0, drag.id);
      } else {
        const grp = L[drag.zone][drag.g];
        L[drag.zone][drag.g] = null; // keeps the other indexes valid until the filter below
        if (gi === 'new') L[z].push(grp);
        else L[z].splice(+gi + (after(t) ? 1 : 0), 0, grp);
      }
      L.left = L.left.filter(g => g && g.length);
      L.right = L.right.filter(g => g && g.length);
      drag = null;
      LZ.setSetting('navLayout', L);
      drawOptions();
    });
  }
  LZ.on('navReset', () => {
    LZ.setSetting('navLayout', null);
    LZ.setSetting('navLabels', {});
    drawOptions();
  });
  LZ.on('optTab', el => {
    optTab = el.getAttribute('data-tab');
    drawOptions();
  });
  LZ.on('settings', () => {
    if (document.getElementById('options_handler')) return LZ.actions.closeOptions();
    LZ.closePanels();
    const el = document.createElement('div');
    el.id = 'options_handler';
    el.style.visibility = 'visible';
    el.innerHTML =
      '<div id="options_background" data-lz="closeOptions"></div><div id="options_div" style="width:640px;height:380px;max-width:96vw"><a id="options_close" href="#" data-lz="closeOptions">×</a><div id="options_tablist"></div><div class="options_tab"></div></div>';
    document.getElementById('lz-root').appendChild(el);
    drawOptions();
    navDragAndDrop(el);
    el.addEventListener('input', e => {
      const k = e.target.getAttribute('data-set');
      if (!k) return;
      LZ.setSetting(
        k,
        e.target.type === 'checkbox'
          ? e.target.checked
          : e.target.type === 'number'
            ? LZ.clamp(parseInt(e.target.value, 10) || 0, 0, +e.target.max)
            : e.target.value
      );
      if (k === 'forcedAnon') {
        const n = el.querySelector('[data-set=forcedAnonName]');
        if (n) n.disabled = !e.target.checked;
      }
    });
  });
  LZ.on('closeOptions', () => {
    const o = document.getElementById('options_handler');
    if (o) o.remove();
  });
  document.addEventListener('keydown', e => {
    if (LZ.active && e.key === 'Escape') LZ.actions.closeOptions();
  });
  LZ.on('useOriginal', async () => {
    if (!confirm('Switch back to the original LibertyParty site? Turn larpy.party on again from its toolbar button.')) return;
    await LZ.ext.storage.local.set({ lzEnabled: false }); // the background switches the rules, then reloads this tab
  });

  // ---------- Account ----------
  LZ.loadMe = async () => {
    const r = await LZ.api.me();
    LZ.user = r.ok && r.data ? r.data.user : null;
    return LZ.user;
  };
  async function afterAuth() {
    await LZ.loadMe();
    LZ.startNotifs();
    LZ.refresh();
  }

  LZ.on('login', () =>
    LZ.panel(
      'auth',
      'Log in',
      html`
    <form data-lz-submit="login"><table>
      <tr><td>Username<td><input type="text" name="username" autocomplete="username" required>
      <tr><td>Password<td><input type="password" name="password" autocomplete="current-password" required>
      <tr><td><td><button type="submit">Log in</button> <a href="#" data-lz="register">register</a>
    </table></form>`
    )
  );
  LZ.onSubmit('login', async f => {
    if (LZ.result(await LZ.api.login(f.username.value, f.password.value), 'Logged in.')) {
      LZ.closePanels();
      afterAuth();
    }
  });

  LZ.on('register', async () => {
    LZ.panel(
      'auth',
      'Register',
      html`
      <form data-lz-submit="register"><table>
        <tr><td>Username<td><input type="text" name="username" autocomplete="username" required>
        <tr><td>Name<td><input type="text" name="nickname" required>
        <tr><td>Password<td><input type="password" name="password" autocomplete="new-password" required>
        <tr><td>Again<td><input type="password" name="password2" autocomplete="new-password" required>
        <tr><td>Captcha<td><img id="cap" alt="captcha"> <a href="#" data-lz="newCaptcha">[new]</a><br><input type="text" name="captcha_answer" autocomplete="off" required><input type="hidden" name="captcha_id">
        <tr><td><td><button type="submit">Create account</button> <small id="pow"></small>
      </table></form>`
    );
    loadCaptcha();
  });
  async function loadCaptcha() {
    const r = await LZ.api.captcha(),
      img = document.getElementById('cap'),
      f = document.querySelector('form[data-lz-submit="register"]');
    if (r.ok && img && f) {
      img.src = 'data:image/png;base64,' + r.data.image;
      f.captcha_id.value = r.data.captcha_id;
    }
  }
  LZ.on('newCaptcha', loadCaptcha);
  LZ.onSubmit('register', async f => {
    if (f.password.value !== f.password2.value) return LZ.toast("Passwords don't match.", 'error');
    const btn = f.querySelector('button'),
      st = document.getElementById('pow');
    btn.disabled = true;
    st.textContent = 'solving anti-spam check…';
    try {
      const pow = await LZ.api.solvePow('register');
      const r = await LZ.api.register({
        username: f.username.value,
        nickname: f.nickname.value,
        password: f.password.value,
        pow_challenge: pow.challenge,
        pow_nonce: pow.nonce,
        captcha_id: f.captcha_id.value,
        captcha_answer: f.captcha_answer.value
      });
      if (LZ.result(r, 'Account created. Log in now.')) LZ.actions.login();
      else {
        btn.disabled = false;
        st.textContent = '';
        loadCaptcha();
      }
    } catch (e) {
      LZ.toast(e.message, 'error');
      btn.disabled = false;
      st.textContent = '';
    }
  });
  LZ.on('logout', async () => {
    await LZ.api.logout();
    LZ.toast('Logged out.');
    afterAuth();
  });

  // ---------- Notifications ----------
  LZ.notif = { unread: 0, items: [] };
  let timer = null;
  LZ.startNotifs = () => {
    clearInterval(timer);
    LZ.notif = { unread: 0, items: [] };
    if (!LZ.user) return LZ.rerenderNav();
    const load = async () => {
      const r = await LZ.api.notifications();
      if (r.ok && r.data) {
        LZ.notif = r.data;
        LZ.rerenderNav();
      }
    };
    load();
    timer = setInterval(load, 30000);
  };
  LZ.on('notifs', () => {
    const items = LZ.notif.items || [];
    LZ.panel(
      'ntf',
      'Notifications',
      items.length
        ? items.map(
            n =>
              html`<div class="row ${n.is_read ? '' : 'new'}"><a href="${n.link && n.link.startsWith('/') ? n.link : '#'}">${n.body}</a><br><small>${LZ.full(n.created_at)}</small></div>`
          )
        : html`<div class="row">No notifications.</div>`
    );
    if (LZ.notif.unread) {
      LZ.api.notificationsRead();
      LZ.notif.unread = 0;
      LZ.rerenderNav();
    }
  });
  document.addEventListener('click', e => {
    if (LZ.active && e.target.closest && e.target.closest('#ntf a[href^="/"]')) LZ.closePanels();
  });
})();
