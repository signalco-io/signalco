import { type ReactNode, useId, useRef, useState } from 'react';
import type { MutationStatus } from '@tanstack/react-query';
import { Input } from '@signalco/ui-primitives/Input';
import { Button } from '@signalco/ui-primitives/Button';
import { showNotification } from '@signalco/ui-notifications';
import { SettingsCardActions } from './SettingsCardActions';

type NameSettingsFormProps = {
    field: 'name' | 'displayName';
    label: string;
    initialName: string;
    status: MutationStatus;
    onSave: (name: string) => Promise<void>;
    children?: ReactNode;
};

export function NameSettingsForm({ field, label, initialName, status, onSave, children }: NameSettingsFormProps) {
    const [draft, setDraft] = useState(initialName);
    const errorId = useId();
    const inFlight = useRef(false);
    const saving = status === 'pending';
    const failed = status === 'error';

    async function save() {
        // A second submit can arrive before the mutation's pending render.
        if (inFlight.current || saving || !draft.trim()) return;
        inFlight.current = true;
        try {
            await onSave(draft);
            showNotification(`${label} updated`, 'success');
        } catch {
            // The mutation's error state keeps the message next to the draft.
        } finally {
            inFlight.current = false;
        }
    }

    return (
        <form action={save} className="space-y-6">
            <div className="space-y-1">
                <Input
                    name={field}
                    required
                    aria-label={label}
                    aria-invalid={failed || undefined}
                    aria-describedby={failed ? errorId : undefined}
                    readOnly={saving}
                    value={draft}
                    onChange={event => setDraft(event.target.value)} />
                <p role="status" className="text-sm empty:mt-0">{saving && 'Saving…'}</p>
                {failed && (
                    <p role="alert" id={errorId} className="text-sm text-red-600 dark:text-red-300">
                        Failed to update {label.toLowerCase()}.
                    </p>
                )}
            </div>
            <SettingsCardActions className={children ? 'justify-between' : 'justify-end'}>
                {children}
                <Button size="sm" variant="solid" type="submit" disabled={saving || !draft.trim()}>
                    {failed ? 'Try again' : 'Save'}
                </Button>
            </SettingsCardActions>
        </form>
    );
}
