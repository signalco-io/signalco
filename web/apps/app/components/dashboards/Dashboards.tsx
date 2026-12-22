'use client';

import React, { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Typography } from '@signalco/ui-primitives/Typography';
import { Stack } from '@signalco/ui-primitives/Stack';
import { Row } from '@signalco/ui-primitives/Row';
import { cx } from '@signalco/ui-primitives/cx';
import { Button } from '@signalco/ui-primitives/Button';
import { showNotification } from '@signalco/ui-notifications';
import { Loadable } from '@signalco/ui/Loadable';
import { useSearchParam } from '@signalco/hooks/useSearchParam';
import type { Widget } from '../../src/dashboards/DashboardsRepository';
import type { widgetType } from '../widgets/Widget';
import ConfigurationDialog from '../shared/dialog/ConfigurationDialog';
import useLocale from '../../src/hooks/useLocale';
import useSaveDashboard, { useSaveDashboardConfiguration } from '../../src/hooks/dashboards/useSaveDashboard';
import useDashboard from '../../src/hooks/dashboards/useDashboard';
import { SpacesEditingBackground } from './SpacesEditingBackground';
import DashboardView from './DashboardView';
import { DashboardSkeleton } from './DashboardSkeleton';
import DashboardSettings from './DashboardSettings';
import { DashboardPadding } from './DashboardPadding';

const WidgetStoreDynamic = dynamic(() => import('../widget-store/WidgetStore'));

export const spaceBackgroundGradients: Record<string, string> = {
    blue: 'linear-gradient( 109.6deg,  rgba(0,51,102,1) 11.2%, #bbb 91.1% )',
    blue2: 'radial-gradient( circle farthest-corner at 1.8% 4.8%,  rgba(17,23,58,1) 0%, rgba(58,85,148,1) 90% )',
    purple: 'radial-gradient( circle farthest-corner at 10% 20%,  rgba(100,43,115,1) 0%, rgba(4,0,4,1) 90% )',
    redPurple: 'radial-gradient( circle farthest-corner at 48.4% 47.5%,  rgba(76,21,51,1) 0%, rgba(34,10,37,1) 90% )',
    moonshine: 'radial-gradient( circle 815px at 23.4% -21.8%,  rgba(9,29,85,1) 0.2%, rgba(0,0,0,1) 100.2% )',
    sunset: 'linear-gradient( 179deg,  rgba(0,0,0,1) 9.2%, rgba(127,16,16,1) 103.9% )',
    silver: 'radial-gradient( circle farthest-corner at 10% 20%,  rgba(90,92,106,1) 0%, rgba(32,45,58,1) 81.3% )',
    softGreen: 'radial-gradient( circle farthest-corner at 10% 20%,  rgba(176,229,208,1) 42%, rgba(92,202,238,0.41) 93.6% )',
    darkGreen: 'radial-gradient( circle farthest-corner at 10% 20%,  rgba(14,174,87,1) 0%, rgba(12,116,117,1) 90% )',
    softPink: 'radial-gradient( circle 879px at 10.4% 22.3%,  rgba(255,235,238,1) 0%, rgba(186,190,245,1) 93.6% )'
}

function SpaceBackground({ background }: { background?: string }) {
    const [currentGradient, setCurrentGradient] = useState<string | undefined>(undefined);

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            setCurrentGradient(background);
        }, 500);
        return () => clearTimeout(timeoutId);
    }, [background]);

    return (
        <>
            {(background && background !== currentGradient) && (
                <div
                    className="pointer-events-none fixed inset-0 -z-50 size-full"
                    style={{
                        backgroundImage: spaceBackgroundGradients[background]
                    }} />
            )}
            <div
                className={cx(
                    'pointer-events-none fixed inset-0 -z-50 h-full w-full',
                    background !== currentGradient && 'opacity-0 transition-opacity duration-500',
                    !currentGradient && 'bg-background'
                )}
                style={{
                    backgroundImage: currentGradient ? spaceBackgroundGradients[currentGradient] : undefined
                }} />
        </>
    );
}

export function Dashboards() {
    const [selectedId, setDashboardId] = useSearchParam('dashboard');
    const [, setIsEditing] = useSearchParam('editing');
    useEffect(() => {
        setIsEditing(undefined);
    }, [selectedId]);

    return <DashboardEditor key={selectedId} selectedId={selectedId} onCreated={setDashboardId} />;
}

