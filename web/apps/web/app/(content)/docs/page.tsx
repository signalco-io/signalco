import { Layers, Lightning, Station, Code, Cloud, Book } from '@signalco/ui-icons';
import { PageHeader } from '../../../components/pages/PageHeader';
import { Cards } from '../../../components/pages/Cards';

export const metadata = { title: 'Documentation | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Documentation" description="Set up hardware, configure processes and explore the Signalco API." />
            <Cards items={[
                { title: 'Entities', icon: <Layers />, href: '/docs/entity', description: 'Understand contacts and how Signalco determines device status.' },
                { title: 'Processes', icon: <Lightning />, href: '/docs/process', description: 'Read the version and type fields in a process configuration.' },
                { title: 'Station', icon: <Station />, href: '/station', description: 'Install Signalco Station on an Orange Pi Zero 2.' },
                { title: 'API reference', icon: <Code />, href: '/docs/api', description: 'Browse endpoints, inspect parameters and try requests.' },
                { title: 'Infrastructure', icon: <Cloud />, href: '/docs/infrastructure', description: 'Explore how cloud resources connect in the interactive graph.' },
                { title: 'Getting started', icon: <Book />, href: '/learn', description: 'Build your first routine with channels, spaces and processes.' }
            ]} />
        </div>
    );
}
