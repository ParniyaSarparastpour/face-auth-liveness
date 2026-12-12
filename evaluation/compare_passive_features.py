import numpy as np
from sklearn.model_selection import GroupKFold

from train_passive_liveness import (
    load_data,
    new_model,
    iso_metrics,
    THRESHOLD,
)

X, y, kinds, groups, names = load_data()

experiments = {
    "all_features": names,
    "texture_frequency": [
        name for name in names
        if name.startswith("lbp")
        or name in [
            "highRatio",
            "midRatio",
            "peakiness",
        ]
    ],
    "without_cb_cr": [
        name for name in names
        if name not in [
            "cbMean",
            "cbStd",
            "crMean",
            "crStd",
        ]
    ],
    "texture_frequency_sharpness": [
        name for name in names
        if name.startswith("lbp")
        or name in [
            "highRatio",
            "midRatio",
            "peakiness",
            "sharpness",
        ]
    ],
}

folds = min(5, len(set(groups)))

splits = list(
    GroupKFold(n_splits=folds).split(
        X, y, groups
    )
)

print("Samples:", len(X))
print("Recordings:", len(set(groups)))
print("Threshold:", THRESHOLD)

for name, selected in experiments.items():
    indices = [
        names.index(feature)
        for feature in selected
    ]

    features = X[:, indices]
    scores = np.zeros(len(X))

    for train, test in splits:
        model = new_model().fit(
            features[train],
            y[train],
        )

        scores[test] = model.predict_proba(
            features[test]
        )[:, 1]

    metrics = iso_metrics(
        y, kinds, scores, THRESHOLD
    )

    print("\n" + "=" * 50)
    print("Experiment:", name)
    print("Features:", len(selected))

    for kind, value in metrics["apcer"].items():
        print(f"APCER {kind}: {value:.2%}")

    print(f"BPCER: {metrics['bpcer']:.2%}")
    print(f"ACER: {metrics['acer']:.2%}")

print("\nFinished. Production model unchanged.")
