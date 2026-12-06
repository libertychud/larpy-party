// [articles], article pages, user profiles, saved posts and fallbacks, in vichan's boxes (div.ban) and post styles.
(() => {
  const LZ = self.LZ;
  const { html } = LZ;
  const header = (title, sub) => html`<header><h1>${title}</h1><div class="subtitle">${sub || ''}</div></header>`;

  LZ.views.articles = async (app, params, ctx) => {
    document.title = 'Articles - LibertyParty';
    LZ.render(
      app,
      html`${header('Articles', html`Essays and news from LibertyParty. <a href="/articles/new">[Write an article]</a>`)}<div id="arts"><p class="unimportant" style="text-align:center">Loading…</p></div>`
    );
    const r = await LZ.api.articles();
    if (!ctx.alive()) return;
    const box = document.getElementById('arts');
    if (!r.ok) return LZ.failed(box, r);
    const list = Array.isArray(r.data) ? r.data : [];
    const feat = list.filter(a => a.is_featured);
    const row = a =>
      html`<p>${LZ.day(a.created_at)}: <a href="/article/${a.id}"><b>${a.title}</b></a> <span class="unimportant">by ${a.author_name || 'Anonymous'}${a.category ? ' · ' + a.category : ''}</span></p>`;
    LZ.render(
      box,
      html`${feat.length ? html`<div class="ban"><h2>Featured</h2>${feat.map(row)}</div>` : ''}<div class="ban"><h2>All articles (${list.length})</h2>${list.length ? list.map(row) : html`<p>No articles yet.</p>`}</div>`
    );
  };

  LZ.views.article = async (app, { id }, ctx) => {
    LZ.loading(app);
    const r = await LZ.api.article(id);
    if (!ctx.alive()) return;
    if (!r.ok) return LZ.failed(app, r);
    const { article: a, comments = [], reactions = {} } = r.data;
    document.title = a.title + ' - LibertyParty';
    const waiting = a.media_path && a.media_approved === 0;
    const m = a.media_path && (!waiting || LZ.modRole()) ? LZ.upload(a.media_path) : null;
    LZ.render(
      app,
      html`${header('Articles', '')}
      <div class="banner">Reading an article <a class="unimportant" href="/articles">[Return]</a></div>
      <div class="ban lz-article"><h2>${a.title}</h2>
        <p class="intro">by <span class="name">${a.author_name || 'Anonymous'}</span> ${LZ.vtime(a.created_at)}${a.category ? html` <span class="unimportant">[${a.category}]</span>` : ''}${['owner', 'admin'].includes(LZ.modRole()) ? html` <span class="unimportant">[<a href="#" data-lz="artFeature" data-id="${a.id}">${a.is_featured ? 'unfeature' : 'feature'}</a> / <a href="#" data-lz="artDel" data-id="${a.id}">delete</a>]</span>` : ''}</p>
        <div class="lz-art">${m ? (a.media_type === 'video' ? html`<video class="post-image" controls src="${m}"></video>` : html`<img class="post-image lz-zoom" src="${m}" alt="">`) : a.media_path ? LZ.pendingMedia() : ''}${m && waiting ? html`<p class="unimportant">Media waiting for approval: [<a href="#" data-lz="mod" data-do="approve-article-media" data-id="${a.id}">approve</a> / <a href="#" data-lz="mod" data-do="reject-article-media" data-id="${a.id}">reject</a>]</p>` : ''}<div class="lz-md">${LZ.markdown(a.content)}</div><br class="clear"></div>
      </div><hr>
      <div class="thread lz-comments">${comments.length ? comments.map(c => LZ.postHTML(c, { reactions })) : html`<p class="unimportant">No comments yet.</p>`}<br class="clear"></div><hr>
      ${
        LZ.user
          ? html`<form name="post" data-lz-submit="comment" data-article="${a.id}"><table>
          <tr><th>Name</th><td><span class="name">${LZ.user.nickname || LZ.user.username}</span></td></tr>
          <tr><th>Comment</th><td><textarea name="content" rows="5" cols="35" required></textarea></td></tr>
          <tr><th></th><td><input type="submit" value="Post comment"></td></tr></table></form>`
          : html`<p style="text-align:center">[<a href="#" data-lz="login">Log in</a>] to comment.</p>`
      }`
    );
  };
  LZ.onSubmit('comment', async f => {
    if (LZ.result(await LZ.api.comment(f.getAttribute('data-article'), f.content.value), 'Comment posted.')) LZ.refresh();
  });

  const withContext = p =>
    html`<div class="lz-ctx"><a href="/thread/${p.parent_id || p.id}#p${p.id}">&gt;&gt;&gt;/thread/${p.parent_id || p.id}${p.title ? ' - ' + p.title : ''}</a></div>${LZ.postHTML(p)}`;

  LZ.views.profile = async (app, { name }, ctx) => {
    LZ.loading(app);
    const r = await LZ.api.user(name);
    if (!ctx.alive()) return;
    if (!r.ok) return LZ.failed(app, r);
    const u = r.data,
      me = LZ.user && LZ.user.id === u.id;
    document.title = u.nickname + ' - LibertyParty';
    LZ.render(
      app,
      html`${header(u.nickname, u.role && u.role !== 'user' ? u.role : '')}
      <div class="ban lz-profile"><h2>Profile</h2>
        ${u.avatar_path && u.avatar_approved !== 0 ? html`<img class="post-image" src="${LZ.upload(u.avatar_path)}" alt="">` : u.avatar_path ? LZ.pendingMedia() : ''}
        <p>Name: <span class="name">${u.nickname}</span>${u.is_banned ? html` <span class="public_ban" style="display:inline">(banned)</span>` : ''}</p>
        <p>Joined: ${LZ.vdate(u.joined_at)}</p>
        ${u.bio ? html`<p>${LZ.formatText(LZ.decode(u.bio))}</p>` : ''}
        ${me ? html`<p>[<a href="#" data-lz="editProfile">Edit profile</a>]</p>` : ''}
        ${LZ.user && !me ? html`<p>[<a href="#" data-lz="follow" data-user="${u.nickname}">${u.is_following ? 'unfollow' : 'follow'}</a>] [<a href="#" data-lz="ignore" data-user="${u.nickname}">${u.is_ignored ? 'unignore' : 'ignore'}</a>]</p>` : ''}
        <br class="clear">
      </div><hr>
      <div class="thread">${(u.recent_posts || []).map(p => withContext({ ...p, nickname: u.nickname, role: u.role }))}<br class="clear"></div>`
    );
  };
  // ---------- Edit your own profile (vichan-style form in a dialog) ----------
  let editing = null;
  // name, bio and picture forms: used by the [Edit profile] box and the /account page
  const profileForms = u => html`
      <form data-lz-submit="profName"><table>
        <tr><th>Name</th><td><input type="text" name="nick" value="${u.nickname || ''}" maxlength="35" required> <input type="submit" value="Change name"></td></tr>
      </table></form>
      <form data-lz-submit="profBio"><table>
        <tr><th>Bio</th><td><textarea name="bio" rows="5" cols="40" maxlength="2000">${LZ.decode(u.bio || '')}</textarea><br><input type="submit" value="Save bio"></td></tr>
      </table></form>
      <form data-lz-submit="profAvatar"><table>
        <tr><th>Picture</th><td>${u.avatar_path && u.avatar_approved !== 0 ? html`<img src="${LZ.upload(u.avatar_path)}" alt="" style="max-width:80px;max-height:80px;display:block;margin-bottom:4px">` : ''}<input type="file" name="image" accept="image/*" required><a href="#" class="lz-file-clear" data-lz="fileClear" title="Remove file" hidden>×</a> <input type="submit" value="Upload"><br><span class="unimportant">New pictures need moderator approval.</span></td></tr>
      </table></form>`;
  LZ.on('editProfile', async () => {
    if (!LZ.user) return LZ.actions.login();
    const r = await LZ.api.user(LZ.user.nickname || LZ.user.username);
    const u = r.ok && r.data ? r.data : LZ.user;
    editing = u;
    LZ.panel('profile-edit', 'Edit profile', profileForms(u));
  });
  LZ.onSubmit('profName', async f => {
    const n = f.nick.value.trim();
    if (!n || !editing) return;
    if (n === editing.nickname) return LZ.toast("That's already your name.");
    if (LZ.result(await LZ.api.changeNickname(n), 'Name changed.')) {
      await LZ.loadMe();
      LZ.rerenderNav();
      LZ.closePanels();
      if (location.pathname.startsWith('/account')) LZ.refresh();
      else LZ.go('/u/' + encodeURIComponent(n));
    }
  });
  LZ.onSubmit('profBio', async f => {
    if (LZ.result(await LZ.api.updateBio(f.bio.value), 'Profile saved.')) {
      LZ.closePanels();
      LZ.refresh();
    }
  });
  LZ.onSubmit('profAvatar', async f => {
    const file = f.image.files && f.image.files[0];
    if (!file) return;
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    const ok = LZ.result(await LZ.api.uploadAvatar(file), 'Picture uploaded. ' + LZ.PENDING_MEDIA + '.');
    btn.disabled = false;
    if (ok) LZ.closePanels();
  });
  LZ.on('follow', async el => {
    if (LZ.result(await LZ.api.follow(el.getAttribute('data-user')), 'Updated.')) LZ.refresh();
  });
  LZ.on('ignore', async el => {
    if (LZ.result(await LZ.api.ignore(el.getAttribute('data-user')), 'Updated.')) LZ.refresh();
  });

  LZ.views.saved = async (app, params, ctx) => {
    document.title = 'Saved posts - LibertyParty';
    if (!LZ.user)
      return LZ.render(
        app,
        html`${header('Saved posts', '')}<p style="text-align:center">[<a href="#" data-lz="login">Log in</a>] to see saved posts.</p>`
      );
    LZ.loading(app);
    const r = await LZ.api.bookmarks();
    if (!ctx.alive()) return;
    if (!r.ok) return LZ.failed(app, r);
    const items = Array.isArray(r.data) ? r.data : (r.data && (r.data.posts || r.data.bookmarks)) || [];
    LZ.render(
      app,
      html`${header('Saved posts', '')}<hr><div class="thread">${items.length ? items.map(withContext) : html`<p style="text-align:center">Nothing saved yet.</p>`}<br class="clear"></div>`
    );
  };

  // ---------- /account: account settings ----------
  LZ.views.account = async (app, params, ctx) => {
    document.title = 'Account - LibertyParty';
    const head = html`<header><h1>Account</h1><div class="subtitle">Your LibertyParty account</div></header>`;
    if (!LZ.user)
      return LZ.render(
        app,
        html`${head}<div class="lz-account"><p>[<a href="#" data-lz="login">Log in</a>] to change your account settings.</p></div>`
      );
    LZ.loading(app);
    const r = await LZ.api.user(LZ.user.nickname || LZ.user.username);
    if (!ctx.alive()) return;
    const u = r.ok && r.data ? r.data : LZ.user;
    editing = u;
    const me = u.nickname || u.username || '';
    LZ.render(
      app,
      html`${head}<div class="lz-account">${profileForms(u)}
      <p class="unimportant">Logged in as <b>${LZ.user.username || me}</b>. [<a href="/u/${encodeURIComponent(me)}">Your profile</a>] [<a href="#" data-lz="logout">Log out</a>]</p></div>`
    );
  };

  LZ.views.unsupported = app =>
    LZ.render(
      app,
      html`${header('Not here yet', '')}<div class="ban"><h2>Original site only</h2>
    <p>The article editor isn't rebuilt in larpy.party yet.</p>
    <p><input type="button" value="Use the original site" data-lz="useOriginal"></p></div>`
    );
  LZ.views.notFound = app =>
    LZ.render(app, html`${header('404 Not Found', '')}<p style="text-align:center">Nothing here. <a href="/">[Return]</a></p>`);
})();
