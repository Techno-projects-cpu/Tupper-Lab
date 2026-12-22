import test from 'node:test';
import assert from 'node:assert/strict';
import { fitRotatedBitmapScale, pixelIndexAtClientPoint } from '../src/studio-view.js';

const width = 106, height = 17;
const horizontal = { left: 10, top: 20, width: 424, height: 68, right: 434, bottom: 88 };
const portrait = { left: 100, top: 50, width: 68, height: 424, right: 168, bottom: 474 };

test('rotated fullscreen fit preserves square pixels and the bitmap aspect ratio', () => {
  for (const [viewportWidth, viewportHeight] of [[800, 1000], [1200, 700]]) {
    const scale = fitRotatedBitmapScale(viewportWidth, viewportHeight, width, height);
    const visibleWidth = height * scale;
    const visibleHeight = width * scale;
    assert.ok(visibleWidth <= viewportWidth + 1e-9);
    assert.ok(visibleHeight <= viewportHeight + 1e-9);
    assert.ok(Math.abs((width * scale) / width - (height * scale) / height) < 1e-12);
    assert.equal(visibleHeight / visibleWidth, width / height);
  }
});

test('fullscreen fitting rejects invalid dimensions', () => {
  assert.throws(() => fitRotatedBitmapScale(0, 640, width, height), /finite and positive/);
});

test('normal studio input maps corners to the expected bitmap corners', () => {
  assert.equal(pixelIndexAtClientPoint(12, 22, horizontal, width, height), 0);
  assert.equal(pixelIndexAtClientPoint(432, 86, horizontal, width, height), width * height - 1);
});

test('portrait fullscreen input maps rotated screen corners back to original bitmap axes', () => {
  assert.equal(pixelIndexAtClientPoint(166, 52, portrait, width, height, true), 0);
  assert.equal(pixelIndexAtClientPoint(102, 52, portrait, width, height, true), (height - 1) * width);
  assert.equal(pixelIndexAtClientPoint(166, 472, portrait, width, height, true), width - 1);
  assert.equal(pixelIndexAtClientPoint(102, 472, portrait, width, height, true), width * height - 1);
});

test('pointer coordinates outside the canvas clamp to its nearest edge', () => {
  assert.equal(pixelIndexAtClientPoint(-20, -10, horizontal, width, height), 0);
  assert.equal(pixelIndexAtClientPoint(1000, 900, horizontal, width, height), width * height - 1);
});

test('invalid rectangles and dimensions are rejected', () => {
  assert.throws(() => pixelIndexAtClientPoint(0, 0, { left: 0, top: 0, right: 0, width: 0, height: 1 }, width, height), /finite and positive/);
});
