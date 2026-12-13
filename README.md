![Recent Tabs: switch tabs in the order you used them, with previews](store/promo-marquee.png)

A Chrome extension for people who miss Arc’s tab switcher. Not affiliated with Arc or The Browser Company.

![Holding Ctrl and pressing Tab to pick a recent tab, then copying a tab's address](store/demo.gif)

- **Ctrl+Tab** moves through your five most recently used tabs in the window, with previews. Hold Ctrl and press Tab to move, then let go to switch. Shift goes back, Escape cancels and clicking a card picks it.
- **⌘⇧C** (Ctrl+Shift+C on Windows) copies the tab’s address. So does the extension’s toolbar button, if you pin it.

## Install

1. On this page, click **Code → Download ZIP** and unzip it somewhere you’ll keep it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder.
4. A setup page opens. Follow it to turn on Ctrl+Tab: Chrome’s own shortcut settings won’t accept that key, so it takes one pasted line. You can open the page again from the extension’s **Options**.

## Good to know

- Chrome lets no extension draw on its own pages (new tab, settings, Web Store). There, Ctrl+Tab goes straight to your last tab.
- ⌘⇧C replaces Chrome’s Inspect shortcut. On a Mac, Inspect is still on ⌥⌘C.
- Previews stay in memory and are gone when Chrome quits. Nothing leaves your computer: see [PRIVACY.md](PRIVACY.md).
- Removing the extension puts your keys back to normal.

## Develop

`node e2e.mjs` runs the end-to-end test in a throwaway Chrome profile. It needs `puppeteer-core`; set `PUPPETEER_DIR` to a folder that has it in `node_modules`.

To make the Web Store ZIP:

```sh
mkdir -p dist && zip -j dist/recent-tabs.zip manifest.json *.js *.html *.png
```
