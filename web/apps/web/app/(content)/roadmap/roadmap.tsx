import { ArrowUpRight, Up } from '@signalco/ui-icons';
import type { RoadmapItem, RoadmapItemStatus } from '../../api/github/[owner]/[repo]/issues/route';

const stages: [RoadmapItemStatus, string][] = [
    ['inProgress', 'In progress'], ['inQueue', 'In queue'], ['planned', 'Planned'],
    ['triage', 'Triage'], ['completed', 'Completed']
];

export default function Roadmap({ items }: { items: RoadmapItem[] }) {
    return (
        <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
            {stages.map(([status, title]) => {
                const issues = items.filter(item => item.status === status).sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0));
                const rows = issues.map(({ href, title, votes }) => (
                    <li key={href ?? title} className="flex items-center gap-3 border-t py-4">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-muted p-2 text-xs" aria-label={`${votes ?? 0} votes`}>
                            <Up size={14} /> {votes ?? 0}
                        </span>
                        <a className="flex flex-1 items-center justify-between gap-2 text-sm wrap-anywhere hover:underline" href={href}>
                            {title}<ArrowUpRight size={16} className="shrink-0" />
                        </a>
                    </li>
                ));
                return (
                    <section key={status} className="site-panel px-5 pb-2">
                        <h2 className="flex items-center justify-between py-5 text-lg font-semibold">
                            {title} <span className="text-sm text-muted-foreground">{issues.length}</span>
                        </h2>
                        {!rows.length && <p className="site-copy border-t py-4 text-sm">No issues in this stage.</p>}
                        <ul>{rows.slice(0, 5)}</ul>
                        {rows.length > 5 && (
                            <details>
                                <summary className="py-2 text-sm font-medium">More issues ({rows.length - 5})</summary>
                                <ul>{rows.slice(5)}</ul>
                            </details>
                        )}
                    </section>
                );
            })}
        </div>
    );
}
