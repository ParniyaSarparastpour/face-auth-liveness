let rows = [];
let lastReport = performance.now();

const round = (v) => Number(v.toFixed(3));

export function observePassive({
  model,
  features,
  raw,
  rolling,
  qualityOk,
  failedChecks = [],
}) {
  const valid = Boolean(
    model &&
    features &&
    Number.isFinite(raw)
  );

  const contributions =
    valid && Array.isArray(model.coef)
      ? features.map((value, i) =>
          model.coef[i] *
          ((value - model.mean[i]) / model.scale[i])
        )
      : null;

  rows.push({
    raw,
    rolling,
    qualityOk,
    failedChecks,
    valid,
    contributions,
  });

  const now = performance.now();

  if (now - lastReport < 1000) return;

  const scored = rows.filter((r) => r.valid);

  const range = (values) => {
    const finite = values.filter(Number.isFinite);

    return finite.length
      ? [
          round(Math.min(...finite)),
          round(Math.max(...finite)),
        ]
      : null;
  };

  const contributionsRows = scored.filter(
    (r) => r.contributions
  );

  const unstableFeatures = contributionsRows.length
    ? model.featureNames.map((name, i) => {
        const values = contributionsRows.map(
          (r) => r.contributions[i]
        );

        return {
          feature: name,
          variation: round(
            Math.max(...values) - Math.min(...values)
          ),
        };
      })
      .sort((a, b) => b.variation - a.variation)
      .slice(0, 3)
    : [];

  const failureCounts = {};
  const failureValues = {};

  for (const row of rows) {
    for (const check of row.failedChecks) {
      failureCounts[check.label] =
        (failureCounts[check.label] ?? 0) + 1;

      failureValues[check.label] ??= [];
      failureValues[check.label].push(check.value);
    }
  }

  const failureRanges = Object.fromEntries(
    Object.entries(failureValues).map(
      ([label, values]) => [label, range(values)]
    )
  );

  console.info(
    'Passive diagnostics:',
    JSON.stringify({
      frames: rows.length,
      scoredFrames: scored.length,

      qualityPass: rows.filter(
        (r) => r.qualityOk
      ).length,

      qualityFail: rows.filter(
        (r) => !r.qualityOk
      ).length,

      rawRange: range(
        scored.map((r) => r.raw)
      ),

      rollingRange: range(
        rows.map((r) => r.rolling)
      ),

      unavailableFrames: rows.filter(
        (r) => !Number.isFinite(r.rolling)
      ).length,

      validQualityRawRange: range(
        scored
          .filter((r) => r.qualityOk)
          .map((r) => r.raw)
      ),

      failureCounts,
      failureRanges,
      unstableFeatures,
    })
  );

  rows = [];
  lastReport = now;
}
