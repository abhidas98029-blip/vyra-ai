(() => {
  fetch('/api/public-config').then(r => r.ok ? r.json() : null).then(config => {
    if (!config?.public_mode) return;
    document.querySelectorAll('a[href="/creations"]').forEach(link => {
      link.href = '/tools'; link.textContent = 'Creative tools';
    });
    document.querySelectorAll('.mode-pill').forEach(el => { el.textContent = 'PUBLIC PREVIEW'; });
  }).catch(() => {});
})();
