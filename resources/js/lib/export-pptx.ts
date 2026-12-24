import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import { toEditable } from '@/lib/layouts';
import { INLINE, isIconToken, isSafeUrl, parseBlocks } from '@/lib/markdown';
import { cellKey, readText, textSegments } from '@/lib/rich-text';
import type { RichText } from '@/lib/rich-text';
import { isLine, isOutlineOnly, officeShape, slideIcons } from '@/lib/shapes';
import { fonts, imageUrl, readableOn, safeLink, slideSize } from '@/lib/slides';
import type { SlideSize } from '@/lib/slides';
import { show as audioUrl } from '@/routes/presentations/audio';
import { show as videoUrl } from '@/routes/presentations/videos';
import type {
    CanvasElement,
    Deck,
    ImageContent,
    MarkdownContent,
    Slide,
    FontName,
    SlideColor,
    TextStyle,
    Theme,
    TransitionName,
} from '@/types';

type PptxSlide = ReturnType<PptxGenJS['addSlide']>;
type TextRun = PptxGenJS.TextProps;
type TextOptions = PptxGenJS.TextPropsOptions;

/** Everything a theme defines, as plain values. */
type Look = {
    ink: string;
    accent: string;
    background: string;
    onAccent: string;
    font: string;
    headingFont: string;
    chart: {
        surface: string;
        ink: string;
        muted: string;
        grid: string;
        colors: string[];
    };
};

/** The size of the slides of the deck being exported. */
let page: SlideSize = slideSize();

const inches = (pixels: number) => pixels / 96;
const points = (pixels: number) => Math.round(pixels * 0.75 * 10) / 10;
/** PowerPoint needs all six digits; the built style sheet has #fff. */
const bare = (hex: string) =>
    hex
        .replace('#', '')
        .replace(/^([\da-f])([\da-f])([\da-f])$/i, '$1$1$2$2$3$3')
        .toUpperCase();

/** A common font that PowerPoint has, for the first font of a CSS list. */
function officeFont(css: string): string {
    const family = css.split(',')[0].replace(/["']/g, '').trim();

    return (
        fonts.find(({ label }) => label === family)?.office ??
        (family || 'Arial')
    );
}

/** Read the theme from the style sheet, so that it is defined only once. */
function readLook(theme: Theme): Look {
    const probe = document.createElement('div');
    probe.className = 'slide';
    probe.dataset.theme = theme;
    probe.hidden = true;
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const read = (name: string) => style.getPropertyValue(name).trim();
    const look: Look = {
        ink: read('--slide-ink'),
        accent: read('--slide-accent'),
        background: read('--slide-background'),
        onAccent: read('--slide-background'),
        font: officeFont(read('--slide-font')),
        headingFont: officeFont(read('--slide-heading-font')),
        chart: {
            surface: read('--chart-surface'),
            ink: read('--chart-ink'),
            muted: read('--chart-muted'),
            grid: read('--chart-grid'),
            colors: Array.from({ length: 8 }, (_, index) =>
                bare(read(`--chart-${index + 1}`)),
            ),
        },
    };
    probe.remove();

    return look;
}

/** The same color changes that the slide itself makes for its background. */
function lookOn(slide: Slide, look: Look): Look {
    const { color, image, shade } = slide.content.background ?? {};

    if (image) {
        return shade
            ? { ...look, ink: shade === 'dark' ? '#ffffff' : '#15203a' }
            : look;
    }

    if (color === 'accent') {
        return {
            ...look,
            ink: look.background,
            accent: look.background,
            onAccent: look.accent,
        };
    }

    if (color?.startsWith('#')) {
        const ink = readableOn(color);

        return { ...look, ink, accent: ink, onAccent: color };
    }

    return look;
}

function hex(color: SlideColor, look: Look): string {
    return bare(
        color === 'ink' || color === 'accent' || color === 'background'
            ? look[color]
            : color,
    );
}

async function loadImage(url: string): Promise<HTMLImageElement> {
    const image = new Image();
    image.src = url;
    await image.decode();

    return image;
}

function newCanvas(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));

    return { canvas, context: canvas.getContext('2d')! };
}

type Frame = Pick<CanvasElement, 'x' | 'y' | 'width' | 'height'>;

