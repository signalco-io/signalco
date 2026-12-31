import { Dashboard, ThermometerSun, Lightning } from '@signalco/ui-icons';
import { PageHeader } from '../../../../components/pages/PageHeader';
import { Cards } from '../../../../components/pages/Cards';
import CtaSection from '../../../../components/pages/CtaSection';

export const metadata = { title: 'Spaces | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Spaces" description="Build dashboards with widgets for the rooms and routines you use every day." />
            <Cards covers items={[
                { title: 'Organize a room', icon: <Dashboard />, description: 'Keep the lights, blinds and media controls for your living room together.' },
                { title: 'Monitor a device', icon: <ThermometerSun />, description: 'Use a widget to see the latest temperature or check whether a device is online.' },
                { title: 'Run a routine', icon: <Lightning />, description: 'Start movie night with a tap. A process can adjust the lights and switch on your projector.', href: '/features/processes' }
            ]} />
            <CtaSection />
        </div>
    );
}
