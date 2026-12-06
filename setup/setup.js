// Shown after install when Firefox hasn't granted access to larty.party yet (see background.js).
const ext = globalThis.browser || globalThis.chrome;
const SITE = { origins: ['*://larty.party/*', '*://*.larty.party/*'] };
const $ = id => document.getElementById(id);

// same look as the site: vichan's stylesheet
const base = document.createElement('style');
base.textContent = self.LZ.VICHAN_BASE || '';
document.head.prepend(base);

async function show() {
  let ok = false;
  try {
    ok = await ext.permissions.contains(SITE);
  } catch (e) {
    console.error('[larpy.party] permission check failed', e); // show the Allow button anyway
  }
  $('ask').hidden = ok;
  $('done').hidden = !ok;
}
show();
$('allow').addEventListener('click', async () => {
  try {
    if (await ext.permissions.request(SITE)) show();
  } catch (e) {
    console.error('[larpy.party] permission request failed', e);
  }
});
ext.permissions.onAdded.addListener(show);
