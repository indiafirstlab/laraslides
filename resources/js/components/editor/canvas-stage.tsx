import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { bounds, moveAll, overlaps } from '@/lib/arrange';
import type { Frame } from '@/lib/arrange';
import { useSlideSize } from '@/hooks/use-slide-size';
import { motionPoints } from '@/lib/animation';
import {
    DB_ROW,
    connectorPath,
    dbRowTop,
    newConnector,
} from '@/lib/connectors';
import { elementLabel } from '@/lib/slides';
import type { SlideSize } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { CanvasElement, ConnectorEnd } from '@/types';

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

/** Which way a new connector leaves the item it starts from. */
type Way = { x: -1 | 0 | 1; y: -1 | 0 | 1 };

const ways: Way[] = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
];

/** A connector being drawn from an item, or one of its ends being moved. */
type Link = {
    from: ConnectorEnd;
    /** Set when a click, without dragging, adds a connected copy. */
    way?: Way;
    start: { x: number; y: number };
    end: { x: number; y: number };
    target: ConnectorEnd | null;
    /** False while an end of an existing connector moves. */
    isNew: boolean;
};

type Drag = {
    mode: 'move' | 'rotate' | 'connect' | 'from' | 'to' | Handle;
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
    /** Set while the format painter waits for the item to paint. */
    isPainting?: boolean;
    onSelect: (ids: string[]) => void;
    /** Start typing in an item, at this position on the page. */
    onEdit: (id: string, x: number, y: number) => void;
    onChange: (elements: CanvasElement[]) => void;
    /** Add new items, such as a connector drawn between two items. */
    onAdd?: (elements: CanvasElement[]) => void;
};

function isDiagramLine(element: CanvasElement): boolean {
    return element.type === 'connector' && element.connector !== undefined;
}

/** The middle of a column's row of a database table, on the slide. */
function rowMiddle(element: CanvasElement, index: number): number {
    const rowHeight = dbRowTop(element, 1) - dbRowTop(element, 0);

    return element.y + dbRowTop(element, index) + rowHeight / 2;
}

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

/** Items in the same group as the given ones, which move along with them. */
export function withGroups(
    elements: CanvasElement[],
    chosen: CanvasElement[],
): CanvasElement[] {
    const groups = new Set(chosen.flatMap(({ group }) => group ?? []));

    return elements.filter(
        (element) =>
            chosen.some(({ id }) => id === element.id) ||
            (element.group !== undefined &&
                groups.has(element.group) &&
                !element.locked &&
                !element.hidden),
    );
}

/** The nearest line that one of the item's edges or its center can sit on. */
function snap(
    start: number,
    size: number,
    targets: number[],
    offsets = [0, size / 2, size],
): { start: number; guide: number | null } {
    let best = { start, guide: null as number | null, distance: SNAP };

    for (const target of targets) {
        for (const offset of offsets) {
            const distance = Math.abs(start + offset - target);

            if (distance < best.distance) {
                best = { start: target - offset, guide: target, distance };
            }
        }
    }

    return best;
}

function place({ x, y, width, height }: Frame, size: SlideSize) {
    return {
        left: `${(x / size.width) * 100}%`,
        top: `${(y / size.height) * 100}%`,
        width: `${(width / size.width) * 100}%`,
        height: `${(height / size.height) * 100}%`,
    };
}

function describe(element: CanvasElement): string {
    return `${elementLabel(element)}. Enter edits it, arrow keys move it, Delete removes it.`;
}

