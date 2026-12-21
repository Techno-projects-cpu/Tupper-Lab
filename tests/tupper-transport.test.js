import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeBytesAsCoordinates, decodeCoordinatesToBytes, TUPPER_BLOCK_BYTES } from '../src/tupper-transport.js';

test('Tupper transport round-trips a byte stream through exact coordinates', () => {
  const bytes = Uint8Array.from([0, 1, 2, 127, 128, 254, 255]);
  const coordinates = encodeBytesAsCoordinates(bytes);
  assert.equal(encodeBytesAsCoordinates(Uint8Array.of(0x80))[0], '17');
  assert.equal(coordinates.length, 1);
  assert.deepEqual(decodeCoordinatesToBytes(coordinates, bytes.length), bytes);
});

test('Tupper transport splits and rejoins payloads across full 225-byte bands', () => {
  const bytes = Uint8Array.from({ length: TUPPER_BLOCK_BYTES * 2 + 19 }, (_, i) => (i * 73 + 19) & 255);
  const coordinates = encodeBytesAsCoordinates(bytes);
  assert.equal(coordinates.length, 3);
  assert.ok(coordinates.every((coordinate) => /^\d+$/.test(coordinate)));
  assert.deepEqual(decodeCoordinatesToBytes(coordinates, bytes.length), bytes);
});

test('transport rejects malformed coordinates and incorrect block counts', () => {
  assert.throws(() => decodeCoordinatesToBytes([], 1), /Coordinate count/);
  assert.throws(() => decodeCoordinatesToBytes(['18'], 1), /aligned to 17/);
  assert.throws(() => decodeCoordinatesToBytes(['not-a-number'], 1), /decimal integer/);
  assert.throws(() => decodeCoordinatesToBytes(['17'], -1), /byte length/);
});
