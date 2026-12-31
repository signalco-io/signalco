import { ReactNode, Fragment, PropsWithChildren } from 'react';
import { ThemeProvider } from 'next-themes';
import { Viewport, type Metadata } from 'next';
import { Analytics } from '@vercel/analytics/react';
import { Container } from '@signalco/ui-primitives/Container';
import { CompanyX, CompanyReddit, CompanyGitHub } from '@signalco/ui-icons';
import { KnownPages } from '../src/knownPages';
import { SystemStatusLabel } from '../components/pages/SystemStatusLabel';
import SignalcoLogotype from '../components/icons/SignalcoLogotype';
import { SiteNav } from '../components/pages/SiteNav';
import './global.css';

const footerData = {
    features: [
        {
            header: 'Product',
            ctas: [
                { label: 'Features', href: KnownPages.Features },
                { label: 'Channels', href: KnownPages.Channels },
                { label: 'App', href: KnownPages.App },
                { label: 'Pricing', href: KnownPages.Pricing },
                { label: 'Roadmap', href: KnownPages.Roadmap },
                { label: 'All our products', href: KnownPages.Products }
            ]
        },
        {
            header: 'Community',
            ctas: [
                { label: 'Contact', href: KnownPages.Contact },
                { label: 'Open source', href: '/oss' },
                { label: 'r/signalco', href: 'https://www.reddit.com/r/signalco/' },
                { label: 'Discussions on GitHub', href: 'https://github.com/signalco-io/signalco/discussions' },
            ]
        },
        {
            header: 'Resources',
            ctas: [
                { label: 'Docs', href: '/docs' },
                { label: 'Learn', href: '/learn' },
                { label: 'Security', href: '/security' },
                { label: 'Status', href: KnownPages.Status },
                { label: 'Design', href: KnownPages.UiDocs },
                { label: 'API', href: KnownPages.DocsApi }
            ]
        },
        {
            header: 'Legal',
            ctas: [
                { label: 'Privacy Policy', href: KnownPages.LegalPrivacyPolicy },
                { label: 'Terms of Service', href: KnownPages.LegalTermsOfService },
                { label: 'Cookie Policy', href: KnownPages.LegalCookiePolicy },
                { label: 'Acceptable Use Policy', href: KnownPages.LegalAcceptableUsePolicy },
                { label: 'SLA', href: KnownPages.LegalSla },
            ]
        }
    ],
    ctas: [
        { label: 'X formerly known as Twitter', href: 'https://x.com/signalco_io', icon: <CompanyX /> },
        { label: 'reddit', href: 'https://www.reddit.com/r/signalco/', icon: <CompanyReddit /> },
        { label: 'GitHub', href: 'https://github.com/signalco-io/signalco', icon: <CompanyGitHub /> },
    ]
};

export function PageLayout({ children, fullWidth }: PropsWithChildren<{ fullWidth?: boolean }>) {
    const ContentContainer = fullWidth ? Fragment : Container;
    return (
        <>
            <a className="sr-only focus:not-sr-only" href="#content">Skip to content</a>
            <SiteNav />
            <main id="content" className="min-h-[55vh] pt-9 pb-16 md:pt-12 md:pb-24">
                <ContentContainer>{children}</ContentContainer>
            </main>
            <footer className="border-t bg-muted/25 text-sm">
                <Container className="py-12">
                    <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
                        <div className="col-span-full space-y-5 lg:col-span-1">
                            <SignalcoLogotype height={28} />
                            <SystemStatusLabel />
                        </div>
                        {footerData.features.map(({ header, ctas }) => (
                            <div key={header}>
                                <h2 className="mb-4 font-semibold">{header}</h2>
                                <ul className="space-y-3">
                                    {ctas.map(({ href, label }) => (
                                        <li key={href}><a className="text-muted-foreground hover:text-primary" href={href}>{label}</a></li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <div className="mt-10 flex flex-wrap items-center justify-between gap-5 border-t pt-6 text-muted-foreground">
                        <p>© {new Date().getFullYear()} Signalco. All rights reserved.</p>
                        <div className="flex items-center gap-5">
                            {footerData.ctas.map(({ href, label, icon }) => (
                                <a key={href} href={href} aria-label={label} className="hover:text-primary [&_svg]:size-5">{icon}</a>
                            ))}
                        </div>
                    </div>
                </Container>
            </footer>
        </>
    );
}

export default function RootLayout({ children, }: {
    children: ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body className={'font-sans'}>
                <ThemeProvider attribute="class">
                    {children}
                </ThemeProvider>
                <Analytics />
            </body>
        </html>
    );
}

export const metadata = {
    title: 'Signalco',
    description: 'Automate your life',
    manifest: '/manifest.webmanifest',
    icons: {
        apple: '/apple-touch-icon.png',
        icon: [
            { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
            { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' }
        ]
    }
} satisfies Metadata;

export const viewport = {
    themeColor: [
        { media: '(prefers-color-scheme: light)', color: 'white' },
        { media: '(prefers-color-scheme: dark)', color: 'black' },
        { color: 'black' },
    ]
} satisfies Viewport;
