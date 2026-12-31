'use client';

import { Input as InputPrimitive } from '@ui-sdk/react/input';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type InputProps = Omit<ComponentProps<typeof InputPrimitive>, 'className'> & {
    className?: string;
};

export function Input({ className, type, ...props }: InputProps) {
    return (
        <InputPrimitive
            type={type}
            className={cn(
                'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base placeholder:text-muted-foreground focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm',
                className,
            )}
            {...props}
        />
    );
}
