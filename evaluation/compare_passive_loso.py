import runpy
from pathlib import Path
from collections import Counter

import numpy as np
from sklearn.model_selection import LeaveOneGroupOut

from train_passive_liveness import new_model, iso_metrics

ROOT = Path(__file__).resolve().parent.parent

# Reuse the verified LOSO dataset and evaluation.
context = runpy.run_path(
    str(ROOT / "evaluation/evaluate_passive_loso.py")
)

X = context["X"]
y = context["y"]
kinds = context["kinds"]
subjects = context["subjects"]
recordings = context["recordings"]
names = context["names"]

THRESHOLD = 0.5

feature_sets = {
    "all_features": list(names),

    "without_cb_cr": [
        name for name in names
        if name not in {
            "cbMean", "cbStd", "crMean", "crStd"
        }
    ],

    "texture_frequency": [
        name for name in names
        if name.startswith("lbp")
        or name in {
            "highRatio", "midRatio", "peakiness"
        }
    ],

    "texture_frequency_sharpness": [
        name for name in names
        if name.startswith("lbp")
        or name in {
            "highRatio", "midRatio",
            "peakiness", "sharpness"
        }
    ],
}

c_values = [1.0, 0.1, 0.01]

logo = LeaveOneGroupOut()

splits = list(logo.split(X, y, subjects))

results = []

print("\n" + "=" * 70)
print("LOSO FEATURE AND REGULARIZATION COMPARISON")

for feature_set, selected_names in feature_sets.items():

    indices = [
        names.index(name)
        for name in selected_names
    ]

    X_selected = X[:, indices]

    for c in c_values:

        all_scores = np.full(len(X), np.nan)
        fold_metrics = []

        for train, test in splits:

            model = new_model()

            model.set_params(
                logisticregression__C=c
            )

            model.fit(
                X_selected[train],
                y[train]
            )

            scores = model.predict_proba(
                X_selected[test]
            )[:, 1]

            all_scores[test] = scores

            fold_metrics.append(
                iso_metrics(
                    y[test],
                    kinds[test],
                    scores,
                    THRESHOLD
                )
            )

        assert np.isfinite(all_scores).all()

        pooled = iso_metrics(
            y,
            kinds,
            all_scores,
            THRESHOLD
        )

        recording_errors = Counter()
        recording_totals = Counter()

        for group in np.unique(recordings):

            mask = recordings == group
            rec_scores = all_scores[mask]
            kind = kinds[mask][0]

            rolling = np.convolve(
                rec_scores,
                np.ones(10) / 10,
                mode="valid"
            )

            predicted_live = (
                rolling.min() >= THRESHOLD
            )

            expected_live = kind == "real"

            recording_totals[kind] += 1

            recording_errors[kind] += int(
                predicted_live != expected_live
            )

        result = {
            "features": feature_set,
            "count": len(indices),
            "C": c,
            "bpcer": pooled["bpcer"],
            "print": pooled["apcer"]["print"],
            "screen": pooled["apcer"]["screen"],
            "acer": pooled["acer"],
            "mean_fold_acer": float(
                np.mean([
                    m["acer"] for m in fold_metrics
                ])
            ),
            "worst_fold_acer": max(
                m["acer"] for m in fold_metrics
            ),
            "recording_errors": dict(
                recording_errors
            ),
        }

        results.append(result)

        print(
            f"{feature_set:30s} "
            f"C={c:<5g} "
            f"BPCER={result['bpcer']:.2%} "
            f"Print={result['print']:.2%} "
            f"Screen={result['screen']:.2%} "
            f"ACER={result['acer']:.2%}"
        )

print("\n" + "=" * 70)
print("RANKED BY POOLED ACER")

for rank, result in enumerate(
    sorted(results, key=lambda r: r["acer"]),
    start=1
):

    print(
        f"\n#{rank} "
        f"{result['features']} "
        f"({result['count']} features) "
        f"C={result['C']}"
    )

    print(f"  BPCER:           {result['bpcer']:.2%}")
    print(f"  APCER print:     {result['print']:.2%}")
    print(f"  APCER screen:    {result['screen']:.2%}")
    print(f"  Pooled ACER:     {result['acer']:.2%}")
    print(f"  Mean fold ACER:  {result['mean_fold_acer']:.2%}")
    print(f"  Worst fold ACER: {result['worst_fold_acer']:.2%}")

    print("  Recording errors:")

    for kind in ["real", "print", "screen"]:
        print(
            f"    {kind}: "
            f"{result['recording_errors'].get(kind, 0)}"
            f"/{recording_totals[kind]}"
        )

print("\nComparison completed.")
print("No model files changed.")
