import {
    comparisonItems,
    designSlide,
    iconStepItems,
    keyNumberItems,
    pricingItems,
    roadmapItems,
    swotItems,
    teamItems,
    timelineItems,
} from '@/lib/designs';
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
    {
        name: 'Startup pitch',
        description: 'Raise money for a new company',
        theme: 'ink',
        slides: () => [
            slide(
                'title',
                {
                    heading: 'Company name',
                    body: 'The one line that says it all',
                },
                'Open with the problem, not with yourself.',
            ),
            slide('bullets', {
                heading: 'The problem',
                body: 'Who suffers from it\nHow often it happens\nWhat it costs them',
            }),
            designSlide(
                'How it works',
                iconStepItems([
                    {
                        icon: 'Idea',
                        title: 'Sign up',
                        text: 'In under a minute',
                    },
                    {
                        icon: 'Bolt',
                        title: 'Connect',
                        text: 'Your tools, at once',
                    },
                    {
                        icon: 'Growth',
                        title: 'Grow',
                        text: 'See results in a week',
                    },
                ]),
            ),
            designSlide(
                'Traction',
                keyNumberItems([
                    { value: '2,400', label: 'Users', change: '+40% a month' },
                    { value: '$38K', label: 'Monthly sales', change: '+22%' },
                    {
                        value: '4%',
                        label: 'Leave each month',
                        change: 'Falling',
                    },
                ]),
                'These are example numbers. Replace them with yours.',
            ),
            slide('heading', { heading: 'The market' }, '', [
                chart({
                    type: 'funnel',
                    labels: [
                        'Everyone with the problem',
                        'Can pay',
                        'We can reach',
                    ],
                    series: [
                        { name: 'Example people', values: [5000, 1800, 600] },
                    ],
                }),
            ]),
            designSlide(
                'The team',
                teamItems([
                    { name: 'Founder', role: 'Chief executive' },
                    { name: 'Founder', role: 'Technology' },
                    { name: 'First hire', role: 'Sales' },
                ]),
            ),
            designSlide(
                'Roadmap',
                roadmapItems([
                    {
                        name: 'Product',
                        bars: [
                            { from: 0, to: 2, text: 'Version 2' },
                            { from: 2, to: 4, text: 'Mobile' },
                        ],
                    },
                    {
                        name: 'Growth',
                        bars: [{ from: 1, to: 4, text: 'Two new markets' }],
                    },
                ]),
            ),
            slide('section', {
                heading: 'We are raising $2M',
                body: 'To grow the team and reach two new markets',
            }),
        ],
    },
    {
        name: 'Portfolio',
        description: 'Show your best work',
        theme: 'poster',
        slides: () => [
            slide('title', { heading: 'Your name', body: 'What you make' }),
            slide('image-text', {
                heading: 'About me',
                body: 'Where you work, what you love to make and who you make it for.',
            }),
            slide('image-text', {
                heading: 'Project one',
                body: 'The question, what you did and what came of it.',
            }),
            slide('image-text', {
                heading: 'Project two',
                body: 'The question, what you did and what came of it.',
            }),
            designSlide(
                'How I work',
                iconStepItems([
                    {
                        icon: 'Search',
                        title: 'Listen',
                        text: 'Understand the need',
                    },
                    { icon: 'Idea', title: 'Sketch', text: 'Try many ideas' },
                    {
                        icon: 'Check',
                        title: 'Make',
                        text: 'Finish the best one',
                    },
                ]),
            ),
            slide('quote', {
                heading: 'Something kind a client said about your work.',
                body: 'Name, company',
            }),
            slide('section', {
                heading: 'Let’s work together',
                body: 'Your email and website',
            }),
        ],
    },
    {
        name: 'Marketing plan',
        description: 'Plan a campaign from goal to budget',
        theme: 'lavender',
        slides: () => [
            slide('title', {
                heading: 'Marketing plan',
                body: 'Campaign name and season',
            }),
            designSlide(
                'Goals',
                keyNumberItems([
                    { value: '10,000', label: 'New visitors' },
                    { value: '800', label: 'Sign-ups' },
                    { value: '120', label: 'New customers' },
                ]),
            ),
            designSlide('Where we stand', swotItems()),
            slide('two-columns', {
                heading: 'Who we talk to',
                body: 'Main group\n\nWho they are and what they need.',
                'body-2': 'Second group\n\nWho they are and what they need.',
            }),
            slide('heading', { heading: 'From visitor to customer' }, '', [
                chart({
                    type: 'funnel',
                    labels: ['See an ad', 'Visit the site', 'Sign up', 'Buy'],
                    series: [
                        {
                            name: 'Example people',
                            values: [10000, 2500, 800, 120],
                        },
                    ],
                }),
            ]),
            slide('heading', { heading: 'Budget' }, '', [
                chart({
                    type: 'doughnut',
                    labels: ['Online ads', 'Events', 'Content', 'Tools'],
                    series: [
                        { name: 'Example budget', values: [45, 25, 20, 10] },
                    ],
                }),
            ]),
            designSlide(
                'Calendar',
                timelineItems([
                    { when: 'Week 1', what: 'Launch the ads' },
                    { when: 'Week 3', what: 'First event' },
                    { when: 'Week 6', what: 'Check the numbers' },
                    { when: 'Week 8', what: 'Report back' },
                ]),
            ),
        ],
    },
    {
        name: 'Research',
        description: 'Present a study and its findings',
        theme: 'ocean',
        slides: () => [
            slide('title', {
                heading: 'Title of the study',
                body: 'Your name, institution and date',
            }),
            slide('bullets', {
                heading: 'The question',
                body: 'What we wanted to know\nWhy it matters\nWhat others found before',
            }),
            designSlide(
                'Method',
                iconStepItems([
                    {
                        icon: 'Team',
                        title: 'Who',
                        text: 'Who took part, and how many',
                    },
                    {
                        icon: 'Tool',
                        title: 'How',
                        text: 'What we measured, and how',
                    },
                    {
                        icon: 'Calendar',
                        title: 'When',
                        text: 'How long it took',
                    },
                ]),
            ),
            slide('heading', { heading: 'Results' }, '', [
                chart({
                    type: 'bar',
                    labels: ['Group A', 'Group B', 'Group C'],
                    series: [
                        { name: 'Before', values: [42, 38, 45] },
                        { name: 'After', values: [58, 41, 67] },
                    ],
                }),
            ]),
            slide('heading', { heading: 'Compared on five measures' }, '', [
                chart({
                    type: 'radar',
                    labels: ['Speed', 'Accuracy', 'Cost', 'Comfort', 'Reach'],
                    series: [
                        { name: 'New method', values: [8, 9, 6, 7, 8] },
                        { name: 'Old method', values: [6, 7, 8, 6, 5] },
                    ],
                }),
            ]),
            slide('bullets', {
                heading: 'What it means',
                body: 'The main finding\nWhat it does not show\nWhat to study next',
            }),
            slide('section', {
                heading: 'Thank you',
                body: 'Questions and contact',
            }),
        ],
    },
    {
        name: 'Corporate report',
        description: 'Report the year to the board',
        theme: 'daylight',
        slides: () => [
            slide('title', {
                heading: 'Annual report',
                body: 'Company name, year',
            }),
            designSlide(
                'The year in numbers',
                keyNumberItems([
                    { value: '$48M', label: 'Sales', change: '+12%' },
                    { value: '$6.1M', label: 'Profit', change: '+8%' },
                    { value: '320', label: 'People', change: '+40' },
                ]),
                'These are example numbers. Replace them with yours.',
            ),
            slide('heading', { heading: 'Sales by quarter' }, '', [
                chart({
                    type: 'line',
                    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
                    series: [
                        { name: 'This year', values: [10, 11.5, 12, 14.5] },
                        { name: 'Last year', values: [9, 10, 10.5, 13] },
                    ],
                }),
            ]),
            slide('heading', { heading: 'Goals for the year' }, '', [
                {
                    type: 'progress',
                    x: 104,
                    y: 220,
                    width: 1072,
                    height: 90,
                    size: 28,
                    progress: { value: 92, style: 'bar', label: 'Sales goal' },
                },
                {
                    type: 'progress',
                    x: 104,
                    y: 350,
                    width: 1072,
                    height: 90,
                    size: 28,
                    progress: {
                        value: 75,
                        style: 'bar',
                        label: 'New customers',
                    },
                },
                {
                    type: 'progress',
                    x: 104,
                    y: 480,
                    width: 1072,
                    height: 90,
                    size: 28,
                    progress: { value: 60, style: 'bar', label: 'Lower costs' },
                },
            ]),
            slide('heading', { heading: 'Results by region' }, '', [
                table([
                    ['Region', 'Sales', 'Change'],
                    ['North', '$18M', '+14%'],
                    ['South', '$16M', '+9%'],
                    ['Abroad', '$14M', '+13%'],
                ]),
            ]),
            designSlide(
                'Next year',
                roadmapItems([
                    {
                        name: 'Products',
                        bars: [{ from: 0, to: 2, text: 'Two launches' }],
                    },
                    {
                        name: 'Markets',
                        bars: [{ from: 1, to: 4, text: 'Enter Asia' }],
                    },
                    {
                        name: 'People',
                        bars: [{ from: 2, to: 4, text: 'New office' }],
                    },
                ]),
            ),
        ],
    },
    {
        name: 'Resume',
        description: 'Introduce yourself to an employer',
        theme: 'sage',
        slides: () => [
            slide('image-text', {
                heading: 'Your name',
                body: 'The job you want, and the one thing that makes you right for it.',
            }),
            designSlide(
                'Experience',
                timelineItems([
                    { when: '2019', what: 'First job, company' },
                    { when: '2021', what: 'Second job, company' },
                    { when: '2023', what: 'Current job, company' },
                    { when: 'Next', what: 'Your company?' },
                ]),
            ),
            slide('heading', { heading: 'Skills' }, '', [
                {
                    type: 'progress',
                    x: 104,
                    y: 210,
                    width: 1072,
                    height: 80,
                    size: 26,
                    progress: {
                        value: 90,
                        style: 'steps',
                        label: 'First skill',
                    },
                },
                {
                    type: 'progress',
                    x: 104,
                    y: 330,
                    width: 1072,
                    height: 80,
                    size: 26,
                    progress: {
                        value: 80,
                        style: 'steps',
                        label: 'Second skill',
                    },
                },
                {
                    type: 'progress',
                    x: 104,
                    y: 450,
                    width: 1072,
                    height: 80,
                    size: 26,
                    progress: {
                        value: 70,
                        style: 'steps',
                        label: 'Third skill',
                    },
                },
            ]),
            designSlide(
                'Then and now',
                comparisonItems([
                    {
                        title: 'Studied',
                        points: 'Degree, school\nCourse, school',
                    },
                    { title: 'Achieved', points: 'Biggest result\nAn award' },
                ]),
            ),
            designSlide(
                'What I offer',
                pricingItems(
                    [
                        {
                            name: 'Full time',
                            price: 'Now',
                            per: 'available',
                            features: 'On site\nOr remote',
                        },
                        {
                            name: 'Projects',
                            price: '3 mo',
                            per: 'or longer',
                            features: 'A clear goal\nA fixed end',
                        },
                    ],
                    0,
                ),
            ),
            slide('section', {
                heading: 'Thank you',
                body: 'Your email and phone number',
            }),
        ],
    },
];
