const ext = globalThis.browser || globalThis.chrome;
const LZ = self.LZ;
const $ = id => document.getElementById(id);

// The popup wears the same vichan stylesheet + theme as the site.
const base = document.createElement('style');
base.textContent = LZ.VICHAN_BASE || '';
document.head.prepend(base);
const themeLink = document.createElement('link');
themeLink.rel = 'stylesheet';
document.head.appendChild(themeLink);
const showTheme = id => {
  if (id) themeLink.href = ext.runtime.getURL('vendor/vichan/themes/' + id + '.css');
  else themeLink.removeAttribute('href');
};

(async () => {
  const { lzEnabled = true, lzSettings } = await ext.storage.local.get(['lzEnabled', 'lzSettings']);
  const cur = LZ.normalize(lzSettings || {});
  showTheme(cur.theme);
  $('enabled').checked = lzEnabled;
  showState(lzEnabled);
  $('enabled').addEventListener('change', async e => {
    await ext.storage.local.set({ lzEnabled: e.target.checked });
    showState(e.target.checked);
  });
  const sel = $('theme');
  for (const [v, l] of LZ.THEMES) sel.add(new Option(l, v, false, cur.theme === v));
  sel.addEventListener('change', async () => {
    showTheme(sel.value);
    const { lzSettings: now } = await ext.storage.local.get('lzSettings');
    await ext.storage.local.set({ lzSettings: { ...LZ.normalize(now || {}), theme: sel.value } });
  });
})();

function showState(on) {
  $('state').textContent = on ? 'on' : 'off (original site)';
}
