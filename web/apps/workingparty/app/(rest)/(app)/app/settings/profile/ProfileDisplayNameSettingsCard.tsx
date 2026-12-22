'use client';

import { Typography } from '@signalco/ui-primitives/Typography';
import { Loadable } from '@signalco/ui/Loadable';
import { useCurrentUser } from '@signalco/auth-client';
import { useCurrentUserUpdate } from '../../../../../../src/hooks/data/users/useCurrentUserUpdate';
import { SettingsCard } from '../../../../../../src/components/settings/SettingsCard';
import { NameSettingsForm } from '../../../../../../src/components/settings/NameSettingsForm';
import { type User } from '../../../../../../src/components/providers/AppAuthProvider';

export function ProfileDisplayNameSettingsCard() {
    const currentUser = useCurrentUser<User>();
    const currentUserUpdate = useCurrentUserUpdate();
    const user = currentUser.data?.user;
    const dateFormatter = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

    return (
        <SettingsCard header="Display Name">
            <Typography level="body1" secondary>The name that will be displayed to other users. It can be your full name, nickname, or anything else you prefer.</Typography>
            <Loadable
                isLoading={currentUser.isLoading}
                loadingLabel="Loading display name..."
                placeholder="skeletonRect"
                className="w-full"
                error={currentUser.error}
                width={300}
                height={40}>
                {user && (
                    <NameSettingsForm
                        key={user.id}
                        label="Display name"
                        field="displayName"
                        initialName={user.displayName}
                        status={currentUserUpdate.status}
                        onSave={displayName => currentUserUpdate.mutateAsync({ displayName })}>
                        {user.createdAt ? (
                            <Typography level="body2">Member since {dateFormatter.format(user.createdAt * 1000)}</Typography>
                        ) : null}
                    </NameSettingsForm>
                )}
            </Loadable>
        </SettingsCard>
    );
}
