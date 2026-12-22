'use client';

import { useEffect, useId, useState } from 'react';
import { Button } from '@signalco/ui-primitives/Button';
import { Input } from '@signalco/ui-primitives/Input';
import { Rocket } from '@signalco/ui-icons';
import { useSearchParam } from '@signalco/hooks/useSearchParam';
import { siteUrl } from '../src/siteUrl';

export default function InputGrabDomain({ placeholder, onRetry }: { placeholder?: string; onRetry?: () => void }) {
    const [domain, setDomain] = useSearchParam('domain');
    const [domainInput, setDomainInput] = useState(domain || '');
    const [error, setError] = useState<string>();
    const errorId = useId();

    useEffect(() => { setDomainInput(domain || ''); }, [domain]);

    function grabDomain() {
        try {
            const value = domainInput.trim();
            const nextDomain = value ? siteUrl(value).href : undefined;
            if (nextDomain && nextDomain === domain) onRetry?.();
            else setDomain(nextDomain);
            setError(undefined);
        } catch {
            setError('Enter a public website domain or an HTTP(S) URL.');
        }
    }

    return (
        <form action={grabDomain}>
            <Input
                placeholder={placeholder ?? 'example.com or https://example.com'}
                aria-label="Domain"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={domainInput}
                onChange={event => {
                    setDomainInput(event.target.value);
                    setError(undefined);
                }}
                endDecorator={
                    <Button
                        className="shrink-0 whitespace-nowrap"
                        variant="solid"
                        type="submit"
                        startDecorator={<Rocket className="mr-1 size-5" />}>
                        Grab
                    </Button>
                } />
            {error && <span id={errorId} role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</span>}
        </form>
    );
}
