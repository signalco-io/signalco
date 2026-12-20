import contextlib
from datetime import datetime, timedelta, timezone
import io
import json
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import cleanup_archives as archive


NOW = datetime.now(timezone.utc)


def package(index, prefix="cpub"):
    return f"zip-{prefix}-hash{index:032x}.zip"


def blob(index, days=90, prefix="cpub", **props):
    values = dict(name=package(index, prefix), last_modified=NOW - timedelta(days=days),
                  size=10, snapshot=None, deleted=False, etag="0x1", blob_type="BlockBlob",
                  lease=SimpleNamespace(state="available"), copy=SimpleNamespace(status=None))
    return SimpleNamespace(**{**values, **props})


class InventoryTests(unittest.TestCase):
    def test_scope_and_current_subscription_pinned(self):
        group, account = archive.TARGETS["next"]
        with patch.object(archive, "az", return_value="another"):
            self.assertRaises(archive.UnsafeInventory, archive.check_target, group, account)
        with patch.object(archive, "az", side_effect=[archive.SUBSCRIPTION,
                          f"{archive.scope('other')}/Microsoft.Storage/storageAccounts/{account}"]):
            self.assertRaises(archive.UnsafeInventory, archive.check_target, group, account)

    def setUp(self):
        self.environment = "next"
        self.packages = {}

    def fake_az(self, *args, query):
        group, account = archive.TARGETS[self.environment]
        self.assertIn(group, args)
        sites = f"{archive.scope(group)}/Microsoft.Web/sites"
        if args[1] == "list":
            prefixes = archive.PREFIXES | ({"chgithubapp"} if self.environment == "next" else set())
            return [f"{sites}/{prefix}" for prefix in prefixes]
        app = args[args.index("-n") + 1]
        if args[1] == "deployment":
            return [f"{sites}/{app}/slots/staging"] if app == "cpub" else []
        self.assertIn("WEBSITE_RUN_FROM_PACKAGE", query)
        slot = "--slot" in args
        url = f"https://{account}.blob.core.windows.net/zips/{package(int(slot), app)}?sig=sensitive"
        return self.packages.get((app, slot), [url])

    def test_all_apps_and_slots_without_sas(self):
        with patch.object(archive, "az", side_effect=self.fake_az):
            for self.environment, count in (("next", 15), ("production", 14)):
                refs = archive.inventory(self.environment)
                self.assertEqual(len(refs), count)
                self.assertEqual(refs["cpub", "staging"], package(1))
                self.assertNotIn("sensitive", str(refs))

    def test_incomplete_or_ambiguous_inventory_fails_closed(self):
        url = "https://safuncs3a899f6a.blob.core.windows.net/zips/" + package(0, "rbpub")
        for values in ([], ["1"], [url, url], [url], [url.replace("zips", "other")],
                       [url.replace("safuncs3a899f6a", "safuncsaf12419f")]):
            self.packages["cpub", False] = values
            with patch.object(archive, "az", side_effect=self.fake_az):
                self.assertRaises(archive.UnsafeInventory, archive.inventory, self.environment)
        with patch.object(archive, "az", return_value=[]):
            self.assertRaises(archive.UnsafeInventory, archive.inventory, self.environment)
        self.assertRaises(archive.UnsafeInventory, archive.child_names, ["/wrong/app"], "/sites")
        self.assertRaises(archive.UnsafeInventory, archive.child_names, ["/s/a", "/s/A"], "/s")


class CleanupTests(unittest.TestCase):
    def test_keep_each_active_and_three_rollbacks_and_recent_packages(self):
        active = {package(0), package(1), package(0, "rbpub")}
        items = [blob(i, 100 - i, p) for i in range(7) for p in ("cpub", "rbpub")]
        legacy = "zip-rbpub-1672531200000.zip"
        items += [blob(8, 190, name=legacy), blob(9, name="zip-cpub-alien.zip"), blob(1, prefix="other"),
                  blob(10, lease=SimpleNamespace(state="leased")), blob(11, blob_type="PageBlob")]
        # Five recent uploads must all survive, including the 30-day boundary.
        items += [blob(i, i) for i in range(26, 31)]
        targets = archive.plan({b.name: b for b in items}, {package(4)}, active, NOW)
        self.assertEqual({b.name for b in targets}, {legacy, package(1, "rbpub"),
                         package(2, "rbpub"), package(3, "rbpub"), package(2), package(3),
                         package(5), package(6)})

    def setUp(self):
        self.client = MagicMock()
        self.client.__enter__.return_value = self.client
        self.items = {package(i): blob(i) for i in range(6)}
        self.client.list_blobs.side_effect = lambda include: iter(self.items.values())
        self.refs = {("cpub", ""): package(0)}
        self.report = {}
        self.check = self.start_patch("check_target")
        self.start_patch("open_container").return_value = self.client
        self.inventory = self.start_patch("inventory")
        self.inventory.return_value = self.refs
        self.delete = self.start_patch("delete_one")
        self.delete.side_effect = lambda client, item: self.items.pop(item.name)

    def start_patch(self, name):
        patcher = patch.object(archive, name)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def test_dry_run_default_and_multiple_pages(self):
        self.client.list_blobs.side_effect = lambda include: (blob(i) for i in range(5200))
        output = io.StringIO()
        with contextlib.redirect_stdout(output), patch.object(sys, "argv", ["cleanup", "next"]):
            self.assertEqual(archive.main(), 0)
        self.check.assert_called_once_with(*archive.TARGETS["next"])
        self.assertEqual(json.loads(output.getvalue())["candidates"], {"count": 5196, "bytes": 51960})
        self.delete.assert_not_called()

    def test_apply_protects_snapshots_and_rechecks_after_deleting(self):
        self.client.list_blobs.side_effect = lambda include: iter([*self.items.values(), blob(1, snapshot="old")])
        archive.cleanup("next", True, self.report)
        self.assertEqual(self.report["deleted"], {"count": 1, "bytes": 10})
        self.assertTrue(self.report["verified"])
        self.assertIn(package(0), self.items)
        self.assertIn(package(1), self.items)
        self.assertEqual(self.inventory.call_count, 3)

    def test_missing_active_package_or_changed_deployment_prevents_deletes(self):
        self.inventory.return_value = {("cpub", ""): package(9)}
        self.assertRaises(archive.UnsafeInventory, archive.cleanup, "next", True, self.report)
        self.inventory.side_effect = [self.refs, {("cpub", ""): package(1)}]
        self.assertRaises(archive.UnsafeInventory, archive.cleanup, "next", True, self.report)
        self.delete.assert_not_called()

    def test_rejects_unsuccessful_or_unverified_deletion(self):
        self.delete.side_effect = RuntimeError("Precondition failed")
        self.assertRaises(archive.UnsafeInventory, archive.cleanup, "next", True, self.report)
        self.assertEqual(self.report["deleted"]["count"], 0)
        self.delete.side_effect = None
        self.assertRaises(archive.UnsafeInventory, archive.cleanup, "next", True, self.report)

    def test_cli_failure_does_not_log_secrets(self):
        self.inventory.side_effect = RuntimeError("sensitive SAS or key")
        output = io.StringIO()
        with contextlib.redirect_stdout(output), patch.object(sys, "argv", ["cleanup", "next", "--apply"]):
            self.assertEqual(archive.main(), 1)
        self.assertNotIn("sensitive", output.getvalue())
        self.assertEqual(json.loads(output.getvalue())["error"], "RuntimeError")


if __name__ == "__main__":
    unittest.main()
