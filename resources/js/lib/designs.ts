import { layoutSlide } from '@/lib/layouts';
import type { CanvasElement, Slide, SlideColor } from '@/types';

/** An item of a ready-made slide, before it gets its id. */
export type Item = Omit<CanvasElement, 'id'>;

const left = 104;
const wide = 1072;

/** A slide with a heading and the given items below it. */
export function designSlide(heading: string, items: Item[], notes = ''): Slide {
    const made = layoutSlide('heading', { heading }, notes);

    return made.kind === 'canvas'
        ? {
              ...made,
              content: {
                  ...made.content,
                  elements: [
                      ...made.content.elements,
                      ...items.map((item) => ({
                          ...item,
                          id: crypto.randomUUID(),
                      })),
                  ],
              },
          }
        : made;
}

function text(
    changes: Partial<Item> & Pick<Item, 'x' | 'y' | 'width' | 'height'>,
): Item {
    return { type: 'text', size: 24, lineHeight: 1.3, ...changes };
}

/** Text whose first line is bold, as a title above the rest. */
function titled(title: string, rest: string): Pick<Item, 'text' | 'marks'> {
    return {
        text: rest ? `${title}\n${rest}` : title,
        marks: [{ start: 0, end: title.length, bold: true, size: 30 }],
    };
}

/** Columns of equal width that fill the width of the slide. */
function columns(count: number, gap = 32): { x: number; width: number }[] {
    const width = (wide - gap * (count - 1)) / count;

    return Array.from({ length: count }, (_, index) => ({
        x: Math.round(left + index * (width + gap)),
        width: Math.round(width),
    }));
}

export function timelineItems(
    points: { when: string; what: string }[],
): Item[] {
    const line = 400;
    const places = columns(points.length, 24);

    return [
        {
            type: 'shape',
            shape: 'line',
            x: left,
            y: line - 20,
            width: wide,
            height: 40,
            fill: 'ink',
            outlineWidth: 4,
        },
        ...points.flatMap(({ when, what }, index): Item[] => {
            const { x, width } = places[index];
            const middle = x + width / 2;

            return [
                text({
                    x,
                    y: line - 110,
                    width,
                    height: 60,
                    text: when,
                    size: 34,
                    bold: true,
                    color: 'accent',
                    align: 'center',
                    valign: 'bottom',
                    font: 'heading',
                }),
                {
                    type: 'shape',
                    shape: 'ellipse',
                    x: Math.round(middle - 18),
                    y: line - 18,
                    width: 36,
                    height: 36,
                    fill: 'accent',
                    outline: 'background',
                    outlineWidth: 6,
                },
                text({
                    x,
                    y: line + 44,
                    width,
                    height: 160,
                    text: what,
                    align: 'center',
                }),
            ];
        }),
    ];
}

export function comparisonItems(
    sides: [
        { title: string; points: string },
        { title: string; points: string },
    ],
): Item[] {
    const places = columns(2, 96);

    return [
        ...sides.flatMap(({ title, points }, index): Item[] => {
            const { x, width } = places[index];

            return [
                {
                    type: 'shape',
                    shape: 'rounded',
                    x,
                    y: 200,
                    width,
                    height: 90,
                    fill: index === 0 ? 'accent' : 'ink',
                    color: 'background',
                    text: title,
                    size: 34,
                    bold: true,
                    align: 'center',
                    valign: 'middle',
                },
                text({
                    x: x + 16,
                    y: 316,
                    width: width - 32,
                    height: 300,
                    text: points,
                    size: 28,
                    list: 'bullet',
                    lineHeight: 1.5,
                }),
            ];
        }),
        {
            type: 'shape',
            shape: 'ellipse',
            x: 640 - 44,
            y: 201,
            width: 88,
            height: 88,
            fill: 'background',
            outline: 'ink',
            outlineWidth: 4,
            color: 'ink',
            text: 'vs',
            size: 30,
            bold: true,
            align: 'center',
            valign: 'middle',
        },
    ];
}

