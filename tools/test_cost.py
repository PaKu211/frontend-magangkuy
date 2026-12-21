import unittest
from decimal import Decimal

from cost import METERS, estimate


class CostTest(unittest.TestCase):
    def setUp(self):
        self.sheet = dict(budget=100, requests=2000, credit=20, meters={
            name: dict(fixed=0, units=0, included=0, rate=0) for name in METERS
        })

    def test_credit_and_quota(self):
        self.sheet["meters"]["database"].update(fixed=80, units=40, included=10, rate=Decimal("0.5"))
        result = estimate(self.sheet)
        self.assertEqual(result["normal"]["threshold"], 95)
        self.assertEqual(result["normal"]["per1000"], "47.5000")
        self.assertEqual(result["withCredit"]["threshold"], 50)
        self.sheet["credit"] = 500
        self.assertEqual(estimate(self.sheet)["withCredit"]["monthly"], "0")

    def test_incomplete_or_invalid(self):
        for invalid in (None, True, -1, "0"):
            self.sheet["meters"]["auth"]["rate"] = invalid
            with self.assertRaises(ValueError):
                estimate(self.sheet)
        del self.sheet["meters"]["auth"]
        with self.assertRaises(ValueError):
            estimate(self.sheet)


if __name__ == "__main__":
    unittest.main()
