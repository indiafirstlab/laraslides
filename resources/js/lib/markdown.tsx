import type { ReactNode } from 'react';

export type Block =
    | { type: 'heading'; level: 1 | 2 | 3; text: string }
    | { type: 'list'; ordered: boolean; items: string[] }
    | { type: 'quote'; text: string }
    | { type: 'code'; text: string }
    | { type: 'image'; alt: string; url: string }
    | { type: 'paragraph'; text: string };

const LIST_ITEM = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/;
const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
export const INLINE =
    /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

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
        case 'paragraph':
            return <p key={key}>{renderInline(block.text)}</p>;
    }
}

export function Markdown({ source }: { source: string }) {
    return <>{parseBlocks(source).map(renderBlock)}</>;
}
