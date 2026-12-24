import { Head, Link, router, useHttp } from '@inertiajs/react';
import { useEffect, useEffectEvent, useState } from 'react';
import type { CSSProperties } from 'react';
import { Button, buttonClass } from '@/components/button';
import { AddSlide } from '@/components/editor/add-slide';
import { AnimationOrder } from '@/components/editor/animation-panel';
import { AspectPicker } from '@/components/editor/aspect-picker';
import { CanvasStage, withGroups } from '@/components/editor/canvas-stage';
import { Choices } from '@/components/editor/choices';
import { DiagramMenu } from '@/components/editor/diagram-menu';
import { DownloadMenu } from '@/components/editor/download-menu';
import { ElementPanel } from '@/components/editor/element-panel';
import { LayersPanel } from '@/components/editor/layers-panel';
import { MarkdownPanel } from '@/components/editor/markdown-panel';
import { Rehearsal } from '@/components/editor/rehearsal';
import { pictureElement, Ribbon } from '@/components/editor/ribbon';
import type { NewElement } from '@/components/editor/ribbon';
import { SelectionPanel } from '@/components/editor/selection-panel';
import { SlidePanel } from '@/components/editor/slide-panel';
import { ThemePicker } from '@/components/editor/theme-picker';
import { Icon } from '@/components/icon';
import { SlideView } from '@/components/slide-view';
import type { Point } from '@/components/text-editor';
import { useAutosave } from '@/hooks/use-autosave';
import type { SaveStatus } from '@/hooks/use-autosave';
import { useHistory } from '@/hooks/use-history';
import { SlideSizeContext } from '@/hooks/use-slide-size';
import { moveAll } from '@/lib/arrange';
import { routeConnectors, withNewIds } from '@/lib/connectors';
import { applyLayout, fitSlide, toEditable } from '@/lib/layouts';
import { copyFormat, pasteFormat } from '@/lib/format';
import type { Format } from '@/lib/format';
import { markdownFor } from '@/lib/markdown';
import { formatText, hasText, readStyle, resizeText } from '@/lib/rich-text';
import type { TextRange } from '@/lib/rich-text';
import { createSlide, slideName, slideSize } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { show as present } from '@/routes/live';
import { home as library } from '@/routes';
import {
    edit as editDiagram,
    store as storeDiagram,
} from '@/routes/presentations/diagrams';
import { store as storeImage } from '@/routes/presentations/images';
import type {
    CanvasElement,
    Deck,
    DiagramSnapshot,
    Slide,
    SlideBody,
    SlideDesign,
    UploadedImage,
} from '@/types';

const saveLabels: Record<SaveStatus, string> = {
    saved: 'Saved',
    saving: 'Saving',
    failed: 'Not saved',
};

const kindLabels: Partial<Record<Slide['kind'], string>> = {
    canvas: 'Slide',
    markdown: 'Markdown',
    image: 'Uploaded page',
};

/** Marks copied items, so that they can be told apart from other text. */
const CLIPBOARD_TYPE = 'application/x-laraslides';

type Clipboard = { deckId: number } & (
    | { elements: CanvasElement[] }
    | { slide: Slide }
);

const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};

function isTyping(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable]') !== null
    );
}

