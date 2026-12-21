import { Avatar } from '@signalco/ui-primitives/Avatar';
import type { SessionUser } from '../../src/services/authSession';

export default function UserAvatar({ user }: { user: SessionUser }) {
    const initials = (user.name?.trim() || user.email).split(/\s+/)
        .slice(0, 2).map(part => part[0]).join('').toUpperCase();
    return user.picture
        ? <Avatar src={user.picture} alt={initials} />
        : <Avatar>{initials}</Avatar>;
}
