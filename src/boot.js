// Entry point (document_start on larty.party). When larpy.party is on, the background script blocks the
// site's app.min.js and Tailwind, so the server's HTML arrives inert; we clear it and mount our own page.
(async () => {
  const LZ = self.LZ;
  if (window.top !== window) return;
  // only take over real pages: an image or video opened in its own tab (/static/uploads/…) must stay the file itself
  if (document.contentType && document.contentType !== 'text/html') return;
  if (location.pathname.startsWith('/static/')) return;
  const { lzEnabled = true } = await LZ.ext.storage.local.get('lzEnabled');
  if (!lzEnabled) return; // off: leave the original site completely alone (see LZ.active)
  LZ.active = true;

  const html = document.documentElement;
  html.setAttribute('data-lz', 'on'); // hides the original markup until we mount (see app.css)
  await LZ.loadSettings();
  LZ.applySettings();
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));

  for (const n of document.querySelectorAll(
    'head style:not([data-lz-keep]), head link[rel="stylesheet"]:not([data-lz-keep]), script:not([data-lz-keep])'
  ))
    n.remove();
  for (const a of ['class', 'data-theme', 'data-holiday']) html.removeAttribute(a);
  const body = document.createElement('body');
  const root = document.createElement('div');
  root.id = 'lz-root';
  body.appendChild(root);
  document.body ? document.body.replaceWith(body) : html.appendChild(body);

  LZ.renderShell(root);
  LZ.applySettings();
  LZ.installUi(root);
  LZ.startUpdates();
  html.setAttribute('data-lz', 'ready');
  const redraw = LZ.debounce(() => LZ.refresh(), 400);
  LZ.onSettings(key => {
    if (['threadReplies', 'forcedAnon', 'forcedAnonName'].includes(key)) redraw();
  });

  await LZ.loadMe();
  LZ.startNotifs();
  await LZ.route();
})().catch(e => {
  console.error('[larpy.party] failed to start', e);
  document.documentElement.removeAttribute('data-lz');
});
