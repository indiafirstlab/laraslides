import { clamp, SLIDE_HEIGHT, SLIDE_WIDTH } from '@/lib/slides';
import type { CanvasElement } from '@/types';

export type Frame = Pick<CanvasElement, 'x' | 'y' | 'width' | 'height'>;

export type Edge = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function moveTo<Item extends Frame>(
    item: Item,
    x: number,
    y: number,
): Item {
    return {
        ...item,
        x: Math.round(clamp(x, -item.width / 2, SLIDE_WIDTH - item.width / 2)),
        // Items below the slide would make it scroll while presenting.
        y: Math.round(
            clamp(y, -item.height / 2, Math.max(0, SLIDE_HEIGHT - item.height)),
        ),
    };
}

/** The smallest frame around all items. */
export function bounds(items: Frame[]): Frame {
    const x = Math.min(...items.map((item) => item.x));
    const y = Math.min(...items.map((item) => item.y));

    return {
        x,
        y,
        width: Math.max(...items.map((item) => item.x + item.width)) - x,
        height: Math.max(...items.map((item) => item.y + item.height)) - y,
    };
}

/** Move items together, so that they keep their places next to each other. */
export function moveAll<Item extends Frame>(
    items: Item[],
    deltaX: number,
    deltaY: number,
): Item[] {
    const group = bounds(items);
    const moved = moveTo(group, group.x + deltaX, group.y + deltaY);

    return items.map((item) => ({
        ...item,
        x: item.x + moved.x - group.x,
        y: item.y + moved.y - group.y,
    }));
}

export function alignAll<Item extends Frame>(
    items: Item[],
    edge: Edge,
): Item[] {
    const group = bounds(items);

    return items.map((item) => {
        const spareX = group.width - item.width;
        const spareY = group.height - item.height;

        switch (edge) {
            case 'left':
                return { ...item, x: group.x };
            case 'center':
                return { ...item, x: Math.round(group.x + spareX / 2) };
            case 'right':
                return { ...item, x: group.x + spareX };
            case 'top':
                return { ...item, y: group.y };
            case 'middle':
                return { ...item, y: Math.round(group.y + spareY / 2) };
            case 'bottom':
                return { ...item, y: group.y + spareY };
        }
    });
}

/** Make the gaps between items equal; the outer two stay where they are. */
export function spaceEvenly<Item extends Frame>(
    items: Item[],
    axis: 'x' | 'y',
): Item[] {
    const size = axis === 'x' ? 'width' : 'height';
    const sorted = items.toSorted(
        (a, b) => a[axis] + a[size] / 2 - (b[axis] + b[size] / 2),
    );
    const total = sorted.reduce((sum, item) => sum + item[size], 0);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const gap =
        (last[axis] + last[size] - first[axis] - total) / (sorted.length - 1);
    let next = first[axis];

    return sorted.map((item) => {
        const placed = { ...item, [axis]: Math.round(next) };
        next += item[size] + gap;

        return placed;
    });
}

export function overlaps(a: Frame, b: Frame): boolean {
    return (
        a.x < b.x + b.width &&
        b.x < a.x + a.width &&
        a.y < b.y + b.height &&
        b.y < a.y + a.height
    );
}
