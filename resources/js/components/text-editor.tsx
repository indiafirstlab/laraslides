import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import type { ClipboardEvent } from 'react';
import {
    lineMarker,
    segmentCss,
    sliceText,
    spliceText,
    textSegments,
} from '@/lib/rich-text';
import type { RichText } from '@/lib/rich-text';
import type { CanvasElement } from '@/types';

export const LIST_INDENT = '1.15em';

/** Keeps the selected words visible while a field in the bar has the focus. */
const HIGHLIGHT = 'selected-text';

const CLIPBOARD_TYPE = 'application/x-laraslides-text';

export type Point = { x: number; y: number };

let lastEditor: HTMLElement | null = null;

/** Go back to typing after using a field in the bar. */
export function focusText() {
    if (lastEditor?.isConnected) {
        lastEditor.focus({ preventScroll: true });
    }
}

/** Draw the text. React must not: the browser changes it while typing. */
function draw(
    host: HTMLElement,
    current: RichText,
    list: CanvasElement['list'],
    isUnderlined: boolean,
): boolean {
    const fresh = document.createElement('div');
    const lines = current.text.split('\n');

    textSegments(current).forEach((segments, index) => {
        const line = document.createElement('div');
        const marker = lineMarker(list, lines, index);
        line.className = 'slide-line';

        if (list) {
            line.style.paddingLeft = LIST_INDENT;
        }

        if (marker) {
            line.dataset.marker = marker;
        }

        for (const { text, style } of segments) {
            const span = document.createElement('span');
            span.textContent = text;
            Object.assign(span.style, segmentCss(style, isUnderlined));
            line.append(span);
        }

        if (segments.length === 0) {
            line.append(document.createElement('br'));
        }

        fresh.append(line);
    });

    if (fresh.innerHTML === host.innerHTML) {
        return false;
    }

    host.replaceChildren(...fresh.childNodes);

    return true;
}

function drawnText(host: HTMLElement): string {
    return Array.from(host.childNodes, (line) => line.textContent ?? '').join(
        '\n',
    );
}

/** The number of letters before a place in the drawn text. */
function offsetAt(host: HTMLElement, node: Node, offset: number): number {
    const lines = Array.from(host.childNodes);
    const isHost = node === host;
    const index = isHost
        ? offset
        : lines.findIndex((line) => line.contains(node));
    const before = lines
        .slice(0, Math.max(0, index))
        .reduce((sum, line) => sum + (line.textContent ?? '').length + 1, 0);

    if (isHost || index === -1) {
        return Math.min(before, drawnText(host).length);
    }

    const range = document.createRange();
    range.setStart(lines[index], 0);
    range.setEnd(node, offset);

    return before + range.toString().length;
}

function placeAt(host: HTMLElement, offset: number): [Node, number] {
    let rest = offset;

    for (const line of host.childNodes) {
        const length = (line.textContent ?? '').length;

        if (rest > length && line !== host.lastChild) {
            rest -= length + 1;
            continue;
        }

        const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);

        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const size = (node as Text).length;

            if (rest <= size) {
                return [node, rest];
            }

            rest -= size;
        }

        return [line, line.textContent ? line.childNodes.length : 0];
    }

    return [host, 0];
}

function offsetFromPoint(host: HTMLElement, { x, y }: Point): number | null {
    const position = document.caretPositionFromPoint?.(x, y);

    if (position) {
        return host.contains(position.offsetNode)
            ? offsetAt(host, position.offsetNode, position.offset)
            : null;
    }

    // Older versions of Safari.
    const range = document.caretRangeFromPoint?.(x, y);

    return range && host.contains(range.startContainer)
        ? offsetAt(host, range.startContainer, range.startOffset)
        : null;
}

type Props = {
    label: string;
    value: RichText;
    list?: CanvasElement['list'];
    isUnderlined: boolean;
    /** Where typing starts: at a place on the page, or at the end. */
    focusAt?: Point | 'end';
    onChange: (value: RichText) => void;
    /** Reports selected letters, or null when none are selected. */
    onSelect: (range: { start: number; end: number } | null) => void;
};

