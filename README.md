# larpy.party

A browser extension that turns [larty.party](https://larty.party) into a classic vichan-style imageboard.
Works in Firefox and Chrome. Unofficial, not affiliated with larty.party.

<img width="500" alt="larpy-party" src="https://github.com/user-attachments/assets/00f48507-83eb-4072-9e1a-57dde4e38e39" />

## Signed by Mozilla

After 90 thrembillion years of [PENDING APPROVAL], the Firefox build is now signed by Mozilla. It installs in regular
Firefox like any other add-on: no `about:config` tweaks, no Developer Edition.

## Features

- Boards, catalog, threads with auto-update and quick reply
- Chat rooms, articles, profiles and notifications
- Moderator dashboard for staff
- 31 themes, forced anonymity and custom CSS

## Install

Download the latest build from [Releases](../../releases/latest). When a new version is out, larpy.party shows an
**Update** button: on Firefox it installs the update, on Chrome it opens the download page.

### Firefox

Click `larpy-party-<version>-firefox.xpi` on the [Releases](../../releases/latest) page and choose **Add** when Firefox
asks. That's it: updates install themselves from then on.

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

## License

MIT, see [LICENSE](LICENSE). vichan's stylesheets keep their own license; image credits are in [CREDITS.md](CREDITS.md).
