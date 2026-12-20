import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepWarmSettings } from '../src/config.ts';

test('only next disables the KeepWarm trigger', () => {
    assert.deepEqual(keepWarmSettings('next'), { 'AzureWebJobs.KeepWarm.Disabled': 'true' });
    for (const stack of ['production', 'shared', '', 'next-test'])
        assert.deepEqual(keepWarmSettings(stack), {});
});