export function pricingItems(
    plans: { name: string; price: string; per: string; features: string }[],
    highlighted = 1,
): Item[] {
    return columns(plans.length).flatMap(({ x, width }, index): Item[] => {
        const isHighlighted = index === highlighted;
        const { name, price, per, features } = plans[index];
        const ink: SlideColor = isHighlighted ? 'background' : 'ink';

        return [
            {
                type: 'shape',
                shape: 'rounded',
                x,
                y: isHighlighted ? 180 : 200,
                width,
                height: isHighlighted ? 500 : 460,
                fill: isHighlighted ? 'accent' : null,
                outline: isHighlighted ? undefined : 'ink',
                outlineWidth: 2,
            },
            text({
                x: x + 28,
                y: isHighlighted ? 210 : 226,
                width: width - 56,
                height: 40,
                text: name,
                size: 28,
                bold: true,
                color: ink,
            }),
            text({
                x: x + 28,
                y: isHighlighted ? 256 : 270,
                width: width - 56,
                height: 80,
                text: price,
                size: 64,
                bold: true,
                font: 'heading',
                color: isHighlighted ? 'background' : 'accent',
            }),
            text({
                x: x + 28,
                y: isHighlighted ? 336 : 350,
                width: width - 56,
                height: 32,
                text: per,
                size: 20,
                color: ink,
            }),
            text({
                x: x + 28,
                y: isHighlighted ? 392 : 404,
                width: width - 56,
                height: 240,
                text: features,
                size: 22,
                list: 'bullet',
                lineHeight: 1.6,
                color: ink,
            }),
        ];
    });
}

export function teamItems(people: { name: string; role: string }[]): Item[] {
    return columns(people.length, 40).flatMap(({ x, width }, index): Item[] => {
        const photo = Math.min(width, 220);

        return [
            {
                type: 'image',
                placeholder: 'Add a photo',
                fit: 'cover',
                x: Math.round(x + (width - photo) / 2),
                y: 200,
                width: photo,
                height: photo,
            },
            text({
                x,
                y: 200 + photo + 24,
                width,
                height: 40,
                text: people[index].name,
                size: 30,
                bold: true,
                align: 'center',
            }),
            text({
                x,
                y: 200 + photo + 68,
                width,
                height: 70,
                text: people[index].role,
                size: 22,
                align: 'center',
                color: 'accent',
            }),
        ];
    });
}

const swotParts: { title: string; fill: SlideColor; points: string }[] = [
    {
        title: 'Strengths',
        fill: '#1a7f37',
        points: 'What we do better than others\nWhat people praise us for',
    },
    {
        title: 'Weaknesses',
        fill: '#c9252d',
        points: 'Where we fall short\nWhat we should improve',
    },
    {
        title: 'Opportunities',
        fill: '#1f3fd0',
        points: 'Trends we can use\nNeeds nobody meets yet',
    },
    {
        title: 'Threats',
        fill: '#e8590c',
        points: 'What others are doing\nWhat could get in the way',
    },
];

export function swotItems(
    points = swotParts.map(({ points }) => points),
): Item[] {
    const places = columns(2, 24);

    return swotParts.map(({ title, fill }, index): Item => {
        const { x, width } = places[index % 2];

        return {
            type: 'shape',
            shape: 'rounded',
            x,
            y: index < 2 ? 190 : 420,
            width,
            height: 206,
            fill,
            color: '#ffffff',
            size: 24,
            lineHeight: 1.4,
            valign: 'top',
            ...titled(title, points[index]),
        };
    });
}

export function roadmapItems(
    lanes: {
        name: string;
        bars: { from: number; to: number; text: string }[];
    }[],
    periods = ['Q1', 'Q2', 'Q3', 'Q4'],
): Item[] {
    const labelWidth = 220;
    const start = left + labelWidth;
    const span = (wide - labelWidth) / periods.length;
    const row = Math.min(110, 400 / lanes.length);
    const colors: SlideColor[] = ['accent', 'ink', '#00837a', '#6b3fc4'];

    return [
        ...periods.map((period, index): Item =>
            text({
                x: Math.round(start + index * span),
                y: 196,
                width: Math.round(span),
                height: 40,
                text: period,
                size: 26,
                bold: true,
                align: 'center',
                color: 'accent',
            }),
        ),
        ...lanes.flatMap(({ name, bars }, lane): Item[] => {
            const y = Math.round(256 + lane * row);

            return [
                text({
                    x: left,
                    y,
                    width: labelWidth - 16,
                    height: row - 20,
                    text: name,
                    size: 26,
                    bold: true,
                    valign: 'middle',
                }),
                ...bars.map(({ from, to, text: label }): Item => ({
                    type: 'shape',
                    shape: 'rounded',
                    x: Math.round(start + from * span + 6),
                    y,
                    width: Math.round((to - from) * span - 12),
                    height: row - 20,
                    fill: colors[lane % colors.length],
                    color:
                        lane % colors.length === 0 ? 'background' : '#ffffff',
                    text: label,
                    size: 22,
                    bold: true,
                    align: 'center',
                    valign: 'middle',
                })),
            ];
        }),
    ];
}

