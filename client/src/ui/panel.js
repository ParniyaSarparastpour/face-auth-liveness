import { t, localDigits } from '../i18n.js';

const DECIMALS = { Size: 2, Yaw: 0, Pitch: 0, Roll: 0, Brightness: 0, Sharpness: 0 };

function format(label, value) {
  if (
    label === 'BoundingBox' &&
    typeof value === 'boolean'
  ) {
    return t(value ? 'check.valid' : 'check.invalid');
  }
  if (value === null || value === undefined) return '—';
  return localDigits(label in DECIMALS ? value.toFixed(DECIMALS[label]) : String(value));
}

export function renderChecks(list, report) {
  list.innerHTML = report.checks
    .map(
      (c) =>
        `<li class="${c.ok ? 'ok' : 'bad'}"><span>${c.ok ? '✓' : '✗'} ${t(`check.${c.label}`)}</span>` +
        `<span>${format(c.label, c.value)}</span></li>`,
    )
    .join('');
}


export function renderPerf(table, { fps, stages }, info = {}) {
  const rows = [['FPS', localDigits(fps.toFixed(1))]];
  for (const [name, ms] of Object.entries(stages)) {
    rows.push([name, `${localDigits(ms.toFixed(1))} ms`]);
  }
  if (info.detector) rows.push([t('perf.detector'), info.detector]);
  if (info.embedder) rows.push([t('perf.embedder'), info.embedder]);
  table.innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td dir="ltr">${v}</td></tr>`).join('');
}

export function renderLiveness(el, score, threshold, modelLoaded) {
  if (!modelLoaded) {
    el.textContent = t('live.noModel');
    el.className = 'liveness';
  } else if (score === null) {
    el.textContent = '—';
    el.className = 'liveness';
  } else {
    const live = score >= threshold;
    el.textContent = t(live ? 'live.live' : 'live.attack', { score: localDigits(score.toFixed(2)) });
    el.className = `liveness ${live ? 'ok' : 'bad'}`;
  }
}