import json
from pathlib import Path
from collections import Counter

import numpy as np

ROOT = Path(__file__).resolve().parent.parent

DATA_DIR = ROOT / "evaluation/data/liveness-pilot"

MODEL_PATH = (
    ROOT / "client/public/models/passive-liveness.json"
)

model = json.loads(
    MODEL_PATH.read_text(encoding="utf-8-sig")
)

files = sorted(DATA_DIR.glob("*.json"))

if not files:
    raise SystemExit("No pilot JSON files found.")

mean = np.array(model["mean"])
scale = np.array(model["scale"])
coef = np.array(model["coef"])
intercept = model["intercept"]
threshold = model["threshold"]

recordings = Counter()
samples = Counter()
errors = Counter()
recording_errors = Counter()

print("Baseline model evaluation")
print("Threshold:", threshold)
print("Files:", len(files))

for file in files:
    data = json.loads(
        file.read_text(encoding="utf-8-sig")
    )

    if data["featureNames"] != model["featureNames"]:
        raise SystemExit("Feature names do not match.")

    print("\nFile:", file.name)

    for rec in data["recordings"]:
        label = rec["label"]

        if label not in {"real", "print", "screen"}:
            raise SystemExit("Unexpected label.")

        X = np.asarray(rec["samples"], dtype=float)

        if (
            X.ndim != 2
            or X.shape[1] != len(coef)
            or not len(X)
            or not np.isfinite(X).all()
        ):
            raise SystemExit("Invalid feature samples.")

        z = ((X - mean) / scale) @ coef + intercept

        scores = 1 / (
            1 + np.exp(-np.clip(z, -700, 700))
        )

        predicted_live = scores >= threshold

        expected_live = label == "real"

        wrong = predicted_live != expected_live

        recordings[label] += 1
        samples[label] += len(X)
        errors[label] += int(np.sum(wrong))

        rolling_scores = np.convolve(
            scores,
            np.ones(10) / 10,
            mode="valid"
        ) if len(scores) >= 10 else scores

        recording_live = (
            float(np.min(rolling_scores)) >= threshold
        )

        recording_errors[label] += int(
            recording_live != expected_live
        )

        print(
            f"Recording {rec['id']:3} | "
            f"{label:6} | "
            f"samples={len(X):3} | "
            f"mean={scores.mean():.3f} | "
            f"min={scores.min():.3f} | "
            f"errors={wrong.sum():3}"
        )

print("\n" + "=" * 60)
print("FRAME-LEVEL RESULTS")

for label in sorted(samples):
    rate = errors[label] / samples[label]

    print(
        f"{label:6}: "
        f"{recordings[label]} recordings, "
        f"{samples[label]} samples, "
        f"{errors[label]} errors, "
        f"error rate={rate:.2%}"
    )

if all(samples[k] > 0 for k in ["real", "print", "screen"]):
    bpcer = errors["real"] / samples["real"]

    apcer_print = errors["print"] / samples["print"]

    apcer_screen = errors["screen"] / samples["screen"]

    acer = (
        max(apcer_print, apcer_screen) + bpcer
    ) / 2

    print(f"\nBPCER:        {bpcer:.2%}")
    print(f"APCER print:  {apcer_print:.2%}")
    print(f"APCER screen: {apcer_screen:.2%}")
    print(f"ACER (max):   {acer:.2%}")

print("\nRECORDING-LEVEL DIAGNOSTIC")

for label in sorted(recordings):
    print(
        f"{label:6}: "
        f"{recording_errors[label]}/"
        f"{recordings[label]} errors"
    )

print("\nProduction model unchanged.")
