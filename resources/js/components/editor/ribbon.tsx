import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { ColorPicker } from '@/components/editor/color-picker';
import { FileUpload } from '@/components/editor/file-upload';
import { IconPicker } from '@/components/editor/icon-picker';
import { Menu } from '@/components/editor/menu';
import { chartTypes } from '@/components/slide-chart';
import { focusText } from '@/components/text-editor';
import { Icon } from '@/components/icon';
import type { IconName } from '@/components/icon';
import { hasText, readStyle } from '@/lib/rich-text';
import type { TextRange } from '@/lib/rich-text';
import {
    isLine,
    isOutlineOnly,
    shapeDetails,
    shapeGroups,
    shapePath,
    shapes,
} from '@/lib/shapes';
import { colorCss, fonts, youtubeId } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { store as storeImage } from '@/routes/presentations/images';
import { store as storeAudio } from '@/routes/presentations/audio';
import { store as storeVideo } from '@/routes/presentations/videos';
import type {
    CanvasElement,
    ChartData,
    FontName,
    ShapeName,
    Theme,
    UploadedAudio,
    UploadedImage,
    UploadedVideo,
} from '@/types';

export type NewElement = Omit<CanvasElement, 'id' | 'x' | 'y'> &
    Partial<Pick<CanvasElement, 'x' | 'y'>>;

/** A starting size that fits on the slide. */
export function pictureElement({
    path,
    width,
    height,
}: UploadedImage): NewElement {
    const scale = Math.min(720 / width, 520 / height, 1);

    return {
        type: 'image',
        width: Math.max(24, Math.round(width * scale)),
        height: Math.max(24, Math.round(height * scale)),
        image: path,
    };
}

/** Starting sizes that suit a shape, as wide and as tall. */
const shapeSizes: Partial<Record<ShapeName, [number, number]>> = {
    arrow: [320, 180],
    'left-arrow': [320, 180],
    'notched-arrow': [320, 180],
    'double-arrow': [360, 160],
    'up-arrow': [180, 300],
    'down-arrow': [180, 300],
    'up-down-arrow': [160, 320],
    step: [320, 140],
    chevron: [280, 160],
    callout: [320, 180],
    'rect-callout': [320, 180],
    'oval-callout': [320, 200],
    note: [240, 220],
    swimlane: [360, 420],
    class: [280, 240],
    package: [300, 220],
    component: [300, 180],
    folder: [260, 200],
    actor: [90, 170],
    'brace-left': [50, 240],
    'brace-right': [50, 240],
    'bracket-left': [40, 240],
    'bracket-right': [40, 240],
    'summing-junction': [140, 140],
    or: [140, 140],
    merge: [200, 160],
    'off-page': [160, 180],
};

function newShape(shape: ShapeName): NewElement {
    if (isLine(shape)) {
        return { type: 'shape', shape, width: 400, height: 40, fill: 'ink' };
    }

    const group = shapes.find(({ value }) => value === shape)?.group;
    const [width, height] =
        shapeSizes[shape] ?? (group === 'Flowchart' ? [260, 150] : [240, 240]);

    if (isOutlineOnly(shape)) {
        return { type: 'shape', shape, width, height, fill: 'ink' };
    }

    // Containers hold their name at the top, above what goes inside.
    const isContainer = shape === 'swimlane' || shape === 'class';

    return {
        type: 'shape',
        shape,
        width,
        height,
        fill: isContainer || shape === 'note' ? 'background' : 'accent',
        outline: isContainer || shape === 'note' ? 'ink' : undefined,
        outlineWidth: isContainer || shape === 'note' ? 3 : undefined,
        color: isContainer || shape === 'note' ? 'ink' : 'background',
        size: isContainer ? 28 : 32,
        align: 'center',
        valign: isContainer ? 'top' : 'middle',
    };
}

/** A small drawing of a shape, at the shape's own proportions. */
function ShapeThumbnail({ shape }: { shape: ShapeName }) {
    const item = newShape(shape);
    const scale = Math.min(32 / item.width, 28 / item.height);
    const [width, height] = isLine(shape)
        ? [32, 28]
        : [item.width * scale, item.height * scale];
    const left = (32 - width) / 2;
    const top = (28 - height) / 2;
    const details = shapeDetails(shape, width, height);

    return (
        <svg
            aria-hidden="true"
            viewBox={`${-2 - left} ${-2 - top} 36 32`}
            className="h-8 w-9 fill-none stroke-current stroke-2"
            strokeLinejoin="round"
            strokeLinecap="round"
        >
            <path d={shapePath(shape, width, height)} />
            {details && <path d={details} strokeWidth={1.25} />}
        </svg>
    );
}

