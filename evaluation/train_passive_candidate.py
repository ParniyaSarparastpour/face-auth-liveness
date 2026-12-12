import json
from datetime import datetime, timezone
from collections import Counter
from pathlib import Path

import numpy as np

from train_passive_liveness import (
    load_data,
    new_model,
    iso_metrics,
)

ROOT = Path(__file__).resolve().parent.parent

PILOT_PATH = (
    ROOT / "evaluation/data/liveness-pilot"
    / "liveness-2026-12-07T19-30-04-525Z.json"
)

BASELINE_PATH = (
    ROOT / "client/public/models/passive-liveness.json"
)

OUTPUT_PATH = (
    ROOT / "evaluation/data/liveness-pilot"
    / "passive-candidate.json"
)

THRESHOLD = 0.5

X_old, y_old, kinds_old, groups_old, names = load_data()

pilot = json.loads(
    PILOT_PATH.read_text(encoding="utf-8-sig")
)

baseline = json.loads(
    BASELINE_PATH.read_text(encoding="utf-8-sig")
)

if pilot["featureNames"] != names:
    raise SystemExit("Pilot feature names mismatch.")

if baseline["featureNames"] != names:
    raise SystemExit("Baseline feature names mismatch.")

recordings = sorted(
    pilot["recordings"],
    key=lambda rec: rec["id"],
)

if len(recordings) != 60:
    raise SystemExit("Expected exactly 60 recordings.")

if [r["id"] for r in recordings] != list(range(1, 61)):
    raise SystemExit("Unexpected recording IDs.")

train_records = []
validation_records = []

# Keep complete recordings together.
# Split each consecutive block of five recordings.
for start in range(0, 60, 5):
    block = recordings[start:start + 5]

    if len({r["label"] for r in block}) != 1:
        raise SystemExit("Unexpected mixed-label block.")

    train_records.extend(block[:3])
    validation_records.extend(block[3:])


def flatten(records):
    X, y, kinds, groups = [], [], [], []

    for rec in records:
        label = rec["label"]

        if label not in {"real", "print", "screen"}:
            raise SystemExit("Invalid label.")

        values = np.asarray(rec["samples"], dtype=float)

        if values.shape != (60, len(names)):
            raise SystemExit("Unexpected sample dimensions.")

        if not np.isfinite(values).all():
            raise SystemExit("Non-finite features.")

        for sample in values:
            X.append(sample)
            y.append(int(label == "real"))
            kinds.append(label)
            groups.append(rec["id"])

    return (
        np.asarray(X),
        np.asarray(y),
        np.asarray(kinds),
        np.asarray(groups),
    )


X_new, y_new, kinds_new, _ = flatten(train_records)

X_val, y_val, kinds_val, groups_val = flatten(
    validation_records
)

X_train = np.concatenate([X_old, X_new])
y_train = np.concatenate([y_old, y_new])
kinds_train = np.concatenate([kinds_old, kinds_new])

print("Original samples:", len(X_old))
print("New training samples:", len(X_new))
print("Combined training samples:", len(X_train))
print("Validation samples:", len(X_val))

print("\nTraining recordings:")
print(Counter(r["label"] for r in train_records))

print("\nValidation recordings:")
print(Counter(r["label"] for r in validation_records))

print("\nValidation IDs:")
print([r["id"] for r in validation_records])

# Evaluate the original model.
mean = np.asarray(baseline["mean"])
scale = np.asarray(baseline["scale"])
coef = np.asarray(baseline["coef"])

z = ((X_val - mean) / scale) @ coef
z += baseline["intercept"]

baseline_scores = 1 / (
    1 + np.exp(-np.clip(z, -700, 700))
)

# Train a new model with the same algorithm.
candidate = new_model().fit(X_train, y_train)

candidate_scores = candidate.predict_proba(X_val)[:, 1]


def report(title, scores):
    metrics = iso_metrics(
        y_val,
        kinds_val,
        scores,
        THRESHOLD,
    )

    print("\n" + "=" * 50)
    print(title)

    print(f"BPCER: {metrics['bpcer']:.2%}")

    for kind, value in metrics["apcer"].items():
        print(f"APCER {kind}: {value:.2%}")

    print(f"ACER (max): {metrics['acer']:.2%}")

    recording_errors = Counter()
    recording_counts = Counter()

    for rec in validation_records:
        rec_scores = scores[groups_val == rec["id"]]

        rolling = np.convolve(
            rec_scores,
            np.ones(10) / 10,
            mode="valid",
        )

        predicted_live = rolling.min() >= THRESHOLD
        expected_live = rec["label"] == "real"

        recording_counts[rec["label"]] += 1

        recording_errors[rec["label"]] += int(
            predicted_live != expected_live
        )

    print("\nRecording-level diagnostic:")

    for label in sorted(recording_counts):
        print(
            f"{label}: "
            f"{recording_errors[label]}/"
            f"{recording_counts[label]} errors"
        )

    return metrics


baseline_metrics = report(
    "BETA 1 - SAME VALIDATION SET",
    baseline_scores,
)

candidate_metrics = report(
    "CANDIDATE - SAME VALIDATION SET",
    candidate_scores,
)

scaler = candidate.named_steps["standardscaler"]
clf = candidate.named_steps["logisticregression"]

print("\nCandidate standardized feature weights:")

for i in np.argsort(-np.abs(clf.coef_[0]))[:10]:
    print(f"{names[i]:14s} {clf.coef_[0][i]:+.3f}")

model = {
    "featureNames": names,
    "mean": scaler.mean_.tolist(),
    "scale": scaler.scale_.tolist(),
    "coef": clf.coef_[0].tolist(),
    "intercept": float(clf.intercept_[0]),
    "threshold": THRESHOLD,
    "trainedAt": datetime.now(timezone.utc).isoformat(
        timespec="seconds"
    ),
    "samples": {
        kind: int(np.sum(kinds_train == kind))
        for kind in sorted(set(kinds_train))
    },
    "validation": candidate_metrics,
}

OUTPUT_PATH.write_text(
    json.dumps(model, indent=2),
    encoding="utf-8",
)

print("\nCandidate saved:", OUTPUT_PATH)
print("Production model unchanged.")
