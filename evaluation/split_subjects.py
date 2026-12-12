import json
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "evaluation/data/liveness-multi"

source = DATA / "liveness-2026-12-11T09-51-04-108Z.json"

data = json.loads(source.read_text(encoding="utf-8-sig"))
records = data["recordings"]

assert len(records) == 110
assert len(data["featureNames"]) == 22
assert [r["id"] for r in records] == list(range(1, 111))

subjects = {
    "P001": records[:55],
    "P002": records[55:],
}

expected = Counter({
    "real": 35,
    "screen": 10,
    "print": 10,
})

for subject, subset in subjects.items():
    assert Counter(r["label"] for r in subset) == expected
    assert all(len(r["samples"]) == 60 for r in subset)

    folder = DATA / subject
    folder.mkdir(parents=True, exist_ok=True)

    output = folder / "liveness.json"

    payload = {
        "featureNames": data["featureNames"],
        "participant": subject,
        "recordings": subset,
    }

    output.write_text(
        json.dumps(payload),
        encoding="utf-8",
    )

    print(f"\nParticipant: {subject}")
    print("Recordings:", len(subset))
    print("Samples:", sum(len(r["samples"]) for r in subset))
    print("Labels:", dict(Counter(r["label"] for r in subset)))
    print("Saved:", output)

print("\nSplit completed.")
print("Original file unchanged.")
