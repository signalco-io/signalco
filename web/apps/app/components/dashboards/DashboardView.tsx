'use client';

import type { CSSProperties } from 'react';
import type { Widget } from '../../src/dashboards/DashboardsRepository';
import { useDashboardSizes } from './useDashboardSizes';
import { NoWidgetsPlaceholder } from './NoWidgetsPlaceholder';
import GridWrapper from './GridWrapper';
import DragableWidget from './DragableWidget';
import DisplayWidget from './DisplayWidget';

type DashboardViewProps = {
    widgets: Widget[];
    isEditing: boolean;
    onAddWidget: () => void;
    onWidgetsChange: (widgets: Widget[]) => void;
}

function DashboardView({ widgets, isEditing, onAddWidget, onWidgetsChange }: DashboardViewProps) {
    function handleOrderChanged(newOrder: string[]) {
        const byId = new Map(widgets.map(widget => [widget.id, widget]));
        onWidgetsChange(newOrder.map(id => byId.get(id)!));
    }

    function handleSetWidgetConfig(widgetId: string, config: Record<string, unknown>) {
        onWidgetsChange(widgets.map(widget => widget.id === widgetId ? { ...widget, config } : widget));
    }

    function handleRemoveWidget(widgetId: string) {
        onWidgetsChange(widgets.filter(widget => widget.id !== widgetId));
    }

    const WidgetComponent = isEditing ? DragableWidget : DisplayWidget;

    const { resizeObserverRef, widgetSize, numberOfColumns, dashboardWidth } = useDashboardSizes();

    if (widgets.length <= 0) {
        return <NoWidgetsPlaceholder onAdd={onAddWidget} />
    }

    return (
        <div ref={resizeObserverRef}>
            <div
                className="grid auto-rows-[var(--widget-size)] w-[var(--dashboard-w)] grid-cols-[repeat(auto-fill,var(--widget-size))] gap-2"
                style={{
                    '--dashboard-cols': numberOfColumns,
                    '--dashboard-w': `${dashboardWidth}px`,
                    '--widget-size': `${widgetSize}`
                } as CSSProperties}
            >
                <GridWrapper isEditing={isEditing} order={widgets.map(widget => widget.id)} orderChanged={handleOrderChanged}>
                    {widgets.map((widget) => (
                        <WidgetComponent
                            key={widget.id}
                            id={widget.id}
                            onRemove={() => handleRemoveWidget(widget.id)}
                            isEditMode={isEditing}
                            type={widget.type}
                            config={widget.config ?? {}}
                            setConfig={(config) => handleSetWidgetConfig(widget.id, config)} />
                    ))}
                </GridWrapper>
            </div>
        </div>
    );
}

export default DashboardView;
