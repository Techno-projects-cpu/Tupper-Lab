import { decodeCoordinatesToBytes, encodeBytesAsCoordinates } from './tupper-transport.js';

export const CRYPTO_FORMAT = 'tupperlabs-aesgcm-tupper-v1';
export const PBKDF2_ITERATIONS = 600_000;
export const MAX_PLAINTEXT_BYTES = 8 * 1024;
const HEADER = Uint8Array.of(84, 76, 67, 49); // ASCII "TLC1"
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const GCM_TAG_BYTES = 16;
const ENVELOPE_OVERHEAD = HEADER.length + SALT_BYTES + NONCE_BYTES + GCM_TAG_BYTES;
const MAX_ENVELOPE_BYTES = MAX_PLAINTEXT_BYTES + ENVELOPE_OVERHEAD;
const MAX_JSON_CHARS = 100_000;

function requireCrypto(cryptoApi) {
  if (!cryptoApi?.subtle || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('Web Crypto is unavailable. Open this demo in a secure browser context (HTTPS or localhost).');
  }
}
function checkPassphrase(passphrase) {
  if (typeof passphrase !== 'string' || [...passphrase].length < 12) {
    throw new Error('Use a passphrase with at least 12 characters.');
  }
}
async function deriveAesKey(passphrase, salt, cryptoApi) {
  const material = await cryptoApi.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return cryptoApi.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
function toEnvelopeBytes(salt, nonce, ciphertext) {
  const bytes = new Uint8Array(HEADER.length + salt.length + nonce.length + ciphertext.length);
  bytes.set(HEADER, 0); bytes.set(salt, HEADER.length); bytes.set(nonce, HEADER.length + salt.length);
  bytes.set(ciphertext, HEADER.length + salt.length + nonce.length);
  return bytes;
}

/** Encrypts locally using Web Crypto AES-256-GCM; Tupper only carries the resulting bytes. */
export async function encryptMessage(plaintext, passphrase, cryptoApi = globalThis.crypto) {
  requireCrypto(cryptoApi); checkPassphrase(passphrase);
  if (typeof plaintext !== 'string') throw new Error('Message must be text.');
  const messageBytes = new TextEncoder().encode(plaintext);
  if (messageBytes.length > MAX_PLAINTEXT_BYTES) throw new Error(`Message limit is ${MAX_PLAINTEXT_BYTES.toLocaleString()} UTF-8 bytes.`);
  const salt = cryptoApi.getRandomValues(new Uint8Array(SALT_BYTES));
  const nonce = cryptoApi.getRandomValues(new Uint8Array(NONCE_BYTES));
  const key = await deriveAesKey(passphrase, salt, cryptoApi);
  const ciphertext = new Uint8Array(await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: HEADER, tagLength: 128 }, key, messageBytes,
  ));
  const envelopeBytes = toEnvelopeBytes(salt, nonce, ciphertext);
  const envelope = {
    format: CRYPTO_FORMAT,
    byteLength: envelopeBytes.length,
    coordinates: encodeBytesAsCoordinates(envelopeBytes),
  };
  return JSON.stringify(envelope, null, 2);
}

/** Validates and decrypts an envelope; wrong passwords or modified ciphertext fail authentication. */
export async function decryptMessage(envelopeText, passphrase, cryptoApi = globalThis.crypto) {
  requireCrypto(cryptoApi); checkPassphrase(passphrase);
  if (typeof envelopeText !== 'string' || envelopeText.length > MAX_JSON_CHARS) throw new Error('Encrypted envelope is missing or too large for this demo.');
  let envelope;
  try { envelope = JSON.parse(envelopeText); } catch { throw new Error('That is not valid TupperLabs encrypted JSON.'); }
  if (!envelope || envelope.format !== CRYPTO_FORMAT || !Number.isSafeInteger(envelope.byteLength) || envelope.byteLength < ENVELOPE_OVERHEAD || envelope.byteLength > MAX_ENVELOPE_BYTES) {
    throw new Error('Unsupported or malformed encrypted envelope.');
  }
  const bytes = decodeCoordinatesToBytes(envelope.coordinates, envelope.byteLength);
  if (!HEADER.every((byte, index) => bytes[index] === byte)) throw new Error('Encrypted payload header is invalid.');
  const saltStart = HEADER.length, nonceStart = saltStart + SALT_BYTES, ciphertextStart = nonceStart + NONCE_BYTES;
  const salt = bytes.slice(saltStart, nonceStart), nonce = bytes.slice(nonceStart, ciphertextStart), ciphertext = bytes.slice(ciphertextStart);
  if (ciphertext.length < GCM_TAG_BYTES) throw new Error('Encrypted payload is incomplete.');
  try {
    const key = await deriveAesKey(passphrase, salt, cryptoApi);
    const plaintext = await cryptoApi.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce, additionalData: HEADER, tagLength: 128 }, key, ciphertext,
    );
    return new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
  } catch {
    throw new Error('Decryption failed: wrong passphrase or damaged/tampered encrypted data.');
  }
}
