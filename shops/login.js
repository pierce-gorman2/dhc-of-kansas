// Stretches the password here, so the password itself never leaves this device.
const form = document.getElementById('login');
const error = document.getElementById('login-error');
const button = form.querySelector('button');
const params = JSON.parse(form.dataset.params);
const bytes = (hex) => Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  error.hidden = true;
  button.disabled = true;
  button.textContent = 'Checking…';
  try {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(form.password.value.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']);
    const proofs = await Promise.all(params.map(async ({ iterations, salt }) =>
      hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations }, key, 256))));
    const res = await fetch('/shops/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proofs }) });
    if (res.ok) { location.reload(); return; }
    error.textContent = (await res.json()).error;
  } catch {
    error.textContent = 'Could not reach the site. Check your connection and try again.';
  }
  error.hidden = false;
  button.disabled = false;
  button.textContent = 'Log in';
  form.password.select();
});
