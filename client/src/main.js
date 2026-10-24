import './style.css';
import { startCamera } from './camera/camera.js';
import { createFaceLandmarker } from './detection/faceLandmarker.js';
import { faceBox } from './detection/geometry.js';
import { createOverlay, drawFaces } from './ui/overlay.js';

const video = document.querySelector('#video');
const statusText = document.querySelector('#status');
const overlay = createOverlay(document.querySelector('#overlay'));

let lastVideoTime = -1;
let landmarker;

async function main() {
  statusText.textContent = 'Loading model and camera…';
  try {
    [landmarker] = await Promise.all([createFaceLandmarker(), startCamera(video)]);
  } catch (error) {
    statusText.textContent = `Error: ${error.message}`;
    console.error(error);
    return;
  }
  overlay.canvas.width = video.videoWidth;
  overlay.canvas.height = video.videoHeight;
  requestAnimationFrame(loop);
}


function loop() {
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    processFrame();
  }
  requestAnimationFrame(loop);
}

function processFrame() {
  const result = landmarker.detectForVideo(video, performance.now());
  const faces = result.faceLandmarks;
  const boxes = faces.map((landmarks) => faceBox(landmarks, video.videoWidth, video.videoHeight));
  drawFaces(overlay, faces, boxes, faces.length === 1);
  statusText.textContent = `Faces found: ${faces.length}`;
}

main();