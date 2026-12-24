import type { ShapeName } from '@/types';

export type ShapeGroup =
    | 'Basic'
    | 'Arrows'
    | 'Flowchart'
    | 'Callouts and notes'
    | 'Containers and UML'
    | 'Lines and braces';

/**
 * Every shape, with the PowerPoint shape it becomes. Shapes that PowerPoint
 * has nothing like have no Office name and are exported as a picture.
 */
export const shapes: {
    value: ShapeName;
    label: string;
    office: string;
    group: ShapeGroup;
}[] = [
    { value: 'rect', label: 'Rectangle', office: 'rect', group: 'Basic' },
    {
        value: 'rounded',
        label: 'Rounded rectangle',
        office: 'roundRect',
        group: 'Basic',
    },
    { value: 'ellipse', label: 'Circle', office: 'ellipse', group: 'Basic' },
    {
        value: 'triangle',
        label: 'Triangle',
        office: 'triangle',
        group: 'Basic',
    },
    {
        value: 'right-triangle',
        label: 'Right triangle',
        office: 'rtTriangle',
        group: 'Basic',
    },
    { value: 'diamond', label: 'Diamond', office: 'diamond', group: 'Basic' },
    {
        value: 'pentagon',
        label: 'Pentagon',
        office: 'pentagon',
        group: 'Basic',
    },
    { value: 'hexagon', label: 'Hexagon', office: 'hexagon', group: 'Basic' },
    { value: 'octagon', label: 'Octagon', office: 'octagon', group: 'Basic' },
    {
        value: 'trapezoid',
        label: 'Trapezoid',
        office: 'trapezoid',
        group: 'Basic',
    },
    {
        value: 'snip',
        label: 'Cut corner',
        office: 'snip1Rect',
        group: 'Basic',
    },
    { value: 'plus', label: 'Cross', office: 'plus', group: 'Basic' },
    { value: 'donut', label: 'Ring', office: 'donut', group: 'Basic' },
    { value: 'frame', label: 'Frame', office: 'frame', group: 'Basic' },
    { value: 'cube', label: 'Cube', office: 'cube', group: 'Basic' },
    { value: 'star', label: 'Star', office: 'star5', group: 'Basic' },
    {
        value: 'star4',
        label: 'Four-point star',
        office: 'star4',
        group: 'Basic',
    },
    {
        value: 'star6',
        label: 'Six-point star',
        office: 'star6',
        group: 'Basic',
    },
    { value: 'heart', label: 'Heart', office: 'heart', group: 'Basic' },
    { value: 'moon', label: 'Moon', office: 'moon', group: 'Basic' },
    {
        value: 'lightning',
        label: 'Lightning',
        office: 'lightningBolt',
        group: 'Basic',
    },
    { value: 'teardrop', label: 'Drop', office: 'teardrop', group: 'Basic' },
    { value: 'cloud', label: 'Cloud', office: 'cloud', group: 'Basic' },
    {
        value: 'arrow',
        label: 'Arrow right',
        office: 'rightArrow',
        group: 'Arrows',
    },
    {
        value: 'left-arrow',
        label: 'Arrow left',
        office: 'leftArrow',
        group: 'Arrows',
    },
    {
        value: 'up-arrow',
        label: 'Arrow up',
        office: 'upArrow',
        group: 'Arrows',
    },
    {
        value: 'down-arrow',
        label: 'Arrow down',
        office: 'downArrow',
        group: 'Arrows',
    },
    {
        value: 'double-arrow',
        label: 'Arrow both ways',
        office: 'leftRightArrow',
        group: 'Arrows',
    },
    {
        value: 'up-down-arrow',
        label: 'Arrow up and down',
        office: 'upDownArrow',
        group: 'Arrows',
    },
    {
        value: 'quad-arrow',
        label: 'Arrows four ways',
        office: 'quadArrow',
        group: 'Arrows',
    },
    {
        value: 'notched-arrow',
        label: 'Notched arrow',
        office: 'notchedRightArrow',
        group: 'Arrows',
    },
    {
        value: 'bent-arrow',
        label: 'Bent arrow',
        office: 'bentArrow',
        group: 'Arrows',
    },
    { value: 'step', label: 'Step', office: 'homePlate', group: 'Arrows' },
    { value: 'chevron', label: 'Chevron', office: 'chevron', group: 'Arrows' },
    {
        value: 'pill',
        label: 'Start or end',
        office: 'flowChartTerminator',
        group: 'Flowchart',
    },
    {
        value: 'process',
        label: 'Process',
        office: 'flowChartProcess',
        group: 'Flowchart',
    },
    {
        value: 'decision',
        label: 'Decision',
        office: 'flowChartDecision',
        group: 'Flowchart',
    },
    {
        value: 'parallelogram',
        label: 'Input or output',
        office: 'flowChartInputOutput',
        group: 'Flowchart',
    },
    {
        value: 'predefined',
        label: 'Predefined process',
        office: 'flowChartPredefinedProcess',
        group: 'Flowchart',
    },
    { value: 'cylinder', label: 'Database', office: 'can', group: 'Flowchart' },
    {
        value: 'document',
        label: 'Document',
        office: 'flowChartDocument',
        group: 'Flowchart',
    },
    {
        value: 'multi-document',
        label: 'Several documents',
        office: 'flowChartMultidocument',
        group: 'Flowchart',
    },
    {
        value: 'manual-input',
        label: 'Manual input',
        office: 'flowChartManualInput',
        group: 'Flowchart',
    },
    {
        value: 'manual-operation',
        label: 'Manual operation',
        office: 'flowChartManualOperation',
        group: 'Flowchart',
    },
    {
        value: 'preparation',
        label: 'Preparation',
        office: 'flowChartPreparation',
        group: 'Flowchart',
    },
    {
        value: 'delay',
        label: 'Delay',
        office: 'flowChartDelay',
        group: 'Flowchart',
    },
    {
        value: 'display',
        label: 'Display',
        office: 'flowChartDisplay',
        group: 'Flowchart',
    },
    {
        value: 'stored-data',
        label: 'Stored data',
        office: 'flowChartOnlineStorage',
        group: 'Flowchart',
    },
    {
        value: 'internal-storage',
        label: 'Internal storage',
        office: 'flowChartInternalStorage',
        group: 'Flowchart',
    },
    {
        value: 'card',
        label: 'Card',
        office: 'flowChartPunchedCard',
        group: 'Flowchart',
    },
    {
        value: 'tape',
        label: 'Tape',
        office: 'flowChartPunchedTape',
        group: 'Flowchart',
    },
    {
        value: 'off-page',
        label: 'Off-page link',
        office: 'flowChartOffpageConnector',
        group: 'Flowchart',
    },
    {
        value: 'merge',
        label: 'Merge',
        office: 'flowChartMerge',
        group: 'Flowchart',
    },
    {
        value: 'summing-junction',
        label: 'Summing junction',
        office: 'flowChartSummingJunction',
        group: 'Flowchart',
    },
    { value: 'or', label: 'Or', office: 'flowChartOr', group: 'Flowchart' },
    {
        value: 'callout',
        label: 'Speech bubble',
        office: 'wedgeRoundRectCallout',
        group: 'Callouts and notes',
    },
    {
        value: 'rect-callout',
        label: 'Square speech bubble',
        office: 'wedgeRectCallout',
        group: 'Callouts and notes',
    },
    {
        value: 'oval-callout',
        label: 'Round speech bubble',
        office: 'wedgeEllipseCallout',
        group: 'Callouts and notes',
    },
    {
        value: 'note',
        label: 'Note',
        office: '',
        group: 'Callouts and notes',
    },
    {
        value: 'swimlane',
        label: 'Container',
        office: '',
        group: 'Containers and UML',
    },
    {
        value: 'class',
        label: 'Class',
        office: '',
        group: 'Containers and UML',
    },
    {
        value: 'actor',
        label: 'Actor',
        office: '',
        group: 'Containers and UML',
    },
    {
        value: 'package',
        label: 'Package',
        office: '',
        group: 'Containers and UML',
    },
    {
        value: 'component',
        label: 'Component',
        office: '',
        group: 'Containers and UML',
    },
    {
        value: 'folder',
        label: 'Folder',
        office: '',
        group: 'Containers and UML',
    },
    { value: 'line', label: 'Line', office: 'line', group: 'Lines and braces' },
    {
        value: 'arrow-line',
        label: 'Line with arrow',
        office: 'line',
        group: 'Lines and braces',
    },
    {
        value: 'brace-left',
        label: 'Left brace',
        office: 'leftBrace',
        group: 'Lines and braces',
    },
    {
        value: 'brace-right',
        label: 'Right brace',
        office: 'rightBrace',
        group: 'Lines and braces',
    },
    {
        value: 'bracket-left',
        label: 'Left bracket',
        office: 'leftBracket',
        group: 'Lines and braces',
    },
    {
        value: 'bracket-right',
        label: 'Right bracket',
        office: 'rightBracket',
        group: 'Lines and braces',
    },
];

