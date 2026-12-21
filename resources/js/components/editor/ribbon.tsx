import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/button';
import { ColorPicker } from '@/components/editor/color-picker';
import { FileUpload } from '@/components/editor/file-upload';
import { Menu } from '@/components/editor/menu';
import { focusText } from '@/components/text-editor';
import { Icon } from '@/components/icon';
import type { IconName } from '@/components/icon';
import { hasText, readStyle } from '@/lib/rich-text';
import type { TextRange } from '@/lib/rich-text';
import { shapePath, shapes, slideIcons, isLine } from '@/lib/shapes';
import { colorCss, fonts, youtubeId } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { store as storeImage } from '@/routes/presentations/images';
import { store as storeVideo } from '@/routes/presentations/videos';
import type {
    CanvasElement,
    ChartData,
    FontName,
    ShapeName,
    Theme,
    UploadedImage,
    UploadedVideo,
} from '@/types';

export type NewElement = Omit<CanvasElement, 'id' | 'x' | 'y'> &
    Partial<Pick<CanvasElement, 'x' | 'y'>>;

const chartTypes: { value: ChartData['type']; label: string }[] = [
    { value: 'bar', label: 'Bar chart' },
    { value: 'line', label: 'Line chart' },
    { value: 'pie', label: 'Pie chart' },
];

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

function newShape(shape: ShapeName): NewElement {
    return isLine(shape)
        ? { type: 'shape', shape, width: 400, height: 40, fill: 'ink' }
        : {
              type: 'shape',
              shape,
              width: shape === 'arrow' || shape === 'callout' ? 320 : 240,
              height: shape === 'arrow' || shape === 'callout' ? 180 : 240,
              fill: 'accent',
              color: 'background',
              size: 32,
              align: 'center',
              valign: 'middle',
          };
}

function newChart(type: ChartData['type']): NewElement {
    return {
        type: 'chart',
        width: 760,
        height: 440,
        chart: {
            type,
            labels: ['First', 'Second', 'Third', 'Fourth'],
            series: [{ name: 'Numbers', values: [4, 7, 5, 9] }],
        },
    };
}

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
    canInsert: boolean;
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
};

/** The bar with everything that can be added and how text looks. */
export function Ribbon({
    presentationId,
    theme,
    canInsert,
    selected,
    range,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    onInsert,
    onFormat,
    onResizeText,
}: Props) {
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
                title="Text"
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
            >
                {(close) => (
                    <div className="grid grid-cols-5 gap-1">
                        {shapes.map((shape) => (
                            <button
                                key={shape.value}
                                type="button"
                                title={shape.label}
                                aria-label={shape.label}
                                className="flex size-12 items-center justify-center rounded-md hover:bg-ink/8 focus-visible:outline-2 focus-visible:outline-cobalt"
                                onClick={() => {
                                    onInsert(newShape(shape.value));
                                    close();
                                }}
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox="-2 -2 36 32"
                                    className="h-8 w-9 fill-none stroke-current stroke-2"
                                    strokeLinejoin="round"
                                    strokeLinecap="round"
                                >
                                    <path
                                        d={shapePath(
                                            shape.value,
                                            32,
                                            shape.value === 'callout' ? 22 : 28,
                                        )}
                                    />
                                </svg>
                            </button>
                        ))}
                    </div>
                )}
            </Menu>
            <FileUpload<UploadedImage>
                field="image"
                url={storeImage.url(presentationId)}
                accept="image/jpeg,image/png,image/gif,image/webp"
                label={<MenuLabel icon="picture">Picture</MenuLabel>}
                variant="quiet"
                disabled={!canInsert}
                error="The picture was not uploaded. Use a JPG, PNG, GIF or WebP smaller than 20 MB."
                onUploaded={(image) => onInsert(pictureElement(image))}
            />
            <Menu
                label={<MenuLabel icon="star">Icon</MenuLabel>}
                name="Icon"
                disabled={!canInsert}
            >
                {(close) => (
                    <div className="grid grid-cols-6 gap-1">
                        {Object.entries(slideIcons).map(([name, path]) => (
                            <button
                                key={name}
                                type="button"
                                title={name}
                                aria-label={name}
                                className="flex size-11 items-center justify-center rounded-md hover:bg-ink/8 focus-visible:outline-2 focus-visible:outline-cobalt"
                                onClick={() => {
                                    onInsert({
                                        type: 'icon',
                                        icon: name,
                                        width: 160,
                                        height: 160,
                                        color: 'accent',
                                    });
                                    close();
                                }}
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 24 24"
                                    className="size-7 fill-none stroke-current"
                                    strokeWidth={1.75}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d={path} />
                                </svg>
                            </button>
                        ))}
                    </div>
                )}
            </Menu>
            <Button
                variant="quiet"
                className="px-2.5"
                title="Table"
                disabled={!canInsert}
                onClick={() => onInsert(newTable)}
            >
                <MenuLabel icon="table">Table</MenuLabel>
            </Button>
            <Menu
                label={<MenuLabel icon="chart">Chart</MenuLabel>}
                name="Chart"
                disabled={!canInsert}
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
                label={<MenuLabel icon="video">Video</MenuLabel>}
                name="Video"
                disabled={!canInsert}
            >
                {(close) => (
                    <VideoMenu
                        presentationId={presentationId}
                        onInsert={onInsert}
                        close={close}
                    />
                )}
            </Menu>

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
