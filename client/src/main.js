import './style.css';
import { startCamera } from './camera/camera.js';

const video = document.querySelector('#video');
const statusText = document.querySelector('#status');

async function main() {
  statusText.textContent = 'Starting camera…';
  try {
    await startCamera(video);
    statusText.textContent = `Camera ready: ${video.videoWidth}×${video.videoHeight}`;
  } catch (error) {
    statusText.textContent = `Error: ${error.message}`;
    console.error(error);
  }
}

main();