export const shapeGroups: ShapeGroup[] = [
    'Basic',
    'Arrows',
    'Flowchart',
    'Callouts and notes',
    'Containers and UML',
    'Lines and braces',
];

/** The PowerPoint shape, or nothing when it is exported as a picture. */
export function officeShape(shape: ShapeName): string {
    return shapes.find(({ value }) => value === shape)?.office ?? 'rect';
}

/** Shapes drawn with lines only, in the fill color, like a line. */
export function isOutlineOnly(shape: ShapeName | undefined): boolean {
    return (
        shape === 'actor' ||
        shape === 'brace-left' ||
        shape === 'brace-right' ||
        shape === 'bracket-left' ||
        shape === 'bracket-right'
    );
}

function mirrored(
    points: [number, number][],
    width: number,
): [number, number][] {
    return points.map(([x, y]) => [width - x, y]);
}

function flipped(
    points: [number, number][],
    height: number,
): [number, number][] {
    return points.map(([x, y]) => [x, height - y]);
}

/** A page with a wavy bottom edge. */
function documentPath(
    left: number,
    top: number,
    width: number,
    height: number,
): string {
    const wave = Math.min(height * 0.12, 30);
    const bottom = top + height - wave;
    const x = (share: number) => left + width * share;

    return `M${left} ${top}H${left + width}V${bottom}C${x(0.75)} ${bottom - wave * 1.6} ${x(0.6)} ${top + height + wave * 0.6} ${x(0.3)} ${bottom}C${x(0.18)} ${bottom - wave * 0.5} ${x(0.08)} ${bottom - wave * 0.2} ${left} ${bottom + wave * 0.3}Z`;
}

function ellipsePath(width: number, height: number): string {
    const middle = height / 2;

    return `M0 ${middle}A${width / 2} ${middle} 0 1 1 ${width} ${middle}A${width / 2} ${middle} 0 1 1 0 ${middle}Z`;
}

function starPoints(
    width: number,
    height: number,
    points: number,
    inner: number,
): [number, number][] {
    return Array.from({ length: points * 2 }, (_, index) => {
        const radius = index % 2 === 0 ? 1 : inner;
        const angle = (index * Math.PI) / points - Math.PI / 2;

        return [
            (width / 2) * (1 + radius * Math.cos(angle)),
            (height / 2) * (1 + radius * Math.sin(angle)),
        ];
    });
}

/**
 * Lines inside a shape, such as the edges of a cube, drawn on top of it.
 * Empty for most shapes.
 */
