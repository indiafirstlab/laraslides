export type Theme =
    | 'daylight'
    | 'night'
    | 'sage'
    | 'signal'
    | 'ink'
    | 'ocean'
    | 'lavender'
    | 'candy'
    | 'poster'
    | 'sunset'
    | 'blueprint'
    | 'chalkboard'
    | 'terminal';

export type LayoutName =
    | 'title'
    | 'section'
    | 'bullets'
    | 'image-text'
    | 'quote';

export type SlideLayout = LayoutName | 'two-columns' | 'heading' | 'blank';

/** A color of the theme, or a fixed hex color. */
export type SlideColor = 'ink' | 'accent' | 'background' | `#${string}`;

export type TransitionName = 'fade' | 'push' | 'zoom';

export type SlideBackground = {
    color?: SlideColor;
    image?: string;
    /** Darkens or lightens the picture so that text on it stays readable. */
    shade?: 'dark' | 'light';
};

/** Settings that every kind of slide has. */
export type SlideDesign = {
    background?: SlideBackground;
    transition?: TransitionName;
};

export type LayoutContent = SlideDesign & {
    layout: LayoutName;
    heading: string;
    body: string;
    image?: string | null;
};

export type ShapeName =
    | 'rect'
    | 'rounded'
    | 'ellipse'
    | 'triangle'
    | 'diamond'
    | 'hexagon'
    | 'star'
    | 'heart'
    | 'arrow'
    | 'chevron'
    | 'callout'
    | 'line'
    | 'arrow-line';

export type FontName =
    | 'body'
    | 'heading'
    | 'instrument'
    | 'bricolage'
    | 'archivo'
    | 'nunito'
    | 'newsreader'
    | 'caveat'
    | 'mono'
    | 'arial'
    | 'georgia'
    | 'times'
    | 'verdana';

export type ChartData = {
    type: 'bar' | 'line' | 'pie';
    labels: string[];
    series: { name: string; values: number[] }[];
};

export type AnimationName = 'fade' | 'rise' | 'zoom';

/** How letters look. */
export type TextStyle = {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    color?: SlideColor;
    size?: number;
    font?: FontName;
};

/** Some letters of a text that look different from the rest of it. */
export type TextMark = TextStyle & { start: number; end: number };

export type CanvasElement = {
    id: string;
    type:
        | 'text'
        | 'image'
        | 'shape'
        | 'icon'
        | 'table'
        | 'chart'
        | 'video'
        // Saved by earlier versions; the editor turns it into a shape.
        | 'box';
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    /** The part this item plays in the slide's layout. */
    role?: 'heading' | 'body' | 'body-2' | 'image';
    placeholder?: string;
    text?: string;
    marks?: TextMark[];
    size?: number;
    font?: FontName;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    align?: 'left' | 'center' | 'right';
    valign?: 'top' | 'middle' | 'bottom';
    list?: 'bullet' | 'number';
    lineHeight?: number;
    color?: SlideColor;
    shape?: ShapeName;
    /** Null leaves the shape empty. */
    fill?: SlideColor | null;
    outline?: SlideColor;
    outlineWidth?: number;
    icon?: string;
    image?: string;
    fit?: 'contain' | 'cover';
    rows?: string[][];
    /** The marks of each cell, by "row,column". */
    cellMarks?: Record<string, TextMark[]>;
    hasHeader?: boolean;
    chart?: ChartData;
    /** The file name of an uploaded video. */
    video?: string;
    /** The id of a YouTube video. */
    youtube?: string;
    link?: string;
    animation?: AnimationName;
    /** The order in which animated items appear. */
    step?: number;
    byLine?: boolean;
};

export type CanvasContent = SlideDesign & {
    elements: CanvasElement[];
    layout?: SlideLayout;
};

export type MarkdownContent = SlideDesign & { markdown: string };

export type ImageContent = SlideDesign & {
    path: string;
    width: number;
    height: number;
    fit: 'contain' | 'width';
};

export type SlideBody =
    | { kind: 'layout'; content: LayoutContent }
    | { kind: 'canvas'; content: CanvasContent }
    | { kind: 'markdown'; content: MarkdownContent }
    | { kind: 'image'; content: ImageContent };

export type Slide = { id: string; notes: string | null } & SlideBody;

export type Deck = {
    id: number;
    title: string;
    theme: Theme;
    slides: Slide[];
};

export type PresentationSummary = {
    id: number;
    title: string;
    theme: Theme;
    status: 'ready' | 'importing' | 'failed';
    import_error: string | null;
    slides_count: number;
    updated_at: string;
    first_slide: Slide | null;
};

export type UploadedImage = { path: string; width: number; height: number };

export type UploadedVideo = { name: string };
