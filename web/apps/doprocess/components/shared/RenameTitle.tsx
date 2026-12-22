import { useId, useRef, useState } from 'react';
import { Edit } from '@signalco/ui-icons';
import { Button } from '@signalco/ui-primitives/Button';
import { Typography, type TypographyProps, populateTypographyStylesAndClasses } from '@signalco/ui-primitives/Typography';

type RenameProps = {
    label: string;
    value: string;
    level?: TypographyProps['level'];
    disabled?: boolean;
    onSave: (name: string) => Promise<void>;
};

// Keep the draft here, independent of query refetches and optimistic updates.
export function RenameInput({ label, value, level, disabled, onSave, onClose }: RenameProps & { onClose: () => void }) {
    const [draft, setDraft] = useState(value);
    const [state, setState] = useState<'editing' | 'saving' | 'failed'>('editing');
    const saving = state === 'saving' || disabled;
    const failed = state === 'failed';
    const errorId = useId();
    const inFlight = useRef(false);

    async function save() {
        if (saving || inFlight.current) return;
        const name = draft.trim();
        if (!name || name === value) {
            onClose();
            return;
        }

        inFlight.current = true;
        setState('saving');
        try {
            await onSave(name);
            onClose();
        } catch {
            setState('failed');
        } finally {
            inFlight.current = false;
        }
    }

    return (
        <div className="min-w-0 grow space-y-1">
            <input
                autoFocus
                aria-label={label}
                aria-invalid={failed || undefined}
                aria-describedby={failed ? errorId : undefined}
                aria-busy={saving || undefined}
                readOnly={saving}
                value={draft}
                {...populateTypographyStylesAndClasses({ level, className: 'w-full min-w-0 bg-transparent' })}
                onChange={event => setDraft(event.target.value)}
                onBlur={() => {
                    // Once a save fails, tabbing to the retry control must not resubmit.
                    if (state === 'editing') void save();
                }}
                onKeyDown={event => {
                    if (event.nativeEvent.isComposing || saving) return;
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        void save();
                    } else if (event.key === 'Escape') {
                        event.preventDefault();
                        onClose();
                    }
                }}
            />
            {saving && <p role="status" className="text-sm">Saving…</p>}
            {failed && (
                <>
                    <p role="alert" id={errorId} className="text-sm text-red-500">Could not save changes.</p>
                    <div className="flex flex-wrap gap-1">
                        <Button size="sm" type="button" disabled={saving || !draft.trim()} onClick={save}>Try again</Button>
                        <Button size="sm" type="button" variant="plain" disabled={saving} onClick={onClose}>Cancel</Button>
                    </div>
                </>
            )}
        </div>
    );
}

type RenameTitleProps = RenameProps & Omit<TypographyProps, 'children' | 'id'> & {
    placeholder?: string;
};

export function RenameTitle({ label, value, level, onSave, disabled, placeholder, ...rest }: RenameTitleProps) {
    const [editing, setEditing] = useState(false);
    if (editing) {
        return (
            <RenameInput
                label={label}
                value={value}
                level={level}
                disabled={disabled}
                onSave={onSave}
                onClose={() => setEditing(false)} />
        );
    }

    return (
        <Typography level={level} {...rest}>
            <button
                type="button"
                className="group max-w-full text-start [overflow-wrap:anywhere]"
                disabled={disabled}
                onClick={() => setEditing(true)}>
                {value || placeholder || label}
                <Edit aria-hidden size={level === 'body2' ? 16 : 20} className="ml-1 inline opacity-0 group-hover:opacity-60" />
            </button>
        </Typography>
    );
}
