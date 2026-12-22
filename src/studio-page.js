import './site.js';
import { fitRotatedBitmapScale, pixelIndexAtClientPoint, rasterizeLineIndices } from './studio-view.js';
import { WIDTH, HEIGHT, PIXELS, encodeBitmap, decodeCoordinate, countInk, downloadBitmapPng, coordinateLink } from './math.js';
const $ = (id) => document.getElementById(id);
const initialZoom = matchMedia('(max-width: 700px)').matches ? 2 : 5.5;
const state = { bitmap: new Uint8Array(PIXELS), cursor: null, zoom: initialZoom, tool: 'draw', drawing: false, saved: false, drawValue: 1, undo: [], redo: [], generated: null };
const canvas = $('studio-canvas');
const workspace = $('drawing-workspace');
const fullscreenButton = $('fullscreen-studio');
let fullscreenPlaceholder = null;
let lastStrokeIndex = null;
function fullscreenActive() { return document.fullscreenElement === workspace || workspace.classList.contains('fullscreen-fallback'); }
function syncFullscreenButton() {
  const active = fullscreenActive();
  fullscreenButton.textContent = active ? 'Exit full screen' : '⛶ Full screen';
  fullscreenButton.setAttribute('aria-label', active ? 'Exit full-screen drawing mode' : 'Enter full-screen drawing mode');
  fullscreenButton.setAttribute('aria-pressed', String(active));
}
function portalWorkspace() {
  if (fullscreenPlaceholder) return;
  // Make the workspace a direct body child so neither the encoder nor any
  // animated/stacked ancestor can paint above the fullscreen drawing surface.
  fullscreenPlaceholder = document.createComment('drawing-workspace-home');
  workspace.parentNode.insertBefore(fullscreenPlaceholder, workspace);
  document.body.append(workspace);
}
function enterFullscreenFallback() {
  portalWorkspace();
  workspace.classList.add('fullscreen-fallback');
  document.body.classList.add('drawing-fullscreen-open');
}
function restoreWorkspace() {
  workspace.classList.remove('fullscreen-fallback');
  document.body.classList.remove('drawing-fullscreen-open');
  if (fullscreenPlaceholder?.parentNode) fullscreenPlaceholder.parentNode.insertBefore(workspace, fullscreenPlaceholder);
  fullscreenPlaceholder?.remove();
  fullscreenPlaceholder = null;
}
async function toggleFullscreen() {
  if (fullscreenActive()) {
    if (document.fullscreenElement === workspace) {
      await document.exitFullscreen().catch(() => {});
      if (!document.fullscreenElement && fullscreenPlaceholder) restoreWorkspace();
    } else restoreWorkspace();
    syncFullscreenButton(); render(); return;
  }
  // Portal first for both native and fallback fullscreen so the encoder is never
  // left in a higher stacking context alongside the canvas.
  portalWorkspace();
  document.body.classList.add('drawing-fullscreen-open');
  if (workspace.requestFullscreen) {
    try {
      await workspace.requestFullscreen();
      if (document.fullscreenElement !== workspace) throw new Error('Fullscreen was not entered.');
      syncFullscreenButton(); render(); return;
    }
    catch { /* Use the in-page fallback when browser fullscreen is unavailable. */ }
  }
  enterFullscreenFallback();
  syncFullscreenButton(); render();
}
fullscreenButton.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement === workspace) {
    workspace.classList.remove('fullscreen-fallback');
    document.body.classList.add('drawing-fullscreen-open');
  } else if (fullscreenPlaceholder) restoreWorkspace();
  syncFullscreenButton(); render();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && workspace.classList.contains('fullscreen-fallback')) toggleFullscreen();
  if (event.key.toLowerCase() === 'f' && !event.ctrlKey && !event.metaKey && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) { event.preventDefault(); toggleFullscreen(); }
});
function toast(message) { const node = $('toast'); node.textContent = message; node.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('show'), 2400); }
function render() {
  const ctx = canvas.getContext('2d', { alpha: false }), image = ctx.createImageData(WIDTH, HEIGHT);
  for (let i = 0; i < PIXELS; i++) { const offset = i * 4, color = state.bitmap[i] ? [18, 19, 20] : [255, 255, 255]; image.data.set([...color, 255], offset); }
  ctx.putImageData(image, 0, 0);
  if (state.cursor !== null) { ctx.strokeStyle = '#df5144'; ctx.lineWidth = .16; ctx.strokeRect(state.cursor % WIDTH + .08, Math.floor(state.cursor / WIDTH) + .08, .84, .84); }
  if (fullscreenActive()) {
    const { width, height } = canvas.parentElement.getBoundingClientRect();
    // Rotate the 106×17 bitmap into portrait, preserving square source pixels.
    const scale = fitRotatedBitmapScale(width, height, WIDTH, HEIGHT);
    canvas.style.width = `${WIDTH * scale}px`;
    canvas.style.height = `${HEIGHT * scale}px`;
    $('studio-zoom-readout').textContent = 'FULL SCREEN · 1:1 PIXELS';
  } else {
    canvas.style.width = `${WIDTH * state.zoom}px`;
    canvas.style.height = 'auto';
    $('studio-zoom-readout').textContent = `${state.zoom}×`;
  }
  $('studio-pixel-count').textContent = `${countInk(state.bitmap).toLocaleString()} INK PIXELS`;
  $('undo-button').disabled = !state.undo.length; $('redo-button').disabled = !state.redo.length;
}
function snapshot() { state.undo.push(state.bitmap.slice()); if (state.undo.length > 60) state.undo.shift(); state.redo = []; }
function invalidateGenerated() { if (state.generated !== null) { state.generated = null; $('generated-value').textContent = 'Draw something, then generate a coordinate.'; $('copy-generated').disabled = true; $('share-generated').disabled = true; $('studio-state').textContent = 'READY TO DRAW'; } }
function paintPixel(index) {
  if (state.bitmap[index] === state.drawValue) return false;
  if (state.drawing && !state.saved) { snapshot(); state.saved = true; }
  state.bitmap[index] = state.drawValue;
  invalidateGenerated();
  return true;
}
function brush(index) { if (paintPixel(index)) render(); }
function indexAt(event) {
  return pixelIndexAtClientPoint(event.clientX, event.clientY, canvas.getBoundingClientRect(), WIDTH, HEIGHT, fullscreenActive());
}
function drawStrokeTo(index) {
  const points = rasterizeLineIndices(lastStrokeIndex ?? index, index, WIDTH, HEIGHT);
  let changed = false;
  for (const point of points) changed = paintPixel(point) || changed;
  const cursorMoved = state.cursor !== index;
  state.cursor = index;
  lastStrokeIndex = index;
  if (changed || cursorMoved) render();
}
function setTool(tool) { state.tool = tool; for (const [name, id] of [['draw', 'ink-tool'], ['erase', 'erase-tool'], ['pan', 'pan-tool']]) { $(id).classList.toggle('active', name === tool); $(id).setAttribute('aria-pressed', String(name === tool)); } canvas.style.touchAction = tool === 'pan' ? 'pan-x' : 'none'; $('studio-state').textContent = tool === 'pan' ? 'PAN / SCROLL CANVAS' : tool === 'erase' ? 'ERASER ACTIVE' : 'DRAWING ACTIVE'; }
canvas.addEventListener('pointerdown', (event) => { if (state.tool === 'pan' || (event.pointerType === 'mouse' && event.button !== 0)) return; canvas.setPointerCapture(event.pointerId); state.drawing = true; state.saved = false; const index = indexAt(event); state.cursor = index; lastStrokeIndex = index; state.drawValue = state.tool === 'erase' ? 0 : 1 - state.bitmap[index]; if (state.bitmap[index] !== state.drawValue) brush(index); else render(); });
canvas.addEventListener('pointermove', (event) => { if (state.drawing) drawStrokeTo(indexAt(event)); });
function stopDrawing() { state.drawing = false; state.saved = false; lastStrokeIndex = null; }
canvas.addEventListener('pointerup', stopDrawing); canvas.addEventListener('pointercancel', stopDrawing); canvas.addEventListener('lostpointercapture', stopDrawing);
canvas.addEventListener('keydown', (event) => { let row = state.cursor === null ? 8 : Math.floor(state.cursor / WIDTH), col = state.cursor === null ? 53 : state.cursor % WIDTH; if (event.key === 'ArrowLeft') col = Math.max(0, col - 1); else if (event.key === 'ArrowRight') col = Math.min(WIDTH - 1, col + 1); else if (event.key === 'ArrowUp') row = Math.max(0, row - 1); else if (event.key === 'ArrowDown') row = Math.min(HEIGHT - 1, row + 1); else if (event.key === 'Home') [row, col] = [0, 0]; else if (event.key === 'End') [row, col] = [HEIGHT - 1, WIDTH - 1]; else if (event.key === 'Enter' || event.key === ' ') { const index = state.cursor ?? row * WIDTH + col; state.cursor = index; state.drawValue = state.tool === 'erase' ? 0 : 1; if (state.bitmap[index] !== state.drawValue) { snapshot(); brush(index); } else render(); event.preventDefault(); return; } else return; event.preventDefault(); state.cursor = row * WIDTH + col; render(); });
$('ink-tool').addEventListener('click', () => setTool('draw')); $('erase-tool').addEventListener('click', () => setTool('erase')); $('pan-tool').addEventListener('click', () => setTool('pan'));
for (const button of document.querySelectorAll('[data-studio-zoom]')) button.addEventListener('click', () => { state.zoom = Math.max(1.2, Math.min(8, state.zoom + Number(button.dataset.studioZoom) * .5)); render(); });
$('undo-button').addEventListener('click', () => { if (!state.undo.length) return; state.redo.push(state.bitmap.slice()); state.bitmap = state.undo.pop(); invalidateGenerated(); render(); }); $('redo-button').addEventListener('click', () => { if (!state.redo.length) return; state.undo.push(state.bitmap.slice()); state.bitmap = state.redo.pop(); invalidateGenerated(); render(); });
function replaceBitmap(bitmap) { if (bitmap.every((pixel, index) => pixel === state.bitmap[index])) return; snapshot(); state.bitmap = bitmap; invalidateGenerated(); render(); }
$('clear-studio').addEventListener('click', () => replaceBitmap(new Uint8Array(PIXELS))); $('fill-studio').addEventListener('click', () => replaceBitmap(new Uint8Array(PIXELS).fill(1))); $('invert-studio').addEventListener('click', () => replaceBitmap(Uint8Array.from(state.bitmap, (pixel) => 1 - pixel))); $('reset-studio').addEventListener('click', () => { state.undo = []; state.redo = []; state.bitmap = new Uint8Array(PIXELS); state.generated = null; $('generated-value').textContent = 'Draw something, then generate a coordinate.'; $('copy-generated').disabled = true; $('share-generated').disabled = true; $('studio-state').textContent = 'READY TO DRAW'; render(); });
$('generate-k').addEventListener('click', () => { try { const k = encodeBitmap(state.bitmap), decoded = decodeCoordinate(k); for (let i = 0; i < PIXELS; i++) if (decoded[i] !== state.bitmap[i]) throw new Error(`Round-trip mismatch at pixel ${i}.`); state.generated = k; $('generated-value').textContent = String(k); $('copy-generated').disabled = false; $('share-generated').disabled = false; $('studio-state').textContent = 'COORDINATE GENERATED'; toast('Coordinate generated — all 1,802 pixels verified.'); } catch (error) { toast(error.message); } });
async function copy(text, message) { try { await navigator.clipboard.writeText(text); } catch { const field = document.createElement('textarea'); field.value = text; field.style.position = 'fixed'; document.body.append(field); field.select(); document.execCommand('copy'); field.remove(); } toast(message); }
$('copy-generated').addEventListener('click', () => { if (state.generated !== null) copy(String(state.generated), 'Generated coordinate copied.'); });
$('share-generated').addEventListener('click', async () => { if (state.generated === null) return; const url = coordinateLink(state.generated, new URL('/explore', location.origin).href); if (navigator.share) { try { await navigator.share({ title: 'My Tupper bitmap', text: 'Decode my bitmap with TupperLabs', url }); } catch (error) { if (error.name !== 'AbortError') copy(url, 'Share link copied.'); } } else copy(url, 'Share link copied.'); });
$('download-studio').addEventListener('click', () => downloadBitmapPng(state.bitmap, 'tupper-studio.png'));
window.addEventListener('resize', () => {
  if (fullscreenActive()) { render(); return; }
  if (innerWidth <= 700 && state.zoom <= 3) { state.zoom = Math.min(state.zoom, Math.max(1.2, (canvas.parentElement.clientWidth - 20) / WIDTH)); render(); }
});
render();
