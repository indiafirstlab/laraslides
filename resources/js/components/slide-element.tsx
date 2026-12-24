import { createContext, useContext, useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
    ConnectorContent,
    DbTableContent,
    DiagramContent,
} from '@/components/diagram-items';
import { QrCode } from '@/components/qr-code';
import { SlideChart } from '@/components/slide-chart';
import { LIST_INDENT, TextEditor } from '@/components/text-editor';
import type { Point } from '@/components/text-editor';
import {
    cellKey,
    lineMarker,
    readText,
    segmentCss,
    textSegments,
    writeText,
} from '@/lib/rich-text';
import type { RichText, TextRange } from '@/lib/rich-text';
import { motionPoints } from '@/lib/animation';
import type { ItemState } from '@/lib/animation';
import {
    isLine,
    isOutlineOnly,
    shapeDetails,
    shapePath,
    slideIcons,
} from '@/lib/shapes';
import { colorCss, fonts, imageUrl, safeLink, textLines } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { show as audioUrl } from '@/routes/presentations/audio';
import { show as videoUrl } from '@/routes/presentations/videos';
import type { CanvasElement, CropFrame } from '@/types';

/** The votes for each poll on the slide while presenting, by item id. */
export const PollResultsContext = createContext<Record<string, number[]>>({});

/** The link with which the audience joins, set while presenting. */
export const AudienceLinkContext = createContext<string | null>(null);

/** Typing directly on the slide. */
export type SlideEdit = {
    elementId: string | null;
    /** Where the item was clicked, or null to start at the end of its text. */
    point: Point | null;
    onChange: (element: CanvasElement) => void;
    onSelect: (range: TextRange | null) => void;
};

/** Which items are visible yet, and which move, while presenting. */
export type Visibility = {
    stateOf: (id: string, line: number | null) => ItemState;
};

