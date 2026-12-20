import assert from 'node:assert/strict';
import { test } from 'node:test';
import { remoteBrowserImage } from '../src/remoteBrowserImage.ts';

const image = 'ghcr.io/signalco-io/signalco-remote-browser';
const digest = 'sha256:' + 'b'.repeat(64);

test('only deploy the designated repository at an immutable digest', () => {
    const pinned = image + '@' + digest;
    assert.equal(remoteBrowserImage(pinned, false), pinned);
    for (const bad of [undefined, '', image, image + ':next', pinned + 'a', pinned.slice(1),
        image + '-other@' + digest, pinned.replace('ghcr.io', 'other.io')]) {
        assert.throws(() => remoteBrowserImage(bad, false), /REMOTE_BROWSER_IMAGE/);
    }
});

test('preview without credentials leaves the digest unknown', async () => {
    assert.equal(await remoteBrowserImage(undefined, true).isKnown, false);
    assert.throws(() => remoteBrowserImage(image + ':next', true), /REMOTE_BROWSER_IMAGE/);
});