/** Draw a picture the way it is shown, in a format every PowerPoint reads. */
async function picture(
    url: string,
    frame: Frame,
    fit: 'contain' | 'cover',
): Promise<Frame & { data: string }> {
    const image = await loadImage(url);
    const { naturalWidth, naturalHeight } = image;
    const scale = Math[fit === 'cover' ? 'max' : 'min'](
        frame.width / naturalWidth,
        frame.height / naturalHeight,
    );
    const shown = {
        width: Math.min(frame.width, naturalWidth * scale),
        height: Math.min(frame.height, naturalHeight * scale),
    };
    const source = {
        width: shown.width / scale,
        height: shown.height / scale,
    };
    const density = Math.min(1 / scale, 2);
    const { canvas, context } = newCanvas(
        shown.width * density,
        shown.height * density,
    );
    context.drawImage(
        image,
        (naturalWidth - source.width) / 2,
        (naturalHeight - source.height) / 2,
        source.width,
        source.height,
        0,
        0,
        canvas.width,
        canvas.height,
    );

    return {
        x: frame.x + (frame.width - shown.width) / 2,
        y: frame.y + (frame.height - shown.height) / 2,
        ...shown,
        data: /\.jpe?g$/i.test(url)
            ? canvas.toDataURL('image/jpeg', 0.9)
            : canvas.toDataURL('image/png'),
    };
}

function box({ x, y, width, height }: Frame) {
    return {
        x: inches(x),
        y: inches(y),
        w: inches(width),
        h: inches(height),
    };
}

/** Themes that are more than one flat color. */
function themeBackdrop(theme: Theme, look: Look): string | null {
    if (theme !== 'sunset' && theme !== 'blueprint') {
        return null;
    }

    const { canvas, context } = newCanvas(page.width, page.height);

    if (theme === 'sunset') {
        const angle = (160 * Math.PI) / 180;
        const [x, y] = [Math.sin(angle), -Math.cos(angle)];
        const length =
            (Math.abs(page.width * x) + Math.abs(page.height * y)) / 2;
        const [centerX, centerY] = [page.width / 2, page.height / 2];
        const gradient = context.createLinearGradient(
            centerX - x * length,
            centerY - y * length,
            centerX + x * length,
            centerY + y * length,
        );
        gradient.addColorStop(0, '#35123d');
        gradient.addColorStop(1, '#8a2a45');
        context.fillStyle = gradient;
        context.fillRect(0, 0, page.width, page.height);
    } else {
        context.fillStyle = look.background;
        context.fillRect(0, 0, page.width, page.height);
        context.fillStyle = 'rgb(255 255 255 / 0.1)';

        for (let offset = 0; offset < page.width; offset += 32) {
            context.fillRect(offset, 0, 1, page.height);
            context.fillRect(0, offset, page.width, 1);
        }
    }

    return canvas.toDataURL('image/png');
}

async function addBackground(
    target: PptxSlide,
    slide: Slide,
    theme: Theme,
    look: Look,
) {
    const { color, image, shade } = slide.content.background ?? {};

    if (image) {
        const { data } = await picture(
            imageUrl(image),
            { x: 0, y: 0, width: page.width, height: page.height },
            'cover',
        );
        target.background = { data };

        if (shade) {
            target.addShape('rect', {
                x: 0,
                y: 0,
                w: '100%',
                h: '100%',
                fill: {
                    color: shade === 'dark' ? '000000' : 'FFFFFF',
                    transparency: shade === 'dark' ? 45 : 30,
                },
            });
        }

        return;
    }

    const backdrop = color ? null : themeBackdrop(theme, look);
    target.background = backdrop
        ? { data: backdrop }
        : { color: hex(color ?? 'background', look) };
}

function hyperlink(element: CanvasElement) {
    const url = safeLink(element.link);

    return url ? { hyperlink: { url } } : {};
}

function fontFace(font: FontName, look: Look): string | undefined {
    return font === 'body'
        ? look.font
        : font === 'heading'
          ? look.headingFont
          : fonts.find(({ value }) => value === font)?.office;
}

