import type {
    CanvasElement,
    ConnectorData,
    ConnectorEnd,
    ConnectorMark,
    ConnectorRoute,
} from '@/types';

type Point = [number, number];
type Side = 'left' | 'right' | 'top' | 'bottom';

/** Where a line meets an item, and which way it leaves it. */
type Anchor = { point: Point; side: Side | null };

/** The rows of a database table, in slide pixels. */
export const DB_HEADER = 52;
export const DB_ROW = 40;

/** Room around the line for its ends and its label. */
const PAD = 28;
/** How far an elbow line goes straight out of an item before it turns. */
const STUB = 28;

export const connectorMarks: { value: ConnectorMark; label: string }[] = [
    { value: 'none', label: 'Nothing' },
    { value: 'arrow', label: 'Arrow' },
    { value: 'dot', label: 'Dot' },
    { value: 'one', label: 'One' },
    { value: 'one-only', label: 'One and only one' },
    { value: 'many', label: 'Many' },
    { value: 'zero-or-one', label: 'Zero or one' },
    { value: 'one-or-many', label: 'One or many' },
    { value: 'zero-or-many', label: 'Zero or many' },
];

export const connectorRoutes: { value: ConnectorRoute; label: string }[] = [
    { value: 'elbow', label: 'Elbow' },
    { value: 'straight', label: 'Straight' },
    { value: 'curve', label: 'Curve' },
];

/** The ends of a relation between tables, in crow's foot notation. */
export const relationKinds: {
    value: string;
    label: string;
    marks: [ConnectorMark, ConnectorMark];
}[] = [
    { value: '1:1', label: 'One to one', marks: ['one-only', 'one-only'] },
    { value: '1:n', label: 'One to many', marks: ['one-only', 'zero-or-many'] },
    {
        value: 'n:m',
        label: 'Many to many',
        marks: ['zero-or-many', 'zero-or-many'],
    },
];

export function isConnector(element: CanvasElement): boolean {
    return element.type === 'connector' && element.connector !== undefined;
}

/** The height a database table needs for its columns. */
export function dbTableHeight(columns: number): number {
    return DB_HEADER + Math.max(columns, 1) * DB_ROW;
}

function center(element: CanvasElement): Point {
    return [element.x + element.width / 2, element.y + element.height / 2];
}

/** The middle of a column of a database table, or of the table itself. */
function columnY(
    element: CanvasElement,
    column: string | undefined,
): number | null {
    const index =
        element.dbTable?.columns.findIndex(({ id }) => id === column) ?? -1;

    if (index < 0) {
        return null;
    }

    const scale =
        element.height / dbTableHeight(element.dbTable!.columns.length);

    return element.y + (DB_HEADER + index * DB_ROW + DB_ROW / 2) * scale;
}

/** A point that stands for an end, to aim the other end at. */
function aimPoint(end: ConnectorEnd, items: Map<string, CanvasElement>): Point {
    const item = end.id ? items.get(end.id) : undefined;

    if (!item) {
        return [end.x, end.y];
    }

    const [x, y] = center(item);

    return [x, columnY(item, end.column) ?? y];
}

/** Where an end meets its item: on the side that faces the other end. */
function anchor(
    end: ConnectorEnd,
    toward: Point,
    items: Map<string, CanvasElement>,
): Anchor {
    const item = end.id ? items.get(end.id) : undefined;

    if (!item) {
        return { point: [end.x, end.y], side: null };
    }

    const [centerX, centerY] = center(item);
    const rowY = columnY(item, end.column);

    // A column is joined at the left or right of its row.
    if (rowY !== null) {
        return toward[0] >= centerX
            ? { point: [item.x + item.width, rowY], side: 'right' }
            : { point: [item.x, rowY], side: 'left' };
    }

    const across = (toward[0] - centerX) / Math.max(item.width / 2, 1);
    const down = (toward[1] - centerY) / Math.max(item.height / 2, 1);

    if (Math.abs(across) >= Math.abs(down)) {
        return across >= 0
            ? { point: [item.x + item.width, centerY], side: 'right' }
            : { point: [item.x, centerY], side: 'left' };
    }

    return down >= 0
        ? { point: [centerX, item.y + item.height], side: 'bottom' }
        : { point: [centerX, item.y], side: 'top' };
}

