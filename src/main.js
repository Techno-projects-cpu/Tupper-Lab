import { WIDTH, HEIGHT, PIXELS, FAMOUS_K, normalizeCoordinate, decodeCoordinate, encodeBitmap, binaryGroups, countInk, downloadBitmapPng, coordinateLink } from './math.js';

const $ = (id) => document.getElementById(id);
const state = {
  k: 0n, bitmap: new Uint8Array(PIXELS), selected: null, zoom: 2, studioZoom: window.matchMedia('(max-width: 700px)').matches ? 2 : 3,
  studio: new Uint8Array(PIXELS), studioCursor: null, tool: 'draw', drawing: false, gestureSaved: false, drawValue: 1,
  undo: [], redo: [], graphZoom: 1, generatedK: null, toastTimer: null,
};
const ink = '#f4f1e9';

function paintBitmap(canvas, bitmap, selected = null) {
  const context = canvas.getContext('2d', { alpha: false });
  const image = context.createImageData(WIDTH, HEIGHT);
  for (let i = 0; i < PIXELS; i++) {
    const offset = i * 4;
    const color = bitmap[i] ? [244, 241, 233] : [11, 12, 14];
    image.data[offset] = color[0]; image.data[offset + 1] = color[1]; image.data[offset + 2] = color[2]; image.data[offset + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  if (selected !== null) {
    const x = selected % WIDTH;
    const y = Math.floor(selected / WIDTH);
    context.strokeStyle = '#ff4d3d'; context.lineWidth = 0.16;
    context.strokeRect(x + .08, y + .08, .84, .84);
  }
}

function canvasIndex(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(WIDTH - 1, Math.floor((event.clientX - rect.left) * WIDTH / rect.width)));
  const y = Math.max(0, Math.min(HEIGHT - 1, Math.floor((event.clientY - rect.top) * HEIGHT / rect.height)));
  return y * WIDTH + x;
}

function navigatePixelSelection(event) {
  const current = state.selected ?? (Math.floor(HEIGHT / 2) * WIDTH + Math.floor(WIDTH / 2));
  let row = Math.floor(current / WIDTH), col = current % WIDTH;
  if (event.key === 'ArrowLeft') col = Math.max(0, col - 1);
  else if (event.key === 'ArrowRight') col = Math.min(WIDTH - 1, col + 1);
  else if (event.key === 'ArrowUp') row = Math.max(0, row - 1);
  else if (event.key === 'ArrowDown') row = Math.min(HEIGHT - 1, row + 1);
  else if (event.key === 'Home') { row = 0; col = 0; }
  else if (event.key === 'End') { row = HEIGHT - 1; col = WIDTH - 1; }
  else if ((event.key === 'Enter' || event.key === ' ') && state.selected === null) { /* select the center pixel */ }
  else return;
  event.preventDefault();
  state.selected = row * WIDTH + col;
  renderExplorer();
}

function renderExplorer() {
  paintBitmap($('explorer-canvas'), state.bitmap, state.selected);
  paintBitmap($('hero-canvas'), state.bitmap);
  $('explorer-canvas').style.width = `${WIDTH * state.zoom}px`;
  $('zoom-readout').textContent = `${state.zoom}×`;
  $('graph-k-label').textContent = `k = ${state.k.toString()}`;
  $('coordinate-summary').textContent = state.k.toString();
  const aligned = state.k % 17n === 0n;
  $('integer-summary').textContent = aligned ? (state.k / 17n).toString() : 'Not aligned to 17 — literal formula evaluation';
  $('bit-count').textContent = `${countInk(state.bitmap).toLocaleString()} / 1,802 BITS SET`;
  renderBinary(); renderGraph(); renderSelection();
}

function renderBinary() {
  const output = $('binary-output');
  const groups = binaryGroups(state.k);
  if (!groups) {
    output.textContent = 'This coordinate is not a multiple of 17. The bitmap above is evaluated directly from the formula; the standard packed integer representation N = k ÷ 17 does not apply.';
    return;
  }
  const fragment = document.createDocumentFragment();
  groups.forEach((group, x) => {
    const node = document.createElement('span');
    node.className = 'binary-group';
    node.title = `Column ${x}: ${group} (r = 0 up to 16)`;
    node.innerHTML = [...group].map((bit) => bit === '1' ? '<b class="bit-one">1</b>' : '0').join('');
    fragment.append(node);
    if ((x + 1) % 4 === 0 && x !== WIDTH - 1) fragment.append(document.createTextNode('  '));
  });
  output.replaceChildren(fragment);
}

function renderSelection() {
  const selected = $('selected-pixel');
  if (state.selected === null) {
    selected.innerHTML = '<span class="selection-marker">⌖</span><span>Select a pixel to inspect its binary position</span>';
    return;
  }
  const x = state.selected % WIDTH;
  const screenRow = Math.floor(state.selected / WIDTH);
  const y = state.k + BigInt(HEIGHT - 1 - screenRow);
  const remainder = y % 17n;
  const bit = 17n * BigInt(x) + remainder;
  const value = state.bitmap[state.selected];
  selected.innerHTML = `<span class="selection-marker">⌖</span><span class="mono">x=${x}, y=k+${HEIGHT - 1 - screenRow}</span><span>·</span><span class="mono">bit ${bit.toString()} = ${value}</span>`;
}

function renderGraph() {
  const canvas = $('graph-canvas');
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const w = rect.width, h = rect.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0b0c0e'; ctx.fillRect(0, 0, w, h);
  const sx = Math.max(2, Math.min(6.2, 4.1 * state.graphZoom));
  const sy = Math.max(2, Math.min(8, 5 * state.graphZoom));
  const left = 48, baseY = h - 38, bandBottom = baseY - sy * 17, bandTop = bandBottom;
  const bandW = Math.min(106 * sx, w - left - 16);
  const actualCellX = bandW / WIDTH;
  // Coordinate axes, ticks, and subtle Cartesian guide lines.
  ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, 18); ctx.lineTo(left, baseY); ctx.lineTo(w - 16, baseY); ctx.stroke();
  ctx.fillStyle = '#8b8e93'; ctx.font = '9px "DM Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const ticks = [0, 17, 34, 51, 68, 85, 105];
  for (const tick of ticks) {
    const x = left + tick * actualCellX;
    if (x > w - 14) continue;
    ctx.strokeStyle = '#202328'; ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x, baseY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY + 4); ctx.stroke();
    ctx.fillText(String(tick), x, baseY + 8);
  }
  // The evaluated band is a finite region, never an infinite-plane render.
  ctx.fillStyle = '#121418'; ctx.fillRect(left, bandTop, bandW, sy * 17);
  ctx.strokeStyle = 'rgba(255,77,61,.55)'; ctx.lineWidth = 1; ctx.strokeRect(left + .5, bandTop + .5, bandW - 1, sy * 17 - 1);
  ctx.save(); ctx.beginPath(); ctx.rect(left, bandTop, bandW, sy * 17); ctx.clip();
  for (let row = 0; row < HEIGHT; row++) {
    for (let col = 0; col < WIDTH; col++) if (state.bitmap[row * WIDTH + col]) {
      ctx.fillStyle = '#f4f1e9';
      ctx.fillRect(left + col * actualCellX, bandTop + (HEIGHT - 1 - row) * sy, actualCellX + .3, sy + .25);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#b7b8ba'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.font = '8px "DM Mono", monospace';
  ctx.fillText('k + 17', left - 7, bandTop + 5);
  ctx.fillText('k', left - 7, baseY - sy);
  ctx.fillStyle = '#738496'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = 'italic 12px Georgia, serif';
  ctx.fillText('y', 17, 18); ctx.fillText('x', w - 22, baseY + 5);
  ctx.fillStyle = '#728497'; ctx.font = '8px "DM Mono", monospace'; ctx.fillText('EVALUATION BAND', left + 5, bandTop - 13);
  if (state.selected !== null) {
    const col = state.selected % WIDTH, row = Math.floor(state.selected / WIDTH);
    ctx.strokeStyle = '#ff4d3d'; ctx.lineWidth = 1.5;
    ctx.strokeRect(left + col * actualCellX, bandTop + (HEIGHT - 1 - row) * sy, actualCellX, sy);
  }
}

function setCoordinate(k) {
  state.k = k;
  state.bitmap = decodeCoordinate(k);
  state.selected = null;
  const coordinateText = k.toString();
  const coordinateInput = $('coordinate-input');
  if (coordinateText.length <= 64) {
    coordinateInput.value = coordinateText;
    coordinateInput.placeholder = '';
  } else {
    coordinateInput.value = '';
    coordinateInput.placeholder = `k loaded (${coordinateText.length} digits); paste to replace`;
  }
  renderExplorer();
}

function showToast(message) {
  const toast = $('toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

async function copyText(text, success = 'Copied to clipboard.') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement('textarea'); input.value = text; input.style.position = 'fixed'; input.style.opacity = '0'; document.body.append(input); input.select();
    const ok = document.execCommand('copy'); input.remove(); if (!ok) { showToast('Copy was blocked by this browser.'); return; }
  }
  showToast(success);
}

function fail(error) {
  $('coordinate-hint').textContent = error.message;
  $('coordinate-hint').style.color = '#ff8d84';
  $('coordinate-input').setAttribute('aria-invalid', 'true');
}
function clearInputError() { $('coordinate-hint').textContent = 'Integer only · arbitrary precision'; $('coordinate-hint').style.color = ''; $('coordinate-input').removeAttribute('aria-invalid'); }

$('decode-coordinate').addEventListener('click', () => {
  try { const k = normalizeCoordinate($('coordinate-input').value); setCoordinate(k); clearInputError(); history.replaceState(null, '', `${location.pathname}?k=${k.toString()}${location.hash}`); }
  catch (error) { fail(error); }
});
$('coordinate-input').addEventListener('keydown', (event) => { if (event.key === 'Enter') $('decode-coordinate').click(); });
$('coordinate-input').addEventListener('input', clearInputError);
$('load-famous').addEventListener('click', () => { setCoordinate(FAMOUS_K); clearInputError(); history.replaceState(null, '', `${location.pathname}?k=${FAMOUS_K}#explorer`); showToast('Verified self-referential bitmap loaded.'); });
$('copy-coordinate').addEventListener('click', () => copyText(state.k.toString(), 'Coordinate k copied.'));
$('download-explorer').addEventListener('click', () => downloadBitmapPng(state.bitmap, 'tupper-explorer.png'));
$('explorer-canvas').addEventListener('click', (event) => { state.selected = canvasIndex(event.currentTarget, event); renderExplorer(); });
$('explorer-canvas').addEventListener('keydown', navigatePixelSelection);
for (const button of document.querySelectorAll('[data-zoom]')) button.addEventListener('click', () => { state.zoom = Math.max(1, Math.min(4, state.zoom + Number(button.dataset.zoom) * .5)); renderExplorer(); });
$('graph-canvas').addEventListener('keydown', navigatePixelSelection);
$('graph-canvas').addEventListener('click', (event) => {
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  const sx = Math.max(2, Math.min(6.2, 4.1 * state.graphZoom));
  const sy = Math.max(2, Math.min(8, 5 * state.graphZoom));
  const left = 48, baseY = rect.height - 38, bandTop = baseY - sy * HEIGHT;
  const bandW = Math.min(106 * sx, rect.width - left - 16);
  if (x < left || x >= left + bandW || y < bandTop || y >= baseY) return;
  const col = Math.max(0, Math.min(WIDTH - 1, Math.floor((x - left) / (bandW / WIDTH))));
  const screenRow = Math.max(0, Math.min(HEIGHT - 1, Math.floor((y - bandTop) / sy)));
  state.selected = (HEIGHT - 1 - screenRow) * WIDTH + col;
  renderExplorer();
});
$('graph-zoom-in').addEventListener('click', () => { state.graphZoom = Math.min(1.5, state.graphZoom + .15); renderGraph(); });
$('graph-zoom-out').addEventListener('click', () => { state.graphZoom = Math.max(.7, state.graphZoom - .15); renderGraph(); });
$('graph-reset').addEventListener('click', () => { state.graphZoom = 1; renderGraph(); });

// Pixel Studio stores a flat, exact 106x17 bitmap. A history snapshot is made once per gesture.
function studioRender() {
  paintBitmap($('studio-canvas'), state.studio, state.studioCursor);
  $('studio-canvas').style.width = `${WIDTH * state.studioZoom}px`;
  $('studio-zoom-readout').textContent = `${state.studioZoom}×`;
  $('studio-pixel-count').textContent = `${countInk(state.studio).toLocaleString()} INK PIXELS`;
  $('undo-button').disabled = state.undo.length === 0;
  $('redo-button').disabled = state.redo.length === 0;
}
function saveUndo() { state.undo.push(state.studio.slice()); if (state.undo.length > 60) state.undo.shift(); state.redo = []; }
function applyBrush(index) {
  if (state.studio[index] === state.drawValue) return;
  if (state.drawing && !state.gestureSaved) { saveUndo(); state.gestureSaved = true; }
  state.studio[index] = state.drawValue;
  if (state.generatedK !== null) showGenerated(null);
  studioRender();
}
const studioCanvas = $('studio-canvas');
studioCanvas.addEventListener('keydown', (event) => {
  const current = state.studioCursor ?? (Math.floor(HEIGHT / 2) * WIDTH + Math.floor(WIDTH / 2));
  let row = Math.floor(current / WIDTH), col = current % WIDTH;
  if (event.key === 'ArrowLeft') col = Math.max(0, col - 1);
  else if (event.key === 'ArrowRight') col = Math.min(WIDTH - 1, col + 1);
  else if (event.key === 'ArrowUp') row = Math.max(0, row - 1);
  else if (event.key === 'ArrowDown') row = Math.min(HEIGHT - 1, row + 1);
  else if (event.key === 'Home') { row = 0; col = 0; }
  else if (event.key === 'End') { row = HEIGHT - 1; col = WIDTH - 1; }
  else if ((event.key === 'Enter' || event.key === ' ') && state.tool !== 'pan') {
    state.studioCursor = current;
    state.drawValue = state.tool === 'erase' ? 0 : 1;
    if (state.studio[current] !== state.drawValue) { saveUndo(); applyBrush(current); }
    else studioRender();
    event.preventDefault(); return;
  } else return;
  event.preventDefault(); state.studioCursor = row * WIDTH + col; studioRender();
});
studioCanvas.addEventListener('pointerdown', (event) => {
  if (state.tool === 'pan' || (event.pointerType === 'mouse' && event.button !== 0)) return;
  studioCanvas.setPointerCapture(event.pointerId); state.drawing = true; state.gestureSaved = false;
  const index = canvasIndex(studioCanvas, event);
  state.studioCursor = index;
  state.drawValue = state.tool === 'erase' ? 0 : 1 - state.studio[index];
  const alreadySet = state.studio[index] === state.drawValue;
  if (alreadySet) studioRender();
  else applyBrush(index);
});
studioCanvas.addEventListener('pointermove', (event) => { if (state.drawing) applyBrush(canvasIndex(studioCanvas, event)); });
function endDraw() { state.drawing = false; state.gestureSaved = false; }
studioCanvas.addEventListener('pointerup', endDraw); studioCanvas.addEventListener('pointercancel', endDraw); studioCanvas.addEventListener('lostpointercapture', endDraw);
$('ink-tool').addEventListener('click', () => setTool('draw'));
$('erase-tool').addEventListener('click', () => setTool('erase'));
$('pan-tool').addEventListener('click', () => setTool('pan'));
function setTool(tool) {
  state.tool = tool;
  const tools = [['draw', $('ink-tool')], ['erase', $('erase-tool')], ['pan', $('pan-tool')]];
  for (const [name, button] of tools) {
    button.classList.toggle('active', name === tool);
    button.setAttribute('aria-pressed', String(name === tool));
  }
  studioCanvas.style.touchAction = tool === 'pan' ? 'pan-x' : 'none';
  $('studio-state').textContent = tool === 'pan' ? 'PAN / SCROLL CANVAS' : tool === 'erase' ? 'ERASER ACTIVE' : 'DRAWING ACTIVE';
}
for (const button of document.querySelectorAll('[data-studio-zoom]')) button.addEventListener('click', () => { state.studioZoom = Math.max(1.2, Math.min(8, state.studioZoom + Number(button.dataset.studioZoom) * .5)); studioRender(); });
$('undo-button').addEventListener('click', () => { if (!state.undo.length) return; state.redo.push(state.studio.slice()); state.studio = state.undo.pop(); if (state.generatedK !== null) showGenerated(null); studioRender(); });
$('redo-button').addEventListener('click', () => { if (!state.redo.length) return; state.undo.push(state.studio.slice()); state.studio = state.redo.pop(); if (state.generatedK !== null) showGenerated(null); studioRender(); });
function setStudioBitmap(bitmap) {
  if (bitmap.length !== PIXELS) throw new Error(`Bitmap must contain exactly ${PIXELS} pixels.`);
  if (bitmap.every((pixel, index) => pixel === state.studio[index])) return;
  saveUndo(); state.studio = bitmap.slice();
  if (state.generatedK !== null) showGenerated(null);
  studioRender();
}
$('clear-studio').addEventListener('click', () => setStudioBitmap(new Uint8Array(PIXELS)));
$('fill-studio').addEventListener('click', () => setStudioBitmap(new Uint8Array(PIXELS).fill(1)));
$('invert-studio').addEventListener('click', () => setStudioBitmap(Uint8Array.from(state.studio, (pixel) => 1 - pixel)));
$('reset-studio').addEventListener('click', () => { state.undo = []; state.redo = []; state.studio = new Uint8Array(PIXELS); state.generatedK = null; showGenerated(null); studioRender(); });

function showGenerated(k) {
  state.generatedK = k;
  $('generated-result').querySelector('.generated-value').textContent = k === null ? 'Draw something, then generate a coordinate.' : k.toString();
  $('copy-generated').disabled = k === null; $('share-generated').disabled = k === null;
  $('studio-state').textContent = k === null ? 'READY TO DRAW' : 'COORDINATE GENERATED';
}
$('generate-k').addEventListener('click', () => {
  try {
    const k = encodeBitmap(state.studio);
    const decoded = decodeCoordinate(k);
    for (let i = 0; i < PIXELS; i++) if (decoded[i] !== state.studio[i]) throw new Error(`Round-trip mismatch at pixel ${i}.`);
    showGenerated(k); showToast('Coordinate generated — all 1,802 pixels verified.');
  } catch (error) { showToast(error.message); }
});
$('copy-generated').addEventListener('click', () => { if (state.generatedK !== null) copyText(state.generatedK.toString(), 'Generated coordinate copied.'); });
$('share-generated').addEventListener('click', async () => {
  if (state.generatedK === null) return;
  const url = coordinateLink(state.generatedK);
  if (navigator.share) { try { await navigator.share({ title: 'My Tupper bitmap', text: 'Decode my bitmap with TupperLabs', url }); } catch (error) { if (error.name !== 'AbortError') copyText(url, 'Share link copied.'); } }
  else copyText(url, 'Share link copied.');
});
$('download-studio').addEventListener('click', () => downloadBitmapPng(state.studio, 'tupper-studio.png'));

// Exhibition flow: a guided sequence with a live, preloaded self-referential example.
const presentationSteps = [
  ['THE SELF-REFERENTIAL FORMULA', 'An equation that<br><em>draws itself.</em>', 'One inequality, evaluated across a grid, reveals a bitmap hidden in a very large integer.'],
  ['A FINITE WINDOW', 'Look at the<br><em>106 × 17 field.</em>', 'Every square represents one yes-or-no decision at an integer coordinate. The equation’s infinite plane is not rendered—only this defined window.'],
  ['THE SELF-REFERENTIAL EXAMPLE', 'The formula is<br><em>in the picture.</em>', 'This published 543-digit coordinate decodes into the famous bitmap of the formula itself. The coordinate is verified and the pixels are evaluated exactly.'],
  ['THE COORDINATE', 'One integer called<br><em>k.</em>', 'For a standard aligned bitmap, k is 17 times an integer N. The binary digits of N encode the 1,802 pixel positions.'],
  ['DECODING', 'Shift. Read.<br><em>Mark the pixel.</em>', 'Powers of two shift one selected digit into view. A set bit makes ink; an unset bit leaves that square empty.'],
  ['MAKE SOMETHING NEW', 'The grid is<br><em>yours to draw.</em>', 'Open Pixel Studio to draw a new bitmap. The underlying canvas remains exactly 106 columns by 17 rows.'],
  ['GENERATE k', 'A drawing becomes<br><em>a number.</em>', 'Generate k in Pixel Studio. Every pixel is packed into a BigInt, then multiplied by 17—without rounding.'],
  ['PROVE THE ROUND TRIP', 'Decode it.<br><em>Same picture.</em>', 'Paste or share your coordinate in the Formula Explorer. The decoded result is compared pixel by pixel with the original drawing.'],
];
let presentationIndex = 0;
let presentationOpener = null;
function updatePresentation() {
  const [label, title, description] = presentationSteps[presentationIndex];
  $('presentation-label').textContent = label; $('presentation-title').innerHTML = title; $('presentation-description').textContent = description;
  $('presentation-counter').textContent = `${String(presentationIndex + 1).padStart(2, '0')} / ${String(presentationSteps.length).padStart(2, '0')}`;
  $('presentation-progress').style.width = `${(presentationIndex + 1) / presentationSteps.length * 100}%`;
  $('presentation-prev').disabled = presentationIndex === 0;
  $('presentation-next').textContent = presentationIndex === presentationSteps.length - 1 ? 'Finish ✓' : 'Next step →';
  $('presentation-k').textContent = `k = ${state.k.toString()}`;
  paintBitmap($('presentation-canvas'), state.bitmap);
  $('presentation-canvas').style.width = `${Math.min(window.innerWidth * .72, 740)}px`;
}
function openPresentation() {
  presentationOpener = document.activeElement;
  setCoordinate(FAMOUS_K); presentationIndex = 0; updatePresentation();
  const overlay = $('presentation'); overlay.classList.add('open'); overlay.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; $('exit-presentation').focus();
}
function closePresentation() {
  const overlay = $('presentation'); overlay.classList.remove('open'); overlay.setAttribute('aria-hidden', 'true'); document.body.style.overflow = '';
  if (presentationOpener?.isConnected) presentationOpener.focus();
}
$('open-presentation').addEventListener('click', openPresentation); $('open-presentation-bottom').addEventListener('click', openPresentation);
$('exit-presentation').addEventListener('click', closePresentation);
$('presentation-prev').addEventListener('click', () => { presentationIndex = Math.max(0, presentationIndex - 1); updatePresentation(); });
$('presentation-next').addEventListener('click', () => { if (presentationIndex === presentationSteps.length - 1) closePresentation(); else { presentationIndex++; updatePresentation(); } });
for (const link of [$('presentation-explorer'), $('presentation-studio')]) link.addEventListener('click', (event) => { closePresentation(); if (event.currentTarget.id === 'presentation-studio') setStudioBitmap(new Uint8Array(PIXELS)); });
document.addEventListener('keydown', (event) => {
  if (!$('presentation').classList.contains('open')) return;
  if (event.key === 'Escape') closePresentation();
  if (event.key === 'Tab') {
    const focusable = [...$('presentation').querySelectorAll('a[href], button:not([disabled])')];
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  if (event.key === 'ArrowRight') $('presentation-next').click();
  if (event.key === 'ArrowLeft') $('presentation-prev').click();
});

// Initialize from an exact URL coordinate when provided; otherwise preload the verified self-reference.
try {
  const shared = new URLSearchParams(location.search).get('k');
  if (shared !== null) { const k = normalizeCoordinate(shared); setCoordinate(k); }
  else setCoordinate(FAMOUS_K);
} catch (error) { renderExplorer(); fail(error); }
studioRender();
window.addEventListener('resize', () => {
  renderGraph();
  if (window.innerWidth <= 700 && state.studioZoom <= 3) {
    const fitZoom = (studioCanvas.parentElement.clientWidth - 20) / WIDTH;
    state.studioZoom = Math.min(state.studioZoom, Math.max(1.2, fitZoom));
    studioRender();
  }
  if ($('presentation').classList.contains('open')) updatePresentation();
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
