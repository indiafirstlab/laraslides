import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { bounds, moveAll, overlaps } from '@/lib/arrange';
import type { Frame } from '@/lib/arrange';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { CanvasElement } from '@/types';

const MIN_SIZE = 24;
const SNAP = 8;
const CLICK_DISTANCE = 4;

type Handle = { x: -1 | 0 | 1; y: -1 | 0 | 1 };

const handles: Handle[] = [
    { x: -1, y: -1 },
    { x: 0, y: -1 },
    { x: 1, y: -1 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
    { x: -1, y: 1 },
    { x: -1, y: 0 },
];

type Drag = {
    mode: 'move' | 'rotate' | Handle;
    startX: number;
    startY: number;
    scale: number;
    /** The item under the pointer, as it was at the start. */
    original: CanvasElement;
    /** Everything that moves. */
    moving: CanvasElement[];
    wasSelected: boolean;
    isAdding: boolean;
    hasMoved: boolean;
};

/** A frame drawn over the slide that selects everything it touches. */
type Lasso = { startX: number; startY: number; frame: Frame; kept: string[] };

type Guides = { x: number | null; y: number | null };

type Props = {
    elements: CanvasElement[];
    selectedIds: string[];
    editingId: string | null;
    onSelect: (ids: string[]) => void;
    /** Start typing in an item, at this position on the page. */
    onEdit: (id: string, x: number, y: number) => void;
    onChange: (elements: CanvasElement[]) => void;
};

function rotate(x: number, y: number, degrees: number): [number, number] {
    const angle = (degrees * Math.PI) / 180;

    return [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
    ];
}

/** Resize from one handle while the opposite side stays where it is. */
function resize(
    element: CanvasElement,
    handle: Handle,
    deltaX: number,
    deltaY: number,
    keepsRatio: boolean,
): CanvasElement {
    const rotation = element.rotation ?? 0;
    const [localX, localY] = rotate(deltaX, deltaY, -rotation);
    let width = Math.max(MIN_SIZE, element.width + handle.x * localX);
    let height = Math.max(MIN_SIZE, element.height + handle.y * localY);

    if (keepsRatio && handle.x !== 0 && handle.y !== 0) {
        const scale = Math.max(width / element.width, height / element.height);
        width = element.width * scale;
        height = element.height * scale;
    }

    const [shiftX, shiftY] = rotate(
        (handle.x * (width - element.width)) / 2,
        (handle.y * (height - element.height)) / 2,
        rotation,
    );

    return {
        ...element,
        width: Math.round(width),
        height: Math.round(height),
        x: Math.round(element.x + element.width / 2 + shiftX - width / 2),
        y: Math.round(element.y + element.height / 2 + shiftY - height / 2),
    };
}

/** The nearest line that one of the item's edges or its center can sit on. */
function snap(
    start: number,
    size: number,
    targets: number[],
): { start: number; guide: number | null } {
    let best = { start, guide: null as number | null, distance: SNAP };

    for (const target of targets) {
        for (const offset of [0, size / 2, size]) {
            const distance = Math.abs(start + offset - target);

            if (distance < best.distance) {
                best = { start: target - offset, guide: target, distance };
            }
        }
    }

    return best;
}

function place({ x, y, width, height }: Frame) {
    return {
        left: `${(x / SLIDE_WIDTH) * 100}%`,
        top: `${(y / SLIDE_HEIGHT) * 100}%`,
        width: `${(width / SLIDE_WIDTH) * 100}%`,
        height: `${(height / SLIDE_HEIGHT) * 100}%`,
    };
}

function describe(element: CanvasElement): string {
    const text = element.text?.slice(0, 40);
    const name = {
        text: `Text ${text ?? ''}`,
        shape: `Shape ${text ?? ''}`,
        image: 'Picture',
        icon: `Icon ${element.icon}`,
        table: 'Table',
        chart: 'Chart',
        video: 'Video',
        box: 'Box',
    }[element.type];

    return `${name.trim()}. Enter edits it, arrow keys move it, Delete removes it.`;
}

/** Transparent handles on top of the drawn slide for moving and resizing. */
export function CanvasStage({
    elements,
    selectedIds,
    editingId,
    onSelect,
    onEdit,
    onChange,
}: Props) {
    const stageRef = useRef<HTMLDivElement>(null);
    const drag = useRef<Drag | null>(null);
    const [guides, setGuides] = useState<Guides>({ x: null, y: null });
    const [lasso, setLasso] = useState<Lasso | null>(null);
    const selected = elements.filter(({ id }) => selectedIds.includes(id));

    function startDrag(
        event: PointerEvent<HTMLElement>,
        element: CanvasElement,
        mode: Drag['mode'],
    ) {
        if (event.button !== 0 || !stageRef.current) {
            return;
        }

        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const wasSelected = selectedIds.includes(element.id);
        const isAdding = event.shiftKey || event.metaKey || event.ctrlKey;
        const moving = wasSelected
            ? selected
            : isAdding
              ? [...selected, element]
              : [element];
        drag.current = {
            mode,
            startX: event.clientX,
            startY: event.clientY,
            scale: stageRef.current.clientWidth / SLIDE_WIDTH,
            original: element,
            moving,
            wasSelected,
            isAdding: mode === 'move' && isAdding,
            hasMoved: false,
        };

        if (!wasSelected) {
            onSelect(moving.map(({ id }) => id));
        }
    }

    function continueDrag(event: PointerEvent<HTMLElement>) {
        const current = drag.current;

        if (!current) {
            return;
        }

        event.stopPropagation();
        const { mode, startX, startY, scale, original, moving } = current;
        const deltaX = (event.clientX - startX) / scale;
        const deltaY = (event.clientY - startY) / scale;

        if (
            !current.hasMoved &&
            Math.hypot(event.clientX - startX, event.clientY - startY) <
                CLICK_DISTANCE
        ) {
            return;
        }

        current.hasMoved = true;

        if (mode === 'rotate') {
            rotateTo(event, original);

            return;
        }

        if (mode !== 'move') {
            onChange([
                resize(
                    original,
                    mode,
                    deltaX,
                    deltaY,
                    event.shiftKey ||
                        original.type === 'icon' ||
                        (original.type === 'image' && original.fit !== 'cover'),
                ),
            ]);

            return;
        }

        const others = elements.filter(
            (other) => !moving.some(({ id }) => id === other.id),
        );
        const group = bounds(moving);
        const x = snap(group.x + deltaX, group.width, [
            0,
            SLIDE_WIDTH / 2,
            SLIDE_WIDTH,
            ...others.flatMap((other) => [
                other.x,
                other.x + other.width / 2,
                other.x + other.width,
            ]),
        ]);
        const y = snap(group.y + deltaY, group.height, [
            0,
            SLIDE_HEIGHT / 2,
            SLIDE_HEIGHT,
            ...others.flatMap((other) => [
                other.y,
                other.y + other.height / 2,
                other.y + other.height,
            ]),
        ]);

        setGuides({ x: x.guide, y: y.guide });
        onChange(moveAll(moving, x.start - group.x, y.start - group.y));
    }

    function rotateTo(
        event: PointerEvent<HTMLElement>,
        original: CanvasElement,
    ) {
        const box = stageRef.current!.getBoundingClientRect();
        const scale = box.width / SLIDE_WIDTH;
        const angle =
            (Math.atan2(
                event.clientY -
                    box.top -
                    (original.y + original.height / 2) * scale,
                event.clientX -
                    box.left -
                    (original.x + original.width / 2) * scale,
            ) *
                180) /
                Math.PI +
            90;
        const nearest = Math.round(angle / 45) * 45;
        const snapped =
            Math.abs(angle - nearest) < 4 ? nearest : Math.round(angle);

        onChange([{ ...original, rotation: (snapped + 360) % 360 }]);
    }

    function endDrag(event: PointerEvent<HTMLElement>) {
        const current = drag.current;
        drag.current = null;
        setGuides({ x: null, y: null });

        if (
            event.type !== 'pointerup' ||
            current?.mode !== 'move' ||
            current.hasMoved
        ) {
            return;
        }

        const { original, moving, wasSelected, isAdding } = current;

        if (isAdding) {
            if (wasSelected) {
                onSelect(selectedIds.filter((id) => id !== original.id));
            }
        } else if (moving.length > 1) {
            onSelect([original.id]);
        } else if (
            wasSelected ||
            original.type === 'text' ||
            original.type === 'image'
        ) {
            onEdit(original.id, event.clientX, event.clientY);
        }
    }

    function startLasso(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0) {
            return;
        }

        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const { x, y } = pointOnSlide(event);
        const kept = event.shiftKey ? selectedIds : [];
        setLasso({
            startX: x,
            startY: y,
            frame: { x, y, width: 0, height: 0 },
            kept,
        });
        onSelect(kept);
    }

    function continueLasso(event: PointerEvent<HTMLElement>) {
        if (!lasso) {
            return;
        }

        const { x, y } = pointOnSlide(event);
        const frame = {
            x: Math.min(x, lasso.startX),
            y: Math.min(y, lasso.startY),
            width: Math.abs(x - lasso.startX),
            height: Math.abs(y - lasso.startY),
        };
        setLasso({ ...lasso, frame });
        onSelect(
            elements
                .filter(
                    (element) =>
                        lasso.kept.includes(element.id) ||
                        overlaps(frame, element),
                )
                .map(({ id }) => id),
        );
    }

    function pointOnSlide(event: PointerEvent<HTMLElement>) {
        const box = stageRef.current!.getBoundingClientRect();
        const scale = box.width / SLIDE_WIDTH;

        return {
            x: (event.clientX - box.left) / scale,
            y: (event.clientY - box.top) / scale,
        };
    }

    const dragProps = (element: CanvasElement, mode: Drag['mode']) => ({
        onPointerDown: (event: PointerEvent<HTMLElement>) =>
            startDrag(event, element, mode),
        onPointerMove: continueDrag,
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
    });

    return (
        <div
            ref={stageRef}
            className={cn(
                'absolute inset-0',
                editingId && 'pointer-events-none',
            )}
        >
            {/* Reaches past the slide, so that a frame can start next to it. */}
            <div
                className={cn(
                    'absolute -inset-x-6 -top-6 -bottom-4 touch-none',
                    editingId ? 'hidden' : 'max-lg:touch-auto',
                )}
                onPointerDown={startLasso}
                onPointerMove={continueLasso}
                onPointerUp={() => setLasso(null)}
                onPointerCancel={() => setLasso(null)}
            />
            {elements.map((element) => {
                const isSelected = selectedIds.includes(element.id);
                const isEditing = element.id === editingId;

                return (
                    <div
                        key={element.id}
                        className={cn(
                            'absolute',
                            isEditing
                                ? 'pointer-events-none'
                                : 'pointer-events-auto',
                        )}
                        style={{
                            ...place(element),
                            transform: `rotate(${element.rotation ?? 0}deg)`,
                        }}
                    >
                        {isEditing ? (
                            <div className="size-full shadow-[0_0_0_4px_rgb(255_255_255/0.85)] outline-2 outline-cobalt outline-dashed" />
                        ) : (
                            <button
                                type="button"
                                data-element={element.id}
                                aria-label={describe(element)}
                                aria-pressed={isSelected}
                                className={cn(
                                    'size-full cursor-move touch-none outline-1 outline-transparent select-none hover:outline-cobalt focus-visible:outline-2 focus-visible:outline-cobalt',
                                    element.placeholder &&
                                        !element.text &&
                                        !element.image &&
                                        'outline-cobalt/50 outline-dashed',
                                    isSelected &&
                                        'shadow-[0_0_0_4px_rgb(255_255_255/0.85)] outline-2 outline-cobalt',
                                )}
                                onFocus={(event) => {
                                    if (
                                        event.currentTarget.matches(
                                            ':focus-visible',
                                        ) &&
                                        !isSelected
                                    ) {
                                        onSelect([element.id]);
                                    }
                                }}
                                {...dragProps(element, 'move')}
                            />
                        )}
                        {isSelected && selected.length === 1 && !isEditing && (
                            <>
                                {handles.map((handle) => (
                                    <div
                                        key={`${handle.x} ${handle.y}`}
                                        aria-hidden="true"
                                        data-handle={`${handle.x} ${handle.y}`}
                                        className="absolute size-3 -translate-1/2 touch-none rounded-full border-2 border-cobalt bg-white select-none pointer-coarse:size-5"
                                        style={{
                                            left: `${(handle.x + 1) * 50}%`,
                                            top: `${(handle.y + 1) * 50}%`,
                                            cursor:
                                                handle.y === 0
                                                    ? 'ew-resize'
                                                    : handle.x === 0
                                                      ? 'ns-resize'
                                                      : handle.x === handle.y
                                                        ? 'nwse-resize'
                                                        : 'nesw-resize',
                                        }}
                                        {...dragProps(element, handle)}
                                    />
                                ))}
                                <div
                                    aria-hidden="true"
                                    data-handle="rotate"
                                    className={cn(
                                        'absolute left-1/2 size-4 -translate-x-1/2 cursor-grab touch-none rounded-full border-2 border-white bg-cobalt select-none pointer-coarse:size-6',
                                        element.y < 50 ? 'top-6' : '-top-8',
                                    )}
                                    {...dragProps(element, 'rotate')}
                                />
                            </>
                        )}
                    </div>
                );
            })}
            {selected.length > 1 && (
                <div
                    className="pointer-events-none absolute border border-dashed border-cobalt"
                    style={place(bounds(selected))}
                />
            )}
            {lasso && (
                <div
                    className="pointer-events-none absolute border border-cobalt bg-cobalt/15"
                    style={place(lasso.frame)}
                />
            )}
            {guides.x !== null && (
                <div
                    className="absolute inset-y-0 w-px bg-[#e6007a]"
                    style={{ left: `${(guides.x / SLIDE_WIDTH) * 100}%` }}
                />
            )}
            {guides.y !== null && (
                <div
                    className="absolute inset-x-0 h-px bg-[#e6007a]"
                    style={{ top: `${(guides.y / SLIDE_HEIGHT) * 100}%` }}
                />
            )}
        </div>
    );
}
