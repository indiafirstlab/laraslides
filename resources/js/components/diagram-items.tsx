import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { TimedEffect } from '@/lib/animation';
import {
    connectorMiddle,
    connectorPath,
    connectorSamples,
    dbRowTop,
    drawnConnector,
    markPaths,
    routeConnectors,
} from '@/lib/connectors';
import { colorCss } from '@/lib/slides';
import type { CanvasElement, ConnectorData } from '@/types';

function prefersCalm(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

/** The drawing at both ends of a connector. */
function Marks({
    connector,
    width,
    color,
}: {
    connector: ConnectorData;
    width: number;
    color: string;
}) {
    const { points } = connector;

    if (points.length < 2) {
        return null;
    }

    const ends = [
        markPaths(connector.startMark, points[0], points[1], width),
        markPaths(connector.endMark, points.at(-1)!, points.at(-2)!, width),
    ];
    const radius = Math.max(4, width * 1.6);

    return ends.map((end, index) => (
        <g key={index}>
            {end.lines && (
                <path
                    d={end.lines}
                    fill="none"
                    stroke={color}
                    strokeWidth={width}
                    strokeLinecap="round"
                />
            )}
            {end.filled && <path d={end.filled} fill={color} />}
            {end.circles.map(([x, y]) => (
                <circle
                    key={`${x} ${y}`}
                    cx={x}
                    cy={y}
                    r={radius}
                    fill="var(--slide-background)"
                    stroke={color}
                    strokeWidth={width}
                />
            ))}
        </g>
    ));
}

/** A dot, with an optional label, that travels along the line once. */
function Sent({
    connector,
    effect,
    label,
    reverse,
    color,
}: {
    connector: ConnectorData;
    effect: TimedEffect;
    label?: string;
    reverse?: boolean;
    color: string;
}) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const traveller = ref.current;

        if (!traveller) {
            return;
        }

        const samples = connectorSamples(connector);
        const path = reverse ? samples.toReversed() : samples;
        const last = path.length - 1;
        const animation = traveller.animate(
            path.map(([x, y], index) => ({
                translate: `${x}px ${y}px`,
                opacity: index === 0 || index === last ? 0 : 1,
                offset: index / last,
            })),
            {
                duration: prefersCalm() ? 1 : effect.duration,
                delay: effect.at + effect.delay,
                easing: 'ease-in-out',
                fill: 'both',
            },
        );

        return () => animation.cancel();
        // Each new step sends it again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [effect]);

    return (
        <div
            ref={ref}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 opacity-0"
        >
            <span
                className="absolute size-5 -translate-1/2 rounded-full shadow-[0_0_0_5px_rgb(255_255_255/0.6)]"
                style={{ background: color }}
            />
            {label && (
                <span
                    className="absolute top-4 left-0 -translate-x-1/2 rounded-md px-2 py-0.5 font-mono text-lg whitespace-nowrap shadow"
                    style={{ background: color, color: '#fff' }}
                >
                    {label}
                </span>
            )}
        </div>
    );
}

/** A line between two items that follows them when they move. */
export function ConnectorContent({
    element,
    send,
}: {
    element: CanvasElement;
    /** Set while presenting, when something is sent along now. */
    send?: TimedEffect;
}) {
    const connector = element.connector!;
    const width = element.outlineWidth ?? 3;
    const color = colorCss(element.color ?? 'ink');
    const line = connectorPath(drawnConnector(connector, width));
    const [middleX, middleY] = connectorMiddle(connector);
    const isCalm = prefersCalm();
    const dashes = connector.dashed
        ? `${width * 4} ${width * 3}`
        : connector.flow === 'dashes'
          ? `${width * 3} ${width * 3}`
          : undefined;

    return (
        <>
            <svg
                aria-hidden="true"
                viewBox={`0 0 ${element.width} ${element.height}`}
                className="absolute inset-0 size-full overflow-visible"
            >
                <path
                    d={line}
                    fill="none"
                    stroke={color}
                    strokeWidth={width}
                    strokeLinejoin="round"
                    strokeDasharray={dashes}
                    className={
                        connector.flow === 'dashes' && !isCalm
                            ? 'connector-flow'
                            : undefined
                    }
                    style={{ ['--flow-length' as string]: `${width * -12}px` }}
                />
                <Marks connector={connector} width={width} color={color} />
                {connector.flow === 'dots' &&
                    !isCalm &&
                    [0, 1, 2].map((index) => (
                        <circle
                            key={index}
                            r={Math.max(5, width * 1.8)}
                            fill={color}
                        >
                            <animateMotion
                                dur="2.4s"
                                begin={`${index * 0.8}s`}
                                repeatCount="indefinite"
                                path={connectorPath(connector)}
                            />
                        </circle>
                    ))}
            </svg>
            {connector.label && (
                <span
                    className="absolute -translate-1/2 rounded px-1.5 text-center text-xl leading-snug whitespace-pre"
                    style={{
                        left: middleX,
                        top: middleY,
                        background: 'var(--slide-background)',
                        color,
                    }}
                >
                    {connector.label}
                </span>
            )}
            {send && (
                <Sent
                    connector={connector}
                    effect={send}
                    label={element.send?.label}
                    reverse={element.send?.reverse}
                    color={colorCss(element.fill ?? 'accent')}
                />
            )}
        </>
    );
}