/** A field for text in which words can look different from each other. */
export function TextEditor({
    label,
    value,
    list,
    isUnderlined,
    focusAt,
    onChange,
    onSelect,
}: Props) {
    const hostRef = useRef<HTMLDivElement>(null);
    const latest = useRef(value);
    const selection = useRef([value.text.length, value.text.length]);
    const isComposing = useRef(false);

    function showSelection() {
        const host = hostRef.current;

        if (!host) {
            return;
        }

        const length = latest.current.text.length;
        const [anchor, focus] = selection.current.map((offset) =>
            placeAt(host, Math.min(offset, length)),
        );

        if (document.activeElement === host) {
            document
                .getSelection()
                ?.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]);
        } else if (lastEditor === host) {
            showHighlight();
        }
    }

    function showHighlight() {
        const host = hostRef.current;

        if (!host || typeof Highlight === 'undefined' || !CSS.highlights) {
            return;
        }

        const [start, end] = selection.current.toSorted((a, b) => a - b);

        if (start === end) {
            CSS.highlights.delete(HIGHLIGHT);

            return;
        }

        const range = new Range();
        range.setStart(...placeAt(host, start));
        range.setEnd(...placeAt(host, end));
        CSS.highlights.set(HIGHLIGHT, new Highlight(range));
    }

    function replace(start: number, end: number, added: RichText) {
        const { text } = latest.current;
        const startsLine = start === 0 || text[start - 1] === '\n';
        // A triple click also selects the line's end, which has to stay.
        const last =
            added.text &&
            startsLine &&
            end - start > 1 &&
            text[end - 1] === '\n'
                ? end - 1
                : end;
        const caret = start + added.text.length;
        latest.current = spliceText(latest.current, start, last, added);
        selection.current = [caret, caret];
        onSelect(null);
        onChange(latest.current);
    }

    const handleInput = useEffectEvent((event: InputEvent) => {
        const host = hostRef.current;
        const { inputType } = event;

        // Accents and Asian languages are read when a word is finished.
        if (
            !host ||
            event.isComposing ||
            isComposing.current ||
            inputType.includes('Composition')
        ) {
            return;
        }

        event.preventDefault();
        const target = event.getTargetRanges()[0];
        let [start, end] = (
            target
                ? [
                      offsetAt(host, target.startContainer, target.startOffset),
                      offsetAt(host, target.endContainer, target.endOffset),
                  ]
                : [...selection.current]
        ).toSorted((a, b) => a - b);

        if (inputType.startsWith('delete')) {
            if (start === end && inputType === 'deleteContentBackward') {
                start = Math.max(0, start - 1);
            } else if (start === end && inputType === 'deleteContentForward') {
                end = Math.min(latest.current.text.length, end + 1);
            }

            if (start !== end) {
                replace(start, end, { text: '' });
            }
        } else if (
            inputType === 'insertParagraph' ||
            inputType === 'insertLineBreak'
        ) {
            replace(start, end, { text: '\n' });
        } else if (
            inputType === 'insertText' ||
            inputType === 'insertReplacementText' ||
            inputType === 'insertFromDrop'
        ) {
            const text =
                event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
            replace(start, end, { text: text.replace(/\r\n?/g, '\n') });
        }
    });

    const handleCompositionEnd = useEffectEvent(() => {
        const host = hostRef.current;
        isComposing.current = false;

        if (!host) {
            return;
        }

        const before = latest.current.text;
        const after = drawnText(host);
        const limit = Math.min(before.length, after.length);
        let start = 0;
        let tail = 0;

        while (start < limit && before[start] === after[start]) {
            start++;
        }

        while (
            tail < limit - start &&
            before.at(-1 - tail) === after.at(-1 - tail)
        ) {
            tail++;
        }

        if (before !== after) {
            replace(start, before.length - tail, {
                text: after.slice(start, after.length - tail),
            });
        }

        draw(host, latest.current, list, isUnderlined);
        showSelection();
    });

    const handleSelection = useEffectEvent(() => {
        const host = hostRef.current;
        const current = document.getSelection();

        if (
            !host ||
            !current?.anchorNode ||
            !current.focusNode ||
            isComposing.current ||
            document.activeElement !== host ||
            !host.contains(current.anchorNode) ||
            !host.contains(current.focusNode)
        ) {
            return;
        }

        const anchor = offsetAt(host, current.anchorNode, current.anchorOffset);
        const focus = offsetAt(host, current.focusNode, current.focusOffset);
        selection.current = [anchor, focus];
        onSelect(
            anchor === focus
                ? null
                : {
                      start: Math.min(anchor, focus),
                      end: Math.max(anchor, focus),
                  },
        );
    });

    const startTyping = useEffectEvent(() => {
        const host = hostRef.current;

        if (!host || !focusAt) {
            return;
        }

        if (focusAt !== 'end') {
            const cell = host.closest('td, th')?.getBoundingClientRect();

            if (
                cell &&
                (focusAt.x < cell.left ||
                    focusAt.x > cell.right ||
                    focusAt.y < cell.top ||
                    focusAt.y > cell.bottom)
            ) {
                return;
            }

            const offset = offsetFromPoint(host, focusAt) ?? value.text.length;
            selection.current = [offset, offset];
        }

        host.focus({ preventScroll: true });
        showSelection();
    });

    useLayoutEffect(() => {
        latest.current = value;

        if (
            hostRef.current &&
            !isComposing.current &&
            draw(hostRef.current, value, list, isUnderlined)
        ) {
            showSelection();
        }
    });

    useEffect(() => {
        const host = hostRef.current!;
        const onInput = (event: InputEvent) => handleInput(event);
        const onCompositionEnd = () => handleCompositionEnd();
        const onSelection = () => handleSelection();
        host.addEventListener('beforeinput', onInput);
        host.addEventListener('compositionend', onCompositionEnd);
        document.addEventListener('selectionchange', onSelection);
        startTyping();

        return () => {
            host.removeEventListener('beforeinput', onInput);
            host.removeEventListener('compositionend', onCompositionEnd);
            document.removeEventListener('selectionchange', onSelection);

            if (lastEditor === host) {
                lastEditor = null;
                CSS.highlights?.delete(HIGHLIGHT);
            }
        };
    }, []);

    function copy(event: ClipboardEvent) {
        const [start, end] = selection.current.toSorted((a, b) => a - b);
        event.preventDefault();

        if (start === end) {
            return;
        }

        const copied = sliceText(latest.current, start, end);
        event.clipboardData.setData('text/plain', copied.text);
        event.clipboardData.setData(CLIPBOARD_TYPE, JSON.stringify(copied));

        if (event.type === 'cut') {
            replace(start, end, { text: '' });
        }
    }

    function paste(event: ClipboardEvent) {
        const [start, end] = selection.current.toSorted((a, b) => a - b);
        const own = event.clipboardData.getData(CLIPBOARD_TYPE);
        const text = event.clipboardData.getData('text/plain');
        event.preventDefault();

        if (own) {
            replace(start, end, JSON.parse(own) as RichText);
        } else if (text) {
            replace(start, end, { text: text.replace(/\r\n?/g, '\n') });
        }
    }

    return (
        <div
            ref={hostRef}
            role="textbox"
            aria-multiline="true"
            aria-label={label}
            tabIndex={0}
            contentEditable
            suppressContentEditableWarning
            spellCheck
            className="min-h-[1lh] cursor-text outline-none"
            onCompositionStart={() => {
                isComposing.current = true;
            }}
            onCopy={copy}
            onCut={copy}
            onPaste={paste}
            onDragStart={(event) => event.preventDefault()}
            onFocus={() => {
                lastEditor = hostRef.current;
                CSS.highlights?.delete(HIGHLIGHT);
                // The browser first puts the caret at the start.
                queueMicrotask(showSelection);
            }}
            onBlur={showHighlight}
        />
    );
}
