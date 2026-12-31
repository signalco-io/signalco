import { CompanyGitHub, CompanyX, CompanyReddit } from '@signalco/ui-icons';
import { PageHeader } from '../../../components/pages/PageHeader';
import { Cards } from '../../../components/pages/Cards';

export const metadata = { title: 'Contact | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Contact" description="Reach the right team by email or join the community." />
            <section>
                <h2 className="site-heading mb-5">Email</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                        ['General inquiries', 'contact'], ['Support', 'support'], ['Security', 'security'],
                        ['Data privacy', 'gdpr'], ['Code of conduct', 'coc'], ['Social media', 'social']
                    ].map(([label, name]) => (
                        <a key={name} className="site-panel p-5 hover:border-foreground/40" href={`mailto:${name}@signalco.io`}>
                            <p className="font-semibold">{label}</p>
                            <p className="site-copy mt-1 text-sm">{name}@signalco.io</p>
                        </a>
                    ))}
                </div>
            </section>
            <Cards items={[
                { title: 'GitHub', href: 'https://github.com/signalco-io', icon: <CompanyGitHub />, description: '@signalco-io' },
                { title: 'Reddit', href: 'https://www.reddit.com/r/signalco/', icon: <CompanyReddit />, description: 'r/signalco' },
                { title: 'X', href: 'https://x.com/signalco_io', icon: <CompanyX />, description: '@signalco_io' }
            ]} />
        </div>
    );
}