function prefersCalm(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

const easings: Record<string, string> = {
    bounce: 'linear',
    pop: 'cubic-bezier(0.2, 0.8, 0.2, 1.2)',
    drop: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
    default: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
};

/** The CSS animation of an item that comes in or goes away now. */
function effectAnimation(
    element: CanvasElement,
    state: ItemState | undefined,
): Pick<CSSProperties, 'animation'> | undefined {
    if (!state || prefersCalm()) {
        return undefined;
    }

    const parts = [
        state.enter &&
            element.animation && {
                name: `build-${element.animation}`,
                effect: state.enter,
                easing: easings[element.animation] ?? easings.default,
            },
        state.exit &&
            element.exit && {
                name: `exit-${element.exit.name}`,
                effect: state.exit,
                easing: 'cubic-bezier(0.6, 0, 0.8, 0.2)',
            },
    ].flatMap((part) =>
        part
            ? `${part.name} ${part.effect.duration}ms ${part.easing} ${part.effect.at + part.effect.delay}ms both`
            : [],
    );

    return parts.length ? { animation: parts.join(', ') } : undefined;
}

const justify = {
    top: 'flex-start',
    middle: 'safe center',
    bottom: 'safe flex-end',
};

function textStyle(element: CanvasElement): CSSProperties {
    return {
        fontSize: element.size ?? 40,
        fontFamily: fonts.find(({ value }) => value === element.font)?.css,
        fontWeight: element.bold ? 700 : 400,
        fontStyle: element.italic ? 'italic' : undefined,
        textAlign: element.align ?? 'left',
        lineHeight: element.lineHeight ?? 1.25,
        letterSpacing: element.font === 'heading' ? '-0.02em' : undefined,
    };
}

function EditableText({
    label,
    value,
    list,
    isUnderlined = false,
    placeholder,
    focusAt,
    onChange,
    onSelect,
    lineProps,
}: {
    label: string;
    value: RichText;
    list?: CanvasElement['list'];
    isUnderlined?: boolean;
    placeholder?: string;
    focusAt?: Point | 'end';
    /** Set while the text is being typed in. */
    onChange?: (value: RichText) => void;
    onSelect?: (range: { start: number; end: number } | null) => void;
    lineProps?: (index: number) => {
        style?: CSSProperties;
        hidden?: boolean;
    };
}) {
    const lines = value.text.split('\n');

    return (
        <div className="grid w-full grid-cols-[minmax(0,1fr)] wrap-break-word whitespace-pre-wrap *:[grid-area:1/1]">
            {value.text === '' && placeholder && (
                <div className="pointer-events-none opacity-50">
                    {placeholder}
                </div>
            )}
            {onChange && onSelect ? (
                <TextEditor
                    label={label}
                    value={value}
                    list={list}
                    isUnderlined={isUnderlined}
                    focusAt={focusAt}
                    onChange={onChange}
                    onSelect={onSelect}
                />
            ) : (
                <div>
                    {textSegments(value).map((segments, index) => {
                        const marker = lineMarker(list, lines, index);
                        const { style, hidden } = lineProps?.(index) ?? {};

                        return (
                            <div
                                key={index}
                                className={cn(
                                    'relative',
                                    hidden && 'invisible',
                                )}
                                style={{
                                    paddingLeft: list ? LIST_INDENT : undefined,
                                    ...style,
                                }}
                            >
                                {marker && (
                                    <span
                                        className="absolute left-0"
                                        style={{ color: 'var(--slide-accent)' }}
                                    >
                                        {marker}
                                    </span>
                                )}
                                {segments.map((segment, part) => (
                                    <span
                                        key={part}
                                        style={segmentCss(
                                            segment.style,
                                            isUnderlined,
                                        )}
                                    >
                                        {segment.text}
                                    </span>
                                ))}
                                {segments.length === 0 && <br />}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function TextContent({
    element,
    edit,
    visibility,
}: {
    element: CanvasElement;
    edit?: SlideEdit;
    visibility?: Visibility;
}) {
    const boxRef = useRef<HTMLDivElement>(null);
    const isEditing = edit?.elementId === element.id;
    const lines = textLines(element);

    // Grow a text box when the text no longer fits, as PowerPoint does.
    useEffect(() => {
        const box = boxRef.current;

        if (!isEditing || !box || element.type !== 'text') {
            return;
        }

        const needed = Math.ceil(
            (box.firstElementChild as HTMLElement).offsetHeight,
        );

        if (needed > element.height) {
            const extra = needed - element.height;
            const upward =
                element.valign === 'bottom' ? Math.min(extra, element.y) : 0;
            edit?.onChange({
                ...element,
                height: needed,
                y: element.y - upward,
            });
        }
    }, [isEditing, element, edit]);

    if (!isEditing && !element.text && !(edit && element.placeholder)) {
        return null;
    }

    return (
        <div
            ref={boxRef}
            role={element.role === 'heading' ? 'heading' : undefined}
            aria-level={element.role === 'heading' ? 1 : undefined}
            className={cn(
                'absolute inset-0 flex flex-col',
                element.font === 'heading' && 'slide-heading-text',
                element.type === 'shape' && 'p-4',
            )}
            style={{
                ...textStyle(element),
                justifyContent: justify[element.valign ?? 'top'],
            }}
        >
            <EditableText
                label={element.placeholder ?? 'Text'}
                value={readText(element)}
                list={element.list}
                isUnderlined={element.underline}
                placeholder={edit ? element.placeholder : undefined}
                focusAt={edit?.point ?? 'end'}
                onChange={
                    isEditing
                        ? (value) => edit.onChange(writeText(element, value))
                        : undefined
                }
                onSelect={edit?.onSelect}
                lineProps={
                    element.byLine && element.animation && visibility
                        ? (line) => {
                              const state = visibility.stateOf(
                                  element.id,
                                  line,
                              );

                              return {
                                  hidden:
                                      lines[line].trim() !== '' &&
                                      state.isHidden,
                                  style: effectAnimation(element, {
                                      isHidden: false,
                                      enter: state.enter,
                                  }),
                              };
                          }
                        : undefined
                }
            />
        </div>
    );
}

function TableContent({
    element,
    edit,
}: {
    element: CanvasElement;
    edit?: SlideEdit;
}) {
    const rows = element.rows ?? [];
    const isEditing = edit?.elementId === element.id;
    const hasHeader = element.hasHeader ?? false;

    return (
        <table
            className="size-full table-fixed border-collapse"
            style={{ ...textStyle(element), textAlign: undefined }}
        >
            <tbody>
                {rows.map((cells, row) => (
                    <tr
                        key={row}
                        style={
                            hasHeader && row === 0
                                ? {
                                      background: 'var(--slide-accent)',
                                      color: 'var(--slide-on-accent)',
                                      fontWeight: 700,
                                  }
                                : undefined
                        }
                    >
                        {cells.map((_, column) => {
                            const Cell = hasHeader && row === 0 ? 'th' : 'td';
                            const key = cellKey(row, column);

                            return (
                                <Cell
                                    key={column}
                                    className="border-2 border-current/25 px-4 py-2 align-middle font-[inherit]"
                                    style={{
                                        textAlign: element.align ?? 'left',
                                    }}
                                >
                                    <EditableText
                                        label={`Row ${row + 1}, column ${column + 1}`}
                                        value={readText(element, key)}
                                        isUnderlined={element.underline}
                                        focusAt={
                                            edit?.point ??
                                            (key === '0,0' ? 'end' : undefined)
                                        }
                                        onChange={
                                            isEditing
                                                ? (value) =>
                                                      edit.onChange(
                                                          writeText(
                                                              element,
                                                              value,
                                                              key,
                                                          ),
                                                      )
                                                : undefined
                                        }
                                        onSelect={(range) =>
                                            edit?.onSelect(
                                                range && {
                                                    ...range,
                                                    cell: key,
                                                },
                                            )
                                        }
                                    />
                                </Cell>
                            );
                        })}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function Notice({ children }: { children: ReactNode }) {
    return (
        <div className="slide-image-gap flex size-full items-center justify-center p-4 text-center text-[26px]">
            {children}
        </div>
    );
}

function VideoContent({
    element,
    presentationId,
}: {
    element: CanvasElement;
    /** Set while presenting, when the video can be played. */
    presentationId?: number;
}) {
    if (!presentationId) {
        return <Notice>▶ Video</Notice>;
    }

    if (element.youtube) {
        return (
            <iframe
                className="size-full"
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(element.youtube)}?rel=0`}
                title="YouTube video"
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
            />
        );
    }

    return element.video ? (
        <video
            className="size-full bg-black"
            src={videoUrl.url({
                presentation: presentationId,
                video: element.video,
            })}
            controls
            playsInline
            preload="metadata"
        />
    ) : null;
}

function AudioContent({
    element,
    presentationId,
}: {
    element: CanvasElement;
    presentationId?: number;
}) {
    if (!presentationId || !element.audio) {
        return (
            <Notice>
                <span className="flex items-center gap-3">
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-12 shrink-0 fill-none stroke-current"
                        strokeWidth={1.75}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
                    </svg>
                    Sound
                </span>
            </Notice>
        );
    }

    return (
        <audio
            className="size-full"
            src={audioUrl.url({
                presentation: presentationId,
                audio: element.audio,
            })}
            controls
            autoPlay={element.autoplay}
            loop={element.loop}
            preload="auto"
        />
    );
}

/** A picture, of which only the cropped part fills the frame. */
function Picture({ element }: { element: CanvasElement }) {
    const crop: CropFrame | undefined = element.crop;

    if (!crop) {
        return (
            <img
                className={cn(
                    'size-full',
                    element.fit === 'cover' ? 'object-cover' : 'object-contain',
                )}
                src={imageUrl(element.image!)}
                alt=""
                draggable={false}
            />
        );
    }

    return (
        <div className="relative size-full overflow-hidden">
            <img
                className="absolute max-w-none"
                style={{
                    width: `${100 / crop.width}%`,
                    height: `${100 / crop.height}%`,
                    left: `${(-crop.x / crop.width) * 100}%`,
                    top: `${(-crop.y / crop.height) * 100}%`,
                }}
                src={imageUrl(element.image!)}
                alt=""
                draggable={false}
            />
        </div>
    );
}

function ProgressContent({ element }: { element: CanvasElement }) {
    const { value = 0, style = 'bar', label } = element.progress ?? {};
    const share = Math.min(Math.max(value, 0), 100) / 100;
    const fill = colorCss(element.fill ?? 'accent');
    const caption = label
        ? `${label} ${Math.round(value)}%`
        : `${Math.round(value)}%`;

    if (style === 'ring') {
        const radius = 42;
        const length = 2 * Math.PI * radius;

        return (
            <svg
                role="img"
                aria-label={caption}
                viewBox="0 0 100 100"
                className="size-full"
            >
                <circle
                    cx={50}
                    cy={50}
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.15}
                    strokeWidth={10}
                />
                <circle
                    cx={50}
                    cy={50}
                    r={radius}
                    fill="none"
                    stroke={fill}
                    strokeWidth={10}
                    strokeLinecap="round"
                    strokeDasharray={`${length * share} ${length}`}
                    transform="rotate(-90 50 50)"
                />
                <text
                    x={50}
                    y={label ? 52 : 57}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize={label ? 20 : 22}
                    fontWeight={700}
                >
                    {Math.round(value)}%
                </text>
                {label && (
                    <text
                        x={50}
                        y={68}
                        textAnchor="middle"
                        fill="currentColor"
                        fontSize={9}
                        opacity={0.75}
                    >
                        {label}
                    </text>
                )}
            </svg>
        );
    }

    const bar =
        style === 'steps' ? (
            <div className="flex h-full min-h-0 flex-1 gap-[2%]">
                {Array.from({ length: 10 }, (_, index) => (
                    <div
                        key={index}
                        className="flex-1 rounded-[6px]"
                        style={{
                            background:
                                index < Math.round(share * 10)
                                    ? fill
                                    : 'color-mix(in srgb, currentColor 15%, transparent)',
                        }}
                    />
                ))}
            </div>
        ) : (
            <div
                className="relative min-h-0 flex-1 overflow-hidden rounded-full"
                style={{
                    background:
                        'color-mix(in srgb, currentColor 15%, transparent)',
                }}
            >
                <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${share * 100}%`, background: fill }}
                />
            </div>
        );

    return (
        <div
            role="img"
            aria-label={caption}
            className="flex size-full flex-col gap-2"
            style={{ fontSize: element.size ?? 28 }}
        >
            <div className="flex justify-between gap-4 leading-tight">
                <span>{label}</span>
                <span className="font-bold">{Math.round(value)}%</span>
            </div>
            {bar}
        </div>
    );
}

const trendMarks = { up: '▲', down: '▼', flat: '■' };

function KpiContent({ element }: { element: CanvasElement }) {
    const { value = '', label = '', change, trend = 'up' } = element.kpi ?? {};
    const hasFill = element.fill !== undefined && element.fill !== null;

    return (
        <div
            className="flex size-full flex-col justify-center gap-1 overflow-hidden rounded-2xl px-[8%] py-[6%]"
            style={{
                background: hasFill
                    ? colorCss(element.fill!)
                    : 'color-mix(in srgb, currentColor 7%, transparent)',
                fontSize: element.size ?? 28,
                fontFamily: fonts.find(({ value }) => value === element.font)
                    ?.css,
            }}
        >
            <span className="text-[0.8em] leading-tight opacity-80">
                {label}
            </span>
            <span
                className="text-[2.4em] leading-none font-bold tracking-tight"
                style={{ color: hasFill ? undefined : 'var(--slide-accent)' }}
            >
                {value}
            </span>
            {change && (
                <span
                    className="pt-1 text-[0.75em] font-semibold"
                    style={{
                        color: hasFill
                            ? undefined
                            : {
                                  up: '#1f9d55',
                                  down: '#d64545',
                                  flat: 'currentColor',
                              }[trend],
                    }}
                >
                    {trendMarks[trend]} {change}
                </span>
            )}
        </div>
    );
}

function PictogramContent({ element }: { element: CanvasElement }) {
    const {
        icon = 'Person',
        total = 10,
        filled = 0,
        label,
    } = element.pictogram ?? {};
    const count = Math.min(Math.max(Math.round(total), 1), 100);
    const labelHeight = label ? Math.min(element.height * 0.22, 48) : 0;
    const area = {
        width: element.width,
        height: Math.max(element.height - labelHeight, 1),
    };
    // The number of columns that makes the icons as large as possible.
    let columns = 1;
    let best = 0;

    for (let tried = 1; tried <= count; tried++) {
        const rows = Math.ceil(count / tried);
        const size = Math.min(area.width / tried, area.height / rows);

        if (size > best) {
            best = size;
            columns = tried;
        }
    }

    const path = slideIcons[icon] ?? slideIcons.Person;

    return (
        <div
            role="img"
            aria-label={`${filled} of ${count}${label ? ` ${label}` : ''}`}
            className="flex size-full flex-col"
        >
            <div
                className="grid min-h-0 flex-1 place-content-center"
                style={{
                    gridTemplateColumns: `repeat(${columns}, ${best}px)`,
                    gridAutoRows: `${best}px`,
                }}
            >
                {Array.from({ length: count }, (_, index) => (
                    <svg
                        key={index}
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-full fill-none p-[8%]"
                        stroke={
                            index < filled
                                ? colorCss(element.fill ?? 'accent')
                                : 'currentColor'
                        }
                        strokeOpacity={index < filled ? 1 : 0.25}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d={path} />
                    </svg>
                ))}
            </div>
            {label && (
                <div
                    className="text-center leading-tight"
                    style={{ height: labelHeight, fontSize: labelHeight * 0.7 }}
                >
                    <strong>{filled}</strong> of {count} {label}
                </div>
            )}
        </div>
    );
}

function PollContent({ element }: { element: CanvasElement }) {
    const results = useContext(PollResultsContext)[element.id];
    const joinLink = useContext(AudienceLinkContext);
    const { question = '', options = [] } = element.poll ?? {};
    const votes = options.map((_, index) => results?.[index] ?? 0);
    const total = votes.reduce((sum, count) => sum + count, 0);

    return (
        <div
            className="flex size-full gap-[3%]"
            style={{ fontSize: element.size ?? 30 }}
        >
            <div className="flex min-w-0 flex-1 flex-col gap-[3%]">
                <div className="text-[1.15em] leading-tight font-bold">
                    {question}
                </div>
                <ol className="flex min-h-0 flex-1 flex-col justify-around gap-2">
                    {options.map((option, index) => {
                        const share = total ? votes[index] / total : 0;

                        return (
                            <li
                                key={index}
                                className="relative flex min-h-0 flex-1 items-center overflow-hidden rounded-xl px-[3%]"
                                style={{
                                    background:
                                        'color-mix(in srgb, currentColor 8%, transparent)',
                                }}
                            >
                                <span
                                    className="absolute inset-y-0 left-0 transition-[width] duration-500"
                                    style={{
                                        width: `${share * 100}%`,
                                        background: colorCss(
                                            element.fill ?? 'accent',
                                        ),
                                        opacity: 0.35,
                                    }}
                                />
                                <span className="relative flex-1 truncate">
                                    {option}
                                </span>
                                <span className="relative pl-4 font-bold tabular-nums">
                                    {results
                                        ? `${Math.round(share * 100)}%`
                                        : ''}
                                </span>
                            </li>
                        );
                    })}
                </ol>
                <div className="text-[0.7em] opacity-70">
                    {results
                        ? `${total} ${total === 1 ? 'vote' : 'votes'}`
                        : 'The audience votes on their phones while you present'}
                </div>
            </div>
            {joinLink && (
                <div className="flex w-[24%] shrink-0 flex-col items-center justify-center gap-2 text-center text-[0.6em]">
                    <div className="w-full rounded-lg bg-white p-[6%]">
                        <QrCode value={joinLink} label="QR code to vote" />
                    </div>
                    Scan to vote
                </div>
            )}
        </div>
    );
}

function Drawing({ element }: { element: CanvasElement }) {
    const { width, height, shape = 'rect' } = element;
    const isStroke = isLine(shape) || isOutlineOnly(shape);
    const fill = element.fill === undefined ? 'accent' : element.fill;
    const details = shapeDetails(shape, width, height);
    const strokeWidth = element.outlineWidth ?? (isStroke ? 6 : 4);

    return (
        <svg
            aria-hidden="true"
            viewBox={`0 0 ${width} ${height}`}
            className="absolute inset-0 size-full overflow-visible"
        >
            <path
                d={shapePath(shape, width, height)}
                fill={isStroke || !fill ? 'none' : colorCss(fill)}
                stroke={
                    isStroke
                        ? colorCss(fill ?? 'ink')
                        : element.outline && colorCss(element.outline)
                }
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            {details && (
                <path
                    d={details}
                    fill="none"
                    // Without an outline, the lines are a shade of the fill.
                    stroke={
                        element.outline
                            ? colorCss(element.outline)
                            : 'rgb(0 0 0 / 0.3)'
                    }
                    strokeWidth={element.outline ? strokeWidth : 3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            )}
        </svg>
    );
}

function ElementContent({ element, edit, presentationId, visibility }: Props) {
    switch (element.type) {
        case 'text':
            return (
                <TextContent
                    element={element}
                    edit={edit}
                    visibility={visibility}
                />
            );
        case 'shape':
            return (
                <>
                    <Drawing element={element} />
                    <TextContent
                        element={element}
                        edit={edit}
                        visibility={visibility}
                    />
                </>
            );
        case 'box':
            return <div className="size-full bg-current" />;
        case 'icon':
            return (
                <svg
                    role="img"
                    aria-label={element.icon}
                    viewBox="0 0 24 24"
                    className="size-full fill-none stroke-current"
                    strokeWidth={1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <path d={slideIcons[element.icon ?? ''] ?? ''} />
                </svg>
            );
        case 'image':
            return element.image ? (
                <Picture element={element} />
            ) : edit ? (
                <Notice>{element.placeholder ?? 'Add a picture'}</Notice>
            ) : null;
        case 'table':
            return <TableContent element={element} edit={edit} />;
        case 'chart':
            return element.chart ? (
                <SlideChart
                    data={element.chart}
                    width={element.width}
                    height={element.height}
                />
            ) : null;
        case 'video':
            return (
                <VideoContent
                    element={element}
                    presentationId={presentationId}
                />
            );
        case 'audio':
            return (
                <AudioContent
                    element={element}
                    presentationId={presentationId}
                />
            );
        case 'progress':
            return <ProgressContent element={element} />;
        case 'kpi':
            return <KpiContent element={element} />;
        case 'pictogram':
            return <PictogramContent element={element} />;
        case 'poll':
            return <PollContent element={element} />;
        case 'connector':
            return element.connector ? (
                <ConnectorContent
                    element={element}
                    send={visibility?.stateOf(element.id, null).send}
                />
            ) : null;
        case 'db-table':
            return element.dbTable ? (
                <DbTableContent element={element} />
            ) : null;
        case 'diagram':
            return element.diagram ? (
                <DiagramContent
                    element={element}
                    renderItem={(item) => <SlideElement element={item} />}
                />
            ) : null;
    }
}

type Props = {
    element: CanvasElement;
    edit?: SlideEdit;
    /** Set while presenting: makes links and videos work. */
    presentationId?: number;
    visibility?: Visibility;
};

export function SlideElement(props: Props) {
    const { element, presentationId, visibility } = props;
    const frameRef = useRef<HTMLDivElement>(null);
    const link = presentationId ? safeLink(element.link) : null;
    const state = visibility?.stateOf(element.id, null);
    const motion = element.motion && state?.motion ? element.motion : null;
    const isMoving = state?.motion?.isPlaying ?? false;
    const content = <ElementContent {...props} />;

    useEffect(() => {
        const frame = frameRef.current;

        if (!frame || !motion || !isMoving || !state?.motion) {
            return;
        }

        const animation = frame.animate(
            motionPoints(motion.path, motion.x, motion.y).map(([x, y]) => ({
                translate: `${x}px ${y}px`,
            })),
            {
                duration: prefersCalm() ? 0 : state.motion.duration,
                delay: prefersCalm() ? 0 : state.motion.at + state.motion.delay,
                easing: 'ease-in-out',
                fill: 'both',
            },
        );

        return () => animation.cancel();
        // Only a new step starts the movement again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isMoving, motion?.path, motion?.x, motion?.y]);

    // A hidden sound still plays, in the background.
    if (element.hidden && !(element.type === 'audio' && presentationId)) {
        return null;
    }

    const isGone =
        element.hidden ||
        state?.isHidden ||
        // Without motion, an item that went away is not shown at all.
        (state?.exit !== undefined && prefersCalm());

    return (
        <div
            ref={frameRef}
            className={cn('absolute', isGone && 'invisible')}
            style={{
                left: element.x,
                top: element.y,
                width: element.width,
                height: element.height,
                color: colorCss(element.color ?? 'ink'),
                transform: element.rotation
                    ? `rotate(${element.rotation}deg)`
                    : undefined,
                translate: motion ? `${motion.x}px ${motion.y}px` : undefined,
            }}
        >
            <div
                className="relative size-full"
                style={effectAnimation(
                    element,
                    element.byLine && state
                        ? { ...state, enter: undefined }
                        : state,
                )}
            >
                {link ? (
                    <a
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                        className="block size-full"
                    >
                        {content}
                    </a>
                ) : (
                    content
                )}
            </div>
        </div>
    );
}