const normals: Record<Side, Point> = {
    left: [-1, 0],
    right: [1, 0],
    top: [0, -1],
    bottom: [0, 1],
};

function isAcross(side: Side): boolean {
    return side === 'left' || side === 'right';
}

/** A free end leaves toward the other end. */
function sideToward(from: Point, to: Point): Side {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];

    if (Math.abs(dx) >= Math.abs(dy)) {
        return dx >= 0 ? 'right' : 'left';
    }

    return dy >= 0 ? 'bottom' : 'top';
}

function elbow(a: Anchor, b: Anchor): Point[] {
    const [start, end] = [a.point, b.point];
    const sideA = a.side ?? sideToward(start, end);
    const sideB = b.side ?? sideToward(end, start);
    const [ax, ay] = start;
    const [bx, by] = end;

    if (isAcross(sideA) && isAcross(sideB)) {
        const facing =
            normals[sideA][0] * (bx - ax) > 0 &&
            normals[sideB][0] * (ax - bx) > 0;

        if (facing) {
            const middle = (ax + bx) / 2;

            return [start, [middle, ay], [middle, by], end];
        }

        // Both leave the same way, as for tables above each other.
        const x =
            sideA === 'right'
                ? Math.max(ax, bx) + STUB
                : sideA === 'left'
                  ? Math.min(ax, bx) - STUB
                  : (ax + bx) / 2;
        const outB = bx + normals[sideB][0] * STUB;

        return sideA === sideB
            ? [start, [x, ay], [x, by], end]
            : [
                  start,
                  [ax + normals[sideA][0] * STUB, ay],
                  [ax + normals[sideA][0] * STUB, (ay + by) / 2],
                  [outB, (ay + by) / 2],
                  [outB, by],
                  end,
              ];
    }

    if (!isAcross(sideA) && !isAcross(sideB)) {
        const facing =
            normals[sideA][1] * (by - ay) > 0 &&
            normals[sideB][1] * (ay - by) > 0;

        if (facing) {
            const middle = (ay + by) / 2;

            return [start, [ax, middle], [bx, middle], end];
        }

        const y =
            sideA === 'bottom'
                ? Math.max(ay, by) + STUB
                : Math.min(ay, by) - STUB;

        return [start, [ax, y], [bx, y], end];
    }

    // One leaves across and the other up or down: one bend is enough.
    return isAcross(sideA) ? [start, [bx, ay], end] : [start, [ax, by], end];
}

function curve(a: Anchor, b: Anchor): Point[] {
    const [start, end] = [a.point, b.point];
    const reach = Math.max(
        40,
        Math.hypot(end[0] - start[0], end[1] - start[1]) * 0.4,
    );
    const out = (anchorPoint: Anchor, other: Point): Point => {
        const side = anchorPoint.side ?? sideToward(anchorPoint.point, other);
        const [nx, ny] = normals[side];

        return [
            anchorPoint.point[0] + nx * reach,
            anchorPoint.point[1] + ny * reach,
        ];
    };

    return [start, out(a, end), out(b, start), end];
}

/** The line of a connector on the slide, through its corners. */
function routePoints(
    connector: ConnectorData,
    items: Map<string, CanvasElement>,
): Point[] {
    const a = anchor(connector.from, aimPoint(connector.to, items), items);
    const b = anchor(connector.to, a.point, items);
    // Aim the start again now that the end is known exactly.
    const start = anchor(connector.from, b.point, items);

    switch (connector.route) {
        case 'straight':
            return [start.point, b.point];
        case 'curve':
            return curve(start, b);
        default:
            return elbow(start, b);
    }
}

function round(point: Point): Point {
    return [Math.round(point[0] * 10) / 10, Math.round(point[1] * 10) / 10];
}

