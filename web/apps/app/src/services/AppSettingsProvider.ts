import UserSettingsProvider from './UserSettingsProvider';
import { isDeveloper } from './EnvProvider';

export const ApiProductionUrl = 'https://api.signalco.io/api/';
export const ApiDevelopmentUrl = 'https://api.signalco.dev/api/';

export function signalcoApiEndpointIsProduction() {
    return signalcoApiEndpoint() === ApiProductionUrl;
}

export function signalcoApiAudience() {
    // The next API still uses its original Auth0 identifier after the domain change.
    return signalcoApiEndpointIsProduction()
        ? 'https://api.signalco.io'
        : 'https://next-api.signalco.io';
}

export function signalcoApiEndpoint() {
    return UserSettingsProvider.value<string>(
        'dev:apiEndpoint',
        isDeveloper
            ? ApiDevelopmentUrl
            : ApiProductionUrl);
}

export function setSignalcoApiEndpoint(value: string) {
    UserSettingsProvider.set('dev:apiEndpoint', value);
}
