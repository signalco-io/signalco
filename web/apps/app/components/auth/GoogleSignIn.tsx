'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { Button } from '@signalco/ui-primitives/Button';
import useLocale from '../../src/hooks/useLocale';
import { authPost } from '../../src/services/authSession';

type GoogleIdentity = {
    initialize(config: {
        client_id: string;
        nonce: string;
        callback: (response: { credential: string }) => void;
    }): void;
    renderButton(target: HTMLElement, options: {
        width: number;
        size: 'large';
        text: 'continue_with';
        locale: string;
    }): void;
};

export function GoogleSignIn({ onSignedIn, locale }: { onSignedIn: () => void; locale: string }) {
    const { t } = useLocale('App', 'Auth');
    const target = useRef<HTMLDivElement>(null);
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const container = target.current;
        if (!ready || !container)
            return;
        let disposed = false;
        let timeout: ReturnType<typeof setTimeout>;
        const fail = () => {
            if (!disposed)
                setFailed(true);
        };

        async function start(element: HTMLElement) {
            const { clientId, nonce } = await authPost<{ clientId: string; nonce: string }>('google/start');
            if (disposed)
                return;
            const google = (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google;
            if (!google)
                return fail();
            const id = google.accounts.id;
            id.initialize({
                client_id: clientId,
                nonce,
                callback: ({ credential }) => {
                    if (disposed)
                        return;
                    clearTimeout(timeout);
                    void authPost('google/verify', { credential })
                        .then(() => { if (!disposed) onSignedIn(); }).catch(fail);
                }
            });
            id.renderButton(element, {
                width: Math.min(element.clientWidth, 400), size: 'large', text: 'continue_with', locale
            });
            timeout = setTimeout(() => setAttempt(value => value + 1), 9 * 60_000);
        }

        // Defer initialization until after Strict Mode's mount/cleanup cycle.
        const initial = setTimeout(() => void start(container).catch(fail), 0);
        return () => {
            disposed = true;
            clearTimeout(initial);
            clearTimeout(timeout);
            container.replaceChildren();
        };
    }, [ready, attempt, locale, onSignedIn]);

    return (
        <>
            <Script src="https://accounts.google.com/gsi/client" onReady={() => setReady(true)} onError={() => setFailed(true)} />
            <div className="min-h-10" ref={target} hidden={failed} />
            {failed && (
                <div className="text-center text-sm">
                    <p role="alert">{t('GoogleFailed')}</p>
                    <Button type="button" variant="link" onClick={() => {
                        if (!ready)
                            return window.location.reload();
                        setFailed(false);
                        setAttempt(value => value + 1);
                    }}>{t('Retry')}</Button>
                </div>
            )}
        </>
    );
}