/** A connector with its line drawn again between where its ends are now. */
export function routeConnector(
    element: CanvasElement,
    items: Map<string, CanvasElement>,
): CanvasElement {
    const stored = element.connector!;
    // A free end sits where the line was drawn inside the frame, so that
    // moving the connector itself takes its free ends along.
    const drawnAt = (end: ConnectorEnd, point: Point | undefined) =>
        point && !(end.id && items.has(end.id))
            ? { ...end, x: element.x + point[0], y: element.y + point[1] }
            : end;
    const connector = {
        ...stored,
        from: drawnAt(stored.from, stored.points[0]),
        to: drawnAt(stored.to, stored.points.at(-1)),
    };
    const points = routePoints(connector, items).map(round);
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const x = Math.floor(Math.min(...xs) - PAD);
    const y = Math.floor(Math.min(...ys) - PAD);
    const width = Math.ceil(Math.max(...xs) + PAD) - x;
    const height = Math.ceil(Math.max(...ys) + PAD) - y;
    // Ends remember where they were, in case their item is removed.
    const keep = (end: ConnectorEnd, point: Point): ConnectorEnd => {
        const stillThere = end.id !== undefined && items.has(end.id);

        return stillThere
            ? { ...end, x: point[0], y: point[1] }
            : { x: point[0], y: point[1] };
    };

    return {
        ...element,
        x,
        y,
        width,
        height,
        rotation: undefined,
        connector: {
            ...connector,
            from: keep(connector.from, points[0]),
            to: keep(connector.to, points.at(-1)!),
            points: points.map(([px, py]) => round([px - x, py - y])),
        },
    };
}

/** Draw every connector again, after items moved, changed or went away. */
export function routeConnectors(elements: CanvasElement[]): CanvasElement[] {
    if (!elements.some(isConnector)) {
        return elements;
    }

    const items = new Map(
        elements
            .filter((element) => !isConnector(element))
            .map((element) => [element.id, element]),
    );

    return elements.map((element) => {
        if (!isConnector(element)) {
            return element;
        }

        const routed = routeConnector(element, items);

        return JSON.stringify(routed) === JSON.stringify(element)
            ? element
            : routed;
    });
}

/** A new connector between two items, or from an item to a point. */
export function newConnector(
    from: ConnectorEnd,
    to: ConnectorEnd,
    elements: CanvasElement[],
    look: Partial<ConnectorData> = {},
): CanvasElement {
    const isRelation = from.column !== undefined || to.column !== undefined;

    return routeConnector(
        {
            id: crypto.randomUUID(),
            type: 'connector',
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            color: 'ink',
            outlineWidth: 3,
            connector: {
                from,
                to,
                route: 'elbow',
                startMark: isRelation ? 'one-only' : 'none',
                endMark: isRelation ? 'zero-or-many' : 'arrow',
                points: [],
                ...look,
            },
        },
        new Map(elements.map((element) => [element.id, element])),
    );
}

/** The SVG path of a connector's line, inside its frame. */
export function connectorPath(connector: ConnectorData): string {
    const [first, ...rest] = connector.points;

    if (!first) {
        return '';
    }

    if (connector.route === 'curve' && rest.length === 3) {
        return `M${first.join(' ')}C${rest.map((point) => point.join(' ')).join(' ')}`;
    }

    return `M${first.join(' ')}${rest.map((point) => `L${point.join(' ')}`).join('')}`;
}

/** The middle of the line, where its label goes. */
export function connectorMiddle(connector: ConnectorData): Point {
    const { points, route } = connector;

    if (points.length < 2) {
        return points[0] ?? [0, 0];
    }

    if (route === 'curve' && points.length === 4) {
        const [a, b, c, d] = points;

        return [
            (a[0] + 3 * b[0] + 3 * c[0] + d[0]) / 8,
            (a[1] + 3 * b[1] + 3 * c[1] + d[1]) / 8,
        ];
    }

    const lengths = points
        .slice(1)
        .map((point, index) =>
            Math.hypot(
                point[0] - points[index][0],
                point[1] - points[index][1],
            ),
        );
    let left = lengths.reduce((sum, length) => sum + length, 0) / 2;

    for (const [index, length] of lengths.entries()) {
        if (left <= length) {
            const share = length ? left / length : 0;
            const [a, b] = [points[index], points[index + 1]];

            return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
        }

        left -= length;
    }

    return points.at(-1)!;
}

