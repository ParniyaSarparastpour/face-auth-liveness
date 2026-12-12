import json
import runpy
from pathlib import Path
from datetime import datetime, timezone

import numpy as np
from sklearn.ensemble import RandomForestClassifier

from train_passive_liveness import new_model

ROOT = Path(__file__).resolve().parent.parent

DATA = ROOT / "evaluation/data/liveness-multi"

THRESHOLD = 0.5

# Reuse the audited dataset sources.

audit = runpy.run_path(
    str(ROOT / "evaluation/audit_passive_dataset.py")
)

sources = audit["SOURCES"]

X, y, kinds, groups = [], [], [], []
names = None

for source, path in sources.items():

    data = json.loads(
        path.read_text(encoding="utf-8-sig")
    )

    if names is None:
        names = data["featureNames"]

    assert data["featureNames"] == names

    for rec in data["recordings"]:

        for sample in rec["samples"]:

            X.append(sample)
            y.append(int(rec["label"] == "real"))
            kinds.append(rec["label"])
            groups.append(f"{source}/{rec['id']}")

X = np.asarray(X, dtype=float)
y = np.asarray(y)
kinds = np.asarray(kinds)
groups = np.asarray(groups)

assert X.shape == (13860, 22)
assert np.isfinite(X).all()
assert len(set(groups)) == 231

assert np.sum(kinds == "real") == 8700
assert np.sum(kinds == "screen") == 3000
assert np.sum(kinds == "print") == 2160

print("\n" + "=" * 60)
print("COMPLETE TRAINING DATASET")
print("Frames:", len(X))
print("Recordings:", len(set(groups)))
print("Features:", len(names))

metadata = {
    "featureNames": list(names),
    "threshold": THRESHOLD,
    "trainedAt": datetime.now(
        timezone.utc
    ).isoformat(),
    "samples": {
        "total": int(len(X)),
        "real": int(np.sum(kinds == "real")),
        "screen": int(np.sum(kinds == "screen")),
        "print": int(np.sum(kinds == "print")),
    },
    "training": {
        "recordings": len(set(groups)),
        "sourceFiles": len(sources),
        "subjectAttribution": "partially_known",
        "classWeight": "balanced",
    },
}

# Candidate 3A: Logistic Regression

print("\nTraining Candidate 3A...")

lr = new_model().fit(X, y)

scaler = lr.named_steps["standardscaler"]
clf = lr.named_steps["logisticregression"]

assert list(clf.classes_) == [0, 1]

lr_payload = {
    **metadata,
    "modelType": "logistic_regression",
    "mean": scaler.mean_.tolist(),
    "scale": scaler.scale_.tolist(),
    "coef": clf.coef_[0].tolist(),
    "intercept": float(clf.intercept_[0]),
}

# Candidate 3B: Random Forest

print("Training Candidate 3B...")

rf = RandomForestClassifier(
    n_estimators=100,
    max_depth=6,
    min_samples_leaf=20,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1,
).fit(X, y)

assert list(rf.classes_) == [0, 1]

trees = []

for estimator in rf.estimators_:

    tree = estimator.tree_
    values = tree.value[:, 0, :]

    probabilities = (
        values[:, 1] / values.sum(axis=1)
    )

    trees.append({
        "left": tree.children_left.tolist(),
        "right": tree.children_right.tolist(),
        "feature": tree.feature.tolist(),
        "threshold": tree.threshold.tolist(),
        "probability": probabilities.tolist(),
    })

rf_payload = {
    **metadata,
    "modelType": "random_forest",
    "schemaVersion": 1,
    "trees": trees,
    "training": {
        **metadata["training"],
        "nEstimators": 100,
        "maxDepth": 6,
        "minSamplesLeaf": 20,
        "randomState": 42,
    },
}

# Verify JSON serialization and prediction parity.

lr_payload = json.loads(
    json.dumps(lr_payload, allow_nan=False)
)

rf_payload = json.loads(
    json.dumps(rf_payload, allow_nan=False)
)

def predict_lr_exported(sample):

    z = lr_payload["intercept"]

    for i, value in enumerate(sample):
        z += lr_payload["coef"][i] * (
            (value - lr_payload["mean"][i])
            / lr_payload["scale"][i]
        )

    return 1.0 / (1.0 + np.exp(-z))


def predict_rf_exported(sample):

    sample = np.asarray(sample, dtype=np.float32)

    total = 0.0

    for tree in rf_payload["trees"]:

        node = 0

        while tree["left"][node] != -1:

            feature = tree["feature"][node]
            threshold = tree["threshold"][node]

            if float(sample[feature]) <= float(threshold):
                node = tree["left"][node]
            else:
                node = tree["right"][node]

        total += tree["probability"][node]

    return total / len(rf_payload["trees"])


def verify_parity(name, expected, actual):

    assert np.isfinite(actual).all()

    error = float(
        np.max(np.abs(expected - actual))
    )

    agreement = int(np.sum(
        (expected >= THRESHOLD)
        == (actual >= THRESHOLD)
    ))

    print(f"\n{name} EXPORT PARITY")
    print("Samples checked:", len(expected))
    print("Maximum score difference:", error)
    print("Decision agreement:", f"{agreement}/{len(expected)}")

    assert error < 1e-10
    assert agreement == len(expected)

    print("Export parity: PASS")


lr_expected = lr.predict_proba(X)[:, 1]

lr_actual = np.asarray([
    predict_lr_exported(sample)
    for sample in X
])

verify_parity(
    "Candidate 3A",
    lr_expected,
    lr_actual,
)

rf_expected = rf.predict_proba(X)[:, 1]

rf_actual = np.asarray([
    predict_rf_exported(sample)
    for sample in X
])

verify_parity(
    "Candidate 3B",
    rf_expected,
    rf_actual,
)

# Save candidates only after both parity tests pass.

outputs = {
    "passive-candidate-3a-lr.json": lr_payload,
    "passive-candidate-3b-rf.json": rf_payload,
}

for filename, payload in outputs.items():

    path = DATA / filename

    path.write_text(
        json.dumps(payload, allow_nan=False),
        encoding="utf-8",
    )

    print("\nSaved:", path)
    print("Model size:", path.stat().st_size, "bytes")

print("\n" + "=" * 60)
print("CANDIDATE 3 TRAINING COMPLETED")
print("Both export parity tests passed.")
print("Active browser model unchanged.")