function textOptions(element: CanvasElement, look: Look): TextOptions {
    return {
        fontSize: points(element.size ?? 40),
        fontFace: fontFace(element.font ?? 'body', look),
        color: hex(element.color ?? 'ink', look),
        align: element.align ?? 'left',
        valign: element.valign ?? 'top',
        lineSpacingMultiple:
            Math.round(((element.lineHeight ?? 1.25) / 1.2) * 100) / 100,
    };
}

/**
 * How a run looks. Bold, italic and underline are only set here, because
 * pptxgenjs cannot turn off for one word what the whole text has.
 */
function runStyle(
    { bold, italic, underline, color, size, font }: TextStyle,
    element: CanvasElement,
    look: Look,
): TextOptions {
    return {
        bold: bold ?? element.bold ?? false,
        italic: italic ?? element.italic ?? false,
        ...((underline ?? element.underline) && {
            underline: { style: 'sng' as const },
        }),
        ...(color && { color: hex(color, look) }),
        ...(size && { fontSize: points(size) }),
        ...(font && { fontFace: fontFace(font, look) }),
    };
}

function textRuns(
    element: CanvasElement,
    look: Look,
    text: RichText = readText(element),
): TextRun[] {
    const indent = points((element.size ?? 40) * 1.15);
    const lines = textSegments(text);

    return lines.flatMap((segments, index) => {
        const line = segments.map(({ text }) => text).join('');
        const shown =
            segments.length > 0 ? segments : [{ text: '', style: {} }];

        return shown.map((segment, part): TextRun => ({
            text: segment.text,
            options: {
                ...runStyle(segment.style, element, look),
                breakLine:
                    part === shown.length - 1 && index < lines.length - 1,
                ...(element.list &&
                    part === 0 &&
                    line.trim() && {
                        bullet:
                            element.list === 'number'
                                ? { type: 'number' as const, indent }
                                : { indent },
                    }),
                ...hyperlink(element),
            },
        }));
    });
}

function addShape(target: PptxSlide, element: CanvasElement, look: Look) {
    const { shape = 'rect' } = element;
    const fill = element.fill === undefined ? 'accent' : element.fill;
    const place = { ...box(element), rotate: element.rotation ?? 0 };

    if (isLine(shape)) {
        target.addShape('line', {
            ...place,
            y: inches(element.y + element.height / 2),
            h: 0,
            line: {
                color: hex(fill ?? 'ink', look),
                width: points(element.outlineWidth ?? 6),
                ...(shape === 'arrow-line' && {
                    endArrowType: 'triangle' as const,
                }),
            },
        });

        return;
    }

    const office = officeShape(shape) as PptxGenJS.SHAPE_NAME;

    if (isOutlineOnly(shape)) {
        target.addShape(office, {
            ...place,
            line: {
                color: hex(fill ?? 'ink', look),
                width: points(element.outlineWidth ?? 6),
            },
        });

        return;
    }

    target.addText(element.text ? textRuns(element, look) : '', {
        ...textOptions(element, look),
        ...place,
        shape: office,
        margin: shape === 'rect' || shape === 'rounded' ? points(16) : 0,
        ...(shape === 'rounded' && {
            rectRadius: inches(Math.min(element.width, element.height) * 0.16),
        }),
        ...(fill && { fill: { color: hex(fill, look) } }),
        ...(element.outline && {
            line: {
                color: hex(element.outline, look),
                width: points(element.outlineWidth ?? 4),
            },
        }),
    });
}

async function addIcon(target: PptxSlide, element: CanvasElement, look: Look) {
    const color = hex(element.color ?? 'ink', look);
    const size = Math.round(Math.min(element.width, element.height) * 3);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${slideIcons[element.icon ?? ''] ?? ''}"/></svg>`;
    const image = await loadImage(
        `data:image/svg+xml,${encodeURIComponent(svg)}`,
    );
    const { canvas, context } = newCanvas(size, size);
    context.drawImage(image, 0, 0, size, size);
    const side = Math.min(element.width, element.height);

    target.addImage({
        ...box({
            x: element.x + (element.width - side) / 2,
            y: element.y + (element.height - side) / 2,
            width: side,
            height: side,
        }),
        data: canvas.toDataURL('image/png'),
        altText: element.icon,
        rotate: element.rotation ?? 0,
        ...hyperlink(element),
    });
}

