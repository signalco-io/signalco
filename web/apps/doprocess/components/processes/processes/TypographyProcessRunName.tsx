'use client';

import { Typography, type TypographyProps } from '@signalco/ui-primitives/Typography';
import { Loadable } from '@signalco/ui/Loadable';
import { RenameTitle } from '../../shared/RenameTitle';
import { useProcessRunUpdate } from '../../../src/hooks/useProcessRunUpdate';
import { useProcessRun } from '../../../src/hooks/useProcessRun';

export type TypographyProcessRunNameProps = Omit<TypographyProps, 'children' | 'id'> & {
    id: string | undefined;
    runId: string | undefined;
    placeholderHeight?: number;
    placeholderWidth?: number;
    editable?: boolean;
};

export function TypographyProcessRunName({ id, runId, placeholderWidth, placeholderHeight, editable, ...rest }: TypographyProcessRunNameProps) {
    const { data: processRun, isLoading, error } = useProcessRun(id, runId);

    const update = useProcessRunUpdate();
    const name = processRun?.name ?? '';

    return (
        <Loadable
            isLoading={isLoading}
            loadingLabel="Loading process..."
            placeholder="skeletonText"
            error={error}
            width={placeholderWidth}
            height={placeholderHeight}>
            {editable && id && runId && processRun ? (
                <RenameTitle
                    key={`${id}/${runId}`}
                    label="Run name"
                    title={name}
                    value={name}
                    onSave={name => update.mutateAsync({ processId: id, runId, name })}
                    {...rest} />
            ) : (
                <Typography title={name} {...rest}>{name}</Typography>
            )}
        </Loadable>
    );
}
