import json
import runpy
import hashlib
from pathlib import Path
from collections import Counter

import numpy as np

ROOT = Path(__file__).resolve().parent.parent

audit = runpy.run_path(
    str(ROOT / "evaluation/audit_passive_dataset.py")
)

test_path = (
    ROOT / "evaluation/data/liveness-test/DEV01-test.json"
)

data = json.loads(
    test_path.read_text(encoding="utf-8-sig")
)

assert data["featureNames"] == audit["names"]

records = data["recordings"]

assert len(records) == 40
assert [r["id"] for r in records] == list(range(1, 41))

expected_labels = (
    ["real"] * 20
    + ["print"] * 10
    + ["screen"] * 10
)

assert [r["label"] for r in records] == expected_labels

training_fingerprints = set(audit["seen"])
test_fingerprints = set()

for rec in records:

    samples = np.asarray(
        rec["samples"], dtype="<f8"
    )

    assert samples.shape == (60, 22)
    assert np.isfinite(samples).all()

    fingerprint = hashlib.sha256(
        samples.tobytes()
    ).hexdigest()

    assert fingerprint not in training_fingerprints, (
        f"Training overlap: recording {rec['id']}"
    )

    assert fingerprint not in test_fingerprints, (
        f"Duplicate test recording: {rec['id']}"
    )

    test_fingerprints.add(fingerprint)

print("\nTEST DATASET AUDIT")
print("Recordings:", len(records))
print("Frames:", len(records) * 60)
print("Labels:", dict(Counter(r["label"] for r in records)))
print("Exact training overlap: 0")
print("Exact duplicate test recordings: 0")
print("Test dataset audit: PASS")