function addTable(target: PptxSlide, element: CanvasElement, look: Look) {
    const rows = element.rows ?? [];
    const {
        valign: _,
        lineSpacingMultiple: __,
        ...text
    } = textOptions(element, look);
    const border = { type: 'solid' as const, pt: 1, color: '8A94A6' };

    target.addTable(
        rows.map((cells, index) =>
            cells.map((cell, column) => ({
                text: cell
                    ? textRuns(
                          element.hasHeader && index === 0
                              ? { ...element, bold: true }
                              : element,
                          look,
                          readText(element, cellKey(index, column)),
                      )
                    : '',
                options:
                    element.hasHeader && index === 0
                        ? {
                              color: bare(look.onAccent),
                              fill: { color: bare(look.accent) },
                          }
                        : {},
            })),
        ),
        {
            ...text,
            ...box(element),
            colW: cellSizes(element.width, rows[0]?.length ?? 1),
            rowH: cellSizes(element.height, rows.length),
            valign: 'middle',
            border: [border, border, border, border],
        },
    );
}

function cellSizes(total: number, count: number): number[] {
    return Array.from({ length: count }, () => inches(total / count));
}

function addChart(target: PptxSlide, element: CanvasElement, look: Look) {
    const { type: chartType, labels, series } = element.chart!;
    // A funnel is drawn as a picture instead; see addPicture.
    const type = chartType as Exclude<typeof chartType, 'funnel'>;
    const isPie = type === 'pie' || type === 'doughnut';
    const shown = isPie ? series.slice(0, 1) : series;
    const label = { color: bare(look.chart.muted), size: 14 };

    target.addChart(
        type,
        shown.map(({ name, values }) => ({
            name,
            labels,
            values: labels.map((_, index) => values[index] ?? 0),
        })),
        {
            ...box(element),
            altText: shown.map(({ name }) => name).join(', '),
            chartColors: look.chart.colors.slice(
                0,
                isPie ? labels.length : shown.length,
            ),
            chartArea: { fill: { color: bare(look.chart.surface) } },
            showLegend: isPie || shown.length > 1,
            legendPos: isPie ? 'r' : 't',
            legendColor: bare(look.chart.ink),
            legendFontSize: 14,
            catAxisLabelColor: label.color,
            catAxisLabelFontSize: label.size,
            valAxisLabelColor: label.color,
            valAxisLabelFontSize: label.size,
            valGridLine: { color: bare(look.chart.grid), size: 1 },
            catGridLine: { style: 'none' },
            showValue: !isPie && shown.length === 1,
            showPercent: isPie,
            dataLabelColor: isPie ? 'FFFFFF' : bare(look.chart.ink),
            dataLabelFontSize: 14,
            ...(type === 'bar' && {
                barGapWidthPct: 80,
                dataLabelPosition: 'outEnd' as const,
            }),
            ...(type === 'line' && {
                lineSize: 3,
                lineDataSymbolSize: 9,
                dataLabelPosition: 't' as const,
            }),
            ...(type === 'doughnut' && { holeSize: 58 }),
            ...(type === 'radar' && {
                radarStyle: 'filled' as const,
                showValue: false,
                lineSize: 3,
            }),
        },
    );
}

async function toDataUrl(url: string): Promise<string> {
    // Long videos come in parts, so ask until the last one has arrived.
    const parts: Blob[] = [];
    let total = Infinity;
    let received = 0;

    while (received < total) {
        const response = await fetch(url, {
            headers: { Range: `bytes=${received}-` },
        });

        if (!response.ok) {
            throw new Error('The video could not be read.');
        }

        const part = await response.blob();
        const range = response.headers.get('Content-Range');
        total = range ? Number(range.split('/')[1]) : part.size;
        received += part.size;
        parts.push(part);
    }

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(new Blob(parts, { type: parts[0].type }));
    });
}

/** Items that PowerPoint has nothing like are added as a picture. */
function isDrawnAsPicture(element: CanvasElement): boolean {
    return (
        [
            'progress',
            'kpi',
            'pictogram',
            'poll',
            'connector',
            'db-table',
            'diagram',
        ].includes(element.type) ||
        // PowerPoint has nothing like a note, a container or an actor.
        (element.type === 'shape' &&
            !isLine(element.shape) &&
            officeShape(element.shape ?? 'rect') === '') ||
        (element.type === 'chart' && element.chart?.type === 'funnel')
    );
}

