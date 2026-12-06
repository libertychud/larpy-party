// Talks to larty.party's own JSON API, exactly like the site's app does
// (same-origin requests, csrf_token cookie echoed as X-CSRF-Token, proof-of-work on HTTP 428).
(() => {
  const LZ = self.LZ;

  const cookie = name => {
    for (const part of document.cookie.split('; ')) {
      const i = part.indexOf('=');
      if (part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
    }
    return null;
  };

  function toForm(obj) {
    if (obj instanceof FormData) return obj;
    const f = new FormData();
    for (const [k, v] of Object.entries(obj || {})) {
      if (v == null) continue;
      if (Array.isArray(v)) v.forEach(x => f.append(k, x));
      else f.append(k, v);
    }
    return f;
  }

  function errText(data, fallback) {
    if (!data) return fallback;
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) return data.detail.map(e => e.msg || e).join(', ');
    if (typeof data === 'string' && data.length < 200) return data;
    return fallback;
  }

  // Mod dashboard preview ([options] → General): nothing goes to /api/mod/, the caller gets a pretend success.
  const isModPath = path => {
    const p = new URL(path, location.origin).pathname.split('/').filter(Boolean);
    return p[0] === 'api' && p[1] === 'mod';
  };
  function notSent(path, method, json, form) {
    const f = json !== undefined ? json : form instanceof FormData ? Object.fromEntries(form) : form || {};
    const fields = Object.entries(f || {})
      .map(([k, v]) => k + '=' + (v && typeof v === 'object' && 'name' in v ? v.name : v))
      .join(', ');
    console.info('[larpy.party] mod preview, not sent:', method, path, fields);
    return { ok: true, status: 200, data: null, error: null, preview: method + ' ' + path + (fields ? ' (' + fields + ')' : '') };
  }

  async function request(path, { method = 'GET', json, form } = {}) {
    if (LZ.settings && LZ.settings.modPreview && isModPath(path)) return notSent(path, method, json, form);
    const headers = {};
    let body;
    if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form !== undefined) body = toForm(form);
    const csrf = cookie('csrf_token');
    if (csrf) headers['X-CSRF-Token'] = csrf;
    let res;
    try {
      // Absolute URL + credentials so Firefox content-script requests behave like the page's own.
      res = await fetch(location.origin + path, { method, headers, body, credentials: 'include' });
    } catch (e) {
      return { ok: false, status: 0, data: null, error: 'Network error' };
    }
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { ok: res.ok, status: res.status, data, error: res.ok ? null : errText(data, 'Request failed (' + res.status + ')') };
  }

  // SHA-256(challenge + hex(nonce)) must start with <difficulty> zero hex digits.
  async function solvePow(purpose) {
    const q =
      purpose === 'reaction' ? '?purpose=reaction' : purpose === 'anon' ? '?anon=1' : purpose === 'register' ? '?purpose=register' : '';
    const r = await request('/api/auth/pow-challenge' + q);
    if (!r.ok) throw new Error(r.error || 'Could not get anti-spam challenge');
    const { challenge, difficulty } = r.data;
    const want = '0'.repeat(difficulty);
    const bytes = Math.ceil(difficulty / 2);
    const enc = new TextEncoder();
    for (let i = 0; ; i++) {
      const nonce = i.toString(16);
      const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(challenge + nonce)));
      let hex = '';
      for (let j = 0; j < bytes; j++) hex += h[j].toString(16).padStart(2, '0');
      if (hex.startsWith(want)) return { challenge, nonce };
    }
  }

  // POST a form; if the server answers 428, solve the proof-of-work and resend.
  async function postWithPow(path, fields, purpose) {
    const form = toForm(fields);
    let r = await request(path, { method: 'POST', form });
    if (r.status === 428) {
      LZ.toast && LZ.toast('Quick anti-spam check…');
      try {
        const p = await solvePow(purpose);
        form.append('pow_challenge', p.challenge);
        form.append('pow_nonce', p.nonce);
      } catch (e) {
        return { ok: false, status: 428, data: null, error: e.message };
      }
      r = await request(path, { method: 'POST', form });
    }
    return r;
  }

  const anonPurpose = () => (LZ.user ? undefined : 'anon');
  const post = (path, form) => request(path, { method: 'POST', form });

  LZ.api = {
    request,
    solvePow,
    cookie,
    me: () => request('/api/auth/me'),
    login: (username, password) => request('/api/auth/login', { method: 'POST', json: { username, password } }),
    register: body => request('/api/auth/register', { method: 'POST', json: body }),
    captcha: () => request('/api/auth/captcha'),
    logout: () => request('/api/auth/logout', { method: 'POST' }),

    threads: (offset = 0, tag) => request('/api/board/threads?offset=' + offset + (tag ? '&tag=' + encodeURIComponent(tag) : '')),
    catalog: tag => request('/api/board/catalog' + (tag ? '?tag=' + encodeURIComponent(tag) : '')),
    thread: id => request('/api/board/thread/' + id),
    postInfo: id => request('/api/board/post-info/' + id),
    newThread: fields => postWithPow('/api/board/new-thread', fields, anonPurpose()),
    reply: fields => postWithPow('/api/board/reply', fields, anonPurpose()),
    react: (post_id, emoji) => postWithPow('/api/posts/react', { post_id, emoji }, 'reaction'),
    vote: (poll_id, option_id) => post('/api/board/poll/vote', { poll_id, option_id }),
    report: (post_id, reason) => post('/api/posts/report', { post_id, reason }),
    selfDelete: pid => post('/api/posts/self-delete', { pid }),
    // account (only your own): name, bio, avatar (a new avatar waits for moderator approval)
    changeNickname: new_nickname => post('/api/account/change-nickname', { new_nickname }),
    updateBio: bio => post('/api/account/update', { bio }),
    uploadAvatar: image => post('/api/account/avatar', { image }),
    bookmark: post_id => post('/api/bookmarks/toggle', { post_id }),
    bookmarks: () => request('/api/bookmarks'),

    articles: () => request('/api/articles/list'),
    article: id => request('/api/articles/' + id),
    comment: (article_id, content) => post('/api/articles/comment', { article_id, content }),

    channels: () => request('/api/chat/channels'),
    messages: (channel, before) =>
      request('/api/chat/messages?channel=' + encodeURIComponent(channel) + (before ? '&before=' + before : '')),
    send: fields => post('/api/chat/send', fields),
    chatReact: (message_id, emoji) => postWithPow('/api/chat/react', { message_id, emoji }, 'reaction'),
    chatDelete: message_id => post('/api/chat/self-delete', { message_id }),
    chatReport: (message_id, reason) => post('/api/chat/report', { message_id, reason }),

    user: name => request('/api/u/' + encodeURIComponent(name)),
    follow: target => post('/api/users/follow', { target }),
    ignore: target => post('/api/users/ignore', { target }),
    notifications: () => request('/api/notifications'),
    notificationsRead: () => request('/api/notifications/read', { method: 'POST' }),
    search: q => request('/api/search?q=' + encodeURIComponent(q)),
    banners: () => request('/api/banners'),

    // moderation (staff only; the server checks the role on every call)
    modDashboard: () => request('/api/mod/dashboard'),
    modSettings: () => request('/api/mod/site-settings'),
    modBanners: () => request('/api/mod/banners'),
    mod: (action, fields) => post('/api/mod/' + action, fields)
  };
})();
