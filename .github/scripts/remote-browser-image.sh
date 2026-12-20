#!/usr/bin/env bash
# Publish only from next. Production must fetch the exact build tested on next.
set -euo pipefail

context=cloud/src/Signalco.Api.RemoteBrowser
repo=ghcr.io/signalco-io/signalco-remote-browser
tag="$repo:src-$(git rev-parse "HEAD:$context")"
case "$GITHUB_REF" in
    refs/heads/next|refs/heads/main) ;;
    *) echo "Unexpected deployment branch" >&2; exit 1 ;;
esac

export DOCKER_CONFIG
DOCKER_CONFIG=$(mktemp -d)
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
printf '%s' "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
unset GH_TOKEN
if ! docker pull --platform linux/amd64 "$tag"; then
    # Never overwrite a release tag on network, rate limit or permission errors.
    if [[ "$GITHUB_REF" != refs/heads/next ]]; then
        echo "Promote the remote browser through next first." >&2
        exit 1
    fi
    if ! result=$(docker manifest inspect "$tag" 2>&1); then
        if ! grep -Eqi 'manifest unknown|no such manifest|manifest_unknown|name unknown|name_unknown' <<<"$result"; then
            echo "Could not confirm the remote browser tag is absent." >&2
            exit 1
        fi
    else
        echo "The image exists but could not be pulled." >&2
        exit 1
    fi
    docker build --platform linux/amd64 -t "$tag" \
        --label "org.opencontainers.image.source=https://github.com/signalco-io/signalco" \
        --label "org.opencontainers.image.revision=$GITHUB_SHA" "$context"
    docker push "$tag"
    docker pull --platform linux/amd64 "$tag"
fi

reference=$(docker image inspect "$tag" --format '{{index .RepoDigests 0}}')
[[ "$reference" == "$repo@"* && "${reference#*@}" =~ ^sha256:[0-9a-f]{64}$ ]]
# A private or missing package must fail here, before any Azure changes.
docker logout ghcr.io
if ! docker manifest inspect "$reference" >/dev/null; then
    echo "The image is not available anonymously. Verify the GHCR package visibility before retrying." >&2
    exit 1
fi
docker pull --platform linux/amd64 "$reference"
docker run -d --name remote-browser --publish 127.0.0.1:18086:80 "$reference"
trap 'docker rm --force remote-browser; rm -rf "$DOCKER_CONFIG"' EXIT
curl -sS --retry 20 --retry-all-errors --retry-delay 1 --max-time 3 -o /dev/null http://127.0.0.1:18086/
python3 "$context/smoke-test.py" http://127.0.0.1:18086
echo "image=$reference" >> "$GITHUB_OUTPUT"
