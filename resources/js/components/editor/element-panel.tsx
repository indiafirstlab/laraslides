import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { IconPicker } from '@/components/editor/icon-picker';
import { AnimationPanel } from '@/components/editor/animation-panel';
import { ChartData } from '@/components/editor/chart-data';
import { CropDialog } from '@/components/editor/crop-dialog';
import {
    AudioPanel,
    KpiPanel,
    PictogramPanel,
    PollPanel,
    ProgressPanel,
} from '@/components/editor/data-panels';
import { Choices } from '@/components/editor/choices';
import {
    ConnectorPanel,
    DbTablePanel,
} from '@/components/editor/diagram-panels';
import { ColorPicker } from '@/components/editor/color-picker';
import { FileUpload } from '@/components/editor/file-upload';
import { Icon } from '@/components/icon';
import { useSlideSize } from '@/hooks/use-slide-size';
import { alignToSlide } from '@/lib/arrange';
import { diagramItems } from '@/lib/connectors';
import { scaleText } from '@/lib/rich-text';
import type { Edge } from '@/lib/arrange';
import { isLine, isOutlineOnly } from '@/lib/shapes';
import { cn } from '@/lib/utils';
import { elementNames, safeLink } from '@/lib/slides';
import { store as storeImage } from '@/routes/presentations/images';
import type { CanvasElement, Theme, UploadedImage } from '@/types';

type Props = {
    presentationId: number;
    theme: Theme;
    element: CanvasElement;
    elements: CanvasElement[];
    onChange: (changes: Partial<CanvasElement>) => void;
    onRestack: (place: 'front' | 'back') => void;
    onDuplicate: () => void;
    onRemove: () => void;
    isPainting: boolean;
    /** Copy how this item looks, to give it to the next item clicked. */
    onPaint: () => void;
    /** Put other items in the place of this one. */
    onReplace?: (items: CanvasElement[]) => void;
    /** Open a placed big diagram in its own editor. */
    onEditDiagram?: (id: number) => void;
    /** Inside a big diagram, which has no animations or links. */
    isDiagram?: boolean;
};

const slideEdges: { value: Edge; label: string }[] = [
    { value: 'left', label: 'Left' },
    { value: 'center', label: 'Center' },
    { value: 'right', label: 'Right' },
    { value: 'top', label: 'Top' },
    { value: 'middle', label: 'Middle' },
    { value: 'bottom', label: 'Bottom' },
];

function Row({ children }: { children: ReactNode }) {
    return <div className="flex flex-wrap gap-1.5">{children}</div>;
}

function TableActions({
    element,
    onChange,
}: Pick<Props, 'element' | 'onChange'>) {
    const rows = element.rows ?? [];
    const columns = rows[0]?.length ?? 0;
    const rowHeight = element.height / Math.max(rows.length, 1);

    return (
        <>
            <p className="text-sm text-muted">
                Click a cell on the slide to type in it.
            </p>
            <Row>
                <Button
                    variant="secondary"
                    disabled={rows.length >= 20}
                    onClick={() =>
                        onChange({
                            rows: [
                                ...rows,
                                Array.from({ length: columns }, () => ''),
                            ],
                            height: Math.round(element.height + rowHeight),
                        })
                    }
                >
                    Add row
                </Button>
                <Button
                    variant="secondary"
                    disabled={rows.length <= 1}
                    onClick={() =>
                        onChange({
                            rows: rows.slice(0, -1),
                            height: Math.round(element.height - rowHeight),
                        })
                    }
                >
                    Remove last row
                </Button>
                <Button
                    variant="secondary"
                    disabled={columns >= 10}
                    onClick={() =>
                        onChange({ rows: rows.map((cells) => [...cells, '']) })
                    }
                >
                    Add column
                </Button>
                <Button
                    variant="secondary"
                    disabled={columns <= 1}
                    onClick={() =>
                        onChange({
                            rows: rows.map((cells) => cells.slice(0, -1)),
                        })
                    }
                >
                    Remove last column
                </Button>
            </Row>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    className="size-4 accent-cobalt"
                    checked={element.hasHeader ?? false}
                    onChange={(event) =>
                        onChange({ hasHeader: event.target.checked })
                    }
                />
                Colored heading row
            </label>
        </>
    );
}

