import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDTH, HEIGHT, PIXELS, FAMOUS_K, INVERTED_K, normalizeCoordinate, evaluateTupperFormula, decodeCoordinate, encodeBitmap, binaryGroups, countInk, verifyFormulaBit, coordinateLink, createPng } from '../src/math.js';

const blank = () => new Uint8Array(PIXELS);
function assertRoundTrip(bitmap, label) {
  const k = encodeBitmap(bitmap);
  assert.equal(k % 17n, 0n, `${label}: aligned k`);
  const decoded = decodeCoordinate(k);
  assert.equal(decoded.length, PIXELS);
  for (let i = 0; i < PIXELS; i++) assert.equal(decoded[i], bitmap[i], `${label}: pixel ${i} (${i % WIDTH},${Math.floor(i / WIDTH)})`);
  assert.equal(encodeBitmap(decoded), k, `${label}: stable encoding`);
  return k;
}

test('blank 106 × 17 bitmap encodes to zero and decodes exactly', () => {
  const bitmap = blank();
  assert.equal(assertRoundTrip(bitmap, 'blank'), 0n);
  assert.equal(countInk(bitmap), 0);
});

test('entirely filled bitmap round-trips every pixel', () => {
  const bitmap = new Uint8Array(PIXELS).fill(1);
  const k = assertRoundTrip(bitmap, 'filled');
  assert.equal(countInk(decodeCoordinate(k)), PIXELS);
});

test('single active pixel maps to the documented exponent', () => {
  const bitmap = blank();
  bitmap[5 * WIDTH + 21] = 1;
  const k = assertRoundTrip(bitmap, 'single');
  assert.equal(k, 17n * (1n << BigInt(17 * 21 + (HEIGHT - 1 - 5))));
});

test('opposite corners preserve screen-to-mathematical row orientation', () => {
  const bitmap = blank();
  bitmap[0] = 1;
  bitmap[PIXELS - 1] = 1;
  const k = assertRoundTrip(bitmap, 'corners');
  assert.equal(k, 17n * ((1n << 16n) | (1n << 1785n)));
});

test('asymmetric deterministic bitmap round-trips pixel by pixel', () => {
  const bitmap = new Uint8Array(PIXELS);
  let seed = 0x12345678;
  for (let i = 0; i < PIXELS; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bitmap[i] = (seed >>> 28) & 1;
  }
  assertRoundTrip(bitmap, 'asymmetric deterministic pattern');
});

test('randomized bitmap property: decode(encode(bitmap)) equals all 1,802 source pixels', () => {
  let seed = 0x6d2b79f5;
  for (let sample = 0; sample < 32; sample++) {
    const bitmap = new Uint8Array(PIXELS);
    for (let i = 0; i < PIXELS; i++) {
      seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x9e3779b9) >>> 0;
      bitmap[i] = (seed >>> 30) & 1;
    }
    assertRoundTrip(bitmap, `random sample ${sample}`);
  }
});

test('upright 544-digit self-referential coordinate is aligned and round-trips', () => {
  assert.equal(FAMOUS_K.toString().length, 544);
  assert.equal(FAMOUS_K % 17n, 0n);
  assert.equal(INVERTED_K.toString().length, 543);
  assert.equal(INVERTED_K % 17n, 0n);
  const image = decodeCoordinate(FAMOUS_K);
  const rotatedImage = decodeCoordinate(INVERTED_K);
  assert.ok(countInk(image) > 0);
  assert.equal(encodeBitmap(image), FAMOUS_K);
  assert.equal(binaryGroups(FAMOUS_K).length, WIDTH);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      assert.equal(verifyFormulaBit(FAMOUS_K, x, FAMOUS_K + BigInt(HEIGHT - 1 - y)), image[y * WIDTH + x] === 1, `famous pixel ${x},${y}`);
      assert.equal(image[y * WIDTH + x], rotatedImage[(HEIGHT - 1 - y) * WIDTH + (WIDTH - 1 - x)], `orientation at ${x},${y}`);
    }
  }
});

test('very large coordinate values stay exact without Number conversion', () => {
  const bitmap = new Uint8Array(PIXELS);
  bitmap[0] = bitmap[WIDTH * 7 + 31] = bitmap[PIXELS - 1] = 1;
  const origin = 1n << 2000n;
  const k = origin * 17n + encodeBitmap(bitmap);
  assert.ok(k > BigInt(Number.MAX_SAFE_INTEGER));
  assert.ok(k.toString().length > 600);
  const decoded = decodeCoordinate(k);
  for (let i = 0; i < PIXELS; i++) assert.equal(decoded[i], bitmap[i], `large coordinate pixel ${i}`);
  const groups = binaryGroups(k);
  assert.equal(groups.join('').length, PIXELS);
  for (let x = 0; x < WIDTH; x++) {
    for (let r = 0; r < HEIGHT; r++) assert.equal(groups[x][r], String(bitmap[(HEIGHT - 1 - r) * WIDTH + x]));
  }
});

