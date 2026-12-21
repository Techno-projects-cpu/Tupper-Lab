import './site.js';
import { WIDTH, HEIGHT, PIXELS, FAMOUS_K, normalizeCoordinate, decodeCoordinate, binaryGroups, countInk, downloadBitmapPng } from './math.js';

const $ = (id) => document.getElementById(id);
const PLOT_HISTORY_KEY = 'tupperlabs-plot-history-v1';
const state = { k: 0n, bitmap: new Uint8Array(PIXELS), selected: null, zoom: 2, graphZoom: 1, plotHistory: [], seenPlotKeys: new Set(), plotViewX: 0, plotViewY: 0n, plotScale: 2.5, plotDrag: null };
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
function persistPlotHistory() {
  let keys = state.plotHistory.map(({ k }) => k.toString());
  while (keys.length) {
    try { localStorage.setItem(PLOT_HISTORY_KEY, JSON.stringify(keys)); return; }
    catch { keys = keys.slice(Math.max(1, Math.ceil(keys.length / 4))); }
  }
  // Storage may be disabled or full; the complete history remains in memory for this session.
}
function loadPlotHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(PLOT_HISTORY_KEY) || '[]');
    if (!Array.isArray(saved)) return;
    for (const raw of saved) {
      if (typeof raw !== 'string' || !/^\d+$/.test(raw)) continue;
      const k = BigInt(raw), key = k.toString();
      if (state.seenPlotKeys.has(key)) continue;
      const bitmap = decodeCoordinate(k);
      state.plotHistory.push({ k, bitmap }); state.seenPlotKeys.add(key);
    }
  } catch { /* Ignore unavailable, malformed, or old browser storage. */ }
}
function addPlot(k, bitmap) {
  const key = k.toString();
  if (state.seenPlotKeys.has(key)) {
    state.plotHistory = state.plotHistory.filter((band) => band.k.toString() !== key);
    state.seenPlotKeys.delete(key);
  }
  state.plotHistory.push({ k, bitmap: bitmap.slice() }); state.seenPlotKeys.add(key);
  persistPlotHistory(); drawHistory();
}
function historyMetrics() {
  const canvas = $('history-canvas'), rect = canvas.getBoundingClientRect();
  const width = rect.width || 800, height = rect.height || 360;
  const left = 54, right = 18, top = 18, bottom = 34;
  return { canvas, width, height, left, right, top, bottom, plotW: width - left - right, plotH: height - top - bottom };
}
function shortAxisValue(value) { return value.length > 12 ? `${value.slice(0, 4)}…${value.slice(-4)}` : value; }
function drawHistory() {
  const { canvas, width, height, left, right, top, bottom, plotW, plotH } = historyMetrics();
  if (plotW <= 0 || plotH <= 0) return;
  const ratio = Math.min(devicePixelRatio || 1, 2), pixelW = Math.round(width * ratio), pixelH = Math.round(height * ratio);
  if (canvas.width !== pixelW || canvas.height !== pixelH) { canvas.width = pixelW; canvas.height = pixelH; }
  const ctx = canvas.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
  const visibleX = plotW / state.plotScale;
  state.plotViewX = Math.max(0, Math.min(105, state.plotViewX));
  const ySpan = BigInt(Math.max(1, Math.floor(plotH / state.plotScale)));
  if (state.plotViewY < 0n) state.plotViewY = 0n;
  const xToPx = (x) => left + (x - state.plotViewX) * state.plotScale;
  const yToPx = (y) => top + plotH - Number(y - state.plotViewY) * state.plotScale;
  ctx.save(); ctx.beginPath(); ctx.rect(left, top, plotW, plotH); ctx.clip();
  ctx.fillStyle = '#fff'; ctx.fillRect(left, top, plotW, plotH);
  const xStep = visibleX > 80 ? 20 : visibleX > 35 ? 10 : visibleX > 15 ? 5 : 1;
  ctx.font = '9px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let x = Math.ceil(state.plotViewX / xStep) * xStep; x <= Math.min(105, state.plotViewX + visibleX); x += xStep) {
    const px = xToPx(x); ctx.strokeStyle = '#eeefec'; ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, top + plotH); ctx.stroke();
  }
  const desiredTicks = Math.max(2, Math.floor(plotH / 70));
  const tickStep = ySpan / BigInt(desiredTicks) || 1n;
  const yStart = ((state.plotViewY + tickStep - 1n) / tickStep) * tickStep;
  for (let y = yStart; y <= state.plotViewY + ySpan; y += tickStep) {
    const py = yToPx(y); if (py < top || py > top + plotH) continue;
    ctx.strokeStyle = '#eeefec'; ctx.beginPath(); ctx.moveTo(left, py); ctx.lineTo(left + plotW, py); ctx.stroke();
  }
  if (state.plotViewY === 0n) {
    const originY = yToPx(0n); ctx.strokeStyle = '#aeb0aa'; ctx.beginPath(); ctx.moveTo(left, originY); ctx.lineTo(left + plotW, originY); ctx.stroke();
  }
  for (const band of state.plotHistory) {
    for (let row = 0; row < HEIGHT; row++) for (let col = 0; col < WIDTH; col++) if (band.bitmap[row * WIDTH + col]) {
      const y = band.k + BigInt(HEIGHT - 1 - row);
      if (y < state.plotViewY || y > state.plotViewY + ySpan || col < state.plotViewX || col > state.plotViewX + visibleX) continue;
      ctx.fillStyle = band.k === state.k ? '#141515' : '#9da29b';
      const px = xToPx(col), py = yToPx(y);
      ctx.fillRect(px, py - state.plotScale, Math.max(.8, state.plotScale * .88), Math.max(.8, state.plotScale * .88));
    }
  }
  if (state.plotViewX <= 0 && state.plotViewX + visibleX >= 0 && state.plotViewY === 0n) {
    ctx.fillStyle = '#df5144'; ctx.beginPath(); ctx.arc(xToPx(0), yToPx(0n), 3.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.font = '9px ui-monospace,monospace'; ctx.fillStyle = '#777873'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let x = Math.ceil(state.plotViewX / xStep) * xStep; x <= Math.min(105, state.plotViewX + visibleX); x += xStep) ctx.fillText(String(x), xToPx(x), top + plotH + 7);
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let y = yStart; y <= state.plotViewY + ySpan; y += tickStep) {
    const py = yToPx(y); if (py >= top && py <= top + plotH) ctx.fillText(shortAxisValue(y.toString()), left - 8, py);
  }
  ctx.strokeStyle = '#d9d9d4'; ctx.strokeRect(left + .5, top + .5, plotW - 1, plotH - 1);
  ctx.fillStyle = '#70716d'; ctx.font = 'italic 12px Georgia,serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('x', left + plotW, top + plotH + 18);
  ctx.save(); ctx.translate(12, top + plotH / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('y', 0, 0); ctx.restore();
  const count = state.plotHistory.length;
  $('history-count').textContent = `${count} DECODED BAND${count === 1 ? '' : 'S'}`;
  const ink = state.plotHistory.reduce((total, band) => total + countInk(band.bitmap), 0);
  $('history-points').textContent = `${ink.toLocaleString()} plotted ink points`;
  const maxX = Math.min(105, Math.floor(state.plotViewX + visibleX));
  $('history-range').textContent = `x ${Math.ceil(state.plotViewX)}–${maxX} · y ${state.plotViewY.toString()}–${(state.plotViewY + ySpan).toString()}`;
  $('history-caption').textContent = count ? 'Gray ink is earlier history; dark ink is the active decode. Exact BigInt coordinates stay intact even when the y-axis has hundreds of digits.' : 'The origin starts the plot. Decoding more coordinates adds their ink strips here without erasing earlier ones.';
}
function historyJumpToLatest() {
  const band = state.plotHistory.at(-1); if (!band) { state.plotViewX = 0; state.plotViewY = 0n; return; }
  const { plotH } = historyMetrics(), span = BigInt(Math.max(1, Math.floor(plotH / state.plotScale)));
  state.plotViewX = 0;
  state.plotViewY = band.k > span / 2n ? band.k - span / 2n : 0n;
  drawHistory();
}
function render() {
  paintBitmap($('explorer-canvas'), state.bitmap, state.selected); $('explorer-canvas').style.width = `${WIDTH * state.zoom}px`;
  $('zoom-readout').textContent = `${state.zoom}×`; $('graph-k-label').textContent = `k = ${state.k}`; $('coordinate-summary').textContent = String(state.k);
  const aligned = state.k % 17n === 0n;
  $('integer-summary').textContent = aligned ? String(state.k / 17n) : 'Not aligned to 17 — literal formula evaluation';
  $('decoded-integer').textContent = aligned ? String(state.k / 17n) : 'Not aligned to 17';
  $('integer-state').textContent = aligned ? 'EXACT' : 'NOT ALIGNED';
  $('integer-hint').textContent = aligned ? 'Packed integer N = k ÷ 17. Ready to copy.' : 'This coordinate is not a 17-aligned packed bitmap.';
  $('copy-integer').disabled = !aligned;
  $('bit-count').textContent = `${countInk(state.bitmap).toLocaleString()} / 1,802 BITS SET`; renderBinary(); renderSelection(); drawGraph(); drawHistory();
}
function setCoordinate(k, updateUrl = false) {
  state.k = k; state.bitmap = decodeCoordinate(k); state.selected = null;
  const text = String(k), input = $('coordinate-input');
  input.value = text.length <= 64 ? text : ''; input.placeholder = text.length > 64 ? `k loaded (${text.length} digits); paste to replace` : '';
  addPlot(k, state.bitmap); render(); historyJumpToLatest(); if (updateUrl) history.replaceState(null, '', `${location.pathname}?k=${text}${location.hash}`);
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
$('copy-integer').addEventListener('click', () => { if (state.k % 17n === 0n) copyText(String(state.k / 17n), 'Decoded integer copied.'); });
$('history-origin').addEventListener('click', () => { state.plotViewX = 0; state.plotViewY = 0n; drawHistory(); });
$('history-latest').addEventListener('click', historyJumpToLatest);
$('history-clear').addEventListener('click', () => {
  state.plotHistory = [{ k: state.k, bitmap: state.bitmap.slice() }]; state.seenPlotKeys = new Set([state.k.toString()]);
  persistPlotHistory(); drawHistory(); toast('Previous decoded bands cleared.');
});
function zoomHistory(direction, anchorY = null) {
  const { plotH } = historyMetrics();
  const screenAnchor = anchorY === null ? plotH / 2 : Math.max(0, Math.min(plotH, anchorY));
  const beforeSpan = BigInt(Math.max(1, Math.floor(plotH / state.plotScale)));
  const yAnchor = state.plotViewY + beforeSpan - BigInt(Math.floor(screenAnchor / state.plotScale));
  state.plotScale = Math.max(.7, Math.min(32, state.plotScale * (direction > 0 ? 1.25 : .8)));
  const afterSpan = BigInt(Math.max(1, Math.floor(plotH / state.plotScale)));
  state.plotViewY = yAnchor > afterSpan - BigInt(Math.floor(screenAnchor / state.plotScale)) ? yAnchor - afterSpan + BigInt(Math.floor(screenAnchor / state.plotScale)) : 0n;
  drawHistory();
}
$('history-zoom-in').addEventListener('click', () => zoomHistory(1)); $('history-zoom-out').addEventListener('click', () => zoomHistory(-1));
const historyCanvas = $('history-canvas');
historyCanvas.addEventListener('wheel', (event) => { event.preventDefault(); zoomHistory(event.deltaY < 0 ? 1 : -1, event.offsetY - 18); }, { passive: false });
historyCanvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  historyCanvas.setPointerCapture(event.pointerId);
  state.plotDrag = { x: event.clientX, y: event.clientY, viewX: state.plotViewX, viewY: state.plotViewY };
  historyCanvas.classList.add('is-panning');
});
historyCanvas.addEventListener('pointermove', (event) => {
  if (!state.plotDrag) return;
  const { plotW, plotH } = historyMetrics(), drag = state.plotDrag;
  const deltaX = (drag.x - event.clientX) / state.plotScale;
  const deltaY = (event.clientY - drag.y) / state.plotScale;
  state.plotViewX = Math.max(0, Math.min(105, drag.viewX + deltaX));
  state.plotViewY = drag.viewY + BigInt(Math.round(deltaY)); if (state.plotViewY < 0n) state.plotViewY = 0n;
  const maxViewX = Math.max(0, 106 - plotW / state.plotScale);
  state.plotViewX = Math.min(state.plotViewX, maxViewX);
  if (!plotH) return;
  drawHistory();
});
const endHistoryDrag = () => { state.plotDrag = null; historyCanvas.classList.remove('is-panning'); };
historyCanvas.addEventListener('pointerup', endHistoryDrag); historyCanvas.addEventListener('pointercancel', endHistoryDrag); historyCanvas.addEventListener('lostpointercapture', endHistoryDrag);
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
window.addEventListener('resize', () => { drawGraph(); drawHistory(); });
loadPlotHistory();
try { const shared = new URLSearchParams(location.search).get('k'); setCoordinate(shared === null ? 0n : normalizeCoordinate(shared)); } catch (error) { $('coordinate-hint').textContent = error.message; setCoordinate(0n); }
