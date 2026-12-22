import { QueryClient } from '@tanstack/react-query';
import { showNotification } from '@signalco/ui-notifications';
import { DefaultHttpClient, type HttpRequest, HubConnectionBuilder, LogLevel, NullLogger } from '@microsoft/signalr';
import { getApiUrl } from '../services/HttpService';
import { contactKey } from '../hooks/signalco/useContact';
import { entityKey } from '../hooks/signalco/entity/useEntities';

// SignalR follows a JSON redirect during negotiation. Require a separate hub
// credential before letting the SDK leave the API origin.
class SignalcoHubClient extends DefaultHttpClient {
    override async send(request: HttpRequest) {
        const response = await super.send(request);
        if (request.url && new URL(request.url).pathname.endsWith('/negotiate') &&
            response.statusCode === 200 && typeof response.content === 'string') {
            const { url, accessToken } = JSON.parse(response.content) as { url?: string; accessToken?: string };
            if (url) {
                const hub = new URL(url);
                if (hub.username || hub.password)
                    throw new Error('SignalR does not accept URL credentials.');
                if (hub.protocol !== 'https:' || !hub.hostname.endsWith('.service.signalr.net') ||
                    hub.port || typeof accessToken !== 'string' || !accessToken)
                    throw new Error('Unexpected SignalR destination.');
            }
        }
        return response;
    }
}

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
            .withUrl(getApiUrl('/signalr/contacts'), {
                accessTokenFactory,
                httpClient: new SignalcoHubClient(NullLogger.instance)
            })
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
