// Home (vichan's "recent" theme), board index pages, catalog, thread page, search and rules — all vichan markup.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const PER = 10,
    API_PAGE = 50, // vichan shows 10 threads a page; larty's API sends 50 at a time
    CAT_CAP = 200; // the catalog endpoint sends at most this many threads; the threads endpoint goes further back
  const boardUrl = tag => (tag ? '/' + LZ.slug(tag) + '/' : '/all/');
  const boardTitle = tag => (tag ? '/' + LZ.slug(tag) + '/ - ' + tag : '/all/ - Overboard');
  const SUBS = { null: 'Every board in one place.' };
  const pageHref = (tag, n) => (tag ? LZ.boardHref(tag) : '/board') + (n > 1 ? '?page=' + n : '');
  const isImg = p => p && !/\.(mp4|webm|mov)$/i.test(p);

  let banners = null;
  async function banner(ctx) {
    if (!banners) {
      const r = await LZ.api.banners();
      banners = r.ok && Array.isArray(r.data) ? r.data : [];
    }
    const el = document.getElementById('banner');
    if (!ctx.alive() || !el || !banners.length) return;
    const b = banners[Math.floor(Math.random() * banners.length)];
    LZ.render(el, html`<img class="board_image" src="${LZ.upload(b.path)}" alt="">`);
  }
  const header = (title, sub) => html`<div id="banner"></div><header><h1>${title}</h1><div class="subtitle">${sub || ''}</div></header>`;

  // larty API pages, cached for a minute
  const pageCache = new Map();
  function apiPage(tag, offset) {
    const key = (tag || '') + ':' + offset,
      hit = pageCache.get(key);
    if (hit && Date.now() - hit.t < 60000) return hit.p;
    const p = LZ.api
      .threads(offset, tag)
      .then(r => (r.ok && Array.isArray(r.data) ? r.data : Promise.reject(new Error(r.error || 'Could not load threads.'))));
    pageCache.set(key, { t: Date.now(), p });
    p.catch(() => pageCache.delete(key));
    return p;
  }
  const catCache = new Map();
  function catalogOf(tag) {
    const hit = catCache.get(tag || '');
    if (hit && Date.now() - hit.t < 60000) return hit.p;
    const p = LZ.api.catalog(tag).then(r => (r.ok && Array.isArray(r.data) ? r.data : []));
    catCache.set(tag || '', { t: Date.now(), p });
    return p;
  }
  // How many threads a board really has. The catalog stops at CAT_CAP, so past that, find the last page of the
  // threads endpoint: double until a page comes back short, then narrow it down (a handful of requests, cached).
  const totalCache = new Map();
  function threadTotal(tag, known) {
    if (known < CAT_CAP) return Promise.resolve(known);
    const hit = totalCache.get(tag || '');
    if (hit && Date.now() - hit.t < 5 * 60000) return hit.p;
    const len = i => apiPage(tag, i * API_PAGE).then(a => a.length);
    const p = (async () => {
      let full = Math.floor(known / API_PAGE) - 1, // the last chunk known to be full
        empty = (full + 1) * 2,
        n;
      while ((n = await len(empty)) === API_PAGE) [full, empty] = [empty, empty * 2];
      if (n) return empty * API_PAGE + n;
      while (empty - full > 1) {
        const mid = (full + empty) >> 1;
        n = await len(mid);
        if (n === API_PAGE) full = mid;
        else if (!n) empty = mid;
        else return mid * API_PAGE + n;
      }
      return (full + 1) * API_PAGE;
    })();
    totalCache.set(tag || '', { t: Date.now(), p });
    p.catch(() => totalCache.delete(tag || ''));
    return p;
  }

  // ---------- Home ----------
  LZ.views.home = async (app, params, ctx) => {
    document.title = 'LibertyParty';
    LZ.render(
      app,
      html`${header('LibertyParty', html`A libertarian imageboard. Read the <a href="/?lz=rules">rules</a> before posting.`)}<div id="home"><p class="unimportant" style="text-align:center">Loading…</p></div>`
    );
    banner(ctx);
    const [a, t, c, all] = await Promise.all([LZ.api.articles(), apiPage(null, 0).catch(() => []), LZ.api.channels(), catalogOf(null)]);
    if (!ctx.alive()) return;
    const arts = a.ok && Array.isArray(a.data) ? a.data : [];
    const rooms = c.ok && Array.isArray(c.data) ? c.data.filter(x => !x.is_staff_only || LZ.isStaff(LZ.user)) : [];
    const news = [...arts.filter(x => x.is_featured), ...arts.filter(x => !x.is_featured)].slice(0, 6);
    const latest = t
      .filter(x => !x.is_pinned)
      .sort((x, y) => (LZ.date(y.last_bumped) || 0) - (LZ.date(x.last_bumped) || 0))
      .slice(0, 8);
    const imgs = [...all]
      .sort((x, y) => (LZ.date(y.created_at) || 0) - (LZ.date(x.created_at) || 0))
      .filter(x => isImg(x.image_path))
      .slice(0, 6);
    const replies = all.reduce((n, x) => n + (+x.reply_count || 0), 0);
    const snip = x =>
      x.title ||
      LZ.decode(x.body_preview || '')
        .replace(/\s+/g, ' ')
        .slice(0, 70) ||
      'No.' + x.id;
    LZ.render(
      document.getElementById('home'),
      html`<div class="lz-home">
      <div class="box wide"><h2>Recent Images</h2><ul class="lz-thumbs">${imgs.map(x => html`<li><a href="/thread/${x.id}" title="${x.title || ''}"><img src="${LZ.upload(x.image_path)}" alt="" loading="lazy"></a></li>`)}</ul></div>
      <div class="box"><h2>News</h2><ul>${news.length ? news.map(x => html`<li>${LZ.day(x.created_at)}: <a href="/article/${x.id}">${x.title}</a></li>`) : html`<li>No news.</li>`}</ul></div>
      <div class="box"><h2>Latest Posts</h2><ul>${latest.map(x => html`<li><strong>/${LZ.slug(LZ.tagsOf(x)[0] || 'all')}/</strong>: <a href="/thread/${x.id}">${snip(x)}</a></li>`)}</ul></div>
      <div class="box"><h2>Rooms</h2><ul>${rooms.map(r => html`<li><a href="/chat?c=${encodeURIComponent(r.name)}">#${r.name}</a>${r.is_staff_only ? ' (staff)' : ''}</li>`)}</ul></div>
      <div class="box"><h2>Stats</h2><ul><li>Threads: ${all.length}</li><li>Total posts: ${all.length + replies}</li><li>Articles: ${arts.length}</li></ul></div>
      <div class="box wide"><h2>Boards</h2><ul class="lz-cols"><li><a href="/board">/all/ - Overboard</a></li>${LZ.BOARD_TAGS.map(x => html`<li><a href="${LZ.boardHref(x)}">/${LZ.slug(x)}/ - ${x}</a></li>`)}</ul></div>
    </div><hr>`
    );
  };

  // ---------- Board index (vichan index.html) ----------
  LZ.views.board = async (app, { tag, query, catalog }, ctx) => {
    if (catalog || query.has('catalog')) return catalogView(app, tag, ctx);
    const page = Math.max(1, parseInt(query.get('page'), 10) || 1);
    document.title = boardUrl(tag) + ' - ' + (tag || 'Overboard');
    LZ.render(
      app,
      html`${header(boardTitle(tag), html`${SUBS[tag] ? html`${SUBS[tag]}<br>` : ''}<a href="${LZ.catalogHref(tag)}">Catalog</a>`)}${LZ.formHTML({ tag })}<hr>
      <div id="threads"><p class="unimportant" style="text-align:center">Loading…</p></div>
      ${LZ.modFieldsHTML()}<div class="clearfix"></div>
      <div class="pages" id="pages"></div>`
    );
    banner(ctx);
    const start = (page - 1) * PER,
      off = Math.floor(start / API_PAGE) * API_PAGE;
    const [items, cat] = await Promise.all([apiPage(tag, off).catch(e => e), catalogOf(tag)]);
    if (!ctx.alive()) return;
    const list = document.getElementById('threads');
    const drawPages = total => {
      const pages = Math.max(1, page, Math.ceil(total / PER));
      LZ.render(
        document.getElementById('pages'),
        html`${page > 1 ? html`<form data-lz-submit="goPage" data-href="${pageHref(tag, page - 1)}"><input type="submit" value="Previous"></form>` : 'Previous'}
      ${Array.from({ length: pages }, (_, i) => i + 1).map(n => html` [<a ${LZ.raw(n === page ? 'class="selected"' : 'href="' + LZ.esc(pageHref(tag, n)) + '"')}>${n}</a>]`)}
      ${page < pages ? html`<form data-lz-submit="goPage" data-href="${pageHref(tag, page + 1)}"><input type="submit" value="Next"></form>` : 'Next'} | <a href="${LZ.catalogHref(tag)}">Catalog</a>`
      );
    };
    // pages from what the catalog knows right away; boards with more than it holds get the rest once counted
    drawPages(cat.length);
    if (cat.length >= CAT_CAP)
      threadTotal(tag, cat.length).then(
        n => ctx.alive() && n > cat.length && drawPages(n),
        () => {}
      );
    if (items instanceof Error) return LZ.failed(list, { error: items.message });
    const mine = items.slice(start - off, start - off + PER);
    if (!mine.length)
      return LZ.render(list, html`<p style="text-align:center">${page > 1 ? 'No threads on this page.' : 'No threads yet.'}</p>`);

    // Each thread starts with what the list has (OP + 2 short reply previews), then loads in full when near the screen.
    const placeholder = t => {
      const prev = (t.preview_replies || []).map(r =>
        LZ.postHTML(
          { id: r.id, parent_id: t.id, image_path: r.image_path, is_anon: 1, anon_name: '…' },
          { bodyHtml: LZ.formatText(LZ.decode(String(r.text || '').replace(/\r\n?/g, '\n'))) }
        )
      );
      const k = Math.max(0, (t.reply_count || 0) - prev.length);
      const omitted = k
        ? html`<span class="omitted">${k} post${k > 1 ? 's' : ''} omitted. <a href="#" data-lz="more" data-id="${t.id}">Click to expand</a>.</span>`
        : '';
      return html`<div class="tw" data-id="${t.id}" data-n="${t.reply_count || 0}"><div class="thread" id="t${t.id}"><a href="#" data-lz="tg" class="lz-hide" title="Hide thread">[–]</a>${LZ.postHTML({ ...t, images: t.image_path ? [t.image_path] : [] }, { op: true, onIndex: true, thread: t, omitted })}${prev}<br class="clear"></div><hr></div>`;
    };
    LZ.render(list, mine.map(placeholder));
    const queue = [];
    let active = 0;
    const pump = () => {
      while (active < 2 && queue.length) {
        const el = queue.shift();
        active++;
        LZ.getThread(+el.getAttribute('data-id'), +el.getAttribute('data-n'))
          .then(data => {
            const th = el.querySelector('.thread');
            if (data && ctx.alive() && th && !th.classList.contains('open'))
              LZ.replaceHtml(th, LZ.threadHTML(data, { limit: LZ.settings.threadReplies, onIndex: true }));
          })
          .finally(() => {
            active--;
            pump();
          });
      }
    };
    const io = new IntersectionObserver(
      es =>
        es.forEach(e => {
          if (e.isIntersecting) {
            io.unobserve(e.target);
            queue.push(e.target);
            pump();
          }
        }),
      { rootMargin: '600px' }
    );
    LZ.$$('.tw', list).forEach(el => io.observe(el));
    ctx.onCleanup(() => {
      io.disconnect();
      queue.length = 0;
    });
  };
  LZ.onSubmit('goPage', f => LZ.go(f.getAttribute('data-href')));

  // ---------- Catalog (vichan's catalog theme) ----------
  let catSort = 'bump',
    catSize = 'small',
    catMedia = false;
  async function catalogView(app, tag, ctx) {
    document.title = boardUrl(tag) + ' - Catalog';
    LZ.render(
      app,
      html`${header(html`Catalog (<a href="${tag ? LZ.boardHref(tag) : '/board'}">${boardUrl(tag)}</a>)`, '')}
      <span>Sort by: </span><select id="sort_by" style="display:inline-block">${[
        ['bump', 'Bump order'],
        ['time', 'Creation date'],
        ['reply', 'Reply count'],
        ['random', 'Random']
      ].map(([v, l]) => html`<option value="${v}" ${v === catSort ? 'selected' : ''}>${l}</option>`)}</select>
      <span>Image size: </span><select id="image_size" style="display:inline-block">${[
        ['vsmall', 'Very small'],
        ['small', 'Small'],
        ['large', 'Large']
      ].map(([v, l]) => html`<option value="${v}" ${v === catSize ? 'selected' : ''}>${l}</option>`)}</select>
      <label><input type="checkbox" id="media_only" ${catMedia ? 'checked' : ''}> Media only</label>
      <div class="theme-catalog"><div class="threads"><div id="Grid"><p class="unimportant" style="text-align:center">Loading…</p></div></div></div>
      <p id="cat_more" style="text-align:center"></p><hr>`
    );
    const [cat0, first] = await Promise.all([catalogOf(tag), apiPage(tag, 0).catch(() => [])]);
    if (!ctx.alive()) return;
    const cat = [...cat0],
      have = new Set(cat.map(x => x.id));
    const prev = new Map(first.map(t => [t.id, t]));
    // The catalog stops at CAT_CAP threads; "Load more" fetches older ones from the threads endpoint, one API page at a time.
    let next = cat.length,
      more = cat.length >= CAT_CAP,
      busy = false;
    const drawMore = () => {
      const shown = catMedia ? cat.filter(x => x.image_path).length : cat.length;
      LZ.render(
        document.getElementById('cat_more'),
        html`<span class="unimportant">${shown} thread${shown === 1 ? '' : 's'}${more ? '' : ', that is all'}</span>
        ${more ? html`<br><input type="button" id="cat_more_btn" value="${busy ? 'Loading…' : 'Load more'}" ${busy ? 'disabled' : ''}>` : ''}`
      );
    };
    const draw = () => {
      const by = {
        bump: x => -(LZ.date(x.last_bumped) || 0),
        time: x => -(LZ.date(x.created_at) || 0),
        reply: x => -(x.reply_count || 0),
        random: () => Math.random()
      }[catSort];
      const list = cat.filter(x => !catMedia || x.image_path).sort((a, b) => by(a) - by(b));
      LZ.render(
        document.getElementById('Grid'),
        list.length
          ? list.map(x => {
              const p = prev.get(x.id),
                body = p ? LZ.decode(p.body_preview || '').slice(0, 200) : '';
              return html`<div class="mix"><div class="thread grid-li grid-size-${catSize}"><a href="/thread/${x.id}">${x.image_path ? (isImg(x.image_path) ? html`<img src="${LZ.upload(x.image_path)}" class="thread-image" loading="lazy" title="${LZ.vdate(x.last_bumped)}">` : html`<video src="${LZ.upload(x.image_path)}" class="thread-image" preload="metadata" muted></video>`) : html`<span class="lz-noimg">No.${x.id}</span>`}</a>
          <div class="replies"><strong>R: ${x.reply_count || 0}${p && p.is_pinned ? ' (sticky)' : ''}</strong>${x.title ? html`<p class="intro"><span class="subject">${x.title}</span></p>` : html`<br>`}${body}</div></div></div>`;
            })
          : html`<p>${catMedia ? 'No threads with media.' : 'No threads.'}</p>`
      );
      drawMore();
    };
    draw();
    document.getElementById('cat_more').addEventListener('click', async e => {
      if (e.target.id !== 'cat_more_btn' || busy) return;
      busy = true;
      drawMore();
      const rows = await apiPage(tag, next).catch(() => null);
      busy = false;
      if (!ctx.alive()) return;
      if (!rows) {
        drawMore();
        return LZ.toast('Could not load more threads.', 'error');
      }
      next += rows.length;
      more = rows.length === API_PAGE;
      for (const t of rows) {
        prev.set(t.id, t);
        // bumps can shift threads between pages, so the same one may come back twice
        if (!have.has(t.id)) have.add(t.id), cat.push({ ...t, image_path: t.image_path || t.video_path || null });
      }
      draw();
    });
    document.getElementById('media_only').addEventListener('change', e => {
      catMedia = e.target.checked;
      draw();
    });
    document.getElementById('sort_by').addEventListener('change', e => {
      catSort = e.target.value;
      draw();
    });
    document.getElementById('image_size').addEventListener('change', e => {
      catSize = e.target.value;
      draw();
    });
  }

  // ---------- Thread page (vichan thread.html) ----------
  LZ.views.thread = async (app, { id }, ctx) => {
    LZ.loading(app);
    const data = await LZ.getThread(id, -1);
    if (!ctx.alive()) return;
    if (!data) return LZ.failed(app, { error: 'Thread not found.' });
    const t = data.thread,
      tag = LZ.tagsOf(t)[0] || null,
      ret = tag ? LZ.boardHref(tag) : '/board';
    LZ.renderNav('thread', { threadTag: tag || 'all' });
    document.title = boardUrl(tag) + ' - ' + (t.title || LZ.stripTags(t.content || '').slice(0, 60) || 'Thread ' + t.id);
    LZ.render(
      app,
      html`${header(boardTitle(tag), '')}
      <div class="banner">Posting mode: Reply <a class="unimportant" href="${ret}">[Return]</a> <a class="unimportant" href="#" data-lz="bottom">[Go to bottom]</a></div>
      ${t.is_locked ? html`<p style="text-align:center"><b>Thread locked.</b> You may not reply at this time.</p>` : LZ.formHTML({ tag, thread: t.id })}<hr>
      <div id="tbox">${LZ.threadHTML(data)}</div>
      <div id="thread-interactions"><span id="thread-links"><a id="thread-return" href="${ret}">[Return]</a> <a id="thread-top" href="#" data-lz="top">[Go to top]</a> <a id="thread-catalog" href="${LZ.catalogHref(tag)}">[Catalog]</a></span>
        ${t.is_locked ? '' : html`<span id="thread-quick-reply"><a id="link-quick-reply" href="#" data-lz="qr" data-t="${t.id}">[Post a Reply]</a></span>`}
        <span id="updater"><a href="#" data-lz="update">[Update]</a> (<label><input type="checkbox" id="auto_update" checked> Auto</label>) <span id="update_secs" class="unimportant"></span></span>
        ${LZ.modFieldsHTML()}</div><div class="clearfix"></div>`
    );
    banner(ctx);
    let known = data,
      secs = 30;
    const youMark = () => {
      const mine = new Set([known.thread, ...(known.replies || [])].filter(p => p.is_you).map(p => String(p.id)));
      LZ.$$('#tbox .body a.lz-quote', app).forEach(a => {
        if (mine.has(a.getAttribute('data-quote')) && !(a.nextElementSibling && a.nextElementSibling.classList.contains('lz-you')))
          LZ.insertHtml(a, 'afterend', LZ.html` <span class="lz-you">(You)</span>`);
      });
    };
    youMark();
    // Update: add new replies at the end and refresh the backlinks of the ones already shown (vichan auto-reload.js)
    LZ.threadUpdate = async (force, redraw) => {
      const st = document.getElementById('update_secs');
      if (st) st.textContent = 'Updating…';
      const fresh = await LZ.getThread(id, -1);
      if (!ctx.alive()) return;
      secs = 30;
      if (!fresh) {
        if (st) st.textContent = 'Update failed';
        return;
      }
      const box = document.getElementById('t' + id);
      if (!box) return;
      if (redraw) {
        LZ.replaceHtml(box, LZ.threadHTML(fresh));
        known = fresh;
        youMark();
        if (st) st.textContent = '';
        return;
      }
      const old = new Map([known.thread, ...(known.replies || [])].map(p => [p.id, p]));
      for (const p of [fresh.thread, ...(fresh.replies || [])]) {
        const o = old.get(p.id),
          el = document.getElementById('p' + p.id);
        if (o && el && JSON.stringify(o.backlinks || []) !== JSON.stringify(p.backlinks || [])) {
          const tmp = document.createElement('div');
          LZ.render(tmp, LZ.postHTML(p, { op: p.id === fresh.thread.id, thread: fresh.thread, opThread: fresh.thread }));
          const ni = tmp.querySelector('#p' + p.id + ' .intro'),
            oi = el.querySelector('.intro');
          if (ni && oi) oi.replaceWith(ni);
        }
      }
      if (JSON.stringify(known.thread.poll || null) !== JSON.stringify(fresh.thread.poll || null)) LZ.pollSwap(fresh.thread);
      const added = (fresh.replies || []).filter(p => !old.has(p.id));
      if (added.length)
        LZ.insertHtml(
          box.querySelector('br.clear'),
          'beforebegin',
          added.map(p => LZ.postHTML(p, { reactions: fresh.reactions, opThread: fresh.thread }))
        );
      known = fresh;
      youMark();
      if (st) st.textContent = added.length ? added.length + ' new post' + (added.length > 1 ? 's' : '') : 'No new posts';
    };
    const tick = setInterval(() => {
      const cb = document.getElementById('auto_update'),
        st = document.getElementById('update_secs');
      if (!cb || !cb.checked || document.hidden) return;
      if (--secs <= 0) LZ.threadUpdate();
      else if (st && secs <= 25) st.textContent = 'Auto update in ' + secs + 's';
    }, 1000);
    ctx.onCleanup(() => {
      clearInterval(tick);
      LZ.threadUpdate = null;
      LZ.actions.qrClose();
    });
  };
  LZ.on('top', () => scrollTo(0, 0));
  LZ.on('bottom', () => scrollTo(0, document.body.scrollHeight));
  LZ.on('update', () => LZ.threadUpdate && LZ.threadUpdate(true));

  // ---------- Search (/?lz=search&q=…) ----------
  LZ.views.search = async (app, { query }, ctx) => {
    const q = query.get('q') || '';
    document.title = 'Search - LibertyParty';
    LZ.render(
      app,
      html`${header('Search', 'Threads, articles and users on LibertyParty')}<form data-lz-submit="search"><table><tr><th>Search</th><td><input type="text" name="q" size="30" value="${q}"> <input type="submit" value="Search"></td></tr></table></form><hr><div id="results"></div>`
    );
    if (!q.trim()) return;
    const box = document.getElementById('results');
    LZ.loading(box);
    const r = await LZ.api.search(q.trim());
    if (!ctx.alive()) return;
    if (!r.ok) return LZ.failed(box, r);
    const { threads = [], articles = [], users = [] } = r.data || {};
    const sect = (title, items, row) =>
      html`<div class="ban"><h2>${title} (${items.length})</h2>${items.length ? items.map(x => html`<p>${row(x)}</p>`) : html`<p>Nothing found.</p>`}</div>`;
    LZ.render(
      box,
      html`${sect('Threads', threads, x => html`<a href="/thread/${x.parent_id || x.id}${x.parent_id ? '#p' + x.id : ''}">${x.title || LZ.stripTags(x.content || '').slice(0, 100) || 'No.' + x.id}</a>${x.created_at ? html` <span class="unimportant">${LZ.vdate(x.created_at)}</span>` : ''}`)}
      ${sect('Articles', articles, x => html`<a href="/article/${x.id}">${x.title}</a> <span class="unimportant">${LZ.day(x.created_at)}</span>`)}
      ${sect('Users', users, x => html`<a href="/u/${encodeURIComponent(x.nickname)}">${x.nickname}</a>`)}`
    );
  };
  LZ.onSubmit('search', f => LZ.go('/?lz=search&q=' + encodeURIComponent(f.q.value.trim())));

  // ---------- Rules (/?lz=rules) ----------
  LZ.views.rules = app => {
    document.title = 'Rules - LibertyParty';
    LZ.render(
      app,
      html`${header('Rules', '')}<div class="ban"><h2>Rules</h2><ol class="lz-rules">${LZ.RULES.map(r => html`<li>${r}</li>`)}</ol>
      <p>Breaking these can get your content removed or your account banned. Legal / copyright requests: lartyparty@proton.me</p></div>
      <p style="text-align:center"><a href="/">[Return]</a></p>`
    );
  };
})();
