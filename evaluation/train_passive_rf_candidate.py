import json
import runpy
from pathlib import Path
from datetime import datetime, timezone

import numpy as np
from sklearn.ensemble import RandomForestClassifier

ROOT = Path(__file__).resolve().parent.parent

context = runpy.run_path(
    str(ROOT / "evaluation/evaluate_passive_loso.py")
)

X = context["X"]
y = context["y"]
kinds = context["kinds"]
subjects = context["subjects"]
recordings = context["recordings"]
names = context["names"]

model = RandomForestClassifier(
    n_estimators=100,
    max_depth=6,
    min_samples_leaf=20,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1,
)

model.fit(X, y)

assert list(model.classes_) == [0, 1]

trees = []

for estimator in model.estimators_:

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

payload = {
    "modelType": "random_forest",
    "schemaVersion": 1,
    "featureNames": list(names),
    "threshold": 0.5,
    "trees": trees,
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
        "subjects": len(set(subjects)),
        "recordings": len(set(recordings)),
        "nEstimators": 100,
        "maxDepth": 6,
        "minSamplesLeaf": 20,
        "randomState": 42,
    },
}

output = (
    ROOT / "evaluation/data/liveness-multi"
    / "passive-candidate-2-rf.json"
)

output.write_text(
    json.dumps(payload, allow_nan=False),
    encoding="utf-8",
)

print("\n" + "=" * 60)
print("CANDIDATE 2 TRAINING COMPLETED")
print("Algorithm:", payload["modelType"])
print("Subjects:", len(set(subjects)))
print("Recordings:", len(set(recordings)))
print("Samples:", len(X))
print("Features:", len(names))
print("Trees:", len(trees))
print("Total nodes:", sum(len(t["left"]) for t in trees))
print("Model size:", output.stat().st_size, "bytes")
print("Saved:", output)


# Verify exported model against sklearn.

exported = json.loads(output.read_text(encoding="utf-8"))


def predict_exported(sample):

    sample = np.asarray(sample, dtype=np.float32)

    scores = []

    for tree in exported["trees"]:

        node = 0

        while tree["left"][node] != -1:

            feature = tree["feature"][node]
            threshold = tree["threshold"][node]

            if float(sample[feature]) <= float(threshold):
                node = tree["left"][node]
            else:
                node = tree["right"][node]

        scores.append(tree["probability"][node])

    return float(np.mean(scores))


expected = model.predict_proba(X)[:, 1]

actual = np.asarray([
    predict_exported(sample)
    for sample in X
])

max_error = float(np.max(np.abs(expected - actual)))

agreement = float(np.mean(
    (expected >= 0.5) == (actual >= 0.5)
))

print("\nEXPORT PARITY TEST")
print("Samples checked:", len(X))
print("Maximum score difference:", max_error)
print("Decision agreement:", f"{agreement:.2%}")

assert max_error < 1e-10
assert agreement == 1.0

print("Export parity: PASS")
print("Active browser model unchanged.")

# Save private reference vectors for JavaScript parity testing.

reference_path = output.parent / "rf-parity-reference.json"

reference_path.write_text(
    json.dumps({
        "featureNames": list(names),
        "features": X.tolist(),
        "expectedScores": expected.tolist(),
    }, allow_nan=False),
    encoding="utf-8",
)

print("Parity reference samples:", len(X))
print("Reference saved:", reference_path)