export function keyNumberItems(
    numbers: { value: string; label: string; change?: string }[],
): Item[] {
    return columns(numbers.length).map(({ x, width }, index): Item => ({
        type: 'kpi',
        x,
        y: 240,
        width,
        height: 260,
        size: 28,
        kpi: { ...numbers[index], trend: 'up' },
    }));
}

export function iconStepItems(
    steps: { icon: string; title: string; text: string }[],
): Item[] {
    return columns(steps.length, 40).flatMap(({ x, width }, index): Item[] => {
        const circle = 150;
        const middle = x + width / 2;

        return [
            {
                type: 'shape',
                shape: 'ellipse',
                x: Math.round(middle - circle / 2),
                y: 200,
                width: circle,
                height: circle,
                fill: 'accent',
            },
            {
                type: 'icon',
                icon: steps[index].icon,
                x: Math.round(middle - 40),
                y: 235,
                width: 80,
                height: 80,
                color: 'background',
            },
            text({
                x,
                y: 380,
                width,
                height: 200,
                align: 'center',
                ...titled(
                    `${index + 1}. ${steps[index].title}`,
                    steps[index].text,
                ),
            }),
        ];
    });
}

/** Ready-made slides that can be added to any presentation. */
export const designs: { label: string; create: () => Slide }[] = [
    {
        label: 'Timeline',
        create: () =>
            designSlide(
                'Our story so far',
                timelineItems([
                    { when: '2023', what: 'The idea' },
                    { when: '2024', what: 'First customers' },
                    { when: '2025', what: 'A team of ten' },
                    { when: '2026', what: 'Across the country' },
                ]),
            ),
    },
    {
        label: 'Comparison',
        create: () =>
            designSlide(
                'Which way to go',
                comparisonItems([
                    {
                        title: 'Option A',
                        points: 'Faster to start\nCosts less\nLess room to grow',
                    },
                    {
                        title: 'Option B',
                        points: 'Takes longer\nCosts more\nGrows with us',
                    },
                ]),
            ),
    },
    {
        label: 'Pricing',
        create: () =>
            designSlide(
                'Plans and prices',
                pricingItems([
                    {
                        name: 'Starter',
                        price: '$0',
                        per: 'per month',
                        features: 'One person\nThe basics\nEmail help',
                    },
                    {
                        name: 'Team',
                        price: '$12',
                        per: 'per person, per month',
                        features:
                            'Up to 20 people\nEverything in Starter\nFast help',
                    },
                    {
                        name: 'Company',
                        price: 'Ask us',
                        per: 'for a quote',
                        features:
                            'Everyone\nYour own setup\nA personal contact',
                    },
                ]),
            ),
    },
    {
        label: 'Team',
        create: () =>
            designSlide(
                'Meet the team',
                teamItems([
                    { name: 'First name', role: 'What they do' },
                    { name: 'First name', role: 'What they do' },
                    { name: 'First name', role: 'What they do' },
                    { name: 'First name', role: 'What they do' },
                ]),
            ),
    },
    {
        label: 'SWOT analysis',
        create: () => designSlide('Where we stand', swotItems()),
    },
    {
        label: 'Roadmap',
        create: () =>
            designSlide(
                'Roadmap',
                roadmapItems([
                    {
                        name: 'Product',
                        bars: [
                            { from: 0, to: 2, text: 'First version' },
                            { from: 2, to: 4, text: 'Mobile app' },
                        ],
                    },
                    {
                        name: 'Sales',
                        bars: [{ from: 1, to: 3, text: 'First market' }],
                    },
                    {
                        name: 'Team',
                        bars: [
                            { from: 0, to: 1, text: 'Hire' },
                            { from: 3, to: 4, text: 'Grow' },
                        ],
                    },
                ]),
            ),
    },
    {
        label: 'Key numbers',
        create: () =>
            designSlide(
                'This year in numbers',
                keyNumberItems([
                    { value: '1,240', label: 'Customers', change: '+18%' },
                    { value: '$3.4M', label: 'Sales', change: '+25%' },
                    {
                        value: '96%',
                        label: 'Happy customers',
                        change: '+2 points',
                    },
                ]),
            ),
    },
    {
        label: 'Steps with icons',
        create: () =>
            designSlide(
                'How it works',
                iconStepItems([
                    {
                        icon: 'Search',
                        title: 'Find',
                        text: 'Look for what you need',
                    },
                    {
                        icon: 'Check',
                        title: 'Choose',
                        text: 'Pick the one that fits',
                    },
                    { icon: 'Growth', title: 'Grow', text: 'See the results' },
                ]),
            ),
    },
];
