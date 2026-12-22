// Keep direct page navigation from restoring an old scroll offset beneath the sticky mobile header.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) {
  window.scrollTo(0, 0);
  window.addEventListener('pageshow', () => window.scrollTo(0, 0), { once: true });
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// A small Spotlight-style route switcher; it only navigates and never stores searches.
const header = document.querySelector('.site-header');
if (header) {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'quick-jump-trigger';
  const platform = navigator.userAgentData?.platform || navigator.platform || '';
  const shortcutLabel = /Mac|iPhone|iPad/i.test(platform) ? '⌘ K' : 'Ctrl K';
  trigger.setAttribute('aria-label', `Quick jump to a page. Keyboard shortcut ${shortcutLabel}.`);
  trigger.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.innerHTML = `<span aria-hidden="true">⌕</span><span>Quick jump</span><kbd>${shortcutLabel}</kbd>`;
  const nav = header.querySelector('.site-nav');
  if (nav) nav.append(trigger);
  else header.insertBefore(trigger, header.querySelector('.header-link'));

  const palette = document.createElement('dialog');
  palette.id = 'quick-jump-dialog';
  trigger.setAttribute('aria-controls', palette.id);
  palette.className = 'quick-jump-dialog';
  palette.setAttribute('aria-labelledby', 'quick-jump-title');
  palette.innerHTML = `
    <div class="quick-jump-head"><div><span class="quick-jump-overline">TUPPERLABS · QUICK SWITCH</span><h2 id="quick-jump-title">Where to?</h2></div><button class="quick-jump-close" type="button" aria-label="Close quick jump">Esc</button></div>
    <label class="quick-jump-search"><span aria-hidden="true">⌕</span><input id="quick-jump-input" type="search" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="quick-jump-results" placeholder="Search the lab…" autocomplete="off" aria-label="Search pages"/><kbd>↑ ↓</kbd></label>
    <nav id="quick-jump-results" class="quick-jump-results" aria-label="Pages" role="listbox">
      <a role="option" href="/" data-search="home start landing"><span class="quick-result-icon">T</span><span><b>Home</b><small>The TupperLabs starting point</small></span><kbd>↵</kbd></a>
      <a role="option" href="/explore" data-search="explore graph coordinate bitmap"><span class="quick-result-icon">↗</span><span><b>Explore the graph</b><small>Decode coordinates and keep plot history</small></span><kbd>↵</kbd></a>
      <a role="option" href="/studio" data-search="studio draw bitmap pixel encode"><span class="quick-result-icon">▦</span><span><b>Pixel Studio</b><small>Draw a 106 × 17 image</small></span><kbd>↵</kbd></a>
      <a role="option" href="/mathematics" data-search="math formula equation bits"><span class="quick-result-icon">∑</span><span><b>The mathematics</b><small>Unpack the exact bit rule</small></span><kbd>↵</kbd></a>
      <a role="option" href="/presentation" data-search="presentation tour slides explain"><span class="quick-result-icon">◉</span><span><b>Presentation</b><small>Scroll the story or start presenter mode</small></span><kbd>↵</kbd></a>
      <a role="option" href="/cryptography" data-search="crypto encryption secret note aes"><span class="quick-result-icon">≠</span><span><b>Secret note demo</b><small>AES-GCM carried as Tupper coordinates</small></span><kbd>↵</kbd></a>
      <a role="option" href="/complex" data-search="complex plane roots fractal julia mandelbrot"><span class="quick-result-icon">ℂ</span><span><b>Complex Lab</b><small>Explore planes, roots, and fractals</small></span><kbd>↵</kbd></a>
      <a role="option" href="/projects" data-search="projects portfolio"><span class="quick-result-icon">⌘</span><span><b>Projects</b><small>Other things from the lab</small></span><kbd>↵</kbd></a>
    </nav>
    <div class="quick-jump-foot"><span>Type to filter</span><span><kbd>ESC</kbd> close</span></div>`;
  document.body.append(palette);

  const input = palette.querySelector('#quick-jump-input');
  const closeButton = palette.querySelector('.quick-jump-close');
  const resultLinks = [...palette.querySelectorAll('.quick-jump-results a')];
  resultLinks.forEach((link, index) => { link.id = `quick-jump-option-${index}`; link.setAttribute('aria-selected', 'false'); });
  let activeIndex = 0;
  function visibleLinks() { return resultLinks.filter((link) => !link.hidden); }
  function setActive(index) {
    const visible = visibleLinks();
    if (!visible.length) return;
    activeIndex = (index + visible.length) % visible.length;
    resultLinks.forEach((link) => { link.classList.remove('selected'); link.setAttribute('aria-selected', 'false'); });
    visible[activeIndex].classList.add('selected');
    visible[activeIndex].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', visible[activeIndex].id);
  }
  function filterResults() {
    const query = input.value.trim().toLowerCase();
    resultLinks.forEach((link) => { link.hidden = !`${link.dataset.search} ${link.textContent}`.toLowerCase().includes(query); });
    setActive(0);
  }
  function openPalette() {
    if (!palette.open) palette.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-expanded', 'true');
    input.value = ''; filterResults(); input.focus();
  }
  trigger.addEventListener('click', openPalette);
  closeButton.addEventListener('click', () => palette.close());
  palette.addEventListener('click', (event) => { if (event.target === palette) palette.close(); });
  input.addEventListener('input', filterResults);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(activeIndex + 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(activeIndex - 1); }
    else if (event.key === 'Enter') { event.preventDefault(); visibleLinks()[activeIndex]?.click(); }
  });
  palette.addEventListener('close', () => { trigger.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); trigger.focus({ preventScroll: true }); });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openPalette(); }
  });
}
