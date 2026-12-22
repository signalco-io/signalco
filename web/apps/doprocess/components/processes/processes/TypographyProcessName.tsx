'use client';

import { Typography, type TypographyProps } from '@signalco/ui-primitives/Typography';
import { Loadable } from '@signalco/ui/Loadable';
import { RenameTitle } from '../../shared/RenameTitle';
import { useProcessUpdate } from '../../../src/hooks/useProcessUpdate';
import { useProcess } from '../../../src/hooks/useProcess';

export type TypographyProcessNameProps = Omit<TypographyProps, 'children' | 'id'> & {
    id: string | undefined;
    placeholderHeight?: number;
    placeholderWidth?: number;
    editable?: boolean;
};

export function TypographyProcessName({ id, placeholderWidth, placeholderHeight, editable, ...rest }: TypographyProcessNameProps) {
    const { data: process, isLoading, error } = useProcess(id);

    const update = useProcessUpdate();
    const name = process?.name ?? '';

    return (
        <Loadable
            isLoading={isLoading}
            loadingLabel="Loading process..."
            placeholder="skeletonText"
            error={error}
            width={placeholderWidth}
            height={placeholderHeight}>
            {editable && id && process ? (
                <RenameTitle
                    key={id}
                    label="Process name"
                    title={name}
                    value={name}
                    onSave={name => update.mutateAsync({ processId: id, name })}
                    {...rest} />
            ) : (
                <Typography title={name} {...rest}>{name}</Typography>
            )}
        </Loadable>
    );
}