/**
 * The drawing at one end of a line. The tip is where the line ends and
 * "from" is a point on the line before it, which gives its direction.
 */
export function markPaths(
    mark: ConnectorMark,
    tip: Point,
    from: Point,
    width: number,
): { lines: string; filled: string; circles: Point[] } {
    const length = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1;
    const [ux, uy] = [(tip[0] - from[0]) / length, (tip[1] - from[1]) / length];
    const [vx, vy] = [-uy, ux];
    const unit = Math.max(1, width / 3);
    const at = (back: number, side = 0): string => {
        const x = tip[0] - ux * back * unit + vx * side * unit;
        const y = tip[1] - uy * back * unit + vy * side * unit;

        return `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
    };
    const point = (back: number): Point => [
        tip[0] - ux * back * unit,
        tip[1] - uy * back * unit,
    ];
    const bar = (back: number) => `M${at(back, -9)}L${at(back, 9)}`;
    const crow = `M${at(16)}L${at(0, -10)}M${at(16)}L${at(0)}M${at(16)}L${at(0, 10)}`;

    switch (mark) {
        case 'arrow':
            return {
                lines: '',
                filled: `M${at(0)}L${at(18, -8)}L${at(18, 8)}Z`,
                circles: [],
            };
        case 'dot':
            return { lines: '', filled: '', circles: [point(6)] };
        case 'one':
            return { lines: bar(12), filled: '', circles: [] };
        case 'one-only':
            return { lines: bar(10) + bar(17), filled: '', circles: [] };
        case 'many':
            return { lines: crow, filled: '', circles: [] };
        case 'zero-or-one':
            return { lines: bar(10), filled: '', circles: [point(24)] };
        case 'one-or-many':
            return { lines: crow + bar(22), filled: '', circles: [] };
        case 'zero-or-many':
            return { lines: crow, filled: '', circles: [point(25)] };
        default:
            return { lines: '', filled: '', circles: [] };
    }
}

/** How far the line stops short of its end, so that an arrow has a tip. */
export function markInset(mark: ConnectorMark, width: number): number {
    return mark === 'arrow' ? 14 * Math.max(1, width / 3) : 0;
}

function bezier(points: Point[], share: number): Point {
    const [a, b, c, d] = points;
    const rest = 1 - share;
    const weights = [
        rest ** 3,
        3 * rest ** 2 * share,
        3 * rest * share ** 2,
        share ** 3,
    ];

    return [
        weights[0] * a[0] +
            weights[1] * b[0] +
            weights[2] * c[0] +
            weights[3] * d[0],
        weights[0] * a[1] +
            weights[1] * b[1] +
            weights[2] * c[1] +
            weights[3] * d[1],
    ];
}

/** Evenly spaced points along the line, from its start to its end. */
export function connectorSamples(
    connector: ConnectorData,
    count = 48,
): Point[] {
    const { points, route } = connector;

    if (points.length < 2) {
        return points;
    }

    // A curve is first cut into many short straight pieces.
    const line =
        route === 'curve' && points.length === 4
            ? Array.from({ length: 65 }, (_, index) =>
                  bezier(points, index / 64),
              )
            : points;
    const lengths = line
        .slice(1)
        .map((point, index) =>
            Math.hypot(point[0] - line[index][0], point[1] - line[index][1]),
        );
    const total = lengths.reduce((sum, length) => sum + length, 0) || 1;

    return Array.from({ length: count + 1 }, (_, step) => {
        let left = (step / count) * total;

        for (const [index, length] of lengths.entries()) {
            if (left <= length || index === lengths.length - 1) {
                const share = length ? Math.min(1, left / length) : 0;
                const [a, b] = [line[index], line[index + 1]];

                return [
                    a[0] + (b[0] - a[0]) * share,
                    a[1] + (b[1] - a[1]) * share,
                ];
            }

            left -= length;
        }

        return line.at(-1)!;
    });
}

function shorten(tip: Point, from: Point, by: number): Point {
    const length = Math.hypot(tip[0] - from[0], tip[1] - from[1]);

    if (!by || length <= by) {
        return tip;
    }

    return [
        tip[0] - ((tip[0] - from[0]) / length) * by,
        tip[1] - ((tip[1] - from[1]) / length) * by,
    ];
}

/** The line, stopped short at ends that have an arrow, so its tip stays sharp. */
export function drawnConnector(
    connector: ConnectorData,
    width: number,
): ConnectorData {
    const points = [...connector.points];

    if (points.length < 2) {
        return connector;
    }

    points[0] = shorten(
        points[0],
        points[1],
        markInset(connector.startMark, width),
    );
    points[points.length - 1] = shorten(
        points.at(-1)!,
        points.at(-2)!,
        markInset(connector.endMark, width),
    );

    return { ...connector, points };
}

/** Where a database column's row is, inside the table's frame. */
export function dbRowTop(element: CanvasElement, index: number): number {
    const scale =
        element.height / dbTableHeight(element.dbTable?.columns.length ?? 0);

    return (DB_HEADER + index * DB_ROW) * scale;
}

/**
 * Copies of items with new ids. A copied connector sticks to the copies of
 * its items when they were copied too; otherwise to the same items as before.
 */
export function withNewIds<Item extends Partial<CanvasElement>>(
    items: Item[],
): (Item & { id: string })[] {
    const fresh = new Map(
        items.flatMap(({ id }) => (id ? [[id, crypto.randomUUID()]] : [])),
    );
    const relink = (end: ConnectorEnd): ConnectorEnd =>
        end.id && fresh.has(end.id) ? { ...end, id: fresh.get(end.id) } : end;

    return items.map((item) => ({
        ...item,
        id: (item.id && fresh.get(item.id)) || crypto.randomUUID(),
        connector: item.connector && {
            ...item.connector,
            from: relink(item.connector.from),
            to: relink(item.connector.to),
        },
    }));
}

/**
 * The items of a placed diagram as items of the slide, at the size and place
 * the diagram has there, so that they can be changed and animated one by one.
 */
export function diagramItems(
    element: CanvasElement,
    scaleText: (item: CanvasElement, factor: number) => CanvasElement,
): CanvasElement[] {
    const diagram = element.diagram!;
    const scale = Math.min(
        element.width / Math.max(diagram.width, 1),
        element.height / Math.max(diagram.height, 1),
    );
    const left = element.x + (element.width - diagram.width * scale) / 2;
    const top = element.y + (element.height - diagram.height * scale) / 2;
    const group = crypto.randomUUID();
    const placed = diagram.elements.map((item) =>
        scaleText(
            {
                ...item,
                x: Math.round(left + item.x * scale),
                y: Math.round(top + item.y * scale),
                width: Math.max(1, Math.round(item.width * scale)),
                height: Math.max(1, Math.round(item.height * scale)),
                outlineWidth:
                    item.outlineWidth === undefined
                        ? item.type === 'connector'
                            ? Math.max(1, 3 * scale)
                            : undefined
                        : Math.max(1, item.outlineWidth * scale),
                group,
                connector: item.connector && {
                    ...item.connector,
                    points: [],
                    from: {
                        ...item.connector.from,
                        x: left + item.connector.from.x * scale,
                        y: top + item.connector.from.y * scale,
                    },
                    to: {
                        ...item.connector.to,
                        x: left + item.connector.to.x * scale,
                        y: top + item.connector.to.y * scale,
                    },
                },
            },
            scale,
        ),
    );

    return routeConnectors(withNewIds(placed));
}
