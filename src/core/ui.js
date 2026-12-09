// UI plumbing: delegated actions, vichan-style dialogs, hover previews (post-hover.js), highlighting,
// inline image expanding, height limits.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;

  LZ.actions = {};
  LZ.submits = {};
  LZ.on = (name, fn) => {
    LZ.actions[name] = fn;
  };
  LZ.onSubmit = (name, fn) => {
    LZ.submits[name] = fn;
  };
  // A handler that throws would otherwise fail silently and the button would seem to do nothing.
  const failed = e => {
    console.error('[larpy.party]', e);
    LZ.toast('Something went wrong: ' + ((e && e.message) || e), 'error');
  };
  const run = (fn, ...args) => {
    try {
      Promise.resolve(fn(...args)).catch(failed);
    } catch (e) {
      failed(e);
    }
  };

  LZ.toast = (msg, type = 'info') => {
    const box = document.getElementById('msg');
    if (!box) return;
    box.textContent = msg;
    box.className = 'show ' + type;
    clearTimeout(box._t);
    box._t = setTimeout(
      () => {
        box.className = '';
      },
      type === 'error' ? 5000 : 2500
    );
  };
  LZ.result = (r, okMsg) => {
    if (r.ok) {
      if (okMsg) LZ.toast(okMsg, 'ok');
    } else LZ.toast(r.error || 'Something went wrong.', 'error');
    return r.ok;
  };

  // Dialogs in vichan's #alert_handler style. One open at a time; the same toggle closes it again.
  LZ.panel = (id, title, body, { wide } = {}) => {
    const old = document.querySelector('.lz-modal[data-panel="' + id + '"]');
    LZ.closePanels();
    if (old) return null;
    const el = document.createElement('div');
    el.className = 'lz-modal';
    el.setAttribute('data-panel', id);
    LZ.render(
      el,
      html`<div class="lz-modal-bg" data-lz="closePanels"></div><div class="lz-modal-box${wide ? ' wide' : ''}"><a class="lz-modal-x" href="#" data-lz="closePanels" title="Close">×</a><h2>${title}</h2><div class="lz-modal-body">${body}</div></div>`
    );
    document.getElementById('lz-root').appendChild(el);
    const f = el.querySelector('input:not([type=hidden]):not([type=checkbox]), textarea');
    if (f) f.focus();
    return el;
  };
  LZ.closePanels = () => LZ.$$('.lz-modal').forEach(x => x.remove());
  LZ.on('closePanels', () => LZ.closePanels());

  // Highlight + scroll to a post (vichan: highlightReply)
  LZ.flash = el => {
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    LZ.$$('.post.highlighted').forEach(x => x.classList.remove('highlighted'));
    el.classList.add('highlighted');
  };
  LZ.jumpToPost = async id => {
    const el = document.getElementById('p' + id);
    if (el) return LZ.flash(el);
    const r = await LZ.api.postInfo(id);
    if (r.ok && r.data && r.data.thread_id) LZ.go('/thread/' + r.data.thread_id + '#p' + id);
    else LZ.toast('That post is gone.', 'error');
  };

  const threadCache = new Map();
  LZ.getThread = (id, count) => {
    const hit = threadCache.get(+id);
    if (hit && count !== -1 && (count == null || hit.count === count)) return hit.p;
    const p = LZ.api.thread(id).then(r => (r.ok ? r.data : null));
    threadCache.set(+id, { count, p });
    return p;
  };
  async function findPost(id) {
    if (LZ.postCache.has(+id)) return LZ.postCache.get(+id);
    const info = await LZ.api.postInfo(id);
    if (!info.ok || !info.data || !info.data.thread_id) return null;
    const t = await LZ.getThread(info.data.thread_id);
    if (!t) return null;
    return [t.thread, ...(t.replies || [])].find(x => x.id === +id) || null;
  }

  // ---- hover preview (vichan post-hover.js): a floating copy of the quoted post ----
  let pvFor = null;
  async function showPreview(a) {
    const id = a.getAttribute('data-quote');
    pvFor = a;
    const target = document.getElementById('p' + id);
    if (target) {
      // fully in view (below the fixed nav bar): just highlight it
      const r = target.getBoundingClientRect(),
        nav = document.getElementById('nav');
      if (r.top >= (nav ? nav.getBoundingClientRect().bottom : 0) && r.bottom <= innerHeight) {
        if (!target.classList.contains('highlighted')) target.classList.add('highlighted', 'lz-hovhl');
        return;
      }
    }
    const p = await findPost(id);
    if (pvFor !== a || !p) return;
    const pv = document.getElementById('pv');
    LZ.render(pv, LZ.postHTML(p, { preview: true }));
    pv.style.display = 'block';
    const r = a.getBoundingClientRect(),
      w = pv.offsetWidth,
      h = pv.offsetHeight;
    let x = r.right + 8;
    if (x + w > innerWidth - 4) x = Math.max(4, r.left - w - 8);
    pv.style.left = x + 'px';
    pv.style.top = Math.max(4, Math.min(r.top - 10, innerHeight - h - 4)) + 'px';
  }
  function hidePreview() {
    pvFor = null;
    const pv = document.getElementById('pv');
    if (pv) {
      pv.style.display = 'none';
      pv.innerHTML = '';
    }
    LZ.$$('.post.lz-hovhl').forEach(x => x.classList.remove('highlighted', 'lz-hovhl'));
  }

  // ---- height limits: long post bodies and (on board pages) long threads get cut off with a "show full" bar ----
  const CLIP = '.post .body, .tw > .thread';
  const clipRO = new ResizeObserver(es => es.forEach(e => checkClip(e.target)));
  function checkClip(el) {
    if (!el.isConnected || el.closest('#pv')) return;
    const thread = el.classList.contains('thread');
    const open = el.classList.contains('open');
    const over = open || el.scrollHeight > el.clientHeight + 2;
    el.toggleAttribute('data-over', over && !open);
    let bar = el.nextElementSibling && el.nextElementSibling.classList.contains('clipbar') ? el.nextElementSibling : null;
    if (!over) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'clipbar';
      el.after(bar);
    }
    const html = open
      ? '[<a href="#" data-lz="clip">Show less</a>]'
      : thread
        ? 'Thread too long. [<a href="#" data-lz="clip">Show the whole thread</a>]'
        : 'Post too long. [<a href="#" data-lz="clip">Show the full post</a>]';
    if (bar._html !== html) {
      bar._html = html;
      LZ.render(bar, LZ.raw(html));
    }
  }
  LZ.on('clip', a => {
    const el = a.closest('.clipbar').previousElementSibling;
    const open = el.classList.toggle('open');
    checkClip(el);
    if (!open) {
      const r = el.getBoundingClientRect();
      if (r.top < 0) el.scrollIntoView({ block: 'start' });
    }
  });
  function watchClips(node) {
    if (node.nodeType !== 1) return;
    if (node.matches(CLIP)) clipRO.observe(node);
    node.querySelectorAll(CLIP).forEach(x => clipRO.observe(x));
  }

  // File size for the "(144.3 KB, 828x605)" line: from the browser's own record of the download, else a HEAD request.
  const sizes = new Map();
  const fmtSize = b => (b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : b >= 1024 ? (b / 1024).toFixed(1) + ' KB' : b + ' B');
  async function fileSize(url) {
    if (sizes.has(url)) return sizes.get(url);
    const p = (async () => {
      const abs = new URL(url, location.href).href;
      const e = performance.getEntriesByName(abs).find(x => x.encodedBodySize > 0);
      if (e) return e.encodedBodySize;
      try {
        const r = await fetch(abs, { method: 'HEAD', credentials: 'include' });
        const n = +r.headers.get('content-length');
        return n > 0 ? n : null;
      } catch {
        return null;
      }
    })();
    sizes.set(url, p);
    return p;
  }
  LZ.fillFileInfo = async (el, url, w, h) => {
    const d = el && document.querySelector('[data-dim="' + el.getAttribute('data-f') + '"]');
    if (!d) return;
    const dim = w ? w + 'x' + h : '';
    d.textContent = dim || '…';
    const n = await fileSize(url);
    d.textContent = [n ? fmtSize(n) : '', dim].filter(Boolean).join(', ') || '?';
  };

  // Expanded images and videos fit the screen: no wider than the space from their left edge to the right edge of the
  // window (or of the reply box they sit in), no taller than the window below the nav bar (the height cap is in CSS).
  LZ.fitMedia = el => {
    if (!el || !el.isConnected) return;
    const r = el.getBoundingClientRect(),
      cs = getComputedStyle(el),
      px = v => parseFloat(v) || 0;
    const reply = el.closest('.post.reply'),
      rs = reply && reply.parentElement && getComputedStyle(reply);
    let limit = document.documentElement.clientWidth - 8;
    if (rs) limit = Math.min(limit, reply.parentElement.getBoundingClientRect().right - px(rs.marginRight));
    const right = rs ? limit - px(rs.borderRightWidth) - px(rs.paddingRight) : limit;
    const w = right - r.left - px(cs.paddingLeft) - px(cs.paddingRight) - px(cs.borderLeftWidth) - px(cs.borderRightWidth) - px(cs.marginRight);
    const set = v => el.style.setProperty('--lz-fitw', Math.max(120, Math.floor(v)) + 'px');
    set(w);
    // the boxes around the picture (their margins, padding) can still push the reply past the edge: take off what sticks out
    const over = (rs ? reply : el).getBoundingClientRect().right - limit;
    if (over > 0.5) set(w - over);
  };
  // Expanded media in a height-limited thread (board pages): the limit grows with them, so a picture pushes the rest of
  // the thread down instead of being cut off at the "Thread too long" line. _lzThumbH is the size before expanding.
  LZ.growClip = el => {
    const th = el && el.closest('.tw > .thread');
    if (!th) return;
    th.style.removeProperty('--lz-grow');
    const base = parseFloat(getComputedStyle(th).maxHeight);
    if (!base) return; // no limit, or the whole thread is shown
    const top = th.getBoundingClientRect().top;
    let grow = 0,
      need = 0;
    th.querySelectorAll('.post-image.lz-full, .lz-vid.open').forEach(m => {
      grow += Math.max(0, m.offsetHeight - (m._lzThumbH || 0));
      need = Math.max(need, m.getBoundingClientRect().bottom - top + 12); // and never cut through one
    });
    const g = Math.max(grow, need - base);
    if (g > 0) th.style.setProperty('--lz-grow', Math.ceil(g) + 'px');
  };
  let fitT;
  addEventListener('resize', () => {
    clearTimeout(fitT);
    fitT = setTimeout(() => {
      LZ.$$('#lz-root .post-image.lz-full, #lz-root .lz-vid.open video.post-image').forEach(LZ.fitMedia);
      LZ.$$('#lz-root .tw > .thread').forEach(th => LZ.growClip(th.querySelector('.post-image.lz-full, .lz-vid.open')));
    }, 100);
  });

  LZ.installUi = root => {
    // the × after a file input: shown once a file is picked, clears the pick
    const syncFileClear = input => {
      const x = input.nextElementSibling;
      if (x && x.classList.contains('lz-file-clear')) x.hidden = !input.files.length;
    };
    root.addEventListener('change', e => {
      if (e.target.matches('input[type=file]')) syncFileClear(e.target);
    });
    root.addEventListener('reset', e => setTimeout(() => e.target.querySelectorAll('input[type=file]').forEach(syncFileClear)));
    LZ.on('fileClear', x => {
      const input = x.previousElementSibling;
      input.value = '';
      syncFileClear(input);
    });
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(watchClips))).observe(root, { childList: true, subtree: true });
    watchClips(root);
    root.addEventListener('click', e => {
      const t = e.target;
      const act = t.closest('[data-lz]');
      const inner = t.closest('a[href]:not([href="#"]), button, input');
      if (act && !(inner && inner !== act && act.contains(inner))) {
        const fn = LZ.actions[act.getAttribute('data-lz')];
        if (fn) {
          e.preventDefault();
          run(fn, act, e);
          return;
        }
      }
      const sp = t.closest('.lz-spoiler');
      if (sp) {
        sp.classList.toggle('lz-revealed');
        return;
      }
      const q = t.closest('a[data-quote]');
      if (q && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        hidePreview();
        LZ.jumpToPost(q.getAttribute('data-quote'));
        return;
      }
      const cq = t.closest('a[data-chatquote]');
      if (cq) {
        e.preventDefault();
        const m = document.getElementById('p' + cq.getAttribute('data-chatquote'));
        m ? LZ.flash(m) : LZ.toast("That message isn't loaded.");
        return;
      }
      // inline image expanding (vichan inline-expanding.js)
      const img = t.closest('a.lz-img');
      if (img && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        const i = img.querySelector('img');
        if (!i.classList.contains('lz-full')) i._lzThumbH = i.offsetHeight;
        if (i.classList.toggle('lz-full')) LZ.fitMedia(i);
        else if (i.getBoundingClientRect().top < 0) i.scrollIntoView();
        LZ.growClip(i);
        return;
      }
      const vb = t.closest('.lz-vid:not(.open)');
      if (vb) {
        e.preventDefault();
        LZ.expandVideo(vb);
        return;
      }
      const ci = t.closest('img.ci');
      if (ci) {
        e.preventDefault();
        ci.classList.toggle('lz-full');
        return;
      }
      const tsImg = t.closest('img.lz-zoom');
      if (tsImg) {
        tsImg.classList.toggle('lz-full');
        return;
      }
      const a = t.closest('a[href]');
      if (a && !a.target && !a.hasAttribute('download') && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
        const href = a.getAttribute('href');
        if (href === '#') {
          e.preventDefault();
          return;
        }
        if (href.startsWith('#p')) {
          e.preventDefault();
          LZ.jumpToPost(href.slice(2));
          return;
        }
        if (href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/static/') && !href.startsWith('/api/')) {
          e.preventDefault();
          LZ.go(href);
        }
      }
    });
    root.addEventListener('submit', e => {
      const f = e.target.closest('form[data-lz-submit]');
      if (!f) return;
      e.preventDefault();
      const fn = LZ.submits[f.getAttribute('data-lz-submit')];
      if (fn) run(fn, f, e);
    });
    // mousemove too, not just mouseover: after a scroll has hidden the preview, nudging the mouse on the same link
    // brings it back without leaving the link first
    const hoverQuote = e => {
      const q = e.target.closest && e.target.closest('a[data-quote]');
      if (q) {
        if (pvFor !== q) {
          hidePreview();
          showPreview(q);
        }
      } else if (pvFor) hidePreview();
    };
    root.addEventListener('mouseover', hoverQuote);
    root.addEventListener('mousemove', hoverQuote, { passive: true });
    document.addEventListener('scroll', hidePreview, true);
    // "144.3 KB, 828x605" in the file line once the image has loaded (the API doesn't send either)
    root.addEventListener(
      'load',
      e => {
        const img = e.target;
        if (img.tagName !== 'IMG' || !img.hasAttribute('data-f')) return;
        if (img.naturalWidth) LZ.fillFileInfo(img, img.currentSrc || img.src, img.naturalWidth, img.naturalHeight);
      },
      true
    );
    // videos: dimensions once their metadata is in
    document.addEventListener(
      'loadedmetadata',
      e => {
        const v = e.target;
        if (v.tagName === 'VIDEO' && v.hasAttribute('data-f') && v.getAttribute('data-f'))
          LZ.fillFileInfo(v, v.currentSrc.replace(/#.*$/, ''), v.videoWidth, v.videoHeight);
      },
      true
    );
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        LZ.closePanels();
        hidePreview();
      }
    });
  };
})();
