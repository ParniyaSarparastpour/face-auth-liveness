const DECIMALS = { Size: 2, Yaw: 0, Pitch: 0, Roll: 0, Brightness: 0, Sharpness: 0 };

function format(label, value) {
  if (value === null || value === undefined) return '—';
  return label in DECIMALS ? value.toFixed(DECIMALS[label]) : String(value);
}

export function renderChecks(list, report) {
  list.innerHTML = report.checks
    .map(
      (c) =>
        `<li class="${c.ok ? 'ok' : 'bad'}"><span>${c.ok ? '✓' : '✗'} ${c.label}</span>` +
        `<span>${format(c.label, c.value)}</span></li>`,
    )
    .join('');
}

export function renderPerf(table, { fps, stages }) {
  const rows = [['FPS', fps.toFixed(1)]];
  for (const [name, ms] of Object.entries(stages)) {
    rows.push([name, `${ms.toFixed(1)} ms`]);
  }
  table.innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
}

export function renderLiveness(el, score, threshold, modelLoaded) {
  if (!modelLoaded) {
    el.textContent = 'Model not trained yet';
    el.className = 'liveness';
  } else if (score === null) {
    el.textContent = '—';
    el.className = 'liveness';
  } else {
    const live = score >= threshold;
    el.textContent = `${live ? '✓ Live' : '✗ Attack suspected'} (score ${score.toFixed(2)})`;
    el.className = `liveness ${live ? 'ok' : 'bad'}`;
  }
}