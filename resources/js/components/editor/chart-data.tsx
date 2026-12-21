import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { MAX_SERIES, seriesColor } from '@/components/slide-chart';
import type { ChartData as Data } from '@/types';

const MAX_LABELS = 20;

/** The numbers behind a chart, in a small table. */
export function ChartData({
    data,
    onChange,
}: {
    data: Data;
    onChange: (data: Data) => void;
}) {
    const isPie = data.type === 'pie';
    // A pie shows one set of numbers; the others return with another type.
    const series = isPie ? data.series.slice(0, 1) : data.series;
    const canAddLabel = data.labels.length < (isPie ? MAX_SERIES : MAX_LABELS);

    function setValue(position: number, index: number, value: string) {
        const number = Number(value.replace(',', '.'));

        if (Number.isFinite(number)) {
            onChange({
                ...data,
                series: data.series.map((item, current) =>
                    current === position
                        ? {
                              ...item,
                              values: data.labels.map((_, row) =>
                                  row === index
                                      ? number
                                      : (item.values[row] ?? 0),
                              ),
                          }
                        : item,
                ),
            });
        }
    }

    const cell =
        'w-full min-w-14 bg-transparent px-2 py-1.5 text-sm outline-none focus:bg-cobalt/10';

    return (
        <>
            <Choices
                label="Chart type"
                value={data.type}
                options={[
                    { value: 'bar', label: 'Bar' },
                    { value: 'line', label: 'Line' },
                    { value: 'pie', label: 'Pie' },
                ]}
                onChange={(type) => onChange({ ...data, type })}
            />
            <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">Numbers</h3>
                <div className="overflow-x-auto">
                    <table
                        data-theme="daylight"
                        className="slide w-full border-collapse font-sans [&_td]:border [&_td]:border-ink/20"
                    >
                        <tbody>
                            {!isPie && (
                                <tr>
                                    <td />
                                    {series.map((item, position) => (
                                        <td key={position}>
                                            <div
                                                className="border-t-4"
                                                style={{
                                                    borderColor:
                                                        seriesColor(position),
                                                }}
                                            >
                                                <input
                                                    aria-label={`Name of set ${position + 1}`}
                                                    className={`${cell} font-medium`}
                                                    value={item.name}
                                                    onChange={(event) =>
                                                        onChange({
                                                            ...data,
                                                            series: data.series.with(
                                                                position,
                                                                {
                                                                    ...item,
                                                                    name: event
                                                                        .target
                                                                        .value,
                                                                },
                                                            ),
                                                        })
                                                    }
                                                />
                                            </div>
                                        </td>
                                    ))}
                                </tr>
                            )}
                            {data.labels.map((label, index) => (
                                <tr key={index}>
                                    <td>
                                        <input
                                            aria-label={`Label ${index + 1}`}
                                            className={`${cell} font-medium`}
                                            value={label}
                                            onChange={(event) =>
                                                onChange({
                                                    ...data,
                                                    labels: data.labels.with(
                                                        index,
                                                        event.target.value,
                                                    ),
                                                })
                                            }
                                        />
                                    </td>
                                    {series.map((item, position) => (
                                        <td key={position}>
                                            <input
                                                // Starts over when undo or
                                                // another chart changes it.
                                                key={item.values[index]}
                                                aria-label={`${item.name}, ${label}`}
                                                inputMode="decimal"
                                                className={`${cell} tabular-nums`}
                                                defaultValue={
                                                    item.values[index] ?? 0
                                                }
                                                onBlur={(event) =>
                                                    setValue(
                                                        position,
                                                        index,
                                                        event.target.value,
                                                    )
                                                }
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter') {
                                                        event.currentTarget.blur();
                                                    }
                                                }}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    <Button
                        variant="secondary"
                        disabled={!canAddLabel}
                        onClick={() =>
                            onChange({
                                ...data,
                                labels: [...data.labels, 'New'],
                                series: data.series.map((item) => ({
                                    ...item,
                                    values: [...item.values, 0],
                                })),
                            })
                        }
                    >
                        Add row
                    </Button>
                    <Button
                        variant="secondary"
                        disabled={data.labels.length <= 1}
                        onClick={() =>
                            onChange({
                                ...data,
                                labels: data.labels.slice(0, -1),
                                series: data.series.map((item) => ({
                                    ...item,
                                    values: item.values.slice(
                                        0,
                                        data.labels.length - 1,
                                    ),
                                })),
                            })
                        }
                    >
                        Remove last row
                    </Button>
                    {!isPie && (
                        <>
                            <Button
                                variant="secondary"
                                disabled={data.series.length >= MAX_SERIES}
                                onClick={() =>
                                    onChange({
                                        ...data,
                                        series: [
                                            ...data.series,
                                            {
                                                name: `Set ${data.series.length + 1}`,
                                                values: data.labels.map(
                                                    () => 0,
                                                ),
                                            },
                                        ],
                                    })
                                }
                            >
                                Add column
                            </Button>
                            <Button
                                variant="secondary"
                                disabled={data.series.length <= 1}
                                onClick={() =>
                                    onChange({
                                        ...data,
                                        series: data.series.slice(0, -1),
                                    })
                                }
                            >
                                Remove last column
                            </Button>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
