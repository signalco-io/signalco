import { PageHeader } from '../../../components/pages/PageHeader';
import { StoreGallery } from './StoreGallery';

export const metadata = { title: 'Store | Signalco' };

export default function StorePage() {
    return (
        <div className="space-y-12">
            <PageHeader title="Store" description="Browse smart home devices by brand, category or connection." />
            <StoreGallery />
        </div>
    );
}
