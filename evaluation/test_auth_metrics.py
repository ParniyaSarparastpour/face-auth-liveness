import unittest

from auth_metrics import (
    matching_metrics,
    decision_metrics,
    approximate_eer,
    latency_metrics,
)


class AuthMetricsTests(unittest.TestCase):

    def test_perfect_matching(self):
        result = matching_metrics(
            [0.1, 0.2],
            [0.5, 0.6],
        )

        self.assertEqual(result["far"], 0)
        self.assertEqual(result["frr"], 0)

    def test_matching_errors(self):
        result = matching_metrics(
            [0.2, 0.5],
            [0.3, 0.6],
        )

        self.assertEqual(result["far"], 0.5)
        self.assertEqual(result["frr"], 0.5)

    def test_threshold_boundary(self):
        result = matching_metrics([0.4], [0.4])

        self.assertEqual(result["far"], 1)
        self.assertEqual(result["frr"], 0)

    def test_final_decisions(self):
        result = decision_metrics(
            [True, True, False, True],
            [False, True, False, False],
        )

        self.assertEqual(result["far"], 0.25)
        self.assertEqual(result["frr"], 0.25)

    def test_perfect_eer(self):
        result = approximate_eer(
            [0.1, 0.2],
            [0.5, 0.6],
        )

        self.assertEqual(result["eer"], 0)

    def test_overlapping_eer(self):
        result = approximate_eer(
            [0.1, 0.5],
            [0.2, 0.6],
        )

        self.assertEqual(result["eer"], 0.5)
        self.assertEqual(result["gap"], 0)

    def test_latency(self):
        result = latency_metrics([10, 20, 30, 40, 50])

        self.assertEqual(result["mean_ms"], 30)
        self.assertEqual(result["median_ms"], 30)
        self.assertEqual(result["p95_ms"], 50)

    def test_missing_class(self):
        with self.assertRaises(ValueError):
            matching_metrics([0.1], [])

    def test_invalid_distance(self):
        with self.assertRaises(ValueError):
            matching_metrics([float("nan")], [0.5])

    def test_invalid_decision(self):
        with self.assertRaises(ValueError):
            decision_metrics([1], [False])

    def test_invalid_latency(self):
        with self.assertRaises(ValueError):
            latency_metrics([-1])


if __name__ == "__main__":
    unittest.main(verbosity=2)
