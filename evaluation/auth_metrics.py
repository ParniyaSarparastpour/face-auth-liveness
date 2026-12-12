import math
import statistics


def validate_distances(values):
    values = list(values)

    if not values:
        raise ValueError("At least one distance is required.")

    if any(
        not math.isfinite(v) or v < 0
        for v in values
    ):
        raise ValueError("Invalid distance.")

    return values


def matching_metrics(genuine, impostor, threshold=0.4):
    genuine = validate_distances(genuine)
    impostor = validate_distances(impostor)

    if not math.isfinite(threshold) or threshold < 0:
        raise ValueError("Invalid threshold.")

    false_accepts = sum(d <= threshold for d in impostor)
    false_rejects = sum(d > threshold for d in genuine)

    return {
        "threshold": threshold,
        "genuine_count": len(genuine),
        "impostor_count": len(impostor),
        "false_accepts": false_accepts,
        "false_rejects": false_rejects,
        "far": false_accepts / len(impostor),
        "frr": false_rejects / len(genuine),
    }


def decision_metrics(genuine, impostor):
    genuine = list(genuine)
    impostor = list(impostor)

    if not genuine or not impostor:
        raise ValueError("Both attempt classes are required.")

    if any(type(v) is not bool for v in genuine + impostor):
        raise ValueError("Decisions must be boolean.")

    return {
        "genuine_count": len(genuine),
        "impostor_count": len(impostor),
        "far": sum(impostor) / len(impostor),
        "frr": sum(not v for v in genuine) / len(genuine),
    }


def approximate_eer(genuine, impostor):
    genuine = validate_distances(genuine)
    impostor = validate_distances(impostor)

    scores = sorted(set(genuine + impostor))

    thresholds = [
        math.nextafter(scores[0], -math.inf),
        *scores,
    ]

    candidates = []

    for threshold in thresholds:
        far = sum(d <= threshold for d in impostor) / len(impostor)
        frr = sum(d > threshold for d in genuine) / len(genuine)

        candidates.append({
            "threshold": threshold,
            "far": far,
            "frr": frr,
            "eer": (far + frr) / 2,
            "gap": abs(far - frr),
        })

    return min(
        candidates,
        key=lambda r: (r["gap"], r["eer"]),
    )


def latency_metrics(values):
    values = sorted(values)

    if not values:
        raise ValueError("Latency samples are required.")

    if any(
        not math.isfinite(v) or v < 0
        for v in values
    ):
        raise ValueError("Invalid latency.")

    p95_index = math.ceil(0.95 * len(values)) - 1

    return {
        "count": len(values),
        "mean_ms": statistics.mean(values),
        "median_ms": statistics.median(values),
        "p95_ms": values[p95_index],
        "min_ms": min(values),
        "max_ms": max(values),
    }
