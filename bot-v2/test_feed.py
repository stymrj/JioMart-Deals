"""Regression test: the daily feed must never publish an empty list as a success.

JioMart answers GitHub's servers with HTTP 403. The scan used to swallow that
and print an empty deals list. Run: python bot-v2/test_feed.py
"""
import contextlib
import io
import json
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bot
import fetcher

ITEM = {"uid": 1, "name": "Atta 5 kg", "slug": "atta", "sellable": True,
        "price": {"effective": {"max": 100}, "marked": {"max": 400}}}


class FeedTest(unittest.TestCase):
    def scan(self, answer):
        """Run a feed scan with every HTTP answer replaced; returns (output, requests)."""
        calls = []

        def get(url, headers=None, timeout=10):
            calls.append(url)
            return answer(url)

        out = io.StringIO()
        with mock.patch.object(fetcher, "_get", get), mock.patch.object(bot, "init_db"), \
                mock.patch("time.sleep"), contextlib.redirect_stdout(out):
            try:
                bot.scan_once(["560045"], 50, 20, json_mode=True, strict=True)
            finally:
                self.calls, self.out = calls, out.getvalue()
        return self.out

    def test_blocked_fails_with_the_reason_after_one_request(self):
        with self.assertRaisesRegex(RuntimeError, "HTTP 403"):
            self.scan(lambda url: (403, "<H1>Access Denied</H1>"))
        self.assertEqual(len(self.calls), 1)
        self.assertNotIn('"deals"', self.out)

    def test_only_products_blocked(self):
        with self.assertRaisesRegex(RuntimeError, "HTTP 403"):
            self.scan(lambda url: (403, "") if "/products" in url else (200, {}))

    def test_server_errors_and_empty_answers_are_not_published(self):
        with self.assertRaisesRegex(RuntimeError, "HTTP 503"):
            self.scan(lambda url: (503, ""))
        with self.assertRaisesRegex(RuntimeError, "no products"):
            self.scan(lambda url: (200, {"items": []}))

    def test_deals_are_the_last_line(self):
        out = self.scan(lambda url: (200, {"items": [ITEM], "page": {"has_next": False}}))
        feed = json.loads(out.strip().splitlines()[-1])
        self.assertEqual([(d["title"], d["disc"]) for d in feed["deals"]], [("Atta 5 kg", 75)])

    def test_one_failing_category_does_not_lose_the_rest(self):
        out = self.scan(lambda url: (500, "") if "beauty" in url else (200, {"items": [ITEM]}))
        self.assertEqual(len(json.loads(out.strip().splitlines()[-1])["deals"]), 1)


if __name__ == "__main__":
    unittest.main()
