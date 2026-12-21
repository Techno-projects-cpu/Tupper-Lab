import './site.js';
import { FAMOUS_K, decodeCoordinate } from './math.js';

const bitmap = decodeCoordinate(FAMOUS_K);
function paint(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const image = ctx.createImageData(106, 17);
  for (let i = 0; i < bitmap.length; i++) image.data.set(bitmap[i] ? [18, 19, 20, 255] : [255, 255, 255, 255], i * 4);
  ctx.putImageData(image, 0, 0);
}
paint(document.getElementById('hero-bitmap'));
paint(document.getElementById('famous-bitmap'));
document.getElementById('open-famous-coordinate').href = `/explore.html?k=${FAMOUS_K}#interactive-graph`;

const scenes = [...document.querySelectorAll('.story-scene')];
const links = [...document.querySelectorAll('.story-toc a')];
const progress = document.getElementById('story-progress');
function updateProgress() {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = maxScroll > 0 ? Math.max(0, Math.min(1, window.scrollY / maxScroll)) : 1;
  progress.style.width = `${ratio * 100}%`;
}
const observer = new IntersectionObserver((entries) => {
  const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (!visible) return;
  const index = scenes.indexOf(visible.target);
  links.forEach((link, i) => {
    const active = i === index;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}, { rootMargin: '-20% 0px -55% 0px', threshold: [0, .15, .35, .6] });
scenes.forEach((scene) => observer.observe(scene));
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
updateProgress();

document.getElementById('copy-famous-coordinate').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText(FAMOUS_K.toString());
    button.innerHTML = 'Copied exact coordinate ✓';
  } catch {
    const field = document.createElement('textarea'); field.value = FAMOUS_K.toString();
    field.style.position = 'fixed'; field.style.opacity = '0'; document.body.append(field); field.select();
    const copied = document.execCommand('copy'); field.remove();
    button.textContent = copied ? 'Copied exact coordinate ✓' : 'Copy blocked by browser';
  }
  window.setTimeout(() => { button.innerHTML = 'Copy exact 544-digit k <svg class="icon" aria-hidden="true"><use href="/assets/lucide-icons.svg#copy"></use></svg>'; }, 2200);
});