export function shapeDetails(
    shape: ShapeName,
    width: number,
    height: number,
): string {
    const short = Math.min(width, height);
    const middle = height / 2;

    switch (shape) {
        case 'cube': {
            const depth = short * 0.25;

            return `M0 ${depth}H${width - depth}V${height}M${width - depth} ${depth}L${width} 0`;
        }
        case 'cylinder': {
            const lid = Math.min(height / 4, width / 3) / 2;

            return `M0 ${lid}A${width / 2} ${lid} 0 0 0 ${width} ${lid}`;
        }
        case 'predefined':
            return `M${width * 0.1} 0V${height}M${width * 0.9} 0V${height}`;
        case 'internal-storage':
            return `M${width * 0.15} 0V${height}M0 ${height * 0.15}H${width}`;
        case 'summing-junction': {
            const across = (width / 2) * Math.SQRT1_2;
            const down = middle * Math.SQRT1_2;

            return `M${width / 2 - across} ${middle - down}L${width / 2 + across} ${middle + down}M${width / 2 + across} ${middle - down}L${width / 2 - across} ${middle + down}`;
        }
        case 'or':
            return `M${width / 2} 0V${height}M0 ${middle}H${width}`;
        case 'note': {
            const fold = short * 0.2;

            return `M${width - fold} 0V${fold}H${width}`;
        }
        case 'swimlane':
            return `M0 ${Math.min(48, height * 0.3)}H${width}`;
        case 'class':
            return `M0 ${Math.min(48, height * 0.3)}H${width}M0 ${height * 0.65}H${width}`;
        default:
            return '';
    }
}

export function isLine(shape: ShapeName | undefined): boolean {
    return shape === 'line' || shape === 'arrow-line';
}

function polygon(points: [number, number][]): string {
    return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}

function roundedRect(width: number, height: number): string {
    const radius = Math.min(width, height) * 0.16;

    return `M${radius} 0H${width - radius}Q${width} 0 ${width} ${radius}V${height - radius}Q${width} ${height} ${width - radius} ${height}H${radius}Q0 ${height} 0 ${height - radius}V${radius}Q0 0 ${radius} 0Z`;
}

function rightArrow(width: number, height: number): [number, number][] {
    const neck = width - Math.min(width, height / 2);

    return [
        [0, height / 4],
        [neck, height / 4],
        [neck, 0],
        [width, height / 2],
        [neck, height],
        [neck, height * 0.75],
        [0, height * 0.75],
    ];
}

/** A path drawn the other way round, left to right. */
function mirrorPath(path: string, width: number): string {
    return path.replace(
        /([MLHQ])([^MLHVQZ]*)/g,
        (_, command: string, values: string) => {
            const numbers = values
                .trim()
                .split(/[\s,]+/)
                .map(Number);

            if (command === 'H') {
                return `H${width - numbers[0]}`;
            }

            return `${command}${numbers
                .map((value, index) =>
                    index % 2 === 0 ? width - value : value,
                )
                .join(' ')}`;
        },
    );
}

