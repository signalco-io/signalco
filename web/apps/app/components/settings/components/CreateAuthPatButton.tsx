import { useState, type FormEvent } from 'react';
import { Stack } from '@signalco/ui-primitives/Stack';
import { Modal } from '@signalco/ui-primitives/Modal';
import { Button } from '@signalco/ui-primitives/Button';
import { CopyToClipboardInput } from '@signalco/ui/CopyToClipboardInput';
import { useCreateAuthPat } from '../../../src/hooks/signalco/pats/useCreateAuthPat';
import useLocale from '../../../src/hooks/useLocale';

export function CreateAuthPatButton() {
    const { t } = useLocale('App', 'Auth');
    const createPat = useCreateAuthPat();
    const [open, setOpen] = useState(false);
    const [pat, setPat] = useState<string>();
    const [error, setError] = useState<string>();

    function changeOpen(next: boolean) {
        if (createPat.isPending) return;
        setPat(undefined);
        setError(undefined);
        createPat.reset();
        setOpen(next);
    }

    async function create(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (createPat.isPending) return;
        const form = new FormData(event.currentTarget);
        const expire = new Date(String(form.get('expire')));
        if (!(expire.getTime() > Date.now())) {
            setError(t('FutureExpiry'));
            return;
        }
        setError(undefined);
        try {
            const result = await createPat.mutateAsync({ alias: String(form.get('alias')).trim(), expire });
            if (!result?.pat) throw new Error('Missing token');
            setPat(result.pat);
        } catch {
            setError(t('TokenFailed'));
        }
    }

    return (
        <Modal title={t('NewToken')} open={open} onOpenChange={changeOpen}
            trigger={<Button>{t('NewToken')}</Button>}>
            {pat ? (
                <Stack spacing={2}>
                    <p>{t('CopyToken')}</p>
                    <CopyToClipboardInput defaultValue={pat} />
                    <Button onClick={() => changeOpen(false)}>{t('Close')}</Button>
                </Stack>
            ) : (
                <form onSubmit={create} className="space-y-4">
                    <label className="grid gap-1 text-sm">
                        {t('TokenAlias')}
                        <input className="rounded border bg-background p-2" name="alias" autoComplete="off" />
                    </label>
                    <label className="grid gap-1 text-sm">
                        {t('TokenExpiry')}
                        <input className="min-w-0 rounded border bg-background p-2" name="expire" type="datetime-local" required />
                    </label>
                    {error && <p role="alert" className="text-sm">{error}</p>}
                    <Button type="submit" disabled={createPat.isPending}>{t('CreateToken')}</Button>
                </form>
            )}
        </Modal>
    );
}
