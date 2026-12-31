import { Layers, Dashboard, Lightning } from '@signalco/ui-icons';
import { PageHeader } from '../../../components/pages/PageHeader';
import { Cards } from '../../../components/pages/Cards';
import { Routines } from '../../../components/pages/Routines';
import CtaSection from '../../../components/pages/CtaSection';

export const metadata = { title: 'Learn | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Learn" description="Try a first routine, then connect it to your own devices." />
            <Cards covers items={[
                { title: 'Connect a channel', href: '/channels', icon: <Layers />, description: 'Pick a service or device you already use. Open its channel to get started.' },
                { title: 'Create a space', href: '/features/spaces', icon: <Dashboard />, description: 'Group your most used controls and readings in one view.' },
                { title: 'Build a process', href: '/features/processes', icon: <Lightning />, description: 'Set up a trigger and choose what happens next.' }
            ]} />
            <Routines />
            <CtaSection />
        </div>
    );
}
