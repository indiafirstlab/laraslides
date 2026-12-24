import type {
    AspectRatio,
    CanvasElement,
    FontName,
    Slide,
    SlideBody,
    SlideColor,
    Theme,
} from '@/types';

/**
 * Every slide is laid out at this width and then scaled to fit. The height
 * depends on the presentation's aspect ratio; 720 is the height of 16:9.
 */
export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;

export type SlideSize = { width: number; height: number };

export const aspects: { value: AspectRatio; label: string }[] = [
    { value: '16:9', label: 'Wide 16:9' },
    { value: '4:3', label: 'Standard 4:3' },
    { value: '1:1', label: 'Square 1:1' },
    { value: '9:16', label: 'Portrait 9:16' },
];

export function slideSize(aspect: AspectRatio = '16:9'): SlideSize {
    const [across, down] = aspect.split(':').map(Number);

    return {
        width: SLIDE_WIDTH,
        height: Math.round((SLIDE_WIDTH * down) / across),
    };
}

export const themes: { value: Theme; label: string }[] = [
    { value: 'daylight', label: 'Daylight' },
    { value: 'night', label: 'Night' },
    { value: 'sage', label: 'Sage' },
    { value: 'signal', label: 'Signal' },
    { value: 'ink', label: 'Ink' },
    { value: 'ocean', label: 'Ocean' },
    { value: 'lavender', label: 'Lavender' },
    { value: 'candy', label: 'Candy' },
    { value: 'poster', label: 'Poster' },
    { value: 'sunset', label: 'Sunset' },
    { value: 'blueprint', label: 'Blueprint' },
    { value: 'chalkboard', label: 'Chalkboard' },
    { value: 'terminal', label: 'Terminal' },
];

/** The fonts for text, with a common replacement for PowerPoint. */
export const fonts: {
    value: FontName;
    label: string;
    css: string;
    office?: string;
}[] = [
    { value: 'body', label: 'Theme text', css: 'var(--slide-font)' },
    {
        value: 'heading',
        label: 'Theme heading',
        css: 'var(--slide-heading-font)',
    },
    {
        value: 'instrument',
        label: 'Instrument Sans',
        css: 'var(--font-sans)',
        office: 'Arial',
    },
    {
        value: 'bricolage',
        label: 'Bricolage Grotesque',
        css: 'var(--font-display)',
        office: 'Trebuchet MS',
    },
    {
        value: 'archivo',
        label: 'Archivo',
        css: 'var(--font-poster)',
        office: 'Arial',
    },
    {
        value: 'nunito',
        label: 'Nunito',
        css: 'var(--font-friendly)',
        office: 'Trebuchet MS',
    },
    {
        value: 'newsreader',
        label: 'Newsreader',
        css: 'var(--font-reading)',
        office: 'Georgia',
    },
    {
        value: 'caveat',
        label: 'Caveat',
        css: 'var(--font-chalk)',
        office: 'Comic Sans MS',
    },
    {
        value: 'mono',
        label: 'IBM Plex Mono',
        css: 'var(--font-code)',
        office: 'Courier New',
    },
    {
        value: 'arial',
        label: 'Arial',
        css: 'Arial, sans-serif',
        office: 'Arial',
    },
    {
        value: 'georgia',
        label: 'Georgia',
        css: 'Georgia, serif',
        office: 'Georgia',
    },
    {
        value: 'times',
        label: 'Times New Roman',
        css: "'Times New Roman', serif",
        office: 'Times New Roman',
    },
    {
        value: 'verdana',
        label: 'Verdana',
        css: 'Verdana, sans-serif',
        office: 'Verdana',
    },
];

/** What each kind of item is called. */
export const elementNames: Record<CanvasElement['type'], string> = {
    text: 'Text',
    image: 'Picture',
    shape: 'Shape',
    icon: 'Icon',
    table: 'Table',
    chart: 'Chart',
    video: 'Video',
    audio: 'Sound',
    progress: 'Progress',
    kpi: 'Key number',
    pictogram: 'Icon chart',
    poll: 'Poll',
    connector: 'Connector',
    'db-table': 'Database table',
    diagram: 'Diagram',
    box: 'Box',
};

/** A short name for an item, such as in the list of layers. */
export function elementLabel(element: CanvasElement): string {
    const text =
        element.text ??
        element.kpi?.label ??
        element.poll?.question ??
        element.progress?.label ??
        element.connector?.label ??
        element.dbTable?.name ??
        element.diagram?.title ??
        (element.type === 'icon' ? element.icon : undefined);
    const words = text?.split('\n')[0].trim().slice(0, 40);

    return words
        ? `${elementNames[element.type]}: ${words}`
        : elementNames[element.type];
}

/** Uploaded images are root-relative so they also load on the phone. */
export function imageUrl(path: string): string {
    return `/storage/${path}`;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

export function createSlide(body: SlideBody): Slide {
    return { id: crypto.randomUUID(), notes: '', ...body };
}

export function colorCss(color: SlideColor): string {
    return color.startsWith('#') ? color : `var(--slide-${color})`;
}

/** White or near-black, whichever is easier to read on the given hex color. */
export function readableOn(hex: string): '#ffffff' | '#15203a' {
    const [red, green, blue] = [1, 3, 5].map((start) => {
        const channel = parseInt(hex.slice(start, start + 2), 16) / 255;

        return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;

    return luminance > 0.22 ? '#15203a' : '#ffffff';
}

/** A link that is safe to open, or null. Adds https:// when it is missing. */
export function safeLink(link: string | undefined): string | null {
    const value = link?.trim();

    if (!value) {
        return null;
    }

    if (/^(https?:\/\/|mailto:)/i.test(value)) {
        return value;
    }

    return /^[\w-]+(\.[\w-]+)+([/?#:].*)?$/.test(value)
        ? `https://${value}`
        : null;
}

export function youtubeId(link: string): string | null {
    return (
        /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(
            link,
        )?.[1] ?? null
    );
}

export function textLines(element: CanvasElement): string[] {
    return (element.text ?? '').split('\n');
}

/** Split Markdown into slides at lines that contain only "---". */
export function splitMarkdown(markdown: string): string[] {
    const parts: string[] = [];
    let current: string[] = [];
    let isInCode = false;

    for (const line of markdown.split('\n')) {
        if (line.startsWith('```')) {
            isInCode = !isInCode;
        }

        if (!isInCode && /^-{3,}\s*$/.test(line)) {
            parts.push(current.join('\n').trim());
            current = [];
        } else {
            current.push(line);
        }
    }

    parts.push(current.join('\n').trim());

    return parts.filter((part) => part !== '');
}

/** A short plain-text name for a slide, used in lists and labels. */
export function slideName(slide: Slide, index: number): string {
    let text = '';

    if (slide.kind === 'layout') {
        text = slide.content.heading || slide.content.body;
    } else if (slide.kind === 'markdown') {
        text = slide.content.markdown.replace(/[#*>`-]/g, '');
    } else if (slide.kind === 'canvas') {
        text =
            (
                slide.content.elements.find(
                    (item) => item.role === 'heading' && item.text,
                ) ?? slide.content.elements.find((item) => item.text)
            )?.text ?? '';
    }

    const firstLine = text.trim().split('\n')[0].trim().slice(0, 60);

    return firstLine
        ? `Slide ${index + 1}: ${firstLine}`
        : `Slide ${index + 1}`;
}

export function formatElapsed(milliseconds: number): string {
    const total = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = String(total % 60).padStart(2, '0');

    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
        : `${minutes}:${seconds}`;
}
