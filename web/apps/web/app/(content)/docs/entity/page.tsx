import { PageHeader } from '../../../../components/pages/PageHeader';

export const metadata = { title: 'Entities | Signalco' };

export default function Page() {
    return (
        <div className="space-y-12">
            <PageHeader title="Entities" description="Signalco represents devices, online services, spaces and processes as entities." />
            <article className="site-article prose dark:prose-invert">
                <h2>Special contacts</h2>
                <p>Contacts describe individual properties of an entity. Signalco uses the <code>offline</code> contact to determine availability.</p>
                <ul>
                    <li>Without an <code>offline</code> contact, the entity has no reported state or is online by default.</li>
                    <li>With one contact, Signalco uses its reported state.</li>
                    <li>With multiple contacts, the device is offline if any of them reports it as offline.</li>
                </ul>
                <p>Other special contacts include <code>battery</code>, <code>visit</code> and <code>visit-*</code>. Support for <code>linkquality</code> is planned.</p>
                <h2>Station entities</h2>
                <p>The <code>stationReleaseChannel</code> contact identifies the release channel for a <a href="/station">Station</a>.</p>
            </article>
        </div>
    );
}
