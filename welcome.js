// Setup page: Chrome's shortcut settings refuse Ctrl+Tab, but chrome://extensions' own console can set it.
const $ = (id) => document.getElementById(id);
const mac = (await chrome.runtime.getPlatformInfo()).os === 'mac';
const copyKey = mac ? 'Command+Shift+C' : 'Ctrl+Shift+C';
if (!mac) {
  $('console').textContent = 'Ctrl+Shift+J';
  $('copykey').textContent = 'Ctrl+Shift+C';
}

const snippet = `for (const [commandName, keybinding] of [['next', 'Ctrl+Tab'], ['prev', 'Ctrl+Shift+Tab'], ['copy-url', '${copyKey}']])
  await chrome.developerPrivate.updateExtensionCommand({ extensionId: '${chrome.runtime.id}', commandName, keybinding });`;
$('snippet').textContent = snippet;

$('open').onclick = () => chrome.tabs.create({ url: 'chrome://extensions' });
$('copy').onclick = async () => {
  await navigator.clipboard.writeText(snippet);
  $('copy').textContent = 'Copied';
};

async function check() {
  const keys = Object.fromEntries((await chrome.commands.getAll()).map((c) => [c.name, c.shortcut]));
  const done = !!(keys.next && keys.prev);
  $('status').className = done ? 'done' : '';
  $('status').textContent = done
    ? `All set: ${keys.next} and ${keys.prev} switch tabs${keys['copy-url'] ? `, ${keys['copy-url']} copies the address` : ''}. You can close this tab.`
    : 'Ctrl+Tab isn’t set up yet.';
}
check();
addEventListener('focus', check);
document.addEventListener('visibilitychange', check);
