// Moderation: the staff dashboard (/mod) and the Mod entries in the post menu.
// Same endpoints and form fields as the site's own dashboard; the server checks the role on every request.
// [options] → General → Mod dashboard preview shows it all with sample data to anyone; api.js then sends nothing to /api/mod/.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const ADMIN = ['owner', 'admin'];

  LZ.modPreview = () => LZ.settings.modPreview || '';
  LZ.modRole = () => LZ.modPreview() || (LZ.isStaff(LZ.user) ? LZ.user.role : '');
  const onMod = () => ['/mod', '/mod/'].includes(location.pathname);

  LZ.onSettings(key => {
    if (key !== 'modPreview') return;
    LZ.rerenderNav();
    if (onMod()) LZ.refresh();
  });

  // ---------- sample data for the preview ----------
  const pic = (w, h, label, fill) =>
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><rect width="100%" height="100%" fill="' + fill +
        '"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#fff" text-anchor="middle" dominant-baseline="middle">' +
        label + '</text></svg>'
    );
  const ago = min => new Date(Date.now() - min * 60000).toISOString().slice(0, 19).replace('T', ' '); // the server's UTC format
  const makeSample = () => ({
    queue: [
      { id: 9101, _src: pic(240, 160, 'sample image 1', '#5b7fa6'), content: '<p>first post on /tech/, rate my setup</p>', submitter: 'sampleuser', phash: 'f0e1d2c3b4a59687' },
      { id: 9102, _src: pic(160, 220, 'sample image 2', '#8a5ba6'), content: '<p>found this in my downloads</p>', submitter: null, phash: '0a1b2c3d4e5f6071' }
    ],
    video_queue: [{ id: 9103, content: '<p>check this clip</p>', submitter: 'clipper' }],
    chat_video_queue: [],
    chat_queue: [{ id: 5501, _src: pic(200, 140, 'chat image', '#a6765b'), channel: 'general', message: 'look at this', submitter: 'Anonymous' }],
    avatar_queue: [
      { id: 42, _src: pic(100, 100, 'avatar', '#5ba67a'), username: 'newbie' },
      { id: 43, _src: pic(100, 100, 'avatar', '#a65b6b'), username: 'another_one' }
    ],
    blocked_keywords: [
      { id: 1, keyword: 'spamlink.example' },
      { id: 2, keyword: 'buy followers' }
    ],
    reports: [
      { id: 301, location_label: '/b/', pid: 12345, parent_id: 12300, post_report_count: 2, is_deleted: 0, post_body: '<p>a sample reported post</p>', images: [], reason: 'off-topic spam', reporter: 'someone' },
      { id: 302, location_label: '/tech/', pid: 12400, parent_id: 12400, post_report_count: 1, is_deleted: 0, post_body: '', _imgs: [pic(160, 110, 'reported image', '#a65b5b')], reason: 'NSFW image', reporter: 'another' }
    ],
    chat_reports: [{ id: 77, channel: 'general', message_id: 88001, msg_gone: 0, msg_body: 'a sample chat message', reason: 'harassment', reporter: 'someone' }],
    users: [
      { id: 1, nickname: 'owner_sample', role: 'owner', bad_reports_count: 0 },
      { id: 2, nickname: 'admin_sample', role: 'admin', bad_reports_count: 0 },
      { id: 3, nickname: 'janny_sample', role: 'janny', bad_reports_count: 0 },
      { id: 4, nickname: 'writer', role: 'author', bad_reports_count: 0 },
      { id: 5, nickname: 'regular', role: 'user', bad_reports_count: 1 },
      { id: 6, nickname: 'spammer', role: 'user', bad_reports_count: 4 }
    ],
    logs: [
      { created_at: ago(12), staff_name: 'janny_sample', action_type: 'approve-image', details: 'pid 9001' },
      { created_at: ago(95), staff_name: 'admin_sample', action_type: 'ban', details: 'user #7 for 24h' },
      { created_at: ago(600), staff_name: 'janny_sample', action_type: 'resolve-report', details: 'report 299' }
    ],
    settings: { lock_registration: '0', lock_anon_posting: '1', raid_mode: '0', pow_override: '0' },
    banners: [{ id: 1, _src: pic(351, 121, 'sample banner', '#3d4f7a') }]
  });
  let sample = null;
  const getSample = () => sample || (sample = makeSample());
  // in the preview an action changes the sample, so the page reacts like the real one would
  const drop = (list, id) => {
    const s = getSample();
    if (Array.isArray(s[list])) s[list] = s[list].filter(x => String(x.id) !== String(id));
  };

  // ---------- doing things ----------
  // Every mod request goes through LZ.api (api.js), which refuses /api/mod/ while the preview is on.
  const mod = (path, fields) => LZ.api.mod(path, fields);
  const done = (r, okMsg) => {
    if (r.preview) {
      LZ.toast('Preview, nothing sent: ' + r.preview, 'ok');
      return true;
    }
    return LZ.result(r, (r.data && r.data.status) || okMsg || 'Done.');
  };
  const reload = () => onMod() && LZ.refresh();

  // button → endpoint, the form field the id goes in, and the sample list it leaves in the preview
  const ACTS = {
    'approve-image': { field: 'pid', list: 'queue', ok: 'Image approved.' },
    'reject-image': { field: 'pid', list: 'queue', ok: 'Image blocked.' },
    'approve-video': { field: 'pid', list: 'video_queue', ok: 'Video approved.' },
    'reject-video': { field: 'pid', list: 'video_queue', ok: 'Video rejected.' },
    'chat-approve-video': { path: 'chat/approve-video', field: 'message_id', list: 'chat_video_queue', ok: 'Video approved.' },
    'chat-reject-video': { path: 'chat/reject-video', field: 'message_id', list: 'chat_video_queue', ok: 'Video rejected.' },
    'chat-approve-image': { path: 'chat/approve-image', field: 'message_id', list: 'chat_queue', ok: 'Image approved.' },
    'chat-reject-image': { path: 'chat/reject-image', field: 'message_id', list: 'chat_queue', ok: 'Image rejected.' },
    'approve-avatar': { field: 'user_id', list: 'avatar_queue', ok: 'Picture approved.' },
    'reject-avatar': { field: 'user_id', list: 'avatar_queue', ok: 'Picture rejected.' },
    'remove-keyword': { field: 'keyword_id', list: 'blocked_keywords', ok: 'Keyword removed.' },
    dismiss: { path: 'resolve-report', field: 'rid', extra: { reward_bad_faith: 0 }, list: 'reports', ok: 'Report dismissed.' },
    'bad-faith': { path: 'resolve-report', field: 'rid', extra: { reward_bad_faith: 1 }, list: 'reports', ok: 'Report marked bad-faith.' },
    'delete-post': {
      field: 'pid',
      confirm: 'Delete this content for everyone?',
      ok: 'Deleted.',
      preview: id => getSample().reports.forEach(r => String(r.pid) === String(id) && (r.is_deleted = 1))
    },
    'chat-dismiss': { path: 'resolve-chat-report', field: 'rid', list: 'chat_reports', ok: 'Report resolved.' },
    'chat-delete': {
      path: 'chat/delete-message',
      field: 'message_id',
      confirm: 'Delete this chat message for everyone?',
      ok: 'Message deleted.',
      preview: id => getSample().chat_reports.forEach(r => String(r.message_id) === String(id) && (r.msg_gone = 1))
    },
    'delete-banner': { field: 'banner_id', list: 'banners', ok: 'Banner deleted.' }
  };
  LZ.on('mod', async el => {
    const key = el.getAttribute('data-do'),
      id = el.getAttribute('data-id'),
      a = ACTS[key];
    if (!a || (a.confirm && !confirm(a.confirm))) return;
    const r = await mod(a.path || key, { [a.field]: id, ...a.extra });
    if (!done(r, a.ok)) return;
    if (r.preview) {
      if (a.list) drop(a.list, id);
      if (a.preview) a.preview(id);
    }
    reload();
  });

  const field = (f, name) => f.elements.namedItem(name);
  const val = (f, name) => (field(f, name) ? String(field(f, name).value).trim() : '');
  const ticked = (f, name) => (field(f, name) && field(f, name).checked ? '1' : '0');

  LZ.onSubmit('modKeyword', async f => {
    const keyword = val(f, 'keyword');
    if (!keyword) return LZ.toast('Enter a keyword.', 'error');
    const r = await mod('add-keyword', { keyword });
    if (!done(r, 'Keyword blocked.')) return;
    if (r.preview) getSample().blocked_keywords.push({ id: Date.now(), keyword });
    reload();
  });
  LZ.onSubmit('modNukeKeyword', async f => {
    const keyword = val(f, 'keyword');
    if (!keyword) return LZ.toast('Enter a keyword to nuke.', 'error');
    if (!confirm('This will PERMANENTLY DELETE every post, thread and chat message containing "' + keyword + '". This cannot be undone. Proceed?')) return;
    if (done(await mod('nuke-keyword', { keyword }), 'Nuked.')) f.reset();
  });
  LZ.onSubmit('modNukeAccounts', async f => {
    const pattern = val(f, 'pattern');
    if (!pattern) return LZ.toast('Enter a nickname pattern.', 'error');
    if (!confirm('This will BAN every account whose nickname contains "' + pattern + '" and DELETE all their posts, chat messages and reactions. Only accounts with the user role are affected. Proceed?')) return;
    if (done(await mod('nuke-accounts', { pattern }), 'Accounts nuked.')) f.reset();
  });
  LZ.onSubmit('modNukeRecent', async f => {
    const hours = parseFloat(val(f, 'hours')) || 0,
      minutes = parseFloat(val(f, 'minutes')) || 0;
    if (hours + minutes <= 0) return LZ.toast('Enter a time range.', 'error');
    if (!confirm('Delete ALL posts and chat messages from the last ' + (hours ? hours + 'h ' : '') + (minutes ? minutes + 'm' : '') + '? Cannot be undone.')) return;
    done(await mod('nuke-recent', { hours, minutes }), 'Nuked.');
  });
  LZ.onSubmit('modBanner', async f => {
    const input = field(f, 'image');
    if (!input || !input.files.length) return LZ.toast('Pick an image.', 'error');
    const r = await mod('upload-banner', { image: input.files[0] });
    if (!done(r, 'Banner uploaded.')) return;
    if (r.preview) getSample().banners.push({ id: Date.now(), _src: pic(351, 121, input.files[0].name, '#3d4f7a') });
    reload();
  });
  LZ.onSubmit('modFlair', async f => {
    const target_id = val(f, 'target_id');
    if (!target_id) return LZ.toast('Enter a user ID.', 'error');
    done(
      await mod('set-flair', { target_id, flair_color: val(f, 'flair_color'), flair_border: val(f, 'flair_border'), flair_tag: val(f, 'flair_tag') }),
      'Flair set.'
    );
  });
  LZ.onSubmit('modUnban', async f => {
    const target_id = val(f, 'target_id');
    if (!target_id) return LZ.toast('Enter a user ID.', 'error');
    if (done(await mod('unban', { target_id }), 'Unbanned.')) f.reset();
  });
  LZ.onSubmit('modRole', async f => {
    const target_id = f.getAttribute('data-id'),
      new_role = val(f, 'new_role');
    if (!new_role) return;
    const r = await mod('set-role', { target_id, new_role });
    if (!done(r, 'Role updated.')) return;
    if (r.preview) getSample().users.forEach(u => String(u.id) === target_id && (u.role = new_role));
    reload();
  });

  // raid mode: like the site, a toggle sets the opposite of what /api/mod/site-settings says now
  const RAID = [
    ['lock_registration', 'Lock registration'],
    ['lock_anon_posting', 'Lock anonymous posting'],
    ['raid_mode', 'Raid mode']
  ];
  LZ.on('modToggle', async el => {
    const key = el.getAttribute('data-key');
    let cur = '0';
    if (LZ.modPreview()) cur = getSample().settings[key];
    else {
      const s = await LZ.api.modSettings();
      if (s.ok && s.data) cur = s.data[key];
    }
    const value = cur === '1' ? '0' : '1';
    const r = await mod('update-setting', { key, value });
    if (!done(r, 'Updated.')) return;
    if (r.preview) getSample().settings[key] = value;
    reload();
  });
  LZ.on('modRaidReset', async () => {
    if (!confirm('Reset all raid mode settings to normal?')) return;
    let last = null;
    for (const key of ['lock_registration', 'lock_anon_posting', 'raid_mode', 'pow_override']) {
      last = await mod('update-setting', { key, value: '0' });
      if (last.preview) getSample().settings[key] = '0';
      else if (!last.ok) break;
    }
    if (done(last, 'All settings reset to normal.')) reload();
  });

  // ---------- bans: a vichan ban form in a dialog ----------
  const DURATIONS = [
    ['1', '1 hour'],
    ['24', '1 day'],
    ['72', '3 days'],
    ['168', '1 week'],
    ['720', '30 days'],
    ['0', 'Permanent']
  ];
  const durations = pick =>
    html`<select name="duration_hours">${DURATIONS.map(([v, l]) => html`<option value="${v}" ${v === pick ? 'selected' : ''}>${l}</option>`)}</select>`;
  const previewNote = () => (LZ.modPreview() ? html`<p class="unimportant">Preview: pressing Ban sends nothing.</p>` : '');
  LZ.modBanUser = (userId, name) =>
    LZ.panel(
      'ban',
      'Ban user',
      html`<form data-lz-submit="modBan" data-kind="user" data-id="${userId}"><table>
        <tr><th>User</th><td>${name ? html`${name} ` : ''}<span class="unimportant">#${userId}</span></td></tr>
        <tr><th>Duration</th><td>${durations('24')}</td></tr>
        <tr><th>IP</th><td><label><input type="checkbox" name="ip_ban"> Also ban their most recent IP (hashed)</label></td></tr>
        <tr><th></th><td><input type="submit" value="Ban"></td></tr>
      </table></form>${previewNote()}`
    );
  LZ.modBanPoster = p => {
    const vpn =
      p.poster_is_vpn === 1
        ? html`<b>This IP looks like a VPN or hosting provider.</b> Prefer a temporary ban so you don't block a shared address.`
        : p.poster_is_vpn === 0
          ? 'This IP appears residential.'
          : 'VPN status unknown.';
    LZ.panel(
      'ban',
      'Ban anonymous poster',
      html`<form data-lz-submit="modBan" data-kind="poster" data-id="${p.id}"><table>
        <tr><th>Post</th><td>No.${p.id}</td></tr>
        <tr><th>Duration</th><td>${durations('24')}</td></tr>
        <tr><th>Reason</th><td><input type="text" name="reason" maxlength="200" placeholder="optional" style="width:100%"></td></tr>
        <tr><th>IP</th><td><label><input type="checkbox" name="ban_ip" checked> Ban this IP (hashed)</label><br><span class="unimportant">${vpn}</span></td></tr>
        ${p.anon_trip ? html`<tr><th>Tripcode</th><td><label><input type="checkbox" name="ban_trip" checked> Ban !${p.anon_trip}</label></td></tr>` : ''}
        <tr><th></th><td><input type="submit" value="Ban"></td></tr>
      </table></form>${previewNote()}`
    );
  };
  LZ.on('modBan', el => LZ.modBanUser(el.getAttribute('data-id'), el.getAttribute('data-name')));
  LZ.onSubmit('modBan', async f => {
    const id = f.getAttribute('data-id'),
      duration_hours = val(f, 'duration_hours');
    const r =
      f.getAttribute('data-kind') === 'poster'
        ? await mod('ban-poster', { post_id: id, ban_ip: ticked(f, 'ban_ip'), ban_trip: ticked(f, 'ban_trip'), duration_hours, reason: val(f, 'reason') })
        : await mod('ban', { target_id: id, duration_hours, ip_ban: ticked(f, 'ip_ban') });
    if (!done(r, 'Banned.')) return;
    LZ.closePanels();
    if (!r.preview) LZ.refresh();
  });

  // ---------- the post menu's Mod » entries (posts.js) ----------
  LZ.modPost = async (act, id, T) => {
    const p = LZ.postCache.get(+id) || { id };
    if (act === 'banPoster') return LZ.modBanPoster(p);
    if (act === 'banUser') return LZ.modBanUser(p.user_id, LZ.postName(p));
    const [path, ask, ok] =
      {
        pin: ['pin-thread', '', 'Pin toggled.'],
        lock: ['lock-thread', 'Toggle lock on this thread?', 'Lock toggled.'],
        del: ['delete-post', 'Delete No.' + id + ' for everyone?', 'Deleted.']
      }[act] || [];
    if (!path || (ask && !confirm(ask))) return;
    const r = await mod(path, { pid: id });
    if (!done(r, ok) || r.preview) return;
    if (act === 'del' && String(id) === String(T)) LZ.go('/board');
    else LZ.refresh();
  };

  // ---------- the dashboard ----------
  const img = (x, path) => x._src || LZ.upload(path);
  const link = (key, id, label, cls = '') => html`<a href="#" class="${cls}" data-lz="mod" data-do="${key}" data-id="${id}">${label}</a>`;
  const acts = (...links) => html`<div class="lz-mod-acts">${links.filter(Boolean).map((l, i) => html`${i ? ' ' : ''}[${l}]`)}</div>`;
  const video = path => (path ? html`<video src="${LZ.upload(path)}" controls preload="metadata"></video>` : html`<div class="lz-mod-novideo">sample video</div>`);
  const thumb = src => html`<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt=""></a>`;
  const none = text => html`<p class="unimportant lz-mod-none">${text}</p>`;
  const section = (id, title, count, body) =>
    html`<fieldset id="mod-${id}"><legend>${title}${count == null ? '' : html` (${count})`}</legend>${body}</fieldset>`;
  const reportHref = r => (r.article_id ? '/article/' + r.article_id : '/thread/' + (r.parent_id || r.pid) + '#p' + r.pid);
  const card = (media, text, by, links) =>
    html`<div class="post reply lz-mod-item">${media}${text ? html`<div class="body">${text}</div>` : ''}<div class="unimportant">${by}</div>${links}</div>`;
  const ROLES = [
    ['user', 'User'],
    ['author', 'Author'],
    ['janny', 'Janny'],
    ['admin', 'Admin']
  ];

  function dashboard(d, role, extra) {
    const admin = ADMIN.includes(role);
    const L = k => (Array.isArray(d[k]) ? d[k] : []);
    const queues = [
      [
        'queue',
        'Image queue',
        L('queue').map(x =>
          card(
            thumb(img(x, x.image_path)),
            LZ.contentHtml(x.content || ''),
            html`By: ${x.submitter ? '@' + x.submitter : 'Anonymous'} · Hash: ${(x.phash || '').slice(0, 12) || 'n/a'}`,
            acts(link('approve-image', x.id, 'Approve'), link('reject-image', x.id, 'Block / ban'))
          )
        ),
        'No files pending.'
      ],
      [
        'video',
        'Board video queue',
        L('video_queue').map(x =>
          card(video(x.video_path), LZ.contentHtml(x.content || ''), html`By: @${x.submitter || '?'}`, acts(link('approve-video', x.id, 'Approve'), link('reject-video', x.id, 'Reject')))
        ),
        'No videos pending.'
      ],
      [
        'chatvideo',
        'Chat video queue',
        L('chat_video_queue').map(x =>
          card(video(x.video_path), html`#${x.channel || ''}: ${x.message || ''}`, html`By: ${x.submitter || '?'}`, acts(link('chat-approve-video', x.id, 'Approve'), link('chat-reject-video', x.id, 'Reject')))
        ),
        'No videos pending.'
      ],
      [
        'chatimg',
        'Chat image queue',
        L('chat_queue').map(x =>
          card(
            thumb(img(x, x.image_path)),
            html`#${x.channel || ''}: ${x.message || ''}`,
            html`By: ${x.submitter || '?'}`,
            acts(link('chat-approve-image', x.id, 'Approve'), link('chat-reject-image', x.id, 'Reject'))
          )
        ),
        'No chat images pending.'
      ],
      [
        'avatars',
        'Profile pictures',
        L('avatar_queue').map(x =>
          card(
            thumb(img(x, x.avatar_path)),
            '',
            html`<a href="/u/${encodeURIComponent(x.username || '')}">@${x.username}</a>`,
            acts(link('approve-avatar', x.id, 'Approve'), link('reject-avatar', x.id, 'Reject'))
          )
        ),
        'No pictures pending.'
      ]
    ];
    const reports = L('reports').map(
      r => html`<div class="post reply lz-mod-report">
        <p class="intro"><b>Report No.${r.id}</b> · ${r.location_label || ''} No.${r.pid}${r.post_report_count > 1 ? html` · ${r.post_report_count} reports` : ''}${r.is_deleted ? html` · <span class="lz-mod-gone">PURGED</span>` : ''} <a href="${reportHref(r)}">[Go to post]</a></p>
        <div class="body">${r.post_body ? LZ.contentHtml(r.post_body) : html`<span class="unimportant">(no text)</span>`}</div>
        ${(r._imgs || []).concat((r.images || []).map(p => LZ.upload(p))).map(src => html`<img class="lz-mod-thumb" src="${src}" alt="" loading="lazy">`)}
        ${r.video_path ? html`<video class="lz-mod-thumb" src="${LZ.upload(r.video_path)}" controls preload="metadata"></video>` : ''}
        <p>Reason: <b>"${r.reason || ''}"</b> <span class="unimportant">from @${r.reporter || '?'}</span></p>
        ${acts(link('dismiss', r.id, 'Dismiss'), link('bad-faith', r.id, 'Mark bad-faith'), r.is_deleted ? '' : link('delete-post', r.pid, 'Delete post'))}
      </div>`
    );
    const chatReports = L('chat_reports').map(
      r => html`<div class="post reply lz-mod-report">
        <p class="intro"><b>Chat report No.${r.id}</b> · #${r.channel || '?'} · message ${r.message_id}${r.msg_gone ? html` · <span class="lz-mod-gone">GONE</span>` : ''} <a href="/chat">[Open chat]</a></p>
        <div class="body">${r.msg_body || html`<span class="unimportant">(no text)</span>`}</div>
        <p>Reason: <b>"${r.reason || ''}"</b> <span class="unimportant">from @${r.reporter || '?'}</span></p>
        ${acts(link('chat-dismiss', r.id, 'Dismiss'), r.msg_gone ? '' : link('chat-delete', r.message_id, 'Delete message'))}
      </div>`
    );
    const keywords = html`
      <form data-lz-submit="modKeyword" class="lz-mod-row"><input type="text" name="keyword" maxlength="100" placeholder="Add keyword or phrase…"> <input type="submit" value="Block"></form>
      ${admin ? html`<form data-lz-submit="modNukeKeyword" class="lz-mod-row"><input type="text" name="keyword" maxlength="100" placeholder="Nuke all posts containing…"> <input type="submit" value="Nuke posts"></form>
      <form data-lz-submit="modNukeAccounts" class="lz-mod-row"><input type="text" name="pattern" maxlength="100" placeholder="Ban + purge accounts with nickname containing…"> <input type="submit" value="Nuke accounts"></form>` : ''}
      <p>${L('blocked_keywords').length ? L('blocked_keywords').map(k => html`<span class="lz-mod-kw">${k.keyword} ${link('remove-keyword', k.id, '×', 'lz-mod-x')}</span> `) : html`<span class="unimportant">No blocked keywords. Posts containing a keyword you add here are rejected.</span>`}</p>`;
    const st = extra.settings || {};
    const raid = html`<table class="lz-mod-raid">${RAID.map(
      ([k, label]) =>
        html`<tr><td>${label}</td><td><b class="${st[k] === '1' ? 'lz-mod-on' : ''}">${st[k] === '1' ? 'ON' : st[k] === '0' ? 'off' : '?'}</b></td><td><a href="#" data-lz="modToggle" data-key="${k}">[Toggle]</a></td></tr>`
    )}</table>
      <p><input type="button" value="Reset all to normal" data-lz="modRaidReset"></p>
      <form data-lz-submit="modNukeRecent" class="lz-mod-row">Delete all posts and chat messages from the last <input type="number" name="hours" min="0" max="24" value="0" style="width:50px"> h <input type="number" name="minutes" min="0" max="59" value="0" style="width:50px"> min <input type="submit" value="Nuke"></form>`;
    const banners = html`<form data-lz-submit="modBanner" class="lz-mod-row"><input type="file" name="image" accept="image/*"><a href="#" class="lz-file-clear" data-lz="fileClear" title="Remove file" hidden>×</a> <input type="submit" value="Upload"> <span class="unimportant">702×242</span></form>
      ${(extra.banners || []).length ? html`<div class="lz-mod-grid">${extra.banners.map(b => html`<span class="lz-mod-banner"><img src="${img(b, b.path)}" alt="">${link('delete-banner', b.id, '×', 'lz-mod-x')}</span>`)}</div>` : none('No banners yet.')}`;
    const tools = html`
      <form data-lz-submit="modFlair" class="lz-mod-row">Flair for user ID <input type="text" name="target_id" class="lz-mod-id"> name colour <input type="text" name="flair_color" placeholder="#hex" class="lz-mod-id"> border <input type="text" name="flair_border" placeholder="#hex" class="lz-mod-id"> tag <input type="text" name="flair_tag" class="lz-mod-tag"> <input type="submit" value="Set flair"></form>
      <form data-lz-submit="modUnban" class="lz-mod-row">Unban user ID <input type="text" name="target_id" class="lz-mod-id"> <input type="submit" value="Unban"></form>`;
    const users = html`<table class="modlog"><tr><th>Name</th><th>ID</th><th>Role</th><th>False flags</th><th>Actions</th></tr>${L('users').map(
      u => html`<tr><td><a href="/u/${encodeURIComponent(u.nickname || '')}">${u.nickname}</a></td><td>#${u.id}</td><td>${u.role}</td><td>${u.bad_reports_count || 0}</td><td>
        ${admin ? html`<form data-lz-submit="modRole" data-id="${u.id}" class="lz-mod-inline"><select name="new_role"><option value="">Change role…</option>${ROLES.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select> <input type="submit" value="Set"></form> ` : ''}
        <a href="#" data-lz="modBan" data-id="${u.id}" data-name="${u.nickname || ''}">[Ban]</a></td></tr>`
    )}</table>`;
    const log = L('logs').length
      ? html`<table class="modlog"><tr><th>Staff</th><th>Time</th><th>Action</th><th>Details</th></tr>${L('logs').map(
          e => html`<tr><td>@${e.staff_name}</td><td class="minimal">${LZ.vtime(e.created_at)}</td><td>${e.action_type}</td><td>${e.details}</td></tr>`
        )}</table>`
      : none('Nothing logged yet.');

    const toc = [
      ...queues.map(([id, t, items]) => [id, t, items.length]),
      ['reports', 'Reports', L('reports').length],
      ['chatreports', 'Chat reports', L('chat_reports').length],
      ['keywords', 'Keywords'],
      ...(admin
        ? [
            ['raid', 'Raid mode'],
            ['banners', 'Banners'],
            ['tools', 'Flair & unban']
          ]
        : []),
      ['users', 'Users'],
      ['log', 'Log']
    ];
    return html`<div class="lz-mod">
      ${LZ.modPreview() ? html`<div class="lz-mod-preview"><b>Preview as ${role}.</b> Sample data. Nothing you do here is sent to larty.party. Turn it off in [ options ] → General.</div>` : ''}
      <p class="lz-mod-toc">${toc.map(([id, t, n], i) => html`${i ? ' / ' : ''}<a href="#mod-${id}">${t}${n ? html` <b>(${n})</b>` : ''}</a>`)}</p>
      ${queues.map(([id, t, items, empty]) => section(id, t, items.length, items.length ? html`<div class="lz-mod-grid">${items}</div>` : none(empty)))}
      ${section('reports', 'Open reports', L('reports').length, reports.length ? reports : none('No open reports.'))}
      ${section('chatreports', 'Chat reports', L('chat_reports').length, chatReports.length ? chatReports : none('No chat reports.'))}
      ${section('keywords', 'Blocked keywords', L('blocked_keywords').length, keywords)}
      ${admin ? html`${section('raid', 'Raid mode', null, raid)}${section('banners', 'Banners', null, banners)}${section('tools', 'Flair & unban', null, tools)}` : ''}
      ${section('users', 'Users & permissions', L('users').length, users)}
      ${section('log', 'Moderation log', null, log)}
    </div>`;
  }

  LZ.views.mod = async (app, params, ctx) => {
    document.title = 'Moderation - LibertyParty';
    const role = LZ.modRole();
    const head = html`<header><h1>Dashboard</h1><div class="subtitle">Moderation${role ? ' · ' + role : ''}</div></header>`;
    if (!role)
      return LZ.render(
        app,
        html`${head}<div class="ban"><h2>Staff only</h2><p>You don't have access to this page.</p><p class="unimportant">To look around anyway, pick a role under [ options ] → General → Mod dashboard preview. It uses sample data and sends nothing.</p></div>`
      );
    if (LZ.modPreview()) {
      const s = getSample();
      return LZ.render(app, html`${head}${dashboard(s, role, { settings: s.settings, banners: s.banners })}`);
    }
    LZ.render(app, html`${head}<p class="center unimportant">Loading…</p>`);
    const admin = ADMIN.includes(role);
    const [d, st, bn] = await Promise.all([LZ.api.modDashboard(), admin ? LZ.api.modSettings() : null, admin ? LZ.api.modBanners() : null]);
    if (!ctx.alive()) return;
    if (!d.ok || !d.data) return LZ.render(app, html`${head}<p class="center err">Couldn't load the dashboard: ${d.error || 'no data'}</p>`);
    LZ.render(app, html`${head}${dashboard(d.data, role, { settings: st && st.ok ? st.data : null, banners: bn && bn.ok && Array.isArray(bn.data) ? bn.data : [] })}`);
  };
})();
