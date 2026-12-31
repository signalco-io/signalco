'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ArrowUpRight, Close, Menu } from '@signalco/ui-icons';
import { Container } from '@signalco/ui-primitives/Container';
import { cx } from '@signalco/ui-primitives/cx';
import { KnownPages } from '../../src/knownPages';
import SignalcoLogotype from '../icons/SignalcoLogotype';

const links = [
    { href: KnownPages.Features, text: 'Features' },
    { href: KnownPages.Channels, text: 'Channels' },
    { href: KnownPages.Pricing, text: 'Pricing' },
    { href: KnownPages.Products, text: 'Products' },
    { href: '/docs', text: 'Docs' }
];

export function SiteNav() {
    const [open, setOpen] = useState(false);
    const path = usePathname();

    return (
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur-md"
            onKeyDown={event => {
                if (event.key === 'Escape' && open) {
                    setOpen(false);
                    document.getElementById('menu-toggle')?.focus();
                }
            }}>
            <Container className="flex min-h-17 flex-wrap items-center gap-x-4 text-sm font-medium">
                <Link href="/" className="mr-auto" onClick={() => setOpen(false)}>
                    <SignalcoLogotype height={28} />
                </Link>
                <button id="menu-toggle" type="button" className="order-1 grid size-10 place-items-center rounded-lg border md:hidden"
                    onClick={() => setOpen(!open)} aria-controls="primary-nav" aria-expanded={open} aria-label="Menu">
                    {open ? <Close size={20} /> : <Menu size={20} />}
                </button>
                <nav aria-label="Main" id="primary-nav"
                    className={cx('order-2 w-full flex-col gap-1 pb-4 md:order-none md:mr-3 md:flex md:w-auto md:flex-row md:gap-6 md:pb-0 lg:gap-9', open ? 'flex' : 'hidden')}>
                    {links.map(({ href, text }) => (
                        <Link key={href} href={href} onClick={() => setOpen(false)}
                            aria-current={path === href ? 'page' : path.startsWith(href + '/') ? 'location' : undefined}
                            className="py-2.5 text-muted-foreground transition-colors hover:text-primary aria-[current]:text-primary">
                            {text}
                        </Link>
                    ))}
                </nav>
                <a href={KnownPages.App} className="site-button min-h-10 px-4" onClick={() => setOpen(false)}>
                    App <ArrowUpRight size={16} aria-hidden />
                </a>
            </Container>
        </header>
    );
}
