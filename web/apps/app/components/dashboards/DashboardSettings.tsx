import React, { useEffect, useId, useRef, useState } from 'react';
import { Typography } from '@signalco/ui-primitives/Typography';
import { Stack } from '@signalco/ui-primitives/Stack';
import { Input } from '@signalco/ui-primitives/Input';
import { Button } from '@signalco/ui-primitives/Button';
import { useSearchParam } from '@signalco/hooks/useSearchParam';
import ConfirmDeleteButton from '../shared/dialog/ConfirmDeleteButton';
import ConfigurationDialog from '../shared/dialog/ConfigurationDialog';
import useLocale from '../../src/hooks/useLocale';
import useSaveDashboard, { useSaveDashboardConfiguration } from '../../src/hooks/dashboards/useSaveDashboard';
import useDeleteDashboard from '../../src/hooks/dashboards/useDeleteDashboard';
import { Dashboard } from '../../src/dashboards/DashboardsRepository';
import { BackgroundSelector } from './BackgroundSelector';

export type DashboardSettingsProps = {
    isOpen: boolean,
    dashboard: Dashboard,
    onClose: () => void,
}

function DashboardSettings({ isOpen, dashboard, onClose }: DashboardSettingsProps) {
    const { t } = useLocale('App', 'Dashboards');
    const [name, setName] = useState(dashboard.alias);
    const [background, setBackground] = useState(dashboard.configuration.background);
    const formId = useId();
    const errorId = useId();
    const inFlight = useRef(false);
    const [, setDashboardId] = useSearchParam('dashboard');
    const savedName = useRef(dashboard.alias);
    const originalBackground = useRef(dashboard.configuration.background);
    const rename = useSaveDashboard();
    const saveConfiguration = useSaveDashboardConfiguration(dashboard.id);
    const isPending = rename.isPending || saveConfiguration.isPending;
    const isError = rename.isError || saveConfiguration.isError;
    const { reset: resetRename } = rename;
    const { reset: resetConfiguration } = saveConfiguration;
    const deleteDashboard = useDeleteDashboard();

    const handleSave = async () => {
        if (inFlight.current || isPending) return;
        inFlight.current = true;
        try {
            if (name !== savedName.current) {
                await rename.mutateAsync({ id: dashboard.id, alias: name });
                savedName.current = name;
            }
            if (background !== originalBackground.current)
                await saveConfiguration.mutateAsync({ background });
        } catch {
            // The mutation error is shown beside the draft.
            return;
        } finally {
            inFlight.current = false;
        }
        onClose();
    }

    const handleDashboardDelete = async () => {
        if (dashboard) {
            await deleteDashboard.mutateAsync(dashboard.id);
            setDashboardId(undefined);
        }
        onClose();
    }

    useEffect(() => {
        // A background refetch must not overwrite an open editor.
        if (!isOpen) {
            setName(dashboard.alias);
            setBackground(dashboard.configuration.background);
            savedName.current = dashboard.alias;
            originalBackground.current = dashboard.configuration.background;
            resetRename();
            resetConfiguration();
        }
    }, [isOpen, dashboard.alias, dashboard.configuration.background, resetRename, resetConfiguration]);

    return (
        <ConfigurationDialog
            open={isOpen}
            header={t('DashboardSettings')}
            dismissible={!isPending}
            onClose={onClose}
            actions={(
                <>
                    <Button disabled={isPending} onClick={onClose}>{t('Cancel')}</Button>
                    <Button autoFocus type="submit" form={formId} loading={isPending}>
                        {t(isError ? 'RetrySave' : 'SaveChanges')}
                    </Button>
                </>
            )}>
            <Stack spacing={4}>
                <form id={formId} action={handleSave} className="space-y-1">
                    <Input
                        label={t('DashboardSettingName')}
                        value={name}
                        readOnly={isPending}
                        aria-busy={isPending || undefined}
                        aria-invalid={rename.isError || undefined}
                        aria-describedby={isError ? errorId : undefined}
                        onChange={event => {
                            if (rename.isError) resetRename();
                            setName(event.target.value);
                        }} />
                    {isPending && <p role="status" className="text-sm">{t('Saving')}</p>}
                    {isError && (
                        <p role="alert" id={errorId} className="text-sm text-red-700 dark:text-red-300">
                            {t('SaveSettingsFailed')}
                        </p>
                    )}
                </form>
                <fieldset disabled={isPending} className="space-y-4">
                    <Stack spacing={2}>
                        <Typography level="body2" semiBold>{t('Background')}</Typography>
                        <BackgroundSelector value={background} onChange={value => {
                            if (saveConfiguration.isError) resetConfiguration();
                            setBackground(value);
                        }} />
                    </Stack>
                    <Stack spacing={1}>
                        <Typography level="body2" semiBold>{t('Advanced')}</Typography>
                        <ConfirmDeleteButton
                            buttonLabel={t('DeleteButtonLabel')}
                            header={t('DeleteTitle')}
                            expectedConfirmText={dashboard.alias || t('ConfirmDialogExpectedText')}
                            onConfirm={handleDashboardDelete}
                        />
                    </Stack>
                </fieldset>
            </Stack>
        </ConfigurationDialog>
    );
}

export default DashboardSettings;
