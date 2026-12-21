import contextlib
import io
import json
import subprocess
import unittest
from unittest.mock import patch

import identity_inventory as inventory


class IdentityInventoryTests(unittest.TestCase):
    def test_only_selected_subjects_and_aggregate_counts(self):
        google = "google-oauth2|1234"
        data = {
            "users": [google, "email|one", "auth0|two", "other@example.org"],
            "userassignedentity": [google, google, "public", "1234"],
            "pats": [google, "private-prefix|redact"],
        }

        def fake_az(*args, query):
            self.assertIn("login", args)
            if args[:3] == ("storage", "table", "exists"):
                return True
            self.assertEqual(args[:3], ("storage", "entity", "query"))
            table = args[args.index("--table-name") + 1]
            column = "RowKey" if table == "users" else "PartitionKey"
            self.assertEqual(args[args.index("--select") + 1:], (column,))
            self.assertIn(f"map(&{column},items)", query)
            return {"subjects": data[table], "complete": True}

        with patch.object(inventory, "az", side_effect=fake_az):
            result = inventory.counts("sastore12345678", "login")
        self.assertEqual(json.loads(json.dumps(result)), {
            "users": {"rows": 4, "subjects": {"google": 1, "email": 1, "auth0": 1, "other": 1}},
            "owners": {"rows": 4, "subjects": {"google": 1, "public": 1, "numeric": 1}},
            "pats": {"rows": 2, "subjects": {"google": 1, "other": 1}},
        })

    def test_ambiguous_account_and_partial_results_are_not_reported(self):
        for matches in ([], ["saauth12345678"], ["sastore12345678", "sastore87654321"]):
            with patch.object(inventory, "az", return_value=matches), patch.object(inventory, "counts") as counts:
                self.assertEqual(inventory.main("next"), 1)
                counts.assert_not_called()
        with patch.object(inventory, "az", side_effect=[["sastore12345678"], True,
                          {"subjects": ["redact"], "complete": False}]), patch.object(inventory, "check_target"):
            self.assertEqual(inventory.main("production"), 1)

    def test_azure_failure_does_not_log_identifiers_or_credentials(self):
        output = io.StringIO()
        with patch.object(inventory, "az", return_value=["sastore12345678"]), \
                patch.object(inventory, "check_target") as check, \
                patch.object(inventory, "counts", side_effect=subprocess.CalledProcessError(1, ["redact"])), \
                contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            self.assertEqual(inventory.main("next"), 1)
        check.assert_called_once_with(inventory.TARGETS["next"][0], "sastore12345678")
        self.assertEqual(output.getvalue(), "")
