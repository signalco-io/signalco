import { PageHeader } from '../../../components/pages/PageHeader';
import { RoadmapSection } from './RoadmapSection';

export const metadata = { title: 'Roadmap | Signalco' };

export default function RoadmapPage() {
    return (
        <div className="space-y-12">
            <PageHeader title="Roadmap" description="Follow features from proposal to release. Vote with a thumbs up on the GitHub issue." />
            <RoadmapSection />
        </div>
    );
}
