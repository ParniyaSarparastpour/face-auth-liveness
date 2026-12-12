import json
from pathlib import Path
from collections import Counter

import numpy as np
from sklearn.model_selection import LeaveOneGroupOut

from train_passive_liveness import (
    new_model,
    iso_metrics,
)

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "evaluation/data"
THRESHOLD = 0.5

SOURCES = {
    "ParniyaSp": (
        DATA / "liveness-pilot"
        / "liveness-2026-12-07T19-30-04-525Z.json"
    ),
    "P001": DATA / "liveness-multi/P001/liveness.json",
    "P002": DATA / "liveness-multi/P002/liveness.json",
}

X, y, kinds = [], [], []
subjects, recordings = [], []
names = None

for subject, path in SOURCES.items():
    data = json.loads(
        path.read_text(encoding="utf-8-sig")
    )

    if names is None:
        names = data["featureNames"]

    if data["featureNames"] != names:
        raise SystemExit("Feature names mismatch.")

    ids = set()
    counts = Counter()

    for rec in data["recordings"]:
        label = rec["label"]
        rec_id = rec["id"]

        if rec_id in ids:
            raise SystemExit("Duplicate recording ID.")

        ids.add(rec_id)

        if label not in {"real", "print", "screen"}:
            raise SystemExit("Invalid label.")

        values = np.asarray(rec["samples"], dtype=float)

        if values.shape != (60, len(names)):
            raise SystemExit("Invalid sample dimensions.")

        if not np.isfinite(values).all():
            raise SystemExit("Non-finite features.")

        for sample in values:
            X.append(sample)
            y.append(int(label == "real"))
            kinds.append(label)
            subjects.append(subject)
            recordings.append(f"{subject}/{rec_id}")

        counts[label] += 1

    print(f"\nSubject: {subject}")
    print("Recordings:", dict(counts))
    print("Samples:", sum(counts.values()) * 60)

X = np.asarray(X, dtype=float)
y = np.asarray(y)
kinds = np.asarray(kinds)
subjects = np.asarray(subjects)
recordings = np.asarray(recordings)

print("\nTotal subjects:", len(set(subjects)))
print("Total recordings:", len(set(recordings)))
print("Total samples:", len(X))
print("Features:", len(names))
print("Threshold:", THRESHOLD)


def report(scores, labels, types, groups):
    metrics = iso_metrics(
        labels,
        types,
        scores,
        THRESHOLD,
    )

    print(f"BPCER: {metrics['bpcer']:.2%}")

    for kind, value in metrics["apcer"].items():
        print(f"APCER {kind}: {value:.2%}")

    print(f"ACER (max): {metrics['acer']:.2%}")

    predicted = scores >= THRESHOLD

    print("\nFrame errors:")

    for kind in sorted(set(types)):
        mask = types == kind

        errors = np.sum(
            predicted[mask] != labels[mask]
        )

        print(
            f"  {kind}: {errors}/{mask.sum()}"
        )

    errors = Counter()
    totals = Counter()

    for group in sorted(set(groups)):
        mask = groups == group

        rec_scores = scores[mask]
        kind = types[mask][0]

        rolling = np.convolve(
            rec_scores,
            np.ones(10) / 10,
            mode="valid",
        )

        predicted_live = rolling.min() >= THRESHOLD
        expected_live = kind == "real"

        totals[kind] += 1
        errors[kind] += int(
            predicted_live != expected_live
        )

    print("\nRecording-level diagnostic:")

    for kind in sorted(totals):
        print(
            f"  {kind}: "
            f"{errors[kind]}/{totals[kind]} errors"
        )

    return metrics


logo = LeaveOneGroupOut()
all_scores = np.full(len(X), np.nan)
fold_metrics = []

for fold, (train, test) in enumerate(
    logo.split(X, y, subjects),
    start=1,
):
    train_subjects = set(subjects[train])
    test_subjects = set(subjects[test])

    assert not train_subjects & test_subjects

    if set(kinds[train]) != {"real", "print", "screen"}:
        raise SystemExit("Missing training class.")

    if set(kinds[test]) != {"real", "print", "screen"}:
        raise SystemExit("Missing testing class.")

    print("\n" + "=" * 55)
    print("Fold:", fold)
    print("Training subjects:", sorted(train_subjects))
    print("Testing subject:", sorted(test_subjects))
    print("Training samples:", len(train))
    print("Testing samples:", len(test))

    model = new_model().fit(X[train], y[train])

    scores = model.predict_proba(X[test])[:, 1]

    all_scores[test] = scores

    metrics = report(
        scores,
        y[test],
        kinds[test],
        recordings[test],
    )

    fold_metrics.append(metrics)

assert np.isfinite(all_scores).all()

print("\n" + "=" * 55)
print("POOLED LOSO RESULTS")

report(
    all_scores,
    y,
    kinds,
    recordings,
)

print("\nMEAN FOLD RESULTS")

for key in ["bpcer", "apcerMax", "acer"]:
    value = np.mean([m[key] for m in fold_metrics])
    print(f"{key}: {value:.2%}")

print("\nLOSO evaluation completed.")
print("No model files changed.")
