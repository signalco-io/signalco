import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSecret, output, runtime } from '@pulumi/pulumi';
import { isRpcSecret, unwrapRpcSecret } from '@pulumi/pulumi/runtime/rpc.js';
import { createSignIn } from '../dist/sign-in-tests/createSignIn.js';

const projectId = 'prj_q8N5ElZfzvq4BjEMBIsyEfqe4jsI';

test('rejects unknown sign-in targets and cross-environment issuers before provisioning', () => {
    for (const [stack, domain] of [['shared', 'signalco.dev'], ['next', 'signalco.io'], ['production', 'signalco.dev']])
        assert.throws(() => createSignIn(stack, domain), /Unexpected Signalco/);
});

for (const [stack, domain] of [['next', 'signalco.dev'], ['production', 'signalco.io']]) {
    test(`${stack} sign-in secrets are isolated and only the web app receives storage and email access`, async () => {
        const resources = {};
        const signingKey = Buffer.alloc(32, stack === 'next' ? 1 : 2).toString('base64');
        await runtime.setMocks({
            newResource: ({ name, inputs }) => {
                resources[name] = inputs;
                return { id: name, state: { ...inputs, name, base64: signingKey } };
            },
            call: ({ token, inputs }) => {
                assert.equal(token, 'azure-native:storage:listStorageAccountKeys');
                assert.equal(inputs.accountName, 'saauth');
                return { keys: [{ value: 'test-storage-key' }] };
            },
        }, 'cloud-primary', `cloud-primary-${stack}`, false);
        const functions = createSignIn(stack, domain, { name: output('group') }, output(projectId), output('test-email'));
        assert.equal(await isSecret(functions.SIGNALCO_AUTH_SIGNING_KEY), true);
        assert.deepEqual(await output(functions).promise(), {
            SIGNALCO_AUTH_ISSUER: `https://app.${domain}`,
            SIGNALCO_AUTH_SIGNING_KEY: signingKey,
        });
        await runtime.disconnect();

        assert.equal(resources['signalco-auth-signing-key'].length, 32);
        assert.equal(resources.saauth.sku.name, 'Standard_LRS');
        assert.equal(resources.saauth.enableHttpsTrafficOnly, true);
        assert.equal(resources['auth-signin'].accountName, 'saauth');
        assert.equal(resources['auth-signin'].tableName, 'signin');
        const web = {};
        for (const variable of Object.values(resources).filter(input => input.projectId)) {
            assert.equal(variable.projectId, projectId);
            assert.deepEqual(variable.targets, [stack === 'next' ? 'preview' : 'production']);
            assert.equal(variable.gitBranch, stack === 'next' ? 'next' : undefined);
            assert.equal(variable.sensitive, true);
            assert.equal(isRpcSecret(variable.value), true);
            web[variable.key] = unwrapRpcSecret(variable.value);
        }
        assert.deepEqual(web, {
            SIGNALCO_AUTH_ISSUER: `https://app.${domain}`,
            SIGNALCO_AUTH_SIGNING_KEY: signingKey,
            SIGNALCO_AUTH_EMAIL: 'test-email',
            SIGNALCO_AUTH_STORAGE: 'DefaultEndpointsProtocol=https;AccountName=saauth;AccountKey=test-storage-key;EndpointSuffix=core.windows.net',
            SIGNALCO_AUTH_SENDER: `system@${domain}`,
        });
    });
}
