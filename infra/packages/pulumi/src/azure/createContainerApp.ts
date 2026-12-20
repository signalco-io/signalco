import { ContainerApp, ManagedEnvironment } from '@pulumi/azure-native/app/index.js';
import { ResourceGroup } from '@pulumi/azure-native/resources/index.js';
import { interpolate, type Input } from '@pulumi/pulumi';

export function createContainerApp(resourceGroup: ResourceGroup, namePrefix: string, environment: ManagedEnvironment, image: Input<string>, shouldProtect: boolean, captureCapacity?: { cpu: number; memory: string; concurrentRequests: number }) {
    const containerApp = new ContainerApp(`docker-app-${namePrefix}`, {
        resourceGroupName: resourceGroup.name,
        managedEnvironmentId: environment.id,
        configuration: {
            ingress: {
                external: true,
                targetPort: 80,
            },
            registries: [],
            secrets: [],
        },
        template: {
            containers: [{
                name: 'app',
                image,
                resources: captureCapacity ? { cpu: captureCapacity.cpu, memory: captureCapacity.memory } : undefined,
            }],
            scale: {
                minReplicas: 0,
                maxReplicas: 3,
                rules: captureCapacity ? [{
                    name: 'http-scaler',
                    http: { metadata: { concurrentRequests: String(captureCapacity.concurrentRequests) } },
                }] : undefined,
            },
        },
    }, {
        protect: shouldProtect,
    });

    return {
        app: containerApp,
        url: interpolate`https://${containerApp.configuration.apply(c => c?.ingress?.fqdn)}`,
    };
}