function KeyMark({ title, children }: { title: string; children: ReactNode }) {
    return (
        <span
            title={title}
            className="flex w-[1.6em] shrink-0 justify-center text-[0.75em] font-bold tracking-tight"
        >
            {children}
        </span>
    );
}

/** A database table with its columns, as on drawsql.app. */
export function DbTableContent({ element }: { element: CanvasElement }) {
    const table = element.dbTable!;
    const color = colorCss(element.color ?? 'accent');
    const rowHeight =
        table.columns.length > 0
            ? dbRowTop(element, 1) - dbRowTop(element, 0)
            : element.height;
    const font = Math.max(8, rowHeight * 0.45);

    return (
        <div
            className="flex size-full flex-col overflow-hidden rounded-lg border-2 bg-[var(--slide-background)] shadow-sm"
            style={{ borderColor: color, color: 'var(--slide-ink)' }}
        >
            <div
                className="flex shrink-0 items-center gap-2 px-3 font-bold"
                style={{
                    height: dbRowTop(element, 0),
                    background: color,
                    color: '#fff',
                    fontSize: font * 1.15,
                }}
            >
                <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-[1.1em] shrink-0 fill-none stroke-current"
                    strokeWidth={2}
                >
                    <path d="M3.5 5h17v14h-17zM3.5 10h17M3.5 14.5h17M9.5 10v9" />
                </svg>
                <span className="truncate">{table.name}</span>
            </div>
            {table.columns.map((column, index) => (
                <div
                    key={column.id}
                    className="flex shrink-0 items-center gap-1 px-2"
                    style={{
                        height: rowHeight,
                        fontSize: font,
                        borderTop:
                            index > 0
                                ? '1px solid color-mix(in srgb, var(--slide-ink) 12%, transparent)'
                                : undefined,
                    }}
                >
                    <KeyMark
                        title={
                            column.primary
                                ? 'Primary key'
                                : column.foreign
                                  ? 'Foreign key'
                                  : ''
                        }
                    >
                        {column.primary ? (
                            <span style={{ color: '#d4a017' }}>PK</span>
                        ) : column.foreign ? (
                            <span style={{ color }}>FK</span>
                        ) : null}
                    </KeyMark>
                    <span
                        className={`min-w-0 flex-1 truncate ${column.primary ? 'font-bold' : ''}`}
                    >
                        {column.name}
                        {column.unique && !column.primary && (
                            <span className="ml-1 text-[0.7em] opacity-60">
                                UQ
                            </span>
                        )}
                    </span>
                    <span className="max-w-[45%] shrink-0 truncate font-mono text-[0.85em] opacity-60">
                        {column.type}
                        {column.nullable ? '?' : ''}
                    </span>
                </div>
            ))}
        </div>
    );
}

/** A diagram made in the diagram editor, drawn to fit its frame. */
export function DiagramContent({
    element,
    renderItem,
}: {
    element: CanvasElement;
    renderItem: (item: CanvasElement) => ReactNode;
}) {
    const diagram = element.diagram!;
    const scale = Math.min(
        element.width / Math.max(diagram.width, 1),
        element.height / Math.max(diagram.height, 1),
    );

    return (
        <div className="relative size-full overflow-hidden">
            <div
                className="absolute top-1/2 left-1/2 origin-center"
                style={{
                    width: diagram.width,
                    height: diagram.height,
                    translate: '-50% -50%',
                    scale: String(scale),
                }}
            >
                {routeConnectors(diagram.elements).map((item) => (
                    <div key={item.id}>{renderItem(item)}</div>
                ))}
            </div>
        </div>
    );
}
