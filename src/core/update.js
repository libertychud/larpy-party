// "A new version is out" notice under the board list. The background script checks GitHub releases.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const current = LZ.ext.runtime.getManifest().version;

  LZ.pendingUpdate = async () => {
    const { lzUpdate, lzUpdateDismissed } = await LZ.ext.storage.local.get(['lzUpdate', 'lzUpdateDismissed']);
    const v = lzUpdate && lzUpdate.latest && lzUpdate.latest.version;
    return v && LZ.isNewer(v, current) && v !== lzUpdateDismissed ? v : null;
  };

  async function show() {
    const box = document.getElementById('lz-update');
    if (!box) return;
    const v = await LZ.pendingUpdate();
    box.hidden = !v;
    if (v)
      LZ.render(
        box,
        html`larpy.party <b>${v}</b> is out (you have ${current}). [<a href="#" data-lz="updateNow">Update</a>] [<a href="#" data-lz="updateLater">Later</a>]`
      );
  }

  LZ.startUpdates = () => {
    show();
    LZ.ext.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && (ch.lzUpdate || ch.lzUpdateDismissed)) show();
    });
    LZ.ext.runtime.sendMessage({ type: 'lzCheckUpdate' }).catch(() => {});
  };

  LZ.on('updateNow', el => {
    el.textContent = 'Updating…';
    // on Firefox the extension restarts with the new version and this page reloads
    LZ.ext.runtime.sendMessage({ type: 'lzUpdateNow' }).then(
      () => (el.textContent = 'Update'),
      () => {}
    );
  });
  LZ.on('updateLater', async () => {
    const v = await LZ.pendingUpdate();
    if (v) await LZ.ext.storage.local.set({ lzUpdateDismissed: v });
  });
})();
