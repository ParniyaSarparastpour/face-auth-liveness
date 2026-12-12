import { DEMO_MODE } from './demoSecurity.js';

export const PORT = DEMO_MODE
  ? Number(process.env.PORT ?? 3000)
  : 3000;
export const DB_PATH = DEMO_MODE ? ':memory:' : 'data/face-auth.db';


export const MATCH_THRESHOLD = 0.4;

export const EMBEDDING_SIZE = 128;

export const ENROLL_SAMPLES = { min: 3, max: 10 };
export const VERIFY_SAMPLES = { min: 1, max: 5 };


export const LIVENESS_THRESHOLD = 0.5;


export const CHALLENGE = { digits: 6, ttlMs: 20000 };


export const LIP_SYNC = {
  stepMs: 50,
  bins: { min: 40, max: 400 },
  maxLagMs: 200,
  noiseFactor: 3,
  minRms: 0.003,
  minSpeechRatio: 0.2,
  minMouthMotion: 0.02,
  minCorrelation: 0.30,
};


export const FUSION = {
  mode: 'and',
  weights: { face: 0.5, passive: 0.25, active: 0.25 },
  threshold: 0.5,
  veto: 0.25,

};

// Hand gesture challenge configuration.
export const HAND_CHALLENGE = {
  minNumber: 1,
  maxNumber: 5,
  holdMs: 1000,
  responseMs: 5000,
  minSamples: 5,
  maxSampleGapMs: 350,
};