/** All shapes in groups, as in draw.io, with a search. */
function ShapePicker({ onPick }: { onPick: (shape: ShapeName) => void }) {
    const [search, setSearch] = useState('');
    const words = search.trim().toLowerCase();
    const found = shapes.filter(
        ({ label, group }) =>
            !words ||
            label.toLowerCase().includes(words) ||
            group.toLowerCase().includes(words),
    );

    return (
        <div className="flex w-[22rem] flex-col gap-2">
            <input
                type="search"
                aria-label="Search shapes"
                placeholder="Search shapes"
                className="field"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
            />
            <div className="flex max-h-[min(28rem,65dvh)] flex-col gap-2 overflow-y-auto pr-1">
                {shapeGroups.map((group) => {
                    const inGroup = found.filter(
                        (shape) => shape.group === group,
                    );

                    return (
                        inGroup.length > 0 && (
                            <section key={group}>
                                <h3 className="px-1 pb-1 text-xs font-bold tracking-wide text-muted uppercase">
                                    {group}
                                </h3>
                                <div className="grid grid-cols-6 gap-1">
                                    {inGroup.map((shape) => (
                                        <button
                                            key={shape.value}
                                            type="button"
                                            title={shape.label}
                                            aria-label={shape.label}
                                            className="flex size-12 items-center justify-center rounded-md hover:bg-ink/8 focus-visible:outline-2 focus-visible:outline-cobalt"
                                            onClick={() => onPick(shape.value)}
                                        >
                                            <ShapeThumbnail
                                                shape={shape.value}
                                            />
                                        </button>
                                    ))}
                                </div>
                            </section>
                        )
                    );
                })}
                {found.length === 0 && (
                    <p className="p-2 text-sm text-muted">
                        No shape is called that.
                    </p>
                )}
            </div>
        </div>
    );
}

function newChart(type: ChartData['type']): NewElement {
    const samples: Partial<Record<ChartData['type'], ChartData>> = {
        funnel: {
            type,
            labels: ['Visited', 'Signed up', 'Tried it', 'Bought'],
            series: [{ name: 'People', values: [1000, 420, 180, 64] }],
        },
        radar: {
            type,
            labels: ['Speed', 'Price', 'Quality', 'Support', 'Design'],
            series: [
                { name: 'Us', values: [8, 6, 9, 7, 8] },
                { name: 'Others', values: [6, 8, 6, 5, 5] },
            ],
        },
    };

    return {
        type: 'chart',
        width: 760,
        height: 440,
        chart: samples[type] ?? {
            type,
            labels: ['First', 'Second', 'Third', 'Fourth'],
            series: [{ name: 'Numbers', values: [4, 7, 5, 9] }],
        },
    };
}

/** Ready-made items that show numbers at a glance. */
const dataItems: { label: string; item: NewElement }[] = [
    {
        label: 'Key number card',
        item: {
            type: 'kpi',
            width: 340,
            height: 220,
            size: 28,
            kpi: {
                value: '$1.2M',
                label: 'Sales this year',
                change: '+12% on last year',
                trend: 'up',
            },
        },
    },
    {
        label: 'Progress bar',
        item: {
            type: 'progress',
            width: 640,
            height: 90,
            size: 28,
            progress: { value: 65, style: 'bar', label: 'Done' },
        },
    },
    {
        label: 'Progress ring',
        item: {
            type: 'progress',
            width: 260,
            height: 260,
            progress: { value: 72, style: 'ring', label: 'Done' },
        },
    },
    {
        label: 'Progress in steps',
        item: {
            type: 'progress',
            width: 640,
            height: 100,
            size: 28,
            progress: { value: 40, style: 'steps', label: 'Step 4 of 10' },
        },
    },
    {
        label: 'Icon chart',
        item: {
            type: 'pictogram',
            width: 600,
            height: 200,
            pictogram: {
                icon: 'Person',
                total: 10,
                filled: 7,
                label: 'people use it every day',
            },
        },
    },
];

const newPoll: NewElement = {
    type: 'poll',
    width: 960,
    height: 440,
    size: 30,
    poll: {
        question: 'What should we do first?',
        options: ['First idea', 'Second idea', 'Third idea'],
    },
};

