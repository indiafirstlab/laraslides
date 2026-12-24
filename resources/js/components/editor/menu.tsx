import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import type { ButtonVariant } from '@/components/button';
import { cn } from '@/lib/utils';

type Props = {
    label: ReactNode;
    /** Needed when the label is only an icon. */
    name?: string;
    variant?: ButtonVariant;
    disabled?: boolean;
    /** A tooltip; the name is used when there is none. */
    title?: string;
    className?: string;
    children: (close: () => void) => ReactNode;
};

/** A button that opens a small panel. */
export function Menu({
    label,
    name,
    variant = 'quiet',
    disabled,
    title,
    className,
    children,
}: Props) {
    const id = useId();
    const panelRef = useRef<HTMLDivElement>(null);

    return (
        <>
            <Button
                variant={variant}
                aria-label={name}
                title={title ?? name}
                disabled={disabled}
                popoverTarget={id}
            >
                {label}
            </Button>
            <div
                ref={panelRef}
                id={id}
                popover="auto"
                className={cn('menu-panel text-sm', className)}
            >
                {children(() => panelRef.current?.hidePopover())}
            </div>
        </>
    );
}
