import { cpSync, existsSync } from 'node:fs';

const source = 'node_modules/@mediapipe/tasks-vision/wasm';
const target = 'public/mediapipe/wasm';

if (!existsSync(source)) {
  console.error('MediaPipe is not installed. Run "npm install" first.');
  process.exit(1);
}

cpSync(source, target, { recursive: true });
console.log(`Copied MediaPipe wasm files to ${target}`);