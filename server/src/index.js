import express from 'express';
import {
  PORT, MATCH_THRESHOLD, LIVENESS_THRESHOLD, ENROLL_SAMPLES, VERIFY_SAMPLES, LIP_SYNC,
} from './config.js';
import { saveUser, getTemplate, listUsers, deleteUser, logAttempt, listAttempts } from './db.js';
import { euclideanDistance, cosineDistance, meanVector } from './matching.js';
import { isValidUserId, isValidEmbeddingList, isValidScore, isValidActive } from './validation.js';
import { createChallenge, useChallenge } from './challenges.js';
import { analyzeLipSync } from './lipSync.js';

const app = express();
app.use(express.json({ limit: '100kb' }));


app.post('/api/enroll', (req, res) => {
  const { userId, embeddings, consent, passiveScore = null } = req.body ?? {};
  if (consent !== true) {
    return res.status(400).json({ error: 'Consent is required to store face data.' });
  }
  if (!isValidUserId(userId)) {
    return res.status(400).json({ error: 'User ID must be 3-32 letters, digits, ".", "_" or "-".' });
  }
  if (!isValidEmbeddingList(embeddings, ENROLL_SAMPLES)) {
    return res.status(400).json({ error: 'Invalid embeddings.' });
  }

  if (passiveScore === null) {
    return res.status(400).json({ error: 'Liveness model not loaded; cannot enroll.' });
  }
  if (!isValidScore(passiveScore)) {
    return res.status(400).json({ error: 'Invalid liveness score.' });
  }
  if (passiveScore < LIVENESS_THRESHOLD) {
    return res.status(403).json({ error: 'Presentation attack suspected; enrollment refused.' });
  }
  saveUser(userId, meanVector(embeddings), embeddings.length);
  res.status(201).json({ userId, samples: embeddings.length });
});


app.post('/api/challenge', (req, res) => {
  const { userId } = req.body ?? {};
  if (!isValidUserId(userId)) {
    return res.status(400).json({ error: 'Invalid request.' });
  }
  if (!getTemplate(userId)) {
    return res.status(404).json({ error: 'User is not enrolled.' });
  }
  res.json(createChallenge(userId));
});


app.post('/api/verify', (req, res) => {
  const { userId, embeddings, clientTimeMs, passiveScore = null, active } = req.body ?? {};
  if (
    !isValidUserId(userId) ||
    !isValidEmbeddingList(embeddings, VERIFY_SAMPLES) ||
    !isValidScore(passiveScore) ||
    !isValidActive(active, LIP_SYNC)
  ) {
    return res.status(400).json({ error: 'Invalid request.' });
  }

  const challengeError = useChallenge(active.challengeId, userId);
  if (challengeError) {
    return res.status(400).json({ error: `Reading challenge failed: ${challengeError}.` });
  }
  const template = getTemplate(userId);
  if (!template) {
    return res.status(404).json({ error: 'User is not enrolled.' });
  }

  const probe = meanVector(embeddings);
  const distance = euclideanDistance(probe, template);

  const matched = distance <= MATCH_THRESHOLD;
  const live = passiveScore !== null && passiveScore >= LIVENESS_THRESHOLD;
  const lipSync = analyzeLipSync(active);
  const accepted = matched && live && lipSync.live;
  const { mouth, audio, revealIndex } = active;
  logAttempt({
    userId, distance, threshold: MATCH_THRESHOLD, accepted, clientTimeMs, passiveScore, matched, live,
    active: lipSync, signals: { mouth, audio, revealIndex },
  });

  res.json({
    userId,
    accepted,
    matched,
    live,
    distance,
    cosineDistance: cosineDistance(probe, template),
    threshold: MATCH_THRESHOLD,
    passiveScore,
    livenessThreshold: LIVENESS_THRESHOLD,
    active: lipSync,
  });
});

app.get('/api/users', (req, res) => {
  res.json(listUsers());
});


app.delete('/api/users/:userId', (req, res) => {
  if (!deleteUser(req.params.userId)) {
    return res.status(404).json({ error: 'User is not enrolled.' });
  }
  res.status(204).end();
});

app.get('/api/attempts', (req, res) => {
  res.json(listAttempts());
});


app.listen(PORT, '127.0.0.1', () => {
  console.log(`API server running at http://localhost:${PORT}`);
});