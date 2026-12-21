import { isAbsoluteUrl, trimStartChar } from '@signalco/js';
import { signalcoApiEndpoint } from './AppSettingsProvider';

export function getApiUrl(url?: string): string {
    return signalcoApiEndpoint() + (url ? trimStartChar(url, '/') : '');
}

let tokenFactory: (() => Promise<string>) | undefined;

export function setTokenFactory(factory: typeof tokenFactory) {
    tokenFactory = factory;
}

export async function _getBearerTokenAsync() {
    if (!tokenFactory)
        throw new Error('Sign in before making an API request.');
    return `Bearer ${await tokenFactory()}`;
}

export async function requestAsync(
    url: string,
    method: 'get',
    data?: string | Record<string, string> | string[][] | URLSearchParams,
    headers?: Record<string, string>
): Promise<unknown>;
export async function requestAsync(
    url: string,
    method: 'post' | 'put' | 'delete',
    data?: unknown,
    headers?: Record<string, string>
): Promise<unknown>;

export async function requestAsync(
    url: string,
    method: 'get' | 'post' | 'put' | 'delete',
    data?: unknown,
    headers?: Record<string, string>
) {
    const urlResolved = new URL(isAbsoluteUrl(url) ? url : getApiUrl(url));
    if (urlResolved.origin !== new URL(signalcoApiEndpoint()).origin)
        throw new Error('Unexpected API origin.');
    const token = await _getBearerTokenAsync();
    try {
        if (method === 'get' && data != null) {
            urlResolved.search = new URLSearchParams(data as (string | Record<string, string> | string[][] | URLSearchParams)).toString();
        }
        const response = await fetch(urlResolved, {
            method: method,
            redirect: 'error',
            body: method !== 'get' ? JSON.stringify(data) : undefined,
            headers: {
                Accept: 'application/json',
                Authorization: token,
                'Content-Type': 'application/json',
                ...headers
            },
        });

        if (response.status === 200) {
            try {
                return await response.json();
            } catch {
                return null;
            }
        }

        if (response.status === 403) {
            console.warn('Token expired: ', response.statusText, response.status);
        }

        let bodyText: string | null = null;
        try {
            bodyText = await response.text()
        } catch {
            bodyText = 'empty response';
        }
        throw new Error(`Got status ${response.statusText} (${response.status}): ${bodyText}`, {
            cause: { statusCode: response.status },
        });
    } catch (err) {
        console.error('Unknown API error', err);
        throw err;
    }
}

export async function getAsync<T>(url: string, data?: string | Record<string, string> | string[][] | URLSearchParams): Promise<T> {
    return await requestAsync(url, 'get', data) as T;
}
