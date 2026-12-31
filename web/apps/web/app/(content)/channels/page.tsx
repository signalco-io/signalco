import { Suspense } from 'react';
import { PageHeader } from '../../../components/pages/PageHeader';
import { Faq } from '../../../components/pages/Faq';
import CtaSection from '../../../components/pages/CtaSection';
import ChannelsGallery from '../../../components/channels/ChannelsGallery';
import { channelsFaq } from './data';

export const metadata = { title: 'Channels | Signalco' };

export default function ChannelsPage() {
    return (
        <div className="space-y-12">
            <PageHeader title="Channels" description="Find the apps, services and devices you can connect to Signalco." />
            <Suspense fallback={<p role="status">Loading channels…</p>}>
                <ChannelsGallery />
            </Suspense>
            <Faq questions={channelsFaq} />
            <CtaSection />
        </div>
    );
}
