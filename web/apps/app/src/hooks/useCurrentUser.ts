import { createContext, useContext } from 'react';
import type { SessionUser } from '../services/authSession';

export type UserSession = {
    user: SessionUser;
    passkeyCount: number;
    emailEnabled: boolean;
    refresh: () => Promise<void>;
};

export const SessionContext = createContext<UserSession | null>(null);

export function useSession() {
    const session = useContext(SessionContext);
    if (!session)
        throw new Error('Sign in before accessing the session.');
    return session;
}

export default function useCurrentUser() {
    return useSession().user;
}
