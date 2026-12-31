'use client';

import { Share } from '@signalco/ui-icons';
import { IconButtonCopyToClipboard } from '@signalco/ui/IconButtonCopyToClipboard';

export default function ShareSocial({ url }: { url: string }) {
    return (
        <IconButtonCopyToClipboard title="Copy link to clipboard" value={url}
            successMessage="Copied" errorMessage="Failed to copy">
            <Share />
        </IconButtonCopyToClipboard>
    );
}
