import { createAgent, registerTools } from '@ui-sdk/react/agent';

// Connect a supporting browser to the UI before the first controls mount.
if ('modelContext' in document) {
    const agent = createAgent();
    registerTools(agent, {
        allow: step => !step.confirm || window.confirm(step.confirm),
    });
}