export default function PresentationEdit({
    presentation,
    diagrams,
    canMakeMp4,
}: {
    presentation: Deck;
    diagrams: DiagramSnapshot[];
    canMakeMp4: boolean;
}) {
    const {
        value: deck,
        change: changeDeck,
        undo,
        redo,
        canUndo,
        canRedo,
    } = useHistory<Deck>(() => ({
        ...presentation,
        slides: presentation.slides.map(toEditable),
    }));
    const [slideId, setSlideId] = useState<string | null>(
        presentation.slides[0]?.id ?? null,
    );
    const [elementIds, setElementIds] = useState<string[]>([]);
    const [isEditing, setIsEditing] = useState(false);
    const [editPoint, setEditPoint] = useState<Point | null>(null);
    const [textRange, setTextRange] = useState<TextRange | null>(null);
    const [draggedId, setDraggedId] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    /** A copied look that the next clicked item gets. */
    const [painter, setPainter] = useState<Format | null>(null);
    const [isRehearsing, setIsRehearsing] = useState(false);
    const pasteUpload = useHttp<{ image: File | null }, UploadedImage>({
        image: null,
    });
    const { status, save } = useAutosave(deck);

    const { slides } = deck;
    const size = slideSize(deck.aspect);
    // Undo can take away the selected slide or item.
    const slide = slides.find(({ id }) => id === slideId) ?? slides[0] ?? null;
    const index = slide ? slides.indexOf(slide) : -1;
    const elements = slide?.kind === 'canvas' ? slide.content.elements : [];
    const selected = elements.filter(({ id }) => elementIds.includes(id));
    const element = selected.length === 1 ? selected[0] : null;
    const editingId = isEditing && element ? element.id : null;
    const range = editingId ? textRange : null;

    /** Keep the times of a rehearsal on the slides that were shown. */
    function keepRehearsal(times: Record<string, number>) {
        setSlides(
            (current) =>
                current.map((item) =>
                    times[item.id] === undefined
                        ? item
                        : ({
                              ...item,
                              content: {
                                  ...item.content,
                                  rehearsed: times[item.id],
                              },
                          } as Slide),
                ),
            'rehearsal',
        );
    }

    function setSlides(
        update: (slides: Slide[]) => Slide[],
        tag: string | null = null,
    ) {
        changeDeck(
            (current) => ({ ...current, slides: update(current.slides) }),
            tag,
        );
    }

    function selectElements(ids: string[]) {
        setElementIds(ids);
        setIsEditing(false);
        setTextRange(null);
    }

    /** Selecting an item while the format painter is on gives it the look. */
    function pickOnSlide(ids: string[]) {
        const target = elements.find(({ id }) => id === ids[0]);

        if (painter && target && ids.length === 1) {
            replaceElements(
                withGroups(elements, [target]).map((item) =>
                    pasteFormat(item, painter),
                ),
                null,
            );
            setPainter(null);
            setNotice('The look was copied.');
        }

        selectElements(ids);
    }

    function startPainting() {
        if (element) {
            setPainter(copyFormat(element));
            setNotice(
                'Click the item that should look the same. Escape stops.',
            );
        }
    }

    function pasteFormatOnSelected(format: Format) {
        replaceElements(
            selected.map((item) => pasteFormat(item, format)),
            null,
        );
    }

    function groupSelected() {
        const group = crypto.randomUUID();
        replaceElements(
            selected.map((item) => ({ ...item, group })),
            null,
        );
    }

    function ungroupSelected() {
        replaceElements(
            selected.map((item) => ({ ...item, group: undefined })),
            null,
        );
    }

    /** Move one item a place nearer the front or the back. */
    function shiftLayer(id: string, by: 1 | -1) {
        changeElements((current) => {
            const from = current.findIndex((item) => item.id === id);
            const to = from + by;

            return from === -1 || to < 0 || to >= current.length
                ? current
                : current.toSpliced(from, 1).toSpliced(to, 0, current[from]);
        });
    }

    function select(id: string | null) {
        setSlideId(id);
        selectElements([]);
    }

    function insert(added: Slide[], at: number) {
        setSlides((current) => current.toSpliced(at, 0, ...added));
        select(added[0].id);
    }

    function changeSlide(
        update: (slide: Slide) => Slide,
        tag: string | null = null,
    ) {
        setSlides(
            (current) =>
                current.map((item) =>
                    item.id === slide?.id ? update(item) : item,
                ),
            tag,
        );
    }

    function changeBody(body: SlideBody, tag: string | null = null) {
        changeSlide(({ id, notes }) => ({ id, notes, ...body }), tag);
    }

    function changeElements(
        update: (elements: CanvasElement[]) => CanvasElement[],
        tag: string | null = null,
    ) {
        changeSlide(
            (current) =>
                current.kind === 'canvas'
                    ? {
                          ...current,
                          content: {
                              ...current.content,
                              elements: routeConnectors(
                                  update(current.content.elements),
                              ),
                          },
                      }
                    : current,
            tag,
        );
    }

    function changeElement(
        id: string,
        changes: Partial<CanvasElement>,
        tag = `${id} ${Object.keys(changes).join()}`,
    ) {
        changeElements(
            (current) =>
                current.map((item) =>
                    item.id === id ? { ...item, ...changes } : item,
                ),
            tag,
        );
    }

    /** Put changed items in the place of the old ones. */
    function replaceElements(changed: CanvasElement[], tag: string | null) {
        changeElements(
            (current) =>
                current.map(
                    (item) => changed.find(({ id }) => id === item.id) ?? item,
                ),
            tag,
        );
    }

    /** Change the selected words, or all text of the selected items. */
    function formatSelected(
        update: (item: CanvasElement) => CanvasElement,
        name: string,
    ) {
        changeElements(
            (current) =>
                current.map((item) =>
                    elementIds.includes(item.id) && hasText(item)
                        ? update(item)
                        : item,
                ),
            `${name} ${elementIds.join()} ${range?.start} ${range?.end}`,
        );
    }

    function format(changes: Partial<CanvasElement>) {
        formatSelected(
            (item) => formatText(item, range, changes),
            Object.keys(changes).join(),
        );
    }

    /** Later items are drawn on top of earlier ones. */
    function restack(place: 'front' | 'back') {
        const isSelected = ({ id }: CanvasElement) => elementIds.includes(id);
        changeElements((current) => {
            const moved = current.filter(isSelected);
            const others = current.filter((item) => !isSelected(item));

            return place === 'front'
                ? [...others, ...moved]
                : [...moved, ...others];
        });
    }

    function addElements(
        added: (NewElement & { id?: string })[],
    ): CanvasElement[] {
        const items = withNewIds(added).map((item): CanvasElement => ({
            x: Math.round((size.width - item.width) / 2),
            y: Math.round((size.height - item.height) / 2),
            ...item,
        }));

        if (slide?.kind === 'image') {
            // An uploaded page becomes a picture that other items lie on.
            const { path, background, transition } = slide.content;
            changeBody({
                kind: 'canvas',
                content: {
                    background,
                    transition,
                    elements: [
                        {
                            id: crypto.randomUUID(),
                            type: 'image',
                            x: 0,
                            y: 0,
                            width: size.width,
                            height: size.height,
                            image: path,
                        },
                        ...items,
                    ],
                },
            });
        } else {
            changeElements((current) => [...current, ...items]);
        }

        selectElements(items.map(({ id }) => id));

        return items;
    }

    function addElement(added: NewElement) {
        if (slide?.kind === 'markdown') {
            const text = markdownFor(added);

            if (text !== null) {
                const { markdown } = slide.content;
                changeBody({
                    kind: 'markdown',
                    content: {
                        ...slide.content,
                        markdown:
                            `${markdown.trimEnd()}\n\n${text}\n`.trimStart(),
                    },
                });
            }

            return;
        }

        const [item] = addElements([added]);
        setEditPoint(null);
        setIsEditing(item.type === 'text' && !item.text);
    }

    /** Store the deck, then open a big diagram in its own editor. */
    function openDiagram(id: number) {
        void save().then(() =>
            router.visit(
                editDiagram.url({ presentation: deck.id, diagram: id }),
            ),
        );
    }

    function removeElements() {
        changeElements((current) =>
            current.filter(({ id }) => !elementIds.includes(id)),
        );
        selectElements([]);
    }

    const movable = selected.filter(({ locked }) => !locked);

    function duplicateElements() {
        addElements(moveAll(selected, 24, 24, size));
    }

    function startEditing(id: string, x: number, y: number) {
        const item = elements.find((other) => other.id === id);

        if (item?.type === 'image') {
            if (!item.image) {
                document
                    .querySelector<HTMLInputElement>(
                        '#slide-settings input[type=file]',
                    )
                    ?.click();
            }

            return;
        }

        if (
            item?.type !== 'text' &&
            item?.type !== 'shape' &&
            item?.type !== 'table'
        ) {
            return;
        }

        setEditPoint(x || y ? { x, y } : null);
        setTextRange(null);
        setIsEditing(true);
    }

    function move(id: string, to: number) {
        setSlides((current) => {
            const from = current.findIndex((item) => item.id === id);

            return from === -1 || to < 0 || to >= current.length
                ? current
                : current.toSpliced(from, 1).toSpliced(to, 0, current[from]);
        });
    }

    function duplicate() {
        if (slide) {
            insert(
                [{ ...structuredClone(slide), id: crypto.randomUUID() }],
                index + 1,
            );
        }
    }

    function remove() {
        if (slide) {
            const remaining = slides.filter((item) => item !== slide);
            setSlides(() => remaining);
            select(
                remaining[Math.min(index, remaining.length - 1)]?.id ?? null,
            );
            setNotice('Slide deleted.');
        }
    }

    function changeDesign(target: Slide, design: SlideDesign): Slide {
        return {
            ...target,
            content: { ...target.content, ...design },
        } as Slide;
    }

    function splitIntoSlides(parts: string[]) {
        const [first, ...rest] = parts;
        const added = rest.map((markdown) =>
            createSlide({ kind: 'markdown', content: { markdown } }),
        );

        setSlides((current) =>
            current.flatMap((item) =>
                item.id === slide?.id && item.kind === 'markdown'
                    ? [
                          {
                              ...item,
                              content: { ...item.content, markdown: first },
                          },
                          ...added,
                      ]
                    : [item],
            ),
        );
    }

    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        const hasCommand = event.metaKey || event.ctrlKey;
        const key = event.key.toLowerCase();

        if (
            // Keys that choose a character while writing, say, Japanese.
            event.isComposing ||
            event.keyCode === 229 ||
            isRehearsing ||
            (event.target instanceof Element && event.target.closest('dialog'))
        ) {
            return;
        }

        if (hasCommand && (key === 'z' || key === 'y')) {
            event.preventDefault();

            return key === 'y' || event.shiftKey ? redo() : undo();
        }

        if (event.key === 'Escape' && painter) {
            setPainter(null);

            return;
        }

        if (event.key === 'Escape' && selected.length > 0) {
            // This press closes the open menu.
            if (document.querySelector('[popover]:popover-open')) {
                return;
            }

            if (isEditing) {
                selectElements(elementIds);
            } else {
                selectElements([]);
            }

            return;
        }

        const style = { b: 'bold', i: 'italic', u: 'underline' } as const;

        const texts = selected.filter(hasText);

        if (hasCommand && texts.length > 0 && key in style) {
            const name = style[key as keyof typeof style];
            event.preventDefault();

            return format({
                [name]: !texts.every((item) => readStyle(item, range)[name]),
            });
        }

        if (isTyping(event.target)) {
            return;
        }

        if (hasCommand && key === 'd') {
            event.preventDefault();

            return selected.length > 0 ? duplicateElements() : duplicate();
        }

        if (hasCommand && key === 'a' && elements.length > 0) {
            event.preventDefault();

            return selectElements(
                elements
                    .filter(({ locked, hidden }) => !locked && !hidden)
                    .map(({ id }) => id),
            );
        }

        if (hasCommand && key === 'g' && selected.length > 0) {
            event.preventDefault();

            return event.shiftKey
                ? ungroupSelected()
                : selected.length > 1 && groupSelected();
        }

        // Alt with C and V copies and pastes how an item looks.
        if (hasCommand && event.altKey && event.code === 'KeyC' && element) {
            event.preventDefault();
            setPainter(null);
            window.sessionStorage.setItem(
                'editor.format',
                JSON.stringify(copyFormat(element)),
            );

            return setNotice(
                'The look was copied. Alt and V gives it to other items.',
            );
        }

        if (hasCommand && event.altKey && event.code === 'KeyV') {
            const copied = window.sessionStorage.getItem('editor.format');
            event.preventDefault();

            return (
                copied && pasteFormatOnSelected(JSON.parse(copied) as Format)
            );
        }

        if (selected.length === 0) {
            return;
        }

        const arrow = arrows[event.key];

        if (arrow) {
            const step = event.shiftKey ? 1 : 10;
            event.preventDefault();

            if (movable.length > 0) {
                replaceElements(
                    moveAll(movable, arrow[0] * step, arrow[1] * step, size),
                    `move ${elementIds.join()}`,
                );
            }
        } else if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();

            if (selected.every(({ locked }) => locked)) {
                setNotice(
                    'This item is locked. Unlock it in the layers first.',
                );
            } else {
                changeElements((current) =>
                    current.filter(
                        ({ id, locked }) => locked || !elementIds.includes(id),
                    ),
                );
                selectElements([]);
            }
        } else if (
            element &&
            event.key === 'Enter' &&
            event.target instanceof HTMLElement &&
            (event.target === document.body || event.target.dataset.element)
        ) {
            event.preventDefault();
            startEditing(element.id, 0, 0);
        }
    });

    const handleClipboard = useEffectEvent((event: ClipboardEvent) => {
        if (
            isTyping(event.target) ||
            !event.clipboardData ||
            !window.getSelection()?.isCollapsed ||
            !slide
        ) {
            return;
        }

        if (event.type !== 'paste') {
            const hasSelection = selected.length > 0;
            const copied: Clipboard = hasSelection
                ? { deckId: deck.id, elements: selected }
                : { deckId: deck.id, slide };
            event.preventDefault();
            event.clipboardData.setData(CLIPBOARD_TYPE, JSON.stringify(copied));
            event.clipboardData.setData(
                'text/plain',
                hasSelection
                    ? selected.flatMap(({ text }) => text || []).join('\n')
                    : slideName(slide, index),
            );

            if (event.type === 'cut') {
                if (hasSelection) {
                    removeElements();
                } else {
                    remove();
                }
            }

            return;
        }

        const own = event.clipboardData.getData(CLIPBOARD_TYPE);
        const picture = [...event.clipboardData.files].find((file) =>
            /^image\/(jpeg|png|gif|webp)$/.test(file.type),
        );
        const text = event.clipboardData.getData('text/plain').trim();

        if (own) {
            event.preventDefault();
            paste(JSON.parse(own) as Clipboard);
        } else if (slide.kind === 'markdown') {
            return;
        } else if (picture) {
            event.preventDefault();
            pasteUpload.transform(() => ({ image: picture }));
            pasteUpload
                .post(storeImage.url(deck.id), {
                    onSuccess: (image) => addElement(pictureElement(image)),
                    onError: () => setNotice('This picture is too large.'),
                })
                .catch(() => setNotice('The picture could not be pasted.'));
        } else if (text) {
            event.preventDefault();
            addElement({
                type: 'text',
                width: 800,
                height: 60,
                size: 32,
                text: text.slice(0, 5000),
            });
        }
    });

    function paste(copied: Clipboard) {
        const files = /"(image|video|path)":"[^"]/;

        // Deleting the other presentation would delete the file as well.
        if (copied.deckId !== deck.id && files.test(JSON.stringify(copied))) {
            setNotice(
                'Pictures and videos cannot be copied from another presentation. Add the file here instead.',
            );
        } else if ('slide' in copied) {
            insert([{ ...copied.slide, id: crypto.randomUUID() }], index + 1);
        } else if (slide?.kind === 'markdown') {
            setNotice('A Markdown slide holds only text. Pick another slide.');
        } else {
            addElements(
                moveAll(copied.elements, 24, 24, size).map((item) => ({
                    ...item,
                    role: undefined,
                })),
            );
        }
    }

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => handleKey(event);
        const onClipboard = (event: ClipboardEvent) => handleClipboard(event);
        const names = ['copy', 'cut', 'paste'] as const;
        window.addEventListener('keydown', onKey);
        names.forEach((name) => document.addEventListener(name, onClipboard));

        return () => {
            window.removeEventListener('keydown', onKey);
            names.forEach((name) =>
                document.removeEventListener(name, onClipboard),
            );
        };
    }, []);

    useEffect(() => {
        if (!notice) {
            return;
        }

        const timer = window.setTimeout(() => setNotice(null), 6_000);

        return () => window.clearTimeout(timer);
    }, [notice]);

    async function leaveTo(url: string) {
        if (await save()) {
            router.visit(url);
        }
    }

    return (
        <SlideSizeContext value={size}>
            <div
                className="flex min-h-dvh flex-col bg-table text-ink lg:h-dvh"
                style={
                    {
                        '--slide-ratio': size.width / size.height,
                    } as CSSProperties
                }
            >
                <Head title={deck.title} />

                <header className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-room px-3 py-2.5 text-white">
                    <Link
                        href={library()}
                        aria-label="All presentations"
                        className={buttonClass('room')}
                        onClick={(event) => {
                            event.preventDefault();
                            void leaveTo(library.url());
                        }}
                    >
                        <Icon name="left" />
                        <span className="max-sm:hidden">All presentations</span>
                    </Link>
                    <input
                        aria-label="Presentation title"
                        className="min-w-40 flex-1 rounded-md px-2 py-1 font-display text-xl font-bold hover:bg-white/10 focus:bg-white/10 focus:outline-2 focus:outline-lamp"
                        maxLength={200}
                        value={deck.title}
                        onChange={(event) => {
                            const title = event.target.value;
                            changeDeck(
                                (current) => ({ ...current, title }),
                                'title',
                            );
                        }}
                    />
                    <p
                        role="status"
                        className={cn(
                            'text-sm text-white/75',
                            status === 'failed' && 'font-medium text-lamp',
                        )}
                    >
                        {saveLabels[status]}
                    </p>
                    {status === 'failed' && (
                        <Button variant="room" onClick={() => void save()}>
                            Try again
                        </Button>
                    )}
                    <ThemePicker
                        value={deck.theme}
                        slide={slide}
                        onChange={(theme) =>
                            changeDeck((current) => ({ ...current, theme }))
                        }
                    />
                    <AspectPicker
                        value={deck.aspect}
                        onChange={(aspect) =>
                            changeDeck((current) => ({
                                ...current,
                                aspect,
                                slides: current.slides.map((item) =>
                                    fitSlide(
                                        item,
                                        slideSize(aspect).height,
                                        slideSize(current.aspect).height,
                                    ),
                                ),
                            }))
                        }
                    />
                    <DownloadMenu
                        deck={deck}
                        slideIndex={Math.max(index, 0)}
                        canMakeMp4={canMakeMp4}
                        onSave={save}
                    />
                    <Button
                        variant="room"
                        disabled={slides.length === 0}
                        title="Go through the slides and time each one"
                        onClick={() => setIsRehearsing(true)}
                    >
                        <Icon name="timer" />
                        <span className="max-xl:sr-only">Rehearse</span>
                    </Button>
                    <Button
                        variant="lamp"
                        disabled={slides.length === 0}
                        onClick={() => void leaveTo(present.url(deck.id))}
                    >
                        <Icon name="play" />
                        Present
                    </Button>
                </header>

                <Ribbon
                    presentationId={deck.id}
                    theme={deck.theme}
                    insertMode={
                        slide === null
                            ? 'none'
                            : slide.kind === 'markdown'
                              ? 'markdown'
                              : 'all'
                    }
                    selected={selected}
                    range={range}
                    canUndo={canUndo}
                    canRedo={canRedo}
                    onUndo={undo}
                    onRedo={redo}
                    onInsert={addElement}
                    onFormat={format}
                    onResizeText={(by) =>
                        formatSelected(
                            (item) => resizeText(item, range, by),
                            'resize',
                        )
                    }
                    diagramMenu={
                        <DiagramMenu
                            elements={elements}
                            width={size.width}
                            height={size.height}
                            disabled={
                                slide === null || slide.kind === 'markdown'
                            }
                            title={
                                slide?.kind === 'markdown'
                                    ? 'A markdown slide holds text, pictures, icons and tables. Use a blank slide for this.'
                                    : 'Connectors, database tables and diagrams'
                            }
                            onInsert={addElements}
                            diagrams={diagrams}
                            onNewDiagram={() =>
                                void save().then(() =>
                                    router.post(storeDiagram.url(deck.id)),
                                )
                            }
                            onEditDiagram={({ id }) => openDiagram(id)}
                            onPlaceDiagram={(diagram) => {
                                const scale = Math.min(
                                    (size.width - 160) / diagram.width,
                                    (size.height - 120) / diagram.height,
                                );
                                addElements([
                                    {
                                        id: crypto.randomUUID(),
                                        type: 'diagram',
                                        width: Math.round(
                                            diagram.width * scale,
                                        ),
                                        height: Math.round(
                                            diagram.height * scale,
                                        ),
                                        x: Math.round(
                                            (size.width -
                                                diagram.width * scale) /
                                                2,
                                        ),
                                        y: Math.round(
                                            (size.height -
                                                diagram.height * scale) /
                                                2,
                                        ),
                                        diagram,
                                    },
                                ]);
                            }}
                        />
                    }
                />

                <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[14rem_minmax(0,1fr)_21rem]">
                    <nav
                        aria-label="Slides"
                        className="flex min-h-0 flex-col bg-mount/60"
                    >
                        <div className="p-3">
                            <AddSlide
                                theme={deck.theme}
                                onAdd={(added) =>
                                    insert(
                                        [fitSlide(added, size.height)],
                                        index + 1,
                                    )
                                }
                            />
                        </div>
                        <ol className="flex min-h-0 flex-1 gap-3 overflow-auto px-3 pt-1 pb-4 lg:flex-col">
                            {slides.map((item, position) => {
                                const isSelected = item.id === slide?.id;

                                return (
                                    <li
                                        key={item.id}
                                        draggable
                                        className={cn(
                                            'flex w-40 shrink-0 gap-2 lg:w-auto',
                                            item.id === draggedId &&
                                                'opacity-40',
                                        )}
                                        onDragStart={(event) => {
                                            event.dataTransfer.effectAllowed =
                                                'move';
                                            setDraggedId(item.id);
                                        }}
                                        onDragEnd={() => setDraggedId(null)}
                                        onDragOver={(event) =>
                                            event.preventDefault()
                                        }
                                        onDrop={(event) => {
                                            event.preventDefault();

                                            if (draggedId) {
                                                move(draggedId, position);
                                            }
                                        }}
                                    >
                                        <span
                                            className={cn(
                                                'w-5 pt-1 text-right text-xs text-muted tabular-nums',
                                                isSelected &&
                                                    'font-semibold text-cobalt',
                                            )}
                                        >
                                            {position + 1}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={slideName(
                                                item,
                                                position,
                                            )}
                                            aria-current={
                                                isSelected || undefined
                                            }
                                            className={cn(
                                                'min-w-0 flex-1 self-start overflow-hidden rounded-md text-left ring-1 ring-ink/15 hover:ring-ink/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt',
                                                isSelected &&
                                                    'ring-3 ring-cobalt ring-offset-2 hover:ring-cobalt',
                                            )}
                                            onClick={() => select(item.id)}
                                        >
                                            <SlideView
                                                slide={item}
                                                theme={deck.theme}
                                            />
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                    </nav>

                    <main className="flex min-h-0 min-w-0 flex-col">
                        <div
                            className="light-table relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-auto p-6"
                            onPointerDown={(event) => {
                                if (
                                    !(event.target as Element).closest(
                                        '[contenteditable], button',
                                    )
                                ) {
                                    selectElements([]);
                                }
                            }}
                        >
                            {slide ? (
                                <>
                                    <SlideView
                                        key={slide.id}
                                        slide={slide}
                                        theme={deck.theme}
                                        edit={{
                                            elementId: editingId,
                                            point: editPoint,
                                            onSelect: setTextRange,
                                            onChange: (changed) =>
                                                changeElement(
                                                    changed.id,
                                                    changed,
                                                    `type ${changed.id}`,
                                                ),
                                        }}
                                        className="max-w-[calc((100dvh-23rem)*var(--slide-ratio))] min-w-0 shrink-0 overflow-visible rounded-sm shadow-[0_18px_40px_-20px_rgb(21_32_58/0.7)] max-lg:max-w-none"
                                    >
                                        {slide.kind === 'markdown' &&
                                            !slide.content.markdown.trim() && (
                                                <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center font-sans text-lg opacity-65">
                                                    Type Markdown in the panel
                                                    to fill this slide
                                                </p>
                                            )}
                                        {slide.kind === 'canvas' && (
                                            <CanvasStage
                                                elements={elements}
                                                selectedIds={elementIds}
                                                editingId={editingId}
                                                isPainting={painter !== null}
                                                onSelect={pickOnSlide}
                                                onEdit={startEditing}
                                                onAdd={addElements}
                                                onChange={(changed) =>
                                                    replaceElements(
                                                        changed,
                                                        `drag ${elementIds.join()}`,
                                                    )
                                                }
                                            />
                                        )}
                                    </SlideView>
                                    <div
                                        role="toolbar"
                                        aria-label="Slide actions"
                                        className="flex flex-wrap justify-center gap-1 rounded-lg bg-mount p-1 shadow-sm"
                                    >
                                        <Button
                                            variant="quiet"
                                            disabled={index === 0}
                                            onClick={() =>
                                                move(slide.id, index - 1)
                                            }
                                        >
                                            <Icon name="up" />
                                            Earlier
                                        </Button>
                                        <Button
                                            variant="quiet"
                                            disabled={
                                                index === slides.length - 1
                                            }
                                            onClick={() =>
                                                move(slide.id, index + 1)
                                            }
                                        >
                                            <Icon name="down" />
                                            Later
                                        </Button>
                                        <Button
                                            variant="quiet"
                                            onClick={duplicate}
                                        >
                                            <Icon name="copy" />
                                            Duplicate
                                        </Button>
                                        <Button
                                            variant="quiet"
                                            onClick={remove}
                                        >
                                            <Icon name="trash" />
                                            Delete
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <p className="text-muted">
                                    Add a slide to get started.
                                </p>
                            )}
                            {notice && (
                                <div
                                    role="status"
                                    className="absolute top-3 z-10 flex items-center gap-3 rounded-md bg-room px-4 py-2 text-sm text-white shadow-lg"
                                >
                                    {notice}
                                </div>
                            )}
                        </div>
                        {slide && (
                            <label className="flex flex-col bg-mount px-5 pt-3 pb-2 text-sm font-medium">
                                <span>
                                    Speaker notes{' '}
                                    <span className="font-normal text-muted">
                                        Only you see these, on your phone
                                    </span>
                                </span>
                                <textarea
                                    className="mt-1 resize-none rounded-md py-1.5 text-base font-normal placeholder:text-muted focus:outline-none"
                                    rows={2}
                                    maxLength={20000}
                                    placeholder="What do you want to say here?"
                                    value={slide.notes ?? ''}
                                    onChange={(event) => {
                                        const notes = event.target.value;
                                        changeSlide(
                                            (current) => ({
                                                ...current,
                                                notes,
                                            }),
                                            `notes ${slide.id}`,
                                        );
                                    }}
                                />
                            </label>
                        )}
                    </main>

                    <aside
                        id="slide-settings"
                        aria-label="Settings"
                        className="flex min-h-0 flex-col gap-5 overflow-auto bg-mount p-5"
                    >
                        {slide && element && (
                            <ElementPanel
                                key={element.id}
                                presentationId={deck.id}
                                theme={deck.theme}
                                element={element}
                                elements={elements}
                                onChange={(changes) =>
                                    changeElement(element.id, changes)
                                }
                                onRestack={restack}
                                onDuplicate={duplicateElements}
                                onRemove={removeElements}
                                isPainting={painter !== null}
                                onPaint={() =>
                                    painter ? setPainter(null) : startPainting()
                                }
                                onReplace={(items) => {
                                    changeElements((current) =>
                                        current.flatMap((item) =>
                                            item.id === element.id
                                                ? items
                                                : [item],
                                        ),
                                    );
                                    selectElements(items.map(({ id }) => id));
                                }}
                                onEditDiagram={openDiagram}
                            />
                        )}
                        {selected.length > 1 && (
                            <SelectionPanel
                                theme={deck.theme}
                                selected={selected}
                                onChange={(changed) =>
                                    replaceElements(changed, null)
                                }
                                onFill={(fill) =>
                                    replaceElements(
                                        selected.map((item) =>
                                            item.type === 'shape'
                                                ? { ...item, fill }
                                                : item,
                                        ),
                                        `fill ${elementIds.join()}`,
                                    )
                                }
                                onRestack={restack}
                                onDuplicate={duplicateElements}
                                onRemove={removeElements}
                                onGroup={groupSelected}
                                onUngroup={ungroupSelected}
                            />
                        )}
                        {slide && selected.length === 0 && (
                            <>
                                <h2 className="font-display text-lg font-bold">
                                    {kindLabels[slide.kind]}
                                </h2>
                                {slide.kind === 'canvas' &&
                                    elements.length > 0 && (
                                        <p className="text-sm text-pretty text-muted">
                                            Click text on the slide to type.
                                            Drag anything to move it. To select
                                            several items, Shift-click them or
                                            drag a frame around them.
                                        </p>
                                    )}
                                {slide.kind === 'markdown' && (
                                    <MarkdownPanel
                                        presentationId={deck.id}
                                        markdown={slide.content.markdown}
                                        onChange={(markdown) =>
                                            changeBody(
                                                {
                                                    kind: 'markdown',
                                                    content: {
                                                        ...slide.content,
                                                        markdown,
                                                    },
                                                },
                                                `markdown ${slide.id}`,
                                            )
                                        }
                                        onSplit={splitIntoSlides}
                                    />
                                )}
                                {slide.kind === 'image' && (
                                    <>
                                        <p className="text-sm text-pretty text-muted">
                                            This page came from an uploaded
                                            file. You cannot change its own
                                            text, but you can put new text,
                                            shapes and pictures on top with the
                                            bar above.
                                        </p>
                                        <Choices
                                            label="Page size"
                                            value={slide.content.fit}
                                            options={[
                                                {
                                                    value: 'contain',
                                                    label: 'Whole page',
                                                },
                                                {
                                                    value: 'width',
                                                    label: 'Full width, scrolls',
                                                },
                                            ]}
                                            onChange={(fit) =>
                                                changeBody({
                                                    kind: 'image',
                                                    content: {
                                                        ...slide.content,
                                                        fit,
                                                    },
                                                })
                                            }
                                        />
                                    </>
                                )}
                                <SlidePanel
                                    presentationId={deck.id}
                                    theme={deck.theme}
                                    slide={slide}
                                    onLayout={(layout) =>
                                        changeSlide((current) =>
                                            current.kind === 'canvas'
                                                ? {
                                                      ...current,
                                                      content: applyLayout(
                                                          current.content,
                                                          layout,
                                                          size.height,
                                                      ),
                                                  }
                                                : current,
                                        )
                                    }
                                    onDesign={(design) =>
                                        changeSlide(
                                            (current) =>
                                                changeDesign(current, design),
                                            `design ${slide.id}`,
                                        )
                                    }
                                    onDesignAll={(design) => {
                                        setSlides((current) =>
                                            current.map((item) =>
                                                changeDesign(item, design),
                                            ),
                                        );
                                        setNotice(
                                            'Every slide now comes in this way.',
                                        );
                                    }}
                                />
                                {slide.kind === 'canvas' && (
                                    <AnimationOrder
                                        elements={elements}
                                        onChangeAll={(changed) =>
                                            changeElements(() => changed)
                                        }
                                        onSelect={(id) => selectElements([id])}
                                    />
                                )}
                            </>
                        )}
                        {slide?.kind === 'canvas' && (
                            <LayersPanel
                                elements={elements}
                                selectedIds={elementIds}
                                onSelect={(ids, isAdding) =>
                                    selectElements(
                                        isAdding
                                            ? elementIds.includes(ids[0])
                                                ? elementIds.filter(
                                                      (id) => id !== ids[0],
                                                  )
                                                : [...elementIds, ...ids]
                                            : ids,
                                    )
                                }
                                onChange={(id, changes) =>
                                    changeElement(id, changes)
                                }
                                onShift={shiftLayer}
                            />
                        )}
                    </aside>
                </div>
                {isRehearsing && (
                    <Rehearsal
                        deck={deck}
                        onSave={keepRehearsal}
                        onClose={() => setIsRehearsing(false)}
                    />
                )}
            </div>
        </SlideSizeContext>
    );
}
