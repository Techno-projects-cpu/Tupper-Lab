import './site.js';
import { FAMOUS_K, decodeCoordinate } from './math.js';

const $ = (id) => document.getElementById(id);
const hero = document.getElementById('story-intro');
const scenes = [...document.querySelectorAll('.story-scene')];
const slides = [hero, ...scenes];
const links = [...document.querySelectorAll('.story-toc a')];
const progress = $('story-progress');
const famousBitmap = decodeCoordinate(FAMOUS_K);
const inkColor = Uint8ClampedArray.of(18, 19, 20, 255);
const paperColor = Uint8ClampedArray.of(255, 255, 255, 255);
const presenterToggle = $('presenter-toggle');
const presenterControls = $('presenter-controls');
let presenterIndex = 0;
let savedScrollY = 0;
let progressFrame = 0;

function paint(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const image = ctx.createImageData(106, 17);
  for (let i = 0; i < famousBitmap.length; i++) image.data.set(famousBitmap[i] ? inkColor : paperColor, i * 4);
  ctx.putImageData(image, 0, 0);
}
paint(document.getElementById('hero-bitmap'));
paint(document.getElementById('famous-bitmap'));
document.getElementById('open-famous-coordinate').href = `/explore?k=${FAMOUS_K}#interactive-graph`;

function writeProgress(ratio) { progress.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`; }
function updateProgress() {
  if (document.body.classList.contains('presenter-mode') || progressFrame) return;
  progressFrame = requestAnimationFrame(() => {
    progressFrame = 0;
    if (document.body.classList.contains('presenter-mode')) return;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    writeProgress(maxScroll > 0 ? window.scrollY / maxScroll : 1);
  });
}
const chapterObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (!visible) return;
  const index = scenes.indexOf(visible.target);
  links.forEach((link, i) => {
    const active = i === index;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}, { rootMargin: '-20% 0px -55% 0px', threshold: [0, .15, .35, .6] }) : null;
const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    revealObserver.unobserve(entry.target);
  });
}, { threshold: .12, rootMargin: '0px 0px -5% 0px' }) : null;
scenes.forEach((scene) => {
  scene.classList.add('reveal-ready');
  if (chapterObserver) chapterObserver.observe(scene);
  if (revealObserver) revealObserver.observe(scene);
  else scene.classList.add('is-visible');
});
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
updateProgress();

function showPresenterSlide(index) {
  presenterIndex = Math.max(0, Math.min(slides.length - 1, index));
  slides.forEach((slide, i) => {
    const active = i === presenterIndex;
    slide.classList.remove('presenter-active');
    if (active) {
      slide.removeAttribute('aria-hidden');
      requestAnimationFrame(() => slide.classList.add('presenter-active'));
    } else slide.setAttribute('aria-hidden', 'true');
  });
  if (presenterIndex > 0) scenes[presenterIndex - 1].classList.add('is-visible');
  const isIntro = presenterIndex === 0;
  document.body.classList.toggle('presenter-intro', isIntro);
  const chapterNumber = String(presenterIndex).padStart(2, '0');
  const label = isIntro ? 'INTRODUCTION' : scenes[presenterIndex - 1].querySelector('.scene-number').textContent;
  $('presenter-title').textContent = label;
  $('presenter-counter').textContent = isIntro ? 'INTRO' : `${chapterNumber} / 08`;
  $('presenter-prev').disabled = presenterIndex === 0;
  $('presenter-next').setAttribute('aria-label', presenterIndex === slides.length - 1 ? 'Finish presentation' : 'Next chapter');
  writeProgress(presenterIndex / scenes.length);
  if (!presenterControls.contains(document.activeElement)) $('presenter-next').focus({ preventScroll: true });
}
async function enterPresenter() {
  savedScrollY = window.scrollY;
  document.body.classList.add('presenter-mode');
  presenterToggle.setAttribute('aria-pressed', 'true');
  presenterControls.hidden = false;
  showPresenterSlide(0);
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen();
  } catch { /* Presenter layout remains available when fullscreen is blocked. */ }
}
function leavePresenter(requestFullscreenExit = true) {
  if (!document.body.classList.contains('presenter-mode')) return;
  document.body.classList.remove('presenter-mode', 'presenter-intro');
  presenterToggle.setAttribute('aria-pressed', 'false');
  presenterControls.hidden = true;
  slides.forEach((slide) => { slide.classList.remove('presenter-active'); slide.removeAttribute('aria-hidden'); });
  if (requestFullscreenExit && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  requestAnimationFrame(() => { window.scrollTo({ top: savedScrollY, behavior: 'auto' }); presenterToggle.focus({ preventScroll: true }); });
  updateProgress();
}
function movePresenter(direction) {
  if (presenterIndex === slides.length - 1 && direction > 0) return leavePresenter();
  showPresenterSlide(presenterIndex + direction);
}
presenterToggle.addEventListener('click', enterPresenter);
$('presenter-exit').addEventListener('click', () => leavePresenter());
$('presenter-prev').addEventListener('click', () => movePresenter(-1));
$('presenter-next').addEventListener('click', () => movePresenter(1));
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('presenter-mode')) leavePresenter(false);
});
document.addEventListener('keydown', (event) => {
  if (!document.body.classList.contains('presenter-mode')) return;
  if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); movePresenter(1); }
  else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); movePresenter(-1); }
  else if (event.key === 'Home') { event.preventDefault(); showPresenterSlide(0); }
  else if (event.key === 'End') { event.preventDefault(); showPresenterSlide(slides.length - 1); }
  else if (event.key === 'Escape') { event.preventDefault(); leavePresenter(); }
});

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
