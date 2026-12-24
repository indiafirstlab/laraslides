import type { ReactNode } from 'react';
import { slideIcons } from '@/lib/shapes';
import { imageUrl } from '@/lib/slides';
import type { CanvasElement } from '@/types';

export type Block =
    | { type: 'heading'; level: 1 | 2 | 3; text: string }
    | { type: 'list'; ordered: boolean; items: string[] }
    | { type: 'quote'; text: string }
    | { type: 'code'; text: string }
    | { type: 'image'; alt: string; url: string }
    | { type: 'table'; header: string[]; rows: string[][] }
    | { type: 'paragraph'; text: string };

const LIST_ITEM = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/;
const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
export const INLINE =
    /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|:[A-Za-z](?:[A-Za-z ]*[A-Za-z])?:)/g;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/;

/** Icons by their name in lower case, as written between colons. */
const iconsByName = new Map(
    Object.entries(slideIcons).map(([name, path]) => [
        name.toLowerCase(),
        path,
    ]),
);

/** Whether a piece of text is an icon written as :Name:. */
export function isIconToken(part: string): boolean {
    const icon = /^:([A-Za-z ]+):$/.exec(part);

    return icon !== null && iconsByName.has(icon[1].toLowerCase());
}

function tableCells(line: string): string[] {
    return line
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((cell) => cell.trim());
}

/** Write cell text so that it stays inside its cell. */
function escapeCell(text: string): string {
    return text
        .replace(/\|/g, '/')
        .replace(/\s*\n\s*/g, ' ')
        .trim();
}

/**
 * The markdown for an item added from the Insert bar to a markdown slide,
 * or null when markdown cannot hold it.
 */
export function markdownFor(
    element: Omit<CanvasElement, 'id' | 'x' | 'y'>,
): string | null {
    switch (element.type) {
        case 'image':
            return element.image ? `![](${imageUrl(element.image)})` : null;
        case 'icon':
            return element.icon ? `:${element.icon}:` : null;
        case 'table': {
            const [header = [], ...rows] = element.rows ?? [];
            const width = Math.max(
                header.length,
                ...rows.map((row) => row.length),
                1,
            );
            const line = (cells: string[]) =>
                `| ${Array.from({ length: width }, (_, index) => escapeCell(cells[index] ?? '') || ' ').join(' | ')} |`;

            return [
                line(header),
                `|${' --- |'.repeat(width)}`,
                ...rows.map(line),
            ].join('\n');
        }
        default:
            return null;
    }
}

export function isSafeUrl(url: string): boolean {
    return /^(https?:\/\/|\/(?!\/))/i.test(url);
}

