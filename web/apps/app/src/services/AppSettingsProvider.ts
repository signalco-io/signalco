import { isDeveloper } from './EnvProvider';

// Never let a saved developer preference choose where to send a session token.
export function signalcoApiEndpointIsProduction() {
    return typeof window === 'undefined' ? !isDeveloper : window.location.hostname === 'app.signalco.io';
}

export function signalcoApiEndpoint() {
    return signalcoApiEndpointIsProduction()
        ? 'https://api.signalco.io/api/'
        : 'https://api.signalco.dev/api/';
}
