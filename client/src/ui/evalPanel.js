import { ATTEMPT_TYPES } from '../evaluation/attemptTypes.js';


export const EVAL_MODE = new URLSearchParams(location.search).has('eval');

export function setupEvalPanel() {
  const section = document.querySelector('#eval');
  if (!EVAL_MODE) return () => null;
  section.hidden = false;
  document.querySelector('#details').open = true;

  const typeSelect = document.querySelector('#eval-type');
  typeSelect.innerHTML = ATTEMPT_TYPES.map((type) => `<option value="${type}">${type}</option>`).join('');


  return () => ({
    participant: document.querySelector('#eval-participant').value.trim().slice(0, 32),
    session: document.querySelector('#eval-session').value,
    condition: document.querySelector('#eval-condition').value,
    attemptType: typeSelect.value,
    notes: document.querySelector('#eval-notes').value.trim().slice(0, 200),
  });
}