/** Where a selected item travels while presenting, and where it ends. */
function MotionGuide({
    element,
    size,
}: {
    element: CanvasElement;
    size: SlideSize;
}) {
    const { path, x, y } = element.motion!;
    const centerX = element.x + element.width / 2;
    const centerY = element.y + element.height / 2;
    const points = motionPoints(path, x, y)
        .map(([pointX, pointY]) => `${centerX + pointX},${centerY + pointY}`)
        .join(' ');

    return (
        <>
            <svg
                aria-hidden="true"
                viewBox={`0 0 ${size.width} ${size.height}`}
                className="pointer-events-none absolute inset-0 size-full overflow-visible"
            >
                <polyline
                    points={points}
                    fill="none"
                    stroke="#1f9d55"
                    strokeWidth={3}
                    strokeDasharray="8 6"
                />
                <circle
                    cx={centerX + x}
                    cy={centerY + y}
                    r={7}
                    fill="#d64545"
                />
            </svg>
            <div
                className="pointer-events-none absolute border-2 border-dashed border-[#d64545]/70"
                style={place(
                    { ...element, x: element.x + x, y: element.y + y },
                    size,
                )}
            />
        </>
    );
}

/** Transparent handles on top of the drawn slide for moving and resizing. */
export function CanvasStage({
    elements,
    selectedIds,
    editingId,
    isPainting = false,
    onSelect,
    onEdit,
    onChange,
    onAdd,
}: Props) {
    const stageRef = useRef<HTMLDivElement>(null);
    const size = useSlideSize();
    const { width: slideWidth, height: slideHeight } = size;
    const drag = useRef<Drag | null>(null);
    const [guides, setGuides] = useState<Guides>({ x: null, y: null });
    const [lasso, setLasso] = useState<Lasso | null>(null);
    const [link, setLink] = useState<Link | null>(null);
    const selected = elements.filter(({ id }) => selectedIds.includes(id));

    function startDrag(
        event: PointerEvent<Element>,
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
        const moving = (
            wasSelected
                ? selected
                : withGroups(
                      elements,
                      isAdding ? [...selected, element] : [element],
                  )
        ).filter(({ locked }) => !locked);

        if (element.locked || moving.length === 0) {
            onSelect([element.id]);

            return;
        }
        drag.current = {
            mode,
            startX: event.clientX,
            startY: event.clientY,
            scale: stageRef.current.clientWidth / slideWidth,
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

    function continueDrag(event: PointerEvent<Element>) {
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

        if (mode === 'connect' || mode === 'from' || mode === 'to') {
            followLink(event, original, mode);

            return;
        }

        if (mode === 'rotate') {
            rotateTo(event, original);

            return;
        }

        const others = elements.filter(
            (other) =>
                !other.hidden && !moving.some(({ id }) => id === other.id),
        );
        // Alt places freely, without snapping to other items.
        const targetsX = event.altKey
            ? []
            : [
                  0,
                  slideWidth / 2,
                  slideWidth,
                  ...others.flatMap((other) => [
                      other.x,
                      other.x + other.width / 2,
                      other.x + other.width,
                  ]),
              ];
        const targetsY = event.altKey
            ? []
            : [
                  0,
                  slideHeight / 2,
                  slideHeight,
                  ...others.flatMap((other) => [
                      other.y,
                      other.y + other.height / 2,
                      other.y + other.height,
                  ]),
              ];

        if (mode !== 'move') {
            const keepsRatio =
                event.shiftKey ||
                original.type === 'icon' ||
                original.type === 'pictogram' ||
                (original.type === 'image' &&
                    (original.fit !== 'cover' || original.crop !== undefined));
            const resized = resize(original, mode, deltaX, deltaY, keepsRatio);

            if (original.rotation || keepsRatio) {
                setGuides({ x: null, y: null });
                onChange([resized]);

                return;
            }

            onChange([snapEdges(resized, mode, targetsX, targetsY)]);

            return;
        }

        const group = bounds(moving);
        const x = snap(group.x + deltaX, group.width, targetsX);
        const y = snap(group.y + deltaY, group.height, targetsY);

        setGuides({ x: x.guide, y: y.guide });
        onChange(moveAll(moving, x.start - group.x, y.start - group.y, size));
    }

    /** Move the edges that a handle drags onto nearby lines. */
    function snapEdges(
        element: CanvasElement,
        handle: Handle,
        targetsX: number[],
        targetsY: number[],
    ): CanvasElement {
        const snapped = { ...element };
        const guide: Guides = { x: null, y: null };

        if (handle.x !== 0) {
            const edge = handle.x === 1 ? element.x + element.width : element.x;
            const { start, guide: line } = snap(edge, 0, targetsX, [0]);

            if (line !== null) {
                guide.x = line;

                if (handle.x === 1) {
                    snapped.width = Math.max(MIN_SIZE, start - element.x);
                } else {
                    snapped.width = Math.max(
                        MIN_SIZE,
                        element.x + element.width - start,
                    );
                    snapped.x = element.x + element.width - snapped.width;
                }
            }
        }

        if (handle.y !== 0) {
            const edge =
                handle.y === 1 ? element.y + element.height : element.y;
            const { start, guide: line } = snap(edge, 0, targetsY, [0]);

            if (line !== null) {
                guide.y = line;

                if (handle.y === 1) {
                    snapped.height = Math.max(MIN_SIZE, start - element.y);
                } else {
                    snapped.height = Math.max(
                        MIN_SIZE,
                        element.y + element.height - start,
                    );
                    snapped.y = element.y + element.height - snapped.height;
                }
            }
        }

        setGuides(guide);

        return snapped;
    }

    function rotateTo(event: PointerEvent<Element>, original: CanvasElement) {
        const box = stageRef.current!.getBoundingClientRect();
        const scale = box.width / slideWidth;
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

    /** The item, or the row of a database table, under a point. */
    function hitTest(
        x: number,
        y: number,
        skip: string[],
    ): ConnectorEnd | null {
        const found = elements.findLast(
            (element) =>
                !isDiagramLine(element) &&
                !element.hidden &&
                !skip.includes(element.id) &&
                x >= element.x &&
                x <= element.x + element.width &&
                y >= element.y &&
                y <= element.y + element.height,
        );

        if (!found) {
            return null;
        }

        const columns = found.dbTable?.columns ?? [];
        const row = columns.findIndex(
            (_, index) =>
                Math.abs(y - rowMiddle(found, index)) <=
                (dbRowTop(found, 1) - dbRowTop(found, 0)) / 2,
        );

        return {
            id: found.id,
            column: row >= 0 ? columns[row].id : undefined,
            x,
            y,
        };
    }

    function startLink(
        event: PointerEvent<Element>,
        element: CanvasElement,
        from: ConnectorEnd,
        way?: Way,
    ) {
        if (event.button !== 0 || !stageRef.current) {
            return;
        }

        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = { x: from.x, y: from.y };
        drag.current = {
            mode: 'connect',
            startX: event.clientX,
            startY: event.clientY,
            scale: stageRef.current.clientWidth / slideWidth,
            original: element,
            moving: [],
            wasSelected: true,
            isAdding: false,
            hasMoved: false,
        };
        setLink({ from, way, start, end: start, target: null, isNew: true });
    }

    /** Follow the pointer while drawing a connector or moving one of its ends. */
    function followLink(
        event: PointerEvent<Element>,
        original: CanvasElement,
        mode: 'connect' | 'from' | 'to',
    ) {
        const point = pointOnSlide(event);
        const skip =
            mode === 'connect'
                ? [original.id]
                : [
                      original.id,
                      (mode === 'from'
                          ? original.connector?.to.id
                          : original.connector?.from.id) ?? '',
                  ];
        const target = hitTest(point.x, point.y, skip);

        if (mode === 'connect') {
            setLink((current) => current && { ...current, end: point, target });

            return;
        }

        setLink({
            from: { x: point.x, y: point.y },
            start: point,
            end: point,
            target,
            isNew: false,
        });
        onChange([
            {
                ...original,
                connector: {
                    ...original.connector!,
                    [mode]: target ?? { x: point.x, y: point.y },
                    points: [],
                },
            },
        ]);
    }

    /** Add the connector that was drawn, or a connected copy on a click. */
    function finishLink(current: Drag) {
        const drawn = link;
        setLink(null);

        if (!drawn || !onAdd || current.mode !== 'connect') {
            return;
        }

        const source = current.original;

        if (!current.hasMoved) {
            if (!drawn.way || source.dbTable) {
                return;
            }

            const { x, y } = drawn.way;
            const copy: CanvasElement = {
                ...source,
                id: crypto.randomUUID(),
                x: Math.round(source.x + x * (source.width + 120)),
                y: Math.round(source.y + y * (source.height + 100)),
                text: source.text === undefined ? undefined : '',
                animation: undefined,
                step: undefined,
                motion: undefined,
                exit: undefined,
                group: undefined,
                locked: undefined,
            };
            onAdd([
                copy,
                newConnector(
                    { id: source.id, x: 0, y: 0 },
                    { id: copy.id, x: 0, y: 0 },
                    [...elements, copy],
                ),
            ]);

            return;
        }

        const to = drawn.target ?? { x: drawn.end.x, y: drawn.end.y };

        if (
            !drawn.target &&
            Math.hypot(to.x - drawn.start.x, to.y - drawn.start.y) < 24
        ) {
            return;
        }

        onAdd([newConnector(drawn.from, to, elements)]);
    }

    function endDrag(event: PointerEvent<Element>) {
        const current = drag.current;
        drag.current = null;
        setGuides({ x: null, y: null });

        if (current?.mode === 'connect') {
            if (event.type === 'pointerup') {
                finishLink(current);
            } else {
                setLink(null);
            }

            return;
        }

        if (current?.mode === 'from' || current?.mode === 'to') {
            setLink(null);

            return;
        }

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
            // A click on a selected group picks one item in it.
            if (wasSelected) {
                onSelect([original.id]);
            }
        } else if (
            (wasSelected ||
                original.type === 'text' ||
                original.type === 'image') &&
            !['connector', 'db-table', 'diagram'].includes(original.type)
        ) {
            onEdit(original.id, event.clientX, event.clientY);
        }
    }

    function startLasso(event: PointerEvent<Element>) {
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

    function continueLasso(event: PointerEvent<Element>) {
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
            withGroups(
                elements,
                elements.filter(
                    (element) =>
                        lasso.kept.includes(element.id) ||
                        (!element.locked &&
                            !element.hidden &&
                            overlaps(frame, element)),
                ),
            ).map(({ id }) => id),
        );
    }

    function pointOnSlide(event: PointerEvent<Element>) {
        const box = stageRef.current!.getBoundingClientRect();
        const scale = box.width / slideWidth;

        return {
            x: (event.clientX - box.left) / scale,
            y: (event.clientY - box.top) / scale,
        };
    }

    const dragProps = (element: CanvasElement, mode: Drag['mode']) => ({
        onPointerDown: (event: PointerEvent<Element>) =>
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
                isPainting && '[&_button]:cursor-copy',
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

                if (element.hidden) {
                    return null;
                }

                if (isDiagramLine(element)) {
                    const connector = element.connector!;
                    const line = connectorPath(connector);
                    const ends = [
                        ['from', connector.points[0]],
                        ['to', connector.points.at(-1)],
                    ] as const;

                    return (
                        <div
                            key={element.id}
                            className="pointer-events-none absolute"
                            style={place(element, size)}
                        >
                            <button
                                type="button"
                                data-element={element.id}
                                aria-label={describe(element)}
                                aria-pressed={isSelected}
                                className="pointer-events-none absolute inset-0 outline-none"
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
                            />
                            <svg
                                aria-hidden="true"
                                viewBox={`0 0 ${element.width} ${element.height}`}
                                className="absolute inset-0 size-full overflow-visible"
                            >
                                {isSelected && (
                                    <path
                                        d={line}
                                        fill="none"
                                        stroke="var(--color-cobalt)"
                                        strokeWidth={
                                            (element.outlineWidth ?? 3) + 6
                                        }
                                        strokeOpacity={0.35}
                                        strokeLinejoin="round"
                                    />
                                )}
                                <path
                                    d={line}
                                    fill="none"
                                    stroke="transparent"
                                    strokeWidth={20}
                                    className={cn(
                                        'touch-none',
                                        element.locked
                                            ? 'cursor-default'
                                            : 'cursor-move',
                                    )}
                                    style={{ pointerEvents: 'stroke' }}
                                    {...dragProps(element, 'move')}
                                />
                            </svg>
                            {isSelected &&
                                selected.length === 1 &&
                                !element.locked &&
                                ends.map(
                                    ([end, point]) =>
                                        point && (
                                            <div
                                                key={end}
                                                aria-hidden="true"
                                                data-handle={end}
                                                title="Drag onto an item to stick this end to it"
                                                className={cn(
                                                    'pointer-events-auto absolute size-3.5 -translate-1/2 cursor-crosshair touch-none rounded-full border-2 border-white shadow select-none pointer-coarse:size-5',
                                                    connector[end].id
                                                        ? 'bg-cobalt'
                                                        : 'bg-[#e6007a]',
                                                )}
                                                style={{
                                                    left: `${(point[0] / element.width) * 100}%`,
                                                    top: `${(point[1] / element.height) * 100}%`,
                                                }}
                                                {...dragProps(element, end)}
                                            />
                                        ),
                                )}
                        </div>
                    );
                }

                const canConnect =
                    onAdd !== undefined &&
                    isSelected &&
                    selected.length === 1 &&
                    !isEditing &&
                    !element.locked &&
                    element.type !== 'diagram';
                const linkProps = (from: ConnectorEnd, way?: Way) => ({
                    onPointerDown: (event: PointerEvent<Element>) =>
                        startLink(event, element, from, way),
                    onPointerMove: continueDrag,
                    onPointerUp: endDrag,
                    onPointerCancel: endDrag,
                });

                return (
                    <div
                        key={element.id}
                        className={cn(
                            'absolute',
                            isEditing || (element.locked && !isSelected)
                                ? 'pointer-events-none'
                                : 'pointer-events-auto',
                        )}
                        style={{
                            ...place(element, size),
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
                                    element.locked &&
                                        'cursor-default outline-dashed',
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
                        {isSelected &&
                            element.locked &&
                            selected.length === 1 && (
                                <span
                                    aria-hidden="true"
                                    className="absolute -top-3 -right-3 flex size-6 items-center justify-center rounded-full bg-cobalt text-xs text-white shadow"
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        className="size-3.5 fill-none stroke-current stroke-[2.5]"
                                    >
                                        <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
                                    </svg>
                                </span>
                            )}
                        {isSelected &&
                            selected.length === 1 &&
                            !isEditing &&
                            !element.locked && (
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
                                                          : handle.x ===
                                                              handle.y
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
                        {canConnect &&
                            !element.dbTable &&
                            ways.map((way) => (
                                <div
                                    key={`${way.x} ${way.y}`}
                                    aria-hidden="true"
                                    data-handle="connect"
                                    title="Drag to another item to connect them. Click to add a connected copy."
                                    className="absolute flex size-5 -translate-1/2 cursor-crosshair touch-none items-center justify-center text-cobalt opacity-70 select-none hover:opacity-100 pointer-coarse:size-7"
                                    style={{
                                        left: `calc(${(way.x + 1) * 50}% + ${way.x * 22}px)`,
                                        // Above, it stays clear of the handle that rotates.
                                        top: `calc(${(way.y + 1) * 50}% + ${way.y * (way.y < 0 ? 52 : 22)}px)`,
                                        rotate: `${Math.atan2(way.y, way.x)}rad`,
                                    }}
                                    {...linkProps(
                                        {
                                            id: element.id,
                                            x:
                                                element.x +
                                                ((way.x + 1) * element.width) /
                                                    2,
                                            y:
                                                element.y +
                                                ((way.y + 1) * element.height) /
                                                    2,
                                        },
                                        way,
                                    )}
                                >
                                    <svg
                                        viewBox="0 0 20 20"
                                        className="size-full fill-current"
                                    >
                                        <path d="M2 7h9V2l8 8-8 8v-5H2z" />
                                    </svg>
                                </div>
                            ))}
                        {canConnect &&
                            element.dbTable?.columns.map((column, row) =>
                                [-1, 1].map((side) => (
                                    <div
                                        key={`${column.id} ${side}`}
                                        aria-hidden="true"
                                        data-handle="relation"
                                        title={`Drag to a column of another table to relate ${column.name} to it`}
                                        className="absolute size-3 -translate-1/2 cursor-crosshair touch-none rounded-full border-2 border-white bg-cobalt shadow select-none pointer-coarse:size-5"
                                        style={{
                                            left:
                                                side < 0
                                                    ? '-8px'
                                                    : 'calc(100% + 8px)',
                                            top: `${((rowMiddle(element, row) - element.y) / element.height) * 100}%`,
                                        }}
                                        {...linkProps({
                                            id: element.id,
                                            column: column.id,
                                            x:
                                                side < 0
                                                    ? element.x
                                                    : element.x + element.width,
                                            y: rowMiddle(element, row),
                                        })}
                                    />
                                )),
                            )}
                    </div>
                );
            })}
            {link?.target &&
                (() => {
                    const target = elements.find(
                        ({ id }) => id === link.target!.id,
                    );
                    const row =
                        target?.dbTable?.columns.findIndex(
                            ({ id }) => id === link.target!.column,
                        ) ?? -1;

                    if (!target) {
                        return null;
                    }

                    const height =
                        dbRowTop(target, 1) - dbRowTop(target, 0) || DB_ROW;

                    return (
                        <div
                            className="pointer-events-none absolute rounded outline-3 outline-offset-2 outline-cobalt"
                            style={place(
                                row >= 0
                                    ? {
                                          x: target.x,
                                          y:
                                              rowMiddle(target, row) -
                                              height / 2,
                                          width: target.width,
                                          height,
                                      }
                                    : target,
                                size,
                            )}
                        />
                    );
                })()}
            {link?.isNew && (
                <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${slideWidth} ${slideHeight}`}
                    className="pointer-events-none absolute inset-0 size-full overflow-visible"
                >
                    <line
                        x1={link.start.x}
                        y1={link.start.y}
                        x2={link.end.x}
                        y2={link.end.y}
                        stroke="var(--color-cobalt)"
                        strokeWidth={3}
                        strokeDasharray="8 6"
                    />
                </svg>
            )}
            {selected.length > 1 && (
                <div
                    className="pointer-events-none absolute border border-dashed border-cobalt"
                    style={place(bounds(selected), size)}
                />
            )}
            {selected.length === 1 && selected[0].motion && (
                <MotionGuide element={selected[0]} size={size} />
            )}
            {lasso && (
                <div
                    className="pointer-events-none absolute border border-cobalt bg-cobalt/15"
                    style={place(lasso.frame, size)}
                />
            )}
            {guides.x !== null && (
                <div
                    className="absolute inset-y-0 w-px bg-[#e6007a]"
                    style={{ left: `${(guides.x / slideWidth) * 100}%` }}
                />
            )}
            {guides.y !== null && (
                <div
                    className="absolute inset-x-0 h-px bg-[#e6007a]"
                    style={{ top: `${(guides.y / slideHeight) * 100}%` }}
                />
            )}
        </div>
    );
}
