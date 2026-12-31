import { PageHeader } from '../../../../components/pages/PageHeader';
import { Routines } from '../../../../components/pages/Routines';
import CtaSection from '../../../../components/pages/CtaSection';

export const metadata = { title: 'Processes | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Processes" description="Run a series of actions when something changes in your home or in an app." />
            <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className="divide-y border-y">
                    {[
                        ['Trigger', 'Choose what starts the process, such as a scheduled time or a change in a device.'],
                        ['Condition', 'Decide when the actions should run. For example, only turn on the lights after sunset.'],
                        ['Actions', 'Use the connected channels to control devices or update an app.']
                    ].map(([label, description]) => (
                        <div key={label} className="py-6">
                            <h2 className="text-xl font-semibold">{label}</h2>
                            <p className="site-copy mt-2">{description}</p>
                        </div>
                    ))}
                    <a href="/docs/process" className="block py-6 font-medium underline underline-offset-4">Process configuration</a>
                </div>
                <Routines />
            </section>
            <CtaSection />
        </div>
    );
}
