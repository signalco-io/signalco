import { PageHeader } from '../../../components/pages/PageHeader';
import type { Metadata } from 'next';
import { Globe, Lock } from '@signalco/ui-icons';
import { Platforms } from './Platforms';
import { ProductLink, SectionHeading } from './ProductLink';

export const metadata: Metadata = {
    title: 'Products | Signalco',
    description: 'Explore the platforms, APIs, and open-source packages built by Signalco.'
};

const apis = [
    {
        name: 'Mutex',
        href: 'https://mutex.api.signalco.io',
        description: 'Give one job at a time access to a shared resource.',
        icon: Lock
    },
    {
        name: 'Remote Browser',
        href: 'https://browser.api.signalco.io',
        description: 'Render web pages and capture screenshots in the cloud.',
        icon: Globe
    }
];

const packages = ['ui-primitives', 'ui-themes-minimal', 'ui-themes-minimal-app', 'ui-icons', 'hooks', 'js'];

export default function ProductsPage() {
    return (
        <div className="space-y-10 pb-4 md:space-y-12">
            <PageHeader title="Products" description="Platforms, APIs, and packages by Signalco." />
            <Platforms />
            <section aria-labelledby="apis">
                <SectionHeading id="apis" count={apis.length}>APIs</SectionHeading>
                <div className="grid gap-4 md:grid-cols-2">
                    {apis.map(({ name, href, description, icon: Icon }) => (
                        <ProductLink key={name} name={name} href={href} description={description}>
                            <span className="grid size-11 shrink-0 place-items-center rounded-xl border bg-background">
                                <Icon aria-hidden="true" size={22} />
                            </span>
                        </ProductLink>
                    ))}
                </div>
            </section>
            <section aria-labelledby="npm">
                <SectionHeading id="npm" count={packages.length}>npm packages</SectionHeading>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {packages.map(name => (
                        <ProductLink key={name}
                            name={`@signalco/${name}`}
                            href={`https://www.npmjs.com/package/@signalco/${name}`}>
                            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 shrink-0">
                                <path fill="#cb3837" d="M0 0h24v24H0z" />
                                <path fill="white" d="M5 5h14v14h-4V9h-3v10H5z" />
                            </svg>
                        </ProductLink>
                    ))}
                </div>
            </section>
        </div>
    );
}