function DashboardEditor({ selectedId, onCreated }: { selectedId?: string; onCreated: (id: string) => void }) {
    const { t } = useLocale('App', 'Dashboards');
    const { data: selectedDashboard, isLoading: selectedDashboardIsLoading, error: selectedDashboardError } = useDashboard(selectedId);

    const saveDashboard = useSaveDashboard();
    const [isEditingValue, setIsEditing] = useSearchParam('editing');
    const isEditing = isEditingValue === 'true';
    const [widgetDraft, setWidgetDraft] = useState<Widget[]>();
    const widgets = widgetDraft ?? selectedDashboard?.configuration.widgets ?? [];
    const saveWidgets = useSaveDashboardConfiguration(selectedId ?? '');
    const handleEditDone = () => {
        if (!selectedDashboard || saveWidgets.isPending) return;
        if (!widgetDraft) {
            setIsEditing(undefined);
            return;
        }
        saveWidgets.mutate({ widgets: widgetDraft }, {
            onSuccess: () => {
                setWidgetDraft(undefined);
                setIsEditing(undefined);
            }
        });
    };

    const handleNewDashboard = async () => {
        try {
            const newDashboardId = await saveDashboard.mutateAsync({
                alias: 'New dashboard'
            });
            onCreated(newDashboardId);
        } catch (err) {
            console.error('Failed to create dashboard', err);
            showNotification(t('NewDashboardErrorUnknown'), 'error');
        }
    };

    const [showWidgetStore, setShowWidgetStore] = useState(false);
    const handleAddWidget = (type: widgetType) => {
        setWidgetDraft([...widgets, { id: crypto.randomUUID(), order: widgets.length, type }]);
        setShowWidgetStore(false);
    };

    const handleAddWidgetPlaceholder = () => {
        setIsEditing('true');
        setShowWidgetStore(true);
    };

    const [isDashboardSettingsOpenValue, setIsDashboardSettingsOpen] = useSearchParam('settings');
    const isDashboardSettingsOpen = isDashboardSettingsOpenValue === 'true';

    const isLoading = Boolean(selectedId) && selectedDashboardIsLoading;

    // An account with no dashboards needs the first-space prompt.
    if (selectedId && !selectedDashboard && !selectedDashboardIsLoading && !selectedDashboardError) {
        return notFound();
    }

    return (
        <>
            <SpaceBackground background={selectedDashboard?.configuration.background} />
            {isEditing && selectedDashboard && (
                <>
                    <SpacesEditingBackground />
                    <Row>
                        <div className="xs:w-full px-2">
                            <Row spacing={1}>
                                <Button disabled={saveWidgets.isPending} onClick={() => setShowWidgetStore(true)}>{t('AddWidget')}</Button>
                                <Button loading={saveWidgets.isPending} onClick={handleEditDone} fullWidth>
                                    {t(saveWidgets.isError ? 'RetrySave' : 'Save')}
                                </Button>
                            </Row>
                            {saveWidgets.isError && <p role="alert">{t('SaveFailedNotification')}</p>}
                        </div>
                    </Row>
                </>
            )}
            <Loadable
                isLoading={isLoading}
                placeholder={<DashboardSkeleton />}
                loadingLabel="Loading dashboard..."
                error={selectedDashboardError}>
                <DashboardPadding>
                    {selectedDashboard
                        ? (
                            <div inert={saveWidgets.isPending}>
                                <DashboardView
                                    widgets={widgets}
                                    isEditing={isEditing}
                                    onWidgetsChange={updated => setWidgetDraft(updated.map((widget, order) => ({ ...widget, order })))}
                                    onAddWidget={handleAddWidgetPlaceholder} />
                            </div>
                        ) : (
                            <Stack alignItems="center" justifyContent="center">
                                <Row style={{ height: '80vh' }} justifyContent="center">
                                    <Stack style={{ maxWidth: 280 }} spacing={4} alignItems="center" justifyContent="center">
                                        <Image priority width={280} height={213} alt={t('NoDashboardsPlaceholder')} src="/assets/placeholders/placeholder-no-dashboards.svg" />
                                        <Typography level="h2">{t('NoDashboardsPlaceholder')}</Typography>
                                        <Typography center level="body2">{t('NoDashboardsHelpText')}</Typography>
                                        <Button variant="solid" onClick={handleNewDashboard}>{t('NewDashboard')}</Button>
                                    </Stack>
                                </Row>
                            </Stack>
                        )}
                </DashboardPadding>
            </Loadable>
            {selectedDashboard && (
                <DashboardSettings
                    dashboard={selectedDashboard}
                    isOpen={isDashboardSettingsOpen && !saveWidgets.isPending}
                    onClose={() => setIsDashboardSettingsOpen(undefined)} />
            )}
            <ConfigurationDialog open={showWidgetStore} onClose={() => setShowWidgetStore(false)} header={t('WidgetsStore')}>
                <WidgetStoreDynamic onAddWidget={handleAddWidget} />
            </ConfigurationDialog>
        </>
    );
}