/** Draw one item as it looks on its slide, and add that picture. */
async function addPicture(
    target: PptxSlide,
    element: CanvasElement,
    deck: Deck,
    slide: Slide,
) {
    const { renderSlides } = await import('@/lib/render-slide');
    const scale = 2;
    const alone = {
        ...slide,
        kind: 'canvas',
        content: { ...slide.content, elements: [{ ...element, rotation: 0 }] },
    } as Slide;
    const [drawn] = await renderSlides(deck, [alone], { scale });
    const { canvas, context } = newCanvas(
        element.width * scale,
        element.height * scale,
    );
    context.drawImage(
        drawn,
        element.x * scale,
        element.y * scale,
        canvas.width,
        canvas.height,
        0,
        0,
        canvas.width,
        canvas.height,
    );
    target.addImage({
        ...box(element),
        data: canvas.toDataURL('image/png'),
        rotate: element.rotation ?? 0,
        ...hyperlink(element),
    });
}

/** The part of a picture that a crop shows, as a picture of its own. */
async function croppedPicture(element: CanvasElement): Promise<string> {
    const image = await loadImage(imageUrl(element.image!));
    const crop = element.crop!;
    const source = {
        x: crop.x * image.naturalWidth,
        y: crop.y * image.naturalHeight,
        width: crop.width * image.naturalWidth,
        height: crop.height * image.naturalHeight,
    };
    const density = Math.min(source.width / element.width, 2);
    const { canvas, context } = newCanvas(
        element.width * Math.max(density, 1),
        element.height * Math.max(density, 1),
    );
    context.drawImage(
        image,
        source.x,
        source.y,
        source.width,
        source.height,
        0,
        0,
        canvas.width,
        canvas.height,
    );

    return /\.jpe?g$/i.test(element.image!)
        ? canvas.toDataURL('image/jpeg', 0.9)
        : canvas.toDataURL('image/png');
}

async function addElement(
    target: PptxSlide,
    element: CanvasElement,
    look: Look,
    deckId: number,
) {
    switch (element.type) {
        case 'text':
            if (element.text?.trim()) {
                target.addText(textRuns(element, look), {
                    ...textOptions(element, look),
                    ...box(element),
                    rotate: element.rotation ?? 0,
                    margin: 0,
                });
            }

            return;
        case 'shape':
            return addShape(target, element, look);
        case 'icon':
            return addIcon(target, element, look);
        case 'image': {
            if (!element.image) {
                return;
            }

            if (element.crop) {
                target.addImage({
                    ...box(element),
                    data: await croppedPicture(element),
                    rotate: element.rotation ?? 0,
                    ...hyperlink(element),
                });

                return;
            }

            const { data, ...frame } = await picture(
                imageUrl(element.image),
                element,
                element.fit ?? 'contain',
            );
            target.addImage({
                ...box(frame),
                data,
                rotate: element.rotation ?? 0,
                ...hyperlink(element),
            });

            return;
        }
        case 'table':
            return addTable(target, element, look);
        case 'chart':
            return addChart(target, element, look);
        case 'video':
            if (element.youtube) {
                target.addMedia({
                    ...box(element),
                    type: 'online',
                    link: `https://www.youtube.com/embed/${element.youtube}`,
                });
            } else if (element.video) {
                target.addMedia({
                    ...box(element),
                    type: 'video',
                    data: await toDataUrl(
                        videoUrl.url({
                            presentation: deckId,
                            video: element.video,
                        }),
                    ),
                    extn: element.video.split('.').pop(),
                });
            }

            return;
        case 'audio':
            if (element.audio) {
                target.addMedia({
                    ...box(element),
                    type: 'audio',
                    data: await toDataUrl(
                        audioUrl.url({
                            presentation: deckId,
                            audio: element.audio,
                        }),
                    ),
                    extn: element.audio.split('.').pop(),
                });
            }
    }
}

