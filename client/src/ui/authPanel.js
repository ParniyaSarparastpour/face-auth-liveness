import { api } from '../api.js';
import { runChallenge } from '../liveness/active/challenge.js';

const ENROLL_SAMPLES = 5;
const VERIFY_SAMPLES = 3;

const USER_ID = /^[a-zA-Z0-9._-]{3,32}$/;


const lowest = (scores) => (scores.includes(null) ? null : Math.min(...scores));


export function setupAuthPanel(sampler, getPassiveScore, activeRecorder) {
  const userIdInput = document.querySelector('#user-id');
  const consentBox = document.querySelector('#consent');
  const buttons = document.querySelectorAll('#auth-form button');
  const result = document.querySelector('#auth-result');
  const challengeBox = document.querySelector('#challenge');

  const show = (text, kind = '') => {
    result.textContent = text;
    result.className = `auth-result ${kind}`;
  };

  const display = {
    show(text, kind = '') {
      challengeBox.textContent = text;
      challengeBox.className = `challenge ${kind}`;
      challengeBox.hidden = false;
    },
    hide() {
      challengeBox.hidden = true;
    },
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
    return { embeddings, scores };
  };


  const readChallenge = async (challenge) => {
    const scores = [];
    const timer = setInterval(() => scores.push(getPassiveScore()), 250);
    try {
      const signals = await runChallenge(challenge, activeRecorder, display);
      return { signals, scores };
    } finally {
      clearInterval(timer);
    }
  };

  document.querySelector('#enroll-btn').addEventListener(
    'click',
    run(async (userId) => {
      if (!consentBox.checked) return show('Please accept the consent box to enroll.', 'bad');
      const { embeddings, scores } = await capture(ENROLL_SAMPLES, 'Enrolling');
      await api.enroll(userId, embeddings, true, lowest(scores));
      show(`Enrolled "${userId}" with ${embeddings.length} samples.`, 'ok');
    }),
  );

  document.querySelector('#verify-btn').addEventListener(
    'click',
    run(async (userId) => {
      const start = performance.now();
      const face = await capture(VERIFY_SAMPLES, 'Verifying');

      show('Reading check: read the digits aloud when they appear…');
      const challenge = await api.challenge(userId);
      const reading = await readChallenge(challenge);
      if (reading.signals.faceLost) {
        return show('✗ Your face left the camera view during the reading. Please try again.', 'bad');
      }
      const clientTimeMs = performance.now() - start;

      const { stepMs, revealIndex, mouth, audio } = reading.signals;
      const r = await api.verify(
        userId,
        face.embeddings,
        clientTimeMs,
        lowest([...face.scores, ...reading.scores]),
        { challengeId: challenge.challengeId, stepMs, revealIndex, mouth, audio },
      );

      const liveness = r.passiveScore === null ? 'n/a' : r.passiveScore.toFixed(2);
      const details =
        `distance ${r.distance.toFixed(3)}, liveness ${liveness}, ` +
        `lip-sync ${r.active.correlation.toFixed(2)}, ${Math.round(clientTimeMs)} ms`;
      if (r.accepted) show(`✓ Accepted: ${details}`, 'ok');
      else if (!r.matched) show(`✗ Rejected (face does not match): ${details}`, 'bad');
      else if (!r.live) show(`✗ Rejected (presentation attack suspected): ${details}`, 'bad');
      else show(`✗ Rejected (reading check: ${r.active.reason}): ${details}`, 'bad');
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