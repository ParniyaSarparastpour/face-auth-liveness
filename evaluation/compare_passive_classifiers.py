import runpy
from pathlib import Path
from collections import Counter

import numpy as np

from sklearn.model_selection import LeaveOneGroupOut
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

from train_passive_liveness import new_model, iso_metrics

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

THRESHOLD = 0.5

models = {
    "Logistic Regression": lambda: new_model(),

    "Random Forest": lambda: RandomForestClassifier(
        n_estimators=100,
        max_depth=6,
        min_samples_leaf=20,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    ),

    "SVM RBF": lambda: make_pipeline(
        StandardScaler(),
        SVC(
            C=1.0,
            kernel="rbf",
            gamma="scale",
            class_weight="balanced",
            probability=True,
            random_state=42,
        ),
    ),
}

feature_sets = {
    "All 22": list(range(len(names))),

    "Without Cb/Cr": [
        i for i, name in enumerate(names)
        if name not in {
            "cbMean", "cbStd",
            "crMean", "crStd",
        }
    ],
}

splits = list(
    LeaveOneGroupOut().split(X, y, subjects)
)

results = []

for feature_set, indices in feature_sets.items():

    values = X[:, indices]

    for model_name, factory in models.items():

        all_scores = np.full(len(X), np.nan)
        fold_metrics = []

        print("\n" + "=" * 60)
        print(model_name, "|", feature_set)

        for train, test in splits:

            model = factory()

            model.fit(values[train], y[train])

            scores = model.predict_proba(
                values[test]
            )[:, 1]

            all_scores[test] = scores

            metrics = iso_metrics(
                y[test],
                kinds[test],
                scores,
                THRESHOLD,
            )

            fold_metrics.append(metrics)

            print(
                f"Test: {subjects[test][0]} | "
                f"BPCER={metrics['bpcer']:.2%} | "
                f"Print={metrics['apcer']['print']:.2%} | "
                f"Screen={metrics['apcer']['screen']:.2%} | "
                f"ACER={metrics['acer']:.2%}"
            )

        assert np.isfinite(all_scores).all()

        pooled = iso_metrics(
            y,
            kinds,
            all_scores,
            THRESHOLD,
        )

        errors = Counter()
        totals = Counter()

        for group in np.unique(recordings):

            mask = recordings == group
            scores = all_scores[mask]
            kind = kinds[mask][0]

            rolling = np.convolve(
                scores,
                np.ones(10) / 10,
                mode="valid",
            )

            live = rolling.min() >= THRESHOLD

            totals[kind] += 1
            errors[kind] += int(
                live != (kind == "real")
            )

        results.append({
            "model": model_name,
            "features": feature_set,
            "bpcer": pooled["bpcer"],
            "print": pooled["apcer"]["print"],
            "screen": pooled["apcer"]["screen"],
            "acer": pooled["acer"],
            "worst_fold": max(
                m["acer"] for m in fold_metrics
            ),
            "errors": dict(errors),
            "totals": dict(totals),
        })

print("\n" + "=" * 70)
print("FINAL CLASSIFIER COMPARISON")

for rank, result in enumerate(
    sorted(results, key=lambda r: r["acer"]),
    start=1,
):

    print(
        f"\n#{rank} "
        f"{result['model']} | "
        f"{result['features']}"
    )

    print(f"  BPCER:           {result['bpcer']:.2%}")
    print(f"  APCER print:     {result['print']:.2%}")
    print(f"  APCER screen:    {result['screen']:.2%}")
    print(f"  Pooled ACER:     {result['acer']:.2%}")
    print(f"  Worst fold ACER: {result['worst_fold']:.2%}")

    print("  Recording errors:")

    for kind in ["real", "print", "screen"]:
        print(
            f"    {kind}: "
            f"{result['errors'].get(kind, 0)}"
            f"/{result['totals'][kind]}"
        )

print("\nClassifier comparison completed.")
print("No model files changed.")
