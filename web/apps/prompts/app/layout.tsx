import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const title = 'Prompts by Signalco';
const description = 'Build a prompt for your AI coding assistant. Choose a starting point, add features and constraints, then copy the result.';

export const metadata: Metadata = {
    metadataBase: new URL('https://prompts.signalco.io'),
    title, description,
    applicationName: 'Prompts',
    alternates: { canonical: '/' },
    icons: { icon: '/mark.svg', apple: '/apple-touch-icon.png' },
    openGraph: {
        type: 'website', siteName: 'Prompts', title, description, url: '/',
        images: [{ url: '/social.png', width: 1200, height: 630, alt: 'Prompts by Signalco. Build a prompt, piece by piece.' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/social.png'] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return <html lang="en"><body>{children}</body></html>;
}
