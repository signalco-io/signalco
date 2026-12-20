import { interpolate, unknown, type Input } from '@pulumi/pulumi';

const repository = 'ghcr.io/signalco-io/signalco-remote-browser';

export function remoteBrowserImage(reference: string | undefined, preview: boolean): Input<string> {
    // PRs cannot publish packages. Leave the digest unknown until the trusted push job runs.
    if (!reference && preview)
        return interpolate`${repository}@${unknown}`;

    const prefix = `${repository}@sha256:`;
    if (!reference?.startsWith(prefix) || !/^[0-9a-f]{64}$/.test(reference.slice(prefix.length)))
        throw new Error(`REMOTE_BROWSER_IMAGE must be a pinned SHA-256 digest of ${repository}.`);

    return reference;
}
