chrome.runtime.onMessage.addListener((m, _sender, reply) => {
  if (!m.copy) return; // Ctrl news from a tab, not for us
  const box = document.querySelector('textarea');
  box.value = m.copy;
  box.select();
  reply(document.execCommand('copy'));
});
