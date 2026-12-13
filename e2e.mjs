// End-to-end check in a throwaway Chrome profile; only local pages load. Not loaded by Chrome. Run: node e2e.mjs [screenshot-folder]
// It can't press the real Ctrl+Tab (Chrome takes that key before any page sees it), so it fires the command directly.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const EXT = path.dirname(new URL(import.meta.url).pathname), SHOTS = process.argv[2];
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const puppeteer = createRequire((process.env.PUPPETEER_DIR || `${os.homedir()}/.npm/_npx/7d92d9a2d2ccc630/node_modules`) + '/')('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const colour = { a: '#ffd9c7', b: '#c9e7ff', c: '#d7f5d0', strict: '#eee', frame: '#fff3c4' };
const srv = http.createServer((q, r) => {
  const n = q.url.slice(1).split('?')[0];
  if (n === 'strict') r.setHeader('content-security-policy', "default-src 'none'; require-trusted-types-for 'script'");
  r.setHeader('content-type', 'text/html');
  r.end(`<title>Page ${n} with a rather long title</title><style>div{display:none}</style><body bgcolor="${colour[n] || '#fff'}"><h1>${n}</h1>${n === 'frame' ? '<iframe src="/a" width=400></iframe>' : ''}`);
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const SITE = `http://127.0.0.1:${srv.address().port}/`;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'recent-tabs-e2e-'));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, pipe: true, userDataDir: profile, enableExtensions: [EXT],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 2 }, args: ['--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
});
try {
  const sw = await (await browser.waitForTarget((t) => t.type() === 'service_worker')).worker();
  const command = (name) => sw.evaluate(async (name) => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    chrome.commands.onCommand.dispatch(name, tab);
  }, name);
  const active = () => sw.evaluate(async () => new URL((await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].url).pathname.slice(1));
  const show = async (p) => { await p.bringToFront(); await sleep(1300); }; // long enough for its preview to be taken
  const drawn = (p) => p.evaluate(() => !!document.querySelector('html > [popover]:popover-open'));
  const expect = async (want, why) => { await sleep(250); assert.equal(await active(), want, why); console.log('ok  ', why); };
  // Before any page of ours: opening the setup page can take over a blank tab.
  const welcome = await (await browser.waitForTarget((t) => t.url().endsWith('/welcome.html'))).page();
  const pages = {};
  const start = await browser.newPage();
  for (const n of ['a', 'b', 'c']) { pages[n] = await browser.newPage(); await pages[n].goto(SITE + n); await show(pages[n]); }
  await sw.evaluate((url) => chrome.tabs.create({ url, active: false }), SITE + 'unseen');
  await sleep(500);

  // Shortcut: the setup page opened on install, and its snippet really binds the keys.
  const status = () => welcome.$eval('#status', (e) => e.textContent);
  assert.match(await status(), /isn’t set up/); console.log('ok   setup page opens on install');
  const ext = await browser.newPage();
  await ext.goto('chrome://extensions');
  await ext.evaluate(`(async () => { ${await welcome.$eval('#snippet', (e) => e.textContent)} })()`);
  const keys = await sw.evaluate(async () => Object.fromEntries((await chrome.commands.getAll()).map((c) => [c.name, c.shortcut])));
  assert.deepEqual(keys, { next: '⌃⇥', prev: '⌃⇧⇥', 'copy-url': '⇧⌘C', _execute_action: '' }); console.log('ok   setup snippet binds', Object.values(keys).filter(Boolean).join(', '));
  await ext.close(); await welcome.bringToFront(); await sleep(300);
  assert.match(await status(), /^All set/); console.log('ok   setup page sees it:', await status());
  if (SHOTS) await welcome.screenshot({ path: `${SHOTS}/welcome.png`, fullPage: true });
  await welcome.close();

  // Order is now c, b, a.
  await show(pages.a); await show(pages.b); await show(pages.c);
  await command('next'); await expect('b', 'quick tap goes to the last tab');
  await command('next'); await expect('c', 'and back again');

  const hold = async (p) => { await p.keyboard.down('Control'); await sleep(120); };
  await hold(pages.c); await command('next'); await sleep(400);
  assert.ok(await drawn(pages.c), 'picker is on screen');
  assert.ok(await pages.c.evaluate(() => document.querySelector('[popover]').offsetWidth >= 5 * 182 + 30), 'five full-width cards');
  await expect('c', 'nothing switches while Ctrl is held');
  if (SHOTS) await pages.c.screenshot({ path: `${SHOTS}/picker.png` });
  await command('next'); await sleep(200); await pages.c.keyboard.up('Control');
  await expect('a', 'two presses then release goes to the third tab, skipping one opened in the background');
  assert.ok(!(await drawn(pages.c)), 'picker is gone');

  await hold(pages.a); await command('next'); await sleep(200); await command('prev'); await sleep(200); await pages.a.keyboard.up('Control');
  await expect('a', 'Shift goes back, and landing on the same tab stays put');

  await hold(pages.a); await command('next'); await sleep(300); await pages.a.keyboard.press('Escape'); await pages.a.keyboard.up('Control');
  await expect('a', 'Escape cancels');

  // Ctrl+click is a right-click on a Mac. Tab has b's neighbour selected, so only the click can lead to b.
  await pages.a.evaluate(() => { window.menus = 0; addEventListener('contextmenu', (e) => setTimeout(() => { if (!e.defaultPrevented) window.menus++; })); });
  await hold(pages.a); await command('next'); await sleep(300);
  if (SHOTS) { await pages.a.mouse.move(800, 450); await pages.a.screenshot({ path: `${SHOTS}/hover.png` }); }
  await pages.a.mouse.click(800, 450); await sleep(200);
  const clicked = await active(); await pages.a.keyboard.up('Control');
  assert.equal(clicked, 'b', 'clicking a card opens it'); assert.equal(await pages.a.evaluate(() => window.menus), 0, 'clicking opened a right-click menu');
  console.log('ok   clicking a card opens it, with no right-click menu');

  // A preview falls due 0.7s after arriving on a tab. Have the picker up at that moment: it must not end up in the preview.
  await show(pages.b); await show(pages.a); await pages.b.bringToFront(); await sleep(50);
  await hold(pages.b); await command('next'); await sleep(1500); assert.ok(await drawn(pages.b));
  const odd = await sw.evaluate(async () => {
    const [{ id }] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const img = await createImageBitmap(await (await fetch((await chrome.storage.session.get(`thumb${id}`))[`thumb${id}`])).blob());
    const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d'); ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(60, 40, img.width - 60, img.height - 40).data].filter((v, n) => n % 4 < 3 && Math.abs(v - [0xc9, 0xe7, 0xff][n % 4]) > 12).length; // clear of the heading, all one colour
  });
  assert.equal(odd, 0, 'preview shows the picker'); console.log('ok   previews never show the picker');
  await pages.b.keyboard.press('Escape'); await pages.b.keyboard.up('Control'); await sleep(200);

  // Copy the URL. Headless Chrome has its own clipboard, so this leaves the Mac's alone.
  await browser.defaultBrowserContext().overridePermissions(SITE.slice(0, -1), ['clipboard-read']);
  await show(pages.b); await command('copy-url'); await sleep(600);
  assert.equal(await pages.b.evaluate(() => navigator.clipboard.readText()), SITE + 'b'); assert.ok(await drawn(pages.b), 'toast');

  await sleep(1500); assert.ok(!(await drawn(pages.b)), 'toast goes away'); console.log('ok   copies the URL and says so');
  await show(start); await start.goto('chrome://version'); await show(start); await command('copy-url'); await sleep(600); await show(pages.b);
  assert.equal(await pages.b.evaluate(() => navigator.clipboard.readText()), 'chrome://version/'); console.log('ok   copies on a Chrome page too');
  await sw.evaluate(async () => chrome.action.onClicked.dispatch((await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0])); await sleep(600);
  assert.equal(await pages.b.evaluate(() => navigator.clipboard.readText()), SITE + 'b'); console.log('ok   the link button copies');

  // Strict security policy, and focus inside a frame.
  pages.strict = await browser.newPage(); await pages.strict.goto(SITE + 'strict'); await show(pages.strict);
  await hold(pages.strict); await command('next'); await sleep(400);
  assert.ok(await drawn(pages.strict)); console.log('ok   draws on a page with a strict security policy');
  if (SHOTS) await pages.strict.screenshot({ path: `${SHOTS}/strict.png` });
  await pages.strict.keyboard.up('Control'); await sleep(200);

  pages.frame = await browser.newPage(); await pages.frame.goto(SITE + 'frame'); await show(pages.frame); await show(pages.b); await show(pages.frame);
  await pages.frame.mouse.click(100, 200);
  await hold(pages.frame); await command('next'); await sleep(400);
  assert.ok(await drawn(pages.frame), 'picker shows when focus is in a frame');
  await pages.frame.keyboard.up('Control'); await expect('b', 'works with focus inside a frame');

  // Chrome's own page: no picker, straight to the last tab.
  await show(start); await start.goto('chrome://version'); await show(start);
  await command('next'); await expect('b', 'from a Chrome page, goes straight to the last tab');

  if (SHOTS) {
    await pages.b.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await hold(pages.b); await command('next'); await sleep(400); await pages.b.screenshot({ path: `${SHOTS}/dark.png` }); await pages.b.keyboard.up('Control');
  }
  console.log('all passed');
} finally {
  await browser.close(); srv.close(); fs.rmSync(profile, { recursive: true, force: true });
}
