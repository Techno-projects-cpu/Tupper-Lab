import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptMessage, encryptMessage, MAX_PLAINTEXT_BYTES } from '../src/crypto-demo.js';
import { decodeCoordinatesToBytes, encodeBytesAsCoordinates } from '../src/tupper-transport.js';

test('AES-GCM envelope round-trips through Tupper coordinates and uses a fresh random salt/nonce', async () => {
  const message = 'A tiny secret, with a pixel-sized carrier. 🔐';
  const password = 'a-long-demo-passphrase-please';
  const first = await encryptMessage(message, password);
  const second = await encryptMessage(message, password);
  assert.notEqual(first, second);
  assert.equal(await decryptMessage(first, password), message);
});

test('wrong passphrase and modified encrypted payload are rejected', async () => {
  const envelopeText = await encryptMessage('authenticated, not disguised by a giant integer', 'correct-horse-battery-staple');
  await assert.rejects(() => decryptMessage(envelopeText, 'incorrect-horse-battery-staple'), /wrong passphrase or damaged/);
  const envelope = JSON.parse(envelopeText);
  const bytes = decodeCoordinatesToBytes(envelope.coordinates, envelope.byteLength);
  bytes[bytes.length - 1] ^= 1;
  envelope.coordinates = encodeBytesAsCoordinates(bytes);
  await assert.rejects(() => decryptMessage(JSON.stringify(envelope), 'correct-horse-battery-staple'), /wrong passphrase or damaged/);
});

test('limits payload size and enforces passphrase length', async () => {
  await assert.rejects(() => encryptMessage('x'.repeat(MAX_PLAINTEXT_BYTES + 1), 'long-enough-demo-password'), /Message limit/);
  await assert.rejects(() => encryptMessage('hello', 'short'), /at least 12/);
});
