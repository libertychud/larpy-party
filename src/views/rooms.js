// [rooms]: larty's chat channels drawn like BQRD's /room/: a room list with activity, and inside a room an
// IRC-style log ([hh:mm] <nick> text) with the room list down the side and a one-line input at the bottom.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const EMOJI = [
    '😂',
    '🤣',
    '😭',
    '😎',
    '🤔',
    '😡',
    '💀',
    '🔥',
    '💎',
    '🐍',
    '👍',
    '👎',
    '❤️',
    '🙏',
    '👀',
    '🤡',
    '🗿',
    '🍿',
    '🚀',
    '💯',
    '🇺🇸',
    '🏴',
    '🐊',
    '🥀'
  ];

  // Each name gets its own colour, readable on the current theme's background (same method as BQRD).
  const bgDark = () => {
    const m = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);
    if (!m) return false;
    const [r, g, b] = m.map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
  };
  const nickCol = s => {
    let h = 2166136261;
    for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const hue = Math.round(((h >>> 0) % 997) * 137.508) % 360;
    return 'hsl(' + hue + ',' + (bgDark() ? '75%,64%' : '70%,34%') + ')';
  };
  const hhmm = s => {
    const d = LZ.date(s);
    return d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '--:--';
  };
  const nickOf = m => m.author_nickname || m.username_fallback || 'Anon';
  const listOf = r => (r.ok && r.data ? (Array.isArray(r.data) ? r.data : r.data.messages || []) : []);
  const OPS = { owner: '~', admin: '&', janny: '@' }; // IRC-style marks for staff

  // the last room list we got, so switching rooms can draw the sidebar at once instead of "Loading…"
  let roomsCache = null;
  async function loadRooms() {
    const r = await LZ.api.channels();
    if (!r.ok) return null;
    return (roomsCache = (r.data || []).filter(c => !c.is_staff_only || LZ.isStaff(LZ.user)));
  }
  // latest line and message count for a room card (larty has no "who's online" data)
  async function roomStats(name) {
    const list = listOf(await LZ.api.messages(name));
    return { last: list[list.length - 1] || null, n: list.length };
  }
  const href = name => '/chat?c=' + encodeURIComponent(name);

  LZ.views.rooms = (app, params, ctx) => (params.query.get('c') ? room(app, params.query.get('c'), ctx) : list(app, ctx));

  // ---------- room list (/chat) ----------
  async function list(app, ctx) {
    document.title = '/rooms/ - Chatrooms - LibertyParty';
    LZ.render(
      app,
      html`<h1>/rooms/ - Chatrooms</h1><div class="rooms"><div id="roomlist"><p class="center muted">Loading…</p></div></div>`
    );
    const rooms = await loadRooms();
    if (!ctx.alive()) return;
    if (!rooms) return LZ.failed(document.getElementById('roomlist'), { error: 'Could not load the rooms.' });
    const stats = {};
    const draw = () => {
      const el = document.getElementById('roomlist');
      if (!el) return;
      const rs = rooms;
      LZ.render(
        el,
        rs.length
          ? rs.map(c => {
              const s = stats[c.name],
                l = s && s.last;
              return html`<div class="rr post reply lz-pane"><a class="rrl" href="${href(c.name)}"><div class="rt"><div class="rn">#${c.name}${c.is_staff_only ? html` <span class="rid">staff only</span>` : ''}</div>
          <div class="lm">${
            !s
              ? 'Loading…'
              : l
                ? html`${nickOf(l)}: ${
                    LZ.decode(l.message || '')
                      .replace(/\s+/g, ' ')
                      .slice(0, 90) || (l.image_path ? '[image]' : l.video_path ? '[video]' : '')
                  }`
                : 'no messages yet'
          }</div></div>
          <div class="ra">${s ? html`${s.n}${s.n >= 50 ? '+' : ''} recent messages<br>${l ? LZ.ago(l.created_at) : ''}` : ''}</div></a></div>`;
            })
          : html`<p class="center">No rooms.</p>`
      );
    };
    draw();
    const refresh = () =>
      Promise.all(
        rooms.map(async c => {
          stats[c.name] = await roomStats(c.name);
        })
      ).then(() => ctx.alive() && draw());
    await refresh();
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    ctx.onCleanup(() => clearInterval(t));
  }

  // ---------- inside a room (/chat?c=name) ----------
  function chatLine(m, mine) {
    const nick = nickOf(m),
      op = OPS[m.author_role] || '';
    const files = LZ.filesOf({
      image_path: m.image_path,
      is_approved: m.is_approved,
      video_path: m.video_path,
      video_status: m.video_status
    });
    const pending = m.image_path && m.is_approved === 0;
    const rx = Object.entries(m.reactions || {});
    return html`<div class="cl${m.is_you ? ' me' : ''}" id="p${m.id}" data-sig="${sig(m)}"><span class="tm" title="${LZ.full(m.created_at)}">[${hhmm(m.created_at)}]</span> <a class="nk" href="/u/${encodeURIComponent(nick)}" style="color:${nickCol(nick)}">&lt;${op}${nick}&gt;</a>${m.flair_tag ? html` <span class="flair">[${m.flair_tag}]</span>` : ''} ${LZ.formatChat(m.message, mine)}${m.author_banned ? html` <span class="banned">(USER WAS BANNED FOR THIS POST)</span>` : ''}
      ${files.map(f => (f.kind === 'image' ? html`<a class="cm" href="${f.url}" target="_blank" rel="noopener"><img class="ci" src="${f.url}" loading="lazy" alt=""></a>` : LZ.videoThumb(f.url, 'ci')))}${pending ? html` ${LZ.pendingMedia('lz-pending-sm')}` : ''}
      ${rx.length ? html`<span class="crx">${rx.map(([e, r]) => html`<a href="#" data-lz="react" data-kind="chat" data-id="${m.id}" data-emoji="${e}" title="${r.u || ''}">${e}${r.c}</a>`)}</span>` : ''}<span class="ma">[<a href="#" data-lz="creply" data-id="${m.id}">reply</a> / <a href="#" data-lz="reactPick" data-kind="chat" data-id="${m.id}">react</a> / ${m.is_you ? html`<a href="#" data-lz="cdel" data-id="${m.id}">delete</a>` : html`<a href="#" data-lz="creport" data-id="${m.id}">report</a>`}${LZ.modRole() ? html` / <a href="#" data-lz="cmoddel" data-id="${m.id}" title="Delete for everyone (mod)">mod-delete</a>${m.user_id ? html` / <a href="#" data-lz="modBan" data-id="${m.user_id}" data-name="${nick}" title="Ban this user (mod)">ban</a>` : ''}` : ''}]</span></div>`;
  }
  // Hovering a >>123 link lights up the message it points to. Hovering a line shows its [reply / react / …] links;
  // when they would make the line wrap, only after a short pause, so lines don't jump while the mouse moves past.
  let lit = [],
    shown = null,
    showTimer = 0;
  const showActions = line => {
    clearTimeout(showTimer);
    if (shown && shown !== line) shown.classList.remove('lz-show');
    shown = line;
    if (!line || line.classList.contains('lz-show')) return;
    // show them at once if they fit on the line; wait only when they would push the line taller
    const h = line.offsetHeight;
    line.classList.add('lz-show');
    if (line.offsetHeight === h) return;
    line.classList.remove('lz-show');
    showTimer = setTimeout(() => line.classList.add('lz-show'), 300);
  };
  const unlight = () => {
    lit.forEach(el => el.classList.remove('lz-qhl'));
    lit = [];
  };
  document.addEventListener('mouseover', e => {
    if (!LZ.active) return;
    const line = e.target.closest && e.target.closest('#chatlog .cl[id^="p"]');
    if (line !== shown) showActions(line);
    // only a >>123 link lights up the message it points to
    const q = line && e.target.closest('a[data-chatquote]');
    const target = q && document.getElementById('p' + q.dataset.chatquote);
    if (target === lit[0]) return;
    unlight();
    if (target) {
      target.classList.add('lz-qhl');
      lit = [target];
    }
  });
  const sig = m => [m.message, m.is_approved, m.video_status, JSON.stringify(m.reactions || {})].join('|');
  const sysLine = t => html`<div class="cl sys">*** ${t}</div>`;

  function sideList(rooms) {
    return rooms.length
      ? rooms.map(
          c => html`<a class="rsi${c.name === current ? ' cur' : ''}" href="${href(c.name)}"><span class="rsn">#${c.name}</span></a>`
        )
      : html`<div class="rsm">No rooms.</div>`;
  }
  let current = '';

  async function room(app, name, ctx) {
    current = name;
    document.title = '#' + name + ' - LibertyParty';
    document.documentElement.classList.add('inroom');
    ctx.onCleanup(() => document.documentElement.classList.remove('inroom'));
    const u = LZ.user;
    LZ.render(
      app,
      html`<div class="chatpage">
      <div class="rside"><div id="rslist" class="post reply lz-pane">${roomsCache ? sideList(roomsCache) : html`<div class="rsm">Loading…</div>`}</div></div>
      <div class="chatw">
        <div class="chath"><a href="/chat" class="rback">&larr; rooms</a><b>#${name}</b><span class="tp" id="ctp"></span></div>
        <div class="chatlog post reply lz-pane" id="chatlog">${sysLine('Now talking in #' + name)}<div id="olderbox"></div><div id="msgs"></div></div>
        <div class="chatemos post reply lz-pane" id="chatemos">${EMOJI.map(e => html`<a href="#" data-lz="cemo" data-e="${e}">${e}</a>`)}</div>
        <div class="chatfile" id="chatfile"></div>
        <form class="chatin" id="chatf" autocomplete="off">
          ${u ? html`<span class="nick" title="You chat under your account name">${u.nickname || u.username}</span>` : html`<a href="#" data-lz="login" class="nick">[log in]</a>`}
          <input type="text" id="chatmsg" maxlength="2000" placeholder="${u ? 'Say something... (Enter to send)' : 'Log in to chat'}" ${u ? '' : 'disabled'}>
          <input type="file" id="chatup" accept="image/*,video/*" hidden><a href="#" class="lz-fmt-q" data-lz="fmtHelp" title="Text formatting">?</a>
          <input type="button" data-lz="cfile" title="Attach an image or video" value="&#128206;&#xFE0E;" ${u ? '' : 'disabled'}>
          <input type="button" data-lz="cemos" id="chatemo" title="Emoji" value="&#9786;&#xFE0E;" ${u ? '' : 'disabled'}>
          <input type="submit" value="Send" ${u ? '' : 'disabled'}>
        </form>
      </div></div>`
    );

    {
      const h = app.querySelector('.chath'),
        pg = app.querySelector('.chatpage');
      if (h && pg) pg.style.setProperty('--chath', h.offsetHeight + 'px');
    }
    let rooms = roomsCache;
    const lastOf = {};
    const sideDraw = () => {
      const el = document.getElementById('rslist');
      if (el && rooms) LZ.render(el, sideList(rooms));
    };
    const sideLoad = async () => {
      rooms = (await loadRooms()) || rooms || [];
      if (ctx.alive()) sideDraw();
    };

    const log = document.getElementById('chatlog'),
      box = document.getElementById('msgs');
    const byId = new Map();
    let hasMore = false,
      heard = Date.now(),
      polled = 0,
      first = true;
    const mine = () => new Set([...byId.values()].filter(m => m.is_you).map(m => m.id));
    const near = () => log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    const olderLink = () =>
      LZ.render(
        document.getElementById('olderbox'),
        hasMore ? html`<div class="cl sys">*** [<a href="#" data-lz="colder">load older messages</a>]</div>` : ''
      );
    const topic = () => {
      const ms = [...byId.values()].sort((a, b) => a.id - b.id);
      lastOf[name] = ms[ms.length - 1] || null;
      const el = document.getElementById('ctp');
      if (el)
        el.textContent = ms.length + ' messages loaded' + (lastOf[name] ? ' · last ' + LZ.ago(lastOf[name].created_at).toLowerCase() : '');
      sideDraw();
    };

    // merge a page of messages into the log: add new lines, redraw changed ones, drop deleted ones
    function merge(list, { prepend = false } = {}) {
      const ms = mine();
      list.forEach(m => {
        if (m.is_you) ms.add(m.id);
      });
      const ids = new Set(list.map(m => m.id));
      if (!prepend && list.length) {
        const lo = list[0].id;
        for (const [id] of byId)
          if (id >= lo && !ids.has(id)) {
            byId.delete(id);
            const el = document.getElementById('p' + id);
            if (el) el.remove();
          }
      }
      let added = 0;
      const html_ = [];
      for (const m of list) {
        const old = byId.get(m.id);
        byId.set(m.id, m);
        const el = document.getElementById('p' + m.id);
        if (el) {
          if (el.getAttribute('data-sig') !== sig(m)) LZ.replaceHtml(el, chatLine(m, ms));
          continue;
        }
        if (!old) {
          added++;
          html_.push(chatLine(m, ms));
        }
      }
      if (html_.length) LZ.insertHtml(box, prepend ? 'afterbegin' : 'beforeend', html_);
      return added;
    }

    async function poll(force) {
      const now = Date.now();
      if (!force && (document.hidden || (now - heard > 30000 && now - polled < 8000))) return; // quiet room: check less often
      polled = now;
      const r = await LZ.api.messages(name);
      if (!ctx.alive()) return;
      if (!r.ok) {
        if (first) LZ.render(box, sysLine(r.error || "Couldn't load this room."));
        return;
      }
      const list = listOf(r);
      if (first) hasMore = !!(r.data && r.data.has_more);
      const wasNear = near();
      const added = merge(list);
      if (added && !first) heard = now;
      if (first) {
        first = false;
        olderLink();
        if (!list.length) LZ.insertHtml(box, 'beforeend', sysLine('No messages yet. Say something!'));
      }
      topic();
      if (wasNear || force === 'bottom') log.scrollTop = log.scrollHeight;
    }
    LZ.roomPoll = () => poll(true);
    LZ.on('colder', async () => {
      const oldest = Math.min(...byId.keys());
      if (!isFinite(oldest)) return;
      const r = await LZ.api.messages(name, oldest);
      if (!ctx.alive() || !r.ok) return;
      const list = listOf(r).filter(m => m.id < oldest);
      hasMore = !!(r.data && r.data.has_more) && list.length > 0;
      const h = log.scrollHeight;
      merge(list, { prepend: true });
      olderLink();
      topic();
      log.scrollTop += log.scrollHeight - h;
    });
    // keep the log pinned to the bottom while images load
    log.addEventListener(
      'load',
      () => {
        if (log.scrollHeight - log.scrollTop - log.clientHeight < 400) log.scrollTop = log.scrollHeight;
      },
      true
    );

    // input: Enter sends, 📎 attaches, ☺ opens the emoji row
    const f = document.getElementById('chatf'),
      mi = document.getElementById('chatmsg'),
      up = document.getElementById('chatup');
    const fileBar = () =>
      LZ.render(
        document.getElementById('chatfile'),
        up.files[0] ? html`&#128206;&#xFE0E; ${up.files[0].name} [<a href="#" data-lz="cfileclr">remove</a>]` : ''
      );
    up.addEventListener('change', () => {
      fileBar();
      mi.focus();
    });
    LZ.on('cfile', () => up.click());
    LZ.on('cfileclr', () => {
      up.value = '';
      fileBar();
    });
    LZ.on('cemos', () => {
      document.getElementById('chatemos').classList.toggle('on');
      mi.focus();
    });
    LZ.on('cemo', a => {
      const e = a.getAttribute('data-e'),
        s = mi.selectionStart ?? mi.value.length,
        en = mi.selectionEnd ?? s;
      mi.setRangeText(e, s, en, 'end');
      mi.focus();
    });
    LZ.on('creply', a => {
      if (mi.disabled) return;
      const t = '>>' + a.getAttribute('data-id') + ' ';
      if (!mi.value.includes(t)) mi.value = t + mi.value;
      mi.focus();
    });
    mi.addEventListener('keydown', e => {
      if (e.key === 'Escape') document.getElementById('chatemos').classList.remove('on');
    });
    let busy = false;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      e.stopPropagation();
      const text = mi.value.trim(),
        file = up.files[0];
      if (busy || (!text && !file)) return;
      busy = true;
      mi.disabled = true;
      const fields = { channel: name, message: text };
      if (file) fields[file.type.startsWith('video/') ? 'video' : 'image'] = file;
      const r = await LZ.api.send(fields);
      busy = false;
      mi.disabled = false;
      mi.focus();
      if (!ctx.alive()) return;
      if (r.ok) {
        mi.value = '';
        up.value = '';
        fileBar();
        document.getElementById('chatemos').classList.remove('on');
        if (r.data && r.data.quarantined) LZ.insertHtml(box, 'beforeend', sysLine(LZ.PENDING_MEDIA + '.'));
        heard = Date.now();
        await poll('bottom');
      } else {
        LZ.insertHtml(box, 'beforeend', sysLine(r.error || "Couldn't send."));
        log.scrollTop = log.scrollHeight;
      }
    });

    await poll('bottom');
    if (!mi.disabled) mi.focus();
    sideLoad();
    const t1 = setInterval(() => poll(), 3000),
      t2 = setInterval(() => {
        if (!document.hidden) sideLoad();
      }, 20000);
    const prev = ctx;
    prev.onCleanup(() => {
      clearInterval(t1);
      clearInterval(t2);
      LZ.roomPoll = null;
      document.documentElement.classList.remove('inroom');
    });
  }

  LZ.on('cdel', async a => {
    if (!confirm('Delete this message?')) return;
    if (LZ.result(await LZ.api.chatDelete(a.getAttribute('data-id')), 'Deleted.')) LZ.roomPoll && LZ.roomPoll();
  });
  LZ.on('creport', async a => {
    const why = prompt('Report this message. What rule does it break?');
    if (!why || !why.trim()) return;
    LZ.result(await LZ.api.chatReport(a.getAttribute('data-id'), why.trim()), 'Reported. Thanks.');
  });
})();
