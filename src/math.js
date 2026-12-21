export const WIDTH = 106;
export const HEIGHT = 17;
export const PIXELS = WIDTH * HEIGHT;
// The upright, 544-digit self-portrait coordinate (x increases right; y increases up).
export const FAMOUS_K = BigInt('4858450636189713423582095962494202044581400587983244549483093085061934704708809928450644769865524364849997247024915119110411605739177407856919754326571855442057210445735883681829823754139634338225199452191651284348332905131193199953502413758765239264874613394906870130562295813219481113685339535565290850023875092856892694555974281546386510730049106723058933586052544096664351265349363643957125565695936815184334857605266940161251266951421550539554519153785457525756590740540157929001765967965480064427829131488548259914721248506352686630476300');
// The earlier 543-digit coordinate is the same bitmap rotated 180 degrees.
export const INVERTED_K = BigInt('960939379918958884971672962127852754715004339660129306651505519271702802395266424689642842174350718121267153782770623355993237280874144307891325963941337723487857735749823926629715517173716995165232890538221612403238855866184013235585136048828693337902491454229288667081096184496091705183454067827731551705405381627380967602565625016981482083418783163849115590225610003652351370343874461848378737238198224849863465033159410054974700593138339226497249461751545728366702369745461014655997933798537483143786841806593422227898388722980000748404719');

/**
 * Screen rows are stored top-to-bottom. In the mathematical plane, y increases
 * upward, so screen row 0 maps to remainder r=16 and screen row 16 maps to r=0.
 * Within each bitmap, bits are packed by column: exponent = 17*x + r.
 */
export function normalizeCoordinate(input) {
  if (typeof input === 'bigint') {
    if (input < 0n) throw new Error('Coordinates must be non-negative.');
    return input;
  }
  if (typeof input !== 'string') throw new Error('Coordinates must be passed as a decimal string or BigInt, never a Number.');
  let value = input.trim();
  const plainInteger = /^[+]?\d+$/.test(value);
  const groupedInteger = /^[+]?\d{1,3}(?:,\d{3})+$/.test(value) || /^[+]?\d{1,3}(?:_\d{3})+$/.test(value);
  if (!plainInteger && !groupedInteger) throw new Error('Enter a non-negative whole-number coordinate.');
  value = value.replaceAll(',', '').replaceAll('_', '');
  return BigInt(value.replace(/^\+/, ''));
}

/**
 * Evaluate the standard Tupper predicate at an integer lattice point.
 * The canonical inequality floors the modulo result; that floor is what makes
 * this a single-bit test rather than a threshold on the remaining fraction.
 * All arithmetic here is integer/rational BigInt arithmetic.
 */
export function evaluateTupperFormula(xInput, yInput) {
  if (typeof xInput === 'number' && !Number.isSafeInteger(xInput)) throw new Error('x must be an exact integer.');
  const x = BigInt(xInput);
  const y = typeof yInput === 'bigint' ? yInput : normalizeCoordinate(yInput);
  if (x < 0n || y < 0n) throw new Error('Tupper lattice coordinates must be non-negative.');
  const q = y / 17n;
  const remainder = y % 17n;
  const exponent = 17n * x + remainder;
  const lowerBitsModulus = 1n << (exponent + 1n);
  const exactRemainder = q % lowerBitsModulus;
  const flooredModulo = exactRemainder >> exponent;
  return flooredModulo === 1n;
}

export function decodeCoordinate(kInput) {
  const k = typeof kInput === 'bigint' ? kInput : normalizeCoordinate(kInput);
  if (k < 0n) throw new Error('Coordinates must be non-negative.');
  const pixels = new Uint8Array(PIXELS);
  // Evaluate the actual bit-extraction form of Tupper's inequality exactly.
  // At lattice points its truth value is the indicated binary digit.
  for (let x = 0; x < WIDTH; x++) {
    for (let screenRow = 0; screenRow < HEIGHT; screenRow++) {
      const y = k + BigInt(HEIGHT - 1 - screenRow);
      const q = y / 17n;
      const r = y % 17n;
      const bitIndex = 17n * BigInt(x) + r;
      pixels[screenRow * WIDTH + x] = Number((q >> bitIndex) & 1n);
    }
  }
  return pixels;
}

