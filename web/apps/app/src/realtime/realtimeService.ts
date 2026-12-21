import { QueryClient } from '@tanstack/react-query';
import { showNotification } from '@signalco/ui-notifications';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { getApiUrl } from '../services/HttpService';
import { contactKey } from '../hooks/signalco/useContact';
import { entityKey } from '../hooks/signalco/entity/useEntities';

class SignalSignalRDeviceStateDto {
    entityId?: string;
    channelName?: string;
    contactName?: string;
    valueSerialized?: string;
    timeStamp?: string;
}

class RealtimeService {
    public queryClient?: QueryClient = undefined;

    constructor() {
        this.HandleDeviceStateAsync = this.HandleDeviceStateAsync.bind(this);
    }

    private async HandleDeviceStateAsync(state: string) {
        const change = JSON.parse(state) as SignalSignalRDeviceStateDto;
        if (typeof change.entityId === 'undefined' ||
            typeof change.channelName === 'undefined' ||
            typeof change.contactName === 'undefined' ||
            typeof change.timeStamp === 'undefined') {
            console.warn('Got device state with invalid values', state);
            return;
        }

        if (this.queryClient) {
            console.debug('Invalidated queries for entity and contact', change.entityId, change.channelName, change.contactName);
            this.queryClient.invalidateQueries({ queryKey: entityKey(change.entityId) });
            this.queryClient.invalidateQueries({ queryKey: contactKey(change) });
        }
    }

    connect(accessTokenFactory: () => Promise<string>) {
        const hub = new HubConnectionBuilder()
            .withUrl(getApiUrl('/signalr/contacts'), { accessTokenFactory })
            .configureLogging(LogLevel.Warning)
            .build();

        let disposed = false;
        let retry: ReturnType<typeof setTimeout> | undefined;
        let delay = 1000;

        function scheduleRetry() {
            if (disposed || retry)
                return;
            if (delay === 1000)
                showNotification('Real-time connection unavailable. Retrying…', 'warning');
            retry = setTimeout(start, delay);
            delay = Math.min(delay * 2, 60000);
        }

        async function start() {
            retry = undefined;
            try {
                await hub.start();
                if (disposed)
                    return;
                console.debug('SignalR connected');
                if (delay > 1000)
                    showNotification('Real-time connection to cloud established.', 'success');
                delay = 1000;
            } catch {
                scheduleRetry();
            }
        }

        hub.on('contact', this.HandleDeviceStateAsync);
        hub.onclose(scheduleRetry);
        void start();

        return () => {
            disposed = true;
            clearTimeout(retry);
            hub.off('contact', this.HandleDeviceStateAsync);
            void hub.stop().catch(() => console.warn('Unable to stop SignalR cleanly.'));
        };
    }
}

const service = new RealtimeService();

export default service;
