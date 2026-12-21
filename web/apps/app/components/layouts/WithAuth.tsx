import { PropsWithChildren, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth0 } from '@auth0/auth0-react';
import { KnownPages } from '../../src/knownPages';
import RealtimeService from '../../src/realtime/realtimeService';
import { setTokenFactory } from '../../src/services/HttpService';
import Login from '../Login';

export default function WithAuth({ children }: PropsWithChildren) {
    const { error, isLoading, isAuthenticated, loginWithRedirect, getAccessTokenSilently } = useAuth0();
    const isLogout = usePathname() === KnownPages.Logout;
    const redirecting = useRef(false);
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (isLoading || isLogout || error || failed)
            return;

        if (!isAuthenticated) {
            if (!redirecting.current) {
                redirecting.current = true;
                void loginWithRedirect().catch(() => setFailed(true));
            }
            return;
        }

        // Wait for the SDK's session token before mounting queries or negotiating SignalR.
        let disposed = false;
        let disconnect: (() => void) | undefined;
        const getToken = async () => {
            const token = await getAccessTokenSilently();
            if (!token)
                throw new Error('The session has expired.');
            return token;
        };
        void getToken().then(() => {
            if (disposed)
                return;
            setTokenFactory(getToken);
            disconnect = RealtimeService.connect(getToken);
            setReady(true);
        }).catch(() => {
            if (!disposed)
                setFailed(true);
        });

        return () => {
            disposed = true;
            disconnect?.();
            setTokenFactory(undefined);
            setReady(false);
        };
    }, [isLoading, isLogout, error, failed, isAuthenticated, getAccessTokenSilently, loginWithRedirect]);

    if (isLogout)
        return children;

    if (error || failed) {
        return (
            <div className="p-10" role="alert">
                <p>We couldn’t sign you in.</p>
                <a className="underline" href="/">Try again</a>
            </div>
        );
    }

    return !isLoading && isAuthenticated && ready ? children : <Login />;
}
