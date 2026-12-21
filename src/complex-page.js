import './site.js';
import { argumentComplex, magnitudeComplex, multiplyComplex, polarComplex, powerComplex, rootsOfUnity } from './complex-math.js';

const $ = (id) => document.getElementById(id);
const plane = $('complex-plane'), transform = $('transform-plane'), rootsCanvas = $('roots-plane');
const model = { re: 1.4, im: 1.8, factorRe: 0.6, factorIm: 0.8, roots: 5, dragging: false, cRe: -0.72, cIm: 0.18, iterations: 64, power: 4, phase: 48 };
const COLORS = { ink: '#222827', muted: '#75807b', grid: '#e6e6df', green: '#3c765b', orange: '#e77c56', paper: '#fbfaf7' };

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const ctx = canvas.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}
function point(ctx, x, y, color, radius = 5) {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, radius + 3, 0, Math.PI * 2); ctx.strokeStyle = color + '55'; ctx.lineWidth = 1; ctx.stroke();
}
function drawPlane(canvas, values, options = {}) {
  const { ctx, width, height } = setupCanvas(canvas); if (!width || !height) return null;
  const pad = options.pad || 22, range = options.range || 4;
  const scale = Math.min((width - 2 * pad) / (range * 2), (height - 2 * pad) / (range * 2));
  const cx = width / 2, cy = height / 2;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
  for (let i = -range; i <= range; i++) {
    const x = cx + i * scale, y = cy - i * scale;
    ctx.beginPath(); ctx.moveTo(x, pad / 2); ctx.lineTo(x, height - pad / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad / 2, y); ctx.lineTo(width - pad / 2, y); ctx.stroke();
  }
  ctx.strokeStyle = '#aab1aa'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(pad / 2, cy); ctx.lineTo(width - pad / 2, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, pad / 2); ctx.lineTo(cx, height - pad / 2); ctx.stroke();
  ctx.fillStyle = COLORS.muted; ctx.font = '10px ui-monospace, monospace'; ctx.fillText('0', cx + 5, cy + 14); ctx.fillText('Re', width - 25, cy - 8); ctx.fillText('Im', cx + 7, pad + 8);
  for (const z of values) {
    const x = cx + z.re * scale, y = cy - z.im * scale;
    if (z.vector) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.strokeStyle = z.color; ctx.lineWidth = 1.5; ctx.stroke(); }
    point(ctx, x, y, z.color, z.radius || 5);
  }
  return { cx, cy, scale };
}
function update() {
  const z = { re: model.re, im: model.im }, w = { re: model.factorRe, im: model.factorIm };
  const product = multiplyComplex(z, w);
  drawPlane(plane, [{ ...z, color: COLORS.green, vector: true, radius: 6 }]);
  drawPlane(transform, [{ ...z, color: COLORS.green, vector: true }, { ...product, color: COLORS.orange, vector: true, radius: 6 }], { range: 6, pad: 20 });
  drawRoots();
  drawPowerMap();
  $('real-input').value = model.re.toFixed(1); $('imag-input').value = model.im.toFixed(1);
  $('magnitude-readout').textContent = magnitudeComplex(z).toFixed(3);
  $('argument-readout').textContent = `${(argumentComplex(z) * 180 / Math.PI).toFixed(1)}°`;
  $('product-equation').textContent = `(${model.re.toFixed(1)} ${model.im < 0 ? '−' : '+'} ${Math.abs(model.im).toFixed(1)}i) × (${model.factorRe.toFixed(1)} ${model.factorIm < 0 ? '−' : '+'} ${Math.abs(model.factorIm).toFixed(1)}i)`;
  $('product-result').textContent = `= ${product.re.toFixed(2)} ${product.im < 0 ? '−' : '+'} ${Math.abs(product.im).toFixed(2)}i`;
}
function drawRoots() {
  const { ctx, width, height } = setupCanvas(rootsCanvas); if (!width || !height) return;
  const cx = width / 2, cy = height / 2, radius = Math.min(width, height) * .34;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - radius - 18, cy); ctx.lineTo(cx + radius + 18, cy); ctx.moveTo(cx, cy - radius - 18); ctx.lineTo(cx, cy + radius + 18); ctx.stroke();
  const roots = rootsOfUnity(model.roots);
  roots.forEach((root, index) => {
    const x = cx + root.re * radius, y = cy - root.im * radius;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.strokeStyle = `${COLORS.green}66`; ctx.stroke();
    point(ctx, x, y, index === 0 ? COLORS.orange : COLORS.green, index === 0 ? 5 : 4);
  });
  $('roots-caption').textContent = `${model.roots} points · ${(360 / model.roots).toFixed(0)}° apart`;
}
function drawPowerMap() {
  const canvas = $('power-map'), { ctx, width, height } = setupCanvas(canvas); if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);
  const radius = Math.min(height * .31, width * .15), centers = [width * .27, width * .73], cy = height * .52;
  ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
  for (const cx of centers) {
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - radius - 9, cy); ctx.lineTo(cx + radius + 9, cy); ctx.moveTo(cx, cy - radius - 9); ctx.lineTo(cx, cy + radius + 9); ctx.stroke();
  }
  ctx.fillStyle = COLORS.muted; ctx.font = '10px ui-monospace, monospace';
  ctx.fillText('INPUT z', centers[0] - 21, 17); ctx.fillText(`OUTPUT z${model.power}`, centers[1] - 27, 17);
  ctx.strokeStyle = '#c6c9c1'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(centers[0] + radius + 21, cy); ctx.lineTo(centers[1] - radius - 21, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(centers[1] - radius - 25, cy - 4); ctx.lineTo(centers[1] - radius - 20, cy); ctx.lineTo(centers[1] - radius - 25, cy + 4); ctx.stroke();
  const theta = model.phase * Math.PI / 180, input = polarComplex(1, theta), output = powerComplex(input, model.power);
  const values = [{ z: input, cx: centers[0], color: COLORS.green }, { z: output, cx: centers[1], color: COLORS.orange }];
  values.forEach(({ z, cx, color }) => {
    const x = cx + z.re * radius, y = cy - z.im * radius;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
    point(ctx, x, y, color, 6);
  });
  $('power-degree-readout').textContent = String(model.power);
  $('power-phase-readout').textContent = `${model.phase}°`;
  $('power-equation').textContent = `θ = ${model.phase}°  →  ${model.power}θ = ${(model.power * model.phase) % 360}°  (${model.power * model.phase}° unwrapped)`;
}
function renderFractals() {
  $('iteration-readout').textContent = String(model.iterations);
  $('julia-c-readout').textContent = `c = ${model.cRe < 0 ? '−' : ''}${Math.abs(model.cRe).toFixed(2)} ${model.cIm < 0 ? '−' : '+'} ${Math.abs(model.cIm).toFixed(2)}i`;
  for (const [canvasId, kind] of [['mandelbrot-canvas', 'mandelbrot'], ['julia-canvas', 'julia']]) {
    const canvas = $(canvasId), rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    const width = Math.max(1, Math.floor(rect.width * ratio)), height = Math.max(1, Math.floor(rect.height * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(width, height), data = image.data;
    const spanX = kind === 'mandelbrot' ? 3.8 : 3.4, spanY = spanX * height / width;
    const centerRe = kind === 'mandelbrot' ? -.5 : 0, centerIm = 0;
    for (let py = 0; py < height; py++) {
      const imag = centerIm + spanY / 2 - (py / Math.max(1, height - 1)) * spanY;
      for (let px = 0; px < width; px++) {
        const real = centerRe - spanX / 2 + (px / Math.max(1, width - 1)) * spanX;
        let zr = kind === 'mandelbrot' ? 0 : real, zi = kind === 'mandelbrot' ? 0 : imag;
        const cr = kind === 'mandelbrot' ? real : model.cRe, ci = kind === 'mandelbrot' ? imag : model.cIm;
        let iteration = 0, magnitude = 0;
        while (iteration < model.iterations && magnitude <= 4) {
          const nextReal = zr * zr - zi * zi + cr;
          zi = 2 * zr * zi + ci; zr = nextReal;
          magnitude = zr * zr + zi * zi; iteration++;
        }
        const offset = (py * width + px) * 4;
        if (iteration >= model.iterations) { data[offset] = 16; data[offset + 1] = 24; data[offset + 2] = 25; }
        else {
          const t = iteration / model.iterations;
          data[offset] = Math.round(34 + 205 * t);
          data[offset + 1] = Math.round(84 + 115 * (1 - t));
          data[offset + 2] = Math.round(101 + 82 * Math.sin(t * Math.PI));
        }
        data[offset + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
}
function setCoordinate(key, value) {
  const parsed = Number(value); if (!Number.isFinite(parsed)) return;
  model[key] = Math.max(-4, Math.min(4, parsed)); update();
}
function canvasToComplex(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const range = canvas === transform ? 6 : 4, pad = canvas === transform ? 20 : 22;
  const scale = Math.min((rect.width - 2 * pad) / (range * 2), (rect.height - 2 * pad) / (range * 2));
  return { re: (event.clientX - rect.left - rect.width / 2) / scale, im: -(event.clientY - rect.top - rect.height / 2) / scale };
}
plane.addEventListener('pointerdown', (event) => { model.dragging = true; plane.setPointerCapture(event.pointerId); const z = canvasToComplex(plane, event); model.re = Math.max(-4, Math.min(4, z.re)); model.im = Math.max(-4, Math.min(4, z.im)); update(); });
plane.addEventListener('pointermove', (event) => { if (!model.dragging) return; const z = canvasToComplex(plane, event); model.re = Math.max(-4, Math.min(4, z.re)); model.im = Math.max(-4, Math.min(4, z.im)); update(); });
plane.addEventListener('pointerup', () => { model.dragging = false; });
plane.addEventListener('pointercancel', () => { model.dragging = false; });
$('real-input').addEventListener('input', (event) => setCoordinate('re', event.target.value));
$('imag-input').addEventListener('input', (event) => setCoordinate('im', event.target.value));
$('factor-real').addEventListener('input', (event) => { model.factorRe = Number(event.target.value); update(); });
$('factor-imag').addEventListener('input', (event) => { model.factorIm = Number(event.target.value); update(); });
$('power-degree').addEventListener('input', (event) => { model.power = Number(event.target.value); update(); });
$('power-phase').addEventListener('input', (event) => { model.phase = Number(event.target.value); update(); });
$('fractal-iterations').addEventListener('input', (event) => { model.iterations = Number(event.target.value); renderFractals(); });
$('mandelbrot-canvas').addEventListener('pointerdown', (event) => {
  const rect = event.currentTarget.getBoundingClientRect(), spanX = 3.8, spanY = spanX * rect.height / rect.width;
  model.cRe = -.5 - spanX / 2 + ((event.clientX - rect.left) / rect.width) * spanX;
  model.cIm = spanY / 2 - ((event.clientY - rect.top) / rect.height) * spanY;
  renderFractals();
});
document.querySelectorAll('[data-roots]').forEach((button) => button.addEventListener('click', () => {
  model.roots = Number(button.dataset.roots);
  document.querySelectorAll('[data-roots]').forEach((item) => { const selected = item === button; item.classList.toggle('selected', selected); item.setAttribute('aria-pressed', String(selected)); });
  update();
}));
let resizeFrame;
window.addEventListener('resize', () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(() => { update(); renderFractals(); }); });
update();
renderFractals();
