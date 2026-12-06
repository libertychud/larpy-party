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
ext.runtime.onInstalled.addListener(sync);
ext.runtime.onStartup.addListener(sync);
sync();
