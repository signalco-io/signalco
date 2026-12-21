'use client';

import { PropsWithChildren, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RealtimeService from '../../src/realtime/realtimeService';

export function AppClientWrapper({ children }: PropsWithChildren) {
    // Each signed-in session owns its cache, including on a shared browser.
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: { queries: { gcTime: 1000 * 60 * 60 * 24 } },
    }));

    useEffect(() => {
        RealtimeService.queryClient = queryClient;
        return () => {
            RealtimeService.queryClient = undefined;
            queryClient.clear();
        };
    }, [queryClient]);

    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
