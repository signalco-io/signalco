import { PageHeader } from '../../../../components/pages/PageHeader';

export const metadata = { title: 'Process configuration | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Process configuration" description="Identify the format of a process before reading its settings." />
            <article className="site-article prose dark:prose-invert">
                <h2>Shared fields</h2>
                <p>Every process configuration includes a <code>version</code> and a <code>type</code>. These field names stay the same across versions and configuration types.</p>
                <h2>Basic configuration</h2>
                <p>This example shows the shared fields for version 1.0.0 of the basic type.</p>
                <pre tabIndex={0}><code className="language-json">{JSON.stringify({ version: '1.0.0', type: 'basic' }, null, 2)}</code></pre>
                <a href="/features/processes">Explore triggers, conditions and actions</a>
            </article>
        </div>
    );
}
