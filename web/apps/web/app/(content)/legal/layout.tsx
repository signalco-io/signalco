import type { ReactNode } from 'react';
import Link from 'next/link';
import { KnownPages } from '../../../src/knownPages';

const policies = [
    ['Privacy Policy', KnownPages.LegalPrivacyPolicy],
    ['Terms of Service', KnownPages.LegalTermsOfService],
    ['Cookie Policy', KnownPages.LegalCookiePolicy],
    ['Acceptable Use Policy', KnownPages.LegalAcceptableUsePolicy],
    ['Service Level Agreement', KnownPages.LegalSla]
] as const;

export default function LegalLayout({ children }: { children: ReactNode }) {
    return (
        <div className="grid items-start gap-8 lg:grid-cols-[17rem_1fr] lg:gap-16">
            <nav aria-label="Legal" className="flex flex-wrap gap-2 text-sm lg:sticky lg:top-24 lg:flex-col lg:items-start">
                {policies.map(([label, href]) => (
                    <Link className="rounded-xl border px-3 py-2 hover:bg-muted" key={href} href={href}>{label}</Link>
                ))}
            </nav>
            {children}
        </div>
    );
}