const newTable: NewElement = {
    type: 'table',
    width: 800,
    height: 280,
    size: 26,
    hasHeader: true,
    rows: [
        ['Heading', 'Heading', 'Heading'],
        ['', '', ''],
        ['', '', ''],
        ['', '', ''],
    ],
};

function Tool({
    icon,
    label,
    onClick,
    isActive,
    disabled,
}: {
    icon: IconName;
    label: string;
    onClick: () => void;
    isActive?: boolean;
    disabled?: boolean;
}) {
    return (
        <Button
            variant="quiet"
            className={cn('px-2', isActive && 'bg-ink text-white hover:bg-ink')}
            title={label}
            aria-label={label}
            aria-pressed={isActive}
            disabled={disabled}
            onClick={onClick}
        >
            <Icon name={icon} />
        </Button>
    );
}

function MenuLabel({
    icon,
    children,
}: {
    icon: IconName;
    children: ReactNode;
}) {
    return (
        <>
            <Icon name={icon} />
            <span className="max-2xl:sr-only">{children}</span>
        </>
    );
}

function VideoMenu({
    presentationId,
    onInsert,
    close,
}: {
    presentationId: number;
    onInsert: (element: NewElement) => void;
    close: () => void;
}) {
    const [link, setLink] = useState('');
    const id = youtubeId(link);
    const size = { width: 800, height: 450 };

    return (
        <div className="flex w-72 flex-col gap-4">
            <FileUpload<UploadedVideo>
                field="video"
                url={storeVideo.url(presentationId)}
                accept="video/mp4,video/webm"
                label="Upload a video"
                error="The video was not uploaded. Use an MP4 or WebM file smaller than 100 MB."
                onUploaded={({ name }) => {
                    onInsert({ type: 'video', ...size, video: name });
                    close();
                }}
            />
            <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                    event.preventDefault();

                    if (id) {
                        onInsert({ type: 'video', ...size, youtube: id });
                        setLink('');
                        close();
                    }
                }}
            >
                <label className="flex flex-col gap-1.5 font-medium">
                    Or paste a YouTube link
                    <input
                        className="field font-normal"
                        value={link}
                        placeholder="https://youtu.be/…"
                        onChange={(event) => setLink(event.target.value)}
                    />
                </label>
                {link && !id && (
                    <p className="text-danger">
                        This is not a link to a YouTube video.
                    </p>
                )}
                <Button type="submit" variant="secondary" disabled={!id}>
                    Add YouTube video
                </Button>
                <p className="text-muted">
                    YouTube videos need internet while you present.
                </p>
            </form>
        </div>
    );
}

type Props = {
    presentationId: number;
    theme: Theme;
    /**
     * What can be added: everything on a free slide, only what text can
     * hold on a markdown slide, or nothing when there is no slide.
     */
    insertMode: 'all' | 'markdown' | 'none';
    selected: CanvasElement[];
    /** The selected letters, when only those change. */
    range: TextRange | null;
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
    onInsert: (element: NewElement) => void;
    onFormat: (changes: Partial<CanvasElement>) => void;
    onResizeText: (by: number) => void;
    /** Connectors, database tables and big diagrams. */
    diagramMenu?: ReactNode;
};

