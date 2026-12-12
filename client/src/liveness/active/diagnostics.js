function round(value) {
  return Math.round(value * 100) / 100;
}

function summarize(points, startTime) {
  if (points.length === 0) {
    return {
      samples: 0,
      rateHz: 0,
      meanGapMs: null,
      maxGapMs: null,
      firstOffsetMs: null,
      lastOffsetMs: null,
      nonIncreasingTimes: 0,
    };
  }

  const gaps = [];

  for (let i = 1; i < points.length; i++) {
    gaps.push(points[i][0] - points[i - 1][0]);
  }

  const first = points[0][0];
  const last = points[points.length - 1][0];
  const span = last - first;

  return {
    samples: points.length,
    rateHz: span > 0
      ? round((points.length - 1) * 1000 / span)
      : 0,
    meanGapMs: gaps.length
      ? round(gaps.reduce((a, b) => a + b, 0) / gaps.length)
      : null,
    maxGapMs: gaps.length
      ? round(Math.max(...gaps))
      : null,
    firstOffsetMs: round(first - startTime),
    lastOffsetMs: round(last - startTime),
    nonIncreasingTimes: gaps.filter((g) => g <= 0).length,
  };
}

export function voiceDiagnostics({
  mouth,
  audio,
  startTime,
  revealTime,
  stepMs,
  bins,
  faceLost,
}) {
  const counts = new Array(bins).fill(0);

  for (const [time] of audio) {
    const index = Math.floor(
      (time - startTime) / stepMs
    );

    if (index >= 0 && index < bins) {
      counts[index]++;
    }
  }

  const revealIndex = Math.max(
    0,
    Math.min(
      bins,
      Math.round(
        ((revealTime ?? startTime) - startTime)
        / stepMs
      )
    )
  );

  const readingCounts = counts.slice(revealIndex);

  const mouthRead = mouth.filter(
    ([time]) => time >= (revealTime ?? startTime)
  );

  const audioRead = audio.filter(
    ([time]) => time >= (revealTime ?? startTime)
  );

  return {
    durationMs: bins * stepMs,
    revealOffsetMs: round(
      (revealTime ?? startTime) - startTime
    ),
    stepMs,
    bins,
    faceLost,

    mouth: summarize(mouth, startTime),
    audio: summarize(audio, startTime),

    readingMouth: summarize(mouthRead, startTime),
    readingAudio: summarize(audioRead, startTime),

    emptyAudioBins: counts.filter(
      (count) => count === 0
    ).length,

    readingAudioBins: readingCounts.length,

    emptyReadingAudioBins: readingCounts.filter(
      (count) => count === 0
    ).length,
  };
}
