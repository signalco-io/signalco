import { type ReactNode, useId } from 'react';
import { ArrowUpRight } from '@signalco/ui-icons';
import { cx } from '@signalco/ui-primitives/cx';
import { Link } from '@signalco/ui-primitives/Link';

export function SectionHeading({ id, count, children, actions }: {
    id: string;
    count: number;
    children: string;
    actions?: ReactNode;
}) {
    return (
        <div className="mb-5 flex items-center justify-between">
            <h2 id={id} className="flex items-center gap-3 text-2xl font-semibold tracking-tight text-primary">
                {children}
                <span className="rounded-md bg-muted px-2 py-0.5 text-sm font-medium text-secondary-foreground">
                    {count}
                </span>
            </h2>
            {actions}
        </div>
    );
}

export function ProductLink({ name, href, description, cover, children }: {
    name: string;
    href: string;
    description?: string;
    cover?: boolean;
    children: ReactNode;
}) {
    const descriptionId = useId();
    return (
        <Link href={href} rel="noopener noreferrer" aria-label={name} aria-describedby={description ? descriptionId : undefined} className={cx(
            'group flex overflow-hidden rounded-2xl border bg-card transition-colors hover:border-foreground/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 dark:bg-neutral-950',
            cover ? 'flex-col' : 'items-center gap-4 p-4'
        )}>
            {children}
            <div className={cx('min-w-0 flex-1', cover && 'p-3 sm:p-5')}>
                <div className="flex items-center justify-between gap-2">
                    <h3 className={cx('font-semibold tracking-tight text-primary [overflow-wrap:anywhere]',
                        description ? 'text-base sm:text-xl' : 'text-sm font-medium md:text-base')}>
                        {name}
                    </h3>
                    <ArrowUpRight aria-hidden="true" className="size-[18px] shrink-0 text-muted-foreground transition group-hover:text-primary motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" />
                </div>
                {description && <p id={descriptionId} className="mt-1.5 text-pretty text-sm leading-relaxed text-slate-600 dark:text-neutral-400">{description}</p>}
            </div>
        </Link>
    );
}
