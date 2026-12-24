import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { elementLabel } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { CanvasElement } from '@/types';

type Props = {
    elements: CanvasElement[];
    selectedIds: string[];
    onSelect: (ids: string[], isAdding: boolean) => void;
    onChange: (id: string, changes: Partial<CanvasElement>) => void;
    /** Move an item one place closer to the front (1) or the back (-1). */
    onShift: (id: string, by: 1 | -1) => void;
};

/**
 * Every item on the slide, the front one first. Locked and hidden items can
 * only be reached from here.
 */
export function LayersPanel({
    elements,
    selectedIds,
    onSelect,
    onChange,
    onShift,
}: Props) {
    const rows = elements.toReversed();

    return (
        <details
            className="group/layers rounded-lg bg-table/60 ring-1 ring-ink/10"
            open
        >
            <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm font-medium select-none">
                <Icon name="layers" />
                Layers
                <span className="font-normal text-muted">
                    {elements.length}
                </span>
            </summary>
            {rows.length === 0 ? (
                <p className="px-3 pb-3 text-sm text-muted">
                    Nothing on this slide yet.
                </p>
            ) : (
                <ol className="flex flex-col gap-0.5 px-1.5 pb-1.5">
                    {rows.map((element, position) => {
                        const isSelected = selectedIds.includes(element.id);
                        const label = elementLabel(element);

                        return (
                            <li
                                key={element.id}
                                className={cn(
                                    'flex items-center gap-0.5 rounded-md pr-0.5',
                                    isSelected && 'bg-cobalt/12',
                                )}
                            >
                                <button
                                    type="button"
                                    aria-pressed={isSelected}
                                    className={cn(
                                        'flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-ink/6 focus-visible:outline-2 focus-visible:outline-cobalt',
                                        element.hidden && 'text-muted',
                                    )}
                                    onClick={(event) =>
                                        onSelect(
                                            [element.id],
                                            event.shiftKey ||
                                                event.metaKey ||
                                                event.ctrlKey,
                                        )
                                    }
                                >
                                    {element.group && (
                                        <span
                                            title="In a group"
                                            className="h-4 w-1 shrink-0 rounded-full bg-cobalt/60"
                                        />
                                    )}
                                    <span className="truncate">{label}</span>
                                </button>
                                <Button
                                    variant="quiet"
                                    className="size-8 px-0"
                                    aria-label={`Bring ${label} forward`}
                                    title="Bring forward"
                                    disabled={position === 0}
                                    onClick={() => onShift(element.id, 1)}
                                >
                                    <Icon name="up" />
                                </Button>
                                <Button
                                    variant="quiet"
                                    className="size-8 px-0"
                                    aria-label={`Send ${label} backward`}
                                    title="Send backward"
                                    disabled={position === rows.length - 1}
                                    onClick={() => onShift(element.id, -1)}
                                >
                                    <Icon name="down" />
                                </Button>
                                <Button
                                    variant="quiet"
                                    className={cn(
                                        'size-8 px-0',
                                        !element.locked && 'text-muted',
                                    )}
                                    aria-label={`Lock ${label}`}
                                    aria-pressed={element.locked ?? false}
                                    title={
                                        element.locked
                                            ? 'Locked: cannot be moved'
                                            : 'Lock in place'
                                    }
                                    onClick={() =>
                                        onChange(element.id, {
                                            locked: element.locked
                                                ? undefined
                                                : true,
                                        })
                                    }
                                >
                                    <Icon
                                        name={
                                            element.locked ? 'lock' : 'unlock'
                                        }
                                    />
                                </Button>
                                <Button
                                    variant="quiet"
                                    className={cn(
                                        'size-8 px-0',
                                        element.hidden && 'text-muted',
                                    )}
                                    aria-label={`Hide ${label}`}
                                    aria-pressed={element.hidden ?? false}
                                    title={
                                        element.hidden
                                            ? 'Hidden: not shown on the slide'
                                            : 'Hide'
                                    }
                                    onClick={() =>
                                        onChange(element.id, {
                                            hidden: element.hidden
                                                ? undefined
                                                : true,
                                        })
                                    }
                                >
                                    <Icon
                                        name={
                                            element.hidden ? 'eye-off' : 'eye'
                                        }
                                    />
                                </Button>
                            </li>
                        );
                    })}
                </ol>
            )}
        </details>
    );
}
