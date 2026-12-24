import type { CanvasElement } from '@/types';

/** How an item looks, apart from what it holds and where it is. */
export type Format = Partial<
    Pick<
        CanvasElement,
        | 'font'
        | 'size'
        | 'bold'
        | 'italic'
        | 'underline'
        | 'color'
        | 'align'
        | 'valign'
        | 'lineHeight'
        | 'list'
        | 'fill'
        | 'outline'
        | 'outlineWidth'
        | 'fit'
    >
>;

const textKeys = [
    'font',
    'size',
    'bold',
    'italic',
    'underline',
    'color',
    'align',
    'valign',
    'lineHeight',
] as const;

const drawingKeys = ['fill', 'outline', 'outlineWidth'] as const;

/** The keys that make sense for an item of this kind. */
function keysFor(type: CanvasElement['type']): readonly (keyof Format)[] {
    switch (type) {
        case 'text':
            return [...textKeys, 'list'];
        case 'shape':
            return [...textKeys, ...drawingKeys];
        case 'table':
            return textKeys;
        case 'icon':
        case 'db-table':
            return ['color'];
        case 'connector':
            return ['color', 'outlineWidth', 'fill'];
        case 'image':
            return ['fit'];
        case 'progress':
        case 'pictogram':
        case 'poll':
            return ['color', 'fill', 'size'];
        case 'kpi':
            return ['color', 'fill', 'size', 'font'];
        default:
            return [];
    }
}

/** Remember how an item looks, to give another item the same look. */
export function copyFormat(element: CanvasElement): Format {
    return Object.fromEntries(
        keysFor(element.type).map((key) => [key, element[key]]),
    ) as Format;
}

/** Give an item a copied look, as far as it fits this kind of item. */
export function pasteFormat(
    element: CanvasElement,
    format: Format,
): CanvasElement {
    const keys = keysFor(element.type).filter((key) => key in format);

    if (keys.length === 0) {
        return element;
    }

    const changed: CanvasElement = { ...element };

    for (const key of keys) {
        (changed as Record<string, unknown>)[key] = format[key];
    }

    // The copied look replaces the look of single words as well.
    if (keys.some((key) => (textKeys as readonly string[]).includes(key))) {
        changed.marks = undefined;
        changed.cellMarks = undefined;
    }

    return changed;
}
