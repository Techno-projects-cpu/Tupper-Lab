import './site.js';
import { WIDTH, HEIGHT, PIXELS, FAMOUS_K, normalizeCoordinate, decodeCoordinate, binaryGroups, countInk, downloadBitmapPng } from './math.js';

const $ = (id) => document.getElementById(id);
const state = { k: 0n, bitmap: new Uint8Array(PIXELS), selected: null, zoom: 2, graphZoom: 1 };
function paintBitmap(canvas, bitmap, selected = null) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const image = ctx.createImageData(WIDTH, HEIGHT);
  for (let i = 0; i < PIXELS; i++) { const o = i * 4, c = bitmap[i] ? [18, 19, 20] : [255, 255, 255]; image.data.set([...c, 255], o); }
  ctx.putImageData(image, 0, 0);
  if (selected !== null) { ctx.strokeStyle = '#ff4d3d'; ctx.lineWidth = .16; ctx.strokeRect(selected % WIDTH + .08, Math.floor(selected / WIDTH) + .08, .84, .84); }
}
function graphGeometry(rect) {
  const left = Math.max(42, Math.min(48, rect.width * .13));
  const bandW = Math.max(1, Math.min(106 * Math.max(2, Math.min(6.2, 4.1 * state.graphZoom)), rect.width - left - 14));
  const requestedCellY = Math.max(2, Math.min(8, 5 * state.graphZoom));
  const cellY = Math.min(requestedCellY, Math.max(2, (rect.height - 76) / HEIGHT));
  const top = Math.max(24, (rect.height - 34 - cellY * HEIGHT) / 2);
  const bottom = top + cellY * HEIGHT;
  return { left, top, bottom, bandW, cellX: bandW / WIDTH, cellY };
}
function drawGraph() {
  const canvas = $('graph-canvas'), rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2), width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const ctx = canvas.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, rect.width, rect.height); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, rect.width, rect.height);
  const { left, top, bottom, bandW, cellX, cellY } = graphGeometry(rect);
  ctx.strokeStyle = '#b9b9b4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, top - 14); ctx.lineTo(left, bottom); ctx.lineTo(left + bandW, bottom); ctx.stroke();
  ctx.fillStyle = '#777873'; ctx.font = '9px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const tick of [0, 17, 34, 51, 68, 85, 105]) {
    const x = left + (tick + .5) * cellX;
    ctx.strokeStyle = '#ededeb'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    ctx.fillStyle = '#777873'; ctx.fillText(String(tick), x, bottom + 7);
  }
  ctx.fillStyle = '#ffffff'; ctx.fillRect(left, top, bandW, bottom - top); ctx.strokeStyle = '#d9d9d4'; ctx.strokeRect(left + .5, top + .5, bandW - 1, bottom - top - 1);
  ctx.save(); ctx.beginPath(); ctx.rect(left, top, bandW, bottom - top); ctx.clip();
  for (let row = 0; row < HEIGHT; row++) for (let col = 0; col < WIDTH; col++) if (state.bitmap[row * WIDTH + col]) {
    ctx.fillStyle = '#121314';
    // Stored row zero is the top row (y = k + 16) in both views; do not flip it.
    ctx.fillRect(left + col * cellX, top + row * cellY, cellX + .3, cellY + .25);
  }
  ctx.restore();
  ctx.fillStyle = '#6f706b'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.font = '8px ui-monospace,monospace';
  ctx.fillText('k + 17', left - 6, top); ctx.fillText('k', left - 6, bottom);
  ctx.fillStyle = '#70716d'; ctx.textBaseline = 'top'; ctx.font = 'italic 12px Georgia,serif';
  ctx.textAlign = 'left'; ctx.fillText('y', left - 28, top - 19);
  ctx.textAlign = 'right'; ctx.fillText('x', left + bandW, top - 19);
  if (state.k === 0n) { ctx.fillStyle = '#df5144'; ctx.beginPath(); ctx.arc(left, bottom, 3, 0, Math.PI * 2); ctx.fill(); }
  if (state.selected !== null) {
    const col = state.selected % WIDTH, row = Math.floor(state.selected / WIDTH);
    ctx.strokeStyle = '#ff4d3d'; ctx.lineWidth = 1.5;
    ctx.strokeRect(left + col * cellX, top + row * cellY, cellX, cellY);
  }
}
function renderBinary() {
  const output = $('binary-output'), groups = binaryGroups(state.k);
  if (!groups) { output.textContent = 'This coordinate is not a multiple of 17. The bitmap is evaluated directly; the packed integer representation N = k ÷ 17 does not apply.'; return; }
  const fragment = document.createDocumentFragment();
  groups.forEach((group, x) => { const node = document.createElement('span'); node.className = 'binary-group'; node.title = `Column ${x}: ${group}`; node.innerHTML = [...group].map((bit) => bit === '1' ? '<b class="bit-one">1</b>' : '0').join(''); fragment.append(node); if ((x + 1) % 4 === 0 && x !== WIDTH - 1) fragment.append(document.createTextNode('  ')); });
  output.replaceChildren(fragment);
}
function renderSelection() {
  const selected = $('selected-pixel');
  if (state.selected === null) { selected.innerHTML = '<span class="selection-marker">⌖</span><span>Select a pixel to inspect its binary position</span>'; return; }
  const x = state.selected % WIDTH, row = Math.floor(state.selected / WIDTH), yOffset = HEIGHT - 1 - row;
  const y = state.k + BigInt(yOffset), bit = 17n * BigInt(x) + y % 17n;
  selected.innerHTML = `<span class="selection-marker">⌖</span><span class="mono">x=${x}, y=k+${yOffset}</span><span>·</span><span class="mono">bit ${bit} = ${state.bitmap[state.selected]}</span>`;
}
function render() {
  paintBitmap($('explorer-canvas'), state.bitmap, state.selected); $('explorer-canvas').style.width = `${WIDTH * state.zoom}px`;
  $('zoom-readout').textContent = `${state.zoom}×`; $('graph-k-label').textContent = `k = ${state.k}`; $('coordinate-summary').textContent = String(state.k);
  $('integer-summary').textContent = state.k % 17n === 0n ? String(state.k / 17n) : 'Not aligned to 17 — literal formula evaluation';
  $('bit-count').textContent = `${countInk(state.bitmap).toLocaleString()} / 1,802 BITS SET`; renderBinary(); renderSelection(); drawGraph();
}
function setCoordinate(k, updateUrl = false) {
  state.k = k; state.bitmap = decodeCoordinate(k); state.selected = null;
  const text = String(k), input = $('coordinate-input');
  input.value = text.length <= 64 ? text : ''; input.placeholder = text.length > 64 ? `k loaded (${text.length} digits); paste to replace` : '';
  render(); if (updateUrl) history.replaceState(null, '', `${location.pathname}?k=${text}${location.hash}`);
}
function toast(message) { const node = $('toast'); node.textContent = message; node.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('show'), 2400); }
async function copyText(text, message) { try { await navigator.clipboard.writeText(text); } catch { const field = document.createElement('textarea'); field.value = text; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.append(field); field.select(); const ok = document.execCommand('copy'); field.remove(); if (!ok) return toast('Copy was blocked by this browser.'); } toast(message); }
function select(index) { state.selected = index; render(); }
function onKey(event) { let row = state.selected === null ? 8 : Math.floor(state.selected / WIDTH), col = state.selected === null ? 53 : state.selected % WIDTH; if (event.key === 'ArrowLeft') col = Math.max(0, col - 1); else if (event.key === 'ArrowRight') col = Math.min(WIDTH - 1, col + 1); else if (event.key === 'ArrowUp') row = Math.max(0, row - 1); else if (event.key === 'ArrowDown') row = Math.min(HEIGHT - 1, row + 1); else if (event.key === 'Home') [row, col] = [0, 0]; else if (event.key === 'End') [row, col] = [HEIGHT - 1, WIDTH - 1]; else return; event.preventDefault(); select(row * WIDTH + col); }
$('decode-coordinate').addEventListener('click', () => { try { setCoordinate(normalizeCoordinate($('coordinate-input').value), true); $('coordinate-hint').textContent = 'Integer only · arbitrary precision'; $('coordinate-hint').style.color = ''; $('coordinate-input').removeAttribute('aria-invalid'); } catch (error) { $('coordinate-hint').textContent = error.message; $('coordinate-hint').style.color = '#ff8d84'; $('coordinate-input').setAttribute('aria-invalid', 'true'); } });
$('coordinate-input').addEventListener('keydown', (event) => { if (event.key === 'Enter') $('decode-coordinate').click(); });
$('coordinate-input').addEventListener('input', () => { $('coordinate-hint').textContent = 'Integer only · arbitrary precision'; $('coordinate-hint').style.color = ''; $('coordinate-input').removeAttribute('aria-invalid'); });
$('load-famous').addEventListener('click', () => { setCoordinate(FAMOUS_K, true); history.replaceState(null, '', `${location.pathname}?k=${FAMOUS_K}#interactive-graph`); toast('Verified self-referential bitmap loaded.'); });
$('copy-coordinate').addEventListener('click', () => copyText(String(state.k), 'Coordinate k copied.'));
$('download-explorer').addEventListener('click', () => downloadBitmapPng(state.bitmap, 'tupper-explorer.png'));
$('explorer-canvas').addEventListener('click', (event) => { const rect = event.currentTarget.getBoundingClientRect(); select(Math.floor((event.clientY - rect.top) * HEIGHT / rect.height) * WIDTH + Math.floor((event.clientX - rect.left) * WIDTH / rect.width)); });
$('explorer-canvas').addEventListener('keydown', onKey); $('graph-canvas').addEventListener('keydown', onKey);
$('graph-canvas').addEventListener('click', (event) => {
  const canvas = event.currentTarget, rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  const { left, top, bottom, bandW, cellX, cellY } = graphGeometry(rect);
  if (x < left || x >= left + bandW || y < top || y >= bottom) return;
  const col = Math.min(WIDTH - 1, Math.floor((x - left) / cellX));
  const row = Math.min(HEIGHT - 1, Math.floor((y - top) / cellY));
  select(row * WIDTH + col);
});
for (const button of document.querySelectorAll('[data-zoom]')) button.addEventListener('click', () => { state.zoom = Math.max(1, Math.min(4, state.zoom + Number(button.dataset.zoom) * .5)); render(); });
$('graph-zoom-in').addEventListener('click', () => { state.graphZoom = Math.min(1.5, state.graphZoom + .15); drawGraph(); }); $('graph-zoom-out').addEventListener('click', () => { state.graphZoom = Math.max(.7, state.graphZoom - .15); drawGraph(); }); $('graph-reset').addEventListener('click', () => { state.graphZoom = 1; drawGraph(); });
window.addEventListener('resize', drawGraph);
try { const shared = new URLSearchParams(location.search).get('k'); setCoordinate(shared === null ? 0n : normalizeCoordinate(shared)); } catch (error) { $('coordinate-hint').textContent = error.message; render(); }
