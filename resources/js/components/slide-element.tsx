import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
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
import { isLine, shapePath, slideIcons } from '@/lib/shapes';
import { colorCss, fonts, imageUrl, safeLink, textLines } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { show as videoUrl } from '@/routes/presentations/videos';
import type { CanvasElement } from '@/types';

/** Typing directly on the slide. */
export type SlideEdit = {
    elementId: string | null;
    /** Where the item was clicked, or null to start at the end of its text. */
    point: Point | null;
    onChange: (element: CanvasElement) => void;
    onSelect: (range: TextRange | null) => void;
};

/** Which items are visible yet, while presenting. */
export type Visibility = {
    isVisible: (id: string, line: number | null) => boolean;
    isNew: (id: string, line: number | null) => boolean;
};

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
    lineProps?: (index: number) => { className?: string; hidden?: boolean };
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
                        const { className, hidden } = lineProps?.(index) ?? {};

                        return (
                            <div
                                key={index}
                                className={cn(
                                    'relative',
                                    hidden && 'invisible',
                                    className,
                                )}
                                style={{
                                    paddingLeft: list ? LIST_INDENT : undefined,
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
                    element.byLine && visibility
                        ? (line) => ({
                              hidden:
                                  lines[line].trim() !== '' &&
                                  !visibility.isVisible(element.id, line),
                              className: visibility.isNew(element.id, line)
                                  ? `build-${element.animation}`
                                  : undefined,
                          })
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

function Drawing({ element }: { element: CanvasElement }) {
    const { width, height, shape = 'rect' } = element;
    const isStroke = isLine(shape);
    const fill = element.fill === undefined ? 'accent' : element.fill;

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
                strokeWidth={element.outlineWidth ?? (isStroke ? 6 : 4)}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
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
                <img
                    className={cn(
                        'size-full',
                        element.fit === 'cover'
                            ? 'object-cover'
                            : 'object-contain',
                    )}
                    src={imageUrl(element.image)}
                    alt=""
                    draggable={false}
                />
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
    const link = presentationId ? safeLink(element.link) : null;
    const isHidden =
        element.animation &&
        !element.byLine &&
        visibility?.isVisible(element.id, null) === false;
    const isNew =
        element.animation &&
        !element.byLine &&
        visibility?.isNew(element.id, null);
    const content = <ElementContent {...props} />;

    return (
        <div
            className={cn('absolute', isHidden && 'invisible')}
            style={{
                left: element.x,
                top: element.y,
                width: element.width,
                height: element.height,
                color: colorCss(element.color ?? 'ink'),
                transform: element.rotation
                    ? `rotate(${element.rotation}deg)`
                    : undefined,
            }}
        >
            <div
                className={cn(
                    'relative size-full',
                    isNew && `build-${element.animation}`,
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
