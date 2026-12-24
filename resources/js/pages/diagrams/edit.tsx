import { Head, Link, router, useHttp } from '@inertiajs/react';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { Button, buttonClass } from '@/components/button';
import { CanvasStage } from '@/components/editor/canvas-stage';
import { Choices } from '@/components/editor/choices';
import { DiagramMenu } from '@/components/editor/diagram-menu';
import { ElementPanel } from '@/components/editor/element-panel';
import { Ribbon } from '@/components/editor/ribbon';
import type { NewElement } from '@/components/editor/ribbon';
import { Icon } from '@/components/icon';
import { SlideView } from '@/components/slide-view';
import type { Point } from '@/components/text-editor';
import { useHistory } from '@/hooks/use-history';
import { SlideSizeContext } from '@/hooks/use-slide-size';
import { moveAll } from '@/lib/arrange';
import { routeConnectors, withNewIds } from '@/lib/connectors';
import { formatText, hasText, resizeText } from '@/lib/rich-text';
import type { TextRange } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import { edit as editPresentation } from '@/routes/presentations';
import { destroy, update } from '@/routes/presentations/diagrams';
import type { CanvasElement, DiagramSnapshot, Slide, Theme } from '@/types';

type Status = 'saved' | 'saving' | 'failed';

const statusLabels: Record<Status, string> = {
    saved: 'Saved',
    saving: 'Saving',
    failed: 'Not saved',
};

const sizes = [
    { value: '1920x1080', label: 'Wide' },
    { value: '2560x1440', label: 'Large' },
    { value: '3840x2160', label: 'Huge' },
    { value: '1920x1920', label: 'Square' },
    { value: '1440x2560', label: 'Tall' },
];

const DELAY = 700;

function isTyping(target: EventTarget | null): boolean {
    return (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable]') !== null
    );
}

