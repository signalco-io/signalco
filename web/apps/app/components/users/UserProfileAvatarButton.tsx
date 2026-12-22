'use client';

import React, { forwardRef } from 'react';
import { Button } from '@signalco/ui-primitives/Button';
import useLocale from '../../src/hooks/useLocale';
import useCurrentUser from '../../src/hooks/useCurrentUser';
import UserAvatar from './UserAvatar';

const UserProfileAvatarButton = forwardRef<HTMLButtonElement>((props, ref) => {
    const user = useCurrentUser();
    const { t } = useLocale('App', 'Auth');

    return (
        <Button variant="plain" className="w-fit self-center rounded-full p-0" aria-label={t('UserProfile')} ref={ref} {...props}>
            <UserAvatar user={user} />
        </Button>
    );
});
UserProfileAvatarButton.displayName = 'UserProfileAvatarButton';

export default UserProfileAvatarButton;