/** One line of Markdown; parts of it can be bold, italic, code or a link. */
function lineRuns(text: string, options: TextOptions): TextRun[] {
    const { bullet, ...style } = options;
    const parts = text
        .split(INLINE)
        // PowerPoint text has no line icons; they are left out.
        .filter((part) => part !== '' && !isIconToken(part))
        .map((part): TextRun => {
            const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);

            if (link) {
                return {
                    text: link[1],
                    options: /^https?:/.test(link[2])
                        ? { hyperlink: { url: link[2] } }
                        : {},
                };
            }

            if (/^\*\*[^*]+\*\*$/.test(part)) {
                return { text: part.slice(2, -2), options: { bold: true } };
            }

            if (/^\*[^*]+\*$/.test(part)) {
                return { text: part.slice(1, -1), options: { italic: true } };
            }

            return /^`[^`]+`$/.test(part)
                ? {
                      text: part.slice(1, -1),
                      options: { fontFace: 'Courier New' },
                  }
                : { text: part };
        });
    const shown = parts.length > 0 ? parts : [{ text: ' ' }];

    return shown.map((part, index) => ({
        text: part.text,
        options: {
            ...style,
            ...part.options,
            ...(index === 0 && bullet && { bullet }),
            breakLine: index === shown.length - 1,
        },
    }));
}

/** Space around markdown, the same as on the slide. */
const PROSE_TOP = 88;
const PROSE_SIDE = 104;
const PROSE_GAP = 32;

/** One part of a markdown slide, in the order in which it is written. */
type MarkdownPart =
    | { kind: 'text'; runs: TextRun[]; height: number }
    | {
          kind: 'table';
          header: string[];
          rows: string[][];
          fontSize: number;
          rowHeights: number[];
          height: number;
      };

/** About how many lines a text needs at a size, in a box of a width. */
function lineCount(text: string, size: number, width: number): number {
    // Letters are a little more than half as wide as they are tall.
    const perLine = Math.max(1, Math.floor(width / (size * 0.55)));

    return Math.max(
        1,
        text
            .split('\n')
            .reduce(
                (sum, line) =>
                    sum + Math.max(1, Math.ceil(line.length / perLine)),
                0,
            ),
    );
}

/** A color between two hex colors, as PowerPoint wants it: without #. */
function mixColors(from: string, to: string, share: number): string {
    const channels = (hex: string) =>
        [0, 2, 4].map((at) => parseInt(bare(hex).slice(at, at + 2), 16) || 0);
    const [a, b] = [channels(from), channels(to)];

    return a
        .map((value, index) =>
            Math.round(value + (b[index] - value) * share)
                .toString(16)
                .padStart(2, '0'),
        )
        .join('');
}

/**
 * Split markdown into text boxes and tables, with their heights. The sizes
 * are those of the slide, made smaller by the scale when it is too long.
 */
function markdownParts(
    markdown: string,
    look: Look,
    width: number,
    scale: number,
): MarkdownPart[] {
    const parts: MarkdownPart[] = [];
    const headings = { 1: 68, 2: 50, 3: 38 };
    let runs: TextRun[] = [];
    let height = 0;

    function addLine(
        text: string,
        size: number,
        lineHeight: number,
        spaceAfter: number,
        options: TextOptions,
    ) {
        const pixels = size * scale;
        runs.push(
            ...lineRuns(text, {
                ...options,
                fontSize: points(pixels),
                paraSpaceAfter: points(spaceAfter * scale),
            }),
        );
        height +=
            lineCount(text, pixels, width - (options.bullet ? 44 : 0)) *
                pixels *
                lineHeight +
            spaceAfter * scale;
    }

    function endText() {
        if (runs.length > 0) {
            parts.push({ kind: 'text', runs, height });
        }

        runs = [];
        height = 0;
    }

    for (const block of parseBlocks(markdown)) {
        switch (block.type) {
            case 'heading':
                addLine(block.text, headings[block.level], 1.15, 14, {
                    fontFace: look.headingFont,
                    bold: true,
                    ...(block.level === 3 && { color: bare(look.accent) }),
                });
                break;
            case 'list':
                block.items.forEach((item) =>
                    addLine(item, 36, 1.4, 8, {
                        bullet: block.ordered ? { type: 'number' } : true,
                    }),
                );
                break;
            case 'code':
                block.text.split('\n').forEach((line) => {
                    runs.push({
                        text: line || ' ',
                        options: {
                            fontSize: points(28 * scale),
                            fontFace: 'Courier New',
                            breakLine: true,
                        },
                    });
                    height += 28 * scale * 1.4;
                });
                break;
            case 'image':
                break;
            case 'table': {
                endText();
                const fontSize = 30 * scale;
                const columns = Math.max(block.header.length, 1);
                const cellWidth = width / columns - 28 * scale;
                const rowHeights = [block.header, ...block.rows].map(
                    (row) =>
                        Math.max(
                            ...block.header.map((_, column) =>
                                lineCount(
                                    row[column] ?? '',
                                    fontSize,
                                    cellWidth,
                                ),
                            ),
                        ) *
                            fontSize *
                            1.3 +
                        28 * scale,
                );
                parts.push({
                    kind: 'table',
                    header: block.header,
                    rows: block.rows,
                    fontSize,
                    rowHeights,
                    height: rowHeights.reduce((sum, row) => sum + row, 0),
                });
                break;
            }
            default:
                block.text.split('\n').forEach((line) =>
                    addLine(line, 36, 1.4, 14, {
                        italic: block.type === 'quote',
                    }),
                );
        }
    }

    endText();

    return parts;
}

/** The letters of a table cell, which may be bold, italic, code or a link. */
function cellRuns(text: string, options: TextOptions): TextRun[] {
    return lineRuns(text, options).map(({ text: part, options: style }) => ({
        text: part,
        options: { ...style, breakLine: false },
    }));
}

async function addMarkdown(
    target: PptxSlide,
    { markdown }: MarkdownContent,
    look: Look,
) {
    const images = parseBlocks(markdown).flatMap((block) =>
        block.type === 'image' && isSafeUrl(block.url) ? [block.url] : [],
    );
    const available = page.height - PROSE_TOP * 2;
    const hasText = markdownParts(markdown, look, 1072, 1).length > 0;
    const hasBoth = hasText && images.length > 0;
    const width = hasBoth ? 500 : page.width - PROSE_SIDE * 2;
    const measure = (parts: MarkdownPart[]) =>
        parts.reduce((sum, part) => sum + part.height, 0) +
        Math.max(0, parts.length - 1) * PROSE_GAP;
    let parts = markdownParts(markdown, look, width, 1);

    // A long slide is made smaller as a whole, as it shrinks on screen:
    // find the largest size that fits. Smaller letters wrap less, so the
    // height does not shrink evenly with the size.
    if (measure(parts) > available) {
        let [low, high] = [0.45, 1];

        for (let step = 0; step < 8; step++) {
            const middle = (low + high) / 2;

            if (
                measure(markdownParts(markdown, look, width, middle)) >
                available
            ) {
                high = middle;
            } else {
                low = middle;
            }
        }

        parts = markdownParts(markdown, look, width, low);
    }

    const line = (color: string, pt: number) => ({
        type: 'solid' as const,
        pt,
        color,
    });
    const none = { type: 'none' as const };
    const rule = mixColors(look.ink, look.background, 0.82);
    let y = PROSE_TOP;

    for (const [index, part] of parts.entries()) {
        const isLast = index === parts.length - 1;

        if (part.kind === 'text') {
            target.addText(part.runs, {
                ...box({
                    x: PROSE_SIDE,
                    y,
                    width,
                    // The last box may use all the room that is left.
                    height: isLast
                        ? Math.max(part.height, PROSE_TOP + available - y)
                        : part.height,
                }),
                color: bare(look.ink),
                fontFace: look.font,
                valign: 'top',
                margin: 0,
                fit: 'shrink',
            });
        } else {
            const columns = Math.max(part.header.length, 1);
            const cellText = { fontSize: points(part.fontSize) };
            target.addTable(
                [part.header, ...part.rows].map((row, rowIndex) =>
                    part.header.map((_, column) => ({
                        text: cellRuns(row[column] ?? '', {
                            ...cellText,
                            bold: rowIndex === 0,
                        }),
                        options: {
                            border: [
                                none,
                                none,
                                rowIndex === 0
                                    ? line(bare(look.accent), 2)
                                    : line(rule, 1.5),
                                none,
                            ],
                        },
                    })),
                ),
                {
                    ...box({ x: PROSE_SIDE, y, width, height: part.height }),
                    colW: cellSizes(width, columns),
                    rowH: part.rowHeights.map((row) => inches(row)),
                    fontFace: look.font,
                    fontSize: cellText.fontSize,
                    color: bare(look.ink),
                    valign: 'middle',
                    align: 'left',
                    // In inches, as the top margin is below 1: right, then none left.
                    margin: [0.04, inches(28 * (part.fontSize / 30)), 0.04, 0],
                    autoPage: false,
                },
            );
        }

        y += part.height + PROSE_GAP;
    }

    for (const [index, url] of images.entries()) {
        const height = available / images.length;
        const { data, ...frame } = await picture(
            url,
            {
                x: hasBoth ? 640 : PROSE_SIDE,
                y: PROSE_TOP + index * height,
                width: hasBoth ? 536 : page.width - PROSE_SIDE * 2,
                height: height - 16,
            },
            'contain',
        );
        target.addImage({ ...box(frame), data });
    }
}

async function addPage(target: PptxSlide, { path }: ImageContent) {
    const { data, ...frame } = await picture(
        imageUrl(path),
        { x: 0, y: 0, width: page.width, height: page.height },
        'contain',
    );
    target.addImage({ ...box(frame), data });
}

const transitions: Record<TransitionName, string> = {
    fade: '<p:fade/>',
    push: '<p:push dir="l"/>',
    zoom: '<p:zoom dir="in"/>',
};

/**
 * pptxgenjs repeats the settings of a paragraph for every run in it, which is
 * not valid and can make PowerPoint ask to repair the file. Keep the first.
 */
function cleanParagraphs(xml: string): string {
    return xml.replace(/<a:p>.*?<\/a:p>/gs, (paragraph) => {
        let isFirst = true;

        return paragraph.replace(
            /<a:pPr\b(?:[^>]*\/>|.*?<\/a:pPr>)/gs,
            (settings) => {
                const kept = isFirst ? settings : '';
                isFirst = false;

                return kept;
            },
        );
    });
}

/** Correct the slides and add how they come in, which pptxgenjs cannot do. */
async function finish(data: ArrayBuffer, slides: Slide[]): Promise<Blob> {
    const zip = await JSZip.loadAsync(data);

    for (const [index, slide] of slides.entries()) {
        const path = `ppt/slides/slide${index + 1}.xml`;
        const xml = await zip.file(path)!.async('string');
        const { transition } = slide.content;

        zip.file(
            path,
            cleanParagraphs(xml).replace(
                '</p:clrMapOvr>',
                transition
                    ? `</p:clrMapOvr><p:transition spd="med">${transitions[transition]}</p:transition>`
                    : '</p:clrMapOvr>',
            ),
        );
    }

    return zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        mimeType:
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
}

export async function exportPowerPoint(deck: Deck): Promise<void> {
    const pptx = new PptxGenJS();
    page = slideSize(deck.aspect);
    pptx.defineLayout({
        name: 'SLIDE',
        width: inches(page.width),
        height: inches(page.height),
    });
    pptx.layout = 'SLIDE';
    pptx.title = deck.title;
    const themeLook = readLook(deck.theme);
    pptx.theme = {
        headFontFace: themeLook.headingFont,
        bodyFontFace: themeLook.font,
    };

    for (const saved of deck.slides) {
        const slide = toEditable(saved);
        const target = pptx.addSlide();
        const look = lookOn(slide, themeLook);

        await addBackground(target, slide, deck.theme, themeLook);

        if (slide.kind === 'canvas') {
            for (const element of slide.content.elements) {
                if (element.hidden) {
                    continue;
                }

                if (isDrawnAsPicture(element)) {
                    await addPicture(target, element, deck, slide);
                } else {
                    await addElement(target, element, look, deck.id);
                }
            }
        } else if (slide.kind === 'markdown') {
            await addMarkdown(target, slide.content, look);
        } else if (slide.kind === 'image') {
            await addPage(target, slide.content);
        }

        if (slide.notes?.trim()) {
            target.addNotes(slide.notes);
        }
    }

    const file = await finish(
        (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer,
        deck.slides,
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${deck.title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Presentation'}.pptx`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
