"""Report aggregate Signalco subject formats without reading emails, grants or token hashes."""

import json
import re
import subprocess
import sys
from collections import Counter

from cleanup_archives import TARGETS, az, check_target, require


def subject_type(subject):
    # Fixed labels only. A prefix from a stored identifier is never safe to print.
    if subject == "public":
        return "public"
    if re.fullmatch(r"google-oauth2\|[0-9]{1,64}", subject):
        return "google"
    if re.fullmatch(r"[0-9]+", subject):
        return "numeric"
    for prefix in ("auth0", "email", "signalco"):
        if subject.startswith(prefix + "|"):
            return prefix
    return "other"


def read_subjects(account, table, column, mode):
    options = ["--account-name", account, "--auth-mode", mode]
    exists = az("storage", "table", "exists", "--name", table, *options, query="exists")
    require(isinstance(exists, bool), "Invalid table inventory")
    if not exists:
        return []
    # Without a result limit Azure CLI follows all pages. Reject any partial inventory.
    result = az("storage", "entity", "query", "--table-name", table, *options, "--select", column,
                query=f"{{subjects:map(&{column},items),complete:!nextMarker}}")
    require(result["complete"] is True and isinstance(result["subjects"], list)
            and all(isinstance(s, str) and s for s in result["subjects"]), "Incomplete subject inventory")
    return result["subjects"]


def counts(account, mode):
    report = {}
    for label, table, column in (("users", "users", "RowKey"),
                                 ("owners", "userassignedentity", "PartitionKey"),
                                 ("pats", "pats", "PartitionKey")):
        rows = read_subjects(account, table, column, mode)
        report[label] = {"rows": len(rows), "subjects": Counter(map(subject_type, set(rows)))}
    return report


def inventory(stack):
    group, _ = TARGETS[stack]
    accounts = az("storage", "account", "list", "-g", group,
                  query="[?starts_with(name,'sastore')].name")
    require(len(accounts) == 1 and re.fullmatch(r"sastore[0-9a-f]{8}", accounts[0]),
            "Ambiguous general storage account")
    account = accounts[0]
    check_target(group, account)
    try:
        return counts(account, "login")
    except subprocess.CalledProcessError:
        # Some Pulumi identities have management access only. Let the CLI use
        # its existing account access, never pass credentials in arguments.
        return counts(account, "key")


def main(stack):
    try:
        print("Signalco identity counts", json.dumps(inventory(stack), sort_keys=True))
    except Exception:
        # Never log a request, identifier or raw Azure exception.
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1]))
