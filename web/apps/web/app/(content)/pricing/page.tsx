import { PageHeader } from '../../../components/pages/PageHeader';
import { Faq } from '../../../components/pages/Faq';
import { Plans } from '../../../components/pages/Plans';

export const metadata = { title: 'Pricing | Signalco' };

const questions = [
    { id: 'planForMe', header: 'Which plan is right for me?', description: 'Start with Free for a few devices and simple routines. Choose Plus or Pro as you add more devices, run more actions or need a longer history.' },
    { id: 'entities', header: 'What counts as an entity?', description: 'Each service, device, space or process that you manage in Signalco counts as an entity.' },
    { id: 'executions', header: 'What counts as an execution?', description: 'Each action a process runs counts as one execution. A routine that switches on a lamp and raises the blinds uses two executions each time it runs.' },
    { id: 'noCode', header: 'Do I need to write code?', description: 'No. You can set up triggers, conditions and actions without writing code.' },
    { id: 'executionsLimit', header: 'What happens if I run out of executions?', description: 'Your processes pause until your monthly allowance renews or you add more executions. On Pro, you can adjust your allowance in billing settings.' }
];

export default function PricingPage() {
    return (
        <div className="space-y-12">
            <PageHeader title="Pricing" description="Choose a plan based on how many things you connect and how often your routines run." />
            <Plans />
            <Faq questions={questions} />
        </div>
    );
}