test('coordinate copy/restore parsing preserves all digits', () => {
  const text = FAMOUS_K.toString();
  const restored = normalizeCoordinate(text);
  assert.equal(restored, FAMOUS_K);
  assert.equal(normalizeCoordinate(`+${text}`), FAMOUS_K);
  assert.equal(normalizeCoordinate(text.replace(/\B(?=(\d{3})+(?!\d))/g, ',')), FAMOUS_K);
  assert.deepEqual(decodeCoordinate(restored), decodeCoordinate(FAMOUS_K));
});

test('share links preserve the complete coordinate and route to the explorer', () => {
  const shared = new URL(coordinateLink(FAMOUS_K, 'https://lab.example/'));
  assert.equal(shared.origin, 'https://lab.example');
  assert.equal(shared.searchParams.get('k'), FAMOUS_K.toString());
  assert.equal(shared.hash, '#explorer');
  assert.equal(normalizeCoordinate(shared.searchParams.get('k')), FAMOUS_K);
  const cleanLink = new URL(coordinateLink(FAMOUS_K, 'https://lab.example/explore'));
  assert.equal(cleanLink.pathname, '/explore');
  assert.equal(cleanLink.searchParams.get('k'), FAMOUS_K.toString());
});

test('validation rejects malformed values and unsafe Number coordinates clearly', () => {
  for (const invalid of ['', '-1', '1.5', '1e20', 'abc', '1,,000']) assert.throws(() => normalizeCoordinate(invalid));
  assert.throws(() => decodeCoordinate(-1n), /non-negative/);
  assert.throws(() => decodeCoordinate(Number.MAX_SAFE_INTEGER + 1), /BigInt|Number/);
  assert.throws(() => encodeBitmap(new Uint8Array(PIXELS - 1)), /exactly 1802/);
  const invalidPixel = blank(); invalidPixel[100] = 2;
  assert.throws(() => encodeBitmap(invalidPixel), /exactly 0 or 1/);
  assert.throws(() => binaryGroups(-17n), /non-negative/);
  assert.throws(() => verifyFormulaBit(0n, 0, -1n), /non-negative/);
  assert.throws(() => coordinateLink(-17n, 'https://lab.example/'), /non-negative/);
  assert.throws(() => createPng(new Uint8Array(PIXELS - 1)), /exactly 1802/);
  assert.throws(() => createPng(blank(), 0), /between 1 and 64/);
});

test('the canonical floored-modulo formula agrees with every decoded pixel', () => {
  const coordinates = Array.from({ length: 34 }, (_, i) => BigInt(i));
  coordinates.push(FAMOUS_K, (1n << 1800n) * 17n + 51n);
  for (const k of coordinates) {
    const image = decodeCoordinate(k);
    for (let screenRow = 0; screenRow < HEIGHT; screenRow++) {
      const y = k + BigInt(HEIGHT - 1 - screenRow);
      for (let x = 0; x < WIDTH; x++) {
        assert.equal(evaluateTupperFormula(x, y), image[screenRow * WIDTH + x] === 1, `formula mismatch at k=${k}, x=${x}, screenRow=${screenRow}`);
      }
    }
  }
  // A useful guard against accidentally omitting floor(mod(...)): q/2^n = .75,
  // but its floored modulo is zero, so this pixel is not set.
  assert.equal(evaluateTupperFormula(0, 53n), false);
});

test('PNG export validates inputs and uses the matching light UI palette', () => {
  assert.throws(() => createPng(new Uint8Array(PIXELS), 65), /between 1 and 64/);
  const invalidPixel = blank(); invalidPixel[17] = 3;
  assert.throws(() => createPng(invalidPixel), /exactly 0 or 1/);

  const previousDocument = globalThis.document;
  const fills = [];
  const context = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    fillRect(x, y, width, height) { fills.push({ color: this.fillStyle, x, y, width, height }); },
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  globalThis.document = { createElement: (tag) => { assert.equal(tag, 'canvas'); return canvas; } };
  try {
    const bitmap = blank(); bitmap[0] = 1;
    assert.equal(createPng(bitmap, 2), canvas);
    assert.equal(canvas.width, WIDTH * 2);
    assert.equal(canvas.height, HEIGHT * 2);
    assert.equal(context.imageSmoothingEnabled, false);
    assert.deepEqual(fills.map((fill) => fill.color), ['#ffffff', '#121314']);
    assert.deepEqual(fills[1], { color: '#121314', x: 0, y: 0, width: 2, height: 2 });
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test('literal formula evaluation supports coordinates not divisible by 17', () => {
  const k = 1n;
  const bitmap = decodeCoordinate(k);
  assert.equal(bitmap.length, WIDTH * HEIGHT);
  for (let row = 0; row < HEIGHT; row++) {
    for (let col = 0; col < WIDTH; col++) {
      assert.equal(bitmap[row * WIDTH + col], Number(verifyFormulaBit(k, col, k + BigInt(HEIGHT - 1 - row))));
    }
  }
  assert.equal(binaryGroups(k), null);
});
