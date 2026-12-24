import { useRef } from 'react';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { SlideView } from '@/components/slide-view';
import { layoutSamples } from '@/components/editor/slide-panel';
import { designs } from '@/lib/designs';
import { layoutSlide } from '@/lib/layouts';
import { createSlide } from '@/lib/slides';
import type { Slide, Theme } from '@/types';

type Choice = { label: string; preview: Slide; create: () => Slide };

const choices: Choice[] = [
    ...layoutSamples.map(({ value, label, slide }) => ({
        label,
        preview: slide,
        create: () => layoutSlide(value),
    })),
    {
        label: 'Markdown',
        preview: {
            id: 'markdown',
            notes: null,
            kind: 'markdown',
            content: {
                markdown:
                    '# Type it fast\n\n- Write **plain** text\n- `# Heading`\n- Good for code',
            },
        },
        create: () =>
            createSlide({ kind: 'markdown', content: { markdown: '' } }),
    },
];

const designChoices: Choice[] = designs.map(({ label, create }) => ({
    label,
    preview: create(),
    create,
}));

type Props = { theme: Theme; onAdd: (slide: Slide) => void };

export function AddSlide({ theme, onAdd }: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    return (
        <>
            <Button
                className="w-full"
                onClick={() => dialogRef.current?.showModal()}
            >
                <Icon name="plus" />
                Add slide
            </Button>
            <dialog
                ref={dialogRef}
                aria-labelledby="add-slide-title"
                className="max-h-[85dvh] w-[min(56rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-table p-6 text-ink"
            >
                <div className="flex items-center justify-between gap-4 pb-5">
                    <h2
                        id="add-slide-title"
                        className="font-display text-2xl font-bold"
                    >
                        Add a slide
                    </h2>
                    <Button
                        variant="secondary"
                        onClick={() => dialogRef.current?.close()}
                    >
                        Close
                    </Button>
                </div>
                <h3 className="pb-3 font-medium">Layouts</h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-4">
                    {choices.map((choice) => (
                        <li key={choice.label}>
                            <button
                                type="button"
                                className="block w-full rounded-lg bg-mount p-2 text-left ring-1 ring-ink/10 transition-shadow hover:ring-3 hover:ring-cobalt focus-visible:ring-3 focus-visible:ring-cobalt focus-visible:outline-none"
                                onClick={() => {
                                    onAdd(choice.create());
                                    dialogRef.current?.close();
                                }}
                            >
                                <span aria-hidden="true">
                                    <SlideView
                                        slide={choice.preview}
                                        theme={theme}
                                        className="rounded-sm"
                                    />
                                </span>
                                <span className="block px-1 pt-2 pb-1 text-sm font-medium">
                                    {choice.label}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
                <h3 className="pt-6 pb-3 font-medium">Ready-made slides</h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-4">
                    {designChoices.map((choice) => (
                        <li key={choice.label}>
                            <button
                                type="button"
                                className="block w-full rounded-lg bg-mount p-2 text-left ring-1 ring-ink/10 transition-shadow hover:ring-3 hover:ring-cobalt focus-visible:ring-3 focus-visible:ring-cobalt focus-visible:outline-none"
                                onClick={() => {
                                    onAdd(choice.create());
                                    dialogRef.current?.close();
                                }}
                            >
                                <span aria-hidden="true">
                                    <SlideView
                                        slide={choice.preview}
                                        theme={theme}
                                        className="rounded-sm"
                                    />
                                </span>
                                <span className="block px-1 pt-2 pb-1 text-sm font-medium">
                                    {choice.label}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            </dialog>
        </>
    );
}
