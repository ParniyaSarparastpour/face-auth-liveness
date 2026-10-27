import { api } from '../api.js';

const ENROLL_SAMPLES = 5;
const VERIFY_SAMPLES = 3;


const USER_ID = /^[a-zA-Z0-9._-]{3,32}$/;


export function setupAuthPanel(sampler, getPassiveScore) {
  const userIdInput = document.querySelector('#user-id');
  const consentBox = document.querySelector('#consent');
  const buttons = document.querySelectorAll('#auth-form button');
  const result = document.querySelector('#auth-result');

  const show = (text, kind = '') => {
    result.textContent = text;
    result.className = `auth-result ${kind}`;
  };

 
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

 
  const capture = async (count, verb) => {
    const scores = [];
    const embeddings = await sampler.collect(count, {
      onProgress: (done, total) => {
        show(`${verb}: look at the camera… ${done}/${total}`);
        if (done > 0) scores.push(getPassiveScore());
      },
    });
    const passiveScore = scores.includes(null) ? null : Math.min(...scores);
    return { embeddings, passiveScore };
  };

  document.querySelector('#enroll-btn').addEventListener(
    'click',
    run(async (userId) => {
      if (!consentBox.checked) return show('Please accept the consent box to enroll.', 'bad');
      const { embeddings, passiveScore } = await capture(ENROLL_SAMPLES, 'Enrolling');
      await api.enroll(userId, embeddings, true, passiveScore);
      show(`Enrolled "${userId}" with ${embeddings.length} samples.`, 'ok');
    }),
  );

  document.querySelector('#verify-btn').addEventListener(
    'click',
    run(async (userId) => {
      const start = performance.now();
      const { embeddings, passiveScore } = await capture(VERIFY_SAMPLES, 'Verifying');
      const clientTimeMs = performance.now() - start;
      const r = await api.verify(userId, embeddings, clientTimeMs, passiveScore);
      const liveness = r.passiveScore === null ? 'n/a' : r.passiveScore.toFixed(2);
      const details = `distance ${r.distance.toFixed(3)}, liveness ${liveness}, ${Math.round(clientTimeMs)} ms`;
      if (r.accepted) show(`✓ Accepted: ${details}`, 'ok');
      else if (!r.live) show(`✗ Rejected (presentation attack suspected): ${details}`, 'bad');
      else show(`✗ Rejected (face does not match): ${details}`, 'bad');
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