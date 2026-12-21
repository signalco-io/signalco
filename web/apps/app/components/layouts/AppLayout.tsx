'use client';

import React, { PropsWithChildren, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { KnownPages } from '../../src/knownPages';
import { PageContent } from './PageContent';
import { FullScreenExitButton } from './FullScreenExitButton';
import { AuthWrapper } from './AuthWrapper';
import { AppClientWrapper } from './AppClientWrapper';

const NavProfile = dynamic(() => import('../navigation/NavProfile'), { ssr: false });

export function AppLayout({ children }: PropsWithChildren) {
    if (usePathname() === KnownPages.Logout)
        return children;

    return (
        <AuthWrapper>
            <AppClientWrapper>
                <div className="flex w-full flex-col sm:flex-row">
                    <NavProfile />
                    <Suspense>
                        <PageContent>
                            {children}
                        </PageContent>
                    </Suspense>
                </div>
                <ReactQueryDevtools initialIsOpen={false} />
                <Suspense>
                    <FullScreenExitButton />
                </Suspense>
            </AppClientWrapper>
        </AuthWrapper>
    );
}
