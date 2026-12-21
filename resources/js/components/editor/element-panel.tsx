import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { ChartData } from '@/components/editor/chart-data';
import { Choices } from '@/components/editor/choices';
import { ColorPicker } from '@/components/editor/color-picker';
import { FileUpload } from '@/components/editor/file-upload';
import { isLine } from '@/lib/shapes';
import { safeLink } from '@/lib/slides';
import { store as storeImage } from '@/routes/presentations/images';
import type {
    AnimationName,
    CanvasElement,
    Theme,
    UploadedImage,
} from '@/types';

const names: Record<CanvasElement['type'], string> = {
    text: 'Text',
    image: 'Picture',
    shape: 'Shape',
    icon: 'Icon',
    table: 'Table',
    chart: 'Chart',
    video: 'Video',
    box: 'Box',
};

type Props = {
    presentationId: number;
    theme: Theme;
    element: CanvasElement;
    elements: CanvasElement[];
    onChange: (changes: Partial<CanvasElement>) => void;
    onChangeAll: (elements: CanvasElement[]) => void;
    onRestack: (place: 'front' | 'back') => void;
    onDuplicate: () => void;
    onRemove: () => void;
};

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
    onChangeAll,
    onRestack,
    onDuplicate,
    onRemove,
}: Props) {
    const isStroke = element.type === 'shape' && isLine(element.shape);
    const hasText =
        element.type === 'text' || (element.type === 'shape' && !isStroke);
    const animated = elements
        .filter((item) => item.animation)
        .toSorted((a, b) => (a.step ?? 0) - (b.step ?? 0));
    const order = animated.findIndex(({ id }) => id === element.id);
    const canLink = element.type !== 'video' && element.type !== 'table';

    function animate(animation: AnimationName | 'none') {
        onChange(
            animation === 'none'
                ? {
                      animation: undefined,
                      step: undefined,
                      byLine: undefined,
                  }
                : {
                      animation,
                      step:
                          element.step ??
                          Math.max(
                              0,
                              ...animated.map(({ step }) => step ?? 0),
                          ) + 1,
                  },
        );
    }

    function swapOrder(by: -1 | 1) {
        const other = animated[order + by];

        onChangeAll(
            elements.map((item) =>
                item.id === element.id
                    ? { ...item, step: other.step }
                    : item.id === other.id
                      ? { ...item, step: element.step }
                      : item,
            ),
        );
    }

    return (
        <>
            <h2 className="font-display text-lg font-bold">
                {names[element.type]}
            </h2>

            {element.type === 'chart' && element.chart && (
                <ChartData
                    data={element.chart}
                    onChange={(chart) => onChange({ chart })}
                />
            )}

            {element.type === 'table' && (
                <TableActions element={element} onChange={onChange} />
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
                        onUploaded={({ path }) => onChange({ image: path })}
                    />
                    <Choices
                        label="Picture size"
                        value={element.fit ?? 'contain'}
                        options={[
                            { value: 'contain', label: 'Show all of it' },
                            { value: 'cover', label: 'Fill the frame' },
                        ]}
                        onChange={(fit) => onChange({ fit })}
                    />
                </>
            )}

            {element.type === 'icon' && (
                <ColorPicker
                    label="Color"
                    theme={theme}
                    value={element.color ?? 'ink'}
                    onChange={(color) => onChange({ color: color ?? 'ink' })}
                />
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

            <Choices<AnimationName | 'none'>
                label="Appear when you press Next"
                value={element.animation ?? 'none'}
                options={[
                    { value: 'none', label: 'No, show at once' },
                    { value: 'fade', label: 'Fade in' },
                    { value: 'rise', label: 'Rise up' },
                    { value: 'zoom', label: 'Zoom in' },
                ]}
                onChange={animate}
            />
            {element.animation && (
                <div className="flex flex-col gap-2">
                    {element.text?.includes('\n') && (
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="size-4 accent-cobalt"
                                checked={element.byLine ?? false}
                                onChange={(event) =>
                                    onChange({ byLine: event.target.checked })
                                }
                            />
                            One line at a time
                        </label>
                    )}
                    {animated.length > 1 && (
                        <Row>
                            <span className="py-2 text-sm">
                                Appears {order + 1} of {animated.length}
                            </span>
                            <Button
                                variant="secondary"
                                disabled={order === 0}
                                onClick={() => swapOrder(-1)}
                            >
                                Sooner
                            </Button>
                            <Button
                                variant="secondary"
                                disabled={order === animated.length - 1}
                                onClick={() => swapOrder(1)}
                            >
                                Later
                            </Button>
                        </Row>
                    )}
                </div>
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