export function encodeBitmap(bitmap) {
  if (!bitmap || bitmap.length !== PIXELS) throw new Error(`Bitmap must contain exactly ${PIXELS} pixels.`);
  let integer = 0n;
  for (let x = 0; x < WIDTH; x++) {
    for (let screenRow = 0; screenRow < HEIGHT; screenRow++) {
      const pixel = bitmap[screenRow * WIDTH + x];
      if (pixel !== 0 && pixel !== 1) throw new Error(`Pixel values must be exactly 0 or 1; invalid value at (${x}, ${screenRow}).`);
      if (pixel === 1) {
        const exponent = BigInt(17 * x + (HEIGHT - 1 - screenRow));
        integer |= 1n << exponent;
      }
    }
  }
  return integer * 17n;
}

export function binaryGroups(kInput) {
  const k = typeof kInput === 'bigint' ? kInput : normalizeCoordinate(kInput);
  if (k < 0n) throw new Error('Coordinates must be non-negative.');
  if (k % 17n !== 0n) return null;
  const n = (k / 17n) & ((1n << BigInt(PIXELS)) - 1n);
  const binary = n.toString(2).padStart(PIXELS, '0');
  return Array.from({ length: WIDTH }, (_, x) => {
    const exponentStart = 17 * x;
    return Array.from({ length: HEIGHT }, (_, offset) => binary[PIXELS - 1 - (exponentStart + offset)]).join('');
  });
}

export function countInk(bitmap) {
  let count = 0;
  for (const pixel of bitmap) count += pixel ? 1 : 0;
  return count;
}

export function verifyFormulaBit(k, x, y) {
  const coordinate = typeof k === 'bigint' ? k : normalizeCoordinate(k);
  if (coordinate < 0n) throw new Error('Coordinates must be non-negative.');
  const yy = typeof y === 'bigint' ? y : normalizeCoordinate(y);
  if (yy < 0n) throw new Error('Tupper lattice coordinates must be non-negative.');
  if (typeof x === 'number' && !Number.isSafeInteger(x)) throw new Error('x must be an exact integer.');
  const xx = BigInt(x);
  if (xx < 0n || xx >= 106n || yy < coordinate || yy >= coordinate + 17n) return false;
  const q = yy / 17n;
  const remainder = yy % 17n;
  const index = 17n * xx + remainder;
  // For non-negative integer q the inequality's modulo term is precisely bit(index).
  return ((q >> index) & 1n) === 1n;
}

export function createPng(bitmap, scale = 4) {
  if (!bitmap || bitmap.length !== PIXELS) throw new Error(`Bitmap must contain exactly ${PIXELS} pixels.`);
  if (!Number.isSafeInteger(scale) || scale < 1 || scale > 64) throw new Error('PNG scale must be an integer between 1 and 64.');
  for (let i = 0; i < PIXELS; i++) {
    if (bitmap[i] !== 0 && bitmap[i] !== 1) throw new Error(`Pixel values must be exactly 0 or 1; invalid value at index ${i}.`);
  }
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = WIDTH * scale;
  exportCanvas.height = HEIGHT * scale;
  const context = exportCanvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  context.fillStyle = '#121314';
  for (let row = 0; row < HEIGHT; row++) {
    for (let col = 0; col < WIDTH; col++) {
      if (bitmap[row * WIDTH + col]) context.fillRect(col * scale, row * scale, scale, scale);
    }
  }
  return exportCanvas;
}

export function downloadBitmapPng(bitmap, name = 'tupper-bitmap.png') {
  const canvas = createPng(bitmap, 6);
  const link = document.createElement('a');
  link.download = name;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function coordinateLink(k, base = window.location.href) {
  const coordinate = typeof k === 'bigint' ? k : normalizeCoordinate(k);
  if (coordinate < 0n) throw new Error('Coordinates must be non-negative.');
  const url = new URL(base);
  url.searchParams.set('k', coordinate.toString());
  url.hash = 'explorer';
  return url.toString();
}
