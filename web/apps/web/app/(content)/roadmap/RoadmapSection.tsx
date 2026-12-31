'use client';

import { usePromise } from '@enterwell/react-hooks';
import type { RoadmapItem } from '../../api/github/[owner]/[repo]/issues/route';
import Roadmap from './roadmap';

async function fetchIssues(): Promise<RoadmapItem[]> {
    const response = await fetch('/api/github/signalco-io/signalco/issues');
    const issues = await response.json();
    if (!response.ok || !Array.isArray(issues))
        throw new Error('Unable to load roadmap');
    return issues as RoadmapItem[];
}

export function RoadmapSection() {
    const { item, error, isLoading } = usePromise(fetchIssues);
    if (error)
        return (
            <p className="site-panel p-6" role="status">
                The roadmap is unavailable. <a className="underline" href="https://github.com/signalco-io/signalco/issues">Browse issues on GitHub</a>
            </p>
        );
    if (isLoading || !item)
        return <p role="status">Loading roadmap…</p>;
    return <Roadmap items={item} />;
}
