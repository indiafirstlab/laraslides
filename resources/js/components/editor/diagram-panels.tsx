import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { ColorPicker } from '@/components/editor/color-picker';
import {
    connectorMarks,
    connectorRoutes,
    dbTableHeight,
    relationKinds,
} from '@/lib/connectors';
import type {
    CanvasElement,
    ConnectorData,
    ConnectorFlow,
    ConnectorMark,
    DbColumn,
    Theme,
} from '@/types';

type Props = {
    theme: Theme;
    element: CanvasElement;
    elements: CanvasElement[];
    onChange: (changes: Partial<CanvasElement>) => void;
};

function MarkSelect({
    label,
    value,
    onChange,
}: {
    label: string;
    value: ConnectorMark;
    onChange: (mark: ConnectorMark) => void;
}) {
    return (
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
            {label}
            <select
                className="field py-1 font-normal"
                value={value}
                onChange={(event) =>
                    onChange(event.target.value as ConnectorMark)
                }
            >
                {connectorMarks.map((mark) => (
                    <option key={mark.value} value={mark.value}>
                        {mark.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

/** What an end is stuck to, in words. */
function endName(
    end: ConnectorData['from'],
    elements: CanvasElement[],
): string {
    const item = elements.find(({ id }) => id === end.id);

    if (!item) {
        return 'nothing';
    }

    const column = item.dbTable?.columns.find(({ id }) => id === end.column);
    const name =
        item.dbTable?.name ??
        item.text?.split('\n')[0].trim().slice(0, 24) ??
        item.icon ??
        item.type;

    return column ? `${name}.${column.name}` : name || item.type;
}

/** How a connector looks and what moves along it. */
export function ConnectorPanel({ theme, element, elements, onChange }: Props) {
    const connector = element.connector!;
    const change = (changes: Partial<ConnectorData>) =>
        onChange({ connector: { ...connector, ...changes } });
    const isRelation =
        connector.from.column !== undefined ||
        connector.to.column !== undefined;

    return (
        <>
            <p className="text-sm text-muted">
                From <b>{endName(connector.from, elements)}</b> to{' '}
                <b>{endName(connector.to, elements)}</b>. Drag an end onto
                another item to move it there.
            </p>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
                Label
                <input
                    className="field font-normal"
                    maxLength={80}
                    placeholder={isRelation ? 'has many' : 'HTTPS'}
                    value={connector.label ?? ''}
                    onChange={(event) =>
                        change({ label: event.target.value || undefined })
                    }
                />
            </label>
            <Choices
                label="Line"
                value={connector.route}
                options={connectorRoutes}
                onChange={(route) => change({ route })}
            />
            {isRelation && (
                <Choices
                    label="Relation"
                    value={
                        relationKinds.find(
                            ({ marks }) =>
                                marks[0] === connector.startMark &&
                                marks[1] === connector.endMark,
                        )?.value ?? ''
                    }
                    options={relationKinds}
                    onChange={(kind) => {
                        const [startMark, endMark] = relationKinds.find(
                            ({ value }) => value === kind,
                        )!.marks;
                        change({ startMark, endMark });
                    }}
                />
            )}
            <div className="flex gap-2">
                <MarkSelect
                    label="Start"
                    value={connector.startMark}
                    onChange={(startMark) => change({ startMark })}
                />
                <MarkSelect
                    label="End"
                    value={connector.endMark}
                    onChange={(endMark) => change({ endMark })}
                />
            </div>
            <Button
                variant="secondary"
                onClick={() =>
                    change({
                        from: connector.to,
                        to: connector.from,
                        startMark: connector.endMark,
                        endMark: connector.startMark,
                        points: connector.points.toReversed(),
                    })
                }
            >
                Swap the ends
            </Button>
            <ColorPicker
                label="Line color"
                theme={theme}
                value={element.color ?? 'ink'}
                onChange={(color) => onChange({ color: color ?? undefined })}
            />
            <Choices
                label="Thickness"
                value={String(element.outlineWidth ?? 3)}
                options={[
                    { value: '2', label: 'Thin' },
                    { value: '3', label: 'Normal' },
                    { value: '6', label: 'Thick' },
                ]}
                onChange={(width) => onChange({ outlineWidth: Number(width) })}
            />
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    className="size-4 accent-cobalt"
                    checked={connector.dashed ?? false}
                    onChange={(event) =>
                        change({ dashed: event.target.checked || undefined })
                    }
                />
                Dashed line
            </label>
            <Choices<ConnectorFlow>
                label="Flow, all the time"
                value={connector.flow ?? 'none'}
                options={[
                    { value: 'none', label: 'Still' },
                    { value: 'dashes', label: 'Moving dashes' },
                    { value: 'dots', label: 'Dots' },
                ]}
                onChange={(flow) =>
                    change({ flow: flow === 'none' ? undefined : flow })
                }
            />
            {element.send && (
                <ColorPicker
                    label="Color of what is sent"
                    theme={theme}
                    value={element.fill ?? 'accent'}
                    onChange={(fill) => onChange({ fill })}
                />
            )}
        </>
    );
}

function newColumn(): DbColumn {
    return { id: crypto.randomUUID(), name: '', type: 'varchar(255)' };
}

const flags: {
    key: 'primary' | 'foreign' | 'nullable' | 'unique';
    label: string;
    title: string;
}[] = [
    { key: 'primary', label: 'PK', title: 'Primary key' },
    { key: 'foreign', label: 'FK', title: 'Foreign key' },
    { key: 'unique', label: 'UQ', title: 'Unique' },
    { key: 'nullable', label: 'Null', title: 'Can be empty' },
];

/** The name and the columns of a database table. */
export function DbTablePanel({ theme, element, elements, onChange }: Props) {
    const table = element.dbTable!;
    const scale =
        element.height / dbTableHeight(Math.max(table.columns.length, 1));
    const others = elements.filter(
        (other) => other.type === 'db-table' && other.id !== element.id,
    );

    function setColumns(columns: DbColumn[]) {
        onChange({
            dbTable: { ...table, columns },
            height: Math.round(dbTableHeight(columns.length) * scale),
        });
    }

    function changeColumn(id: string, changes: Partial<DbColumn>) {
        setColumns(
            table.columns.map((column) =>
                column.id === id ? { ...column, ...changes } : column,
            ),
        );
    }

    function move(index: number, by: -1 | 1) {
        const target = index + by;

        if (target < 0 || target >= table.columns.length) {
            return;
        }

        setColumns(
            table.columns
                .toSpliced(index, 1)
                .toSpliced(target, 0, table.columns[index]),
        );
    }

    return (
        <>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
                Table name
                <input
                    className="field font-mono font-normal"
                    maxLength={64}
                    value={table.name}
                    onChange={(event) =>
                        onChange({
                            dbTable: { ...table, name: event.target.value },
                        })
                    }
                />
            </label>
            <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">Columns</legend>
                {table.columns.map((column, index) => (
                    <div
                        key={column.id}
                        className="flex flex-col gap-1 rounded-md p-2 ring-1 ring-ink/10"
                    >
                        <div className="flex gap-1">
                            <input
                                aria-label={`Name of column ${index + 1}`}
                                className="field min-w-0 flex-1 py-1 font-mono text-sm"
                                placeholder="name"
                                maxLength={64}
                                value={column.name}
                                onChange={(event) =>
                                    changeColumn(column.id, {
                                        name: event.target.value,
                                    })
                                }
                            />
                            <input
                                aria-label={`Type of ${column.name || `column ${index + 1}`}`}
                                className="field w-28 py-1 font-mono text-sm"
                                placeholder="type"
                                maxLength={64}
                                list="sql-types"
                                value={column.type}
                                onChange={(event) =>
                                    changeColumn(column.id, {
                                        type: event.target.value,
                                    })
                                }
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                            {flags.map((flag) => (
                                <button
                                    key={flag.key}
                                    type="button"
                                    title={flag.title}
                                    aria-pressed={column[flag.key] ?? false}
                                    className="min-h-7 rounded px-1.5 text-xs font-bold ring-1 ring-ink/20 hover:ring-ink/50 aria-pressed:bg-ink aria-pressed:text-white"
                                    onClick={() =>
                                        changeColumn(column.id, {
                                            [flag.key]: column[flag.key]
                                                ? undefined
                                                : true,
                                        })
                                    }
                                >
                                    {flag.label}
                                </button>
                            ))}
                            <span className="flex-1" />
                            <Button
                                variant="quiet"
                                className="min-h-7 px-1.5"
                                aria-label={`Move ${column.name || 'column'} up`}
                                disabled={index === 0}
                                onClick={() => move(index, -1)}
                            >
                                ↑
                            </Button>
                            <Button
                                variant="quiet"
                                className="min-h-7 px-1.5"
                                aria-label={`Move ${column.name || 'column'} down`}
                                disabled={index === table.columns.length - 1}
                                onClick={() => move(index, 1)}
                            >
                                ↓
                            </Button>
                            <Button
                                variant="quiet"
                                className="min-h-7 px-1.5 text-danger"
                                aria-label={`Remove ${column.name || 'column'}`}
                                disabled={table.columns.length <= 1}
                                onClick={() =>
                                    setColumns(
                                        table.columns.filter(
                                            ({ id }) => id !== column.id,
                                        ),
                                    )
                                }
                            >
                                ✕
                            </Button>
                        </div>
                    </div>
                ))}
                <datalist id="sql-types">
                    {[
                        'bigint',
                        'integer',
                        'varchar(255)',
                        'text',
                        'boolean',
                        'decimal(10,2)',
                        'date',
                        'timestamp',
                        'json',
                        'uuid',
                    ].map((type) => (
                        <option key={type} value={type} />
                    ))}
                </datalist>
                <Button
                    variant="secondary"
                    disabled={table.columns.length >= 60}
                    onClick={() => setColumns([...table.columns, newColumn()])}
                >
                    Add column
                </Button>
            </fieldset>
            {others.length > 0 && (
                <p className="text-sm text-pretty text-muted">
                    To relate two tables, drag the dot beside a column onto a
                    column of the other table.
                </p>
            )}
            <ColorPicker
                label="Header color"
                theme={theme}
                value={element.color ?? 'accent'}
                onChange={(color) => onChange({ color: color ?? undefined })}
            />
        </>
    );
}
