import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const variants = {
    primary: 'bg-cobalt text-white hover:bg-cobalt-deep',
    secondary: 'bg-mount text-ink ring-1 ring-ink/20 hover:ring-ink/50',
    quiet: 'text-ink hover:bg-ink/8',
    danger: 'bg-danger text-white hover:bg-danger/85',
    lamp: 'bg-lamp text-room hover:bg-lamp/85',
    room: 'bg-white/10 text-white hover:bg-white/20',
};

export type ButtonVariant = keyof typeof variants;

export function buttonClass(variant: ButtonVariant = 'primary'): string {
    return cn(
        'inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors pointer-coarse:min-h-11',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current disabled:opacity-45',
        variants[variant],
    );
}

type Props = ComponentProps<'button'> & { variant?: ButtonVariant };

export function Button({
    variant,
    className,
    type = 'button',
    ...props
}: Props) {
    return (
        <button
            type={type}
            className={cn(buttonClass(variant), className)}
            {...props}
        />
    );
}
