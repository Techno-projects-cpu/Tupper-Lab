import './site.js';
import { decryptMessage, encryptMessage, MAX_PLAINTEXT_BYTES } from './crypto-demo.js';

const $ = (id) => document.getElementById(id);
const encoder = new TextEncoder();
const encryptTab = $('encrypt-tab'), decryptTab = $('decrypt-tab');
function setMode(mode) {
  const encrypting = mode === 'encrypt';
  encryptTab.classList.toggle('active', encrypting); decryptTab.classList.toggle('active', !encrypting);
  encryptTab.setAttribute('aria-selected', String(encrypting)); decryptTab.setAttribute('aria-selected', String(!encrypting));
  $('encrypt-panel').hidden = !encrypting; $('decrypt-panel').hidden = encrypting;
  $('crypto-status').textContent = '';
}
encryptTab.addEventListener('click', () => setMode('encrypt'));
decryptTab.addEventListener('click', () => setMode('decrypt'));
$('message-input').addEventListener('input', () => {
  const length = encoder.encode($('message-input').value).length;
  $('message-size').textContent = `${length.toLocaleString()} / ${MAX_PLAINTEXT_BYTES.toLocaleString()} bytes`;
  $('message-size').classList.toggle('over-limit', length > MAX_PLAINTEXT_BYTES);
});
function setStatus(message, kind = '') {
  const status = $('crypto-status'); status.textContent = message; status.dataset.kind = kind;
}
function setBusy(button, busy, label) {
  button.disabled = busy;
  if (busy) { button.dataset.idleMarkup = button.innerHTML; button.textContent = label; }
  else if (button.dataset.idleMarkup) { button.innerHTML = button.dataset.idleMarkup; delete button.dataset.idleMarkup; }
}
async function copy(text, success) {
  try { await navigator.clipboard.writeText(text); setStatus(success, 'success'); }
  catch {
    const field = document.createElement('textarea'); field.value = text; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.append(field); field.select();
    const copied = document.execCommand('copy'); field.remove(); setStatus(copied ? success : 'Copy was blocked by this browser.', copied ? 'success' : 'error');
  }
}
$('encrypt-button').addEventListener('click', async (event) => {
  const button = event.currentTarget, message = $('message-input').value;
  const passphrase = $('encrypt-passphrase').value, confirmation = $('confirm-passphrase').value;
  if (passphrase !== confirmation) return setStatus('Those passphrases do not match.', 'error');
  if (encoder.encode(message).length > MAX_PLAINTEXT_BYTES) return setStatus('Message exceeds the 8 KiB UTF-8 limit.', 'error');
  $('encrypt-result').hidden = true; setBusy(button, true, 'Encrypting locally…');
  setStatus('Deriving a key and encrypting in this browser. This may take a moment…');
  try {
    $('encrypted-output').value = await encryptMessage(message, passphrase);
    $('encrypt-result').hidden = false;
    setStatus('Encrypted and encoded. Save the complete JSON and remember the passphrase; neither can be recovered for you.', 'success');
  } catch (error) { setStatus(error.message || 'Encryption failed.', 'error'); }
  finally { $('encrypt-passphrase').value = ''; $('confirm-passphrase').value = ''; setBusy(button, false); }
});
$('decrypt-button').addEventListener('click', async (event) => {
  const button = event.currentTarget, passphrase = $('decrypt-passphrase').value;
  $('decrypt-result').hidden = true; setBusy(button, true, 'Verifying locally…');
  setStatus('Checking the encrypted envelope and deriving the key. This may take a moment…');
  try {
    $('plaintext-output').value = await decryptMessage($('envelope-input').value, passphrase);
    $('decrypt-result').hidden = false;
    setStatus('Authentication succeeded. The plaintext is shown only in this page.', 'success');
  } catch (error) { setStatus(error.message || 'Decryption failed.', 'error'); }
  finally { $('decrypt-passphrase').value = ''; setBusy(button, false); }
});
$('copy-envelope').addEventListener('click', () => copy($('encrypted-output').value, 'Encrypted envelope copied.'));
$('copy-plaintext').addEventListener('click', () => copy($('plaintext-output').value, 'Plaintext copied.'));
