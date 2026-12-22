'use client';

import { useEffect, useState } from 'react';
import { SessionStatus } from '../../components/Login';
import { authPost } from '../../src/services/authSession';
import { KnownPages } from '../../src/knownPages';

export default function AppLogoutPage() {
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => {
            void authPost('logout').then(() => {
                window.location.replace(KnownPages.Root);
            }).catch(() => setFailed(true));
        }, 0);
        return () => clearTimeout(timer);
    }, []);

    return <SessionStatus state={failed ? 'logoutFailed' : 'logout'} onRetry={() => window.location.reload()} />;
}
