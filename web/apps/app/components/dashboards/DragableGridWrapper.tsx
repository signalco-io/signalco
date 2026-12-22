import { PropsWithChildren } from 'react';
import { SortableContext, arrayMove } from '@dnd-kit/sortable';
import { snapCenterToCursor } from '@dnd-kit/modifiers';
import { DndContext, DragEndEvent, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';

export default function DragableGridWrapper(props: PropsWithChildren<{ order: string[]; orderChanged: (newOrder: string[]) => void; }>) {
    const { order, children } = props;
    const sensors = useSensors(
        useSensor(TouchSensor, {
            activationConstraint: {
                delay: 100,
                tolerance: 5
            }
        }),
        useSensor(PointerSensor, {
            activationConstraint: {
                delay: 100,
                tolerance: 5
            }
        })
    );

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event;

        if (over && active.id !== over.id) {
            const oldIndex = order.indexOf(active.id.toString());
            const newIndex = order.indexOf(over.id.toString());
            if (oldIndex >= 0 && newIndex >= 0)
                props.orderChanged(arrayMove(order, oldIndex, newIndex));
        }
    }

    return (
        <DndContext
            sensors={sensors}
            modifiers={[snapCenterToCursor]}
            onDragEnd={handleDragEnd}>
            <SortableContext items={order} strategy={undefined}>
                {children}
            </SortableContext>
        </DndContext>
    );
}
