// Keep direct page navigation from restoring an old scroll offset beneath the sticky mobile header.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) {
  window.scrollTo(0, 0);
  window.addEventListener('pageshow', () => window.scrollTo(0, 0), { once: true });
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
