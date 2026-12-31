'use client';

import { useState } from 'react';
import { usePromise } from '@enterwell/react-hooks';
import { ReactFlow, type Edge, type Node } from '@reactflow/core';
import { Controls } from '@reactflow/controls';
import { Background } from '@reactflow/background';
import '@reactflow/core/dist/style.css';
import '@reactflow/controls/dist/style.css';

async function fetchInfrastructureGraph() {
    const response = await fetch('/assets/infrastructure/graph-example.gv');
    if (!response.ok) throw new Error('Unable to load the graph');
    const graph = await response.text();
    const resources = new Map<string, { type: string; name: string; dependencies: Set<string> }>();

    // Pulumi DOT labels contain the stack, project, provider, resource type and name.
    for (const [, id, type, name] of graph.matchAll(/Resource(\d+) \[label="urn:[^"]+?::[^"]+?::[^:"]+:([^"]+?)::([^"]+)"/g)) {
        if (id && type && name)
            resources.set(id, { type, name, dependencies: new Set() });
    }
    for (const [, from, to] of graph.matchAll(/Resource(\d+) -> Resource(\d+)/g)) {
        if (from && to && resources.has(to))
            resources.get(from)?.dependencies.add(to);
    }
    return resources;
}

type Resources = Awaited<ReturnType<typeof fetchInfrastructureGraph>>;

function buildDiagram(resources: Resources, selected: string) {
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    const dependencies = new Set<string>();
    const selectedIds = new Set([...resources].filter(([, r]) => r.type === selected).map(([id]) => id));

    function addNode(id: string, x: number, y: number) {
        const resource = resources.get(id);
        if (!resource) return;
        nodes.push({
            id, position: { x, y },
            data: { label: <div className="wrap-anywhere"><strong>{resource.name}</strong><br />{resource.type}</div> },
            style: { background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', borderColor: 'hsl(var(--border))',
                width: 215, borderRadius: 12, padding: 14 }
        });
    }

    for (const id of selectedIds) {
        addNode(id, nodes.length * 250, 230);
        for (const dependency of resources.get(id)?.dependencies ?? []) {
            if (!selectedIds.has(dependency)) dependencies.add(dependency);
            edges.push({ id: `${dependency}-${id}`, source: dependency, target: id });
        }
    }
    [...dependencies].forEach((id, i) => addNode(id, i * 250, 0));
    return { nodes, edges };
}

export default function LayoutResourceGraph() {
    const { item: resources, error } = usePromise(fetchInfrastructureGraph);
    const [selected, setSelected] = useState('web:WebApp');
    if (error || resources?.size === 0)
        return <p role="status">The example graph is unavailable.</p>;
    if (!resources)
        return <p role="status">Loading graph…</p>;

    const types = [...new Set([...resources.values()].map(r => r.type))].sort();
    const { nodes, edges } = buildDiagram(resources, selected);

    return (
        <section className="space-y-4">
            <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
                Resource type
                <select className="min-w-0 max-w-full rounded-xl border bg-background p-3" value={selected} onChange={e => setSelected(e.target.value)}>
                    {types.map(type => <option key={type}>{type}</option>)}
                </select>
            </label>
            <div className="site-panel h-[60vh] overflow-hidden">
                <ReactFlow key={selected} defaultNodes={nodes} defaultEdges={edges}
                    defaultViewport={{ x: 24, y: 32, zoom: 0.9 }} minZoom={0.05} proOptions={{ hideAttribution: true }}>
                    <Background />
                    <Controls className="text-black" />
                </ReactFlow>
            </div>
        </section>
    );
}
