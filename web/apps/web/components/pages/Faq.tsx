import Link from 'next/link';
import { Add } from '@signalco/ui-icons';
import { KnownPages } from '../../src/knownPages';

export function Faq({ questions }: { questions: { id: string; header: string; description: string }[] }) {
    return (
        <section className="grid gap-6 md:grid-cols-[1fr_2fr] md:gap-12">
            <div>
                <h2 className="site-heading">Frequently asked questions</h2>
                <Link className="mt-4 inline-block text-sm underline underline-offset-4" href={KnownPages.Contact}>Contact us</Link>
            </div>
            <div className="divide-y border-y">
                {questions.map(({ id, header, description }) => (
                    <details key={id} id={id} className="group">
                        <summary className="flex list-none items-center justify-between gap-4 py-5 font-medium">
                            {header}
                            <Add aria-hidden size={18} className="shrink-0 transition-transform group-open:rotate-45" />
                        </summary>
                        <p className="site-copy max-w-prose pb-6">{description}</p>
                    </details>
                ))}
            </div>
        </section>
    );
}
