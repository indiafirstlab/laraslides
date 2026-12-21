import { layoutSlide } from '@/lib/layouts';
import type { LayoutText } from '@/lib/layouts';
import type { CanvasElement, Slide, SlideLayout, Theme } from '@/types';

type Item = Omit<CanvasElement, 'id'>;

export type Template = {
    name: string;
    description: string;
    theme: Theme;
    slides: () => Slide[];
};

function slide(
    layout: SlideLayout,
    text: LayoutText,
    notes = '',
    items: Item[] = [],
): Slide {
    const made = layoutSlide(layout, text, notes);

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

const area = { x: 104, y: 200, width: 1072, height: 440 };

function chart(data: NonNullable<CanvasElement['chart']>): Item {
    return { type: 'chart', ...area, chart: data };
}

function table(rows: string[][]): Item {
    return {
        type: 'table',
        ...area,
        height: Math.min(440, rows.length * 72),
        rows,
        hasHeader: true,
        size: 28,
    };
}

/** A row of shapes that point to the next one. */
function flow(labels: string[]): Item[] {
    const width = 1072 / labels.length;

    return labels.map((text, index) => ({
        type: 'shape',
        shape: 'chevron',
        x: Math.round(104 + index * width),
        y: 300,
        width: Math.round(width - 8),
        height: 150,
        fill: 'accent',
        color: 'background',
        text,
        size: 28,
        bold: true,
        align: 'center',
        valign: 'middle',
    }));
}

export const templates: Template[] = [
    {
        name: 'Business pitch',
        description: 'Win people over for an idea',
        theme: 'signal',
        slides: () => [
            slide(
                'title',
                { heading: 'Your company', body: 'What you do, in one line' },
                'Say who you are and why you are here.',
            ),
            slide(
                'bullets',
                {
                    heading: 'The problem',
                    body: 'Who has this problem\nWhat it costs them today\nWhy nothing solves it yet',
                },
                'Tell a short story about one real customer.',
            ),
            slide('two-columns', {
                heading: 'Our solution',
                body: 'What it is\n\nDescribe your product in two plain sentences.',
                'body-2':
                    'Why it is better\n\nName the one thing nobody else offers.',
            }),
            slide('heading', { heading: 'How it works' }, '', [
                ...flow(['Sign up', 'Connect', 'Save time']),
            ]),
            slide(
                'heading',
                { heading: 'Sales so far' },
                'These are example numbers. Replace them with yours.',
                [
                    chart({
                        type: 'bar',
                        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
                        series: [
                            { name: 'Example sales', values: [12, 19, 27, 41] },
                        ],
                    }),
                ],
            ),
            slide('heading', { heading: 'What it costs' }, '', [
                table([
                    ['Plan', 'For', 'Price per month'],
                    ['Starter', 'One person', '$0'],
                    ['Team', 'Up to 20 people', '$0'],
                    ['Company', 'Everyone', '$0'],
                ]),
            ]),
            slide('section', {
                heading: 'What we ask for',
                body: 'Your name, email and phone number',
            }),
        ],
    },
    {
        name: 'School project',
        description: 'Explain what you found out',
        theme: 'candy',
        slides: () => [
            slide('title', {
                heading: 'My project',
                body: 'Your name and class',
            }),
            slide(
                'quote',
                {
                    heading: 'What is the question you want to answer?',
                    body: 'My question',
                },
                'Explain why you picked this question.',
            ),
            slide('image-text', {
                heading: 'What I did',
                body: 'Describe your steps and add a photo of your work.',
            }),
            slide('heading', { heading: 'What I found' }, '', [
                chart({
                    type: 'pie',
                    labels: ['First answer', 'Second answer', 'Third answer'],
                    series: [{ name: 'Example results', values: [50, 30, 20] }],
                }),
            ]),
            slide('bullets', {
                heading: 'What I learned',
                body: 'The most surprising thing\nWhat I would do differently\nWhat I want to find out next',
            }),
            slide('section', {
                heading: 'Thank you',
                body: 'Do you have any questions?',
            }),
        ],
    },
    {
        name: 'Status report',
        description: 'Show how the work is going',
        theme: 'daylight',
        slides: () => [
            slide('title', {
                heading: 'Status report',
                body: 'Project name and date',
            }),
            slide(
                'bullets',
                {
                    heading: 'In short',
                    body: 'The most important result\nThe biggest risk\nThe decision we need today',
                },
                'If people remember one slide, it should be this one.',
            ),
            slide('heading', { heading: 'Plan and progress' }, '', [
                chart({
                    type: 'line',
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    series: [
                        {
                            name: 'Example plan',
                            values: [10, 25, 40, 60, 80, 100],
                        },
                        {
                            name: 'Example progress',
                            values: [8, 20, 42, 58, 71, 88],
                        },
                    ],
                }),
            ]),
            slide('heading', { heading: 'Open tasks' }, '', [
                table([
                    ['Task', 'Who', 'Ready by'],
                    ['First task', 'Name', 'Date'],
                    ['Second task', 'Name', 'Date'],
                    ['Third task', 'Name', 'Date'],
                ]),
            ]),
            slide('two-columns', {
                heading: 'Next steps',
                body: 'This month\n\nWhat you will finish',
                'body-2': 'Next month\n\nWhat you will start',
            }),
        ],
    },
    {
        name: 'Lesson',
        description: 'Teach a topic step by step',
        theme: 'chalkboard',
        slides: () => [
            slide('title', {
                heading: 'Today’s lesson',
                body: 'Subject and class',
            }),
            slide('bullets', {
                heading: 'What you will learn',
                body: 'The first goal\nThe second goal\nThe third goal',
            }),
            slide('section', {
                heading: 'What do you know already?',
                body: 'Talk with the person next to you for two minutes',
            }),
            slide('image-text', {
                heading: 'The big idea',
                body: 'Explain one idea and add a picture of it.',
            }),
            slide('heading', { heading: 'Step by step' }, '', [
                ...flow(['Look', 'Try', 'Check', 'Share']),
            ]),
            slide('bullets', {
                heading: 'Your turn',
                body: 'The exercise\nHow long you have\nWhere to hand it in',
            }),
        ],
    },
    {
        name: 'Event',
        description: 'Invite people and share the plan',
        theme: 'sunset',
        slides: () => [
            slide('title', {
                heading: 'Name of the event',
                body: 'Date, time and place',
            }),
            slide('image-text', {
                heading: 'Why you should come',
                body: 'Say what people will see, hear or taste.',
            }),
            slide('heading', { heading: 'The day' }, '', [
                table([
                    ['Time', 'What', 'Where'],
                    ['10:00', 'Welcome', 'Entrance'],
                    ['11:00', 'Main event', 'Big hall'],
                    ['13:00', 'Lunch', 'Garden'],
                ]),
            ]),
            slide('section', {
                heading: 'See you there',
                body: 'How to sign up',
            }),
        ],
    },
];
