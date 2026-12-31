'use client';

import { useState } from 'react';
import Image from 'next/image';
import { LayoutGrid, LayoutList } from '@signalco/ui-icons';
import { IconButton } from '@signalco/ui-primitives/IconButton';
import { cx } from '@signalco/ui-primitives/cx';
import { ProductLink, SectionHeading } from './ProductLink';
import styles from '../../../components/pages/art.module.css';

const platforms = [
    {
        name: 'signalco',
        href: 'https://www.signalco.io',
        description: 'Automate everyday tasks across your apps and devices.',
        logo: '/images/logo.svg',
        background: styles.signalco
    },
    {
        name: 'WorkingParty',
        href: 'https://workingparty.ai',
        description: 'Build a team of AI experts for your next project.',
        logo: '/assets/products/workingparty.svg',
        background: styles.workingparty
    },
    {
        name: 'DoProcess',
        href: 'https://doprocess.app',
        description: 'Document, run, and automate your team’s workflows.',
        logo: '/assets/products/doprocess.svg',
        background: styles.doprocess
    },
    {
        name: 'slco',
        href: 'https://slco.io',
        description: 'Turn long URLs into short, shareable links.',
        logo: '/assets/products/slco.svg',
        background: styles.slco
    },
    {
        name: 'Brand Grab',
        href: 'https://brandgrab.io',
        description: 'Discover the colors, fonts, and logos behind any website.',
        logo: '/assets/products/brandgrab.svg',
        background: styles.brandgrab
    },
    {
        name: 'uier',
        href: 'https://uier.io',
        description: 'Pin feedback directly to elements on a live website.',
        logo: '/assets/products/uier.svg',
        background: styles.uier
    },
    {
        name: 'MODROBOTS',
        href: 'https://modrobots.com',
        description: 'Build modular robots with open-source parts.',
        logo: '/assets/products/modrobots.svg',
        background: styles.modrobots
    },
    {
        name: 'Prompts',
        href: 'https://prompts.signalco.io',
        description: 'Combine prompts for your AI coding assistant.',
        logo: '/assets/products/prompts.svg',
        background: styles.prompts
    }
];

const views = [
    { name: 'Grid', icon: LayoutGrid },
    { name: 'List', icon: LayoutList }
] as const;

export function Platforms() {
    const [view, setView] = useState<typeof views[number]['name']>('Grid');
    const grid = view === 'Grid';

    return (
        <section aria-labelledby="platforms">
            <SectionHeading id="platforms" count={platforms.length} actions={
                <div role="group" aria-label="Platform layout" className="flex gap-0.5 rounded-lg border bg-muted/50 p-0.5">
                    {views.map(({ name, icon: Icon }) => (
                        <IconButton key={name} variant="plain" size="sm" title={`${name} view`}
                            aria-pressed={view === name} onClick={() => setView(name)}
                            className="cursor-pointer rounded-md text-muted-foreground focus-visible:ring-primary aria-pressed:bg-background aria-pressed:text-primary aria-pressed:shadow-sm dark:aria-pressed:bg-neutral-800">
                            <Icon aria-hidden="true" size={16} />
                        </IconButton>
                    ))}
                </div>
            }>
                Platforms
            </SectionHeading>
            <div className={cx('grid gap-3', grid && 'min-[375px]:grid-cols-2 sm:gap-4 lg:grid-cols-4 xl:gap-5')}>
                {platforms.map(({ name, href, description, logo, background }) => (
                    <ProductLink key={name} name={name} href={href} description={description} cover={grid}>
                        <div className={cx(styles.art, background,
                            grid ? 'aspect-[2/1] min-h-24 w-full' : 'size-14 shrink-0 rounded-xl')}>
                            <Image alt="" src={logo} width={72} height={72} unoptimized
                                className={cx('relative object-contain invert motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105',
                                    grid ? 'size-[40%]' : 'size-[55%]')} />
                        </div>
                    </ProductLink>
                ))}
            </div>
        </section>
    );
}
