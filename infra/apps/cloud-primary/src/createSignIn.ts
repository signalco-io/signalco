import { createStorageAccount } from '@infra/pulumi/azure';
import type { ResourceGroup } from '@pulumi/azure-native/resources/index.js';
import { Table } from '@pulumi/azure-native/storage/index.js';
import { interpolate, type Output, secret } from '@pulumi/pulumi';
import { RandomBytes } from '@pulumi/random';
import { ProjectEnvironmentVariable } from '@pulumiverse/vercel';

export function createSignIn(
    stack: string,
    domain: string,
    resourceGroup: ResourceGroup,
    appProjectId: Output<string>,
    emailConnection: Output<string>,
) {
    const production = stack === 'production';
    if (!(production && domain === 'signalco.io') && !(stack === 'next' && domain === 'signalco.dev'))
        throw new Error('Unexpected Signalco sign-in stack or domain');

    // Both stacks deploy to the same Vercel project. Never fall back to all previews.
    const projectId = appProjectId.apply(id => {
        if (id !== 'prj_q8N5ElZfzvq4BjEMBIsyEfqe4jsI')
            throw new Error('Unexpected Signalco app project');
        return id;
    });

    // The app can only reach sign-in state, never the main user, grant or PAT tables.
    const storage = createStorageAccount(resourceGroup, 'auth', production);
    const table = new Table('auth-signin', {
        accountName: storage.storageAccount.name,
        resourceGroupName: resourceGroup.name,
        tableName: 'signin',
    }, { protect: production });
    const key = new RandomBytes('signalco-auth-signing-key', { length: 32 }, {
        additionalSecretOutputs: ['base64', 'hex'],
    });
    const functionSettings = {
        SIGNALCO_AUTH_ISSUER: `https://app.${domain}`,
        SIGNALCO_AUTH_SIGNING_KEY: secret(key.base64),
    };
    const webSettings = {
        ...functionSettings,
        SIGNALCO_AUTH_STORAGE: interpolate`${storage.connectionString};EndpointSuffix=core.windows.net`,
        SIGNALCO_AUTH_EMAIL: emailConnection,
        SIGNALCO_AUTH_SENDER: `system@${domain}`,
    };
    // The CLI-deployed Vercel project has no Git integration. A preview target
    // would share credentials with every PR. Only the trusted next deployment
    // reads this encrypted output and passes it to its individual deployment.
    if (!production) {
        const nextSignIn = secret(projectId.apply(() => webSettings));
        return { functionSettings, nextSignIn };
    }
    for (const [name, value] of Object.entries(webSettings)) {
        new ProjectEnvironmentVariable(`vercel-app-${name}`, {
            projectId,
            key: name,
            value: secret(value),
            sensitive: true,
            targets: ['production'],
        }, { dependsOn: [table], additionalSecretOutputs: ['value'] });
    }

    return { functionSettings };
}
