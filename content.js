// Watches Ctrl in every frame, and draws the switcher in the page's top frame.
(() => {
  const isTop = window === window.top;
  let ctrl = false, tabs, i, open = false, host, cards, timer, showing = 0, hidAt = 0;

  const send = (m) => chrome.runtime?.id && chrome.runtime.sendMessage(m).catch(() => {}); // no id: the extension was reloaded

  function close() {
    open = false;
    clearTimeout(timer);
    if (host) hide(host);
    host = null;
  }
  function pick() {
    const { id } = tabs[i];
    close();
    if (id !== tabs[0].id) send({ go: id });
  }
  function setCtrl(down) {
    ctrl = down;
    if (!down && open) pick();
  }
  const highlight = () => cards?.forEach((c, n) => c.classList.toggle('on', n === i));

  for (const type of ['keydown', 'keyup']) addEventListener(type, (e) => {
    if (!e.isTrusted) return;
    if (e.key === 'Control' && !e.repeat) {
      if (isTop) setCtrl(type === 'keydown');
      send({ ctrl: type === 'keydown' });
    } else if (e.key === 'Escape' && open) {
      close();
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  if (!isTop) return;

  // If Chrome swallowed the Ctrl release (focus was in the address bar), the next mouse move gives it away.
  addEventListener('pointermove', (e) => { if (open && !e.ctrlKey) setCtrl(false); }, true);
  addEventListener('blur', close);

  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if ('ctrl' in m) return void setCtrl(m.ctrl);
    if (m.since) return void reply(showing > 0 || hidAt + 100 > m.since); // was anything of ours on screen? (100ms: the screen lags a little)
    if (!(document.documentElement instanceof HTMLElement)) return; // XML or SVG: the background switches without the picker
    if (m.toast) return void toast(m.toast);
    reply(true);
    if (open) {
      i = (i + m.step + tabs.length) % tabs.length;
      return highlight();
    }
    tabs = m.tabs;
    i = m.step > 0 ? 1 : tabs.length - 1;
    if (!ctrl) return pick(); // a quick tap: Ctrl is already up
    open = true;
    timer = setTimeout(draw, 100); // so a quick tap doesn't flash the picker
  });

  function panel(css) {
    const box = document.createElement('div');
    box.popover = 'manual'; // the top layer, above anything the page draws
    const root = box.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet(); // unlike a <style> tag, not subject to the page's security policy
    sheet.replaceSync(CSS + css);
    root.adoptedStyleSheets = [sheet];
    document.documentElement.append(box);
    box.showPopover();
    showing++;
    return [box, root];
  }
  function hide(box) {
    box.remove();
    showing--;
    hidAt = Date.now();
  }

  function toast(text) {
    const [box, root] = panel(TOAST);
    box.role = 'status'; // screen readers announce it
    root.append(text);
    setTimeout(hide, 1500, box);
  }

  function draw() {
    let root;
    [host, root] = panel('');
    const el = (tag, cls, parent) => {
      const n = document.createElement(tag);
      n.className = cls;
      parent.append(n);
      return n;
    };
    cards = tabs.map((t, n) => {
      const card = el('div', 'card', root);
      const pic = el('img', t.thumb ? 'thumb' : 'thumb blank', card);
      pic.src = t.thumb || t.icon;
      const line = el('div', 'line', card);
      el('img', 'icon', line).src = t.icon;
      el('span', 'title', line).textContent = t.title;
      card.addEventListener('pointerdown', (e) => { i = n; highlight(); e.preventDefault(); }); // keeps focus where it was
      card.addEventListener('pointerup', (e) => { if (e.isTrusted && open) { i = n; pick(); } });
      return card;
    });
    // Ctrl+click is a right-click on a Mac, and its menu comes between press and release: so pick on release, while this can still block it.
    root.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    highlight();
  }

  const CSS = `
    :host {
      all: initial !important; position: fixed !important; inset: 0 !important; margin: auto !important;
      width: fit-content !important; height: fit-content !important; max-width: 96vw !important; box-sizing: border-box !important;
      display: flex !important; padding: 15px !important; border-radius: 22px !important; overflow: hidden !important;
      color-scheme: light dark !important; background: light-dark(#f5f5f5, #2b2b2e) !important;
      border: .5px solid light-dark(rgb(0 0 0 / .35), rgb(255 255 255 / .25)) !important;
      box-shadow: 0 20px 60px 10px rgb(0 0 0 / .3) !important;
    }
    .card { flex: 0 1 auto; width: 182px; min-width: 0; box-sizing: border-box; padding: 12px; border-radius: 8px; color: light-dark(#333, #ddd); cursor: pointer; }
    .card:hover { background: light-dark(rgb(0 0 0 / .07), rgb(255 255 255 / .1)); }
    .card.on { background: light-dark(#bcbdff, #5658c9); color: light-dark(#000, #fff); }
    .thumb { display: block; width: 100%; height: 105px; border-radius: 6px; object-fit: cover; object-position: top; background: light-dark(#fff, #444); box-shadow: 0 2px 10px rgb(0 0 0 / .28); }
    .blank { object-fit: none; object-position: center; }
    .line { display: flex; align-items: center; gap: 8px; margin: 12px 2px 0; }
    .icon { width: 16px; height: 16px; flex: none; }
    .title { font: 500 14px/18px -apple-system, system-ui, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  `;
  const TOAST = `
    :host { inset: 16px 16px auto auto !important; margin: 0 !important; padding: 10px 18px !important; color: light-dark(#000, #fff) !important; font: 500 14px/20px -apple-system, system-ui, sans-serif !important; }
  `;
})();
