import { FEATURE_NAMES } from '../liveness/passive/features.js';


export function setupCollectPanel(collector) {
  const section = document.querySelector('#collect');
  if (!new URLSearchParams(location.search).has('collect')) return;
  section.hidden = false;

  document.querySelector('#details').open = true;

  const label = document.querySelector('#collect-label');
  const recordBtn = document.querySelector('#record-btn');
  const downloadBtn = document.querySelector('#download-btn');
  const status = document.querySelector('#collect-status');

  const summary = () => {
    const counts = {};
    for (const r of collector.recordings) counts[r.label] = (counts[r.label] ?? 0) + 1;
    return Object.entries(counts)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
  };

  recordBtn.addEventListener('click', async () => {
    recordBtn.disabled = true;
    await collector.start(label.value, {
      onProgress: (done, total) => (status.textContent = `Recording ${label.value}… ${done}/${total}`),
    });
    status.textContent = `Saved. Recordings so far: ${summary()}`;
    recordBtn.disabled = false;
  });


  downloadBtn.addEventListener('click', () => {
    if (collector.recordings.length === 0) {
      status.textContent = 'Nothing recorded yet.';
      return;
    }
    const json = JSON.stringify(collector.toJSON(FEATURE_NAMES));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.download = `liveness-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });
}