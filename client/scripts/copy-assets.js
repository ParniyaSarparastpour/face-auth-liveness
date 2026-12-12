import { cpSync, existsSync } from 'node:fs';

const assets = [

  ...[
    'ort-wasm-simd-threaded.mjs',
    'ort-wasm-simd-threaded.wasm',
  ].map((file) => ({
    source: `node_modules/onnxruntime-web/dist/${file}`,
    target: `public/ort/${file}`,
  })),



  {
    source: 'node_modules/@mediapipe/tasks-vision/wasm',
    target: 'public/mediapipe/wasm',
  },


  {
    source: 'node_modules/@vladmandic/face-api/model/face_recognition_model-weights_manifest.json',
    target: 'public/face-api/face_recognition_model-weights_manifest.json',
  },
  {
    source: 'node_modules/@vladmandic/face-api/model/face_recognition_model.bin',
    target: 'public/face-api/face_recognition_model.bin',
  },


  ...['tfjs-backend-wasm.wasm', 'tfjs-backend-wasm-simd.wasm', 'tfjs-backend-wasm-threaded-simd.wasm'].map(
    (file) => ({
      source: `node_modules/@tensorflow/tfjs-backend-wasm/dist/${file}`,
      target: `public/tfjs/${file}`,
    }),
  ),
];

for (const { source, target } of assets) {
  if (!existsSync(source)) {
    console.error(`Missing ${source}. Run "npm install" first.`);
    process.exit(1);
  }
  cpSync(source, target, { recursive: true });
  console.log(`Copied ${source} -> ${target}`);
}
