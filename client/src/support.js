
export function missingFeatures() {
  const missing = [];

  if (!navigator.mediaDevices?.getUserMedia) {
    missing.push('camera access (getUserMedia)');
  }

  if (!window.WebAssembly) {
    missing.push('WebAssembly');
  }

  if (!window.isSecureContext) {
    missing.push('a secure page (https or localhost)');
  }

  return missing;
}

export function supportsVoice() {
  return Boolean(
    navigator.mediaDevices?.getUserMedia &&
    window.AudioWorkletNode &&
    (window.AudioContext || window.webkitAudioContext)
  );
}
