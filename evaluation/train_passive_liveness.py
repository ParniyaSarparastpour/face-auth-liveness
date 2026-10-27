import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "evaluation" / "data" / "liveness"
MODEL_PATH = ROOT / "client" / "public" / "models" / "passive-liveness.json"
THRESHOLD = 0.5


def load_data():
    X, y, kinds, groups, names = [], [], [], [], None
    files = sorted(DATA_DIR.glob("*.json"))
    if not files:
        raise SystemExit(f"No .json files in {DATA_DIR}")
    for file in files:
        data = json.loads(file.read_text(encoding="utf-8"))
        if names is None:
            names = data["featureNames"]
        elif data["featureNames"] != names:
            raise SystemExit(f"{file.name}: feature names differ from the other files")
        for rec in data["recordings"]:
            for sample in rec["samples"]:
                X.append(sample)
                y.append(1 if rec["label"] == "real" else 0)
                kinds.append(rec["label"])
                groups.append(f"{file.name}/{rec['id']}")
    return np.array(X, dtype=float), np.array(y), np.array(kinds), np.array(groups), names


def new_model():
    return make_pipeline(
        StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=1000),
    )


def iso_metrics(y, kinds, scores, threshold):
    predicted_live = scores >= threshold
    apcer = {
        kind: float(np.mean(predicted_live[kinds == kind]))
        for kind in sorted(set(kinds) - {"real"})
    }
    bpcer = float(np.mean(~predicted_live[y == 1]))
    worst = max(apcer.values())
    return {"apcer": apcer, "apcerMax": worst, "bpcer": bpcer, "acer": (worst + bpcer) / 2}


def main():
    X, y, kinds, groups, names = load_data()
    n_recordings = len(set(groups))
    print(f"{len(X)} samples from {n_recordings} recordings")
    for kind in sorted(set(kinds)):
        print(f"  {kind:7s} {np.sum(kinds == kind):5d} samples, "
              f"{len(set(groups[kinds == kind]))} recordings")
    if len(set(y)) < 2:
        raise SystemExit("Need both real and attack recordings.")


    folds = min(5, n_recordings)
    scores = np.zeros(len(X))
    for train, test in GroupKFold(n_splits=folds).split(X, y, groups):
        if len(set(y[train])) < 2:
            raise SystemExit("A fold has only one class: record more real and attack videos.")
        model = new_model().fit(X[train], y[train])
        scores[test] = model.predict_proba(X[test])[:, 1]
    metrics = iso_metrics(y, kinds, scores, THRESHOLD)
    print(f"\nCross-validated ({folds} folds by recording), threshold {THRESHOLD}:")
    for kind, value in metrics["apcer"].items():
        print(f"  APCER {kind:7s} {value:6.1%}")
    print(f"  APCER max     {metrics['apcerMax']:6.1%}")
    print(f"  BPCER         {metrics['bpcer']:6.1%}")
    print(f"  ACER          {metrics['acer']:6.1%}")


    model = new_model().fit(X, y)
    scaler, clf = model.named_steps["standardscaler"], model.named_steps["logisticregression"]
    print("\nMost important features (standardized weights):")
    for i in np.argsort(-np.abs(clf.coef_[0]))[:6]:
        print(f"  {names[i]:14s} {clf.coef_[0][i]:+.2f}")

    MODEL_PATH.write_text(json.dumps({
        "featureNames": names,
        "mean": scaler.mean_.tolist(),
        "scale": scaler.scale_.tolist(),
        "coef": clf.coef_[0].tolist(),
        "intercept": float(clf.intercept_[0]),
        "threshold": THRESHOLD,
        "trainedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "samples": {kind: int(np.sum(kinds == kind)) for kind in sorted(set(kinds))},
        "crossValidation": metrics,
    }, indent=2), encoding="utf-8")
    print(f"\nModel saved to {MODEL_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()