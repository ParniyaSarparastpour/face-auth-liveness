
import { t, onLanguageChange } from '../i18n.js';

export const STAGES = [
  'quality',
  'passive',
  'active',
  'match',
  'decision',
];

const ICONS = {
  waiting: '○',
  running: '◌',
  done: '✓',
  failed: '✗',
  skipped: '–',
};

export function createPipeline(list) {
  const states = {};

  let activeMethod = 'voice';

  const render = () => {
    list.innerHTML = STAGES.map((stage) => {
      const key =
        stage === 'active' && activeMethod === 'hand'
          ? 'step.activeHand'
          : `step.${stage}`;

      return (
        `<li class="${states[stage]}">` +
        `<span class="icon">${ICONS[states[stage]]}</span>` +
        `${t(key)}</li>`
      );
    }).join('');
  };

  const reset = () => {
    STAGES.forEach(
      (stage) => (states[stage] = 'waiting')
    );

    render();
  };

  const set = (stage, state) => {
    states[stage] = state;
    render();
  };

  const fail = (stage) => {
    states[stage] = 'failed';

    STAGES.slice(
      STAGES.indexOf(stage) + 1
    ).forEach(
      (s) => (states[s] = 'skipped')
    );

    render();
  };

  const setMethod = (method) => {
    activeMethod = method === 'hand'
      ? 'hand'
      : 'voice';

    render();
  };

  onLanguageChange(render);

  reset();

  return {
    reset,
    set,
    fail,
    setMethod,
  };
}
