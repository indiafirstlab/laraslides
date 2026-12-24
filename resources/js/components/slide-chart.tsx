import type { ChartData, ChartType } from '@/types';

export const chartTypes: { value: ChartType; label: string; short: string }[] =
    [
        { value: 'bar', label: 'Bar chart', short: 'Bar' },
        { value: 'line', label: 'Line chart', short: 'Line' },
        { value: 'pie', label: 'Pie chart', short: 'Pie' },
        { value: 'doughnut', label: 'Doughnut chart', short: 'Doughnut' },
        { value: 'funnel', label: 'Funnel chart', short: 'Funnel' },
        { value: 'radar', label: 'Radar chart', short: 'Radar' },
    ];

/** More colors than this cannot be told apart. */
export const MAX_SERIES = 8;

const FONT = 20;
const PADDING = 24;
const BAR = 48;

type Point = { x: number; y: number };

export function seriesColor(index: number): string {
    return `var(--chart-${(index % MAX_SERIES) + 1})`;
}

const numbers = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

/** Round axis values that include zero and every value. */
function axisTicks(values: number[]): number[] {
    const low = Math.min(0, ...values);
    const high = Math.max(0, ...values);
    const rough = (high - low || 1) / 4;
    const power = 10 ** Math.floor(Math.log10(rough));
    const step =
        [1, 2, 2.5, 5, 10].find((size) => size * power >= rough)! * power;
    const first = Math.floor(low / step);
    const last = Math.max(Math.ceil(high / step), first + 1);

    return Array.from(
        { length: last - first + 1 },
        (_, index) => (first + index) * step,
    );
}

/** A bar with a rounded end, square where it touches the baseline. */
function barPath(x: number, base: number, end: number, width: number) {
    const radius = Math.min(6, width / 2, Math.abs(end - base));
    const inner = end + (end < base ? radius : -radius);

    return `M${x} ${base}V${inner}Q${x} ${end} ${x + radius} ${end}H${x + width - radius}Q${x + width} ${end} ${x + width} ${inner}V${base}Z`;
}

function Legend({ names, width }: { names: string[]; width: number }) {
    return (
        <foreignObject x={0} y={0} width={width} height={FONT * 1.8}>
            <div className="flex h-full items-center gap-6 overflow-hidden whitespace-nowrap">
                {names.map((name, index) => (
                    <span key={index} className="flex items-center gap-2">
                        <span
                            className="size-4 rounded-xs"
                            style={{ background: seriesColor(index) }}
                        />
                        {name}
                    </span>
                ))}
            </div>
        </foreignObject>
    );
}

function Axes({
    data,
    width,
    height,
}: {
    data: ChartData;
    width: number;
    height: number;
}) {
    const { type, labels, series } = data;
    const values = series.flatMap((item) => item.values);
    const ticks = axisTicks(values);
    const [low, high] = [ticks[0], ticks[ticks.length - 1]];
    const top = series.length > 1 ? FONT * 2.6 : FONT * 1.4;
    const bottom = height - FONT * 1.8;
    const left =
        Math.max(...ticks.map((tick) => numbers.format(tick).length)) *
            FONT *
            0.62 +
        12;
    const band = (width - left) / Math.max(labels.length, 1);
    const y = (value: number) =>
        bottom - ((value - low) / (high - low)) * (bottom - top);
    const bar = Math.min(BAR, (band * 0.72) / series.length - 3);
    const showsValues = series.length === 1 && labels.length <= 12;
    const pointX = (index: number) => left + band * (index + 0.5);
    const labelLength = Math.max(3, Math.floor(band / (FONT * 0.56)));

    return (
        <>
            {ticks.map((tick) => (
                <g key={tick}>
                    <line
                        x1={left}
                        x2={width}
                        y1={y(tick)}
                        y2={y(tick)}
                        stroke={
                            tick === 0
                                ? 'var(--chart-axis)'
                                : 'var(--chart-grid)'
                        }
                    />
                    <text
                        x={left - 12}
                        y={y(tick) + FONT * 0.35}
                        textAnchor="end"
                        fill="var(--chart-muted)"
                    >
                        {numbers.format(tick)}
                    </text>
                </g>
            ))}
            {labels.map((label, index) => (
                <text
                    key={index}
                    x={pointX(index)}
                    y={height - FONT * 0.35}
                    textAnchor="middle"
                    fill="var(--chart-muted)"
                >
                    {label.length > labelLength
                        ? `${label.slice(0, labelLength - 1)}…`
                        : label}
                </text>
            ))}
            {type === 'bar' &&
                series.map((item, position) =>
                    labels.map((_, index) => {
                        const value = item.values[index] ?? 0;
                        const x =
                            pointX(index) -
                            ((bar + 3) * series.length - 3) / 2 +
                            position * (bar + 3);

                        return (
                            <path
                                key={`${position}-${index}`}
                                d={barPath(x, y(0), y(value), bar)}
                                fill={seriesColor(position)}
                            />
                        );
                    }),
                )}
            {type === 'line' &&
                series.map((item, position) => {
                    const points = labels.map((_, index): Point => ({
                        x: pointX(index),
                        y: y(item.values[index] ?? 0),
                    }));

                    return (
                        <g key={position}>
                            <polyline
                                points={points
                                    .map((point) => `${point.x},${point.y}`)
                                    .join(' ')}
                                fill="none"
                                stroke={seriesColor(position)}
                                strokeWidth={4}
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />
                            {points.map((point, index) => (
                                <circle
                                    key={index}
                                    cx={point.x}
                                    cy={point.y}
                                    r={7}
                                    fill={seriesColor(position)}
                                    stroke="var(--chart-surface)"
                                    strokeWidth={3}
                                />
                            ))}
                        </g>
                    );
                })}
            {showsValues &&
                labels.map((_, index) => {
                    const value = series[0].values[index] ?? 0;

                    return (
                        <text
                            key={index}
                            x={pointX(index)}
                            y={y(value) + (value < 0 ? FONT * 1.2 : -14)}
                            textAnchor="middle"
                            fill="var(--chart-ink)"
                            fontWeight={700}
                        >
                            {numbers.format(value)}
                        </text>
                    );
                })}
        </>
    );
}

