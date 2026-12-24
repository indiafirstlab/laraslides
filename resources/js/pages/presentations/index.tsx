import { Head, Link, router, useForm, usePoll } from '@inertiajs/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppFooter, AppHeader } from '@/components/app-chrome';
import { Button, buttonClass } from '@/components/button';
import { Icon } from '@/components/icon';
import { SlideView } from '@/components/slide-view';
import { useNow } from '@/hooks/use-now';
import { SlideSizeContext } from '@/hooks/use-slide-size';
import { relativeTime } from '@/lib/relative-time';
import { fitSlide, layoutSlide } from '@/lib/layouts';
import { aspects, slideSize, themes } from '@/lib/slides';
import { cn } from '@/lib/utils';
import { templates } from '@/lib/templates';
import type { Template } from '@/lib/templates';
import { store as storeImport } from '@/routes/imports';
import { show as present } from '@/routes/live';
import { destroy, edit, store } from '@/routes/presentations';
import type { AspectRatio, PresentationSummary, Slide, Theme } from '@/types';

/** Search only helps once the presentations no longer fit in one glance. */
const SEARCH_FROM = 7;

function starterSlide(theme: Theme, label: string): Slide {
    return {
        id: theme,
        notes: null,
        kind: 'layout',
        content: { layout: 'title', heading: label, body: '' },
    };
}

const templatePreviews = templates.map((template) => ({
    template,
    slide: template.slides()[0],
}));

/** A presentation shown as a 35 mm slide in its mount. */
function Mount({
    presentation,
    now,
    onDelete,
}: {
    presentation: PresentationSummary;
    now: number;
    onDelete: () => void;
}) {
    const { id, title, theme, aspect, status, first_slide, slides_count } =
        presentation;

    return (
        <li className="flex flex-col rounded-xl bg-mount p-4 shadow-[0_1px_0_#b9c7d4,0_14px_28px_-18px_rgb(21_32_58/0.55)] transition-transform duration-150 focus-within:-translate-y-1 hover:-translate-y-1 motion-reduce:transition-none">
            {status === 'ready' && first_slide ? (
                <Link
                    href={edit(id)}
                    aria-label={`Edit ${title}`}
                    className="overflow-hidden rounded-sm ring-1 ring-ink/15 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt"
                >
                    <SlideSizeContext value={slideSize(aspect)}>
                        <SlideView slide={first_slide} theme={theme} />
                    </SlideSizeContext>
                </Link>
            ) : (
                <div className="flex aspect-video items-center justify-center rounded-sm bg-room p-5 text-center text-sm text-pretty text-white">
                    {status === 'importing' && (
                        <p role="status" className="animate-pulse">
                            Turning your file into slides
                        </p>
                    )}
                    {status === 'failed' && <p>{presentation.import_error}</p>}
                    {status === 'ready' && <p>No slides yet</p>}
                </div>
            )}
            <h3 className="pt-4 font-display text-lg leading-snug font-bold break-words">
                {title}
            </h3>
            <p className="pt-0.5 pb-4 text-sm text-muted">
                {status === 'importing' && 'This can take a minute'}
                {status === 'failed' && 'Could not be imported'}
                {status === 'ready' &&
                    `${slides_count} ${slides_count === 1 ? 'slide' : 'slides'}, edited ${relativeTime(presentation.updated_at, now)}`}
            </p>
            <div className="mt-auto flex gap-1">
                {status === 'ready' && (
                    <>
                        {slides_count > 0 && (
                            <Link href={present(id)} className={buttonClass()}>
                                <Icon name="play" />
                                Present
                            </Link>
                        )}
                        <Link href={edit(id)} className={buttonClass('quiet')}>
                            Edit
                        </Link>
                    </>
                )}
                {status !== 'importing' && (
                    <Button
                        variant="quiet"
                        className="ml-auto px-2 text-muted hover:text-danger"
                        aria-label={`Delete ${title}`}
                        title="Delete"
                        onClick={onDelete}
                    >
                        <Icon name="trash" />
                    </Button>
                )}
            </div>
        </li>
    );
}

