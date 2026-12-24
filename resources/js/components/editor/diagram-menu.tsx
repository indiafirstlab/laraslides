import { useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Button } from '@/components/button';
import { Choices } from '@/components/editor/choices';
import { Menu } from '@/components/editor/menu';
import { Icon } from '@/components/icon';
import { newConnector } from '@/lib/connectors';
import {
    newDbTable,
    parseSql,
    schemaItems,
    schemaSql,
    sqlDialects,
} from '@/lib/sql-schema';
import type { SqlDialect } from '@/lib/sql-schema';
import type { CanvasElement, DiagramSnapshot } from '@/types';

type Props = {
    /** Everything on the slide or diagram now. */
    elements: CanvasElement[];
    /** The size of the slide or diagram, to place new items on. */
    width: number;
    height: number;
    disabled?: boolean;
    title?: string;
    onInsert: (items: CanvasElement[]) => void;
    /** The big diagrams of the presentation; left out inside a diagram. */
    diagrams?: DiagramSnapshot[];
    onNewDiagram?: () => void;
    onEditDiagram?: (diagram: DiagramSnapshot) => void;
    onPlaceDiagram?: (diagram: DiagramSnapshot) => void;
};

function SqlImportDialog({
    ref,
    width,
    height,
    onInsert,
}: {
    ref: RefObject<HTMLDialogElement | null>;
    width: number;
    height: number;
    onInsert: (items: CanvasElement[]) => void;
}) {
    const [sql, setSql] = useState('');
    const schema = parseSql(sql);
    const found = schema.tables.length;

    return (
        <dialog
            ref={ref}
            aria-labelledby="sql-import-title"
            className="w-[min(40rem,calc(100vw-2rem))] rounded-xl bg-mount p-6 text-ink"
        >
            <h2
                id="sql-import-title"
                className="font-display text-2xl font-bold"
            >
                Draw tables from SQL
            </h2>
            <div className="mt-4 flex flex-col gap-3">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Paste CREATE TABLE statements from MySQL, PostgreSQL or
                    SQLite
                    <textarea
                        className="field h-64 font-mono text-xs font-normal"
                        spellCheck={false}
                        placeholder={
                            'create table users (\n    id bigint primary key,\n    email varchar(255) not null unique\n);\n\ncreate table posts (\n    id bigint primary key,\n    user_id bigint not null references users (id),\n    title text not null\n);'
                        }
                        value={sql}
                        onChange={(event) => setSql(event.target.value)}
                    />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Or open a .sql file
                    <input
                        type="file"
                        accept=".sql,text/plain"
                        className="text-sm font-normal"
                        onChange={(event) => {
                            const file = event.target.files?.[0];

                            if (file) {
                                void file.text().then(setSql);
                            }
                        }}
                    />
                </label>
                <p role="status" className="text-sm text-muted">
                    {sql.trim() === ''
                        ? 'Foreign keys become lines between the tables.'
                        : found === 0
                          ? 'No CREATE TABLE statements were found.'
                          : `Found ${found} ${found === 1 ? 'table' : 'tables'} and ${schema.relations.length} ${schema.relations.length === 1 ? 'relation' : 'relations'}.`}
                </p>
            </div>
            <div className="mt-6 flex justify-end gap-2">
                <Button
                    variant="secondary"
                    onClick={() => ref.current?.close()}
                >
                    Close
                </Button>
                <Button
                    disabled={found === 0}
                    onClick={() => {
                        onInsert(schemaItems(schema, width, height));
                        setSql('');
                        ref.current?.close();
                    }}
                >
                    <Icon name="table" />
                    Add {found > 0 ? found : ''}{' '}
                    {found === 1 ? 'table' : 'tables'}
                </Button>
            </div>
        </dialog>
    );
}

function SqlExportDialog({
    ref,
    elements,
}: {
    ref: RefObject<HTMLDialogElement | null>;
    elements: CanvasElement[];
}) {
    const [dialect, setDialect] = useState<SqlDialect>('mysql');
    const [copied, setCopied] = useState(false);
    const sql = schemaSql(elements, dialect);

    function save() {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(
            new Blob([`${sql}\n`], { type: 'application/sql' }),
        );
        link.download = 'schema.sql';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }

    return (
        <dialog
            ref={ref}
            aria-labelledby="sql-export-title"
            className="w-[min(40rem,calc(100vw-2rem))] rounded-xl bg-mount p-6 text-ink"
        >
            <h2
                id="sql-export-title"
                className="font-display text-2xl font-bold"
            >
                Tables as SQL
            </h2>
            <div className="mt-4 flex flex-col gap-3">
                <Choices
                    label="Database"
                    value={dialect}
                    options={sqlDialects}
                    onChange={(value) => {
                        setDialect(value);
                        setCopied(false);
                    }}
                />
                {sql ? (
                    <textarea
                        aria-label="SQL"
                        readOnly
                        className="field h-72 font-mono text-xs"
                        spellCheck={false}
                        value={sql}
                    />
                ) : (
                    <p className="text-sm text-muted">
                        There are no database tables here yet.
                    </p>
                )}
                <p className="text-xs text-muted">
                    Lines between two columns become foreign keys, on the side
                    with the crow&apos;s foot. Many to many needs a table in
                    between.
                </p>
            </div>
            <div className="mt-6 flex justify-end gap-2">
                <Button
                    variant="secondary"
                    onClick={() => ref.current?.close()}
                >
                    Close
                </Button>
                <Button variant="secondary" disabled={!sql} onClick={save}>
                    <Icon name="download" />
                    Save .sql file
                </Button>
                <Button
                    disabled={!sql}
                    onClick={() =>
                        void navigator.clipboard
                            .writeText(sql)
                            .then(() => setCopied(true))
                    }
                >
                    <Icon name={copied ? 'check' : 'copy'} />
                    {copied ? 'Copied' : 'Copy'}
                </Button>
            </div>
        </dialog>
    );
}