function Pie({
    data,
    width,
    height,
    hole = 0,
}: {
    data: ChartData;
    width: number;
    height: number;
    /** The share of the radius left empty in the middle, for a doughnut. */
    hole?: number;
}) {
    const slices = data.labels.slice(0, MAX_SERIES).map((label, index) => ({
        label,
        value: Math.max(0, data.series[0]?.values[index] ?? 0),
    }));
    const total = slices.reduce((sum, { value }) => sum + value, 0) || 1;
    const radius = Math.min(height / 2, width / 4) - 4;
    const center = { x: radius + 4, y: height / 2 };
    const pointAt = (share: number): string => {
        const angle = share * 2 * Math.PI - Math.PI / 2;

        return `${center.x + radius * Math.cos(angle)} ${center.y + radius * Math.sin(angle)}`;
    };
    const row = Math.min(FONT * 2, height / slices.length);

    return (
        <>
            {slices.map(({ value }, index) => {
                const start =
                    slices
                        .slice(0, index)
                        .reduce((sum, slice) => sum + slice.value, 0) / total;
                const share = value / total;

                return share >= 0.9999 ? (
                    <circle
                        key={index}
                        cx={center.x}
                        cy={center.y}
                        r={radius}
                        fill={seriesColor(index)}
                    />
                ) : (
                    <path
                        key={index}
                        d={`M${center.x} ${center.y}L${pointAt(start)}A${radius} ${radius} 0 ${share > 0.5 ? 1 : 0} 1 ${pointAt(start + share)}Z`}
                        fill={seriesColor(index)}
                        stroke="var(--chart-surface)"
                        strokeWidth={3}
                        strokeLinejoin="round"
                    />
                );
            })}
            {hole > 0 && (
                <>
                    <circle
                        cx={center.x}
                        cy={center.y}
                        r={radius * hole}
                        fill="var(--chart-surface)"
                    />
                    <text
                        x={center.x}
                        y={center.y + FONT * 0.6}
                        textAnchor="middle"
                        fill="var(--chart-ink)"
                        fontSize={FONT * 1.8}
                        fontWeight={700}
                    >
                        {numbers.format(total)}
                    </text>
                </>
            )}
            {slices.map(({ label, value }, index) => {
                const y = center.y + (index - (slices.length - 1) / 2) * row;
                const x = radius * 2 + 48;

                return (
                    <g key={index}>
                        <rect
                            x={x}
                            y={y - 9}
                            width={18}
                            height={18}
                            rx={3}
                            fill={seriesColor(index)}
                        />
                        <text
                            x={x + 30}
                            y={y + FONT * 0.35}
                            fill="var(--chart-ink)"
                        >
                            <tspan fontWeight={700}>
                                {Math.round((value / total) * 100)}%
                            </tspan>{' '}
                            {label}
                        </text>
                    </g>
                );
            })}
        </>
    );
}

/** Steps that get narrower, widest first, as people drop out of a process. */
function Funnel({
    data,
    width,
    height,
}: {
    data: ChartData;
    width: number;
    height: number;
}) {
    const steps = data.labels.map((label, index) => ({
        label,
        value: Math.max(0, data.series[0]?.values[index] ?? 0),
    }));
    const largest = Math.max(...steps.map(({ value }) => value), 1);
    const gap = 6;
    const row = (height - gap * (steps.length - 1)) / Math.max(steps.length, 1);
    const area = width * 0.62;
    const middle = area / 2;
    const widthOf = (value: number) => Math.max(area * (value / largest), 24);

    return (
        <>
            {steps.map(({ label, value }, index) => {
                const top = index * (row + gap);
                const upper = widthOf(value);
                const lower = widthOf(steps[index + 1]?.value ?? value * 0.8);
                const first = steps[0].value || 1;

                return (
                    <g key={index}>
                        <path
                            d={`M${middle - upper / 2} ${top}H${middle + upper / 2}L${middle + lower / 2} ${top + row}H${middle - lower / 2}Z`}
                            fill={seriesColor(index)}
                        />
                        <text
                            x={middle}
                            y={top + row / 2 + FONT * 0.35}
                            textAnchor="middle"
                            fill="var(--chart-surface)"
                            fontWeight={700}
                        >
                            {numbers.format(value)}
                        </text>
                        <text
                            x={area + 24}
                            y={top + row / 2 + FONT * 0.35}
                            fill="var(--chart-ink)"
                        >
                            <tspan fontWeight={700}>
                                {Math.round((value / first) * 100)}%
                            </tspan>{' '}
                            {label}
                        </text>
                    </g>
                );
            })}
        </>
    );
}

