'use client';

import dynamic from 'next/dynamic';
import { Stack } from '@signalco/ui-primitives/Stack';
import { PageHeader } from '../../../../components/pages/PageHeader';

const LayoutResourceGraph = dynamic(() => import('./LayoutResourceGraph'), { ssr: false, loading: () => <div>Loading...</div> });

export default function InfrastructurePage() {
    return (
        <Stack spacing={8}>
            <PageHeader title="Infrastructure" description="Explore how resources depend on each other in this example cloud deployment." />
            <LayoutResourceGraph />
        </Stack>
    );
}
