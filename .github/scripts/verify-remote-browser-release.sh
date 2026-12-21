#!/usr/bin/env bash
# Run from infra after a trusted cloud-primary update, under its deployment mutex.
set +x
set -euo pipefail
umask 077
case "$STACK:$GITHUB_REF" in
    next:refs/heads/next|production:refs/heads/main) ;;
    *) echo "Unexpected Signalco release target" >&2; exit 1 ;;
esac
[[ "$GITHUB_EVENT_NAME" == push ]]

# azure/login supplies the Key Vault identity. Use the same Azure provider as
# the Pulumi update for the app and storage checks, without changing its RBAC.
export PATH="$PATH:$HOME/.pulumi/bin"
stack_config() {
    (cd apps/cloud-primary && pulumi config get "azure-native:$1" --stack "organization/cloud-primary/cloud-primary-$STACK")
}
subscription=$(stack_config subscriptionId)
tenant=$(stack_config tenantId)
client=$(stack_config clientId)
[[ "$subscription" == d22db5bd-ca9a-447c-9b1b-dc56aca401d7 && "$tenant" == c7837eb3-77ca-413b-8653-c97b08886678 ]]
secret=$(stack_config clientSecret)
[[ -n "$secret" ]]
unset AZURE_STORAGE_ACCOUNT AZURE_STORAGE_KEY
session=$(mktemp -d)
trap 'rm -rf -- "$session"' EXIT
export AZURE_CONFIG_DIR="$session"
if ! az login --service-principal --username "$client" --password="$secret" \
    --tenant "$tenant" --subscription "$subscription" --output none 2>"$session/login-error"; then
    echo "Azure login using the cloud-primary $STACK provider failed." >&2
    exit 1
fi
unset secret
../.github/scripts/verify-remote-browser.sh "$STACK"

if ! timeout --kill-after=5s 90s python3 -B apps/cloud-primary/scripts/identity_inventory.py "$STACK"; then
    echo "::warning::Could not verify Signalco identity counts. Check Azure Table access and storage scope for $STACK."
fi

if [[ "${ARCHIVE_PRUNING:-}" == enabled ]]; then
    # Stay inside the 30-minute deployment lease even on a slow release.
    remaining=$((ACQUIRED + 1500 - $(date +%s)))
    if (( remaining < 120 )); then
        echo "::warning::Skipping archive maintenance near the end of the deployment lease"
        exit 0
    fi
    timeout --kill-after=10s "${remaining}s" "$RUNNER_TEMP/archives/bin/python" -B \
        apps/cloud-primary/scripts/cleanup_archives.py "$STACK" --apply
fi
