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
    if app=$(jq -cer --arg image "$REMOTE_BROWSER_IMAGE" '
        [.[] | select(.name | startswith("docker-app-rb"))] | select(length == 1) |
        .[0] | .properties as $p | select($p.template.containers[0].image == $image and
            $p.provisioningState == "Succeeded" and $p.latestRevisionName != null and
            $p.configuration.activeRevisionsMode == "Single" and
            ($p.configuration.registries | length) == 0 and
            ($p.configuration.ingress.fqdn | endswith(".azurecontainerapps.io"))) |
        {name, revision: $p.latestRevisionName, host: $p.configuration.ingress.fqdn}
        ' <<<"$apps"); then
        # A scaled-to-zero app can omit latestReadyRevisionName. Check the actual traffic target.
        revisions=$(az containerapp revision list -g "$group" -n "$(jq -r .name <<<"$app")" -o json --only-show-errors)
        if jq -e --argjson app "$app" --arg image "$REMOTE_BROWSER_IMAGE" '
            [.[] | select(.properties.active)] | select(length == 1) | .[0] |
            .name == $app.revision and .properties.provisioningState == "Provisioned" and
            .properties.trafficWeight == 100 and .properties.template.containers[0].image == $image
            ' <<<"$revisions" >/dev/null; then
            host=$(jq -r .host <<<"$app")
            python3 ../cloud/src/Signalco.Api.RemoteBrowser/smoke-test.py "https://$host" && exit 0
        fi
    fi
    echo "Waiting for $1 to serve the expected remote browser image ($attempt/30)"
    sleep 10
done
exit 1