/** Everything about the selected item that is not in the bar on top. */
export function ElementPanel({
    presentationId,
    theme,
    element,
    elements,
    onChange,
    onRestack,
    onDuplicate,
    onRemove,
    isPainting,
    onPaint,
    onReplace,
    onEditDiagram,
    isDiagram = false,
}: Props) {
    const size = useSlideSize();
    const isStroke =
        element.type === 'shape' &&
        (isLine(element.shape) || isOutlineOnly(element.shape));
    const hasText =
        element.type === 'text' || (element.type === 'shape' && !isStroke);
    const canLink =
        !isDiagram &&
        element.type !== 'connector' &&
        element.type !== 'video' &&
        element.type !== 'table' &&
        element.type !== 'audio' &&
        element.type !== 'poll';

    return (
        <>
            <h2 className="font-display text-lg font-bold">
                {elementNames[element.type]}
            </h2>

            {element.type === 'chart' && element.chart && (
                <ChartData
                    data={element.chart}
                    onChange={(chart) => onChange({ chart })}
                />
            )}

            {element.type === 'progress' && (
                <ProgressPanel
                    theme={theme}
                    element={element}
                    onChange={onChange}
                />
            )}
            {element.type === 'kpi' && (
                <KpiPanel theme={theme} element={element} onChange={onChange} />
            )}
            {element.type === 'pictogram' && (
                <PictogramPanel
                    theme={theme}
                    element={element}
                    onChange={onChange}
                />
            )}
            {element.type === 'poll' && (
                <PollPanel
                    theme={theme}
                    element={element}
                    onChange={onChange}
                />
            )}
            {['progress', 'kpi', 'poll'].includes(element.type) &&
                element.progress?.style !== 'ring' && (
                    <label className="flex flex-col gap-1.5 text-sm font-medium">
                        Text size: {element.size ?? 28}
                        <input
                            type="range"
                            className="accent-cobalt"
                            min={14}
                            max={72}
                            value={element.size ?? 28}
                            onChange={(event) =>
                                onChange({ size: Number(event.target.value) })
                            }
                        />
                    </label>
                )}
            {element.type === 'audio' && (
                <AudioPanel
                    theme={theme}
                    element={element}
                    onChange={onChange}
                />
            )}

            {element.type === 'table' && (
                <TableActions element={element} onChange={onChange} />
            )}

            {element.type === 'connector' && element.connector && (
                <ConnectorPanel
                    theme={theme}
                    element={element}
                    elements={elements}
                    onChange={onChange}
                />
            )}
            {element.type === 'db-table' && element.dbTable && (
                <DbTablePanel
                    theme={theme}
                    element={element}
                    elements={elements}
                    onChange={onChange}
                />
            )}
            {element.type === 'diagram' && element.diagram && (
                <>
                    <p className="text-sm text-pretty text-muted">
                        A copy of <b>{element.diagram.title}</b>. It updates
                        when you change the diagram.
                    </p>
                    <Row>
                        {onEditDiagram && (
                            <Button
                                variant="secondary"
                                onClick={() =>
                                    onEditDiagram(element.diagram!.id)
                                }
                            >
                                <Icon name="diagram" />
                                Edit diagram
                            </Button>
                        )}
                        {onReplace && (
                            <Button
                                variant="secondary"
                                title="Turn it into items on this slide, to change or animate them one by one. It then no longer updates."
                                onClick={() =>
                                    onReplace(diagramItems(element, scaleText))
                                }
                            >
                                Break apart
                            </Button>
                        )}
                    </Row>
                </>
            )}

            {element.type === 'image' && (
                <>
                    <FileUpload<UploadedImage>
                        field="image"
                        url={storeImage.url(presentationId)}
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        label={
                            element.image ? 'Replace picture' : 'Choose picture'
                        }
                        error="The picture was not uploaded. Use a JPG, PNG, GIF or WebP smaller than 20 MB."
                        onUploaded={({ path }) =>
                            onChange({ image: path, crop: undefined })
                        }
                    />
                    <CropDialog
                        key={`${element.image} ${JSON.stringify(element.crop)}`}
                        element={element}
                        onChange={onChange}
                    />
                    {!element.crop && (
                        <Choices
                            label="Picture size"
                            value={element.fit ?? 'contain'}
                            options={[
                                { value: 'contain', label: 'Show all of it' },
                                { value: 'cover', label: 'Fill the frame' },
                            ]}
                            onChange={(fit) => onChange({ fit })}
                        />
                    )}
                </>
            )}

            {element.type === 'icon' && (
                <>
                    <ColorPicker
                        label="Color"
                        theme={theme}
                        value={element.color ?? 'ink'}
                        onChange={(color) =>
                            onChange({ color: color ?? 'ink' })
                        }
                    />
                    <fieldset>
                        <legend className="mb-1.5 text-sm font-medium">
                            Icon
                        </legend>
                        <IconPicker
                            compact
                            value={element.icon}
                            onPick={(icon) => onChange({ icon })}
                        />
                    </fieldset>
                </>
            )}

            {element.type === 'shape' && (
                <>
                    <ColorPicker
                        label={isStroke ? 'Line color' : 'Fill'}
                        theme={theme}
                        value={
                            element.fill === undefined ? 'accent' : element.fill
                        }
                        none={isStroke ? undefined : 'None'}
                        onChange={(fill) => onChange({ fill })}
                    />
                    {!isStroke && (
                        <ColorPicker
                            label="Outline"
                            theme={theme}
                            value={element.outline}
                            none="None"
                            onChange={(outline) =>
                                onChange({ outline: outline ?? undefined })
                            }
                        />
                    )}
                    {(isStroke || element.outline) && (
                        <Choices
                            label="Line thickness"
                            value={String(
                                element.outlineWidth ?? (isStroke ? 6 : 4),
                            )}
                            options={[
                                { value: '2', label: 'Thin' },
                                {
                                    value: isStroke ? '6' : '4',
                                    label: 'Normal',
                                },
                                { value: '12', label: 'Thick' },
                            ]}
                            onChange={(width) =>
                                onChange({ outlineWidth: Number(width) })
                            }
                        />
                    )}
                </>
            )}

            {hasText && (
                <>
                    <p className="text-sm text-pretty text-muted">
                        Select words to format only those. With nothing
                        selected, the bar on top changes all of the text.
                    </p>
                    <Choices
                        label="Text position"
                        value={element.valign ?? 'top'}
                        options={[
                            { value: 'top', label: 'Top' },
                            { value: 'middle', label: 'Middle' },
                            { value: 'bottom', label: 'Bottom' },
                        ]}
                        onChange={(valign) => onChange({ valign })}
                    />
                    <label className="flex flex-col gap-1.5 text-sm font-medium">
                        Line spacing: {element.lineHeight ?? 1.25}
                        <input
                            type="range"
                            className="accent-cobalt"
                            min={0.9}
                            max={2.5}
                            step={0.05}
                            value={element.lineHeight ?? 1.25}
                            onChange={(event) =>
                                onChange({
                                    lineHeight: Number(event.target.value),
                                })
                            }
                        />
                    </label>
                </>
            )}

            {!isDiagram && (
                <AnimationPanel
                    element={element}
                    elements={elements}
                    onChange={onChange}
                />
            )}

            {canLink && (
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Open a website when clicked
                    <input
                        className="field font-normal"
                        inputMode="url"
                        placeholder="www.example.com"
                        value={element.link ?? ''}
                        onChange={(event) =>
                            onChange({ link: event.target.value || undefined })
                        }
                    />
                    {element.link && !safeLink(element.link) && (
                        <span className="font-normal text-danger">
                            This is not a web address yet.
                        </span>
                    )}
                </label>
            )}

            <fieldset>
                <legend className="mb-1.5 text-sm font-medium">
                    Place on the slide
                </legend>
                <div className="grid grid-cols-3 gap-1.5">
                    {slideEdges.map(({ value, label }) => (
                        <Button
                            key={value}
                            variant="secondary"
                            disabled={element.locked}
                            onClick={() =>
                                onChange(alignToSlide(element, value, size))
                            }
                        >
                            {label}
                        </Button>
                    ))}
                </div>
            </fieldset>

            <Row>
                <Button
                    variant="secondary"
                    aria-pressed={isPainting}
                    className={cn(
                        isPainting && 'bg-ink text-white hover:bg-ink',
                    )}
                    title="Copy this look to another item (Ctrl+Alt+C, then Ctrl+Alt+V)"
                    onClick={onPaint}
                >
                    <Icon name="brush" />
                    {isPainting ? 'Click an item' : 'Copy look'}
                </Button>
                <Button
                    variant="secondary"
                    aria-pressed={element.locked ?? false}
                    onClick={() =>
                        onChange({ locked: element.locked ? undefined : true })
                    }
                >
                    <Icon name={element.locked ? 'lock' : 'unlock'} />
                    {element.locked ? 'Unlock' : 'Lock'}
                </Button>
            </Row>

            <Row>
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
            </Row>
        </>
    );
}