/** The bar with everything that can be added and how text looks. */
export function Ribbon({
    presentationId,
    theme,
    insertMode,
    selected,
    range,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    onInsert,
    onFormat,
    onResizeText,
    diagramMenu,
}: Props) {
    const canInsert = insertMode === 'all';
    // Markdown can hold pictures, icons and tables, but not the rest.
    const canInsertInText = insertMode !== 'none';
    const onlyOnFreeSlides =
        insertMode === 'markdown'
            ? 'A markdown slide holds text, pictures, icons and tables. Use a blank slide for this.'
            : undefined;
    const texts = selected.filter(hasText);
    const text = texts[0];
    const styles = texts.map((element) => readStyle(element, range));
    const size = styles[0]?.size ?? 40;

    return (
        <div
            role="group"
            aria-label="Add and format"
            // Buttons must not end typing on the slide by taking the focus.
            onMouseDown={(event) => {
                if ((event.target as Element).closest('button')) {
                    event.preventDefault();
                }
            }}
            className="relative flex flex-wrap items-center gap-x-1 gap-y-1 bg-mount px-3 py-1.5 shadow-[0_1px_0_rgb(21_32_58/0.12)]"
        >
            <Tool
                icon="undo"
                label="Undo"
                disabled={!canUndo}
                onClick={onUndo}
            />
            <Tool
                icon="redo"
                label="Redo"
                disabled={!canRedo}
                onClick={onRedo}
            />
            <span className="mx-1 h-6 w-px bg-ink/15" />
            <Button
                variant="quiet"
                className="px-2.5"
                title={onlyOnFreeSlides ?? 'Text'}
                disabled={!canInsert}
                onClick={() =>
                    onInsert({
                        type: 'text',
                        width: 560,
                        height: 60,
                        size: 40,
                        text: '',
                        placeholder: 'Type here',
                    })
                }
            >
                <MenuLabel icon="text">Text</MenuLabel>
            </Button>
            <Menu
                label={<MenuLabel icon="shapes">Shape</MenuLabel>}
                name="Shape"
                disabled={!canInsert}
                title={onlyOnFreeSlides}
            >
                {(close) => (
                    <ShapePicker
                        onPick={(shape) => {
                            onInsert(newShape(shape));
                            close();
                        }}
                    />
                )}
            </Menu>
            {diagramMenu}
            <FileUpload<UploadedImage>
                field="image"
                url={storeImage.url(presentationId)}
                accept="image/jpeg,image/png,image/gif,image/webp"
                label={<MenuLabel icon="picture">Picture</MenuLabel>}
                variant="quiet"
                disabled={!canInsertInText}
                error="The picture was not uploaded. Use a JPG, PNG, GIF or WebP smaller than 20 MB."
                onUploaded={(image) => onInsert(pictureElement(image))}
            />
            <Menu
                label={<MenuLabel icon="star">Icon</MenuLabel>}
                name="Icon"
                disabled={!canInsertInText}
            >
                {(close) => (
                    <IconPicker
                        onPick={(name) => {
                            onInsert({
                                type: 'icon',
                                icon: name,
                                width: 160,
                                height: 160,
                                color: 'accent',
                            });
                            close();
                        }}
                    />
                )}
            </Menu>
            <Button
                variant="quiet"
                className="px-2.5"
                title="Table"
                disabled={!canInsertInText}
                onClick={() => onInsert(newTable)}
            >
                <MenuLabel icon="table">Table</MenuLabel>
            </Button>
            <Menu
                label={<MenuLabel icon="chart">Chart</MenuLabel>}
                name="Chart"
                disabled={!canInsert}
                title={onlyOnFreeSlides}
            >
                {(close) => (
                    <div className="flex flex-col">
                        {chartTypes.map(({ value, label }) => (
                            <Button
                                key={value}
                                variant="quiet"
                                className="justify-start"
                                onClick={() => {
                                    onInsert(newChart(value));
                                    close();
                                }}
                            >
                                {label}
                            </Button>
                        ))}
                    </div>
                )}
            </Menu>
            <Menu
                label={<MenuLabel icon="gauge">Data</MenuLabel>}
                name="Data"
                disabled={!canInsert}
                title={onlyOnFreeSlides}
            >
                {(close) => (
                    <div className="flex flex-col">
                        {dataItems.map(({ label, item }) => (
                            <Button
                                key={label}
                                variant="quiet"
                                className="justify-start"
                                onClick={() => {
                                    onInsert(item);
                                    close();
                                }}
                            >
                                {label}
                            </Button>
                        ))}
                    </div>
                )}
            </Menu>
            <Button
                variant="quiet"
                className="px-2.5"
                title={onlyOnFreeSlides ?? 'Audience poll'}
                disabled={!canInsert}
                onClick={() => onInsert(newPoll)}
            >
                <MenuLabel icon="poll">Poll</MenuLabel>
            </Button>
            <Menu
                label={<MenuLabel icon="video">Video</MenuLabel>}
                name="Video"
                disabled={!canInsert}
                title={onlyOnFreeSlides}
            >
                {(close) => (
                    <VideoMenu
                        presentationId={presentationId}
                        onInsert={onInsert}
                        close={close}
                    />
                )}
            </Menu>
            <FileUpload<UploadedAudio>
                field="audio"
                url={storeAudio.url(presentationId)}
                accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,.mp3,.m4a,.ogg,.wav"
                label={<MenuLabel icon="music">Sound</MenuLabel>}
                variant="quiet"
                disabled={!canInsert}
                title={onlyOnFreeSlides}
                error="The sound was not uploaded. Use an MP3, M4A, OGG or WAV file smaller than 50 MB."
                onUploaded={({ name }) =>
                    onInsert({
                        type: 'audio',
                        width: 420,
                        height: 64,
                        audio: name,
                    })
                }
            />

            {text && (
                <>
                    <span className="mx-1 h-6 w-px bg-ink/15" />
                    <select
                        aria-label="Font"
                        className="field h-9 w-36 py-0"
                        value={styles[0].font}
                        onChange={(event) => {
                            onFormat({ font: event.target.value as FontName });
                            focusText();
                        }}
                    >
                        {fonts.map((font) => (
                            <option key={font.value} value={font.value}>
                                {font.label}
                            </option>
                        ))}
                    </select>
                    <div className="flex items-center rounded-md ring-1 ring-ink/25">
                        <Button
                            variant="quiet"
                            className="px-2"
                            aria-label="Smaller text"
                            title="Smaller text"
                            onClick={() => onResizeText(-4)}
                        >
                            −
                        </Button>
                        <input
                            aria-label="Text size"
                            type="number"
                            min={12}
                            max={300}
                            className="w-10 [appearance:textfield] text-center text-sm outline-cobalt [&::-webkit-inner-spin-button]:hidden"
                            value={size}
                            onChange={(event) => {
                                const value = Number(event.target.value);

                                if (value > 0) {
                                    onFormat({ size: Math.min(value, 300) });
                                }
                            }}
                            onBlur={() => {
                                if (size < 12) {
                                    onFormat({ size: 12 });
                                }
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    focusText();
                                }
                            }}
                        />
                        <Button
                            variant="quiet"
                            className="px-2"
                            aria-label="Larger text"
                            title="Larger text"
                            onClick={() => onResizeText(4)}
                        >
                            +
                        </Button>
                    </div>
                    {(
                        [
                            ['bold', 'Bold', 'B', 'font-bold'],
                            ['italic', 'Italic', 'I', 'font-serif italic'],
                            ['underline', 'Underline', 'U', 'underline'],
                        ] as const
                    ).map(([key, label, letter, style]) => {
                        const isActive = styles.every((item) => item[key]);

                        return (
                            <Button
                                key={key}
                                variant="quiet"
                                className={cn(
                                    'min-w-9 px-2 text-base',
                                    style,
                                    isActive &&
                                        'bg-ink text-white hover:bg-ink',
                                )}
                                title={label}
                                aria-label={label}
                                aria-pressed={isActive}
                                onClick={() => onFormat({ [key]: !isActive })}
                            >
                                {letter}
                            </Button>
                        );
                    })}
                    <Menu
                        name="Text color"
                        label={
                            <span
                                data-theme={theme}
                                className="slide flex flex-col items-center font-sans leading-none"
                                style={{ background: 'none' }}
                            >
                                <span className="text-base font-bold text-ink">
                                    A
                                </span>
                                <span
                                    className="mt-0.5 h-1.5 w-5 rounded-full ring-1 ring-ink/25"
                                    style={{
                                        background: colorCss(
                                            styles[0].color ?? 'ink',
                                        ),
                                    }}
                                />
                            </span>
                        }
                    >
                        {() => (
                            <ColorPicker
                                label="Text color"
                                theme={theme}
                                value={styles[0].color ?? 'ink'}
                                onChange={(color) =>
                                    onFormat({ color: color ?? 'ink' })
                                }
                            />
                        )}
                    </Menu>
                    {(['left', 'center', 'right'] as const).map((align) => (
                        <Tool
                            key={align}
                            icon={`align-${align}`}
                            label={`Align ${align}`}
                            isActive={(text.align ?? 'left') === align}
                            onClick={() => onFormat({ align })}
                        />
                    ))}
                    {texts.every(({ type }) => type !== 'table') && (
                        <>
                            <Tool
                                icon="bullets"
                                label="Bulleted list"
                                isActive={text.list === 'bullet'}
                                onClick={() =>
                                    onFormat({
                                        list:
                                            text.list === 'bullet'
                                                ? undefined
                                                : 'bullet',
                                    })
                                }
                            />
                            <Button
                                variant="quiet"
                                className={cn(
                                    'px-2 text-xs font-bold',
                                    text.list === 'number' &&
                                        'bg-ink text-white hover:bg-ink',
                                )}
                                title="Numbered list"
                                aria-label="Numbered list"
                                aria-pressed={text.list === 'number'}
                                onClick={() =>
                                    onFormat({
                                        list:
                                            text.list === 'number'
                                                ? undefined
                                                : 'number',
                                    })
                                }
                            >
                                1. 2.
                            </Button>
                        </>
                    )}
                </>
            )}
        </div>
    );
}
