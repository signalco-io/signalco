import Image, { type ImageProps } from 'next/image';
import { cx } from '@signalco/ui-primitives/cx';
import type { SupportedColorScheme } from '@signalco/ui/theme';

export type SignalcoLogotypeProps = Omit<ImageProps, 'width' | 'height' | 'alt' | 'src'> & {
    width?: number;
    height?: number;
    theme?: SupportedColorScheme;
}

export default function SignalcoLogotype({ width, height, theme, className, ...rest }: SignalcoLogotypeProps) {
    const scale = width ? width / 413 : (height ? height / 98 : undefined);
    if (!scale)
        throw new Error('Either height or width must be provided to SignalcoLogotype.');

    // The SVG follows the system theme. Reset its fill to black before applying the site's theme.
    return (
        <Image
            {...rest}
            unoptimized
            src="/images/logotype.svg"
            alt="signalco"
            width={Math.round(413 * scale)}
            height={Math.round(98 * scale)}
            className={cx('brightness-0', theme === 'dark' && 'invert', !theme && 'dark:invert', className)}
        />
    );
}

