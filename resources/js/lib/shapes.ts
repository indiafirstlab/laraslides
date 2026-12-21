import type { ShapeName } from '@/types';

export const shapes: { value: ShapeName; label: string; office: string }[] = [
    { value: 'rect', label: 'Rectangle', office: 'rect' },
    { value: 'rounded', label: 'Rounded rectangle', office: 'roundRect' },
    { value: 'ellipse', label: 'Circle', office: 'ellipse' },
    { value: 'triangle', label: 'Triangle', office: 'triangle' },
    { value: 'diamond', label: 'Diamond', office: 'diamond' },
    { value: 'hexagon', label: 'Hexagon', office: 'hexagon' },
    { value: 'star', label: 'Star', office: 'star5' },
    { value: 'heart', label: 'Heart', office: 'heart' },
    { value: 'arrow', label: 'Arrow', office: 'rightArrow' },
    { value: 'chevron', label: 'Chevron', office: 'chevron' },
    {
        value: 'callout',
        label: 'Speech bubble',
        office: 'wedgeRoundRectCallout',
    },
    { value: 'line', label: 'Line', office: 'line' },
    { value: 'arrow-line', label: 'Line with arrow', office: 'line' },
];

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
        case 'arrow': {
            const neck = width - Math.min(width, height / 2);

            return polygon([
                [0, height / 4],
                [neck, height / 4],
                [neck, 0],
                [width, middle],
                [neck, height],
                [neck, height * 0.75],
                [0, height * 0.75],
            ]);
        }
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
        case 'line':
            return `M0 ${middle}H${width}`;
        case 'arrow-line': {
            const head = Math.min(26, width / 2);

            return `M0 ${middle}H${width}M${width - head} ${middle - head * 0.7}L${width} ${middle}L${width - head} ${middle + head * 0.7}`;
        }
    }
}

/** Line icons drawn on a 24 x 24 grid. */
export const slideIcons: Record<string, string> = {
    Check: 'M4 12.5l5 5L20 6.5',
    Cross: 'M6 6l12 12M18 6L6 18',
    Plus: 'M12 5v14M5 12h14',
    Star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z',
    Idea: 'M9 18h6M10 21h4M8.5 15C6.5 13.8 5.5 12 5.5 9.5a6.5 6.5 0 0 1 13 0c0 2.5-1 4.3-3 5.5z',
    Person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7',
    Team: 'M12.5 8.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M15.5 5.3a3.5 3.5 0 0 1 0 6.4M18 14.5c2.2.8 3.5 2.7 3.5 5.5',
    Clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    Calendar: 'M4 6h16v15H4zM4 10.5h16M8 3v5M16 3v5',
    Mail: 'M3 6h18v13H3zM3.5 6.5L12 13l8.5-6.5',
    Phone: 'M7 2.5h10v19H7zM11 18.5h2',
    Computer: 'M3 4h18v12H3zM8 20.5h8M12 16v4.5',
    Home: 'M3 11.5L12 4l9 7.5M5.5 10v10.5h13V10',
    Place: 'M12 21.5c-4-4.5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7.5-7 12ZM14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
    World: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18',
    Lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
    Search: 'M20.5 20.5l-5-5M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    Growth: 'M3 17l6-6 4 4 8-9M15.5 6H21v5.5',
    Money: 'M12 3v18M16.5 7.5C16 6 14.5 5.2 12 5.2c-2.8 0-4.5 1.3-4.5 3.3 0 4.5 9.3 2.3 9.3 7 0 2-1.9 3.3-4.8 3.3-2.7 0-4.4-1-4.9-2.8',
    Target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM12 12h.01',
    Book: 'M12 6.5C10 5 7 4.5 3 4.5V19c4 0 7 .5 9 2 2-1.5 5-2 9-2V4.5c-4 0-7 .5-9 2ZM12 6.5V21',
    Tool: 'M14.5 6.5a4.5 4.5 0 0 1 6-.5l-3 3 .5 2 2 .5 1-1a4.5 4.5 0 0 1-6 4.5L8.5 21.5a2.1 2.1 0 0 1-3-3L12 12a4.5 4.5 0 0 1 2.5-5.5Z',
    Bolt: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
    Leaf: 'M5 19C3 10 9 4 20.5 4 20.5 15 15 21 7 18M4 21.5C6 16 10 12 14.5 9.5',
    Warning: 'M12 4L2.5 20.5h19zM12 10.5v4.5M12 17.8v.1',
    Question:
        'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.2 1-1.2 2M12 16.8v.1',
};
