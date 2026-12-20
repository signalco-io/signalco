import { type ResourceGroup } from '@pulumi/azure-native/resources/index.js';
import { runtime } from '@pulumi/pulumi';
import { createContainerApp, type createLogWorkspace, createManagedEnvironment } from '@infra/pulumi/azure';
import { remoteBrowserImage } from './remoteBrowserImage.js';

export function createRemoteBrowser(
    resourceGroup: ResourceGroup,
    namePrefix: string,
    logWorkspace: ReturnType<typeof createLogWorkspace>,
    shouldProtect: boolean): { app: ReturnType<typeof createContainerApp> } {
    const environment = createManagedEnvironment(resourceGroup, namePrefix, logWorkspace, shouldProtect);
    const image = remoteBrowserImage(process.env.REMOTE_BROWSER_IMAGE, runtime.isDryRun());
    const app = createContainerApp(resourceGroup, namePrefix, environment.managedEnvironment, image, shouldProtect, { cpu: 1, memory: '2Gi', concurrentRequests: 3 });

    return {
        app,
    };
}