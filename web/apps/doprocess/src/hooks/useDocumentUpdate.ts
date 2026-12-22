import { UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { putJson } from '../helpers/putJson';
import { documentsKey } from './useDocuments';

type DocumentUpdateArgs = {
    id: string;
    name?: string;
    data?: string;
    sharedWithUsers?: string[];
}

export function useDocumentUpdate(): UseMutationResult<void, Error, DocumentUpdateArgs, unknown> {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (data: DocumentUpdateArgs) => putJson(`/api/documents/${data.id}`, data),
        onSuccess: () => client.invalidateQueries({ queryKey: documentsKey() })
    });
}
