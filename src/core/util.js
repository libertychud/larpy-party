// Shared helpers. Every file attaches to the LZ namespace (content scripts share one global).
(() => {
  const LZ = (self.LZ = self.LZ || {});
  LZ.ext = globalThis.browser || globalThis.chrome;

  // Safe HTML templating: interpolated values are escaped unless wrapped in LZ.raw()
  class Safe {
    constructor(s) {
      this.s = s;
    }
    toString() {
      return this.s;
    }
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  LZ.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);
  LZ.raw = s => new Safe(String(s ?? ''));
  const part = v =>
    v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : LZ.esc(v);
  LZ.html = (strs, ...vals) => new Safe(strs.reduce((a, s, i) => a + s + (i < vals.length ? part(vals[i]) : ''), ''));
  LZ.toHtml = part;
  // Is version a newer than b? ("0.10.0" > "0.9.3")
  LZ.isNewer = (a, b) => {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0),
      pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++)
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
    return false;
  };

  // Markup goes into the page through DOMParser rather than innerHTML: it builds an inert document (nothing runs),
  // then the nodes move over. Everything passed here is LZ.html output (values escaped) or LZ.raw of sanitized HTML.
  const fragment = safe => {
    const f = document.createDocumentFragment();
    f.append(...new DOMParser().parseFromString('<!doctype html><body>' + part(safe), 'text/html').body.childNodes);
    return f;
  };
  LZ.render = (el, safe) => {
    if (el) el.replaceChildren(fragment(safe));
    return el;
  };
  // like insertAdjacentHTML / outerHTML
  LZ.insertHtml = (el, where, safe) => {
    const f = fragment(safe);
    if (where === 'beforebegin') el.before(f);
    else if (where === 'afterbegin') el.prepend(f);
    else if (where === 'afterend') el.after(f);
    else el.append(f);
  };
  LZ.replaceHtml = (el, safe) => el.replaceWith(fragment(safe));
  LZ.$ = (sel, root = document) => root.querySelector(sel);
  LZ.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // Server-escaped text ("&gt;", "&#x27;") back to plain text.
  LZ.decode = s => {
    if (!s) return '';
    const d = new DOMParser().parseFromString('<!doctype html><body>' + String(s).replace(/</g, '&lt;'), 'text/html');
    return d.body.textContent || '';
  };

  LZ.PENDING_MEDIA = 'Media Pending Approval and it Never Ends';
  // the "Media Pending Approval" picture (styles/app.css), in place of media a moderator hasn't approved yet
  LZ.pendingMedia = (cls = '') =>
    LZ.html`<span class="lz-pending-img ${cls}" role="img" aria-label="${LZ.PENDING_MEDIA}" title="${LZ.PENDING_MEDIA}"></span>`;

  // Dates: the server sends UTC "YYYY-MM-DD HH:MM:SS"
  LZ.date = s => {
    if (!s) return null;
    const d = new Date(String(s).replace(' ', 'T') + 'Z');
    return isNaN(d) ? null : d;
  };
  LZ.ago = s => {
    const d = LZ.date(s);
    if (!d) return '';
    const sec = (Date.now() - d) / 1000,
      f = (n, u) => n + ' ' + u + (n > 1 ? 's' : '') + ' ago';
    return sec < 60
      ? 'Just now'
      : sec < 3600
        ? f(Math.floor(sec / 60), 'minute')
        : sec < 86400
          ? f(Math.floor(sec / 3600), 'hour')
          : f(Math.floor(sec / 86400), 'day');
  };
  LZ.full = s => {
    const d = LZ.date(s);
    return d ? d.toLocaleString() : s || '';
  };
  LZ.day = s => {
    const d = LZ.date(s);
    return d ? d.getMonth() + 1 + '/' + d.getDate() + '/' + d.getFullYear() : '';
  };

  LZ.upload = p => (p ? '/' + String(p).replace(/^\/+/, '') : '');
  LZ.debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };
  LZ.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  LZ.isStaff = u => !!u && ['owner', 'admin', 'janny'].includes(u.role);
  LZ.REACTIONS = ['👍', '👎', '😂', '💎', '🔥', '🐍', '🤔', '😡', '❤️', '💀'];

  // larty's thread tags are our boards: /agora/, /anime/, ...  "all" is the overboard.
  LZ.BOARD_TAGS = [
    'Agora',
    'Anime',
    'Art',
    'Crypto',
    'Culture',
    'Cypher',
    'Defense',
    'Fit',
    'Funny',
    'Gaming',
    'General',
    'Giga',
    'Int',
    'Literature',
    'Media',
    'Meta',
    'Misc',
    'Politics',
    'Music',
    'Raid',
    'Religion',
    'Schizo',
    'Theory'
  ];
  LZ.slug = tag => String(tag || 'all').toLowerCase();
  LZ.tagOf = slug => LZ.BOARD_TAGS.find(t => t.toLowerCase() === String(slug || '').toLowerCase()) || null;
  LZ.boardHref = tag => (tag ? '/board/' + LZ.slug(tag) + '/' : '/board');
  LZ.catalogHref = tag => (tag ? LZ.boardHref(tag) + '?catalog=1' : '/board/log');
  LZ.tagsOf = t =>
    Array.isArray(t.tags)
      ? t.tags
      : String(t.tags || '')
          .split(',')
          .map(x => x.trim())
          .filter(Boolean);

  LZ.RULES = [
    'No NSFW content.',
    'No fedposting (no calls for, threats of, or solicitation of violence or illegal acts).',
    'No genuine degeneracy. Repeated "ironic" degenerate posts will eventually be considered as genuine.',
    'No posts in defense of the morality of pedophiles/lolicons.',
    "Don't attempt to get the site taken down.",
    "Don't violate or encourage violating U.S. law.",
    "Don't try to degrade the user experience (spam, flooding, disruption).",
    'Report violative content using the report button.'
  ];
})();
