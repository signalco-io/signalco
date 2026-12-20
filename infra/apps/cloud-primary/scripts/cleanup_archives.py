"""Prune Signalco Functions packages under the deployment lock. Dry run by default."""

import argparse
import json
import logging
import re
import subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit


SUBSCRIPTION = "d22db5bd-ca9a-447c-9b1b-dc56aca401d7"
TARGETS = {
    "next": ("signalco-cloud-next51fc75f9", "safuncs3a899f6a"),
    "production": ("signalco-cloud-production8ae11734", "safuncsaf12419f"),
}
PREFIXES = {
    "cpub", "rbpub", "intusageproc", "intcontactst", "inttimeentit",
    "intmaintenan", "intmigration", "chsamsung", "chslack", "chzigbee2mqtt",
    "chphilipshue", "chirobot", "chstation",
}
# Before November 2024 the suffix was the publication time in milliseconds.
PACKAGE = re.compile(r"zip-([a-z0-9]+)-(?:hash[0-9a-f]{32}|[0-9]{13})\.zip")


class UnsafeInventory(Exception):
    """Only fixed messages, never a setting, token, or API response."""


def require(condition, reason):
    if not condition:
        raise UnsafeInventory(reason)


def az(*args, query):
    # Capture both streams. Even a failed query may contain credentials.
    command = ["az", *args, "--query", query, "-o", "json", "--only-show-errors"]
    if args[:2] != ("account", "show"):
        command.extend(["--subscription", SUBSCRIPTION])
    return json.loads(subprocess.run(command, capture_output=True, check=True, timeout=90).stdout)


def scope(group):
    return f"/subscriptions/{SUBSCRIPTION}/resourceGroups/{group}/providers"


def check_target(group, account):
    require(az("account", "show", query="id") == SUBSCRIPTION, "Unexpected Azure subscription")
    resource = az("storage", "account", "show", "-g", group, "-n", account, query="id")
    expected = f"{scope(group)}/Microsoft.Storage/storageAccounts/{account}"
    require(resource.lower() == expected.lower(), "Unexpected storage account")


def child_names(ids, parent):
    require(isinstance(ids, list), "Missing Function App or slot inventory")
    names = []
    for resource in ids:
        base, _, name = resource.lower().rpartition("/")
        require(base == parent.lower() and re.fullmatch("[a-z0-9-]+", name)
                and name not in names, "Ambiguous Function App or slot inventory")
        names.append(name)
    return names


def inventory(environment):
    group, account = TARGETS[environment]
    sites = f"{scope(group)}/Microsoft.Web/sites"
    apps = child_names(az("functionapp", "list", "-g", group, query="map(&id, @)"), sites)
    expected = PREFIXES | ({"chgithubapp"} if environment == "next" else set())
    require(len(apps) == len(expected), "Unexpected Function App count")

    def packages(app):
        args = ["-g", group, "-n", app]
        slots = az("functionapp", "deployment", "slot", "list", *args, query="map(&id, @)")
        refs = {}
        for slot in ["", *child_names(slots, f"{sites}/{app}/slots")]:
            values = az("functionapp", "config", "appsettings", "list", *args,
                        *(["--slot", slot] if slot else []),
                        query="[?name=='WEBSITE_RUN_FROM_PACKAGE'].value")
            require(isinstance(values, list) and len(values) == 1, "Missing or ambiguous package setting")
            url = urlsplit(values[0])
            name = url.path.removeprefix("/zips/")
            match = PACKAGE.fullmatch(name)
            require(url.scheme == "https" and url.netloc == f"{account}.blob.core.windows.net"
                    and url.path.startswith("/zips/") and match and match[1] in expected,
                    "Unrecognized deployment package URL")
            if slot:
                require(match[1] == PACKAGE.fullmatch(refs[app, ""])[1], "Unexpected slot package prefix")
            refs[(app, slot)] = name
        return refs

    with ThreadPoolExecutor(max_workers=4) as pool:
        refs = {key: value for app_refs in pool.map(packages, apps) for key, value in app_refs.items()}
    require({PACKAGE.fullmatch(refs[app, ""])[1] for app in apps} == expected,
            "Missing or duplicate active package prefix")
    return refs


