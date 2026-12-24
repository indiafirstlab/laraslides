import type { CSSProperties } from 'react';
import { isLine, isOutlineOnly } from '@/lib/shapes';
import { clamp, colorCss, fonts } from '@/lib/slides';
import type { CanvasElement, TextMark, TextStyle } from '@/types';

/** Selected letters of an item's text, or of one cell of a table. */
export type TextRange = { start: number; end: number; cell?: string };

export type RichText = { text: string; marks?: TextMark[] };

export type TextSegment = { text: string; style: TextStyle };

const styleKeys = [
    'bold',
    'italic',
    'underline',
    'color',
    'size',
    'font',
] as const satisfies (keyof TextStyle)[];

const clampSize = (size: number) => clamp(Math.round(size), 12, 300);

export function hasText(element: CanvasElement): boolean {
    return (
        element.type === 'text' ||
        element.type === 'table' ||
        (element.type === 'shape' &&
            !isLine(element.shape) &&
            !isOutlineOnly(element.shape))
    );
}

export function cellKey(row: number, column: number): string {
    return `${row},${column}`;
}

/** How letters without a mark look. */
function baseStyle(element: CanvasElement, cell?: string): TextStyle {
    const isHeading = element.hasHeader && cell?.startsWith('0,');

    return {
        bold: isHeading || (element.bold ?? false),
        italic: element.italic ?? false,
        underline: element.underline ?? false,
        color: isHeading ? undefined : (element.color ?? 'ink'),
        size: element.size ?? 40,
        font: element.font ?? 'body',
    };
}

/** The style of every single letter. */
function expand({ text, marks = [] }: RichText): TextStyle[] {
    const styles = Array.from({ length: text.length }, (): TextStyle => ({}));

    for (const { start, end, ...style } of marks) {
        styles.fill(style, Math.max(0, start), Math.min(end, text.length));
    }

    return styles;
}

function isSame(a: TextStyle, b: TextStyle): boolean {
    return styleKeys.every((key) => a[key] === b[key]);
}

function compress(styles: TextStyle[]): TextMark[] | undefined {
    const marks: TextMark[] = [];

    styles.forEach((style, index) => {
        const last = marks[marks.length - 1];

        if (styleKeys.every((key) => style[key] === undefined)) {
            return;
        }

        if (last?.end === index && isSame(last, style)) {
            last.end++;
        } else {
            marks.push({ ...style, start: index, end: index + 1 });
        }
    });

    return marks.length > 0 ? marks : undefined;
}

function without(style: TextStyle, isRemoved: (key: string) => boolean) {
    return Object.fromEntries(
        Object.entries(style).filter(([key]) => !isRemoved(key)),
    ) as TextStyle;
}

export function readText(element: CanvasElement, cell?: string): RichText {
    if (cell === undefined) {
        return { text: element.text ?? '', marks: element.marks };
    }

    const [row, column] = cell.split(',').map(Number);

    return {
        text: element.rows?.[row]?.[column] ?? '',
        marks: element.cellMarks?.[cell],
    };
}

export function writeText(
    element: CanvasElement,
    { text, marks }: RichText,
    cell?: string,
): CanvasElement {
    if (cell === undefined) {
        return { ...element, text, marks };
    }

    const [row, column] = cell.split(',').map(Number);
    const { [cell]: _, ...others } = element.cellMarks ?? {};

    return {
        ...element,
        rows: element.rows?.map((cells, index) =>
            index === row ? cells.with(column, text) : cells,
        ),
        cellMarks: marks ? { ...others, [cell]: marks } : others,
    };
}

/** Replace letters. New ones look like the letters they stand next to. */
export function spliceText(
    current: RichText,
    start: number,
    end: number,
    added: RichText,
): RichText {
    const { text } = current;
    const styles = expand(current);
    const startsLine = start === 0 || text[start - 1] === '\n';
    const isLineEmpty = start === text.length || text[start] === '\n';
    const neighbor =
        end > start || (startsLine && !isLineEmpty)
            ? styles[start]
            : (styles[start - 1] ?? {});
    const addedStyles = added.marks
        ? expand(added)
        : Array.from({ length: added.text.length }, () => neighbor);

    return {
        text: text.slice(0, start) + added.text + text.slice(end),
        marks: compress([
            ...styles.slice(0, start),
            ...addedStyles,
            ...styles.slice(end),
        ]),
    };
}

export function sliceText(
    current: RichText,
    start: number,
    end: number,
): RichText {
    return {
        text: current.text.slice(start, end),
        marks: compress(expand(current).slice(start, end)) ?? [],
    };
}

function restyle(
    element: CanvasElement,
    { start, end, cell }: TextRange,
    update: (style: TextStyle) => TextStyle,
): CanvasElement {
    const current = readText(element, cell);
    const base = baseStyle(element, cell);
    const styles = expand(current).map((style, index) => {
        if (index < start || index >= end) {
            return style;
        }

        const changed = { ...style, ...update({ ...base, ...style }) };

        // Only what differs from the rest of the text needs a mark.
        return without(
            changed,
            (key) =>
                changed[key as keyof TextStyle] ===
                base[key as keyof TextStyle],
        );
    });

    return writeText(
        element,
        { text: current.text, marks: compress(styles) },
        cell,
    );
}

