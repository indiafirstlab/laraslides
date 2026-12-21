import { Head, Link, router, useHttp } from '@inertiajs/react';
import { useEffect, useEffectEvent, useState } from 'react';
import { Button, buttonClass } from '@/components/button';
import { AddSlide } from '@/components/editor/add-slide';
import { CanvasStage } from '@/components/editor/canvas-stage';
import { Choices } from '@/components/editor/choices';
import { DownloadMenu } from '@/components/editor/download-menu';
import { ElementPanel } from '@/components/editor/element-panel';
import { MarkdownPanel } from '@/components/editor/markdown-panel';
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
import { moveAll } from '@/lib/arrange';
import { applyLayout, toEditable } from '@/lib/layouts';
import { formatText, hasText, readStyle, resizeText } from '@/lib/rich-text';
import type { TextRange } from '@/lib/rich-text';
import {
    createSlide,
    SLIDE_HEIGHT,
    SLIDE_WIDTH,
    slideName,
} from '@/lib/slides';
import { cn } from '@/lib/utils';
import { show as present } from '@/routes/live';
import { home as library } from '@/routes';
import { store as storeImage } from '@/routes/presentations/images';
import type {
    CanvasElement,
    Deck,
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
}: {
    presentation: Deck;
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
    const pasteUpload = useHttp<{ image: File | null }, UploadedImage>({
        image: null,
    });
    const { status, save } = useAutosave(deck);

    const { slides } = deck;
    // Undo can take away the selected slide or item.
    const slide = slides.find(({ id }) => id === slideId) ?? slides[0] ?? null;
    const index = slide ? slides.indexOf(slide) : -1;
    const elements = slide?.kind === 'canvas' ? slide.content.elements : [];
    const selected = elements.filter(({ id }) => elementIds.includes(id));
    const element = selected.length === 1 ? selected[0] : null;
    const editingId = isEditing && element ? element.id : null;
    const range = editingId ? textRange : null;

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
                              elements: update(current.content.elements),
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

    function addElements(added: NewElement[]): CanvasElement[] {
        const items = added.map((item): CanvasElement => ({
            x: Math.round((SLIDE_WIDTH - item.width) / 2),
            y: Math.round((SLIDE_HEIGHT - item.height) / 2),
            ...item,
            id: crypto.randomUUID(),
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
                            width: SLIDE_WIDTH,
                            height: SLIDE_HEIGHT,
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
        const [item] = addElements([added]);
        setEditPoint(null);
        setIsEditing(item.type === 'text' && !item.text);
    }

    function removeElements() {
        changeElements((current) =>
            current.filter(({ id }) => !elementIds.includes(id)),
        );
        selectElements([]);
    }

    function duplicateElements() {
        addElements(moveAll(selected, 24, 24));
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
            (event.target instanceof Element && event.target.closest('dialog'))
        ) {
            return;
        }

        if (hasCommand && (key === 'z' || key === 'y')) {
            event.preventDefault();

            return key === 'y' || event.shiftKey ? redo() : undo();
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

            return selectElements(elements.map(({ id }) => id));
        }

        if (selected.length === 0) {
            return;
        }

        const arrow = arrows[event.key];

        if (arrow) {
            const step = event.shiftKey ? 1 : 10;
            event.preventDefault();
            replaceElements(
                moveAll(selected, arrow[0] * step, arrow[1] * step),
                `move ${elementIds.join()}`,
            );
        } else if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            removeElements();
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
                moveAll(copied.elements, 24, 24).map((item) => ({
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
        <div className="flex min-h-dvh flex-col bg-table text-ink lg:h-dvh">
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
                <DownloadMenu deck={deck} onSave={save} />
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
                canInsert={slide !== null && slide.kind !== 'markdown'}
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
            />

            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[14rem_minmax(0,1fr)_21rem]">
                <nav
                    aria-label="Slides"
                    className="flex min-h-0 flex-col bg-mount/60"
                >
                    <div className="p-3">
                        <AddSlide
                            theme={deck.theme}
                            onAdd={(added) => insert([added], index + 1)}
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
                                        item.id === draggedId && 'opacity-40',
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
                                        aria-label={slideName(item, position)}
                                        aria-current={isSelected || undefined}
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
                                    className="max-w-[calc((100dvh-23rem)*16/9)] min-w-0 shrink-0 overflow-visible rounded-sm shadow-[0_18px_40px_-20px_rgb(21_32_58/0.7)] max-lg:max-w-none"
                                >
                                    {slide.kind === 'markdown' &&
                                        !slide.content.markdown.trim() && (
                                            <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center font-sans text-lg opacity-65">
                                                Type Markdown in the panel to
                                                fill this slide
                                            </p>
                                        )}
                                    {slide.kind === 'canvas' && (
                                        <CanvasStage
                                            elements={elements}
                                            selectedIds={elementIds}
                                            editingId={editingId}
                                            onSelect={selectElements}
                                            onEdit={startEditing}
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
                                        disabled={index === slides.length - 1}
                                        onClick={() =>
                                            move(slide.id, index + 1)
                                        }
                                    >
                                        <Icon name="down" />
                                        Later
                                    </Button>
                                    <Button variant="quiet" onClick={duplicate}>
                                        <Icon name="copy" />
                                        Duplicate
                                    </Button>
                                    <Button variant="quiet" onClick={remove}>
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
                                        (current) => ({ ...current, notes }),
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
                            onChangeAll={(changed) =>
                                changeElements(() => changed)
                            }
                            onRestack={restack}
                            onDuplicate={duplicateElements}
                            onRemove={removeElements}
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
                        />
                    )}
                    {slide && selected.length === 0 && (
                        <>
                            <h2 className="font-display text-lg font-bold">
                                {kindLabels[slide.kind]}
                            </h2>
                            {slide.kind === 'canvas' && elements.length > 0 && (
                                <p className="text-sm text-pretty text-muted">
                                    Click text on the slide to type. Drag
                                    anything to move it. To select several
                                    items, Shift-click them or drag a frame
                                    around them.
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
                                        This page came from an uploaded file.
                                        You cannot change its own text, but you
                                        can put new text, shapes and pictures on
                                        top with the bar above.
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
                        </>
                    )}
                </aside>
            </div>
        </div>
    );
}
