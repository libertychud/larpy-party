// Shown after install when Firefox hasn't granted access to larty.party yet (see background.js).
const ext = globalThis.browser || globalThis.chrome;
const SITE = { origins: ['*://larty.party/*', '*://*.larty.party/*'] };
const $ = id => document.getElementById(id);

// same look as the site: vichan's stylesheet
const base = document.createElement('style');
base.textContent = self.LZ.VICHAN_BASE || '';
document.head.prepend(base);

async function show() {
  const ok = await ext.permissions.contains(SITE);
  $('ask').hidden = ok;
  $('done').hidden = !ok;
}
show();
$('allow').addEventListener('click', async () => {
  if (await ext.permissions.request(SITE)) show();
});
ext.permissions.onAdded.addListener(show);
