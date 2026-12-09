// Posts, threads, the post form and quick reply, written as vichan's markup so vichan's stylesheets apply
// (div.thread > .files + div.post.op, div.post.reply, p.intro, a.post_no, div.body, span.omitted …).
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const fname = p =>
    String(p || '')
      .split('/')
      .pop();
  let fid = 0;
  LZ.postCache = new Map(); // id -> post data, for hover previews

  LZ.postName = p => (p.is_anon ? p.anon_name || 'Anonymous' : p.nickname || p.author_nickname || p.username_fallback || 'Anonymous');
  const CAPS = { owner: 'Owner', admin: 'Admin', janny: 'Mod' }; // larty's "author" role isn't shown; threads mark the OP instead
  // Same poster as the thread's OP: same account, or the same tripcode when both posted anonymously.
  // (A matching anonymous name alone proves nothing, anyone can type it.)
  LZ.isOpPoster = (p, t) =>
    !!t && (p.id === t.id || (p.user_id != null && p.user_id === t.user_id) || (!!p.anon_trip && p.anon_trip === t.anon_trip));
  const hex = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : null);
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const p2 = n => String(n).padStart(2, '0');
  // vichan's post_date: m/d/y (D) H:i:s, in your local time
  LZ.vdate = s => {
    const d = LZ.date(s);
    return d
      ? p2(d.getMonth() + 1) +
          '/' +
          p2(d.getDate()) +
          '/' +
          p2(d.getFullYear() % 100) +
          ' (' +
          DAYS[d.getDay()] +
          ') ' +
          p2(d.getHours()) +
          ':' +
          p2(d.getMinutes()) +
          ':' +
          p2(d.getSeconds())
      : '';
  };
  // Post times, as a date or as "5 minutes ago" ([Options] → Timestamps); hovering shows the other one.
  const timeText = s => (LZ.settings.timeFormat === 'relative' ? [LZ.ago(s), LZ.vdate(s)] : [LZ.vdate(s), LZ.ago(s)]);
  LZ.vtime = s => {
    const d = LZ.date(s),
      [text, title] = timeText(s);
    return html`<time datetime="${d ? d.toISOString() : ''}" data-t="${s || ''}" title="${title}">${text}</time>`;
  };
  LZ.refreshTimes = () =>
    LZ.$$('time[data-t]').forEach(t => {
      [t.textContent, t.title] = timeText(t.getAttribute('data-t'));
    });
  LZ.onSettings(key => key === 'timeFormat' && LZ.refreshTimes());
  setInterval(() => LZ.active && LZ.settings.timeFormat === 'relative' && LZ.refreshTimes(), 30000);

  LZ.filesOf = p => {
    const out = [];
    if (p.is_approved === 0 && p.image_path) return out; // chat images waiting for approval
    const imgs = (p.images && p.images.length ? p.images : p.image_path ? [p.image_path] : []).filter(Boolean);
    imgs.forEach(src => out.push({ kind: /\.(mp4|webm|mov)$/i.test(src) ? 'video' : 'image', url: LZ.upload(src), name: fname(src) }));
    if (p.video_path && (p.video_status === 'ready' || !p.video_status))
      out.push({ kind: 'video', url: LZ.upload(p.video_path), name: fname(p.video_path) });
    return out;
  };

  // Videos show as a still (first frame) with a ▶; click to expand to full size and play, [Close] to shrink back.
  LZ.videoThumb = (url, cls, fid) =>
    html`<div class="lz-vid" title="Click to play"><video class="${cls}" src="${url}#t=0.1" data-f="${fid || ''}" muted playsinline preload="metadata"></video><span class="lz-play">▶</span></div>`;
  let vidN = 0;
  LZ.expandVideo = box => {
    const v = box.querySelector('video');
    if (!v || box.classList.contains('open')) return;
    box.id = box.id || 'lzv' + ++vidN;
    box._lzThumbH = box.offsetHeight;
    box.classList.add('open');
    box.title = '';
    if (v.classList.contains('post-image')) LZ.fitMedia(v);
    LZ.growClip(box);
    v.controls = true;
    v.loop = true;
    v.muted = false;
    v.play().catch(() => {});
    const close = html`<span class="lz-vclose">[<a href="#" data-lz="vclose" data-v="${box.id}">Close</a>]</span>`;
    const info = box.closest('.file') && box.closest('.file').querySelector('.fileinfo');
    if (info) LZ.insertHtml(info, 'beforeend', html` ${close}`);
    else LZ.insertHtml(box, 'beforebegin', close);
  };
  LZ.on('vclose', el => {
    const box = document.getElementById(el.getAttribute('data-v'));
    el.parentElement.remove();
    if (!box) return;
    const v = box.querySelector('video');
    v.pause();
    v.controls = false;
    v.muted = true;
    try {
      v.currentTime = 0.1;
    } catch {}
    box.classList.remove('open');
    box.title = 'Click to play';
    LZ.growClip(box);
    if (box.getBoundingClientRect().top < 0) box.scrollIntoView();
  });

  function filesHTML(files) {
    if (!files.length) return '';
    const multi = files.length > 1;
    return html`<div class="files${multi ? ' multifile' : ''}">${files.map(f => {
      f.fid = 'f' + ++fid;
      return html`<div class="file${multi ? ' multifile' : ''}"${multi ? LZ.raw(' style="width:295px"') : ''}><p class="fileinfo"><span>File: <a href="${f.url}" download="${f.name}" title="Download ${f.name}">${f.name.length > 40 ? f.name.slice(0, 32) + '…' + f.name.slice(-6) : f.name}</a></span> <span class="unimportant">(<span data-dim="${f.fid}">…</span>)</span></p>
        ${f.kind === 'image' ? html`<a href="${f.url}" target="_blank" rel="noopener" class="lz-img"><img class="post-image" src="${f.url}" data-f="${f.fid}" loading="lazy" alt=""></a>` : LZ.videoThumb(f.url, 'post-image', f.fid)}</div>`;
    })}</div>`;
  }

  function nameBits(p, opT) {
    const s = LZ.settings,
      mark = html`${opT && LZ.isOpPoster(p, opT) ? html` <span class="lz-op">(OP)</span>` : ''}${p.is_you ? html` <span class="lz-you">(You)</span>` : ''}`;
    // [Options] → Forced anonymity: everyone gets the same name; no trips, capcodes, flairs or profile links
    if (s.forcedAnon) return html`<span class="name">${s.forcedAnonName.trim() || 'Anonymous'}</span>${mark}`;
    const name = LZ.postName(p),
      anon = !!p.is_anon || !(p.nickname || p.author_nickname);
    const role = p.role || p.author_role;
    return html`${anon ? html`<span class="name">${name}</span>` : html`<a class="lz-nl" href="/u/${encodeURIComponent(name)}"><span class="name">${name}</span></a>`}${p.anon_trip ? html` <span class="trip">!${p.anon_trip}</span>` : ''}${CAPS[role] && !anon ? html` <span class="capcode">## ${CAPS[role]}</span>` : ''}${p.flair_tag ? html` <span class="lz-flair" style="${hex(p.flair_color) ? 'color:' + hex(p.flair_color) : ''}">[${p.flair_tag}]</span>` : ''}${mark}`;
  }

  function reactionsHTML(kind, id, map) {
    const e = Object.entries(map || {});
    if (!e.length) return '';
    return html`<div class="lz-rx">${e.map(([emoji, r]) => html`<a href="#" data-lz="react" data-kind="${kind}" data-id="${id}" data-emoji="${emoji}" title="${r.u || ''}">${emoji} ${r.c}</a>`)}<a href="#" data-lz="reactPick" data-kind="${kind}" data-id="${id}" title="React">+</a></div>`;
  }
  const vichanClasses = s =>
    String(s)
      .replace(/class="lz-green/g, 'class="quote lz-green')
      .replace(/class="lz-spoiler/g, 'class="spoiler lz-spoiler');

  // opts: { op, onIndex, thread, reactions, kind, bodyHtml, preview, omitted }
  LZ.postHTML = (p, opts = {}) => {
    const op = !!opts.op && !opts.preview,
      kind = opts.kind || 'post',
      T = p.parent_id || p.id;
    if (!opts.preview && p.id) LZ.postCache.set(+p.id, { ...p, _opThread: opts.opThread || (opts.op ? p : null) });
    if (opts.preview && !opts.opThread && p._opThread) opts = { ...opts, opThread: p._opThread };
    const files = LZ.filesOf(p);
    const bodyHtml = opts.bodyHtml || (p.is_deleted ? LZ.raw('<span class="unimportant">[deleted]</span>') : LZ.contentHtml(p.content));
    const intro = html`<p class="intro">${opts.preview ? '' : html`<input type="checkbox" class="delete" id="delete_${p.id}" value="${p.id}" data-kind="${kind}">${kind === 'post' ? html`<a href="#" class="post-btn" title="Post menu" data-lz="pmenu" data-id="${p.id}" data-t="${T}" data-you="${p.is_you ? 1 : ''}">▶</a>` : ''}`}<label for="delete_${p.id}">${p.title ? html`<span class="subject">${p.title}</span> ` : ''}${nameBits(p, opts.opThread || (opts.op ? p : null))} ${LZ.vtime(p.created_at)}</label>&nbsp;<a class="post_no" href="/thread/${T}#p${p.id}" data-lz="hl" data-id="${p.id}" title="Go to this post in its thread">№</a><a class="post_no" href="#" data-lz="cite" data-id="${p.id}" data-t="${T}" title="Reply to this post">${p.id}</a>${p.is_pinned ? html`<span class="lz-icon" title="Sticky">📌︎</span>` : ''}${p.is_locked ? html`<span class="lz-icon" title="Locked">🔒︎</span>` : ''}${op && opts.onIndex ? html` <a href="/thread/${T}">[Reply]</a>` : ''}${p.backlinks && p.backlinks.length && !opts.preview ? p.backlinks.map(b => html`<span class="mentioned unimportant"><a class="lz-quote" data-quote="${b}" href="#p${b}">&gt;&gt;${b}</a></span>`) : ''}</p>`;
    const body = html`<div class="body">${LZ.raw(vichanClasses(LZ.toHtml(bodyHtml)))}${p.is_banned || p.author_banned ? html`<br><br><span class="public_ban">(USER WAS BANNED FOR THIS POST)</span>` : ''}</div>`;
    const pending = p.is_approved === 0 && (p.image_path || (p.images && p.images.length || p.video_path));
    const extra = html`${pending ? html`<div class="lz-pending">${LZ.pendingMedia()}</div>` : ''}${op && opts.thread ? LZ.pollHTML(opts.thread) : ''}${p.under_review ? html`<div class="unimportant">[awaiting review]</div>` : ''}${opts.preview ? '' : reactionsHTML(kind, p.id, (opts.reactions || {})[p.id] || p.reactions)}`;
    if (op) return html`${filesHTML(files)}<div class="post op" id="p${p.id}">${intro}${body}${extra}${opts.omitted || ''}</div>`;
    return html`<div class="post reply${opts.preview ? ' post-hover' : ''}" id="${opts.preview ? '' : 'p' + p.id}">${intro}${filesHTML(files)}<div class="body"${files.length > 1 ? LZ.raw(' style="clear:both"') : ''}>${LZ.raw(vichanClasses(LZ.toHtml(bodyHtml)))}</div>${extra}</div>${opts.preview ? '' : LZ.raw('<br>')}`;
  };

  // Poll under the OP (thread pages and threads loaded on board pages). Always a slot with data-poll-t, so a poll
  // can be swapped in after a vote, an update or when the thread's poster adds one.
  const pollOwner = t => !!(LZ.user && t && ((t.user_id != null && t.user_id === LZ.user.id) || t.is_you));
  LZ.pollHTML = t => {
    const poll = t && t.poll;
    if (!poll || !Array.isArray(poll.options))
      return html`<div class="lz-poll-slot" data-poll-t="${t ? t.id : ''}">${
        t && t.poll === null && pollOwner(t) ? html`<a href="#" class="lz-poll-add" data-lz="pollAdd" data-id="${t.id}">[Add a poll]</a>` : ''
      }</div>`;
    const total = poll.total_votes || 0,
      voted = poll.your_vote != null,
      top = Math.max(0, ...poll.options.map(o => o.votes || 0));
    const rows = poll.options.map(o => {
      const pct = total ? Math.round(((o.votes || 0) / total) * 100) : 0,
        mine = poll.your_vote === o.id,
        cls = 'lz-popt' + (mine ? ' mine' : '') + (total && o.votes === top ? ' top' : '');
      const inner = html`<span class="lz-pbar" style="width:${pct}%"></span><span class="lz-ptext">${mine ? '✓ ' : ''}${o.text}</span><span class="lz-pnum">${pct}% · ${o.votes || 0}</span>`;
      return voted
        ? html`<div class="${cls}">${inner}</div>`
        : html`<a href="#" class="${cls}" data-lz="vote" data-poll="${poll.id}" data-opt="${o.id}" title="Vote for this">${inner}</a>`;
    });
    return html`<div class="lz-poll-slot" data-poll-t="${t.id}"><div class="lz-poll${voted ? ' res' : ''}">
      <div class="lz-phead"><span class="lz-pq"><span class="lz-plabel">Poll</span>${poll.question ? html` ${poll.question}` : ''}</span><span class="lz-pcount">${total} vote${total === 1 ? '' : 's'}</span></div>
      ${rows}
      <div class="lz-pfoot">${voted ? 'You voted.' : html`Click an option to vote. One vote per user. <a href="#" data-lz="pollResults">[show results]</a>`}</div>
    </div></div>`;
  };
  // put a thread's current poll in its slot(s) on the page
  LZ.pollSwap = t => LZ.$$('.lz-poll-slot[data-poll-t="' + t.id + '"]').forEach(el => LZ.replaceHtml(el, LZ.pollHTML(t)));
  const pollReload = async T => {
    const data = await LZ.getThread(+T, -1);
    if (data && data.thread) LZ.pollSwap(data.thread);
  };
  const slotOf = el => el.closest('.lz-poll-slot');

  // A whole thread. limit = how many of the last replies to show (null = all).
  LZ.threadHTML = (data, { limit = null, onIndex = false } = {}) => {
    const t = data.thread,
      rs = data.replies || [];
    const k = limit == null ? 0 : Math.max(0, rs.length - limit);
    const im = rs.slice(0, k).filter(r => LZ.filesOf(r).length).length;
    const omitted = k
      ? html`<span class="omitted">${k} post${k > 1 ? 's' : ''}${im ? ' and ' + im + ' image repl' + (im > 1 ? 'ies' : 'y') : ''} omitted. <a href="#" data-lz="more" data-id="${t.id}">Click to expand</a>.</span>`
      : '';
    return html`<div class="thread" id="t${t.id}"><a href="#" data-lz="tg" class="lz-hide" title="Hide thread">[–]</a>${LZ.postHTML(t, { op: true, onIndex, thread: t, reactions: data.reactions, omitted })}${rs.slice(k).map(r => LZ.postHTML(r, { reactions: data.reactions, opThread: t }))}<br class="clear"></div>`;
  };

  // ---------- Attachments: a list the files are added to, so they can come from several folders (Add files… again,
  // drag them onto the form, or paste an image), be put in order (drag, or ◀ ▶) and be taken out one by one (×).
  // The list lives on the form element (f._att); the file input only picks. ----------
  const isMedia = x => /^(image|video)\//.test(x.type);
  const attHTML = () =>
    html`<input type="file" multiple accept="image/*,video/*" class="lz-att-in" hidden><input type="button" value="Add files…" data-lz="attPick"> <span class="unimportant lz-att-tip">or drag / paste them here</span><div class="lz-att"></div>`;
  const attOf = f => (f._att = f._att || []);
  // a small still for the list: drawn on a canvas, since the site's CSP only lets data: pictures in
  async function attThumb(file) {
    try {
      const bm = await createImageBitmap(file),
        s = Math.min(1, 96 / Math.max(bm.width, bm.height)),
        c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bm.width * s));
      c.height = Math.max(1, Math.round(bm.height * s));
      c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      bm.close();
      return c.toDataURL('image/png');
    } catch {
      return '';
    }
  }
  // images first, in the chosen order; the one video always goes last (the site shows it after the images)
  const attSort = list => list.sort((a, b) => a.video - b.video);
  function attRender(f) {
    const box = f.querySelector('.lz-att');
    if (!box) return;
    const list = attOf(f),
      imgs = list.filter(a => !a.video).length;
    LZ.render(
      box,
      html`${list.map(
        (a, i) =>
          html`<span class="lz-att-i${a.video ? ' vid' : ''}" data-i="${i}" ${a.video ? '' : LZ.raw('draggable="true"')} title="${a.file.name}${a.video ? ' (videos always come after the images)' : imgs > 1 ? ' (drag to reorder)' : ''}">${
            a.thumb ? html`<img src="${a.thumb}" alt="" draggable="false">` : html`<span class="lz-att-ph">${a.video ? '▶' : a.file.name.split('.').pop().slice(0, 5)}</span>`
          }<span class="lz-att-b">${!a.video && imgs > 1 ? html`<a href="#" data-lz="attMove" data-d="-1" title="Move left">◀</a><a href="#" data-lz="attMove" data-d="1" title="Move right">▶</a>` : ''}<a href="#" data-lz="attDel" title="Remove">×</a></span></span>`
      )}`
    );
    const tip = f.querySelector('.lz-att-tip');
    if (tip) tip.textContent = list.length ? list.length + ' file' + (list.length > 1 ? 's' : '') + (imgs > 1 ? ', drag or ◀ ▶ to reorder' : '') : 'or drag / paste them here';
  }
  function attAdd(f, files) {
    const list = attOf(f);
    let skipped = 0,
      vids = 0;
    for (const file of files) {
      if (!isMedia(file)) {
        skipped++;
        continue;
      }
      if (list.some(a => a.file.name === file.name && a.file.size === file.size && a.file.lastModified === file.lastModified)) continue;
      const video = file.type.startsWith('video/');
      if (video && list.some(a => a.video)) {
        vids++;
        continue;
      }
      const a = { file, video, thumb: '' };
      list.push(a);
      if (!video)
        attThumb(file).then(t => {
          a.thumb = t;
          if (list.includes(a)) attRender(f);
        });
    }
    attSort(list);
    attRender(f);
    if (vids) LZ.toast('Only one video per post.', 'error');
    else if (skipped) LZ.toast('Only images and videos can be attached.', 'error');
  }
  LZ.attClear = f => {
    f._att = [];
    attRender(f);
  };
  const formOf = el => el && el.closest && el.closest('form[data-lz-submit="post"]');
  LZ.on('attPick', el => formOf(el).querySelector('.lz-att-in').click());
  LZ.on('attDel', el => {
    const f = formOf(el);
    attOf(f).splice(+el.closest('.lz-att-i').getAttribute('data-i'), 1);
    attRender(f);
  });
  const attMoveTo = (f, from, to) => {
    const list = attOf(f);
    const imgs = list.filter(a => !a.video).length;
    to = LZ.clamp(to, 0, imgs - 1);
    if (from === to || list[from].video) return;
    list.splice(to, 0, list.splice(from, 1)[0]);
    attRender(f);
  };
  LZ.on('attMove', el => {
    const i = +el.closest('.lz-att-i').getAttribute('data-i');
    attMoveTo(formOf(el), i, i + +el.getAttribute('data-d'));
  });
  document.addEventListener('change', e => {
    const input = e.target;
    if (!LZ.active || !input.classList || !input.classList.contains('lz-att-in')) return;
    attAdd(formOf(input), [...input.files]);
    input.value = ''; // so the same file can be picked again after removing it
  });
  document.addEventListener('paste', e => {
    const f = LZ.active && formOf(e.target),
      files = f && e.clipboardData ? [...e.clipboardData.files].filter(isMedia) : [];
    if (!files.length) return;
    e.preventDefault();
    attAdd(f, files);
  });
  // drag and drop: files from outside onto a post form, and the list's own items to reorder them
  let dragI = null;
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const itemAt = e => (e.target && e.target.closest ? e.target.closest('.lz-att-i') : null);
  document.addEventListener('dragstart', e => {
    const it = LZ.active && itemAt(e);
    if (!it) return;
    dragI = { f: formOf(it), i: +it.getAttribute('data-i') };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
    it.classList.add('drag');
  });
  document.addEventListener('dragend', () => {
    dragI = null;
    LZ.$$('.lz-att-i.drag, .lz-att-i.over').forEach(x => x.classList.remove('drag', 'over'));
  });
  document.addEventListener('dragover', e => {
    if (!LZ.active) return;
    const f = formOf(e.target);
    if (dragI) {
      const it = itemAt(e);
      if (!it || formOf(it) !== dragI.f) return;
      e.preventDefault();
      LZ.$$('.lz-att-i.over').forEach(x => x !== it && x.classList.remove('over'));
      it.classList.add('over');
    } else if (f && hasFiles(e)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      f.classList.add('lz-dropping');
    }
  });
  document.addEventListener('dragleave', e => {
    const f = formOf(e.target);
    if (f && !f.contains(e.relatedTarget)) f.classList.remove('lz-dropping');
  });
  document.addEventListener('drop', e => {
    if (!LZ.active) return;
    const f = formOf(e.target);
    if (dragI) {
      const it = itemAt(e);
      if (it && formOf(it) === dragI.f) {
        e.preventDefault();
        attMoveTo(dragI.f, dragI.i, +it.getAttribute('data-i'));
      }
    } else if (f && hasFiles(e)) {
      e.preventDefault();
      f.classList.remove('lz-dropping');
      attAdd(f, [...e.dataTransfer.files]);
    }
  });

  // ---------- Post form (vichan's post_form.html) ----------
  LZ.formHTML = ({ tag = null, thread = null } = {}) => {
    const u = LZ.user,
      btn = html`<input type="submit" value="${thread ? 'New Reply' : 'New Topic'}" style="margin-left:2px">`;
    // MobileGQD (phones, app.css): the form waits behind a button, and threads get a floating Reply that opens quick reply
    return html`<div id="show-post-form" class="lz-showform" data-lz="showForm"><span class="lz-br">[</span><a href="#" data-lz="showForm">${thread ? 'Post a Reply' : 'Start a New Thread'}</a><span class="lz-br">]</span></div>${
      thread ? html`<a href="#" class="lz-fab" data-lz="qr" data-t="${thread}">Reply</a>` : ''
    }<form name="post" id="f" data-lz-submit="post" data-thread="${thread || ''}"><table>
      <tr><th>Name</th><td>${u ? html`<span class="name">${u.nickname || u.username}</span> <span class="unimportant">(logged in)</span>` : html`<input type="text" name="anon_name" size="25" maxlength="35" autocomplete="off" placeholder="Anonymous" value="${LZ.settings.name}">`}${thread ? btn : ''}</td></tr>
      ${
        thread
          ? ''
          : html`<tr><th>Subject</th><td><input style="float:left" type="text" name="title" size="25" maxlength="100" autocomplete="off">${btn}</td></tr>
      <tr><th>Boards</th><td class="lz-tags">${LZ.BOARD_TAGS.map(t => html`<label><input type="checkbox" name="tag" value="${t}" ${t === tag ? 'checked' : ''}>${LZ.slug(t)}</label> `)}</td></tr>`
      }
      <tr><th>Comment</th><td><textarea name="content" id="body" rows="5" cols="35" maxlength="20000"></textarea> <a href="#" class="lz-fmt-q" data-lz="fmtHelp" title="Text formatting">[?]</a></td></tr>
      <tr><th>File</th><td>${attHTML()}</td></tr>
    </table></form>`;
  };

  LZ.on('showForm', a => {
    const box = a.closest('.lz-showform');
    box.classList.add('open');
    const f = box.parentNode.querySelector('form[name=post]'),
      first = f && (f.querySelector('input[name=title]') || f.querySelector('textarea'));
    if (first) first.focus();
  });

  // ---------- Quick reply (like vichan's quick-reply.js): click a post number ----------
  function qrBox(T) {
    let qr = document.getElementById('quick-reply');
    if (qr && +qr.getAttribute('data-t') !== +T) {
      qr.remove();
      qr = null;
    }
    if (!qr) {
      const u = LZ.user;
      qr = document.createElement('div');
      qr.id = 'quick-reply';
      qr.setAttribute('data-t', T);
      LZ.render(
        qr,
        html`<div class="handle">Quick Reply <span class="unimportant">to No.${T}</span><a class="close-btn" href="#" data-lz="qrClose" title="Close">×</a></div>
        <form data-lz-submit="post" data-thread="${T}" data-qr="1"><table>
          <tr><td>${u ? html`<span class="name">${u.nickname || u.username}</span>` : html`<input type="text" name="anon_name" placeholder="Name" maxlength="35" value="${LZ.settings.name}">`}</td></tr>
          <tr><td><textarea name="content" rows="6" placeholder="Comment"></textarea><a href="#" class="lz-fmt-q lz-fmt-qr" data-lz="fmtHelp" title="Text formatting">[?]</a></td></tr>
          <tr><td><input type="submit" value="New Reply" style="float:right">${attHTML()}</td></tr>
        </table></form>`);
      document.getElementById('lz-root').appendChild(qr);
      const h = qr.querySelector('.handle');
      // pointer events, so it can be dragged with a finger as well as the mouse
      h.addEventListener('pointerdown', e => {
        if (e.target.closest('a') || e.button !== 0) return;
        const r = qr.getBoundingClientRect(),
          dx = e.clientX - r.left,
          dy = e.clientY - r.top;
        const mv = ev => {
          if (ev.pointerId !== e.pointerId) return;
          qr.style.left = LZ.clamp(ev.clientX - dx, 0, innerWidth - 60) + 'px';
          qr.style.top = LZ.clamp(ev.clientY - dy, 0, innerHeight - 30) + 'px';
          qr.style.right = 'auto';
        };
        const up = ev => {
          if (ev.pointerId !== e.pointerId) return;
          removeEventListener('pointermove', mv);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
        };
        addEventListener('pointermove', mv);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
        e.preventDefault();
      });
    }
    return qr;
  }
  LZ.openQR = (T, id) => {
    const qr = qrBox(T),
      ta = qr.querySelector('textarea');
    if (id) {
      const s = ta.selectionStart ?? ta.value.length;
      const ins = '>>' + id + '\n';
      if (!ta.value.includes('>>' + id)) ta.setRangeText(ins, s, s, 'end');
    }
    ta.focus();
  };
  LZ.on('cite', el => LZ.openQR(el.getAttribute('data-t'), el.getAttribute('data-id')));
  LZ.on('qr', el => LZ.openQR(el.getAttribute('data-t')));
  LZ.on('qrClose', () => {
    const q = document.getElementById('quick-reply');
    if (q) q.remove();
  });
  // №: opens the post in its thread; already on that thread, it just highlights the post
  LZ.on('hl', el => {
    const href = el.getAttribute('href');
    const p = location.pathname === href.split('#')[0] && document.getElementById('p' + el.getAttribute('data-id'));
    if (p) {
      LZ.flash(p);
      history.replaceState(history.state, '', '#p' + el.getAttribute('data-id'));
    } else LZ.go(href);
  });

  LZ.onSubmit('post', async f => {
    const thread = +f.getAttribute('data-thread');
    const field = name => f.elements.namedItem(name);
    const content = field('content').value,
      files = attOf(f).map(a => a.file);
    const fields = { content };
    const imgs = files.filter(x => x.type.startsWith('image/')),
      vid = files.find(x => x.type.startsWith('video/'));
    if (imgs.length) fields.images = imgs;
    if (vid) fields.video = vid;
    if (!LZ.user) {
      fields.is_anon = '1';
      fields.anon_name = field('anon_name') ? field('anon_name').value : '';
    }
    const btn = f.querySelector('input[type=submit]');
    let r;
    if (thread) {
      if (!content.trim() && !files.length) return;
      fields.thread_id = thread;
      btn.disabled = true;
      btn.value = 'Posting…';
      r = await LZ.api.reply(fields);
      btn.disabled = false;
      btn.value = 'New Reply';
    } else {
      fields.title = field('title').value;
      fields.tags = LZ.$$('input[name=tag]:checked', f)
        .map(x => x.value)
        .join(',');
      if (!fields.tags) return LZ.toast('Pick at least one board.', 'error');
      if (!fields.title.trim() && !content.trim() && !files.length) return LZ.toast('Need a file or comment', 'error');
      btn.disabled = true;
      btn.value = 'Posting…';
      r = await LZ.api.newThread(fields);
      btn.disabled = false;
      btn.value = 'New Topic';
    }
    if (!LZ.result(r, r.data && r.data.quarantined ? 'Posted. ' + LZ.PENDING_MEDIA + '.' : 'Posted.')) return;
    f.reset();
    LZ.attClear(f);
    if (f.getAttribute('data-qr')) LZ.actions.qrClose();
    if (!thread && r.data && (r.data.id || r.data.thread_id)) return LZ.go('/thread/' + (r.data.id || r.data.thread_id));
    if (LZ.threadUpdate && document.getElementById('t' + thread)) await LZ.threadUpdate(true);
    else LZ.go('/thread/' + thread + (r.data && r.data.id ? '#p' + r.data.id : ''));
  });

  // ---------- hide / expand threads ----------
  LZ.on('tg', el => {
    const th = el.closest('.thread');
    if (th) {
      const c = th.classList.toggle('lz-collapsed');
      el.textContent = c ? '[+]' : '[–]';
    }
  });
  LZ.on('more', async el => {
    const id = +el.getAttribute('data-id');
    el.textContent = 'Loading…';
    const data = await LZ.getThread(id);
    const box = document.getElementById('t' + id);
    if (data && box) {
      LZ.replaceHtml(box, LZ.threadHTML(data, { onIndex: true }));
      const nb = document.getElementById('t' + id);
      if (nb && nb.parentElement.classList.contains('tw')) nb.classList.add('open');
    }
  });

  // ---------- reactions, polls ----------
  LZ.doReact = async (kind, id, emoji) => {
    if (!LZ.user) return LZ.toast('Log in to react.', 'error');
    const chat = kind === 'chat';
    const r = chat ? await LZ.api.chatReact(id, emoji) : await LZ.api.react(id, emoji);
    if (LZ.result(r)) chat && LZ.roomPoll ? LZ.roomPoll() : LZ.threadUpdate ? LZ.threadUpdate(true, true) : LZ.refresh();
  };
  // staff: shift-click a reaction to see who reacted (and remove reactions), like the site
  LZ.on('react', (el, e) => {
    const args = [el.getAttribute('data-kind'), el.getAttribute('data-id'), el.getAttribute('data-emoji')];
    return e && e.shiftKey && LZ.modRole() ? LZ.modReactors(...args) : LZ.doReact(...args);
  });
  LZ.on('reactPick', el => {
    if (!LZ.user) return LZ.toast('Log in to react.', 'error');
    const old = el.parentElement.querySelector('.pick');
    if (old) return old.remove();
    LZ.insertHtml(
      el,
      'afterend',
      html`<span class="pick">${LZ.REACTIONS.map(e => html`<a href="#" data-lz="react" data-kind="${el.getAttribute('data-kind')}" data-id="${el.getAttribute('data-id')}" data-emoji="${e}">${e}</a>`)}</span>`
    );
  });
  LZ.on('vote', async el => {
    if (!LZ.user) return LZ.toast('Log in to vote.', 'error');
    const slot = slotOf(el);
    if (LZ.result(await LZ.api.vote(el.getAttribute('data-poll'), el.getAttribute('data-opt')), 'Vote counted.'))
      slot ? pollReload(slot.getAttribute('data-poll-t')) : LZ.refresh();
  });
  LZ.on('pollResults', el => {
    const box = el.closest('.lz-poll');
    el.textContent = box.classList.toggle('res') ? '[hide results]' : '[show results]';
  });
  // the thread's poster can add one poll: a question (optional) and 2–6 options, like the site
  const pollOptInput = n => html`<input type="text" name="opt" maxlength="120" placeholder="Option ${n}">`;
  LZ.on('pollAdd', el =>
    LZ.panel(
      'poll',
      'Add a poll',
      html`<form data-lz-submit="pollAdd" data-id="${el.getAttribute('data-id')}" class="lz-poll-form">
        <p><input type="text" name="question" maxlength="200" placeholder="Question (optional)"></p>
        <div class="lz-poll-opts">${pollOptInput(1)}${pollOptInput(2)}</div>
        <p><a href="#" data-lz="pollAddOpt">[+ option]</a></p>
        <p><input type="submit" value="Create poll"></p>
        <p class="unimportant">2–6 options. One vote per user. A poll can't be edited once it's made.</p>
      </form>`
    )
  );
  LZ.on('pollAddOpt', el => {
    const box = el.closest('form').querySelector('.lz-poll-opts'),
      n = box.querySelectorAll('input').length;
    if (n >= 6) return LZ.toast('A poll can have at most 6 options.', 'error');
    LZ.insertHtml(box, 'beforeend', pollOptInput(n + 1));
    box.lastElementChild.focus();
  });
  LZ.onSubmit('pollAdd', async f => {
    const T = f.getAttribute('data-id'),
      q = f.elements.namedItem('question'),
      options = [...f.querySelectorAll('input[name="opt"]')].map(i => i.value.trim()).filter(Boolean);
    if (options.length < 2) return LZ.toast('Add at least two options.', 'error');
    const r = await LZ.api.pollCreate(T, q ? q.value.trim() : '', options);
    if (!LZ.result(r, 'Poll added.')) return;
    LZ.closePanels();
    pollReload(T);
  });

  // ---------- Delete / report (vichan's report_delete.html, uses the ticked boxes) ----------
  LZ.modFieldsHTML = () => html`<div id="post-moderation-fields">
    <div id="delete-fields">Delete Post <span class="unimportant">(your own)</span> <input type="button" value="Delete" data-lz="delSel"></div>
    <div id="report-fields"><label for="reason">Reason</label> <input id="reason" type="text" size="20" maxlength="200"> <input type="button" value="Report" data-lz="reportSel"></div>
  </div>`;
  const checked = () => LZ.$$('input.delete:checked').map(x => ({ id: x.value, kind: x.getAttribute('data-kind') }));
  LZ.on('delSel', async () => {
    const ids = checked();
    if (!ids.length) return LZ.toast('Tick the box next to a post first.', 'error');
    if (!confirm('Delete ' + ids.length + ' post(s)? Only your own posts can be deleted.')) return;
    let bad = 0;
    for (const x of ids) {
      const r = x.kind === 'chat' ? await LZ.api.chatDelete(x.id) : await LZ.api.selfDelete(x.id);
      if (!r.ok) bad++;
    }
    if (bad) LZ.toast("Couldn't delete " + bad + ' post(s) (not yours?)', 'error');
    else LZ.toast('Deleted.', 'ok');
    LZ.refresh();
  });
  LZ.on('reportSel', async () => {
    const ids = checked();
    if (!ids.length) return LZ.toast('Tick the box next to a post first.', 'error');
    const reason = (document.getElementById('reason') || {}).value || '';
    if (!reason.trim()) return LZ.toast('Give a reason for the report.', 'error');
    let ok = 0;
    for (const x of ids) {
      const r = await LZ.api.report(x.id, reason.trim());
      if (r.ok) ok++;
    }
    LZ.toast('Reported ' + ok + ' post(s). Thanks.', ok ? 'ok' : 'error');
    document.getElementById('reason').value = '';
    LZ.$$('input.delete:checked').forEach(x => {
      x.checked = false;
    });
  });
  // ---------- vichan's post menu (js/post-menu.js): ▶ next to the checkbox turns down and opens a menu ----------
  const closeMenu = () => {
    document.querySelectorAll('.post-menu').forEach(m => m.remove());
    document.querySelectorAll('.post-btn-open').forEach(b => b.classList.remove('post-btn-open'));
  };
  LZ.on('pmenu', btn => {
    const wasOpen = btn.classList.contains('post-btn-open');
    closeMenu();
    if (wasOpen) return;
    btn.classList.add('post-btn-open');
    const id = btn.getAttribute('data-id'),
      T = btn.getAttribute('data-t'),
      mine = !!btn.getAttribute('data-you'),
      p = LZ.postCache.get(+id);
    const it = (act, text) => html`<li class="post-item" data-lz="pm" data-act="${act}" data-id="${id}" data-t="${T}">${text}</li>`;
    const menu = document.createElement('div');
    menu.className = 'post-menu post reply lz-pane'; // a themed reply box, so every theme colours it readably
    LZ.render(menu, html`<ul>
      <li class="post-submenu">Copy<span class="post-menu-arrow">»</span><ul>${it('copyLink', 'Link')}${it('copyNo', 'Post number')}${it('copyText', 'Text')}</ul></li>
      <li class="post-submenu">React<span class="post-menu-arrow">»</span><ul class="lz-rxmenu">${LZ.REACTIONS.map(e => html`<li class="post-item" data-lz="pm" data-act="react" data-emoji="${e}" data-id="${id}" data-t="${T}" title="React with ${e}">${e}</li>`)}</ul></li>
      ${LZ.user ? it('save', 'Save') : ''}
      ${it('report', 'Report')}
      ${mine ? it('del', 'Delete') : ''}
      ${LZ.modRole() ? html`<li class="post-submenu">Mod<span class="post-menu-arrow">»</span><ul>${id === T && ['owner', 'admin'].includes(LZ.modRole()) ? html`${it('mod:pin', 'Pin / unpin')}${it('mod:lock', 'Lock / unlock')}` : ''}${it('mod:del', 'Delete for everyone')}${p && p.is_anon ? it('mod:banPoster', 'Ban poster') : p && p.user_id != null ? it('mod:banUser', 'Ban user') : ''}</ul></li>` : ''}
    </ul>`);
    const r = btn.getBoundingClientRect();
    menu.style.top = r.top + scrollY + 'px';
    menu.style.left = r.left + scrollX + 20 + 'px';
    document.getElementById('lz-root').appendChild(menu);
  });
  document.addEventListener(
    'click',
    e => {
      if (!LZ.active || !e.target.closest) return;
      const sub = e.target.closest('.post-submenu');
      if (sub && !e.target.closest('.post-item')) {
        // touch screens have no hover: a tap on Copy » / React » / Mod » opens it, the next tap closes it
        const open = !sub.classList.contains('open');
        sub.parentElement.querySelectorAll(':scope > .post-submenu.open').forEach(x => x.classList.remove('open'));
        sub.classList.toggle('open', open);
        return;
      }
      if (!e.target.closest('.post-btn, .post-submenu')) closeMenu();
    },
    true
  );
  document.addEventListener('keydown', e => {
    if (LZ.active && e.key === 'Escape') closeMenu();
  });
  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      LZ.toast(what + ' copied.', 'ok');
    } catch {
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
      LZ.toast(what + ' copied.', 'ok');
    }
  };
  LZ.on('pm', async el => {
    const act = el.getAttribute('data-act'),
      id = +el.getAttribute('data-id'),
      T = el.getAttribute('data-t');
    closeMenu();
    if (act.startsWith('mod:')) return LZ.modPost(act.slice(4), id, T);
    if (act === 'copyLink') return copy(location.origin + '/thread/' + T + (String(id) === T ? '' : '#p' + id), 'Link');
    if (act === 'copyNo') return copy('>>' + id, 'Post number');
    if (act === 'react') return LZ.doReact('post', id, el.getAttribute('data-emoji'));
    if (act === 'copyText') {
      const b = document.querySelector('#p' + id + ' .body');
      return copy(b ? b.innerText.trim() : '', 'Text');
    }
    if (act === 'save') return LZ.result(await LZ.api.bookmark(id), 'Saved (or unsaved if it already was). See [ saved ] up top.');
    if (act === 'report') {
      const reason = prompt('Report No.' + id + ', reason:');
      if (reason == null) return;
      if (!reason.trim()) return LZ.toast('Give a reason for the report.', 'error');
      return LZ.result(await LZ.api.report(id, reason.trim()), 'Reported. Thanks.');
    }
    if (act === 'del') {
      if (!confirm('Delete No.' + id + '?')) return;
      if (LZ.result(await LZ.api.selfDelete(id), 'Deleted.')) {
        if (String(id) === T) LZ.go('/board');
        else LZ.refresh();
      }
    }
  });
  // ---------- [?] next to a comment box opens a row of formatting buttons (larty's syntax) ----------
  // Select some text and press a button: the selection gets wrapped (press again to take it off).
  // [title, before, after, button html, kind]  kind: 'line' = marker at the start of each line, 'ins' = insert at cursor
  const FMT = [
    ['**bold**', '**', '**', '<b>B</b>'],
    ['*italic*', '*', '*', '<i>I</i>'],
    ['__underline__', '__', '__', '<u>U</u>'],
    ['~~strike~~', '~~', '~~', '<s>S</s>'],
    ['||spoiler||', '||', '||', '<span class="lz-spoiler">sp</span>'],
    ['\x60\x60\x60code\x60\x60\x60', '\x60\x60\x60', '\x60\x60\x60', '<code>&lt;/&gt;</code>'],
    ['~rainbow~', '~', '~', '<span class="lz-rainbow">rb</span>'],
    ['==red==', '==', '==', '<span class="lz-fx-red">red</span>'],
    ['--blue--', '--', '--', '<span class="lz-fx-blue">blue</span>'],
    ['-=purple=-', '-=', '=-', '<span class="lz-fx-purple">prp</span>'],
    ['(((blue-white)))', '(((', ')))', '<span class="lz-fx-echo">(((</span>'],
    ['%%green glow%%', '%%', '%%', '<span class="lz-fx-glow-green">glow</span>'],
    ['!!red glow!!', '!!', '!!', '<span class="lz-fx-glow-red">glow</span>'],
    [';;blue glow;;', ';;', ';;', '<span class="lz-fx-glow-blue">glow</span>'],
    ['+=BIG=+', '+=', '=+', '<span class="lz-fx-big">B</span>'],
    null,
    ['>greentext', '>', '', '<span class="quote lz-green">&gt;</span>', 'line'],
    ['<ambertext', '<', '', '<span class="lz-orange">&lt;</span>', 'line'],
    ['^lightblue', '^', '', '<span class="lz-lightblue">^</span>', 'line'],
    ['>>123 reply link', '>>', '', '&gt;&gt;', 'ins'],
    ['@name mention', '@', '', '@', 'ins'],
    [':emoji_name: emoji shortcode', ':', ':', ':)']
  ];
  const barHtml = () =>
    FMT.map((f, i) =>
      f
        ? '<button type="button" data-lz="fmtIns" data-i="' +
          i +
          '" title="' +
          f[0].replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') +
          '">' +
          f[3] +
          '</button>'
        : '<span class="lz-fmt-sep"></span>'
    ).join('');
  LZ.on('fmtHelp', btn => {
    const scope = btn.closest('form, #quick-reply, td') || document;
    const ta = scope.querySelector('textarea, #chatmsg');
    if (!ta) return;
    const chat = ta.id === 'chatmsg';
    const host = chat ? scope : ta;
    let b = chat ? host.previousElementSibling : host.nextElementSibling;
    if (b && b.classList.contains('lz-fmtbar')) {
      b.remove();
      btn.classList.remove('on');
      return;
    }
    b = document.createElement('div');
    b.className = 'lz-fmtbar';
    LZ.render(b, LZ.raw(barHtml()));
    b._ta = ta;
    host.insertAdjacentElement(chat ? 'beforebegin' : 'afterend', b);
    btn.classList.add('on');
  });
  // keep the textarea's selection when a button is pressed
  document.addEventListener(
    'mousedown',
    e => {
      if (LZ.active && e.target.closest && e.target.closest('.lz-fmtbar button')) e.preventDefault();
    },
    true
  );
  LZ.on('fmtIns', btn => {
    const f = FMT[+btn.getAttribute('data-i')],
      ta = btn.closest('.lz-fmtbar')._ta;
    if (!f || !ta || !ta.isConnected || ta.disabled) return;
    const [, pre, post, , kind] = f;
    const v = ta.value,
      s = ta.selectionStart ?? v.length,
      e = ta.selectionEnd ?? v.length;
    let out, a, b;
    if (kind === 'line') {
      // marker at the start of each selected line; press again to take it off
      const ls = v.lastIndexOf('\n', s - 1) + 1,
        lines = v.slice(ls, e).split('\n');
      const off = lines.every(l => l.startsWith(pre));
      const chunk = lines.map(l => (off ? l.slice(pre.length) : pre + l)).join('\n');
      out = v.slice(0, ls) + chunk + v.slice(e);
      a = ls;
      b = ls + chunk.length;
      if (s === e) a = b;
    } else if (kind === 'ins') {
      out = v.slice(0, s) + pre + v.slice(e);
      a = b = s + pre.length;
    } else {
      const sel = v.slice(s, e);
      if (sel.length >= pre.length + post.length && sel.startsWith(pre) && sel.endsWith(post)) {
        // selection includes the markers
        const inner = sel.slice(pre.length, sel.length - post.length);
        out = v.slice(0, s) + inner + v.slice(e);
        a = s;
        b = s + inner.length;
      } else if (v.slice(s - pre.length, s) === pre && v.slice(e, e + post.length) === post) {
        // markers sit just outside it
        out = v.slice(0, s - pre.length) + sel + v.slice(e + post.length);
        a = s - pre.length;
        b = a + sel.length;
      } else {
        out = v.slice(0, s) + pre + sel + post + v.slice(e);
        a = s + pre.length;
        b = a + sel.length;
      }
    }
    ta.value = out;
    ta.focus();
    ta.setSelectionRange(a, b);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
})();
