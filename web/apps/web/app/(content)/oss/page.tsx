import { CompanyGitHub, Code, LayoutGrid } from '@signalco/ui-icons';
import { PageHeader } from '../../../components/pages/PageHeader';
import { Cards } from '../../../components/pages/Cards';

export const metadata = { title: 'Open source | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Open source" description="Explore the code, packages and design system behind Signalco." />
            <Cards covers items={[
                { title: 'Signalco on GitHub', href: 'https://github.com/signalco-io/signalco', icon: <CompanyGitHub />, description: 'Browse the source, report an issue or contribute a change.' },
                { title: 'npm packages', href: '/products#npm', icon: <Code />, description: 'Find React components, hooks and JavaScript utilities.' },
                { title: 'Design system', href: 'https://ui.signalco.io', icon: <LayoutGrid />, description: 'Explore components, icons and themes in the UI documentation.' }
            ]} />
        </div>
    );
}
