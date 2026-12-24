import { Button } from '@/components/button';
import { ColorPicker } from '@/components/editor/color-picker';
import { alignAll, spaceEvenly } from '@/lib/arrange';
import type { Edge } from '@/lib/arrange';
import type { CanvasElement, SlideColor, Theme } from '@/types';

const edges: { value: Edge; label: string }[] = [
    { value: 'left', label: 'Left' },
    { value: 'center', label: 'Center' },
    { value: 'right', label: 'Right' },
    { value: 'top', label: 'Top' },
    { value: 'middle', label: 'Middle' },
    { value: 'bottom', label: 'Bottom' },
];

type Props = {
    theme: Theme;
    selected: CanvasElement[];
    onChange: (elements: CanvasElement[]) => void;
    onFill: (fill: SlideColor | null) => void;
    onRestack: (place: 'front' | 'back') => void;
    onDuplicate: () => void;
    onRemove: () => void;
    onGroup: () => void;
    onUngroup: () => void;
};

/** What can be done with several items at once. */
export function SelectionPanel({
    theme,
    selected,
    onChange,
    onFill,
    onRestack,
    onDuplicate,
    onRemove,
    onGroup,
    onUngroup,
}: Props) {
    const shape = selected.find(({ type }) => type === 'shape');
    const groups = new Set(selected.map(({ group }) => group));
    const isOneGroup = groups.size === 1 && selected[0].group !== undefined;

    return (
        <>
            <div className="flex flex-col gap-1">
                <h2 className="font-display text-lg font-bold">
                    {selected.length} items selected
                </h2>
                <p className="text-sm text-pretty text-muted">
                    Drag one of them to move them all. Shift-click an item to
                    add it or leave it out.
                </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
                {isOneGroup ? (
                    <Button variant="secondary" onClick={onUngroup}>
                        Ungroup
                    </Button>
                ) : (
                    <Button variant="secondary" onClick={onGroup}>
                        Group
                    </Button>
                )}
                <span className="self-center text-xs text-muted">
                    {isOneGroup ? 'Ctrl+Shift+G' : 'Ctrl+G'}
                </span>
            </div>
            <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Line up</legend>
                <div className="grid grid-cols-3 gap-1.5">
                    {edges.map(({ value, label }) => (
                        <Button
                            key={value}
                            variant="secondary"
                            onClick={() => onChange(alignAll(selected, value))}
                        >
                            {label}
                        </Button>
                    ))}
                </div>
            </fieldset>
            {selected.length > 2 && (
                <fieldset>
                    <legend className="mb-1.5 text-sm font-medium">
                        Make the gaps equal
                    </legend>
                    <div className="grid grid-cols-2 gap-1.5">
                        <Button
                            variant="secondary"
                            onClick={() => onChange(spaceEvenly(selected, 'x'))}
                        >
                            Across
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => onChange(spaceEvenly(selected, 'y'))}
                        >
                            Down
                        </Button>
                    </div>
                </fieldset>
            )}
            {shape && (
                <ColorPicker
                    label="Fill of the shapes"
                    theme={theme}
                    value={shape.fill === undefined ? 'accent' : shape.fill}
                    none="None"
                    onChange={onFill}
                />
            )}
            <div className="flex flex-wrap gap-1.5">
                <Button variant="secondary" onClick={() => onRestack('front')}>
                    Bring to front
                </Button>
                <Button variant="secondary" onClick={() => onRestack('back')}>
                    Send to back
                </Button>
                <Button variant="secondary" onClick={onDuplicate}>
                    Duplicate
                </Button>
                <Button
                    variant="secondary"
                    className="text-danger"
                    onClick={onRemove}
                >
                    Delete
                </Button>
            </div>
        </>
    );
}
