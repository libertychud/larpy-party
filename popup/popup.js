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

// Site access: Firefox asks for it separately (see background.js); until it's allowed the extension stays off.
const SITE = { origins: ['*://larty.party/*', '*://*.larty.party/*'] };
if (new URLSearchParams(location.search).has('tab')) document.body.classList.add('tab');
async function showAccess() {
  $('access').hidden = await ext.permissions.contains(SITE);
}
showAccess();
$('access-allow').addEventListener('click', async () => {
  if (await ext.permissions.request(SITE)) showAccess();
});

// "new version" line: the background script checks GitHub releases
const current = ext.runtime.getManifest().version;
$('version').textContent = 'v' + current;
async function showUpdate() {
  const { lzUpdate, lzUpdateDismissed } = await ext.storage.local.get(['lzUpdate', 'lzUpdateDismissed']);
  const v = lzUpdate && lzUpdate.latest && lzUpdate.latest.version;
  const on = v && LZ.isNewer(v, current) && v !== lzUpdateDismissed;
  $('update').hidden = !on;
  if (on) $('update-version').textContent = v;
}
showUpdate();
ext.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && (ch.lzUpdate || ch.lzUpdateDismissed)) showUpdate();
});
ext.runtime.sendMessage({ type: 'lzCheckUpdate' }).catch(() => {});
$('update-check').addEventListener('click', async e => {
  e.preventDefault();
  const p = $('update-check');
  p.textContent = 'Checking…';
  await ext.runtime.sendMessage({ type: 'lzCheckUpdate', force: true }).catch(() => {});
  await ext.storage.local.remove('lzUpdateDismissed');
  await showUpdate();
  p.textContent = $('update').hidden ? 'Up to date.' : '';
});
$('update-now').addEventListener('click', () => {
  $('update-now').value = 'Updating…';
  $('update-now').disabled = true;
  ext.runtime.sendMessage({ type: 'lzUpdateNow' }).finally(() => window.close());
});

function showState(on) {
  $('state').textContent = on ? 'on' : 'off (original site)';
}
