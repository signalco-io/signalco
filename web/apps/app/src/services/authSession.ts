export type SessionUser = {
    sub: string;
    email: string;
    name?: string;
    picture?: string;
};

export type SignedInSession = {
    user: SessionUser;
    passkeyCount: number;
    emailEnabled: boolean;
    googleEnabled: boolean;
    accessToken: string;
    expiresAt: number;
};

type Session = SignedInSession | { user: null; googleEnabled: boolean };

export class AuthError extends Error {
    constructor(public readonly status: number, public readonly code: string) {
        super('Authentication request failed.');
    }
}

async function authRequest<T>(path: string, options: RequestInit): Promise<T> {
    const response = await fetch('/api/auth/' + path, {
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        ...options
    });
    const data = await response.json();
    if (!response.ok)
        throw new AuthError(response.status, (data as { error?: string })?.error ?? 'unavailable');
    return data as T;
}

export function authPost<T = { ok: true }>(path: string, body: object = {}) {
    return authRequest<T>(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
}

export function readSession(signal: AbortSignal) {
    return authRequest<Session>('session', { signal });
}
