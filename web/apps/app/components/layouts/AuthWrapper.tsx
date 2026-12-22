'use client';

import { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { SessionContext, type UserSession } from '../../src/hooks/useCurrentUser';
import RealtimeService from '../../src/realtime/realtimeService';
import { readSession, type SignedInSession } from '../../src/services/authSession';
import { setTokenFactory } from '../../src/services/HttpService';
import Login, { SessionStatus } from '../Login';

type AuthState =
    | { state: 'loading' | 'unavailable' | 'changed' }
    | { state: 'anonymous'; googleEnabled: boolean }
    | { state: 'ready'; session: UserSession };

export function AuthWrapper({ children }: PropsWithChildren) {
    const [auth, setAuth] = useState<AuthState>({ state: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        let current: SignedInSession | undefined;
        let refreshing: Promise<void> | undefined;
        let disconnect: (() => void) | undefined;
        let expiry: ReturnType<typeof setTimeout> | undefined;

        function stop() {
            controller.abort();
            clearTimeout(expiry);
            disconnect?.();
            setTokenFactory(undefined);
            current = undefined;
        }

        function end(next: AuthState) {
            if (signal.aborted)
                return;
            stop();
            setAuth(next);
        }

        async function getToken() {
            if (current && current.expiresAt - Date.now() < 60_000)
                await refresh();
            if (!current || signal.aborted || current.expiresAt <= Date.now())
                throw new Error('The session has expired.');
            return current.accessToken;
        }

        async function load() {
            const session = await readSession(signal);
            if (signal.aborted)
                return;
            if (session.user === null)
                return end({ state: 'anonymous', googleEnabled: session.googleEnabled });
            if (current && current.user.sub !== session.user.sub)
                return end({ state: 'changed' });
            if (!session.accessToken || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now())
                return end({ state: 'unavailable' });

            // Only the in-memory token factory holds credentials. React receives profile data.
            current = session;
            if (!disconnect) {
                setTokenFactory(getToken);
                disconnect = RealtimeService.connect(getToken);
            }
            clearTimeout(expiry);
            expiry = setTimeout(checkSession, session.expiresAt - Date.now());
            const { user, passkeyCount, emailEnabled } = session;
            setAuth({ state: 'ready', session: { user, passkeyCount, emailEnabled, refresh } });
        }

        function refresh() {
            refreshing ??= load().finally(() => { refreshing = undefined; });
            return refreshing;
        }

        function checkSession() {
            if (!signal.aborted)
                void refresh().catch(() => end({ state: 'unavailable' }));
        }

        // Recheck the cookie after another tab signs out or changes account.
        window.addEventListener('focus', checkSession);
        checkSession();
        return () => {
            window.removeEventListener('focus', checkSession);
            stop();
        };
    }, [attempt]);

    const retry = useCallback(() => {
        setAuth({ state: 'loading' });
        setAttempt(value => value + 1);
    }, []);

    if (auth.state === 'ready')
        return <SessionContext.Provider value={auth.session}>{children}</SessionContext.Provider>;
    if (auth.state === 'anonymous')
        return <Login googleEnabled={auth.googleEnabled} onSignedIn={retry} />;
    return <SessionStatus state={auth.state} onRetry={retry} />;
}
