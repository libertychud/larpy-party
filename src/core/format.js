// Content handling: sanitize server HTML, format chat text, render article markdown, apply filters.
(() => {
  const LZ = self.LZ;
  const { esc } = LZ;

  // ---------- Server HTML (posts, replies, comments) ----------
  // The server sends HTML that's already sanitized and styled with Tailwind classes.
  // We re-sanitize (allowlist) and translate its classes into our own semantic ones,
  // so every bit of formatting can be restyled from settings/custom CSS.
  const ALLOWED = new Set([
    'A',
    'BR',
    'SPAN',
    'B',
    'STRONG',
    'I',
    'EM',
    'U',
    'S',
    'DEL',
    'CODE',
    'PRE',
    'BLOCKQUOTE',
    'P',
    'UL',
    'OL',
    'LI',
    'H1',
    'H2',
    'H3',
    'H4',
    'HR',
    'SUB',
    'SUP',
    'SMALL',
    'MARK',
    'DIV'
  ]);
  const CLASS_MAP = [
    [/^text-emerald-/, 'lz-green'],
    [/^text-green-/, 'lz-green'],
    [/^text-amber-/, 'lz-orange'],
    [/^text-orange-/, 'lz-orange'],
    [/^text-sky-/, 'lz-link'],
    [/^text-rose-|^text-red-/, 'lz-red'],
    [/^text-indigo-/, 'lz-accent-text'],
    [/^lp-spoiler$/, 'lz-spoiler'],
    [/^lp-rainbow$/, 'lz-rainbow'],
    [/^lp-code$/, 'lz-code'],
    [/^lp-pre$/, 'lz-pre'],
    [/^lp-supersage$/, 'lz-supersage'],
    [/^font-(bold|semibold|extrabold)$/, 'lz-b'],
    [/^italic$/, 'lz-i'],
    [/^underline$/, 'lz-u'],
    [/^line-through$/, 'lz-s'],
    [/^font-mono$/, 'lz-mono']
  ];
  const STYLE_OK =
    /^(color|background|background-color|text-shadow|font-weight|font-size|font-style|padding|border-radius|letter-spacing|text-decoration)$/;
  function cleanStyle(style) {
    const out = [];
    for (const decl of String(style).split(';')) {
      const i = decl.indexOf(':');
      if (i < 0) continue;
      const prop = decl.slice(0, i).trim().toLowerCase(),
        val = decl.slice(i + 1).trim();
      if (!STYLE_OK.test(prop) || /url\(|expression|[<>"\\]/i.test(val) || val.length > 120) continue;
      if (prop === 'font-size' && !/^(0?\.\d+|1(\.\d+)?|2)em$/.test(val)) continue;
      out.push(prop + ':' + val);
    }
    return out.join(';');
  }
  const safeHref = h => {
    h = String(h || '').trim();
    if (/^https?:\/\//i.test(h)) return h;
    if (/^\/(?!\/)/.test(h)) return h;
    return null;
  };
  function argsOf(el) {
    try {
      return JSON.parse(el.getAttribute('data-args') || '[]');
    } catch {
      return [];
    }
  }

  function cleanNode(node) {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) continue;
      if (child.nodeType !== 1) {
        child.remove();
        continue;
      }
      const tag = child.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'TEMPLATE') {
        child.remove();
        continue;
      }
      cleanNode(child);
      if (!ALLOWED.has(tag)) {
        child.replaceWith(...child.childNodes);
        continue;
      }
      const act = child.getAttribute('data-act'),
        args = argsOf(child);
      const classes = (child.getAttribute('class') || '')
        .split(/\s+/)
        .map(c => (CLASS_MAP.find(([re]) => re.test(c)) || [])[1])
        .filter(Boolean);
      const style = child.getAttribute('style');
      const href = child.getAttribute('href');
      for (const a of [...child.attributes]) child.removeAttribute(a.name);
      if (classes.length) child.setAttribute('class', [...new Set(classes)].join(' '));
      if (style) {
        const st = cleanStyle(style);
        if (st) child.setAttribute('style', st);
      }
      if (act === 'jumpToPost' && /^\d+$/.test(String(args[0]))) {
        child.setAttribute('class', 'lz-quote');
        child.setAttribute('data-quote', args[0]);
        child.setAttribute('href', '#p' + args[0]);
      } else if (act === 'jumpToChatMsg' && /^\d+$/.test(String(args[0]))) {
        child.setAttribute('class', 'lz-quote');
        child.setAttribute('data-chatquote', args[0]);
      } else if (act === 'setView' && args[0] === 'profile' && args[1]) {
        child.setAttribute('class', 'lz-mention');
        child.setAttribute('href', '/u/' + encodeURIComponent(args[1]));
      } else if (act === 'setView' && args[0] === 'thread' && args[1]) {
        child.setAttribute('href', '/thread/' + parseInt(args[1], 10));
      } else if (act === 'revealSpoiler') {
        child.setAttribute('class', 'lz-spoiler');
      } else if (tag === 'A') {
        const h = safeHref(href);
        if (h) {
          child.setAttribute('href', h);
          if (/^https?:/i.test(h) && !h.startsWith(location.origin)) {
            child.setAttribute('target', '_blank');
            child.setAttribute('rel', 'noopener noreferrer nofollow');
            child.classList.add('lz-ext');
          }
        }
      }
    }
  }

  const cache = new Map();
  LZ.cleanHtml = html => {
    if (!html) return '';
    if (cache.has(html)) return cache.get(html);
    const doc = new DOMParser().parseFromString('<!doctype html><body>' + html, 'text/html');
    cleanNode(doc.body);
    const out = doc.body.innerHTML.replace(/\r/g, '');
    if (cache.size > 2000) cache.clear();
    cache.set(html, out);
    return out;
  };
  LZ.contentHtml = html => LZ.raw(LZ.cleanHtml(html));

  // ---------- Inline text formatting (chat; also used by markdown) ----------
  const FX = [
    [/\x60{3}(.+?)\x60{3}/g, '<code class="lz-code">$1</code>'],
    [/\x60([^\x60]+)\x60/g, '<code class="lz-code">$1</code>'],
    [/\+=(.+?)=\+/g, '<span class="lz-fx-big">$1</span>'],
    [/-=(.+?)=-/g, '<span class="lz-fx-purple">$1</span>'],
    [/\(\(\((.+?)\)\)\)/g, '<span class="lz-fx-echo">((($1)))</span>'],
    [/\*\*(.+?)\*\*/g, '<strong>$1</strong>'],
    [/(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, '<em>$1</em>'],
    [/%%(.+?)%%/g, '<span class="lz-fx-glow-green">$1</span>'],
    [/!!(.+?)!!/g, '<span class="lz-fx-glow-red">$1</span>'],
    [/;;(.+?);;/g, '<span class="lz-fx-glow-blue">$1</span>'],
    [/==(.+?)==/g, '<span class="lz-fx-red">$1</span>'],
    [/(?<![-\w])--(?![\s-])(.+?)(?<![\s-])--(?![-\w])/g, '<span class="lz-fx-blue">$1</span>'],
    [/~~(.+?)~~/g, '<span class="lz-s">$1</span>'],
    [/(?<!~)~(?!\s)(.+?)(?<!\s)~(?!~)/g, '<span class="lz-rainbow">$1</span>'],
    [/\|\|(.+?)\|\|/g, '<span class="lz-spoiler">$1</span>'],
    [/__(.+?)__/g, '<span class="lz-u">$1</span>']
  ];
  const URL_RE = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/g;

  // Escaped segment (no URLs inside) -> formatted HTML
  function fxSegment(s, { quotes = 'post', mine } = {}) {
    for (const [re, rep] of FX) s = s.replace(re, rep);
    s = s.replace(/&gt;&gt;(\d+)/g, (m, id) =>
      quotes === 'chat'
        ? '<a class="lz-quote" data-chatquote="' +
          id +
          '">&gt;&gt;' +
          id +
          '</a>' +
          (mine && mine.has(+id) ? ' <span class="lz-you">(You)</span>' : '')
        : '<a class="lz-quote" data-quote="' + id + '" href="#p' + id + '">&gt;&gt;' + id + '</a>'
    );
    s = s.replace(
      /(^|\s)@([A-Za-z0-9_][\w\-]{0,49})/g,
      (m, pre, n) => pre + '<a class="lz-mention" href="/u/' + encodeURIComponent(n) + '">@' + n + '</a>'
    );
    return s;
  }

  // Plain text -> safe formatted HTML (greentext/orangetext per line, links, effects)
  LZ.formatText = (text, opts = {}) => {
    const lines = String(text || '')
      .replace(/\r/g, '')
      .split('\n');
    return LZ.raw(
      lines
        .map(line => {
          const parts = line.split(URL_RE);
          let htmlLine = parts
            .map((p, i) =>
              i % 2
                ? '<a href="' + esc(p) + '" target="_blank" rel="noopener noreferrer nofollow" class="lz-ext">' + esc(p) + '</a>'
                : fxSegment(esc(p), opts)
            )
            .join('');
          if (/^>(?!>\d)/.test(line)) htmlLine = '<span class="lz-green">' + htmlLine + '</span>';
          else if (/^</.test(line)) htmlLine = '<span class="lz-orange">' + htmlLine + '</span>';
          else if (/^\^/.test(line)) htmlLine = '<span class="lz-lightblue">' + htmlLine + '</span>';
          return htmlLine;
        })
        .join('<br>')
    );
  };
  // Server sends chat text entity-escaped; decode once, then format.
  LZ.formatChat = (msg, mine) => LZ.formatText(LZ.decode(msg), { quotes: 'chat', mine });

  // ---------- Article markdown ----------
  function mdInline(s) {
    const parts = s.split(URL_RE);
    return parts
      .map((p, i) => {
        if (i % 2) return '<a href="' + esc(p) + '" target="_blank" rel="noopener noreferrer nofollow" class="lz-ext">' + esc(p) + '</a>';
        let e = esc(p);
        e = e.replace(
          /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,
          (m, t, u) =>
            '<a href="' +
            u +
            '"' +
            (u[0] === '/' ? '' : ' target="_blank" rel="noopener noreferrer nofollow" class="lz-ext"') +
            '>' +
            t +
            '</a>'
        );
        return fxSegment(e);
      })
      .join('');
  }
  LZ.markdown = src => {
    const lines = LZ.decode(src).replace(/\r/g, '').split('\n');
    const out = [];
    let para = [],
      list = null,
      quote = [],
      code = null;
    const flushPara = () => {
      if (para.length) {
        out.push('<p>' + para.map(mdInline).join('<br>') + '</p>');
        para = [];
      }
    };
    const flushList = () => {
      if (list) {
        out.push('<' + list.tag + '>' + list.items.map(i => '<li>' + mdInline(i) + '</li>').join('') + '</' + list.tag + '>');
        list = null;
      }
    };
    const flushQuote = () => {
      if (quote.length) {
        out.push('<blockquote>' + quote.map(mdInline).join('<br>') + '</blockquote>');
        quote = [];
      }
    };
    const flushAll = () => {
      flushPara();
      flushList();
      flushQuote();
    };
    for (const line of lines) {
      if (code) {
        if (/^\x60\x60\x60/.test(line)) {
          out.push('<pre class="lz-pre"><code>' + esc(code.join('\n')) + '</code></pre>');
          code = null;
        } else code.push(line);
        continue;
      }
      if (/^\x60\x60\x60/.test(line)) {
        flushAll();
        code = [];
        continue;
      }
      let m;
      if (!line.trim()) {
        flushAll();
        continue;
      }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
        flushAll();
        out.push('<h' + (m[1].length + 1) + '>' + mdInline(m[2]) + '</h' + (m[1].length + 1) + '>');
        continue;
      }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        flushAll();
        out.push('<hr>');
        continue;
      }
      if ((m = line.match(/^>\s?(.*)$/))) {
        flushPara();
        flushList();
        quote.push(m[1]);
        continue;
      }
      if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) {
        flushPara();
        flushQuote();
        if (!list || list.tag !== 'ul') {
          flushList();
          list = { tag: 'ul', items: [] };
        }
        list.items.push(m[1]);
        continue;
      }
      if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
        flushPara();
        flushQuote();
        if (!list || list.tag !== 'ol') {
          flushList();
          list = { tag: 'ol', items: [] };
        }
        list.items.push(m[1]);
        continue;
      }
      flushList();
      flushQuote();
      para.push(line);
    }
    if (code) out.push('<pre class="lz-pre"><code>' + esc(code.join('\n')) + '</code></pre>');
    flushAll();
    return LZ.raw(out.join('\n'));
  };

  LZ.stripTags = html => {
    const d = new DOMParser().parseFromString('<body>' + (html || ''), 'text/html');
    return d.body.textContent || '';
  };
})();
