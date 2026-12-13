// Knows which tabs you visited and what they looked like. Both live in session storage: memory only, gone when Chrome quits.
const MAX = 5, W = 316, H = 210; // preview size, 2x for Retina

const dataUrl = async (blob) => `data:${blob.type};base64,${new Uint8Array(await blob.arrayBuffer()).toBase64()}`;

async function snap({ id, windowId }) {
  try {
    const since = Date.now();
    const shot = await chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 60 });
    const [active] = await chrome.tabs.query({ active: true, windowId });
    if (active?.id !== id) return; // you switched mid-capture, so this is a picture of some other tab
    if (await chrome.tabs.sendMessage(id, { since }, { frameId: 0 }).catch(() => false)) return; // our own picker is in the shot
    const img = await createImageBitmap(await (await fetch(shot)).blob());
    const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d');
    const s = Math.max(W / img.width, H / img.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, img.width * s, img.height * s); // top left corner, as Arc does
    await chrome.storage.session.set({ [`thumb${id}`]: await dataUrl(await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 })) });
  } catch {} // Chrome's own pages can't be captured, and captures are limited to two a second: keep the old preview
}

async function recent(windowId) {
  const tabs = await chrome.tabs.query({ windowId });
  const seen = await chrome.storage.session.get(tabs.map((t) => `seen${t.id}`));
  const at = (t) => seen[`seen${t.id}`] || 0; // not lastAccessed alone: that counts background tabs you never looked at
  return tabs.sort((a, b) => b.active - a.active || at(b) - at(a) || b.lastAccessed - a.lastAccessed).slice(0, MAX);
}

async function cards(tabs) {
  const thumbs = await chrome.storage.session.get(tabs.map((t) => `thumb${t.id}`));
  return Promise.all(tabs.map(async ({ id, title, url }) => ({
    id, title, thumb: thumbs[`thumb${id}`],
    icon: await fetch(chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`)).then((r) => r.blob()).then(dataUrl).catch(() => ''),
  })));
}

const go = (id) => chrome.tabs.update(id, { active: true }).catch(() => {});

async function copyUrl(tab) {
  // A service worker can't touch the clipboard, so a hidden page does it. Unlike a script in the tab, that works on every page.
  await chrome.offscreen.createDocument({ url: 'copy.html', reasons: ['CLIPBOARD'], justification: "Copies the tab's URL" });
  try {
    if (await chrome.runtime.sendMessage({ copy: tab.url })) chrome.tabs.sendMessage(tab.id, { toast: 'Copied URL' }, { frameId: 0 }).catch(() => {});
  } finally {
    await chrome.offscreen.closeDocument();
  }
}

chrome.action.onClicked.addListener(copyUrl);

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (!tab) return;
  if (command === 'copy-url') return copyUrl(tab);
  const step = command === 'next' ? 1 : -1;
  const tabs = await recent(tab.windowId);
  if (tabs.length < 2) return;
  const shown = await chrome.tabs.sendMessage(tab.id, { step, tabs: await cards(tabs) }, { frameId: 0 }).catch(() => false);
  if (!shown) go(tabs.at(step).id); // new tab page, settings, Web Store: Chrome lets nothing draw there, so just switch
});

chrome.runtime.onMessage.addListener((m, { tab, frameId }) => {
  if (m.go) return void go(m.go);
  if (m.ctrl) snap(tab); // Ctrl just went down: refresh this tab's preview before the switcher covers it
  if (frameId) chrome.tabs.sendMessage(tab.id, m, { frameId: 0 }).catch(() => {}); // typed inside a frame: tell the page
});

chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
  chrome.storage.session.set({ [`seen${tabId}`]: Date.now() });
  setTimeout(snap, 700, { id: tabId, windowId });
});
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (change.status === 'complete' && tab.active) setTimeout(snap, 700, tab);
});
chrome.tabs.onRemoved.addListener((id) => chrome.storage.session.remove([`seen${id}`, `thumb${id}`]));

chrome.runtime.onInstalled.addListener(async ({ reason }) => { // so tabs that are already open work without a reload
  if (reason === 'chrome_update') return; // Chrome restarted, so every page gets content.js anyway
  if (reason === 'install') chrome.runtime.openOptionsPage(); // the setup page: Ctrl+Tab has to be set by hand
  for (const { id } of await chrome.tabs.query({}))
    chrome.scripting.executeScript({ target: { tabId: id, allFrames: true }, files: ['content.js'] }).catch(() => {});
});
