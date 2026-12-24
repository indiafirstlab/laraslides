import { useId, useState } from 'react';
import { iconGroups } from '@/lib/shapes';
import { cn } from '@/lib/utils';

type Props = {
    /** The icon that is chosen now, if any. */
    value?: string;
    onPick: (name: string) => void;
    /** Smaller buttons, for the side panel. */
    compact?: boolean;
};

export function IconGlyph({
    path,
    className,
}: {
    path: string;
    className?: string;
}) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className={cn('fill-none stroke-current', className)}
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d={path} />
        </svg>
    );
}

/** All slide icons in their groups, with a search by name. */
export function IconPicker({ value, onPick, compact = false }: Props) {
    const [query, setQuery] = useState('');
    const searchId = useId();
    const words = query.trim().toLowerCase();
    const groups = iconGroups
        .map(({ label, icons }) => ({
            label,
            icons: Object.entries(icons).filter(
                ([name]) =>
                    !words ||
                    name.toLowerCase().includes(words) ||
                    label.toLowerCase().includes(words),
            ),
        }))
        .filter(({ icons }) => icons.length > 0);

    return (
        <div className={cn('flex flex-col gap-2', compact ? 'w-full' : 'w-80')}>
            <label htmlFor={searchId} className="sr-only">
                Search icons
            </label>
            <input
                id={searchId}
                type="search"
                className="field"
                placeholder="Search icons"
                value={query}
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
            />
            <div
                className={cn(
                    'flex flex-col gap-3 overflow-y-auto pr-1',
                    compact ? 'max-h-64' : 'max-h-96',
                )}
            >
                {groups.length === 0 && (
                    <p className="py-4 text-center text-sm text-muted">
                        No icon is called “{query.trim()}”.
                    </p>
                )}
                {groups.map(({ label, icons }) => (
                    <section key={label} aria-label={label}>
                        <h3 className="mb-1 text-xs font-medium text-muted">
                            {label}
                        </h3>
                        <div
                            className={cn(
                                'grid gap-1',
                                compact ? 'grid-cols-7' : 'grid-cols-7',
                            )}
                        >
                            {icons.map(([name, path]) => (
                                <button
                                    key={name}
                                    type="button"
                                    title={name}
                                    aria-label={name}
                                    aria-pressed={
                                        value === undefined
                                            ? undefined
                                            : value === name
                                    }
                                    className={cn(
                                        'flex items-center justify-center rounded-md hover:bg-ink/8 focus-visible:outline-2 focus-visible:outline-cobalt',
                                        compact ? 'size-9' : 'size-10',
                                        value === name &&
                                            'bg-ink text-white hover:bg-ink',
                                    )}
                                    onClick={() => onPick(name)}
                                >
                                    <IconGlyph
                                        path={path}
                                        className={
                                            compact ? 'size-5' : 'size-6'
                                        }
                                    />
                                </button>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}
