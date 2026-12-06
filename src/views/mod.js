// Moderation: the staff dashboard (/mod) and the Mod entries in the post menu.
// Same endpoints and form fields as the site's own dashboard; the server checks the role on every request.
// In a mod preview build (src/core/build.js, made by tools/build-mod-preview.cjs) anyone can open it with sample data,
// and api.js sends nothing to /api/mod/. Release builds only show it to real staff.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const ADMIN = ['owner', 'admin'];

  // preview builds: the role being previewed (switchable on the dashboard); '' in release builds
  let previewAs = 'admin';
  LZ.modPreview = () => (LZ.BUILD && LZ.BUILD.modPreview ? previewAs : '');
  LZ.modRole = () => LZ.modPreview() || (LZ.isStaff(LZ.user) ? LZ.user.role : '');
  const onMod = () => ['/mod', '/mod/'].includes(location.pathname);

  LZ.on('modAs', el => {
    previewAs = el.getAttribute('data-role');
    LZ.rerenderNav();
    LZ.refresh();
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

  // ---------- reactions (shift-click a reaction), chat messages, articles ----------
  const sampleReactors = {};
  LZ.modReactors = async (kind, id, emoji) => {
    let list;
    if (LZ.modPreview()) {
      const k = kind + ':' + id + ':' + emoji;
      list = sampleReactors[k] || (sampleReactors[k] = [
        { user_id: 11, nickname: 'someone' },
        { user_id: 12, nickname: 'another_one' }
      ]);
    } else {
      const r = await mod('reactors', { kind, id, emoji });
      if (!r.ok) return LZ.toast(r.error || "Couldn't load who reacted.", 'error');
      list = (r.data && r.data.reactors) || [];
    }
    LZ.closePanels();
    LZ.panel(
      'reactors',
      'Who reacted ' + emoji,
      html`${list.length
        ? list.map(
            u => html`<div class="row">${u.nickname} <a href="#" class="lz-adm-x" data-lz="modRxRemove" data-kind="${kind}" data-id="${id}" data-emoji="${emoji}" data-user="${u.user_id}">[remove]</a></div>`
          )
        : html`<p class="unimportant">Nobody has this reaction anymore.</p>`}${LZ.modPreview() ? html`<p class="unimportant">Preview: removing sends nothing.</p>` : ''}`
    );
  };
  LZ.on('modRxRemove', async el => {
    const kind = el.getAttribute('data-kind'),
      id = el.getAttribute('data-id'),
      emoji = el.getAttribute('data-emoji'),
      user_id = el.getAttribute('data-user');
    const r = await mod('remove-reaction', { kind, id, emoji, user_id });
    if (!done(r, 'Reaction removed.')) return;
    if (r.preview) {
      const k = kind + ':' + id + ':' + emoji;
      sampleReactors[k] = (sampleReactors[k] || []).filter(u => String(u.user_id) !== user_id);
    } else if (kind === 'chat') LZ.roomPoll && LZ.roomPoll();
    else LZ.refresh();
    LZ.modReactors(kind, id, emoji);
  });
  LZ.on('cmoddel', async el => {
    if (!confirm('Delete this chat message for everyone?')) return;
    const r = await mod('chat/delete-message', { message_id: el.getAttribute('data-id') });
    if (done(r, 'Message deleted.') && !r.preview) LZ.roomPoll && LZ.roomPoll();
  });
  LZ.on('artDel', async el => {
    if (!confirm('Delete this entire article?')) return;
    const r = await mod('delete-article', { article_id: el.getAttribute('data-id') });
    if (done(r, 'Article deleted.') && !r.preview) LZ.go('/articles');
  });
  LZ.on('artFeature', async el => {
    const r = await mod('article/feature', { article_id: el.getAttribute('data-id') });
    if (done(r, 'Featured status changed.') && !r.preview) LZ.refresh();
  });

  // ---------- the dashboard: a side menu, one pane at a time, keyboard shortcuts (the feel of the BQRD dashboard) ----------
  const ic = name => html`<i class="lz-ic lz-ic-${name}" aria-hidden="true"></i>`;
  const img = (x, path) => x._src || LZ.upload(path);
  const tag = (text, cls = '') => html`<span class="lz-adm-tag ${cls}">${text}</span>`;
  // an action link; sc = its keyboard shortcut on the focused card
  const act = (icon, label, key, id, { sc = '', danger = false } = {}) =>
    html`<a href="#" class="${danger ? 'danger' : ''}" data-lz="mod" data-do="${key}" data-id="${id}" data-sc="${sc}" title="${sc ? 'Shortcut: ' + sc : ''}">${ic(icon)}${label}</a>`;
  const media = (src, isVideo) =>
    isVideo
      ? src
        ? html`<video class="lz-adm-img" src="${src}" controls preload="metadata"></video>`
        : html`<div class="lz-adm-img lz-adm-novideo">video</div>`
      : html`<a href="${src}" target="_blank" rel="noopener"><img class="lz-adm-img" src="${src}" alt=""></a>`;
  const empty = text => html`<div class="lz-adm-empty">${ic('tick')}${text}</div>`;
  const sec = (icon, title, body, cls = '') => html`<div class="lz-adm-sec ${cls}"><h4>${ic(icon)}${title}</h4><div class="in">${body}</div></div>`;
  const keys = (...pairs) => html`<div class="lz-adm-keys">${pairs.map(([k, t], i) => html`${i ? ' · ' : ''}<b>${k}</b> ${t}`)}</div>`;
  const reportHref = r => (r.article_id ? '/article/' + r.article_id : '/thread/' + (r.parent_id || r.pid) + '#p' + r.pid);
  const ROLES = [
    ['user', 'User'],
    ['author', 'Author'],
    ['janny', 'Janny'],
    ['admin', 'Admin']
  ];

  let tab = 'overview',
    kind = 'all',
    focusIdx = 0;
  const tabsFor = admin => [
    ['overview', 'Overview', 'house'],
    ['approval', 'Approval', 'hourglass'],
    ['reports', 'Reports', 'flag_red'],
    ['filters', 'Filters', 'shield'],
    '-',
    ...(admin
      ? [
          ['raid', 'Raid mode', 'lock'],
          ['site', 'Site', 'cog'],
          '-'
        ]
      : []),
    ['users', 'Users', 'group'],
    ['log', 'Log', 'script']
  ];

  // everything waiting for approval, as one list
  const waiting = d => {
    const L = k => (Array.isArray(d[k]) ? d[k] : []);
    const by = (s, at = true) => (s ? (at ? '@' : '') + s : 'Anonymous');
    return [
      ...L('queue').map(x => ({ group: 'images', kind: 'Image', id: x.id, src: img(x, x.image_path), text: LZ.contentHtml(x.content || ''), by: by(x.submitter), extra: x.phash ? 'hash ' + x.phash.slice(0, 12) : '', ok: 'approve-image', no: 'reject-image', noLabel: 'Block / ban' })),
      ...L('video_queue').map(x => ({ group: 'videos', kind: 'Video', id: x.id, video: true, src: x.video_path ? LZ.upload(x.video_path) : '', text: LZ.contentHtml(x.content || ''), by: by(x.submitter), ok: 'approve-video', no: 'reject-video' })),
      ...L('chat_queue').map(x => ({ group: 'chat', kind: 'Chat image', id: x.id, src: img(x, x.image_path), text: html`#${x.channel || ''}: ${x.message || ''}`, by: by(x.submitter, false), ok: 'chat-approve-image', no: 'chat-reject-image' })),
      ...L('chat_video_queue').map(x => ({ group: 'chat', kind: 'Chat video', id: x.id, video: true, src: x.video_path ? LZ.upload(x.video_path) : '', text: html`#${x.channel || ''}: ${x.message || ''}`, by: by(x.submitter, false), ok: 'chat-approve-video', no: 'chat-reject-video' })),
      ...L('avatar_queue').map(x => ({ group: 'avatars', kind: 'Profile picture', id: x.id, src: img(x, x.avatar_path), text: '', by: by(x.username), user: x.username, ok: 'approve-avatar', no: 'reject-avatar' }))
    ];
  };

  function panes(d, role, extra) {
    const admin = ADMIN.includes(role);
    const L = k => (Array.isArray(d[k]) ? d[k] : []);
    const items = waiting(d);
    const reports = L('reports'),
      chatReports = L('chat_reports');
    const st = extra.settings || {};
    const raidOn = RAID.filter(([k]) => st[k] === '1').length;
    const tile = (n, label, to, hot) => html`<a href="#" class="lz-adm-tile${hot && n ? ' hot' : ''}" data-lz="modTab" data-tab="${to}"><b>${n}</b><span>${label}</span></a>`;
    const logRows = rows =>
      html`<table class="lz-adm-t"><tr><th>Staff</th><th>When</th><th>Action</th><th>Details</th></tr>${rows.map(
        e => html`<tr><td>${ic('user')}${e.staff_name}</td><td>${LZ.vtime(e.created_at)}</td><td>${tag(e.action_type)}</td><td>${e.details}</td></tr>`
      )}</table>`;

    const overview = html`<h3>Overview</h3>
      <div class="lz-adm-tiles">
        ${tile(items.length, 'waiting for approval', 'approval', true)}
        ${tile(reports.length + chatReports.length, 'open reports', 'reports', true)}
        ${tile(L('blocked_keywords').length, 'blocked keywords', 'filters')}
        ${tile(L('users').length, 'users', 'users')}
        ${admin ? tile(raidOn ? 'ON' : 'off', raidOn ? raidOn + ' lockdown switch' + (raidOn > 1 ? 'es' : '') + ' on' : 'raid mode', 'raid', raidOn > 0) : ''}
      </div>
      ${sec('script', 'Latest moderation', L('logs').length ? logRows(L('logs').slice(0, 6)) : empty('Nothing logged yet.'))}
      ${keys(['1–9', 'switch pane'], ['j / k', 'move between cards'], ['a', 'approve'], ['r', 'reject'], ['d', 'dismiss report'], ['x', 'delete post'])}`;

    const groups = [
      ['all', 'All'],
      ['images', 'Images'],
      ['videos', 'Videos'],
      ['chat', 'Chat'],
      ['avatars', 'Profile pictures']
    ];
    const approval = html`<h3>Approval <small>${items.length} waiting</small></h3>
      ${keys(['j / k', 'move'], ['a', 'approve'], ['r', 'reject'])}
      <div class="lz-adm-bar">${groups.map(([g, l]) => {
        const n = g === 'all' ? items.length : items.filter(x => x.group === g).length;
        return html`<a href="#" class="lz-adm-chip${kind === g ? ' on' : ''}" data-lz="modKind" data-kind="${g}">${l} (${n})</a>`;
      })}</div>
      ${items.length
        ? items.map(
            x => html`<div class="lz-adm-card pen" data-group="${x.group}">
              <div class="lz-adm-hd">${tag(x.kind, 'amb')} <span class="lz-adm-m">by ${x.user ? html`<a href="/u/${encodeURIComponent(x.user)}">${x.by}</a>` : x.by}${x.extra ? ' · ' + x.extra : ''} · No.${x.id}</span></div>
              <div class="lz-adm-row">${media(x.src, x.video)}${x.text ? html`<div class="lz-adm-body body">${x.text}</div>` : ''}</div>
              <div class="lz-adm-act">${act('tick', 'Approve', x.ok, x.id, { sc: 'a' })}${act('cross', x.noLabel || 'Reject', x.no, x.id, { sc: 'r', danger: true })}</div>
            </div>`
          )
        : empty('Nothing waiting. All caught up.')}`;

    const reportsPane = html`<h3>Reports <small>${reports.length + chatReports.length} open</small></h3>
      ${keys(['j / k', 'move'], ['d', 'dismiss'], ['f', 'mark bad-faith'], ['x', 'delete'])}
      ${reports.length + chatReports.length
        ? html`${reports.map(
            r => html`<div class="lz-adm-card rep">
              <div class="lz-adm-hd">${tag('POST', 'red')} <b>Report No.${r.id}</b> <span class="lz-adm-m">· ${r.location_label || ''} No.${r.pid} · from @${r.reporter || '?'}</span>${r.post_report_count > 1 ? html` ${tag(r.post_report_count + ' reports', 'amb')}` : ''}${r.is_deleted ? html` ${tag('PURGED', 'red')}` : ''}</div>
              <div class="lz-adm-note">${ic('exclamation')}"${r.reason || ''}"</div>
              <div class="lz-adm-row">${(r._imgs || []).concat((r.images || []).map(p => LZ.upload(p))).map(src => media(src))}${r.video_path ? media(LZ.upload(r.video_path), true) : ''}<div class="lz-adm-body body">${r.post_body ? LZ.contentHtml(r.post_body) : html`<span class="unimportant">(no text)</span>`}</div></div>
              <div class="lz-adm-act">${act('cross', 'Dismiss', 'dismiss', r.id, { sc: 'd' })}${act('exclamation', 'Bad faith', 'bad-faith', r.id, { sc: 'f' })}${r.is_deleted ? '' : act('bin', 'Delete post', 'delete-post', r.pid, { sc: 'x', danger: true })}<a href="${reportHref(r)}">${ic('link_go')}Go to post</a></div>
            </div>`
          )}${chatReports.map(
            r => html`<div class="lz-adm-card rep">
              <div class="lz-adm-hd">${tag('CHAT', 'red')} <b>Chat report No.${r.id}</b> <span class="lz-adm-m">· #${r.channel || '?'} · message ${r.message_id} · from @${r.reporter || '?'}</span>${r.msg_gone ? html` ${tag('GONE', 'red')}` : ''}</div>
              <div class="lz-adm-note">${ic('exclamation')}"${r.reason || ''}"</div>
              <div class="lz-adm-body">${r.msg_body || html`<span class="unimportant">(no text)</span>`}</div>
              <div class="lz-adm-act">${act('cross', 'Dismiss', 'chat-dismiss', r.id, { sc: 'd' })}${r.msg_gone ? '' : act('bin', 'Delete message', 'chat-delete', r.message_id, { sc: 'x', danger: true })}<a href="/chat">${ic('link_go')}Open chat</a></div>
            </div>`
          )}`
        : empty('No open reports.')}`;

    const filters = html`<h3>Filters</h3>
      ${sec(
        'shield',
        'Blocked keywords',
        html`<p class="lz-adm-m">Posts containing any of these are rejected.</p>
        <form data-lz-submit="modKeyword" class="lz-adm-bar"><input type="text" name="keyword" maxlength="100" placeholder="Add a keyword or phrase…"> <input type="submit" value="Block"></form>
        <div>${L('blocked_keywords').length ? L('blocked_keywords').map(k => html`<span class="lz-adm-kw">${k.keyword}<a href="#" data-lz="mod" data-do="remove-keyword" data-id="${k.id}" title="Remove">×</a></span>`) : html`<span class="lz-adm-m">No blocked keywords yet.</span>`}</div>`
      )}
      ${admin
        ? sec(
            'bomb',
            'Mass delete',
            html`<p class="lz-adm-m">These can't be undone.</p>
            <form data-lz-submit="modNukeKeyword" class="lz-adm-bar"><input type="text" name="keyword" maxlength="100" placeholder="Delete every post containing…"> <input type="submit" value="Nuke posts" class="danger"></form>
            <form data-lz-submit="modNukeAccounts" class="lz-adm-bar"><input type="text" name="pattern" maxlength="100" placeholder="Ban and purge accounts whose nickname contains…"> <input type="submit" value="Nuke accounts" class="danger"></form>`,
            'danger'
          )
        : ''}`;

    const raid = html`<h3>Raid mode</h3>
      ${sec(
        'lock',
        'Lockdown switches',
        html`<table class="lz-adm-t lz-adm-auto">${RAID.map(
          ([k, label]) =>
            html`<tr><td>${ic(st[k] === '1' ? 'lock' : 'lock_open')}${label}</td><td>${st[k] === '1' ? tag('ON', 'red') : st[k] === '0' ? tag('off') : tag('?')}</td><td><a href="#" data-lz="modToggle" data-key="${k}">${st[k] === '1' ? 'Turn off' : 'Turn on'}</a></td></tr>`
        )}</table>
        <p><input type="button" value="Reset all to normal" data-lz="modRaidReset"></p>`
      )}
      ${sec(
        'bomb',
        'Delete recent posts',
        html`<form data-lz-submit="modNukeRecent" class="lz-adm-bar">Everything from the last <input type="number" name="hours" min="0" max="24" value="0" class="lz-adm-num"> h <input type="number" name="minutes" min="0" max="59" value="0" class="lz-adm-num"> min <input type="submit" value="Nuke" class="danger"></form>`,
        'danger'
      )}`;

    const site = html`<h3>Site</h3>
      ${sec(
        'cog',
        'Banners',
        html`<form data-lz-submit="modBanner" class="lz-adm-bar"><input type="file" name="image" accept="image/*"><a href="#" class="lz-file-clear" data-lz="fileClear" title="Remove file" hidden>×</a> <input type="submit" value="Upload"> <span class="lz-adm-m">702×242</span></form>
        <div class="lz-adm-banners">${(extra.banners || []).length ? extra.banners.map(b => html`<span><img src="${img(b, b.path)}" alt=""><a href="#" data-lz="mod" data-do="delete-banner" data-id="${b.id}" title="Delete banner">${ic('bin')}</a></span>`) : html`<span class="lz-adm-m">No banners yet.</span>`}</div>`
      )}
      ${sec(
        'user',
        'Flair',
        html`<form data-lz-submit="modFlair" class="lz-adm-bar">User ID <input type="text" name="target_id" class="lz-adm-num"> name colour <input type="text" name="flair_color" placeholder="#hex" class="lz-adm-num"> border <input type="text" name="flair_border" placeholder="#hex" class="lz-adm-num"> tag <input type="text" name="flair_tag" class="lz-adm-mid"> <input type="submit" value="Set flair"></form>`
      )}
      ${sec('key', 'Unban', html`<form data-lz-submit="modUnban" class="lz-adm-bar">User ID <input type="text" name="target_id" class="lz-adm-num"> <input type="submit" value="Unban"></form>`)}`;

    const users = html`<h3>Users <small>${L('users').length}</small></h3>
      <div class="lz-adm-bar">${ic('magnifier')}<input type="text" data-filter="users" placeholder="Filter by name, ID or role…" class="lz-adm-mid"></div>
      <table class="lz-adm-t" data-rows="users"><tr><th>Name</th><th>ID</th><th>Role</th><th>False flags</th><th>Actions</th></tr>${L('users').map(
        u => html`<tr><td>${ic('user')}<a href="/u/${encodeURIComponent(u.nickname || '')}">${u.nickname}</a></td><td>#${u.id}</td><td>${tag(u.role, ADMIN.includes(u.role) ? 'red' : u.role === 'janny' ? 'amb' : '')}</td><td>${u.bad_reports_count >= 3 ? tag(u.bad_reports_count, 'red') : u.bad_reports_count || 0}</td><td class="lz-adm-act">
          ${admin ? html`<form data-lz-submit="modRole" data-id="${u.id}" class="lz-adm-inline"><select name="new_role"><option value="">Change role…</option>${ROLES.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select> <input type="submit" value="Set"></form>` : ''}
          <a href="#" class="danger" data-lz="modBan" data-id="${u.id}" data-name="${u.nickname || ''}">${ic('stop')}Ban</a></td></tr>`
      )}</table>`;

    const log = html`<h3>Moderation log</h3>
      <div class="lz-adm-bar">${ic('magnifier')}<input type="text" data-filter="log" placeholder="Filter by staff, action or details…" class="lz-adm-mid"></div>
      ${L('logs').length ? html`<div data-rows="log">${logRows(L('logs'))}</div>` : empty('Nothing logged yet.')}`;

    return { overview, approval, reports: reportsPane, filters, raid: admin ? raid : '', site: admin ? site : '', users, log, counts: { approval: items.length, reports: reports.length + chatReports.length } };
  }

  function shell(d, role, extra) {
    const admin = ADMIN.includes(role);
    const p = panes(d, role, extra);
    const tabs = tabsFor(admin);
    const who = LZ.modPreview() ? 'preview as ' + role : ((LZ.user && (LZ.user.nickname || LZ.user.username)) || 'staff') + ' · ' + role;
    return html`<div class="lz-adm-wrap">
      <h2>${ic('shield')}Dashboard <span class="lz-adm-who">${who}</span></h2>
      ${LZ.modPreview() ? html`<div class="lz-adm-preview">${ic('exclamation')}<b>Mod preview build.</b> Sample data. Nothing you do here is sent to larty.party. View as: ${['janny', 'admin', 'owner'].map(r => html`[<a href="#" data-lz="modAs" data-role="${r}"${r === role ? html` class="on"` : ''}>${r}</a>] `)}</div>` : ''}
      <div class="lz-adm">
        <nav class="lz-adm-nav">${tabs.map(t =>
          t === '-'
            ? html`<div class="gap"></div>`
            : html`<a href="#" data-lz="modTab" data-tab="${t[0]}">${ic(t[2])}${t[1]}${p.counts[t[0]] ? html`<span class="bdg">${p.counts[t[0]]}</span>` : ''}</a>`
        )}</nav>
        <div class="lz-adm-main">${tabs.filter(t => t !== '-').map(t => html`<div class="lz-adm-pane" data-pane="${t[0]}" hidden>${p[t[0]]}</div>`)}</div>
      </div>
    </div>`;
  }

  // ---- tabs, filters, focus ----
  const visibleCards = () => LZ.$$('.lz-adm-pane:not([hidden]) .lz-adm-card:not([hidden])');
  const applyFocus = scroll => {
    const cards = visibleCards();
    LZ.$$('.lz-adm-card.focus').forEach(c => c.classList.remove('focus'));
    if (!cards.length) return;
    focusIdx = LZ.clamp(focusIdx, 0, cards.length - 1);
    cards[focusIdx].classList.add('focus');
    if (scroll) cards[focusIdx].scrollIntoView({ block: 'nearest' });
  };
  const applyKind = () => {
    LZ.$$('.lz-adm-pane[data-pane="approval"] .lz-adm-card').forEach(c => (c.hidden = kind !== 'all' && c.getAttribute('data-group') !== kind));
    LZ.$$('.lz-adm-chip[data-kind]').forEach(c => c.classList.toggle('on', c.getAttribute('data-kind') === kind));
  };
  function showTab(name, keepFocus) {
    if (!document.querySelector('.lz-adm-pane[data-pane="' + name + '"]')) name = 'overview';
    if (name !== tab || !keepFocus) focusIdx = keepFocus && name === tab ? focusIdx : 0;
    tab = name;
    LZ.$$('.lz-adm-pane').forEach(p => (p.hidden = p.getAttribute('data-pane') !== name));
    LZ.$$('.lz-adm-nav a').forEach(a => a.classList.toggle('on', a.getAttribute('data-tab') === name));
    if (onMod()) history.replaceState(history.state, '', '/mod' + (name === 'overview' ? '' : '?tab=' + name));
    applyKind();
    applyFocus(false);
  }
  LZ.on('modTab', el => {
    showTab(el.getAttribute('data-tab'));
    window.scrollTo(0, 0);
  });
  LZ.on('modKind', el => {
    kind = el.getAttribute('data-kind');
    focusIdx = 0;
    applyKind();
    applyFocus(false);
  });
  const wireFilters = app =>
    app.querySelectorAll('input[data-filter]').forEach(inp =>
      inp.addEventListener('input', () => {
        const q = inp.value.trim().toLowerCase();
        app.querySelectorAll('[data-rows="' + inp.getAttribute('data-filter') + '"] tr').forEach((tr, i) => {
          if (i) tr.hidden = !!q && !tr.textContent.toLowerCase().includes(q);
        });
      })
    );
  document.addEventListener('keydown', e => {
    if (!LZ.active || !onMod() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('.lz-modal, #options_handler')) return;
    if (/^[1-9]$/.test(e.key)) {
      const link = LZ.$$('.lz-adm-nav a')[+e.key - 1];
      if (link) link.click();
      return;
    }
    const cards = visibleCards();
    if (e.key === 'j' || e.key === 'k') {
      e.preventDefault();
      focusIdx += e.key === 'j' ? 1 : -1;
      applyFocus(true);
      return;
    }
    const b = cards[focusIdx] && cards[focusIdx].querySelector('[data-sc="' + e.key + '"]');
    if (b) {
      e.preventDefault();
      b.click();
    }
  });

  LZ.views.mod = async (app, params, ctx) => {
    document.title = 'Moderation - LibertyParty';
    const role = LZ.modRole();
    if (!role)
      return LZ.render(
        app,
        html`<div class="lz-adm-wrap lz-adm-narrow"><h2>${ic('lock')}Dashboard</h2><div class="lz-adm-empty">${ic('stop')}Staff only. You don't have access to this page.</div>
</div>`
      );
    const want = params.query && params.query.get('tab');
    if (want) tab = want;
    const draw = (d, extra) => {
      LZ.render(app, shell(d, role, extra));
      wireFilters(app);
      showTab(tab, true);
    };
    if (LZ.modPreview()) {
      const s = getSample();
      return draw(s, { settings: s.settings, banners: s.banners });
    }
    if (!app.querySelector('.lz-adm-wrap')) LZ.render(app, html`<div class="lz-adm-wrap"><h2>${ic('shield')}Dashboard</h2><div class="lz-adm-empty">Loading…</div></div>`);
    const admin = ADMIN.includes(role);
    const [d, st, bn] = await Promise.all([LZ.api.modDashboard(), admin ? LZ.api.modSettings() : null, admin ? LZ.api.modBanners() : null]);
    if (!ctx.alive()) return;
    if (!d.ok || !d.data) return LZ.render(app, html`<div class="lz-adm-wrap"><h2>${ic('shield')}Dashboard</h2><div class="lz-adm-empty">${ic('stop')}Couldn't load the dashboard: ${d.error || 'no data'}</div></div>`);
    draw(d.data, { settings: st && st.ok ? st.data : null, banners: bn && bn.ok && Array.isArray(bn.data) ? bn.data : [] });
  };
})();