export default function PresentationsIndex({
    presentations,
}: {
    presentations: PresentationSummary[];
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [deleting, setDeleting] = useState<PresentationSummary | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isDropping, setIsDropping] = useState(false);
    const [search, setSearch] = useState('');
    const [aspect, setAspect] = useState<AspectRatio>('16:9');
    const now = useNow(60_000);
    const uploadForm = useForm<{ file: File | null; editable: boolean }>({
        file: null,
        editable: true,
    });
    const [isEditableImport, setIsEditableImport] = useState(true);
    const isImporting = presentations.some(
        (presentation) => presentation.status === 'importing',
    );
    const { start, stop } = usePoll(
        2000,
        { only: ['presentations'] },
        { autoStart: false },
    );
    const hasSearch = presentations.length >= SEARCH_FROM;
    const query = hasSearch ? search.trim().toLowerCase() : '';
    const visible = presentations.filter(({ title }) =>
        title.toLowerCase().includes(query),
    );

    useEffect(() => {
        if (isImporting) {
            start();
        } else {
            stop();
        }
        // Inertia returns new start and stop functions on every render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isImporting]);

    function upload(file: File | undefined) {
        if (!file || uploadForm.processing) {
            return;
        }

        uploadForm.clearErrors();
        uploadForm.transform(() => ({ file, editable: isEditableImport }));
        uploadForm.post(storeImport.url(), { preserveScroll: true });
    }

    const handleDrag = useEffectEvent((event: DragEvent) => {
        if (!event.dataTransfer?.types.includes('Files')) {
            return;
        }

        event.preventDefault();

        if (event.type === 'drop') {
            upload(event.dataTransfer.files[0]);
        }

        // Leaving the window has no related element; moving inside it does.
        setIsDropping(
            event.type === 'dragover' ||
                (event.type === 'dragleave' && event.relatedTarget !== null),
        );
    });

    useEffect(() => {
        const listener = (event: DragEvent) => handleDrag(event);
        const names = ['dragover', 'dragleave', 'drop'] as const;
        names.forEach((name) => window.addEventListener(name, listener));

        return () =>
            names.forEach((name) => window.removeEventListener(name, listener));
    }, []);

    function confirmDelete(presentation: PresentationSummary) {
        setDeleting(presentation);
        dialogRef.current?.showModal();
    }

    function create(theme: Theme, template?: Template) {
        const { height } = slideSize(aspect);
        const slides = template ? template.slides() : [layoutSlide('title')];

        router.post(
            store.url(),
            {
                theme,
                aspect,
                ...(template && { title: template.name }),
                slides: slides.map((slide) => fitSlide(slide, height)),
            } as never,
            {
                onStart: () => setIsCreating(true),
                onFinish: () => setIsCreating(false),
            },
        );
    }

    return (
        <div className="light-table flex min-h-dvh flex-col text-ink">
            <Head title="Presentations" />
            <AppHeader>
                <a href="#library-title" className={buttonClass('room')}>
                    Your presentations
                </a>
            </AppHeader>
            <main className="flex-1">
                <section
                    aria-labelledby="start-title"
                    className="bg-room px-5 pt-6 pb-8 text-white sm:px-10"
                >
                    <div className="mx-auto flex max-w-6xl flex-col gap-5">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <h1
                                id="start-title"
                                className="font-display text-3xl font-bold tracking-tight sm:text-4xl"
                            >
                                Start a presentation
                            </h1>
                            <input
                                ref={fileRef}
                                type="file"
                                accept=".pdf,.pptx"
                                className="hidden"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    event.target.value = '';
                                    upload(file);
                                }}
                            />
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <label className="flex items-center gap-2 text-sm text-white/80">
                                    <input
                                        type="checkbox"
                                        className="size-4 accent-lamp"
                                        checked={isEditableImport}
                                        onChange={(event) =>
                                            setIsEditableImport(
                                                event.target.checked,
                                            )
                                        }
                                    />
                                    Keep PowerPoint text editable
                                </label>
                                <Button
                                    variant="room"
                                    disabled={uploadForm.processing}
                                    onClick={() => fileRef.current?.click()}
                                >
                                    <Icon name="upload" />
                                    {uploadForm.processing
                                        ? `Uploading ${uploadForm.progress?.percentage ?? 0}%`
                                        : 'Upload PDF or PowerPoint'}
                                </Button>
                            </div>
                        </div>
                        {uploadForm.errors.file && (
                            <p
                                role="alert"
                                className="self-start rounded-md bg-lamp px-3 py-2 text-sm font-medium text-room"
                            >
                                {uploadForm.errors.file}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-white/80">
                                Pick a theme to begin. You can change it at any
                                time.
                            </p>
                            <fieldset className="flex flex-wrap items-center gap-1.5">
                                <legend className="sr-only">Slide shape</legend>
                                <span
                                    aria-hidden="true"
                                    className="pr-1 text-sm text-white/80"
                                >
                                    Slide shape
                                </span>
                                {aspects.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        aria-pressed={option.value === aspect}
                                        className={cn(
                                            'min-h-8 rounded-md px-2.5 text-sm ring-1 ring-white/30 hover:ring-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lamp',
                                            option.value === aspect &&
                                                'bg-lamp text-room ring-lamp',
                                        )}
                                        onClick={() => setAspect(option.value)}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </fieldset>
                        </div>
                        <ul className="-mx-2 flex snap-x scroll-px-2 gap-3 overflow-x-auto px-2 pt-2 pb-3 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] sm:overflow-visible">
                            {themes.map(({ value, label }) => (
                                <li
                                    key={value}
                                    className="w-40 shrink-0 snap-start sm:w-auto"
                                >
                                    <button
                                        type="button"
                                        aria-label={`New presentation with the ${label} theme`}
                                        disabled={isCreating}
                                        className="block w-full overflow-hidden rounded-md text-left ring-1 ring-white/25 transition-transform duration-150 hover:-translate-y-1 hover:ring-3 hover:ring-lamp focus-visible:ring-3 focus-visible:ring-lamp focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none"
                                        onClick={() => create(value)}
                                    >
                                        <SlideView
                                            slide={starterSlide(value, label)}
                                            theme={value}
                                        />
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <h2 className="font-display text-xl font-bold">
                            Or start with example slides
                        </h2>
                        <ul className="-mx-2 flex snap-x scroll-px-2 gap-4 overflow-x-auto px-2 pt-1 pb-3 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:overflow-visible">
                            {templatePreviews.map(({ template, slide }) => (
                                <li
                                    key={template.name}
                                    className="w-52 shrink-0 snap-start sm:w-auto"
                                >
                                    <button
                                        type="button"
                                        disabled={isCreating}
                                        className="group block w-full text-left focus-visible:outline-none disabled:opacity-50"
                                        onClick={() =>
                                            create(template.theme, template)
                                        }
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="block overflow-hidden rounded-md ring-1 ring-white/25 group-hover:ring-3 group-hover:ring-lamp group-focus-visible:ring-3 group-focus-visible:ring-lamp"
                                        >
                                            <SlideView
                                                slide={slide}
                                                theme={template.theme}
                                            />
                                        </span>
                                        <span className="block pt-2 font-medium">
                                            {template.name}
                                        </span>
                                        <span className="block text-sm text-white/75">
                                            {template.description}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section
                    aria-labelledby="library-title"
                    className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-10 xl:px-0"
                >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <h2
                            id="library-title"
                            className="scroll-mt-6 font-display text-2xl font-bold"
                        >
                            Your presentations
                        </h2>
                        {hasSearch && (
                            <label className="relative w-full text-muted sm:w-72">
                                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
                                    <Icon name="search" />
                                </span>
                                <input
                                    type="search"
                                    aria-label="Search presentations"
                                    placeholder="Search by title"
                                    className="field pl-10"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                            </label>
                        )}
                    </div>

                    {visible.length > 0 && (
                        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-6">
                            {visible.map((presentation) => (
                                <Mount
                                    key={presentation.id}
                                    presentation={presentation}
                                    now={now}
                                    onDelete={() => confirmDelete(presentation)}
                                />
                            ))}
                        </ul>
                    )}
                    {visible.length === 0 && (
                        <p className="rounded-xl border-2 border-dashed border-ink/25 px-6 py-14 text-center text-pretty text-muted">
                            {query
                                ? `No presentation has “${search.trim()}” in its title.`
                                : 'Nothing here yet. Pick a theme above, or drop a PDF or PowerPoint file anywhere on this page.'}
                        </p>
                    )}
                </section>
            </main>
            <AppFooter />

            {isDropping && (
                <div className="pointer-events-none fixed inset-4 z-10 flex items-center justify-center rounded-2xl border-4 border-dashed border-lamp bg-room/90 font-display text-3xl font-bold text-white">
                    Drop to turn it into slides
                </div>
            )}

            <dialog
                ref={dialogRef}
                aria-labelledby="delete-title"
                className="w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-mount p-6 text-ink"
            >
                <h2
                    id="delete-title"
                    className="font-display text-xl font-bold break-words"
                >
                    Delete “{deleting?.title}”?
                </h2>
                <p className="mt-2 text-sm text-muted">
                    Its slides, notes and images are removed for good.
                </p>
                <form
                    method="dialog"
                    className="mt-6 flex flex-wrap justify-end gap-2"
                >
                    <Button type="submit" variant="secondary" autoFocus>
                        Keep
                    </Button>
                    <Button
                        type="submit"
                        variant="danger"
                        onClick={() => {
                            if (deleting) {
                                router.delete(destroy.url(deleting.id), {
                                    preserveScroll: true,
                                });
                            }
                        }}
                    >
                        Delete
                    </Button>
                </form>
            </dialog>
        </div>
    );
}
