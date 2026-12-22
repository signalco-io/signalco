import { v4 as uuidv4 } from 'uuid';
import React, { useState } from 'react';
import { Typography } from '@signalco/ui-primitives/Typography';
import { Stack } from '@signalco/ui-primitives/Stack';
import { Row } from '@signalco/ui-primitives/Row';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@signalco/ui-primitives/Menu';
import { Input } from '@signalco/ui-primitives/Input';
import { IconButton } from '@signalco/ui-primitives/IconButton';
import { Checkbox } from '@signalco/ui-primitives/Checkbox';
import { Check, Delete, MoreHorizontal } from '@signalco/ui-icons';
import { NoDataPlaceholder } from '@signalco/ui/NoDataPlaceholder';
import { WidgetSharedProps } from '../Widget';
import { DefaultRows, DefaultLabel, DefaultColumns } from '../../../src/widgets/WidgetConfigurationOptions';
import IWidgetConfigurationOption from '../../../src/widgets/IWidgetConfigurationOption';
import LocalStorageService from '../../../src/services/LocalStorageService';
import useWidgetOptions from '../../../src/hooks/widgets/useWidgetOptions';
import useLocale, { useLocalePlaceholders } from '../../../src/hooks/useLocale';

type ConfigProps = {
    label?: string;
    removeOnDone?: boolean;
    rows: number;
    columns: number;
}

const stateOptions: IWidgetConfigurationOption<ConfigProps>[] = [
    DefaultLabel,
    { label: 'Remove when done', name: 'removeOnDone', type: 'yesno', default: true, optional: true },
    DefaultRows(4),
    DefaultColumns(4)
];

interface IChecklistItem {
    id: string,
    done?: boolean,
    text: string
}

function ChecklistItem(props: { item: IChecklistItem; onChange: (id: string, done: boolean) => void; onRemove: (id: string) => void; }) {
    const { item, onChange, onRemove } = props;

    return (
        <>
            <Row justifyContent="space-between">
                <Checkbox checked={item.done ?? false} onCheckedChange={(checked) => onChange(item.id, checked === true)} label={item.text} />
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <IconButton title="More">
                            <MoreHorizontal className="opacity-30" />
                        </IconButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuItem onSelect={() => onRemove(item.id)} startDecorator={<Delete />}>
                            Remove
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </Row>
        </>
    );
}

function WidgetChecklist(props: WidgetSharedProps<ConfigProps>) {
    const { id, config } = props;
    const placeholders = useLocalePlaceholders();
    const { t } = useLocale('App', 'Widgets', 'WidgetChecklist');
    const storageKey = `checklist-${id}`;
    const [items, setItems] = useState(() => LocalStorageService.getItemOrDefault<IChecklistItem[]>(storageKey, []));
    const [newItemText, setNewItemText] = useState('');

    const removeOnDoneDelay = 500;
    const label = config?.label ?? t('Checklist');
    const removeOnDone = config?.removeOnDone ?? true;

    const saveItems = (updated: IChecklistItem[]) => {
        setItems(updated);
        LocalStorageService.setItem(storageKey, updated);
    };

    const handleNewItem = (event: React.FormEvent) => {
        event.preventDefault();
        if (!newItemText.trim()) return;
        saveItems([...items, { id: uuidv4(), text: newItemText }]);
        setNewItemText('');
    };

    const handleItemChanged = (itemId: string, done: boolean) => {
        saveItems(items.map(item => item.id === itemId ? { ...item, done } : item));
        if (done && removeOnDone) {
            setTimeout(() => {
                // A later edit may have added another item or undone this one.
                const current = LocalStorageService.getItemOrDefault<IChecklistItem[]>(storageKey, []);
                saveItems(current.filter(item => item.id !== itemId || !item.done));
            }, removeOnDoneDelay);
        }
    };

    const handleItemRemoved = (itemId: string) => {
        saveItems(items.filter(item => item.id !== itemId));
    };

    // Configure widget
    useWidgetOptions(stateOptions, props);

    return (
        <Stack style={{ height: '100%', paddingTop: 16, paddingBottom: 16 }} spacing={2}>
            <div style={{ paddingLeft: 8, paddingRight: 8 }}>
                <Typography level="h4">{label}</Typography>
            </div>
            <div className="grow overflow-auto overflow-x-hidden">
                <Stack style={{ height: '100%', paddingLeft: 2 * 8, paddingRight: 3 * 8 }}>
                    {items.length
                        ? items.map(item => <ChecklistItem key={item.id} item={item} onChange={handleItemChanged} onRemove={handleItemRemoved} />)
                        : (
                            <div className="flex h-full items-center justify-center">
                                <NoDataPlaceholder>
                                    {placeholders.t('NoItems')}
                                </NoDataPlaceholder>
                            </div>
                        )}
                </Stack>
            </div>
            <div className="px-2">
                <form onSubmit={handleNewItem}>
                    <Input
                        placeholder={t('AddItem')}
                        className="w-full"
                        endDecorator={
                            <IconButton type="submit" disabled={!newItemText.trim()} title="Add new"><Check /></IconButton>
                        }
                        value={newItemText}
                        onChange={(e) => setNewItemText(e.currentTarget.value)} />
                </form>
            </div>
        </Stack>
    );
}

export default WidgetChecklist;
