import { Lock, Shield, Cloud } from '@signalco/ui-icons';
import { PageHeader } from '../../../components/pages/PageHeader';
import { Cards } from '../../../components/pages/Cards';
import CtaSection from '../../../components/pages/CtaSection';
import { Faq } from '../../../components/pages/Faq';

export const metadata = { title: 'Security | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Security" description="How Signalco stores and protects your data." />
            <Cards items={[
                { title: 'Encryption', icon: <Lock />, description: 'Signalco encrypts data in transit with HTTPS/TLS and at rest with AES-256.' },
                { title: 'Privacy', icon: <Shield />, href: '/legal/privacy-policy', description: 'Read how Signalco handles personal data and your rights under the GDPR.' },
                { title: 'Data storage', icon: <Cloud />, description: 'Microsoft Azure hosts your data in its West Europe region.' }
            ]} />
            <Faq questions={[
                { id: 'isSignalcoSecure', header: 'How do I report a security issue?', description: 'Send a private report to security@signalco.io.' },
                { id: 'gdprConpliant', header: 'Is Signalco GDPR compliant?', description: 'Yes. See the privacy policy for details about the information Signalco collects and how to exercise your rights.' },
                { id: 'dataOwnership', header: 'Who owns my data?', description: 'You own your data and can request deletion at any time.' },
                { id: 'dataEncryption', header: 'Is my data encrypted?', description: 'Yes, both in transit and at rest.' },
                { id: 'dataStorage', header: 'Where is my data stored?', description: 'In Microsoft Azure data centers in West Europe.' }
            ]} />
            <CtaSection />
        </div>
    );
}
