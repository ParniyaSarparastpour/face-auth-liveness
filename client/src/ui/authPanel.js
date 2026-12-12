import { api } from '../api.js';
import { runChallenge } from '../liveness/active/challenge.js';
import { t, localDigits, onLanguageChange } from '../i18n.js';
import { createPipeline } from './pipeline.js';
import { EVAL_MODE } from './evalPanel.js';
import { runHandChallenge } from '../liveness/active/handChallenge.js';
import { supportsVoice } from '../support.js';

const ENROLL_SAMPLES = 5;
const VERIFY_SAMPLES = 3;

const USER_ID = /^[a-zA-Z0-9._-]{3,32}$/;


const isValidPassiveScore = (score) =>
  Number.isFinite(score) &&
  score >= 0 &&
  score <= 1;

const lowest = (scores) => {
  if (
    !Array.isArray(scores) ||
    scores.length === 0 ||
    !scores.every(isValidPassiveScore)
  ) {
    return null;
  }

  return Math.min(...scores);
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));


export function setupAuthPanel(app) {
  const userIdInput = document.querySelector('#user-id');
  const consentBox = document.querySelector('#consent');
  const buttons = document.querySelectorAll('#auth-form button');
  const result = document.querySelector('#auth-result');
  const challengeBox = document.querySelector('#challenge');
  const pipeline = createPipeline(document.querySelector('#pipeline'));

  function summarizeScores(scores) {
    const valid = scores.filter(isValidPassiveScore);

    return {
      count: scores.length,
      validCount: valid.length,
      invalidCount: scores.length - valid.length,
      belowThreshold: valid.filter(
        (score) => score < 0.5
      ).length,
      min: valid.length
        ? Math.min(...valid)
        : null,
      max: valid.length
        ? Math.max(...valid)
        : null,
      mean: valid.length
        ? valid.reduce((sum, score) =>
            sum + score, 0) / valid.length
        : null,
    };
  }

  function finalizePassiveScores(scores) {
    const hasAttempt =
      typeof app.finishPassiveAttempt === 'function';

    const attemptScore = hasAttempt
      ? app.finishPassiveAttempt()
      : null;

    const finalScore = lowest(
      hasAttempt
        ? [...scores, attemptScore]
        : scores
    );

    if (EVAL_MODE) {
      console.info('PASSIVE_FINAL:', JSON.stringify({
        capture: summarizeScores(
          scores.slice(0, diagnosticCaptureCount)
        ),
        challenge: summarizeScores(
          scores.slice(diagnosticCaptureCount)
        ),
        attemptScore,
        finalScore,
      }));
    }

    return finalScore;
  }

  let diagnosticCaptureCount = 0;

  const methodPicker =
    document.querySelector('#active-method');

  const selectedMethod = () =>
    methodPicker.querySelector(
      'input[name="active-method"]:checked'
    )?.value ?? 'voice';

  pipeline.setMethod(selectedMethod());


  // Messages are kept as functions, so they can be re-written in the other
  // language when the user switches.
  let lastMessage = () => '';
  let lastKind = '';
  const show = (message, kind = '') => {
    lastMessage = typeof message === 'function' ? message : () => message;
    lastKind = kind;
    result.textContent = lastMessage();
    result.className = `auth-result ${kind}`;
  };
  onLanguageChange(() => show(lastMessage, lastKind));
  methodPicker.addEventListener('change', () => {
  pipeline.setMethod(selectedMethod());
  pipeline.reset();
  show('');
});

  // Text on top of the video during the reading challenge.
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

  // Disables the buttons while an action runs and explains any error.
  const run = (action) => async () => {
    const userId = userIdInput.value.trim();
    if (!USER_ID.test(userId)) return show(() => t('msg.idRule'), 'bad');
    buttons.forEach((b) => (b.disabled = true));
    methodPicker.disabled = true;
    try {
      await action(userId);
    } catch (error) {
      console.error(error);
      const known = error.code && t(`err.${error.code}`) !== `err.${error.code}`;
      show(() => (known ? t(`err.${error.code}`) : error.message), 'bad');
    } finally {
      app.cancelPassiveAttempt?.();

      buttons.forEach((b) => (b.disabled = false));
      methodPicker.disabled = false;
    }
  };

  // Stage 1: wait until every quality check is green (at most 20 s).
  const waitForGoodFrame = async () => {
    pipeline.set('quality', 'running');
    const deadline = performance.now() + 20000;
    while (
      !app.qualityOk() ||
      !isValidPassiveScore(app.passiveScore())
    ) {
      if (performance.now() > deadline) {
        pipeline.fail('quality');
        throw Object.assign(new Error('Timed out.'), { code: 'timeout' });
      }
      await sleep(100);
    }
    pipeline.set('quality', 'done');
  };

  // Stage 2: takes `count` embeddings and, at each one, the passive liveness
  // score. The face must look live during the whole capture, so we keep the
  // LOWEST score; null if any score was missing.
  const capture = async (count, messageKey) => {
    pipeline.set('passive', 'running');
    const scores = [];
    const embeddings = await app.sampler.collect(count, {
      onProgress: (done, total, evidence) => {
        show(() => t(messageKey, { done: localDigits(done), total: localDigits(total) }));
        if (done > 0) {
          scores.push(
            isValidPassiveScore(evidence)
              ? evidence
              : null
          );
        }
      },
    });
    diagnosticCaptureCount = scores.length;

    return { embeddings, scores };
  };

  // Stage 3: the reading challenge; every 250 ms also takes the passive score.

  const readChallenge = async (challenge) => {
    pipeline.set('active', 'running');

    const scores = [app.passiveScore()];

    const timer = setInterval(
      () => scores.push(app.passiveScore()),
      250
    );

    try {
      const signals =
        challenge.method === 'hand'
          ? await runHandChallenge(
              challenge,
              app.handRecorder,
              display
            )
          : await runChallenge(
              challenge,
              app.activeRecorder,
              display
            );

      scores.push(app.passiveScore());

      return { signals, scores };

    } catch (error) {
      pipeline.fail('active');

      if (challenge.method === 'hand') {
        error.code = 'hand_failed';
      }

      throw error;

    } finally {
      clearInterval(timer);
    }
  };


  // Shows the server's verdict on every stage and one clear message.

  const showVerdict = (userId, r, totalMs) => {
    const { scores, failedStage } = r.decision;

    const method = r.activeMethod
      ?? r.active?.method
      ?? 'voice';

    pipeline.setMethod(method);

    pipeline.set(
      'passive',
      scores.passive >= 0.5 ? 'done' : 'failed'
    );

    pipeline.set(
      'active',
      scores.active >= 0.5 ? 'done' : 'failed'
    );

    pipeline.set(
      'match',
      scores.face >= 0.5 ? 'done' : 'failed'
    );

    pipeline.set(
      'decision',
      r.accepted ? 'done' : 'failed'
    );

    const activeReason = method === 'hand'
      ? 'reject.hand'
      : ({
          'no speech detected': 'reject.noSpeech',
          'lips are not moving': 'reject.noLips',
        }[r.active.reason] ?? 'reject.noSync');

    const reasonKey = {
      passive: r.passiveScore === null
        ? 'err.passive_unavailable'
        : 'reject.passive',
      match: 'reject.match',
      active: activeReason,
    }[failedStage] ?? 'err.invalid_request';

    const details = () => {
      const common = {
        d: localDigits(r.distance.toFixed(3)),

        p: r.passiveScore === null
          ? '—'
          : localDigits(r.passiveScore.toFixed(2)),

        ms: localDigits(Math.round(totalMs)),
      };

      if (method === 'hand') {
        return t('msg.handDetails', {
          ...common,
          n: localDigits(r.active.target),
          h: localDigits(
            Math.round(r.active.holdMs)
          ),
        });
      }

      return t('msg.details', {
        ...common,
        r: Number.isFinite(r.active.correlation)
          ? localDigits(
              r.active.correlation.toFixed(2)
            )
          : '—',
      });
    };

    show(
      () =>
        `${r.accepted
          ? t('msg.accepted', { user: userId })
          : t(reasonKey)}\n${details()}`,

      r.accepted ? 'ok' : 'bad'
    );
  };


// Enrollment: capture and store a new face template.
document.querySelector('#enroll-btn').addEventListener(
  'click',
  run(async (userId) => {
    if (!consentBox.checked) {
      return show(() => t('msg.consent'), 'bad');
    }

    pipeline.reset();

    await waitForGoodFrame();

    if (
      app.beginPassiveAttempt &&
      app.beginPassiveAttempt() !== true
    ) {
      throw Object.assign(
        new Error('Passive evidence is not ready.'),
        { code: 'passive_unavailable' }
      );
    }

    const { embeddings, scores } = await capture(
      ENROLL_SAMPLES,
      'msg.enrolling'
    );

    pipeline.set('active', 'skipped');
    pipeline.set('match', 'skipped');

    try {
      await api.enroll(
        userId,
        embeddings,
        true,
        finalizePassiveScores(scores)
      );
    } catch (error) {
      pipeline.fail(
        error.code === 'attack_suspected'
          ? 'passive'
          : 'decision'
      );

      throw error;
    }

    pipeline.set('passive', 'done');
    pipeline.set('decision', 'done');

    show(
      () => t('msg.enrolled', {
        user: userId,
        n: localDigits(embeddings.length)
      }),
      'ok'
    );
  })
);


  document.querySelector('#verify-btn').addEventListener(
    'click',
    run(async (userId) => {
      const method = selectedMethod();

      pipeline.setMethod(method);
      pipeline.reset();

      const start = performance.now();

      if (
        method === 'voice' &&
        !supportsVoice()
      ) {
        pipeline.fail('active');

        throw Object.assign(
          new Error('Voice verification is unavailable.'),
          { code: 'voice_unsupported' }
        );
      }

      // Load the hand model only when required.
      if (method === 'hand') {
        show(() => t('msg.loadingHand'));

        try {
          await app.prepareHandDetector();
        } catch (error) {
          pipeline.fail('active');

          throw Object.assign(
            new Error('Cannot load the hand model.'),
            { code: 'hand_failed' }
          );
        }
      }

      await waitForGoodFrame();

    if (
      app.beginPassiveAttempt &&
      app.beginPassiveAttempt() !== true
    ) {
      throw Object.assign(
        new Error('Passive evidence is not ready.'),
        { code: 'passive_unavailable' }
      );
    }

      // Capture face embeddings and passive scores.
      const face = await capture(
        VERIFY_SAMPLES,
        'msg.verifying'
      );

      const captureMs =
        performance.now() - start;

      const threshold =
        app.passiveThreshold();

      const passiveNow =
        lowest(face.scores);

      if (
        !EVAL_MODE &&
        threshold !== null &&
        passiveNow !== null &&
        passiveNow < threshold
      ) {
        pipeline.fail('passive');

        return show(
          () => t('msg.earlyPassive'),
          'bad'
        );
      }

      pipeline.set('passive', 'done');

      // Request the selected server challenge.
      show(() =>
        t(method === 'hand'
          ? 'msg.handSoon'
          : 'msg.readSoon')
      );

      const challengeStart =
        performance.now();

      const challenge = await api.challenge(
        userId,
        method
      );

      if (challenge.method !== method) {
        pipeline.fail('active');

        throw Object.assign(
          new Error('Challenge method mismatch.'),
          { code: 'active_challenge_failed' }
        );
      }

      // Run the selected active liveness method.
      const reading =
        await readChallenge(challenge);

      if (reading.signals.faceLost) {
        pipeline.fail('active');

        return show(
          () => t(method === 'hand'
            ? 'msg.handFaceLost'
            : 'msg.faceLost'),
          'bad'
        );
      }

      const challengeMs =
        performance.now() - challengeStart;

      // Build the method-specific response.
      let active;

      if (method === 'hand') {
        active = {
          method: 'hand',
          challengeId: challenge.challengeId,
          samples: reading.signals.samples,
        };
      } else {
        const {
          stepMs,
          revealIndex,
          mouth,
          audio,
        } = reading.signals;

        active = {
          method: 'voice',
          challengeId: challenge.challengeId,
          stepMs,
          revealIndex,
          mouth,
          audio,
        };
      }

      // Collect evaluation labels and timings.
      pipeline.set('match', 'running');

      show(() => t('msg.matching'));

      const requestStart =
        performance.now();

      const clientTimeMs =
        performance.now() - start;

      const labels = app.evalLabels();
      const perf = app.perfSnapshot();

      const evaluation = labels && {
        ...labels,
        timings: {
          captureMs,
          challengeMs,
          fps: perf.fps,
          ...Object.fromEntries(
            Object.entries(perf.stages).map(
              ([k, v]) => [`${k}Ms`, v]
            )
          ),
        },
      };

      // Server-side verification and score fusion.
      let r;

      try {
        r = await api.verify(
          userId,
          face.embeddings,
          clientTimeMs,
          finalizePassiveScores([
            ...face.scores,
            ...reading.scores,
          ]),
          active,
          evaluation
        );
      } catch (error) {
        if (error.code === 'challenge_failed') {
          error.code = 'active_challenge_failed';
          pipeline.fail('active');
        } else {
          pipeline.fail('decision');
        }

        throw error;
      }

      const requestMs =
        performance.now() - requestStart;

      console.info('Verify timings (ms):', {
        method,
        captureMs,
        challengeMs,
        requestMs,
        serverMs: r.serverMs,
      });

      showVerdict(
        userId,
        r,
        performance.now() - start
      );
    })
  );


  document.querySelector('#delete-btn').addEventListener(
    'click',
    run(async (userId) => {
      if (!confirm(t('msg.confirmDelete', { user: userId }))) return;
      await api.deleteUser(userId);
      pipeline.reset();
      show(() => t('msg.deleted', { user: userId }), 'ok');
    }),
  );
}