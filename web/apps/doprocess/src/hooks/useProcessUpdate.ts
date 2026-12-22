import { UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { putJson } from '../helpers/putJson';
import { processesKey } from './useProcesses';

type ProcessUpdateArgs = {
    processId: string;
    name?: string;
    sharedWithUsers?: string[];
}

export function useProcessUpdate(): UseMutationResult<void, Error, ProcessUpdateArgs, unknown> {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (data: ProcessUpdateArgs) => putJson(`/api/processes/${data.processId}`, data),
        onSuccess: () => client.invalidateQueries({ queryKey: processesKey() })
    });
}