/** The outline of a shape as an SVG path of exactly this size. */
export function shapePath(
    shape: ShapeName,
    width: number,
    height: number,
): string {
    const middle = height / 2;
    const short = Math.min(width, height);

    switch (shape) {
        case 'rect':
            return `M0 0H${width}V${height}H0Z`;
        case 'rounded':
            return roundedRect(width, height);
        case 'ellipse':
            return `M0 ${middle}A${width / 2} ${middle} 0 1 1 ${width} ${middle}A${width / 2} ${middle} 0 1 1 0 ${middle}Z`;
        case 'triangle':
            return polygon([
                [width / 2, 0],
                [width, height],
                [0, height],
            ]);
        case 'diamond':
            return polygon([
                [width / 2, 0],
                [width, middle],
                [width / 2, height],
                [0, middle],
            ]);
        case 'hexagon': {
            const inset = short / 4;

            return polygon([
                [inset, 0],
                [width - inset, 0],
                [width, middle],
                [width - inset, height],
                [inset, height],
                [0, middle],
            ]);
        }
        case 'star':
            return polygon(
                Array.from({ length: 10 }, (_, index) => {
                    const radius = index % 2 === 0 ? 1 : 0.382;
                    const angle = (index * Math.PI) / 5 - Math.PI / 2;

                    // A five-pointed star is slightly wider than it is tall.
                    return [
                        (width / 2) * (1 + (radius * Math.cos(angle)) / 0.951),
                        ((1 + radius * Math.sin(angle)) / 1.809) * height,
                    ];
                }),
            );
        case 'heart': {
            const x = (value: number) => (value * width).toFixed(1);
            const y = (value: number) => (value * height).toFixed(1);

            return `M${x(0.5)} ${y(0.25)}C${x(0.62)} ${y(-0.1)} ${x(1)} ${y(-0.05)} ${x(1)} ${y(0.3)}C${x(1)} ${y(0.6)} ${x(0.7)} ${y(0.8)} ${x(0.5)} ${y(1)}C${x(0.3)} ${y(0.8)} 0 ${y(0.6)} 0 ${y(0.3)}C0 ${y(-0.05)} ${x(0.38)} ${y(-0.1)} ${x(0.5)} ${y(0.25)}Z`;
        }
        case 'arrow':
            return polygon(rightArrow(width, height));
        case 'chevron': {
            const inset = short / 2;

            return polygon([
                [0, 0],
                [width - inset, 0],
                [width, middle],
                [width - inset, height],
                [0, height],
                [inset, middle],
            ]);
        }
        case 'callout':
            return `${roundedRect(width, height)}${polygon([
                [width * 0.17, height - 1],
                [width * 0.29, height * 1.125],
                [width * 0.42, height - 1],
            ])}`;
        case 'pill': {
            const radius = Math.min(middle, width / 2);

            return `M${radius} 0H${width - radius}A${radius} ${middle} 0 0 1 ${width - radius} ${height}H${radius}A${radius} ${middle} 0 0 1 ${radius} 0Z`;
        }
        case 'parallelogram': {
            const slant = Math.min(width / 4, height / 2);

            return polygon([
                [slant, 0],
                [width, 0],
                [width - slant, height],
                [0, height],
            ]);
        }
        case 'cylinder': {
            const lid = Math.min(height / 4, width / 3) / 2;
            const half = width / 2;

            return `M0 ${lid}A${half} ${lid} 0 0 1 ${width} ${lid}V${height - lid}A${half} ${lid} 0 0 1 0 ${height - lid}Z`;
        }
        case 'document': {
            const wave = Math.min(height * 0.12, 30);
            const bottom = height - wave;

            return `M0 0H${width}V${bottom}C${width * 0.75} ${bottom - wave * 1.6} ${width * 0.6} ${height + wave * 0.6} ${width * 0.3} ${bottom}C${width * 0.18} ${bottom - wave * 0.5} ${width * 0.08} ${bottom - wave * 0.2} 0 ${bottom + wave * 0.3}Z`;
        }
        case 'cloud': {
            const x = (value: number) => (value * width).toFixed(1);
            const y = (value: number) => (value * height).toFixed(1);

            return `M${x(0.25)} ${y(0.86)}C${x(0.04)} ${y(0.86)} ${x(0)} ${y(0.56)} ${x(0.17)} ${y(0.48)}C${x(0.12)} ${y(0.22)} ${x(0.36)} ${y(0.1)} ${x(0.48)} ${y(0.24)}C${x(0.56)} ${y(0.04)} ${x(0.84)} ${y(0.08)} ${x(0.82)} ${y(0.32)}C${x(1)} ${y(0.34)} ${x(1.02)} ${y(0.82)} ${x(0.78)} ${y(0.86)}Z`;
        }
        case 'right-triangle':
            return polygon([
                [0, 0],
                [0, height],
                [width, height],
            ]);
        case 'pentagon':
            return polygon([
                [width / 2, 0],
                [width, height * 0.38],
                [width * 0.81, height],
                [width * 0.19, height],
                [0, height * 0.38],
            ]);
        case 'octagon': {
            const inset = short * 0.29;

            return polygon([
                [inset, 0],
                [width - inset, 0],
                [width, inset],
                [width, height - inset],
                [width - inset, height],
                [inset, height],
                [0, height - inset],
                [0, inset],
            ]);
        }
        case 'trapezoid': {
            const inset = Math.min(width / 4, height / 2);

            return polygon([
                [inset, 0],
                [width - inset, 0],
                [width, height],
                [0, height],
            ]);
        }
        case 'snip': {
            const cut = short * 0.2;

            return polygon([
                [0, 0],
                [width - cut, 0],
                [width, cut],
                [width, height],
                [0, height],
            ]);
        }
        case 'plus': {
            const half = short / 6;
            const [centerX, centerY] = [width / 2, middle];

            return polygon([
                [centerX - half, 0],
                [centerX + half, 0],
                [centerX + half, centerY - half],
                [width, centerY - half],
                [width, centerY + half],
                [centerX + half, centerY + half],
                [centerX + half, height],
                [centerX - half, height],
                [centerX - half, centerY + half],
                [0, centerY + half],
                [0, centerY - half],
                [centerX - half, centerY - half],
            ]);
        }
        case 'donut': {
            const ring = short * 0.25;

            // The hole goes the other way round, so it stays empty.
            return `${ellipsePath(width, height)}M${ring} ${middle}A${width / 2 - ring} ${middle - ring} 0 1 0 ${width - ring} ${middle}A${width / 2 - ring} ${middle - ring} 0 1 0 ${ring} ${middle}Z`;
        }
        case 'frame': {
            const border = short * 0.12;

            return `M0 0H${width}V${height}H0ZM${border} ${border}V${height - border}H${width - border}V${border}Z`;
        }
        case 'cube': {
            const depth = short * 0.25;

            return polygon([
                [0, depth],
                [depth, 0],
                [width, 0],
                [width, height - depth],
                [width - depth, height],
                [0, height],
            ]);
        }
        case 'star4':
            return polygon(starPoints(width, height, 4, 0.38));
        case 'star6':
            return polygon(starPoints(width, height, 6, 0.55));
        case 'moon':
            return `M${width} 0A${width} ${middle} 0 0 0 ${width} ${height}A${width * 0.55} ${middle} 0 0 1 ${width} 0Z`;
        case 'lightning':
            return polygon(
                (
                    [
                        [0.39, 0],
                        [0.62, 0.3],
                        [0.54, 0.33],
                        [0.8, 0.58],
                        [0.72, 0.61],
                        [1, 1],
                        [0.48, 0.67],
                        [0.56, 0.64],
                        [0.18, 0.42],
                        [0.28, 0.38],
                        [0, 0.17],
                    ] as [number, number][]
                ).map(([x, y]) => [x * width, y * height]),
            );
        case 'teardrop':
            return `M${width / 2} 0H${width}V${middle}A${width / 2} ${middle} 0 1 1 ${width / 2} 0Z`;
        case 'left-arrow':
        case 'up-arrow':
        case 'down-arrow': {
            if (shape === 'left-arrow') {
                return polygon(mirrored(rightArrow(width, height), width));
            }

            const head = Math.min(height, width / 2);
            const up: [number, number][] = [
                [width / 4, height],
                [width / 4, head],
                [0, head],
                [width / 2, 0],
                [width, head],
                [width * 0.75, head],
                [width * 0.75, height],
            ];

            return polygon(shape === 'up-arrow' ? up : flipped(up, height));
        }
        case 'double-arrow': {
            const head = Math.min(width / 3, height / 2);

            return polygon([
                [0, middle],
                [head, 0],
                [head, height / 4],
                [width - head, height / 4],
                [width - head, 0],
                [width, middle],
                [width - head, height],
                [width - head, height * 0.75],
                [head, height * 0.75],
                [head, height],
            ]);
        }
        case 'up-down-arrow': {
            const head = Math.min(height / 3, width / 2);

            return polygon([
                [width / 2, 0],
                [width, head],
                [width * 0.75, head],
                [width * 0.75, height - head],
                [width, height - head],
                [width / 2, height],
                [0, height - head],
                [width / 4, height - head],
                [width / 4, head],
                [0, head],
            ]);
        }
        case 'quad-arrow': {
            const shaft = short * 0.1;
            const wing = short * 0.2;
            const head = short * 0.2;
            const [centerX, centerY] = [width / 2, middle];

            return polygon([
                [centerX, 0],
                [centerX + wing, head],
                [centerX + shaft, head],
                [centerX + shaft, centerY - shaft],
                [width - head, centerY - shaft],
                [width - head, centerY - wing],
                [width, centerY],
                [width - head, centerY + wing],
                [width - head, centerY + shaft],
                [centerX + shaft, centerY + shaft],
                [centerX + shaft, height - head],
                [centerX + wing, height - head],
                [centerX, height],
                [centerX - wing, height - head],
                [centerX - shaft, height - head],
                [centerX - shaft, centerY + shaft],
                [head, centerY + shaft],
                [head, centerY + wing],
                [0, centerY],
                [head, centerY - wing],
                [head, centerY - shaft],
                [centerX - shaft, centerY - shaft],
                [centerX - shaft, head],
                [centerX - wing, head],
            ]);
        }
        case 'notched-arrow':
            return polygon([
                ...rightArrow(width, height),
                [Math.min(width * 0.15, height / 4), middle],
            ]);
        case 'bent-arrow': {
            const wing = short * 0.25;
            const shaft = wing;
            const head = short * 0.3;

            return polygon([
                [0, height],
                [0, wing - shaft / 2],
                [width - head, wing - shaft / 2],
                [width - head, 0],
                [width, wing],
                [width - head, wing * 2],
                [width - head, wing + shaft / 2],
                [shaft, wing + shaft / 2],
                [shaft, height],
            ]);
        }
        case 'step': {
            const inset = Math.min(short / 2, width / 3);

            return polygon([
                [0, 0],
                [width - inset, 0],
                [width, middle],
                [width - inset, height],
                [0, height],
            ]);
        }
        case 'process':
            return `M0 0H${width}V${height}H0Z`;
        case 'decision':
            return polygon([
                [width / 2, 0],
                [width, middle],
                [width / 2, height],
                [0, middle],
            ]);
        case 'predefined':
        case 'internal-storage':
        case 'swimlane':
        case 'class':
            return `M0 0H${width}V${height}H0Z`;
        case 'multi-document': {
            const offset = short * 0.1;
            const [pageWidth, pageHeight] = [
                width - 2 * offset,
                height - 2 * offset,
            ];
            // Only the edges of the pages behind show above and beside it.
            const behind = (left: number, top: number) =>
                polygon([
                    [left, top + offset],
                    [left, top],
                    [left + pageWidth, top],
                    [left + pageWidth, top + pageHeight * 0.8],
                    [left + pageWidth - offset, top + pageHeight * 0.8],
                    [left + pageWidth - offset, top + offset],
                ]);

            return [
                behind(2 * offset, 0),
                behind(offset, offset),
                documentPath(0, 2 * offset, pageWidth, pageHeight),
            ].join('');
        }
        case 'manual-input':
            return polygon([
                [0, height * 0.2],
                [width, 0],
                [width, height],
                [0, height],
            ]);
        case 'manual-operation':
            return polygon([
                [0, 0],
                [width, 0],
                [width * 0.8, height],
                [width * 0.2, height],
            ]);
        case 'preparation': {
            const inset = Math.min(width * 0.2, middle);

            return polygon([
                [inset, 0],
                [width - inset, 0],
                [width, middle],
                [width - inset, height],
                [inset, height],
                [0, middle],
            ]);
        }
        case 'delay':
            return `M0 0H${width / 2}A${width / 2} ${middle} 0 0 1 ${width / 2} ${height}H0Z`;
        case 'display':
            return `M0 ${middle}L${width * 0.17} 0H${width * 0.83}A${width * 0.17} ${middle} 0 0 1 ${width * 0.83} ${height}H${width * 0.17}Z`;
        case 'stored-data':
            return `M${width * 0.17} 0H${width}A${width * 0.17} ${middle} 0 0 0 ${width} ${height}H${width * 0.17}A${width * 0.17} ${middle} 0 0 1 ${width * 0.17} 0Z`;
        case 'card':
            return polygon([
                [width * 0.2, 0],
                [width, 0],
                [width, height],
                [0, height],
                [0, height * 0.2],
            ]);
        case 'tape': {
            const x = (share: number) => width * share;
            const y = (share: number) => height * share;

            return `M0 ${y(0.1)}C${x(0.25)} ${y(-0.1)} ${x(0.25)} ${y(0.3)} ${x(0.5)} ${y(0.1)}C${x(0.75)} ${y(-0.1)} ${x(0.75)} ${y(0.3)} ${width} ${y(0.1)}V${y(0.9)}C${x(0.75)} ${y(1.1)} ${x(0.75)} ${y(0.7)} ${x(0.5)} ${y(0.9)}C${x(0.25)} ${y(1.1)} ${x(0.25)} ${y(0.7)} 0 ${y(0.9)}Z`;
        }
        case 'off-page':
            return polygon([
                [0, 0],
                [width, 0],
                [width, height * 0.8],
                [width / 2, height],
                [0, height * 0.8],
            ]);
        case 'merge':
            return polygon([
                [0, 0],
                [width, 0],
                [width / 2, height],
            ]);
        case 'summing-junction':
        case 'or':
            return ellipsePath(width, height);
        case 'rect-callout':
            return polygon([
                [0, 0],
                [width, 0],
                [width, height * 0.8],
                [width * 0.42, height * 0.8],
                [width * 0.2, height],
                [width * 0.28, height * 0.8],
                [0, height * 0.8],
            ]);
        case 'oval-callout':
            return `${ellipsePath(width, height * 0.82)}${polygon([
                [width * 0.24, height * 0.68],
                [width * 0.14, height],
                [width * 0.42, height * 0.78],
            ])}`;
        case 'note': {
            const fold = short * 0.2;

            return polygon([
                [0, 0],
                [width - fold, 0],
                [width, fold],
                [width, height],
                [0, height],
            ]);
        }
        case 'actor': {
            const radius = Math.min(width / 4, height * 0.12);
            const neck = radius * 2 + height * 0.02;

            return `M${width / 2 - radius} ${radius}A${radius} ${radius} 0 1 1 ${width / 2 + radius} ${radius}A${radius} ${radius} 0 1 1 ${width / 2 - radius} ${radius}ZM${width / 2} ${neck}V${height * 0.62}M0 ${height * 0.36}H${width}M${width / 2} ${height * 0.62}L0 ${height}M${width / 2} ${height * 0.62}L${width} ${height}`;
        }
        case 'package': {
            const tab = Math.min(28, height * 0.2);

            return `M0 ${tab}H${width}V${height}H0ZM0 0H${width * 0.35}V${tab}H0Z`;
        }
        case 'component':
            return `M${width * 0.12} 0H${width}V${height}H${width * 0.12}ZM0 ${height * 0.2}H${width * 0.24}V${height * 0.35}H0ZM0 ${height * 0.55}H${width * 0.24}V${height * 0.7}H0Z`;
        case 'folder': {
            const tab = Math.min(28, height * 0.15);

            return `M0 0H${width * 0.4}L${width * 0.47} ${tab}H${width}V${height}H0Z`;
        }
        case 'brace-left':
        case 'brace-right': {
            const half = width / 2;
            const brace = `M${width} 0Q${half} 0 ${half} ${height * 0.1}V${height * 0.42}Q${half} ${middle} 0 ${middle}Q${half} ${middle} ${half} ${height * 0.58}V${height * 0.9}Q${half} ${height} ${width} ${height}`;

            return shape === 'brace-left' ? brace : mirrorPath(brace, width);
        }
        case 'bracket-left':
            return `M${width} 0H0V${height}H${width}`;
        case 'bracket-right':
            return `M0 0H${width}V${height}H0`;
        case 'line':
            return `M0 ${middle}H${width}`;
        case 'arrow-line': {
            const head = Math.min(26, width / 2);

            return `M0 ${middle}H${width}M${width - head} ${middle - head * 0.7}L${width} ${middle}L${width - head} ${middle + head * 0.7}`;
        }
    }
}

