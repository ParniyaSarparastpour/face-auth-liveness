import { api } from '../api.js';

const ENROLL_SAMPLES = 5;
const VERIFY_SAMPLES = 3;

const USER_ID = /^[a-zA-Z0-9._-]{3,32}$/;


export function setupAuthPanel(sampler) {
  const userIdInput = document.querySelector('#user-id');
  const consentBox = document.querySelector('#consent');
  const buttons = document.querySelectorAll('#auth-form button');
  const result = document.querySelector('#auth-result');

  const show = (text, kind = '') => {
    result.textContent = text;
    result.className = `auth-result ${kind}`;
  };

  // Disables the buttons while an action runs and reports any error.
  const run = (action) => async () => {
    const userId = userIdInput.value.trim();
    if (!USER_ID.test(userId)) {
      return show('User ID must be 3-32 letters, digits, ".", "_" or "-".', 'bad');
    }
    buttons.forEach((b) => (b.disabled = true));
    try {
      await action(userId);
    } catch (error) {
      show(error.message, 'bad');
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  };

  const progress = (verb) => (done, total) => show(`${verb}: look at the camera… ${done}/${total}`);

  document.querySelector('#enroll-btn').addEventListener(
    'click',
    run(async (userId) => {
      if (!consentBox.checked) return show('Please accept the consent box to enroll.', 'bad');
      const embeddings = await sampler.collect(ENROLL_SAMPLES, { onProgress: progress('Enrolling') });
      await api.enroll(userId, embeddings, true);
      show(`Enrolled "${userId}" with ${embeddings.length} samples.`, 'ok');
    }),
  );

  document.querySelector('#verify-btn').addEventListener(
    'click',
    run(async (userId) => {
      const start = performance.now();
      const embeddings = await sampler.collect(VERIFY_SAMPLES, { onProgress: progress('Verifying') });
      const clientTimeMs = performance.now() - start;
      const r = await api.verify(userId, embeddings, clientTimeMs);
      const details = `distance ${r.distance.toFixed(3)} (threshold ${r.threshold}), ${Math.round(clientTimeMs)} ms`;
      show(r.accepted ? `✓ Accepted: ${details}` : `✗ Rejected: ${details}`, r.accepted ? 'ok' : 'bad');
    }),
  );

  document.querySelector('#delete-btn').addEventListener(
    'click',
    run(async (userId) => {
      if (!confirm(`Delete all stored data for "${userId}"?`)) return;
      await api.deleteUser(userId);
      show(`Deleted data for "${userId}".`, 'ok');
    }),
  );
}