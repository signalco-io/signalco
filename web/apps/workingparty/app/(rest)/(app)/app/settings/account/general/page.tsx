'use client';

import { Typography } from '@signalco/ui-primitives/Typography';
import { Stack } from '@signalco/ui-primitives/Stack';
import { Container } from '@signalco/ui-primitives/Container';
import { Loadable } from '@signalco/ui/Loadable';
import { useCurrentUser } from '@signalco/auth-client';
import { useAccountUpdate } from '../../../../../../../src/hooks/data/account/useAccountUpdate';
import { useAccount } from '../../../../../../../src/hooks/data/account/useAccount';
import { SettingsCard } from '../../../../../../../src/components/settings/SettingsCard';
import { NameSettingsForm } from '../../../../../../../src/components/settings/NameSettingsForm';
import { type User } from '../../../../../../../src/components/providers/AppAuthProvider';

export default function SettingsAccountGeneralPage() {
    const currentUser = useCurrentUser<User>();
    const accountId = currentUser.data?.user?.accountIds[0];
    const account = useAccount(accountId);
    const accountUpdate = useAccountUpdate(accountId);

    return (
        <Container className="py-4" padded maxWidth="md">
            <Stack spacing={4}>
                <Typography level="h1" className="text-2xl">Account</Typography>
                <SettingsCard header="Account Name">
                    <Typography level="body1" secondary>The account name visible to users. For example, the name of your company or department.</Typography>
                    <Loadable
                        isLoading={currentUser.isLoading || account.isLoading}
                        loadingLabel="Loading account name..."
                        placeholder="skeletonRect"
                        className="w-full"
                        width={300}
                        height={40}
                        error={currentUser.error || account.error}>
                        {account.data && (
                            <NameSettingsForm
                                key={account.data.id}
                                label="Account name"
                                field="name"
                                initialName={account.data.name}
                                status={accountUpdate.status}
                                onSave={name => accountUpdate.mutateAsync({ name })} />
                        )}
                    </Loadable>
                </SettingsCard>
            </Stack>
        </Container>
    );
}