/** Database tables, SQL, connectors and big diagrams. */
export function DiagramMenu({
    elements,
    width,
    height,
    disabled,
    title,
    onInsert,
    diagrams,
    onNewDiagram,
    onEditDiagram,
    onPlaceDiagram,
}: Props) {
    const importRef = useRef<HTMLDialogElement>(null);
    const exportRef = useRef<HTMLDialogElement>(null);
    const tableCount = elements.filter(
        ({ type }) => type === 'db-table',
    ).length;

    function addTable() {
        const table = newDbTable(tableCount);
        onInsert([
            {
                ...table,
                id: crypto.randomUUID(),
                x: Math.round(
                    Math.min(
                        width - table.width - 40,
                        80 + (tableCount % 4) * 340,
                    ),
                ),
                y: Math.round((height - table.height) / 2),
            },
        ]);
    }

    function addConnector() {
        const middle = height / 2;
        onInsert([
            newConnector(
                { x: width / 2 - 160, y: middle },
                { x: width / 2 + 160, y: middle },
                elements,
                { route: 'straight' },
            ),
        ]);
    }

    return (
        <>
            <Menu
                label={
                    <>
                        <Icon name="diagram" />
                        <span className="max-2xl:sr-only">Diagram</span>
                    </>
                }
                name="Diagram"
                disabled={disabled}
                title={title}
            >
                {(close) => (
                    <div className="flex w-72 flex-col gap-1">
                        <p className="px-2 pt-1 pb-2 text-xs text-pretty text-muted">
                            To join two items, select one and drag a blue arrow
                            onto the other. Click an arrow to add a joined copy.
                        </p>
                        <Button
                            variant="quiet"
                            className="justify-start"
                            onClick={() => {
                                addConnector();
                                close();
                            }}
                        >
                            <Icon name="connector" />
                            Connector
                        </Button>
                        <Button
                            variant="quiet"
                            className="justify-start"
                            onClick={() => {
                                addTable();
                                close();
                            }}
                        >
                            <Icon name="table" />
                            Database table
                        </Button>
                        <Button
                            variant="quiet"
                            className="justify-start"
                            onClick={() => {
                                close();
                                importRef.current?.showModal();
                            }}
                        >
                            <Icon name="upload" />
                            Draw tables from SQL
                        </Button>
                        <Button
                            variant="quiet"
                            className="justify-start"
                            disabled={tableCount === 0}
                            onClick={() => {
                                close();
                                exportRef.current?.showModal();
                            }}
                        >
                            <Icon name="download" />
                            Tables as SQL
                        </Button>
                        {diagrams && onNewDiagram && (
                            <>
                                <h3 className="mt-2 border-t border-ink/10 px-2 pt-3 text-xs font-bold tracking-wide text-muted uppercase">
                                    Big diagrams
                                </h3>
                                <p className="px-2 pb-1 text-xs text-pretty text-muted">
                                    Draw on a larger page, then show it on
                                    slides. Slides update when you change it.
                                </p>
                                {diagrams.map((diagram) => (
                                    <div
                                        key={diagram.id}
                                        className="flex items-center gap-1 px-2"
                                    >
                                        <span className="min-w-0 flex-1 truncate text-sm">
                                            {diagram.title}
                                        </span>
                                        <Button
                                            variant="quiet"
                                            className="px-2"
                                            disabled={disabled}
                                            onClick={() => {
                                                onPlaceDiagram?.(diagram);
                                                close();
                                            }}
                                        >
                                            Place
                                        </Button>
                                        <Button
                                            variant="quiet"
                                            className="px-2"
                                            onClick={() =>
                                                onEditDiagram?.(diagram)
                                            }
                                        >
                                            Edit
                                        </Button>
                                    </div>
                                ))}
                                <Button
                                    variant="quiet"
                                    className="justify-start"
                                    onClick={onNewDiagram}
                                >
                                    <Icon name="plus" />
                                    New big diagram
                                </Button>
                            </>
                        )}
                    </div>
                )}
            </Menu>
            <SqlImportDialog
                ref={importRef}
                width={width}
                height={height}
                onInsert={onInsert}
            />
            <SqlExportDialog ref={exportRef} elements={elements} />
        </>
    );
}
