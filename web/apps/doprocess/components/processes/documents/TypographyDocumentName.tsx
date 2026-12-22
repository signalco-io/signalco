'use client';

import { Typography, type TypographyProps } from '@signalco/ui-primitives/Typography';
import { Loadable } from '@signalco/ui/Loadable';
import { RenameTitle } from '../../shared/RenameTitle';
import { useDocumentUpdate } from '../../../src/hooks/useDocumentUpdate';
import { useDocument } from '../../../src/hooks/useDocument';

export type TypographyDocumentNameProps = Omit<TypographyProps, 'children' | 'id'> & {
    id: string | undefined;
    placeholderHeight?: number;
    placeholderWidth?: number;
    editable?: boolean;
};

export function TypographyDocumentName({ id, placeholderWidth, placeholderHeight, editable, ...rest }: TypographyDocumentNameProps) {
    const { data: document, isLoading, error } = useDocument(id);

    const update = useDocumentUpdate();
    const name = document?.name ?? '';

    if (document === null && !isLoading) {
        return (
            <Typography secondary {...rest}>Document not found</Typography>
        );
    }

    return (
        <Loadable
            isLoading={isLoading}
            loadingLabel="Loading document..."
            placeholder="skeletonRect"
            error={error}
            width={placeholderWidth}
            height={placeholderHeight}>
            {editable && id && document ? (
                <RenameTitle
                    key={id}
                    label="Document name"
                    title={name}
                    value={name}
                    onSave={name => update.mutateAsync({ id, name })}
                    {...rest} />
            ) : (
                <Typography title={name} {...rest}>{name}</Typography>
            )}
        </Loadable>
    );
}
