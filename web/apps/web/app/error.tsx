'use client';

import Link from 'next/link';
import { SiteNav } from '../components/pages/SiteNav';
import { PageHeader } from '../components/pages/PageHeader';
import { Container } from '@signalco/ui-primitives/Container';

export default function RootError({ reset }: { reset: () => void }) {
    return (
        <>
            <SiteNav />
            <main className="py-12">
                <Container>
                    <PageHeader title="Unable to load this page" description="Try again or return to the homepage.">
                        <div className="mt-6 flex items-center gap-5">
                            <button type="button" className="site-button" onClick={reset}>Try again</button>
                            <Link className="text-sm underline" href="/">Back to Signalco</Link>
                        </div>
                    </PageHeader>
                </Container>
            </main>
        </>
    );
}