/** One spoke for each label, and a shape for each series. */
function Radar({
    data,
    width,
    height,
}: {
    data: ChartData;
    width: number;
    height: number;
}) {
    const { labels, series } = data;
    const top = series.length > 1 ? FONT * 2.6 : 0;
    const radius = Math.max(
        Math.min(width / 2 - FONT * 6, (height - top) / 2 - FONT * 1.4),
        20,
    );
    const center = { x: width / 2, y: top + (height - top) / 2 };
    const ticks = axisTicks(series.flatMap(({ values }) => values));
    const high = ticks[ticks.length - 1] || 1;
    const count = Math.max(labels.length, 3);
    const pointAt = (index: number, share: number) => {
        const angle = (index / count) * 2 * Math.PI - Math.PI / 2;

        return {
            x: center.x + radius * share * Math.cos(angle),
            y: center.y + radius * share * Math.sin(angle),
        };
    };
    const ring = (share: number) =>
        Array.from({ length: count }, (_, index) => {
            const point = pointAt(index, share);

            return `${point.x},${point.y}`;
        }).join(' ');

    return (
        <>
            {series.length > 1 && (
                <Legend names={series.map(({ name }) => name)} width={width} />
            )}
            {ticks.slice(1).map((tick) => (
                <polygon
                    key={tick}
                    points={ring(tick / high)}
                    fill="none"
                    stroke="var(--chart-grid)"
                />
            ))}
            {labels.map((label, index) => {
                const end = pointAt(index, 1);
                const outside = pointAt(index, 1.12);
                const anchor =
                    Math.abs(outside.x - center.x) < 4
                        ? 'middle'
                        : outside.x > center.x
                          ? 'start'
                          : 'end';

                return (
                    <g key={index}>
                        <line
                            x1={center.x}
                            y1={center.y}
                            x2={end.x}
                            y2={end.y}
                            stroke="var(--chart-grid)"
                        />
                        <text
                            x={outside.x}
                            y={outside.y + FONT * 0.35}
                            textAnchor={anchor}
                            fill="var(--chart-muted)"
                        >
                            {label}
                        </text>
                    </g>
                );
            })}
            {series.map((item, position) => (
                <polygon
                    key={position}
                    points={labels
                        .map((_, index) => {
                            const point = pointAt(
                                index,
                                Math.max(0, item.values[index] ?? 0) / high,
                            );

                            return `${point.x},${point.y}`;
                        })
                        .join(' ')}
                    fill={seriesColor(position)}
                    fillOpacity={0.25}
                    stroke={seriesColor(position)}
                    strokeWidth={4}
                    strokeLinejoin="round"
                />
            ))}
        </>
    );
}

function ChartBody({
    data,
    width,
    height,
}: {
    data: ChartData;
    width: number;
    height: number;
}) {
    const size = { width, height };

    switch (data.type) {
        case 'pie':
            return <Pie data={data} {...size} />;
        case 'doughnut':
            return <Pie data={data} {...size} hole={0.58} />;
        case 'funnel':
            return <Funnel data={data} {...size} />;
        case 'radar':
            return <Radar data={data} {...size} />;
        default:
            return (
                <>
                    {data.series.length > 1 && (
                        <Legend
                            names={data.series.map(({ name }) => name)}
                            width={width}
                        />
                    )}
                    <Axes data={data} {...size} />
                </>
            );
    }
}

export function SlideChart({
    data,
    width,
    height,
}: {
    data: ChartData;
    width: number;
    height: number;
}) {
    const series = data.series.slice(0, MAX_SERIES);
    const chart = { ...data, series };
    const size = {
        width: Math.max(width - PADDING * 2, 40),
        height: Math.max(height - PADDING * 2, 40),
    };
    const summary = series
        .map(
            ({ name, values }) =>
                `${name}: ${data.labels.map((label, index) => `${label} ${values[index] ?? 0}`).join(', ')}`,
        )
        .join('. ');

    return (
        <svg
            role="img"
            aria-label={summary}
            viewBox={`0 0 ${width} ${height}`}
            className="slide-chart size-full overflow-hidden rounded-xl"
            fontSize={FONT}
        >
            <g transform={`translate(${PADDING} ${PADDING})`}>
                <ChartBody data={chart} {...size} />
            </g>
        </svg>
    );
}
