import json
import hashlib
from pathlib import Path
from collections import Counter

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "evaluation/data"

SOURCES = {
    "Original-1": (
        DATA / "liveness"
        / "liveness-2026-10-27T13-58-57-494Z.json"
    ),
    "Original-2": (
        DATA / "liveness"
        / "liveness-2026-10-27T15-12-01-484Z.json"
    ),
    "ParniyaSp": (
        DATA / "liveness-pilot"
        / "liveness-2026-12-07T19-30-04-525Z.json"
    ),
    "P001": DATA / "liveness-multi/P001/liveness.json",
    "P002": DATA / "liveness-multi/P002/liveness.json",
}

names = None
seen = {}
duplicates = []
total_frames = Counter()
total_recordings = Counter()

for source, path in SOURCES.items():

    data = json.loads(
        path.read_text(encoding="utf-8-sig")
    )

    if names is None:
        names = data["featureNames"]

    assert len(names) == 22
    assert len(set(names)) == 22
    assert data["featureNames"] == names

    frames = Counter()
    recordings = Counter()
    ids = set()

    for rec in data["recordings"]:

        label = rec["label"]
        rec_id = rec["id"]

        assert label in {"real", "screen", "print"}
        assert rec_id not in ids

        ids.add(rec_id)

        samples = np.asarray(
            rec["samples"],
            dtype="<f8"
        )

        assert samples.shape == (60, 22)
        assert np.isfinite(samples).all()

        fingerprint = hashlib.sha256(
            samples.tobytes()
        ).hexdigest()

        current = (source, rec_id, label)

        if fingerprint in seen:
            duplicates.append(
                (seen[fingerprint], current)
            )
        else:
            seen[fingerprint] = current

        frames[label] += len(samples)
        recordings[label] += 1

    total_frames.update(frames)
    total_recordings.update(recordings)

    print("\nSource:", source)
    print("Recordings:", dict(recordings))
    print("Frames:", dict(frames))
    print("Total frames:", sum(frames.values()))

print("\n" + "=" * 60)
print("COMPLETE DATASET AUDIT")

print("Features:", len(names))
print("Recordings:", dict(total_recordings))
print("Total recordings:", sum(total_recordings.values()))
print("Frames:", dict(total_frames))
print("Total frames:", sum(total_frames.values()))
print("Exact duplicate recordings:", len(duplicates))

for first, second in duplicates:
    print("Duplicate:", first, second)

assert not duplicates, "Duplicate recordings found."

assert total_recordings == Counter({
    "real": 145,
    "screen": 50,
    "print": 36,
})

assert total_frames == Counter({
    "real": 8700,
    "screen": 3000,
    "print": 2160,
})

print("\nDataset audit: PASS")
print("No datasets or models changed.")
