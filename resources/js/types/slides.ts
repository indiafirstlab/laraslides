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

/** The shape of every slide, as width to height. */
export type AspectRatio = '16:9' | '4:3' | '1:1' | '9:16';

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
    /** How long the slide was shown in the last rehearsal, in milliseconds. */
    rehearsed?: number;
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
    | 'pill'
    | 'parallelogram'
    | 'cylinder'
    | 'document'
    | 'cloud'
    | 'right-triangle'
    | 'pentagon'
    | 'octagon'
    | 'trapezoid'
    | 'snip'
    | 'plus'
    | 'donut'
    | 'frame'
    | 'cube'
    | 'star4'
    | 'star6'
    | 'moon'
    | 'lightning'
    | 'teardrop'
    | 'left-arrow'
    | 'up-arrow'
    | 'down-arrow'
    | 'double-arrow'
    | 'up-down-arrow'
    | 'quad-arrow'
    | 'notched-arrow'
    | 'bent-arrow'
    | 'step'
    | 'process'
    | 'decision'
    | 'predefined'
    | 'multi-document'
    | 'manual-input'
    | 'manual-operation'
    | 'preparation'
    | 'delay'
    | 'display'
    | 'stored-data'
    | 'internal-storage'
    | 'card'
    | 'tape'
    | 'off-page'
    | 'merge'
    | 'summing-junction'
    | 'or'
    | 'rect-callout'
    | 'oval-callout'
    | 'note'
    | 'swimlane'
    | 'class'
    | 'actor'
    | 'package'
    | 'component'
    | 'folder'
    | 'brace-left'
    | 'brace-right'
    | 'bracket-left'
    | 'bracket-right'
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

export type ChartType =
    | 'bar'
    | 'line'
    | 'pie'
    | 'doughnut'
    | 'funnel'
    | 'radar';

export type ChartData = {
    type: ChartType;
    labels: string[];
    series: { name: string; values: number[] }[];
};

/** How an item comes in. */
export type AnimationName =
    | 'fade'
    | 'rise'
    | 'zoom'
    | 'fly-left'
    | 'fly-right'
    | 'drop'
    | 'wipe'
    | 'spin'
    | 'bounce'
    | 'blur'
    | 'pop';

/** How an item goes away. */
export type ExitName =
    | 'fade'
    | 'sink'
    | 'shrink'
    | 'fly-left'
    | 'fly-right'
    | 'rise'
    | 'spin'
    | 'blur'
    | 'wipe';

/** The way an item travels when it moves while presenting. */
export type MotionPathName = 'line' | 'arc' | 'zigzag' | 'loop';

/** When an effect starts, compared with the effect before it. */
export type EffectStart = 'click' | 'with' | 'after';

export type EffectTiming = {
    /** Leave out to wait for a press of Next. */
    start?: EffectStart;
    /** Milliseconds. */
    delay?: number;
    duration?: number;
};

export type ExitEffect = EffectTiming & { name: ExitName; step: number };

/** Moves an item by x and y pixels along a path. */
export type MotionEffect = EffectTiming & {
    path: MotionPathName;
    x: number;
    y: number;
    step: number;
};

export type ProgressData = {
    /** From 0 to 100. */
    value: number;
    style: 'bar' | 'ring' | 'steps';
    label?: string;
};

export type KpiData = {
    value: string;
    label: string;
    /** For example "+12%". */
    change?: string;
    trend?: 'up' | 'down' | 'flat';
};

/** A row of icons, some colored in, that shows a share. */
export type PictogramData = {
    icon: string;
    total: number;
    filled: number;
    label?: string;
};

export type PollData = {
    question: string;
    options: string[];
};

/** The part of a picture that is shown, as shares of its width and height. */
export type CropFrame = { x: number; y: number; width: number; height: number };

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

/** What is drawn at an end of a connector. */
export type ConnectorMark =
    | 'none'
    | 'arrow'
    | 'dot'
    // Crow's foot ends, for relations between database tables.
    | 'one'
    | 'one-only'
    | 'many'
    | 'zero-or-one'
    | 'one-or-many'
    | 'zero-or-many';

export type ConnectorRoute = 'straight' | 'elbow' | 'curve';

/** What moves along a connector all the time while the slide is shown. */
export type ConnectorFlow = 'none' | 'dashes' | 'dots';

/**
 * One end of a connector: stuck to an item, or to one column of a database
 * table, or free. The point is where the end was drawn last, on the slide.
 */
export type ConnectorEnd = {
    id?: string;
    column?: string;
    x: number;
    y: number;
};

export type ConnectorData = {
    from: ConnectorEnd;
    to: ConnectorEnd;
    route: ConnectorRoute;
    startMark: ConnectorMark;
    endMark: ConnectorMark;
    dashed?: boolean;
    flow?: ConnectorFlow;
    label?: string;
    /** The drawn line, inside the item's frame; made by routeConnectors. */
    points: [number, number][];
};

/** Something sent along a connector, step by step while presenting. */
export type SendEffect = EffectTiming & {
    step: number;
    /** Text that travels along, such as "SELECT * FROM users". */
    label?: string;
    /** Travel from the end back to the start, like an answer. */
    reverse?: boolean;
};

export type DbColumn = {
    id: string;
    name: string;
    type: string;
    primary?: boolean;
    foreign?: boolean;
    nullable?: boolean;
    unique?: boolean;
};

export type DbTableData = {
    name: string;
    columns: DbColumn[];
};

/** A copy of a diagram, placed on a slide. Saving the diagram updates it. */
export type DiagramSnapshot = {
    id: number;
    title: string;
    width: number;
    height: number;
    elements: CanvasElement[];
};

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
        | 'audio'
        | 'progress'
        | 'kpi'
        | 'pictogram'
        | 'poll'
        | 'connector'
        | 'db-table'
        | 'diagram'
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
    crop?: CropFrame;
    rows?: string[][];
    /** The marks of each cell, by "row,column". */
    cellMarks?: Record<string, TextMark[]>;
    hasHeader?: boolean;
    chart?: ChartData;
    /** The file name of an uploaded video. */
    video?: string;
    /** The id of a YouTube video. */
    youtube?: string;
    /** The file name of an uploaded sound. */
    audio?: string;
    /** Starts playing when the slide is shown. */
    autoplay?: boolean;
    loop?: boolean;
    progress?: ProgressData;
    kpi?: KpiData;
    pictogram?: PictogramData;
    poll?: PollData;
    connector?: ConnectorData;
    send?: SendEffect;
    dbTable?: DbTableData;
    diagram?: DiagramSnapshot;
    link?: string;
    animation?: AnimationName;
    /** The order in which animated items appear. */
    step?: number;
    byLine?: boolean;
    /** When the item comes in, compared with the effect before it. */
    timing?: EffectTiming;
    exit?: ExitEffect;
    motion?: MotionEffect;
    /** Items with the same group are selected and moved together. */
    group?: string;
    /** Cannot be moved or resized on the slide. */
    locked?: boolean;
    /** Not drawn on the slide. */
    hidden?: boolean;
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
    aspect: AspectRatio;
    slides: Slide[];
};

export type PresentationSummary = {
    id: number;
    title: string;
    theme: Theme;
    aspect: AspectRatio;
    status: 'ready' | 'importing' | 'failed';
    import_error: string | null;
    slides_count: number;
    updated_at: string;
    first_slide: Slide | null;
};

export type UploadedImage = { path: string; width: number; height: number };

export type UploadedVideo = { name: string };

export type UploadedAudio = { name: string };
