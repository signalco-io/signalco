'use client';

import { Button as ButtonPrimitive } from '@ui-sdk/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, MouseEventHandler } from 'react';
import { cn } from '@/lib/utils';

// Adapted from shadcn/ui's ui-sdk-vega button. Card titles and tags can wrap.
const buttonVariants = cva(
    'group/button inline-flex items-center justify-center rounded-md text-sm font-medium select-none focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default: 'bg-primary text-primary-foreground hover:bg-primary/80',
                outline: 'border border-border bg-background hover:bg-muted',
                secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
                ghost: 'hover:bg-muted hover:text-foreground',
                destructive: 'bg-destructive/10 text-destructive hover:bg-destructive/20',
                link: 'text-primary underline-offset-4 hover:underline',
            },
            size: {
                default: 'gap-1.5 px-2.5 py-2',
                xs: 'h-6 gap-1 px-2 text-xs',
                sm: 'h-8 gap-1 px-2.5',
                lg: 'h-10 gap-1.5 px-3',
                icon: 'size-9',
                'icon-xs': 'size-6',
                'icon-sm': 'size-8',
                'icon-lg': 'size-10',
            },
        },
        defaultVariants: { variant: 'default', size: 'default' },
    },
);

type ButtonProps = Omit<ComponentProps<typeof ButtonPrimitive>, 'className' | 'onClick'> &
    Pick<ComponentProps<'button'>, 'className' | 'onClick'> &
    VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, onClick, ...props }: ButtonProps) {
    // The primitive can dispatch a press from an alternate rendered element.
    const press: MouseEventHandler<HTMLElement> | undefined = onClick;
    return (
        <ButtonPrimitive
            className={cn(buttonVariants({ variant, size }), className)}
            onClick={press}
            {...props}
        />
    );
}

export { Button, buttonVariants };
