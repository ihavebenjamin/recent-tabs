# Chrome Web Store listing

Text to paste into the Developer Dashboard. Not part of the extension.

## Store listing

**Name:** Recent Tabs (from the manifest)

**Summary:** from the manifest’s description.

**Category:** Productivity → Tools

**Description:**

> Switch tabs the way Arc does: by the order you used them, not the order they sit in the tab strip.
>
> • Hold Ctrl and press Tab to step through your five most recently used tabs, with a preview of each. Let go to switch.
> • A quick Ctrl+Tab flips between your last two tabs.
> • Shift+Tab steps back, Escape cancels, and you can click any card.
> • Cmd+Shift+C (Ctrl+Shift+C on Windows) copies the current tab’s address. Pin the extension for a copy button too.
>
> Chrome doesn’t let extensions claim Ctrl+Tab themselves, so a setup page walks you through turning it on. It takes about a minute, and removing the extension undoes it.
>
> Private by design: previews stay in memory on your computer and are cleared when Chrome quits. Nothing is collected or sent anywhere.
>
> Not affiliated with Arc or The Browser Company.

**Icon:** `icon128.png` · **Screenshot:** `store/screenshot.png` (1280×800)

## Privacy practices

**Single purpose:** Switch between your recently used tabs, and copy the current tab’s address.

**Permission justifications:**

- **tabs:** reads tab titles and addresses to list your recent tabs and to copy the current address.
- **storage:** keeps the order you visited tabs in, and their previews, in session memory only.
- **scripting:** adds the tab picker to tabs that were already open when the extension was installed.
- **favicon:** shows each tab’s icon in the picker.
- **offscreen:** copies to the clipboard, which a background service worker can’t do by itself.
- **clipboardWrite:** copies the tab’s address.
- **Host permission (all sites):** draws the picker on whatever page you’re on, and takes the preview picture of the visible tab.

**Remote code:** No.

**Data usage:** Previews are pictures of pages (website content), but they never leave the device. Check what the form counts as “collected”; if in doubt, declare Website content and say it stays on the device. Tick the three certifications.

**Privacy policy URL:** https://github.com/ihavebenjamin/recent-tabs/blob/main/PRIVACY.md
