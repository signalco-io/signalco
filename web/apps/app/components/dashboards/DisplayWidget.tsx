import React from 'react';
import { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';
import { DraggableAttributes } from '@dnd-kit/core';
import Widget, { WidgetProps } from '../widgets/Widget';

export interface DisplayWidgetProps {
    style?: React.CSSProperties | undefined;
    elementRef?: React.Ref<HTMLDivElement>;
    attributes?: DraggableAttributes;
    listeners?: SyntheticListenerMap;
}

type WidgetConfig = {
    columns?: number;
    rows?: number;
}

export default function DisplayWidget(props: WidgetProps & DisplayWidgetProps) {
    const { style, elementRef, attributes, listeners, ...rest } = props;
    const { rows, columns } = rest.config as WidgetConfig;

    return (
        <div
            ref={elementRef}
            style={{
                gridRowStart: `span ${rows || 2}`,
                gridColumnStart: `span ${columns || 2}`,
                ...style
            }}
            {...attributes}
            {...listeners}>
            <Widget {...rest} />
        </div>
    );
}
