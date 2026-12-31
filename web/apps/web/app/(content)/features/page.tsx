import { PageHeader } from '../../../components/pages/PageHeader';
import { FeatureCards } from '../../../components/pages/Cards';
import CtaSection from '../../../components/pages/CtaSection';

export const metadata = { title: 'Features | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Features" description="Bring your devices and apps together, control them from one place and automate everyday tasks." />
            <FeatureCards />
            <CtaSection />
        </div>
    );
}
