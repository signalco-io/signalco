import Link from 'next/link';
import { PageLayout } from './layout';
import { PageHeader } from '../components/pages/PageHeader';

export default function NotFound() {
    return (
        <PageLayout>
            <PageHeader title="Page not found" description="The link may have changed or the page may have moved.">
                <Link className="site-button mt-6" href="/">Back to Signalco</Link>
            </PageHeader>
        </PageLayout>
    );
}
