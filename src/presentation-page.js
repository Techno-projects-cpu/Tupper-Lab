import './site.js';
import { FAMOUS_K, decodeCoordinate } from './math.js';
const steps = [
  ['THE SELF-REFERENTIAL FORMULA', 'An equation that<br><em>draws itself.</em>', 'One inequality, evaluated across a grid, reveals a bitmap hidden in a very large integer.'],
  ['A FINITE WINDOW', 'Look at the<br><em>106 × 17 field.</em>', 'Every square represents one yes-or-no decision at an integer coordinate. The equation’s infinite plane is not rendered—only this defined window.'],
  ['THE SELF-REFERENTIAL EXAMPLE', 'The formula is<br><em>in the picture.</em>', 'This published 543-digit coordinate decodes into the famous bitmap of the formula itself. The coordinate is verified and the pixels are evaluated exactly.'],
  ['THE COORDINATE', 'One integer called<br><em>k.</em>', 'For a standard aligned bitmap, k is 17 times an integer N. The binary digits of N encode the 1,802 pixel positions.'],
  ['DECODING', 'Shift. Read.<br><em>Mark the pixel.</em>', 'Powers of two shift one selected digit into view. A set bit makes ink; an unset bit leaves that square empty. No pixel gets left behind.'],
  ['MAKE SOMETHING NEW', 'The grid is<br><em>yours to draw.</em>', 'Open Pixel Studio to draw a new bitmap. The underlying canvas remains exactly 106 columns by 17 rows.'],
  ['GENERATE k', 'A drawing becomes<br><em>a number.</em>', 'Generate k in Pixel Studio. Every pixel is packed into a BigInt, then multiplied by 17—without rounding.'],
  ['PROVE THE ROUND TRIP', 'Decode it.<br><em>Same picture.</em>', 'Paste or share your coordinate in the Formula Explorer. The decoded result is compared pixel by pixel with the original drawing.'],
];
let index = 0;
function update() {
  const [label, title, description] = steps[index];
  document.getElementById('presentation-label').textContent = label;
  document.getElementById('presentation-title').innerHTML = title;
  document.getElementById('presentation-description').textContent = description;
  document.getElementById('presentation-counter').textContent = `${String(index + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
  const progress = document.getElementById('presentation-progress-track');
  progress.setAttribute('aria-valuenow', String(index + 1));
  document.getElementById('presentation-progress').style.width = `${(index + 1) / steps.length * 100}%`;
  document.getElementById('presentation-prev').disabled = index === 0;
  document.getElementById('presentation-next').textContent = index === steps.length - 1 ? 'Finish ✓' : 'Next step →';
  document.getElementById('presentation-k').textContent = `k = ${FAMOUS_K}`;
}
const canvas = document.getElementById('presentation-canvas'), bitmap = decodeCoordinate(FAMOUS_K), ctx = canvas.getContext('2d', { alpha: false }), image = ctx.createImageData(106, 17);
for (let i = 0; i < bitmap.length; i++) image.data.set(bitmap[i] ? [18,19,20,255] : [255,255,255,255], i * 4);
ctx.putImageData(image, 0, 0);
document.getElementById('presentation-prev').addEventListener('click', () => { index = Math.max(0, index - 1); update(); });
document.getElementById('presentation-next').addEventListener('click', () => { if (index === steps.length - 1) location.href = '/explore.html'; else { index++; update(); } });
document.addEventListener('keydown', (event) => { if (event.key === 'ArrowRight') document.getElementById('presentation-next').click(); if (event.key === 'ArrowLeft') document.getElementById('presentation-prev').click(); });
update();
