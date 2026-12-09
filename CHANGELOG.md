# Changelog

## 0.5.12

- A phone layout, **MobileGQD**, on screens up to 600px wide. Pick it or **Classic** (vichan's desktop layout, as it is) in [options] → General → On phones. MobileGQD is the default:
  - A slim bar stays at the top: ☰ opens every link of your nav bar as a list (each board with its full name), then the name of the page you're on, search and [options]. A dot on ☰ means unread notifications.
  - The post form waits behind **+ Start a New Thread** / **+ Post a Reply**, so posts are on the first screen. Opened, it's one column with the boxes the width of the screen.
  - In threads, a floating **Reply** button opens quick reply.
  - Smaller thumbnails, slightly bigger post text and less indentation, so post text isn't squeezed into a thin column next to a picture.
  - Quick reply is as wide as the screen and can be dragged with a finger.
  - Links in post headers and reactions are easier to hit on touch screens, without anything moving.
  - The post menu's Copy, React and Mod open with a tap, below their item so they stay on the screen.
  - Chat rooms: the message box gets the room the name box used to take.
- On phones in either layout (held sideways too), [options] fills the screen with its tabs in a row along the top, and chat rooms fit above the browser's address bar. [options] and dialogs always open on top, even of a theme's pinned board list (with v8ch it covered the × on small screens).
- Fixed a blank strip under the message box in chat rooms.

- Expanded images now fit on your screen: no wider than the window (and inside their reply box), no taller than the window. Opened videos too. Ctrl-click or middle-click an image to see it full size in a new tab.
- Fixed an expanded image being covered by the post's next image, or by the post's text, in posts with several files.
- On board pages, an expanded image or video is no longer cut off at the "Thread too long" line: it pushes the rest of the thread down, and the cut moves back up when you shrink it again.
- Attaching files: **Add files…** now adds to a list instead of replacing it, so you can pick files from different folders. You can also drag files onto the post form or paste an image.
- Put attached images in the order you want: drag them, or use ◀ ▶. × removes one. A video always comes after the images (the site shows it last), and a post can have one video.

## 0.5.11

- New icon, now with laser eyes. In Firefox it's a vector, so it stays sharp at every size.

## 0.5.10

- Polls got a proper look: a box under the first post with one row per option. Click an option to vote; after voting, bars show how the votes are split and your pick is marked. **[show results]** lets you peek before voting.
- If you started a thread, you can now add a poll to it with **[Add a poll]** under your post (2–6 options, like on the site).
- Polls update on their own when the thread does, so new votes and newly added polls show up without reloading.
- Every board has a **Catalog** link under its title. There's also a **catalog** link for the nav bar, hidden at first: drag it in from [options] → Nav.
- Double-click a link in [options] → Nav to rename it.
- Catalog: a **Media only** toggle, a small gap between the boxes, and **Load more** to go past the first 200 threads. Hovering a box now uses your theme's colours.
- Board pages now go all the way back instead of stopping at page 20.
- Mises theme: the red from the crest as a second accent (post links, the post menu arrow, the reply banner and the post button).
- Fixed theme updates not showing until you switched to another theme and back.
- Fixed post text getting squeezed into a thin column next to an image or video.

## 0.5.9

- 0.5.8 was never released: it was an internal build, too powerful for the public. Everything below is new since 0.5.7.
- Fixed larty.party loading broken until you clicked the toolbar button: larpy.party now asks for access to the site once and stays off until you allow it.
- The "No." link on posts is now **№** and opens the post in its thread.
- New **[ mod ]** dashboard for moderators, with a side menu: Overview, Approval, Reports, Filters, Raid mode, Site, Users and Log. Keyboard shortcuts for working through the queues (j/k to move, a/r to approve or reject, d/x for reports). Staff also get a **Mod** entry in the post menu (delete and ban; admins can also pin and lock).
- Staff can also delete and ban from chat rooms, approve images in articles, and shift-click a reaction to see who reacted and remove it. Admins can also delete or feature articles.
- Pages are now built the way Mozilla recommends for add-ons. Nothing looks different.
- Now needs Firefox 140 or newer (Firefox for Android 142).

## 0.5.7

- New "Media Pending Approval" picture with a transparent background, so it fits every theme.

## 0.5.6

- Media waiting for moderator approval now shows the "Media Pending Approval" picture.

## 0.5.5

- Checks for updates every time the browser starts, so new versions show up right away.
- New **Check for updates** link in the toolbar popup.

## 0.5.4

- **Options → General → Timestamps:** show post times as a date or as "5 minutes ago".
- Media waiting for moderator approval now says "Media Pending Approval and it Never Ends".

## 0.5.3

- A **×** next to file pickers removes the file you picked.

## 0.5.2

- Update notice: when a new version is out, an **Update** button shows up on the site and in the toolbar popup.
- Fixed the **New Topic** button doing nothing.
- Buttons that fail now show an error instead of doing nothing.

## 0.5.1

- First release.
