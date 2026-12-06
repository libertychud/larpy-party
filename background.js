// Keeps the "takeover" rules (which stop larty.party's own app script) in sync with the on/off switch,
// and reloads open larty.party tabs once the rules have actually switched.
const ext = globalThis.browser || globalThis.chrome;

async function sync() {
  const { lzEnabled = true } = await ext.storage.local.get('lzEnabled');
  await ext.declarativeNetRequest.updateEnabledRulesets(
    lzEnabled ? { enableRulesetIds: ['takeover'] } : { disableRulesetIds: ['takeover'] }
  );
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
});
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