export function parseBlocks(source: string): Block[] {
    const lines = source.replace(/\r\n?/g, '\n').split('\n');
    const blocks: Block[] = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];

        if (line.trim() === '') {
            index++;
            continue;
        }

        if (line.startsWith('```')) {
            const code: string[] = [];
            index++;

            while (index < lines.length && !lines[index].startsWith('```')) {
                code.push(lines[index]);
                index++;
            }

            index++;
            blocks.push({ type: 'code', text: code.join('\n') });
            continue;
        }

        const heading = /^(#{1,3})\s+(.*)$/.exec(line);

        if (heading) {
            blocks.push({
                type: 'heading',
                level: heading[1].length as 1 | 2 | 3,
                text: heading[2],
            });
            index++;
            continue;
        }

        if (
            TABLE_ROW.test(line) &&
            index + 1 < lines.length &&
            TABLE_DIVIDER.test(lines[index + 1])
        ) {
            const header = tableCells(line);
            const rows: string[][] = [];
            index += 2;

            while (index < lines.length && TABLE_ROW.test(lines[index])) {
                rows.push(tableCells(lines[index]));
                index++;
            }

            blocks.push({ type: 'table', header, rows });
            continue;
        }

        const image = IMAGE.exec(line);

        if (image && isSafeUrl(image[2])) {
            blocks.push({ type: 'image', alt: image[1], url: image[2] });
            index++;
            continue;
        }

        const firstItem = LIST_ITEM.exec(line);

        if (firstItem) {
            const ordered = firstItem[2] !== undefined;
            const items: string[] = [];

            while (index < lines.length) {
                const item = LIST_ITEM.exec(lines[index]);

                if (!item || (item[2] !== undefined) !== ordered) {
                    break;
                }

                items.push(item[3]);
                index++;
            }

            blocks.push({ type: 'list', ordered, items });
            continue;
        }

        if (line.startsWith('>')) {
            const quote: string[] = [];

            while (index < lines.length && lines[index].startsWith('>')) {
                quote.push(lines[index].replace(/^>\s?/, ''));
                index++;
            }

            blocks.push({ type: 'quote', text: quote.join('\n') });
            continue;
        }

        const paragraph: string[] = [line];
        index++;

        while (
            index < lines.length &&
            lines[index].trim() !== '' &&
            !/^(#{1,3}\s|>|```|!\[)/.test(lines[index]) &&
            !TABLE_ROW.test(lines[index]) &&
            !LIST_ITEM.test(lines[index])
        ) {
            paragraph.push(lines[index]);
            index++;
        }

        blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    }

    return blocks;
}

function renderInline(text: string): ReactNode[] {
    return text.split(INLINE).map((part, index) => {
        if (/^\*\*[^*]+\*\*$/.test(part)) {
            return <strong key={index}>{part.slice(2, -2)}</strong>;
        }

        if (/^\*[^*]+\*$/.test(part)) {
            return <em key={index}>{part.slice(1, -1)}</em>;
        }

        if (/^`[^`]+`$/.test(part)) {
            return <code key={index}>{part.slice(1, -1)}</code>;
        }

        const icon = /^:([A-Za-z ]+):$/.exec(part);
        const iconPath = icon ? iconsByName.get(icon[1].toLowerCase()) : null;

        if (iconPath) {
            return (
                <svg
                    key={index}
                    role="img"
                    aria-label={icon![1]}
                    viewBox="0 0 24 24"
                    className="markdown-icon"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <path d={iconPath} />
                </svg>
            );
        }

        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);

        if (link && isSafeUrl(link[2])) {
            return (
                <a key={index} href={link[2]} target="_blank" rel="noreferrer">
                    {link[1]}
                </a>
            );
        }

        return part;
    });
}

function renderBlock(block: Block, key: number): ReactNode {
    switch (block.type) {
        case 'heading': {
            const Heading = `h${block.level}` as const;

            return <Heading key={key}>{renderInline(block.text)}</Heading>;
        }
        case 'list': {
            const List = block.ordered ? 'ol' : 'ul';

            return (
                <List key={key}>
                    {block.items.map((item, index) => (
                        <li key={index}>{renderInline(item)}</li>
                    ))}
                </List>
            );
        }
        case 'quote':
            return (
                <blockquote key={key}>{renderInline(block.text)}</blockquote>
            );
        case 'code':
            return (
                <pre key={key}>
                    <code>{block.text}</code>
                </pre>
            );
        case 'image':
            return <img key={key} src={block.url} alt={block.alt} />;
        case 'table':
            return (
                <table key={key}>
                    <thead>
                        <tr>
                            {block.header.map((cell, index) => (
                                <th key={index}>{renderInline(cell)}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {block.rows.map((row, rowIndex) => (
                            <tr key={rowIndex}>
                                {block.header.map((_, index) => (
                                    <td key={index}>
                                        {renderInline(row[index] ?? '')}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        case 'paragraph':
            return <p key={key}>{renderInline(block.text)}</p>;
    }
}

export function Markdown({ source }: { source: string }) {
    return <>{parseBlocks(source).map(renderBlock)}</>;
}
