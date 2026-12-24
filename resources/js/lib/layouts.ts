import { routeConnectors } from '@/lib/connectors';
import { createSlide, SLIDE_HEIGHT } from '@/lib/slides';
import type { CanvasContent, CanvasElement, Slide, SlideLayout } from '@/types';

type Role = NonNullable<CanvasElement['role']>;
type Part = Omit<CanvasElement, 'id' | 'text' | 'image'> & { role: Role };

const left = 104;
const wide = 1072;

function heading(changes: Partial<Part>): Part {
    return {
        type: 'text',
        role: 'heading',
        placeholder: 'Click to add a title',
        font: 'heading',
        bold: true,
        valign: 'bottom',
        align: 'left',
        list: undefined,
        lineHeight: 1.08,
        x: left,
        y: 40,
        width: wide,
        height: 122,
        size: 68,
        ...changes,
    };
}

function body(changes: Partial<Part>): Part {
    return {
        type: 'text',
        role: 'body',
        placeholder: 'Click to add text',
        font: 'body',
        valign: 'top',
        align: 'left',
        list: undefined,
        lineHeight: 1.4,
        color: undefined,
        x: left,
        y: 194,
        width: wide,
        height: 438,
        size: 36,
        ...changes,
    };
}

export const layouts: { value: SlideLayout; label: string; parts: Part[] }[] = [
    {
        value: 'title',
        label: 'Title',
        parts: [
            heading({ y: 88, height: 465, size: 104, lineHeight: 1 }),
            body({
                y: 581,
                height: 52,
                size: 38,
                lineHeight: 1.35,
                placeholder: 'Click to add a subtitle',
            }),
        ],
    },
    {
        value: 'bullets',
        label: 'Bullets',
        parts: [heading({}), body({ list: 'bullet', lineHeight: 1.6 })],
    },
    {
        value: 'two-columns',
        label: 'Two columns',
        parts: [
            heading({}),
            body({ width: 512, size: 32 }),
            body({ role: 'body-2', x: 664, width: 512, size: 32 }),
        ],
    },
    {
        value: 'image-text',
        label: 'Image and text',
        parts: [
            heading({ y: 88, height: 268, width: 472, size: 60 }),
            body({ y: 388, height: 240, width: 472, size: 34 }),
            {
                type: 'image',
                role: 'image',
                placeholder: 'Click to add a picture',
                fit: 'cover',
                x: 640,
                y: 0,
                width: 640,
                height: 720,
            },
        ],
    },
    {
        value: 'quote',
        label: 'Quote',
        parts: [
            heading({
                y: 88,
                height: 300,
                size: 60,
                font: 'body',
                bold: false,
                lineHeight: 1.25,
                placeholder: 'Click to add a quote',
            }),
            body({
                y: 428,
                height: 52,
                size: 32,
                color: 'accent',
                placeholder: 'Who said it',
            }),
        ],
    },
    {
        value: 'section',
        label: 'Section',
        parts: [
            heading({ y: 88, height: 282, size: 88, lineHeight: 1.05 }),
            body({ y: 394, height: 200, size: 34 }),
        ],
    },
    { value: 'heading', label: 'Heading only', parts: [heading({})] },
    { value: 'blank', label: 'Blank', parts: [] },
];

/**
 * Move items made for one slide height onto a slide of another height. Items
 * that cover the whole height keep doing so; the others keep their size and
 * move so that their middle stays at the same share of the height.
 */
export function fitToHeight<Item extends Omit<CanvasElement, 'id'>>(
    items: Item[],
    from: number,
    to: number,
): Item[] {
    if (from === to) {
        return items;
    }

    return items.map((item) => {
        if (item.y <= 0 && item.y + item.height >= from) {
            return { ...item, y: 0, height: to };
        }

        const middle = ((item.y + item.height / 2) / from) * to;
        const height = Math.min(item.height, to);

        return {
            ...item,
            height,
            y: Math.round(
                Math.min(Math.max(0, middle - height / 2), to - height),
            ),
        };
    });
}