/** Change the marks of the whole item, in the text and in every cell. */
function updateMarks(
    element: CanvasElement,
    update: (style: TextStyle) => TextStyle,
): CanvasElement {
    const change = (current: RichText) => compress(expand(current).map(update));

    return {
        ...element,
        ...(element.marks && { marks: change(readText(element)) }),
        ...(element.cellMarks && {
            cellMarks: Object.fromEntries(
                Object.keys(element.cellMarks).flatMap((cell) => {
                    const marks = change(readText(element, cell));

                    return marks ? [[cell, marks]] : [];
                }),
            ),
        }),
    };
}

/** Whether a range is all there is, so that the item itself can change. */
function isWhole(element: CanvasElement, range: TextRange | null): boolean {
    return (
        !range ||
        (range.cell === undefined &&
            range.start === 0 &&
            range.end >= (element.text ?? '').length)
    );
}

/** Format the selected letters, or everything when none are selected. */
export function formatText(
    element: CanvasElement,
    range: TextRange | null,
    changes: Partial<CanvasElement>,
): CanvasElement {
    const isStyle = (key: string) =>
        (styleKeys as readonly string[]).includes(key);
    const names = Object.keys(changes).filter(isStyle);

    if (!range || names.length === 0 || isWhole(element, range)) {
        return {
            ...updateMarks(element, (style) =>
                without(style, (key) => names.includes(key)),
            ),
            ...changes,
        };
    }

    return restyle(element, range, () => changes);
}

/** Make text larger or smaller, while words keep their differences. */
export function resizeText(
    element: CanvasElement,
    range: TextRange | null,
    by: number,
): CanvasElement {
    if (range && !isWhole(element, range)) {
        return restyle(element, range, ({ size = 40 }) => ({
            size: clampSize(size + by),
        }));
    }

    return {
        ...updateMarks(element, (style) =>
            style.size ? { ...style, size: clampSize(style.size + by) } : style,
        ),
        size: clampSize((element.size ?? 40) + by),
    };
}

/** Make all text of an item larger or smaller by a factor. */
export function scaleText(
    element: CanvasElement,
    factor: number,
): CanvasElement {
    const scaled = (size: number) => Math.max(6, Math.round(size * factor));

    return {
        ...updateMarks(element, (style) =>
            style.size ? { ...style, size: scaled(style.size) } : style,
        ),
        ...(element.size !== undefined || element.text !== undefined
            ? { size: scaled(element.size ?? 40) }
            : {}),
    };
}

/** What the buttons show for the selected letters, or for the whole item. */
export function readStyle(
    element: CanvasElement,
    range: TextRange | null,
): TextStyle {
    const base = baseStyle(element, range?.cell);
    const styles = expand(readText(element, range?.cell))
        .slice(range?.start ?? 0, range?.end)
        .map((style) => ({ ...base, ...style }));
    const all = (key: 'bold' | 'italic' | 'underline') =>
        styles.length > 0 ? styles.every((style) => style[key]) : base[key];

    return {
        ...(range ? (styles[0] ?? base) : base),
        bold: all('bold'),
        italic: all('italic'),
        underline: all('underline'),
    };
}

/** The text in lines, and each line in parts that look the same. */
export function textSegments(current: RichText): TextSegment[][] {
    const styles = expand(current);
    let offset = 0;

    return current.text.split('\n').map((line) => {
        const segments: TextSegment[] = [];

        for (let index = 0; index < line.length; index++) {
            const style = styles[offset + index];
            const last = segments[segments.length - 1];

            if (last && isSame(last.style, style)) {
                last.text += line[index];
            } else {
                segments.push({ text: line[index], style });
            }
        }

        offset += line.length + 1;

        return segments;
    });
}

export function segmentCss(
    { bold, italic, underline, color, size, font }: TextStyle,
    isUnderlined: boolean,
): CSSProperties {
    return {
        ...(bold !== undefined && { fontWeight: bold ? '700' : '400' }),
        ...(italic !== undefined && {
            fontStyle: italic ? 'italic' : 'normal',
        }),
        // A line under the whole text could not be left out for one word.
        ...((underline ?? isUnderlined) && { textDecoration: 'underline' }),
        ...(color && { color: colorCss(color) }),
        ...(size && { fontSize: `${size}px` }),
        ...(font && {
            fontFamily: fonts.find(({ value }) => value === font)?.css,
            letterSpacing: font === 'heading' ? '-0.02em' : 'normal',
        }),
    };
}

/** The bullet or number in front of a line of a list. */
export function lineMarker(
    list: CanvasElement['list'],
    lines: string[],
    index: number,
): string | null {
    if (!list || !lines[index].trim()) {
        return null;
    }

    return list === 'bullet'
        ? '•'
        : `${lines.slice(0, index + 1).filter((line) => line.trim()).length}.`;
}