/** Line icons drawn on a 24 x 24 grid. */
/** Icons for slides, drawn with lines on a 24 by 24 grid, in groups. */
export const iconGroups: { label: string; icons: Record<string, string> }[] = [
    {
        label: 'Basics',
        icons: {
            Check: 'M4 12.5l5 5L20 6.5',
            Cross: 'M6 6l12 12M18 6L6 18',
            Plus: 'M12 5v14M5 12h14',
            Minus: 'M5 12h14',
            Star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z',
            Heart: 'M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 6.8a4.5 4.5 0 0 1 8 2.7C20 15.4 12 20 12 20Z',
            Like: 'M7 10.5v10H3.5v-10zM7 10.5l4-7.5c1.5 0 2.5 1 2.5 2.5V9h5.5a2 2 0 0 1 2 2.3l-1.3 7.5a2 2 0 0 1-2 1.7H7',
            Flag: 'M5 21V4M5 4h12l-2.5 4.5L17 13H5',
            Bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4',
            Bookmark: 'M6 3.5h12V21l-6-4.5L6 21z',
            Info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5M12 7.8v.1',
            Question:
                'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.2 1-1.2 2M12 16.8v.1',
            Warning: 'M12 4L2.5 20.5h19zM12 10.5v4.5M12 17.8v.1',
            Eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
            Link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
            Filter: 'M3.5 5h17l-6.5 8v6l-4 2v-8z',
            Settings:
                'M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4',
            Share: 'M20.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM8.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM20.5 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1',
            Refresh: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5',
        },
    },
    {
        label: 'Arrows and change',
        icons: {
            'Arrow right': 'M4 12h16M14 6l6 6-6 6',
            'Arrow up': 'M12 20V4M6 10l6-6 6 6',
            'Arrow down': 'M12 4v16M6 14l6 6 6-6',
            Growth: 'M3 17l6-6 4 4 8-9M15.5 6H21v5.5',
            Decline: 'M3 7l6 6 4-4 8 9M15.5 18H21v-5.5',
            Download: 'M12 3.5v12M7 10.5l5 5 5-5M4 20.5h16',
            Upload: 'M12 15.5v-12M7 8.5l5-5 5 5M4 20.5h16',
            Send: 'M21 3L3 10.5l7 3 3 7zM10 13.5L21 3',
            Infinity:
                'M12 12c-2-3-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1 5.5-4Zm0 0c2 3 3.5 4 5.5 4a4 4 0 0 0 0-8c-2 0-3.5 1-5.5 4Z',
        },
    },
    {
        label: 'People',
        icons: {
            Person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7',
            Team: 'M12.5 8.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M15.5 5.3a3.5 3.5 0 0 1 0 6.4M18 14.5c2.2.8 3.5 2.7 3.5 5.5',
            Chat: 'M4 5h16v11H9l-5 4z',
            Megaphone:
                'M3.5 10v4h3l8 4.5v-13l-8 4.5zM6.5 14l1.5 5.5h2.5L9.5 15M18 9.5a3.5 3.5 0 0 1 0 5',
            Smile: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.1M15 9.5v.1',
            Award: 'M17 9a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM8.5 13l-1.5 8 5-2.5 5 2.5-1.5-8',
            Trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8.5 21h7M9.5 18h5',
            Graduation:
                'M2 9l10-5 10 5-10 5zM6 11v5c3.5 2.5 8.5 2.5 12 0v-5M22 9v5',
            Presentation: 'M3 4h18M4.5 4v11h15V4M12 15v3M8.5 21l3.5-3 3.5 3',
            Accessibility:
                'M14 4.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM5 8.5l7 1.5 7-1.5M12 10v5M9 21l3-6 3 6',
        },
    },
    {
        label: 'Business',
        icons: {
            Money: 'M12 3v18M16.5 7.5C16 6 14.5 5.2 12 5.2c-2.8 0-4.5 1.3-4.5 3.3 0 4.5 9.3 2.3 9.3 7 0 2-1.9 3.3-4.8 3.3-2.7 0-4.4-1-4.9-2.8',
            Wallet: 'M3.5 6.5a2 2 0 0 1 2-2H17v4M3.5 6.5V19h17V8.5h-15a2 2 0 0 1-2-2ZM16.5 14h.1',
            Card: 'M3 5.5h18v13H3zM3 9.5h18M6.5 15h4',
            Cart: 'M3 4h2.5l2.2 11h10.8l2-8H6.6M10 19.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0ZM18 19.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0Z',
            Tag: 'M3.5 3.5h8l9 9-8 8-9-9zM8.5 8.5h.1',
            Briefcase: 'M3 7.5h18V20H3zM8.5 7.5V5h7v2.5M3 13h18',
            'Bar chart': 'M4 21h16M6 21v-7h3v7M10.5 21V6h3v15M15 21V11h3v10',
            'Pie chart': 'M12 3a9 9 0 1 0 9 9h-9zM14.5 2.5v7h7a7 7 0 0 0-7-7Z',
            Target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM12 12h.01',
            Building:
                'M5 21V3.5h10V21M15 9h4v12M3 21h18M8.5 7.5h3M8.5 11.5h3M8.5 15.5h3',
            Factory: 'M3 21V11l5 3v-3l5 3v-3l5 3V4h3v17zM7 17.5h2M12 17.5h2',
            Shop: 'M2.5 9L4 4h16l1.5 5zM4.5 9v12h15V9M9.5 21v-6h5v6',
            Rocket: 'M12 2.5c3.5 2.5 5 6.5 4 11.5H8c-1-5 .5-9 4-11.5ZM8.3 12L5 15.5V19l3.5-2M15.7 12l3.3 3.5V19l-3.5-2M10 17.5l2 4 2-4M13.5 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
            Key: 'M12.5 15a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM11.2 11.8L20 3M16.5 6.5L19 9M14 9l2 2',
            Shield: 'M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
            Lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
            Balance:
                'M12 4v17M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
            Diamond:
                'M6 3.5h12l3.5 5-9.5 12-9.5-12zM2.5 8.5h19M9.5 3.5L8 8.5l4 12 4-12-1.5-5',
            Gift: 'M4 9h16v4H4zM5.5 13h13v8h-13zM12 9v12M12 9C10.5 6 7 4.5 7 6.5S10 9 12 9ZM12 9c1.5-3 5-4.5 5-2.5S14 9 12 9Z',
        },
    },
    {
        label: 'Time and places',
        icons: {
            Clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
            Hourglass:
                'M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9',
            Calendar: 'M4 6h16v15H4zM4 10.5h16M8 3v5M16 3v5',
            Place: 'M12 21.5c-4-4.5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7.5-7 12ZM14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
            Map: 'M3 6l6-2.5L15 6l6-2.5V18l-6 2.5-6-2.5-6 2.5zM9 3.5V18M15 6v14.5',
            World: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18',
            Compass:
                'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15.5 8.5l-2 5-5 2 2-5z',
            Home: 'M3 11.5L12 4l9 7.5M5.5 10v10.5h13V10',
            Truck: 'M2.5 6h11v10h-11zM13.5 9.5h4l3.5 3.5V16h-7.5M7.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM19 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
            Car: 'M5.5 17.5h-2v-5L6 7.5h12l2.5 5v5h-2M9.5 17.5h5M3.5 12.5h17M9.5 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM18.5 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
        },
    },
    {
        label: 'Technology',
        icons: {
            Computer: 'M3 4h18v12H3zM8 20.5h8M12 16v4.5',
            Phone: 'M7 2.5h10v19H7zM11 18.5h2',
            Mail: 'M3 6h18v13H3zM3.5 6.5L12 13l8.5-6.5',
            Search: 'M20.5 20.5l-5-5M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
            Battery: 'M2.5 7.5h16v9h-16zM21.5 10.5v3M5.5 10.5v3M8.5 10.5v3',
            Plug: 'M8 3v5M16 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3.5',
            Robot: 'M5 8.5h14V19H5zM12 8.5V5M12 4.5h.01M2.5 12.5v3M21.5 12.5v3M9 13v.5M15 13v.5M9.5 16h5',
            Camera: 'M3 7.5h4l2-3h6l2 3h4V19H3zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
            Video: 'M3 6.5h12.5v11H3zM15.5 10.5l5.5-3v9l-5.5-3',
            Microphone:
                'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7',
            Music: 'M9 18V5.5l11-2V16M9 9.5l11-2M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
            Picture:
                'M3.5 4.5h17v15h-17zM3.5 16l5-5 4 4 2.5-2.5 5.5 5.5M16.5 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
            Layers: 'M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
        },
    },
    {
        label: 'Software and networks',
        icons: {
            Server: 'M4 4h16v7H4zM4 13h16v7H4zM7.5 7.5h.01M7.5 16.5h.01M11 7.5h6M11 16.5h6',
            Storage: 'M3 13h18v6H3zM3 13l3-8h12l3 8M17 16h.01M13.5 16h.01',
            Code: 'M8.5 7l-5 5 5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15',
            Database:
                'M19.5 6c0 1.7-3.4 3-7.5 3S4.5 7.7 4.5 6 7.9 3 12 3s7.5 1.3 7.5 3ZM4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3',
            Cloud: 'M7 18.5a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5 3.75 3.75 0 0 1-.5 7.5z',
            Wifi: 'M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
            Chip: 'M7 7h10v10H7zM10 10h4v4h-4zM9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4',
            Terminal: 'M3 4.5h18v15H3zM7 9.5l3 2.5-3 2.5M12 15h5',
            'Code file':
                'M6 2.5h8.5l4 4v15H6zM14 2.5V7h4.5M10.5 12l-2 2 2 2M13.5 12l2 2-2 2',
            API: 'M9 4H8a2 2 0 0 0-2 2v3.5L4 12l2 2.5V18a2 2 0 0 0 2 2h1M15 4h1a2 2 0 0 1 2 2v3.5l2 2.5-2 2.5V18a2 2 0 0 1-2 2h-1',
            Bug: 'M8 9.5a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0zM9.5 6.5L8 4M14.5 6.5L16 4M8 11H4M16 11h4M8 15H4.5M16 15h3.5M12 10v8.5',
            'Git branch':
                'M8 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM20 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6 7v10M18 9a6 6 0 0 1-6 6H8.5a2.5 2.5 0 0 0-2.5 2',
            Commit: 'M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM3 12h5.5M15.5 12H21',
            Package:
                'M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5zM3.5 7.25L12 12l8.5-4.75M12 12v9.5',
            Deploy: 'M7 18.5a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5 3.75 3.75 0 0 1-.5 7.5zM12 16v-5.5M9.5 13l2.5-2.5 2.5 2.5',
            Browser:
                'M3 4.5h18v15H3zM3 8.5h18M6 6.5h.01M8.5 6.5h.01M11 6.5h.01',
            Laptop: 'M5 5h14v10H5zM2.5 19h19L20 15H4z',
            Keyboard:
                'M2.5 6.5h19v11h-19zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10',
            Dashboard: 'M3 4h7v9H3zM14 4h7v5h-7zM14 13h7v7h-7zM3 17h7v3H3z',
            Hierarchy:
                'M9.5 3h5v4h-5zM3 17h5v4H3zM9.5 17h5v4h-5zM16 17h5v4h-5zM12 7v10M5.5 17v-3.5h13V17',
            Network:
                'M14 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM21 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 7v5M12 12l-5.6 5.6M12 12l5.6 5.6',
            Router: 'M3 13.5h18V19H3zM6.5 16.3h.01M10 16.3h.01M14 16.3h4M7 13.5V9M17 13.5V9',
            Signal: 'M5 20v-3M10 20v-7M15 20V9M20 20V5',
            Firewall:
                'M3 4h18v16H3zM3 9.3h18M3 14.7h18M9 4v5.3M15 4v5.3M6 9.3v5.4M12 9.3v5.4M18 9.3v5.4M9 14.7V20M15 14.7V20',
            Speed: 'M3.5 16a8.5 8.5 0 0 1 17 0M12 16l4-5M3.5 16h2M18.5 16h2',
            Toggle: 'M2.5 12a5 5 0 0 1 5-5h9a5 5 0 0 1 0 10h-9a5 5 0 0 1-5-5ZM19 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
            'QR code':
                'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
            AI: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
        },
    },
    {
        label: 'Work and ideas',
        icons: {
            Idea: 'M9 18h6M10 21h4M8.5 15C6.5 13.8 5.5 12 5.5 9.5a6.5 6.5 0 0 1 13 0c0 2.5-1 4.3-3 5.5z',
            Bolt: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
            Tool: 'M14.5 6.5a4.5 4.5 0 0 1 6-.5l-3 3 .5 2 2 .5 1-1a4.5 4.5 0 0 1-6 4.5L8.5 21.5a2.1 2.1 0 0 1-3-3L12 12a4.5 4.5 0 0 1 2.5-5.5Z',
            Book: 'M12 6.5C10 5 7 4.5 3 4.5V19c4 0 7 .5 9 2 2-1.5 5-2 9-2V4.5c-4 0-7 .5-9 2ZM12 6.5V21',
            Pencil: 'M4 20l1-4.5L16 4.5 19.5 8 8.5 19zM13.5 7l3.5 3.5',
            Document: 'M6 2.5h8.5l4 4v15H6zM14 2.5V7h4.5M9 12h6M9 16h6',
            Folder: 'M3 6h6.5l2 2.5H21V19H3z',
            Clipboard: 'M8 4.5H5.5V21h13V4.5H16M8.5 3h7v3h-7zM9 13l2 2 4-4',
            Checklist:
                'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9',
            Magnet: 'M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4',
            Coffee: 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5V6M12 3.5V6',
            Health: 'M3 12h4l2-4 3.5 8 2.5-4h6',
            Medical: 'M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z',
        },
    },
    {
        label: 'Nature',
        icons: {
            Leaf: 'M5 19C3 10 9 4 20.5 4 20.5 15 15 21 7 18M4 21.5C6 16 10 12 14.5 9.5',
            Tree: 'M7.5 15a4.5 4.5 0 0 1-.6-9A5.2 5.2 0 0 1 17.1 6a4.5 4.5 0 0 1-.6 9zM12 21.5V11M12 15.5l-2.5-2M12 14l2.5-2',
            Sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
            Moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5Z',
            Drop: 'M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z',
            Fire: 'M12 21.5c-3.9 0-7-2.8-7-6.5 0-4.5 4-6.5 4.5-11 3 2 4 4.5 4 6.5 1-.5 2-1.8 2.3-3 1.8 1.6 3.2 4.3 3.2 7.5 0 3.7-3.1 6.5-7 6.5Z',
            Mountain: 'M2.5 20l7-12 4 6.5 2.5-3.5 5.5 9z',
        },
    },
];

/** Every icon by its name. Saved slides refer to icons by these names. */
export const slideIcons: Record<string, string> = Object.assign(
    {},
    ...iconGroups.map(({ icons }) => icons),
);
