import express from 'express';
import { PORT, MATCH_THRESHOLD, ENROLL_SAMPLES, VERIFY_SAMPLES } from './config.js';
import { saveUser, getTemplate, listUsers, deleteUser, logAttempt, listAttempts } from './db.js';
import { euclideanDistance, cosineDistance, meanVector } from './matching.js';
import { isValidUserId, isValidEmbeddingList } from './validation.js';

const app = express();
app.use(express.json({ limit: '100kb' }));


app.post('/api/enroll', (req, res) => {
  const { userId, embeddings, consent } = req.body ?? {};
  if (consent !== true) {
    return res.status(400).json({ error: 'Consent is required to store face data.' });
  }
  if (!isValidUserId(userId)) {
    return res.status(400).json({ error: 'User ID must be 3-32 letters, digits, ".", "_" or "-".' });
  }
  if (!isValidEmbeddingList(embeddings, ENROLL_SAMPLES)) {
    return res.status(400).json({ error: 'Invalid embeddings.' });
  }
  saveUser(userId, meanVector(embeddings), embeddings.length);
  res.status(201).json({ userId, samples: embeddings.length });
});

app.post('/api/verify', (req, res) => {
  const { userId, embeddings, clientTimeMs } = req.body ?? {};
  if (!isValidUserId(userId) || !isValidEmbeddingList(embeddings, VERIFY_SAMPLES)) {
    return res.status(400).json({ error: 'Invalid request.' });
  }
  const template = getTemplate(userId);
  if (!template) {
    return res.status(404).json({ error: 'User is not enrolled.' });
  }

  const probe = meanVector(embeddings);
  const distance = euclideanDistance(probe, template);
  const accepted = distance <= MATCH_THRESHOLD;
  logAttempt({ userId, distance, threshold: MATCH_THRESHOLD, accepted, clientTimeMs });

  res.json({
    userId,
    accepted,
    distance,
    cosineDistance: cosineDistance(probe, template),
    threshold: MATCH_THRESHOLD,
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