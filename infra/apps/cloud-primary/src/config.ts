import type { CheckFrequency } from '@infra/pulumi/checkly';

// Only the public APIs and channel apps have this timer. Keep business triggers enabled.
export function keepWarmSettings(stack: string): Record<string, string> {
    return stack === 'next' ? { 'AzureWebJobs.KeepWarm.Disabled': 'true' } : {};
}

// Monitoring intervals
export const ConfChannelApiCheckInterval: CheckFrequency = 120;
export const ConfCloudApiCheckInterval: CheckFrequency = 60;
export const ConfInternalApiCheckInterval: CheckFrequency = 180;
export const ConfPublicSignalRCheckInterval: CheckFrequency = 180;
