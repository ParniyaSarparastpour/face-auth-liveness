import express from 'express';
import { fileURLToPath } from 'node:url';
import { DEMO_MODE, protectDemo } from './demoSecurity.js';
import {
  PORT, MATCH_THRESHOLD, LIVENESS_THRESHOLD, ENROLL_SAMPLES, VERIFY_SAMPLES, LIP_SYNC,
} from './config.js';
import { saveUser, getTemplate, listUsers, deleteUser, logAttempt, listAttempts } from './db.js';
import { euclideanDistance, cosineDistance, meanVector } from './matching.js';

import {
  isValidUserId,
  isValidEmbeddingList,
  isValidScore,
  isValidActive,
  isValidEvaluation,
  isValidActiveMethod,
} from './validation.js';

import {
  createChallenge,
  consumeChallenge,
} from './challenges.js';

import { analyzeLipSync } from './lipSync.js';
import { analyzeHandGesture } from './handGesture.js';
import { decide } from './decision.js';


const app = express();

app.disable('x-powered-by');
app.use(protectDemo);
app.use(express.json({ limit: '100kb' }));


const fail = (res, status, code, error) => res.status(status).json({ code, error });



app.post('/api/enroll', (req, res) => {
  const { userId, embeddings, consent, passiveScore = null } = req.body ?? {};
  if (consent !== true) {
    return fail(res, 400, 'consent_required', 'Consent is required to store face data.');
  }
  if (!isValidUserId(userId)) {
    return fail(res, 400, 'invalid_user_id', 'User ID must be 3-32 letters, digits, ".", "_" or "-".');
  }
  if (!isValidEmbeddingList(embeddings, ENROLL_SAMPLES)) {
    return fail(res, 400, 'invalid_request', 'Invalid embeddings.');
  }
  if (passiveScore === null) {
    return fail(res, 400, 'passive_unavailable', 'Valid liveness evidence is unavailable; cannot enroll.');
  }
  if (!isValidScore(passiveScore)) {
    return fail(res, 400, 'invalid_request', 'Invalid liveness score.');
  }
  if (passiveScore < LIVENESS_THRESHOLD) {
    return fail(res, 403, 'attack_suspected', 'Presentation attack suspected; enrollment refused.');
  }
  if (DEMO_MODE && getTemplate(userId)) {
    return fail(res, 409, 'invalid_request', 'User already exists.');
  }

  if (DEMO_MODE && listUsers().length >= 20) {
    return fail(res, 409, 'invalid_request', 'Demo capacity reached.');
  }

  saveUser(userId, meanVector(embeddings), embeddings.length);
  res.status(201).json({ userId, samples: embeddings.length });
});




app.post('/api/challenge', (req, res) => {
  const {
    userId,
    method = 'voice',
  } = req.body ?? {};

  if (!isValidUserId(userId)) {
    return fail(
      res,
      400,
      'invalid_user_id',
      'Invalid user ID.'
    );
  }

  if (!isValidActiveMethod(method)) {
    return fail(
      res,
      400,
      'invalid_request',
      'Unsupported active method.'
    );
  }

  if (!getTemplate(userId)) {
    return fail(
      res,
      404,
      'not_enrolled',
      'User is not enrolled.'
    );
  }

  res.json(
    createChallenge(userId, method)
  );
});





app.post('/api/verify', (req, res) => {
  const start = performance.now();

  const {
    userId,
    embeddings,
    clientTimeMs,
    passiveScore = null,
    active,
    evaluation,
  } = req.body ?? {};

  // Validate request data.
  if (
    !isValidUserId(userId) ||
    !isValidEmbeddingList(
      embeddings,
      VERIFY_SAMPLES
    ) ||
    !isValidScore(passiveScore) ||
    !isValidActive(active, LIP_SYNC) ||
    !isValidEvaluation(evaluation) ||
    (
      clientTimeMs !== undefined &&
      clientTimeMs !== null &&
      (
        !Number.isFinite(clientTimeMs) ||
        clientTimeMs < 0
      )
    )
  ) {
    return fail(
      res,
      400,
      'invalid_request',
      'Invalid request.'
    );
  }

  const method = active.method ?? 'voice';

  // Validate and consume the server-issued challenge.
  const consumed = consumeChallenge(
    active.challengeId,
    userId,
    method
  );

  if (consumed.error) {
    const label = method === 'voice'
      ? 'Reading challenge'
      : 'Hand challenge';

    return fail(
      res,
      400,
      'challenge_failed',
      `${label} failed: ${consumed.error}.`
    );
  }

  const template = getTemplate(userId);

  if (!template) {
    return fail(
      res,
      404,
      'not_enrolled',
      'User is not enrolled.'
    );
  }

  // Analyze the selected active liveness method.
  let lipSync = null;
  let handGesture = null;
  let activeResult = null;
  let signals = null;

  if (method === 'hand') {
    handGesture = analyzeHandGesture(
      active.samples,
      consumed.challenge.target
    );

    activeResult = {
      ...handGesture,
      method: 'hand',
    };
  } else {
    lipSync = analyzeLipSync(active);

    activeResult = {
      ...lipSync,
      method: 'voice',
    };

    const {
      mouth,
      audio,
      revealIndex,
    } = active;

    signals = {
      mouth,
      audio,
      revealIndex,
    };
  }

  // Face matching.
  const probe = meanVector(embeddings);

  const distance = euclideanDistance(
    probe,
    template
  );

  // Combine all authentication layers.
  const decision = decide({
    distance,
    passiveScore,
    method,
    lipSync,
    handGesture,
  });

  const matched =
    distance <= MATCH_THRESHOLD;

  const live =
    passiveScore !== null &&
    passiveScore >= LIVENESS_THRESHOLD;

  const serverMs =
    performance.now() - start;

  // Store the verification result.
  if (!DEMO_MODE) logAttempt({
    userId,
    distance,
    threshold: MATCH_THRESHOLD,
    accepted: decision.accepted,
    clientTimeMs,
    passiveScore,
    matched,
    live,
    active: activeResult,
    activeMethod: method,
    signals,
    decision,
    evaluation,
    serverMs,
  });

  // Return the authentication result.
  res.json({
    userId,
    accepted: decision.accepted,
    failedStage: decision.failedStage,
    matched,
    live,
    distance,
    cosineDistance: cosineDistance(
      probe,
      template
    ),
    threshold: MATCH_THRESHOLD,
    passiveScore,
    livenessThreshold: LIVENESS_THRESHOLD,
    activeMethod: method,
    active: activeResult,
    decision,
    serverMs,
  });
});

app.get('/api/users', (req, res) => {
  if (DEMO_MODE) return res.sendStatus(403);
  res.json(listUsers());
});


app.delete('/api/users/:userId', (req, res) => {
  if (!deleteUser(req.params.userId)) {
    return fail(res, 404, 'not_enrolled', 'User is not enrolled.');
  }
  res.status(204).end();
});

app.get('/api/attempts', (req, res) => {
  if (DEMO_MODE) return res.sendStatus(403);
  res.json(listAttempts());
});


if (DEMO_MODE) {
  app.use(express.static(
    fileURLToPath(new URL('../../client/dist/', import.meta.url))
  ));
}

const host = DEMO_MODE
  ? (process.env.HOST ?? '127.0.0.1')
  : '127.0.0.1';

export const server = app.listen(PORT, host, () => {
  console.log(`API server running at http://localhost:${PORT}`);
});