/** A slide made for 16:9 that fits a slide of the given height. */
export function fitSlide(
    slide: Slide,
    height: number,
    from = SLIDE_HEIGHT,
): Slide {
    return slide.kind === 'canvas'
        ? {
              ...slide,
              content: {
                  ...slide.content,
                  elements: fitToHeight(slide.content.elements, from, height),
              },
          }
        : slide;
}

function hasContent(element: CanvasElement): boolean {
    return element.type === 'image'
        ? Boolean(element.image)
        : element.type !== 'text' || Boolean(element.text?.trim());
}

/** Arrange a slide in a layout without losing anything that is on it. */
export function applyLayout(
    content: CanvasContent,
    layout: SlideLayout,
    height = SLIDE_HEIGHT,
): CanvasContent {
    const parts = fitToHeight(
        layouts.find(({ value }) => value === layout)?.parts ?? [],
        SLIDE_HEIGHT,
        height,
    );
    const isPart = (element: CanvasElement) =>
        parts.some(({ role }) => role === element.role);
    const arranged = parts.map((part): CanvasElement => {
        const existing = content.elements.find(
            (element) => element.role === part.role,
        );

        return { ...(existing ?? { id: crypto.randomUUID() }), ...part };
    });
    const others = content.elements.filter(
        (element) => !isPart(element) && (!element.role || hasContent(element)),
    );
    const background =
        layout === 'section'
            ? { color: 'accent' as const }
            : content.layout === 'section'
              ? undefined
              : content.background;

    return {
        ...content,
        layout,
        background,
        elements: [...arranged, ...others],
    };
}

export type LayoutText = Partial<Record<Role, string>>;

/** A new slide in a layout, optionally filled in. */
export function layoutSlide(
    layout: SlideLayout,
    text: LayoutText = {},
    notes = '',
): Slide {
    const content = applyLayout({ elements: [] }, layout);

    return {
        ...createSlide({
            kind: 'canvas',
            content: {
                ...content,
                elements: content.elements.map((element) => {
                    const value = element.role && text[element.role];

                    return value
                        ? {
                              ...element,
                              [element.type === 'image' ? 'image' : 'text']:
                                  value,
                          }
                        : element;
                }),
            },
        }),
        notes,
    };
}

/** Turn slides saved by earlier versions into items that can be moved. */
export function toEditable(slide: Slide): Slide {
    if (slide.kind === 'layout') {
        const {
            layout,
            heading: title,
            body: text,
            image,
            background,
            transition,
        } = slide.content;
        const converted = layoutSlide(layout, {
            heading: title,
            body: layout === 'bullets' ? text.replace(/^[-*]\s+/gm, '') : text,
            image: image ?? undefined,
        });

        return converted.kind === 'canvas'
            ? {
                  ...converted,
                  id: slide.id,
                  notes: slide.notes,
                  content: {
                      ...converted.content,
                      background: background ?? converted.content.background,
                      transition,
                  },
              }
            : slide;
    }

    if (
        slide.kind === 'canvas' &&
        slide.content.elements.some(({ type }) => type === 'box')
    ) {
        return {
            ...slide,
            content: {
                ...slide.content,
                elements: slide.content.elements.map((element) =>
                    element.type === 'box'
                        ? {
                              ...element,
                              type: 'shape',
                              shape: 'rect',
                              fill: element.color ?? 'ink',
                              color: 'background',
                          }
                        : element,
                ),
            },
        };
    }

    // Connectors that were stored without their line, such as in the
    // examples, are drawn between their items.
    if (slide.kind === 'canvas') {
        const elements = routeConnectors(slide.content.elements);

        return elements === slide.content.elements
            ? slide
            : { ...slide, content: { ...slide.content, elements } };
    }

    return slide;
}
