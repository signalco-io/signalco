import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Dashboard, Lightning, Layers } from '@signalco/ui-icons';
import { cx } from '@signalco/ui-primitives/cx';
import art from './art.module.css';

export type CardItem = {
    title: string;
    description: string;
    icon: ReactNode;
    href?: string;
};

const colors = [art.signalco, art.workingparty, art.doprocess, art.slco, art.brandgrab, art.uier];

export function Cards({ items, covers = false }: { items: CardItem[]; covers?: boolean }) {
    return (
        <div className={cx('grid gap-4 sm:grid-cols-2', items.length !== 4 && 'lg:grid-cols-3')}>
            {items.map(({ title, description, href, icon }, index) => {
                const content = (
                    <>
                        <div aria-hidden className={cx(art.art, colors[index % colors.length], 'text-white [&_svg]:relative',
                            covers ? 'h-36 lg:h-44 [&_svg]:size-14 [&_svg]:stroke-[1.4]' : 'mx-6 mt-6 size-11 rounded-xl')}>
                            {icon}
                        </div>
                        <div className="p-6">
                            <h2 className="flex items-center justify-between gap-2 text-xl font-semibold tracking-tight">
                                {title}
                                {href && <ArrowUpRight aria-hidden size={18} className="shrink-0 text-muted-foreground transition group-hover:text-primary motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" />}
                            </h2>
                            <p className="site-copy mt-2 text-sm wrap-anywhere">{description}</p>
                        </div>
                    </>
                );
                return href ? (
                    <Link key={title} className="site-panel group overflow-hidden transition-colors hover:border-foreground/40" href={href}>{content}</Link>
                ) : <section key={title} className="site-panel overflow-hidden">{content}</section>;
            })}
        </div>
    );
}

export function FeatureCards() {
    return (
        <Cards covers items={[
            { title: 'Channels', href: '/channels', icon: <Layers />, description: 'Connect the devices and services you use, from smart lights to team chat.' },
            { title: 'Spaces', href: '/features/spaces', icon: <Dashboard />, description: 'Arrange controls and live readings on a dashboard for each room or routine.' },
            { title: 'Processes', href: '/features/processes', icon: <Lightning />, description: 'Choose a trigger, set conditions and run actions across your channels.' }
        ]} />
    );
}
