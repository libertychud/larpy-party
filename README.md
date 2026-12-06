# larpy.party

A browser extension that turns [larty.party](https://larty.party) into a classic vichan-style imageboard.
Works in Firefox and Chrome. Unofficial, not affiliated with larty.party.

## Features

- Boards, catalog, threads with auto-update and quick reply
- Chat rooms, articles, profiles and notifications
- Moderator dashboard for staff
- 31 themes, forced anonymity and custom CSS
- Switch back to the original site anytime from the toolbar button

## Install

Download the latest build from [Releases](../../releases/latest). When a new version is out, larpy.party shows an
**Update** button: on Firefox it installs the update, on Chrome it opens the download page.

### Firefox

Firefox only installs signed add-ons unless you turn that check off. The setting works in **Firefox Developer Edition,
Nightly and ESR**; regular Firefox ignores it.

1. Open `about:config`, search for `xpinstall.signatures.required` and set it to `false`.
2. Download `larpy-party-<version>-firefox.xpi`.
3. Open `about:addons`, click the gear icon → **Install Add-on From File…** and pick the `.xpi`.

On regular Firefox you can still try it out: open `about:debugging#/runtime/this-firefox`, click
**Load Temporary Add-on** and pick `manifest.json` from this repo. It's removed when Firefox restarts.

### Chrome

1. Download `larpy-party-<version>-chrome.zip` and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

## Building the themes

`vendor/vichan/` is generated from a vichan checkout:

```sh
git clone --depth 1 https://github.com/vichan-devel/vichan
node tools/build-vichan.cjs path/to/vichan
```

## Mod dashboard preview

Staff see **[ mod ]** in the nav. To try the dashboard without a staff account, make a preview build:

```sh
node tools/build-mod-preview.cjs
```

It writes `web-ext-artifacts/larpy-party-<version>-modpreview.xpi`, an unsigned build to load from `about:debugging`.
The dashboard opens for any account and uses the real API; if the server won't hand it over, it shows sample data.
The server still decides what each account may do. Release builds never include this.

## License

MIT, see [LICENSE](LICENSE). vichan's stylesheets keep their own license; image credits are in [CREDITS.md](CREDITS.md).
