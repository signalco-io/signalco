'use client';

import * as DialogPrimitive from '@ui-sdk/react/dialog';
import { XIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Dialog;
export const DialogTitle = DialogPrimitive.DialogTitle;
export const DialogDescription = DialogPrimitive.DialogDescription;
export const DialogTrigger = DialogPrimitive.DialogTrigger;
export const DialogClose = DialogPrimitive.DialogClose;

type DialogContentProps = Omit<
    ComponentProps<typeof DialogPrimitive.DialogContent>, 'children' | 'className'
> & {
    children?: ReactNode;
    className?: string;
    showCloseButton?: boolean;
};

export function DialogContent({
    className, children, showCloseButton = true, ...props
}: DialogContentProps) {
    return (
        <>
            <DialogPrimitive.DialogBackdrop className="prompt-backdrop fixed inset-0 bg-black/30" />
            <DialogPrimitive.DialogContent
                className={cn('prompt-dialog fixed inset-0 bg-popover text-popover-foreground outline-none', className)}
                {...props}
            >
                {children}
                {showCloseButton && (
                    <DialogClose
                        render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}
                    >
                        <XIcon aria-hidden="true" />
                        <span className="sr-only">Close</span>
                    </DialogClose>
                )}
            </DialogPrimitive.DialogContent>
        </>
    );
}