/** Store the diagram shortly after the last change, one request at a time. */
function useDiagramAutosave(presentationId: number, diagram: DiagramSnapshot) {
    const http = useHttp<Record<string, never>, null>({});
    const httpRef = useRef(http);
    const latest = useRef(diagram);
    const saved = useRef(diagram);
    const running = useRef<Promise<boolean> | null>(null);
    const [status, setStatus] = useState<Status>('saved');

    useEffect(() => {
        httpRef.current = http;
    });

    const save = useCallback((): Promise<boolean> => {
        async function run(): Promise<boolean> {
            try {
                while (latest.current !== saved.current) {
                    const snapshot = latest.current;
                    setStatus('saving');
                    httpRef.current.transform(
                        () =>
                            ({
                                title:
                                    snapshot.title.trim() || 'Untitled diagram',
                                width: snapshot.width,
                                height: snapshot.height,
                                elements: snapshot.elements,
                            }) as never,
                    );
                    let isStored = false;
                    await httpRef.current.put(
                        update.url({
                            presentation: presentationId,
                            diagram: snapshot.id,
                        }),
                        {
                            onSuccess: () => {
                                isStored = true;
                            },
                        },
                    );

                    if (!isStored) {
                        throw new Error('The diagram was not stored.');
                    }

                    saved.current = snapshot;
                }

                setStatus('saved');

                return true;
            } catch {
                setStatus('failed');

                return false;
            } finally {
                running.current = null;
            }
        }

        running.current ??= run();

        return running.current;
    }, [presentationId]);

    useEffect(() => {
        latest.current = diagram;

        if (diagram === saved.current) {
            return;
        }

        const timer = window.setTimeout(() => void save(), DELAY);

        return () => window.clearTimeout(timer);
    }, [diagram, save]);

    useEffect(() => {
        function warn(event: BeforeUnloadEvent) {
            if (latest.current !== saved.current) {
                event.preventDefault();
            }
        }

        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    return { status, save };
}

/** A canvas larger than a slide, for flowcharts and database schemas. */
export default function DiagramEdit({
    presentation,
    diagram: initial,
}: {
    presentation: { id: number; title: string; theme: Theme };
    diagram: DiagramSnapshot;
}) {
    const {
        value: diagram,
        change,
        undo,
        redo,
        canUndo,
        canRedo,
    } = useHistory<DiagramSnapshot>(() => initial);
    const { status, save } = useDiagramAutosave(presentation.id, diagram);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isEditing, setIsEditing] = useState(false);
    const [editPoint, setEditPoint] = useState<Point | null>(null);
    const [range, setRange] = useState<TextRange | null>(null);
    const [zoom, setZoom] = useState<'fit' | number>('fit');
    const [isDeleting, setIsDeleting] = useState(false);
    const size = { width: diagram.width, height: diagram.height };
    const elements = diagram.elements;
    const selected = elements.filter(({ id }) => selectedIds.includes(id));
    const element = selected.length === 1 ? selected[0] : null;
    const editingId = isEditing && element ? element.id : null;
    const slide: Slide = {
        id: `diagram-${diagram.id}`,
        kind: 'canvas',
        notes: '',
        content: { elements },
    };

    function changeElements(
        update: (current: CanvasElement[]) => CanvasElement[],
        tag: string | null = null,
    ) {
        change(
            (current) => ({
                ...current,
                elements: routeConnectors(update(current.elements)),
            }),
            tag,
        );
    }

    function changeElement(
        id: string,
        changes: Partial<CanvasElement>,
        tag = `${id} ${Object.keys(changes).join()}`,
    ) {
        changeElements(
            (current) =>
                current.map((item) =>
                    item.id === id ? { ...item, ...changes } : item,
                ),
            tag,
        );
    }

    function replaceElements(changed: CanvasElement[], tag: string | null) {
        changeElements(
            (current) =>
                current.map(
                    (item) => changed.find(({ id }) => id === item.id) ?? item,
                ),
            tag,
        );
    }

    function select(ids: string[]) {
        setSelectedIds(ids);
        setIsEditing(false);
        setRange(null);
    }

    function addElements(
        added: (NewElement & { id?: string })[],
    ): CanvasElement[] {
        const items = withNewIds(added).map((item): CanvasElement => ({
            x: Math.round((size.width - item.width) / 2),
            y: Math.round((size.height - item.height) / 2),
            ...item,
        }));
        changeElements((current) => [...current, ...items]);
        select(items.map(({ id }) => id));

        return items;
    }

    function removeSelected() {
        changeElements((current) =>
            current.filter(({ id }) => !selectedIds.includes(id)),
        );
        select([]);
    }

    function formatSelected(
        update: (item: CanvasElement) => CanvasElement,
        name: string,
    ) {
        changeElements(
            (current) =>
                current.map((item) =>
                    selectedIds.includes(item.id) && hasText(item)
                        ? update(item)
                        : item,
                ),
            `${name} ${selectedIds.join()} ${range?.start} ${range?.end}`,
        );
    }

    function restack(place: 'front' | 'back') {
        changeElements((current) => {
            const moved = current.filter(({ id }) => selectedIds.includes(id));
            const others = current.filter(
                ({ id }) => !selectedIds.includes(id),
            );

            return place === 'front'
                ? [...others, ...moved]
                : [...moved, ...others];
        });
    }

    function startEditing(id: string, x: number, y: number) {
        const item = elements.find((other) => other.id === id);

        if (
            item?.type !== 'text' &&
            item?.type !== 'shape' &&
            item?.type !== 'table'
        ) {
            return;
        }

        setEditPoint(x || y ? { x, y } : null);
        setRange(null);
        setIsEditing(true);
    }

    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        const isCommand = event.metaKey || event.ctrlKey;

        if (
            isCommand &&
            event.key.toLowerCase() === 'z' &&
            !isTyping(event.target)
        ) {
            event.preventDefault();

            if (event.shiftKey) {
                redo();
            } else {
                undo();
            }

            return;
        }

        if (
            isCommand &&
            event.key.toLowerCase() === 'y' &&
            !isTyping(event.target)
        ) {
            event.preventDefault();
            redo();

            return;
        }

        if (event.key === 'Escape') {
            if (isEditing) {
                setIsEditing(false);
            } else {
                select([]);
            }

            return;
        }

        if (isTyping(event.target) || selected.length === 0) {
            return;
        }

        if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            removeSelected();

            return;
        }

        if (isCommand && event.key.toLowerCase() === 'd') {
            event.preventDefault();
            addElements(moveAll(selected, 24, 24, size));

            return;
        }

        const steps: Record<string, [number, number]> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
        };
        const step = steps[event.key];

        if (step) {
            event.preventDefault();
            const by = event.shiftKey ? 10 : 1;
            replaceElements(
                moveAll(
                    selected.filter(({ locked }) => !locked),
                    step[0] * by,
                    step[1] * by,
                    size,
                ),
                `nudge ${selectedIds.join()}`,
            );
        }
    });

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => handleKey(event);
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);

    async function leaveTo(url: string) {
        if (await save()) {
            router.visit(url);
        }
    }

    return (
        <SlideSizeContext value={size}>
            <div className="flex min-h-dvh flex-col bg-table text-ink lg:h-dvh">
                <Head title={`${diagram.title} - ${presentation.title}`} />

                <header className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-room px-3 py-2.5 text-white">
                    <Link
                        href={editPresentation(presentation.id)}
                        className={buttonClass('room')}
                        onClick={(event) => {
                            event.preventDefault();
                            void leaveTo(editPresentation.url(presentation.id));
                        }}
                    >
                        <Icon name="left" />
                        <span className="max-sm:hidden">
                            Back to {presentation.title}
                        </span>
                    </Link>
                    <input
                        aria-label="Diagram title"
                        className="min-w-40 flex-1 rounded-md px-2 py-1 font-display text-xl font-bold hover:bg-white/10 focus:bg-white/10 focus:outline-2 focus:outline-lamp"
                        maxLength={200}
                        value={diagram.title}
                        onChange={(event) => {
                            const title = event.target.value;
                            change(
                                (current) => ({ ...current, title }),
                                'title',
                            );
                        }}
                    />
                    <p
                        role="status"
                        className={cn(
                            'text-sm text-white/75',
                            status === 'failed' && 'font-medium text-lamp',
                        )}
                    >
                        {statusLabels[status]}
                    </p>
                    {status === 'failed' && (
                        <Button variant="room" onClick={() => void save()}>
                            Try again
                        </Button>
                    )}
                    <div role="group" aria-label="Zoom" className="flex gap-1">
                        {(['fit', 0.5, 1] as const).map((value) => (
                            <Button
                                key={value}
                                variant="room"
                                aria-pressed={zoom === value}
                                className={cn(
                                    'px-2.5',
                                    zoom === value && 'bg-white/20',
                                )}
                                onClick={() => setZoom(value)}
                            >
                                {value === 'fit'
                                    ? 'Fit'
                                    : `${Math.round(value * 100)}%`}
                            </Button>
                        ))}
                    </div>
                </header>

                <Ribbon
                    presentationId={presentation.id}
                    theme={presentation.theme}
                    insertMode="all"
                    selected={selected}
                    range={range}
                    canUndo={canUndo}
                    canRedo={canRedo}
                    onUndo={undo}
                    onRedo={redo}
                    onInsert={(item) => {
                        const [added] = addElements([item]);
                        setEditPoint(null);
                        setIsEditing(added.type === 'text' && !added.text);
                    }}
                    onFormat={(changes) =>
                        formatSelected(
                            (item) => formatText(item, range, changes),
                            Object.keys(changes).join(),
                        )
                    }
                    onResizeText={(by) =>
                        formatSelected(
                            (item) => resizeText(item, range, by),
                            'resize',
                        )
                    }
                    diagramMenu={
                        <DiagramMenu
                            elements={elements}
                            width={size.width}
                            height={size.height}
                            title="Connectors and database tables"
                            onInsert={addElements}
                        />
                    }
                />

                <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem]">
                    <main
                        className="light-table min-h-0 overflow-auto p-6"
                        onPointerDown={(event) => {
                            if (
                                !(event.target as Element).closest(
                                    '[contenteditable], button',
                                )
                            ) {
                                select([]);
                            }
                        }}
                    >
                        <div
                            className="mx-auto"
                            style={{
                                width:
                                    zoom === 'fit'
                                        ? `min(100%, calc((100dvh - 15rem) * ${size.width / size.height}))`
                                        : size.width * zoom,
                            }}
                        >
                            <SlideView
                                slide={slide}
                                theme={presentation.theme}
                                edit={{
                                    elementId: editingId,
                                    point: editPoint,
                                    onSelect: setRange,
                                    onChange: (changed) =>
                                        changeElement(
                                            changed.id,
                                            changed,
                                            `type ${changed.id}`,
                                        ),
                                }}
                                className="overflow-visible rounded-sm shadow-[0_18px_40px_-20px_rgb(21_32_58/0.7)]"
                            >
                                {elements.length === 0 && (
                                    <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center text-lg text-pretty text-muted">
                                        Add shapes from Shape, or tables from
                                        Diagram. Select a shape and drag a blue
                                        arrow to another to join them.
                                    </p>
                                )}
                                <CanvasStage
                                    elements={elements}
                                    selectedIds={selectedIds}
                                    editingId={editingId}
                                    onSelect={select}
                                    onEdit={startEditing}
                                    onAdd={addElements}
                                    onChange={(changed) =>
                                        replaceElements(
                                            changed,
                                            `drag ${selectedIds.join()}`,
                                        )
                                    }
                                />
                            </SlideView>
                        </div>
                    </main>

                    <aside
                        aria-label="Settings"
                        className="flex min-h-0 flex-col gap-4 overflow-y-auto bg-mount p-4"
                    >
                        {element ? (
                            <ElementPanel
                                key={element.id}
                                presentationId={presentation.id}
                                theme={presentation.theme}
                                element={element}
                                elements={elements}
                                isDiagram
                                onChange={(changes) =>
                                    changeElement(element.id, changes)
                                }
                                onRestack={restack}
                                onDuplicate={() =>
                                    addElements(moveAll(selected, 24, 24, size))
                                }
                                onRemove={removeSelected}
                                isPainting={false}
                                onPaint={() => undefined}
                            />
                        ) : selected.length > 1 ? (
                            <>
                                <h2 className="font-display text-lg font-bold">
                                    {selected.length} items
                                </h2>
                                <Button
                                    variant="secondary"
                                    className="text-danger"
                                    onClick={removeSelected}
                                >
                                    Delete them
                                </Button>
                            </>
                        ) : (
                            <>
                                <h2 className="font-display text-lg font-bold">
                                    Diagram
                                </h2>
                                <p className="text-sm text-pretty text-muted">
                                    Slides that show this diagram update when it
                                    is saved. Place it on a slide from the
                                    Diagram menu of the presentation.
                                </p>
                                <Choices
                                    label="Page size"
                                    value={`${size.width}x${size.height}`}
                                    options={
                                        sizes.some(
                                            ({ value }) =>
                                                value ===
                                                `${size.width}x${size.height}`,
                                        )
                                            ? sizes
                                            : [
                                                  ...sizes,
                                                  {
                                                      value: `${size.width}x${size.height}`,
                                                      label: `${size.width} × ${size.height}`,
                                                  },
                                              ]
                                    }
                                    onChange={(value) => {
                                        const [width, height] = value
                                            .split('x')
                                            .map(Number);
                                        change((current) => ({
                                            ...current,
                                            width,
                                            height,
                                        }));
                                    }}
                                />
                                <Button
                                    variant="secondary"
                                    className="mt-auto text-danger"
                                    onClick={() => {
                                        if (!isDeleting) {
                                            setIsDeleting(true);

                                            return;
                                        }

                                        router.delete(
                                            destroy.url({
                                                presentation: presentation.id,
                                                diagram: diagram.id,
                                            }),
                                        );
                                    }}
                                    onBlur={() => setIsDeleting(false)}
                                >
                                    <Icon name="trash" />
                                    {isDeleting
                                        ? 'Click again to delete it'
                                        : 'Delete diagram'}
                                </Button>
                                {isDeleting && (
                                    <p className="text-sm text-pretty text-muted">
                                        Slides keep their copy of it, but it can
                                        no longer be changed.
                                    </p>
                                )}
                            </>
                        )}
                    </aside>
                </div>
            </div>
        </SlideSizeContext>
    );
}
