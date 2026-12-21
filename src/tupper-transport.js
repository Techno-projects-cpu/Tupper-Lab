import { WIDTH, HEIGHT, PIXELS, decodeCoordinate, encodeBitmap } from './math.js';

export const TUPPER_BLOCK_BYTES = Math.floor(PIXELS / 8); // 225 bytes; two spare bits per 106 × 17 bitmap.
const MAX_BLOCK_INTEGER = 1n << BigInt(PIXELS);
const MAX_COORDINATE_DIGITS = 600;

/** Encode arbitrary bytes as consecutive exact Tupper coordinates. */
export function encodeBytesAsCoordinates(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error('Payload must be a Uint8Array.');
  const coordinates = [];
  for (let start = 0; start < bytes.length; start += TUPPER_BLOCK_BYTES) {
    const bitmap = new Uint8Array(PIXELS);
    const length = Math.min(TUPPER_BLOCK_BYTES, bytes.length - start);
    for (let byteOffset = 0; byteOffset < length; byteOffset++) {
      const value = bytes[start + byteOffset];
      for (let bit = 0; bit < 8; bit++) {
        if ((value & (1 << (7 - bit))) === 0) continue;
        const bitIndex = byteOffset * 8 + bit;
        const x = Math.floor(bitIndex / HEIGHT), row = HEIGHT - 1 - (bitIndex % HEIGHT);
        bitmap[row * WIDTH + x] = 1;
      }
    }
    coordinates.push(encodeBitmap(bitmap).toString());
  }
  return coordinates;
}

/** Rebuild an exact byte stream from Tupper coordinates produced above. */
export function decodeCoordinatesToBytes(coordinates, byteLength) {
  if (!Number.isSafeInteger(byteLength) || byteLength < 0) throw new Error('Invalid payload byte length.');
  if (!Array.isArray(coordinates) || coordinates.length !== Math.ceil(byteLength / TUPPER_BLOCK_BYTES)) {
    throw new Error('Coordinate count does not match the declared payload length.');
  }
  const output = new Uint8Array(byteLength);
  coordinates.forEach((raw, blockIndex) => {
    if (typeof raw !== 'string' || raw.length > MAX_COORDINATE_DIGITS || !/^\d+$/.test(raw)) {
      throw new Error(`Coordinate ${blockIndex + 1} is not a valid bounded decimal integer.`);
    }
    const k = BigInt(raw);
    if (k % 17n !== 0n) throw new Error(`Coordinate ${blockIndex + 1} is not aligned to 17.`);
    const packed = k / 17n;
    if (packed >= MAX_BLOCK_INTEGER) throw new Error(`Coordinate ${blockIndex + 1} exceeds the 1,802-bit bitmap capacity.`);
    const bitmap = decodeCoordinate(k);
    const length = Math.min(TUPPER_BLOCK_BYTES, byteLength - blockIndex * TUPPER_BLOCK_BYTES);
    for (let byteOffset = 0; byteOffset < length; byteOffset++) {
      let value = 0;
      for (let bit = 0; bit < 8; bit++) {
        const bitIndex = byteOffset * 8 + bit;
        const x = Math.floor(bitIndex / HEIGHT), row = HEIGHT - 1 - (bitIndex % HEIGHT);
        value = (value << 1) | bitmap[row * WIDTH + x];
      }
      output[blockIndex * TUPPER_BLOCK_BYTES + byteOffset] = value;
    }
  });
  return output;
}
