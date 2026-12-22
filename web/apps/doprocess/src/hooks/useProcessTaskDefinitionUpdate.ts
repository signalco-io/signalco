import { type MutationKey, useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { putJson } from '../helpers/putJson';
import { handleArrayOptimisticUpdate, handleOptimisticUpdate } from '../helpers/queryHelpers';
import { ProcessTaskDefinitionDto } from '../../app/api/dtos/dtos';
import { processTaskDefinitionsKey } from './useProcessTaskDefinitions';
import { processTaskDefinitionKey } from './useProcessTaskDefinition';

type TaskDefinitionUpdateArgs = {
    processId: string;
    taskDefinitionId: string;
    text?: string;
    type?: string;
    typeData?: string;
    order?: string;
};

export function useProcessTaskDefinitionUpdate(mutationKey?: MutationKey) {
    const client = useQueryClient();
    return useMutation({
        mutationKey,
        mutationFn: (data: TaskDefinitionUpdateArgs) =>
            putJson(`/api/processes/${data.processId}/task-definitions/${data.taskDefinitionId}`, data),
        onMutate: async (newItem) => ({
            previousItems: await handleArrayOptimisticUpdate<ProcessTaskDefinitionDto, TaskDefinitionUpdateArgs>(client, processTaskDefinitionsKey(newItem.processId), newItem, (curr) => curr.id === newItem.taskDefinitionId),
            previousItem: await handleOptimisticUpdate(client, processTaskDefinitionKey(newItem.processId, newItem.taskDefinitionId), newItem)
        }),
        onError: (_, { processId, taskDefinitionId }, context) => {
            if (context?.previousItems) {
                client.setQueryData(processTaskDefinitionsKey(processId), context.previousItems);
            }
            if (context?.previousItem) {
                client.setQueryData(processTaskDefinitionKey(processId, taskDefinitionId), context.previousItem);
            }
        },
        onSettled: (_, __, { processId }: TaskDefinitionUpdateArgs) => {
            client.invalidateQueries({ queryKey: processTaskDefinitionsKey(processId) });
        }
    });
}

// The same task can be renamed from both the list and the selected heading.
export function useTaskRename(processId: string, taskDefinitionId: string | undefined) {
    const key = processTaskDefinitionKey(processId, taskDefinitionId);
    const update = useProcessTaskDefinitionUpdate(key);
    const saving = useIsMutating({ mutationKey: key, exact: true }) > 0;
    return {
        saving,
        rename: async (text: string) => {
            if (!taskDefinitionId) return;
            await update.mutateAsync({ processId, taskDefinitionId, text });
        }
    };
}
