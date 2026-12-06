// Keeps the "takeover" rules (which stop larty.party's own app script) in sync with the on/off switch,
// and reloads open larty.party tabs once the rules have actually switched.
const ext = globalThis.browser || globalThis.chrome;
// Firefox doesn't grant Manifest V3 host permissions at install. Without them our content scripts don't run, so the
// takeover rules stay off until the user allows larty.party (popup → Allow), or the site would load broken.
const SITE = { origins: ['*://larty.party/*', '*://*.larty.party/*'] };

async function sync() {
  const { lzEnabled = true } = await ext.storage.local.get('lzEnabled');
  const on = lzEnabled && (await ext.permissions.contains(SITE));
  await ext.declarativeNetRequest.updateEnabledRulesets(on ? { enableRulesetIds: ['takeover'] } : { disableRulesetIds: ['takeover'] });
}
async function reloadSiteTabs() {
  try {
    for (const t of await ext.tabs.query({ url: ['*://larty.party/*', '*://*.larty.party/*'] }))
      ext.tabs.reload(t.id, { bypassCache: true });
  } catch {}
}
// the switch can be flipped quickly: run the syncs one after another so the last one wins
let queue = Promise.resolve();
ext.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.lzEnabled) return;
  queue = queue.then(sync).then(reloadSiteTabs, console.error);
});
ext.runtime.onInstalled.addListener(async ({ reason }) => {
  await sync();
  if (reason === 'update') reloadSiteTabs(); // show the new version straight away
  checkUpdate(true);
  if (!(await ext.permissions.contains(SITE))) ext.tabs.create({ url: ext.runtime.getURL('popup/popup.html?tab=1') });
});
ext.permissions.onAdded.addListener(() => (queue = queue.then(sync).then(reloadSiteTabs, console.error)));
ext.permissions.onRemoved.addListener(() => (queue = queue.then(sync).catch(console.error)));
ext.runtime.onStartup.addListener(() => {
  sync();
  checkUpdate(true);
});
sync();

// ---------- Updates: the latest GitHub release ----------
const RELEASES = 'https://github.com/libertychud/larpy-party/releases/latest';
const LATEST_API = 'https://api.github.com/repos/libertychud/larpy-party/releases/latest';
const CHECK_EVERY = 60 * 60 * 1000;

// force: on browser start, on install/update and from the popup's "Check for updates"
async function checkUpdate(force) {
  const { lzUpdate } = await ext.storage.local.get('lzUpdate');
  if (!force && lzUpdate && Date.now() - lzUpdate.checkedAt < CHECK_EVERY) return;
  let latest = lzUpdate ? lzUpdate.latest : null;
  try {
    const r = await fetch(LATEST_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.ok) {
      const j = await r.json();
      latest = { version: String(j.tag_name).replace(/^v/, ''), url: j.html_url };
    }
  } catch {}
  await ext.storage.local.set({ lzUpdate: { checkedAt: Date.now(), latest } });
}

// Firefox installs the new .xpi itself (gecko.update_url in the manifest); otherwise open the release page.
async function installUpdate() {
  if (ext.runtime.getBrowserInfo) {
    try {
      const res = await ext.runtime.requestUpdateCheck();
      if (res && res.status === 'update_available') return ext.runtime.reload();
    } catch {}
  }
  const { lzUpdate } = await ext.storage.local.get('lzUpdate');
  await ext.tabs.create({ url: (lzUpdate && lzUpdate.latest && lzUpdate.latest.url) || RELEASES });
}

ext.runtime.onMessage.addListener((msg, sender, respond) => {
  const type = msg && msg.type;
  const job = type === 'lzCheckUpdate' ? checkUpdate(!!msg.force) : type === 'lzUpdateNow' ? installUpdate() : null;
  if (!job) return;
  job.then(() => respond(true), () => respond(false));
  return true;
});
