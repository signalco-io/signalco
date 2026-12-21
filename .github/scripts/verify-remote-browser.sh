#!/usr/bin/env bash
set -euo pipefail

case "$1" in
    next) group=signalco-cloud-next51fc75f9 ;;
    production) group=signalco-cloud-production8ae11734 ;;
    *) exit 1 ;;
esac
[[ "$REMOTE_BROWSER_IMAGE" == ghcr.io/signalco-io/signalco-remote-browser@sha256:* ]]

# Use a fixed ARM schema across Azure CLI and containerapp extension versions.
subscription=$(az account show --query id -o tsv)
[[ "$subscription" == d22db5bd-ca9a-447c-9b1b-dc56aca401d7 ]]
base="https://management.azure.com/subscriptions/$subscription/resourceGroups/$group/providers/Microsoft.App/containerApps"
read_apps() {
    az rest --method get --uri "$base$1?api-version=2025-07-01" -o json --only-show-errors |
        jq -ce 'select(.nextLink == null) | .value | arrays'
}

for attempt in {1..30}; do
    apps=$(read_apps '')
    app=$(jq -ce --arg image "$REMOTE_BROWSER_IMAGE" '
        [.[] | select(.name | startswith("docker-app-rb"))] | select(length == 1) |
        .[0] | .properties as $p |
        {name, revision: $p.latestRevisionName, host: $p.configuration.ingress.fqdn,
         imageMatches: ($p.template.containers[0].image == $image),
         state: $p.provisioningState, mode: $p.configuration.activeRevisionsMode,
         registryCount: ($p.configuration.registries | length)}
        ' <<<"$apps")
    echo "$1 browser ($attempt/30) $app"
    if jq -e '.imageMatches and .state == "Succeeded" and .mode == "Single" and
        .revision != null and .registryCount == 0 and (.host | endswith(".azurecontainerapps.io"))' <<<"$app" >/dev/null; then
        # A scaled-to-zero app can omit latestReadyRevisionName. Check the actual traffic target.
        revisions=$(read_apps "/$(jq -r .name <<<"$app")/revisions")
        active=$(jq -c --arg image "$REMOTE_BROWSER_IMAGE" '
            [.[] | select(.properties.active) | {name, state: .properties.provisioningState,
              traffic: .properties.trafficWeight, imageMatches: (.properties.template.containers[0].image == $image)}]
            ' <<<"$revisions")
        echo "Active revisions $active"
        if jq -e --argjson app "$app" 'length == 1 and (.[0] | .name == $app.revision and
            .state == "Provisioned" and .traffic == 100 and .imageMatches)' <<<"$active" >/dev/null; then
            host=$(jq -r .host <<<"$app")
            python3 ../cloud/src/Signalco.Api.RemoteBrowser/smoke-test.py "https://$host" && exit 0
        fi
    fi
    sleep 10
done
exit 1
