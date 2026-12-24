import {
    DB_HEADER,
    DB_ROW,
    dbTableHeight,
    newConnector,
} from '@/lib/connectors';
import type {
    CanvasElement,
    ConnectorMark,
    DbColumn,
    DbTableData,
} from '@/types';

export type SqlDialect = 'mysql' | 'postgres' | 'sqlite';

export const sqlDialects: { value: SqlDialect; label: string }[] = [
    { value: 'mysql', label: 'MySQL or MariaDB' },
    { value: 'postgres', label: 'PostgreSQL' },
    { value: 'sqlite', label: 'SQLite' },
];

export type SqlRelation = {
    table: string;
    column: string;
    references: string;
    referencedColumn: string;
};

export type SqlSchema = {
    tables: (DbTableData & { key: string })[];
    relations: SqlRelation[];
};

export const DB_TABLE_WIDTH = 300;

/** Remove comments, so that they do not hide or invent statements. */
function withoutComments(sql: string): string {
    return sql
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/(--|#)[^\n]*/g, (comment, _start, offset, whole: string) =>
            // A # inside a quoted default value is not a comment.
            (whole.slice(0, offset).match(/'/g)?.length ?? 0) % 2 === 1
                ? comment
                : ' ',
        );
}

/** A name without its quotes and without a schema in front. */
function bareName(name: string): string {
    const last = name.trim().split('.').at(-1) ?? '';

    return last.replace(/^[`"[]|[`"\]]$/g, '');
}

/** Split on commas that are not inside brackets or quotes. */
function splitTopLevel(text: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let quote: string | null = null;
    let current = '';

    for (const character of text) {
        if (quote) {
            if (character === quote) {
                quote = null;
            }
        } else if (
            character === "'" ||
            character === '"' ||
            character === '`'
        ) {
            quote = character;
        } else if (character === '(') {
            depth++;
        } else if (character === ')') {
            depth--;
        } else if (character === ',' && depth === 0) {
            parts.push(current.trim());
            current = '';

            continue;
        }

        current += character;
    }

    if (current.trim()) {
        parts.push(current.trim());
    }

    return parts;
}

/** The text between a bracket and the bracket that closes it. */
function insideBrackets(
    text: string,
    open: number,
): { body: string; end: number } {
    let depth = 0;
    let quote: string | null = null;

    for (let index = open; index < text.length; index++) {
        const character = text[index];

        if (quote) {
            if (character === quote) {
                quote = null;
            }
        } else if (
            character === "'" ||
            character === '"' ||
            character === '`'
        ) {
            quote = character;
        } else if (character === '(') {
            depth++;
        } else if (character === ')') {
            depth--;

            if (depth === 0) {
                return { body: text.slice(open + 1, index), end: index };
            }
        }
    }

    return { body: text.slice(open + 1), end: text.length };
}

const NAME =
    String.raw`(?:` + '`[^`]+`' + String.raw`|"[^"]+"|\[[^\]]+\]|[\w$]+)`;
const QUALIFIED = `${NAME}(?:\\s*\\.\\s*${NAME})?`;

function names(list: string): string[] {
    return splitTopLevel(list).map((name) =>
        bareName(name.replace(/\(.*$/, '')),
    );
}

const CONSTRAINT_WORDS =
    /\s+(NOT\s+NULL|NULL|PRIMARY\s+KEY|UNIQUE|REFERENCES|DEFAULT|AUTO_INCREMENT|AUTOINCREMENT|IDENTITY|GENERATED|CHECK|COLLATE|CHARACTER\s+SET|COMMENT|CONSTRAINT|ON\s+UPDATE)\b/i;

/** Read CREATE TABLE and ALTER TABLE ... FOREIGN KEY statements. */
export function parseSql(sql: string): SqlSchema {
    const text = withoutComments(sql);
    const tables: SqlSchema['tables'] = [];
    const relations: SqlRelation[] = [];
    const create = new RegExp(
        `CREATE\\s+(?:OR\\s+REPLACE\\s+)?(?:TEMP(?:ORARY)?\\s+|UNLOGGED\\s+)?TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(${QUALIFIED})\\s*\\(`,
        'gi',
    );

    for (const match of text.matchAll(create)) {
        const name = bareName(match[1]);
        const open = match.index + match[0].length - 1;
        const { body } = insideBrackets(text, open);
        const columns: DbColumn[] = [];
        const primary: string[] = [];
        const unique: string[] = [];

        for (const part of splitTopLevel(body)) {
            const definition = part.replace(/^CONSTRAINT\s+\S+\s+/i, '');
            const tableKey = definition.match(/^PRIMARY\s+KEY\s*\(([^)]*)\)/i);
            const tableUnique = definition.match(
                /^UNIQUE(?:\s+(?:KEY|INDEX))?(?:\s+\S+)?\s*\(([^)]*)\)/i,
            );
            const foreign = definition.match(
                new RegExp(
                    `^FOREIGN\\s+KEY(?:\\s+${NAME})?\\s*\\(([^)]*)\\)\\s*REFERENCES\\s+(${QUALIFIED})\\s*\\(([^)]*)\\)`,
                    'i',
                ),
            );

            if (tableKey) {
                primary.push(...names(tableKey[1]));
            } else if (tableUnique) {
                const columnsInKey = names(tableUnique[1]);

                if (columnsInKey.length === 1) {
                    unique.push(columnsInKey[0]);
                }
            } else if (foreign) {
                const from = names(foreign[1]);
                const to = names(foreign[3]);
                from.forEach((column, index) =>
                    relations.push({
                        table: name,
                        column,
                        references: bareName(foreign[2]),
                        referencedColumn: to[index] ?? to[0] ?? 'id',
                    }),
                );
            } else if (
                /^(KEY|INDEX|FULLTEXT|SPATIAL|CHECK|EXCLUDE|PERIOD)\b/i.test(
                    definition,
                )
            ) {
                continue;
            } else {
                const column = definition.match(
                    new RegExp(`^(${NAME})\\s+([\\s\\S]*)$`),
                );

                if (!column) {
                    continue;
                }

                const rest = column[2];
                const cut = rest.search(CONSTRAINT_WORDS);
                const type = (cut < 0 ? rest : rest.slice(0, cut))
                    .trim()
                    .replace(/\s+/g, ' ');
                const columnName = bareName(column[1]);
                const reference = rest.match(
                    new RegExp(
                        `REFERENCES\\s+(${QUALIFIED})\\s*(?:\\(([^)]*)\\))?`,
                        'i',
                    ),
                );

                if (reference) {
                    relations.push({
                        table: name,
                        column: columnName,
                        references: bareName(reference[1]),
                        referencedColumn: reference[2]
                            ? names(reference[2])[0]
                            : 'id',
                    });
                }

                columns.push({
                    id: crypto.randomUUID(),
                    name: columnName,
                    type: type.toLowerCase() || 'text',
                    primary: /PRIMARY\s+KEY/i.test(rest) || undefined,
                    nullable:
                        (!/NOT\s+NULL/i.test(rest) &&
                            !/PRIMARY\s+KEY/i.test(rest)) ||
                        undefined,
                    unique: /\bUNIQUE\b/i.test(rest) || undefined,
                });
            }
        }

        for (const column of columns) {
            if (primary.includes(column.name)) {
                column.primary = true;
                column.nullable = undefined;
            }

            if (unique.includes(column.name)) {
                column.unique = true;
            }
        }

        tables.push({ key: name.toLowerCase(), name, columns });
    }

    const alter = new RegExp(
        `ALTER\\s+TABLE\\s+(?:ONLY\\s+)?(?:IF\\s+EXISTS\\s+)?(${QUALIFIED})([\\s\\S]*?);`,
        'gi',
    );

    for (const match of text.matchAll(alter)) {
        const foreign = new RegExp(
            `FOREIGN\\s+KEY(?:\\s+${NAME})?\\s*\\(([^)]*)\\)\\s*REFERENCES\\s+(${QUALIFIED})\\s*\\(([^)]*)\\)`,
            'gi',
        );

        for (const key of match[2].matchAll(foreign)) {
            const from = names(key[1]);
            const to = names(key[3]);
            from.forEach((column, index) =>
                relations.push({
                    table: bareName(match[1]),
                    column,
                    references: bareName(key[2]),
                    referencedColumn: to[index] ?? to[0] ?? 'id',
                }),
            );
        }
    }

    // A column that points to another table is a foreign key.
    for (const relation of relations) {
        const table = tables.find(
            ({ key }) => key === relation.table.toLowerCase(),
        );
        const column = table?.columns.find(
            ({ name }) => name.toLowerCase() === relation.column.toLowerCase(),
        );

        if (column) {
            column.foreign = true;
        }
    }

    return { tables, relations };
}

/** Place tables in columns, each under the one before, from left to right. */
function arrange(
    tables: SqlSchema['tables'],
    width: number,
    height: number,
): { x: number; y: number; height: number }[] {
    const gapX = 80;
    const gapY = 48;
    const margin = 48;
    const perRow = Math.max(
        1,
        Math.floor((width - 2 * margin + gapX) / (DB_TABLE_WIDTH + gapX)),
    );
    const sizes = tables.map(({ columns }) => dbTableHeight(columns.length));
    const tallest = (scale: number, count: number) => {
        const bottoms = Array.from({ length: count }, () => 0);

        for (const size of sizes) {
            const shortest = bottoms.indexOf(Math.min(...bottoms));
            bottoms[shortest] += size * scale + gapY;
        }

        return Math.max(...bottoms) - gapY;
    };
    // Shrink the rows until every table fits, but keep them readable.
    const columns = Math.min(perRow, tables.length);
    let scale = 1;

    while (scale > 0.4 && tallest(scale, columns) > height - 2 * margin) {
        scale -= 0.05;
    }

    const bottoms = Array.from({ length: columns }, () => margin);

    return sizes.map((size) => {
        const column = bottoms.indexOf(Math.min(...bottoms));
        const place = {
            x: margin + column * (DB_TABLE_WIDTH + gapX),
            y: bottoms[column],
            height: Math.round(size * scale),
        };
        bottoms[column] += size * scale + gapY;

        return place;
    });
}

function marksFor(
    column: DbColumn | undefined,
): [ConnectorMark, ConnectorMark] {
    // From the column that points, to the one it points to.
    const many: ConnectorMark = column?.unique ? 'zero-or-one' : 'zero-or-many';
    const one: ConnectorMark = column?.nullable ? 'zero-or-one' : 'one-only';

    return [many, one];
}

/** Database tables and the connectors between them, for a slide or diagram. */
export function schemaItems(
    schema: SqlSchema,
    width: number,
    height: number,
): CanvasElement[] {
    const places = arrange(schema.tables, width, height);
    const tables: CanvasElement[] = schema.tables.map((table, index) => ({
        id: crypto.randomUUID(),
        type: 'db-table',
        x: places[index].x,
        y: places[index].y,
        width: DB_TABLE_WIDTH,
        height: places[index].height,
        color: 'accent',
        dbTable: { name: table.name, columns: table.columns },
    }));
    const connectors = schema.relations.flatMap((relation) => {
        const findTable = (name: string) =>
            tables.find(
                ({ dbTable }) =>
                    dbTable!.name.toLowerCase() === name.toLowerCase(),
            );
        const findColumn = (table: CanvasElement | undefined, name: string) =>
            table?.dbTable!.columns.find(
                (column) => column.name.toLowerCase() === name.toLowerCase(),
            );
        const from = findTable(relation.table);
        const to = findTable(relation.references);
        const fromColumn = findColumn(from, relation.column);
        const toColumn = findColumn(to, relation.referencedColumn);

        if (!from || !to || !fromColumn) {
            return [];
        }

        const [startMark, endMark] = marksFor(fromColumn);

        return [
            newConnector(
                { id: from.id, column: fromColumn.id, x: 0, y: 0 },
                { id: to.id, column: toColumn?.id, x: 0, y: 0 },
                tables,
                { startMark, endMark, route: 'elbow' },
            ),
        ];
    });

    // Lines go behind the tables, so that one that crosses a table hides.
    return [...connectors, ...tables];
}

const manyMarks: ConnectorMark[] = ['many', 'one-or-many', 'zero-or-many'];

function quote(name: string, dialect: SqlDialect): string {
    return dialect === 'mysql'
        ? `\`${name.replaceAll('`', '``')}\``
        : `"${name.replaceAll('"', '""')}"`;
}

/** The SQL type for a column, with the auto-numbering that each database uses. */
function columnType(
    column: DbColumn,
    dialect: SqlDialect,
    isOnlyKey: boolean,
): string {
    const type = column.type.trim() || 'text';
    const isNumber = /^(big)?int(eger)?\b|^serial|^bigserial/i.test(type);

    if (!column.primary || !isOnlyKey || !isNumber) {
        return type;
    }

    switch (dialect) {
        case 'postgres':
            return /^big/i.test(type) ? 'bigserial' : 'serial';
        case 'mysql':
            return `${type.replace(/^bigserial/i, 'bigint').replace(/^serial/i, 'int')} auto_increment`;
        default:
            return 'integer';
    }
}

/** CREATE TABLE statements for the tables and relations on the canvas. */
export function schemaSql(
    elements: CanvasElement[],
    dialect: SqlDialect,
): string {
    const tables = elements.filter(
        (element) => element.type === 'db-table' && element.dbTable,
    );
    const byId = new Map(tables.map((table) => [table.id, table]));
    const keys = elements.flatMap((element) => {
        const connector = element.connector;

        if (element.type !== 'connector' || !connector) {
            return [];
        }

        const start = byId.get(connector.from.id ?? '');
        const end = byId.get(connector.to.id ?? '');
        const startColumn = start?.dbTable!.columns.find(
            ({ id }) => id === connector.from.column,
        );
        const endColumn = end?.dbTable!.columns.find(
            ({ id }) => id === connector.to.column,
        );

        if (!start || !end || !startColumn || !endColumn) {
            return [];
        }

        const startIsMany = manyMarks.includes(connector.startMark);
        const endIsMany = manyMarks.includes(connector.endMark);

        // Many to many needs a table in between, which is drawn on its own.
        if (startIsMany && endIsMany) {
            return [];
        }

        // The key sits on the "many" side, or on the side the line starts.
        const [table, column, other, otherColumn] =
            endIsMany && !startIsMany
                ? [end, endColumn, start, startColumn]
                : [start, startColumn, end, endColumn];

        return [
            {
                table: table.id,
                column: column.name,
                other: other.dbTable!.name,
                otherColumn: otherColumn.name,
            },
        ];
    });

    return tables
        .map((table) => {
            const { name, columns } = table.dbTable!;
            const primary = columns.filter((column) => column.primary);
            const lines = columns.map((column) =>
                [
                    `    ${quote(column.name, dialect)}`,
                    columnType(column, dialect, primary.length === 1),
                    primary.length === 1 && column.primary ? 'primary key' : '',
                    !column.primary && !column.nullable ? 'not null' : '',
                    column.unique && !column.primary ? 'unique' : '',
                ]
                    .filter(Boolean)
                    .join(' '),
            );

            if (primary.length > 1) {
                lines.push(
                    `    primary key (${primary.map((column) => quote(column.name, dialect)).join(', ')})`,
                );
            }

            for (const key of keys.filter(({ table: id }) => id === table.id)) {
                lines.push(
                    `    foreign key (${quote(key.column, dialect)}) references ${quote(key.other, dialect)} (${quote(key.otherColumn, dialect)})`,
                );
            }

            return `create table ${quote(name, dialect)} (\n${lines.join(',\n')}\n);`;
        })
        .join('\n\n');
}

/** A new, small table to start from. */
export function newDbTable(
    count: number,
): Omit<CanvasElement, 'id' | 'x' | 'y'> {
    const columns: DbColumn[] = [
        { id: crypto.randomUUID(), name: 'id', type: 'bigint', primary: true },
        { id: crypto.randomUUID(), name: 'name', type: 'varchar(255)' },
        {
            id: crypto.randomUUID(),
            name: 'created_at',
            type: 'timestamp',
            nullable: true,
        },
    ];

    return {
        type: 'db-table',
        width: DB_TABLE_WIDTH,
        height: DB_HEADER + columns.length * DB_ROW,
        color: 'accent',
        dbTable: { name: count ? `table_${count + 1}` : 'users', columns },
    };
}
