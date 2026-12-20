#!/usr/bin/env bash
set -euo pipefail

case "$1" in
    next) group=signalco-cloud-next51fc75f9 ;;
    production) group=signalco-cloud-production8ae11734 ;;
    *) exit 1 ;;
esac
[[ "$REMOTE_BROWSER_IMAGE" == ghcr.io/signalco-io/signalco-remote-browser@sha256:* ]]
for attempt in {1..30}; do
    apps=$(az containerapp list --resource-group "$group" -o json --only-show-errors)
    if host=$(jq -er --arg image "$REMOTE_BROWSER_IMAGE" '
        [.[] | select(.name | startswith("docker-app-rb"))] | select(length == 1) |
        .[0].properties | select(.template.containers[0].image == $image and
            .provisioningState == "Succeeded" and .latestRevisionName != null and
            .latestRevisionName == .latestReadyRevisionName and
            .configuration.activeRevisionsMode == "Single") |
        .configuration.ingress.fqdn | select(endswith(".azurecontainerapps.io"))
        ' <<<"$apps"); then
        python3 ../cloud/src/Signalco.Api.RemoteBrowser/smoke-test.py "https://$host" && exit 0
    fi
    echo "Waiting for $1 to serve the expected remote browser image ($attempt/30)"
    sleep 10
done
exit 1
