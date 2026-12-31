'use client';

import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from '@ui-sdk/react/checkbox';
import { CheckIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type CheckboxProps = Omit<
    ComponentProps<typeof CheckboxPrimitive>, 'className' | 'onCheckedChange' | 'checked'
> & {
    className?: string;
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
};

export function Checkbox({ className, onCheckedChange, ...props }: CheckboxProps) {
    return (
        <CheckboxPrimitive
            className={cn(
                'peer relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input transition-shadow disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground',
                className,
            )}
            onCheckedChange={checked => onCheckedChange?.(checked === true)}
            {...props}
        >
            <CheckboxIndicator className="grid place-content-center text-current [&>svg]:size-3.5">
                <CheckIcon aria-hidden="true" />
            </CheckboxIndicator>
        </CheckboxPrimitive>
    );
}
