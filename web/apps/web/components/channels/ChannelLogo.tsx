import Image from 'next/image';

export default function ChannelLogo({ channelName }: { channelName: string }) {
    return (
        <span className="grid size-14 shrink-0 place-items-center rounded-xl border bg-white p-2">
            <Image src={`/assets/channels/logos/${channelName}.png`} alt="" width={40} height={40}
                unoptimized className="size-full object-contain" />
        </span>
    );
}