def open_container(group, account):
    from azure.core.credentials import AccessToken
    from azure.core.exceptions import HttpResponseError
    from azure.storage.blob import ContainerClient

    class CliCredential:
        def get_token(self, *scopes, **kwargs):
            token = az("account", "get-access-token", "--resource", "https://storage.azure.com/",
                       query="{token:accessToken,expires:expires_on}")
            return AccessToken(token["token"], int(token["expires"]))

    endpoint = f"https://{account}.blob.core.windows.net"
    client = ContainerClient(endpoint, "zips", credential=CliCredential())
    try:
        next(iter(client.list_blobs(results_per_page=1)), None)
        return client
    except HttpResponseError as error:
        client.close()
        if getattr(error, "error_code", None) != "AuthorizationPermissionMismatch":
            raise
    # The existing Pulumi identity may have management permissions only.
    key = az("storage", "account", "keys", "list", "-g", group, "-n", account,
             query="[?keyName=='key1'].value | [0]")
    require(bool(key), "Missing storage credential")
    return ContainerClient(endpoint, "zips", credential=key)


def scan(client):
    blobs, snapshots = {}, set()
    # ItemPaged follows continuation markers, including beyond the first 5,000.
    for blob in client.list_blobs(include=["snapshots"]):
        if blob.snapshot:
            snapshots.add(blob.name)
            continue
        require(blob.name not in blobs and not blob.deleted and blob.etag and blob.etag != "*",
                "Incomplete or duplicate blob properties")
        blobs[blob.name] = blob
    return blobs, snapshots


def plan(blobs, snapshots, active, now):
    require(active and active <= blobs.keys(), "Missing active deployment package")
    prefixes = {PACKAGE.fullmatch(name)[1] for name in active}
    groups = defaultdict(list)
    for name, blob in blobs.items():
        match = PACKAGE.fullmatch(name)
        if match and match[1] in prefixes and name not in active:
            groups[match[1]].append(blob)

    candidates = []
    for group in groups.values():
        group.sort(key=lambda blob: (blob.last_modified, blob.name), reverse=True)
        for blob in group[3:]:
            if (blob.last_modified < now - timedelta(days=30) and blob.name not in snapshots
                    and blob.blob_type == "BlockBlob" and blob.lease.state == "available"
                    and blob.copy.status != "pending"):
                candidates.append(blob)
    return candidates


def totals(blobs):
    return {"count": len(blobs), "bytes": sum(blob.size for blob in blobs)}


def delete_one(client, blob):
    from azure.core import MatchConditions

    # No snapshot deletion. Concurrent replacement or snapshot creation must fail.
    etag = blob.etag if blob.etag.startswith('"') else f'"{blob.etag}"'
    client.delete_blob(blob.name, etag=etag, match_condition=MatchConditions.IfNotModified)


def cleanup(environment, apply, report):
    group, account = TARGETS[environment]
    check_target(group, account)
    refs = inventory(environment)
    active = set(refs.values())
    with open_container(group, account) as client:
        blobs, snapshots = scan(client)
        candidates = plan(blobs, snapshots, active, datetime.now(timezone.utc))
        deleted = report["deleted"] = {"count": 0, "bytes": 0}
        report.update(references=len(refs), active=len(active), listed=totals(blobs.values()),
                      candidates=totals(candidates))
        if not apply or not candidates:
            return

        def recheck():
            require(inventory(environment) == refs, "Deployment references changed")

        with ThreadPoolExecutor(max_workers=8) as pool:
            for start in range(0, len(candidates), 64):
                if start % 1024 == 0:
                    recheck()
                batch = candidates[start:start + 64]
                futures = [pool.submit(delete_one, client, blob) for blob in batch]
                for blob, future in zip(batch, futures):
                    if future.exception() is None:
                        deleted["count"] += 1
                        deleted["bytes"] += blob.size
                require(deleted["count"] == start + len(batch), "Conditional blob deletion failed")
        recheck()
        remaining, _ = scan(client)
        require(all(name in remaining and remaining[name].etag == blobs[name].etag for name in active),
                "Active package changed or missing after cleanup")
        require(all(blob.name not in remaining for blob in candidates), "Incomplete archive cleanup")
        report.update(remaining=totals(remaining.values()), verified=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("environment", choices=TARGETS)
    parser.add_argument("--apply", action="store_true", help="Delete only verified obsolete packages")
    args = parser.parse_args()
    logging.disable(logging.CRITICAL)
    report = {"environment": args.environment, "mode": "apply" if args.apply else "dry-run"}
    try:
        cleanup(args.environment, args.apply, report)
    except Exception as error:
        report["error"] = str(error) if isinstance(error, UnsafeInventory) else type(error).__name__
    print(json.dumps(report))
    return int("error" in report)


if __name__ == "__main__":
    raise SystemExit(main())
