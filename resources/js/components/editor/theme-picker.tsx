import { useRef } from 'react';
import { Button } from '@/components/button';
import { SlideView } from '@/components/slide-view';
import { createSlide, themes } from '@/lib/slides';
import { cn } from '@/lib/utils';
import type { Slide, Theme } from '@/types';

type Props = {
    value: Theme;
    /** The slide to preview, or null to use a sample. */
    slide: Slide | null;
    onChange: (theme: Theme) => void;
};

function sampleSlide(): Slide {
    return createSlide({
        kind: 'layout',
        content: {
            layout: 'title',
            heading: 'Your title here',
            body: 'And a few words about it',
        },
    });
}

/** Shows the current slide in every theme. */
export function ThemePicker({ value, slide, onChange }: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const current = themes.find((theme) => theme.value === value);
    // An uploaded page looks the same in every theme, so show a sample.
    const preview =
        slide === null || slide.kind === 'image' ? sampleSlide() : slide;

    return (
        <>
            <Button
                variant="secondary"
                onClick={() => dialogRef.current?.showModal()}
            >
                Theme: {current?.label}
            </Button>
            <dialog
                ref={dialogRef}
                aria-labelledby="themes-title"
                className="max-h-[85dvh] w-[min(60rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-table p-6 text-ink"
            >
                <div className="flex items-center justify-between gap-4 pb-5">
                    <h2
                        id="themes-title"
                        className="font-display text-2xl font-bold"
                    >
                        Choose a theme
                    </h2>
                    <Button
                        variant="secondary"
                        onClick={() => dialogRef.current?.close()}
                    >
                        Close
                    </Button>
                </div>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-4">
                    {themes.map((theme) => (
                        <li key={theme.value}>
                            <button
                                type="button"
                                aria-pressed={theme.value === value}
                                className={cn(
                                    'block w-full rounded-md bg-mount p-2 text-left ring-1 ring-ink/10 hover:ring-ink/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt',
                                    theme.value === value &&
                                        'ring-3 ring-cobalt',
                                )}
                                onClick={() => {
                                    onChange(theme.value);
                                    dialogRef.current?.close();
                                }}
                            >
                                <span aria-hidden="true">
                                    <SlideView
                                        slide={preview}
                                        theme={theme.value}
                                    />
                                </span>
                                <span className="block pt-2 text-sm font-medium">
                                    {theme.label}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            </dialog>
        </>
    );
}
